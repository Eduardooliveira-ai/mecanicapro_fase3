import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { agenteEmitirNFe } from "@/lib/agentes";
import { emitirNfseReal } from "@/lib/nfse";

function makeSupabase() {
  const c = cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { cookies: { get: (n) => c.get(n)?.value, set: () => {}, remove: () => {} } }
  );
}

export async function POST(req: NextRequest) {
  const supabase = makeSupabase();
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return NextResponse.json({ error: "Não autenticado" }, { status: 401 });

  const { data: mecanico } = await supabase
    .from("mecanicos").select("oficina_id").eq("auth_user_id", session.user.id).single();
  if (!mecanico) return NextResponse.json({ error: "Oficina não encontrada" }, { status: 404 });

  try {
    const { os_id } = await req.json();
    if (!os_id) return NextResponse.json({ error: "os_id obrigatório" }, { status: 400 });

    const { data: os } = await supabase
      .from("ordens_servico")
      .select(`*, clientes(nome, cpf_cnpj, email, endereco, cidade, estado), os_itens(*)`)
      .eq("id", os_id).eq("oficina_id", mecanico.oficina_id).single();

    if (!os) return NextResponse.json({ error: "OS não encontrada" }, { status: 404 });
    if (os.status === "cancelada") return NextResponse.json({ error: "OS cancelada" }, { status: 400 });

    const { data: oficina } = await supabase
      .from("oficinas").select("nome, cnpj, cidade, estado").eq("id", mecanico.oficina_id).single();

    const clienteData = os.clientes as {
      nome?: string; cpf_cnpj?: string; email?: string;
      endereco?: string; cidade?: string; estado?: string;
    } | null;

    const servicos = (os.os_itens ?? []).map((i: {
      descricao: string; tipo: string; quantidade: number;
      preco_unitario: number; total: number;
    }) => ({
      descricao: i.descricao, valor: Number(i.total),
      quantidade: Number(i.quantidade),
    }));

    // ── Tentar NFe.io real primeiro ──────────────────────────────────────────
    let nfeNumero: string | undefined;
    let nfeChave: string | undefined;
    let linkPdf: string | undefined;
    let modoEmissao = "ia"; // "nfeio" | "ia"

    const resultadoReal = await emitirNfseReal({
      os_numero: os.numero,
      cliente: {
        nome:     clienteData?.nome ?? "Cliente",
        cpf_cnpj: clienteData?.cpf_cnpj,
        email:    clienteData?.email,
        endereco: clienteData
          ? { logradouro: clienteData.endereco ?? "", cidade: clienteData.cidade ?? "", estado: clienteData.estado ?? "" }
          : null,
      },
      servicos,
      total: Number(os.total),
    });

    if (resultadoReal?.sucesso) {
      nfeNumero    = resultadoReal.numero;
      nfeChave     = resultadoReal.chave;
      linkPdf      = resultadoReal.link_pdf;
      modoEmissao  = "nfeio";
    } else {
      // ── Fallback: IA gera estrutura ─────────────────────────────────────────
      if (!process.env.ANTHROPIC_API_KEY)
        return NextResponse.json({ error: "Configure NFEIO_API_KEY ou ANTHROPIC_API_KEY" }, { status: 503 });

      const nfeIA = await agenteEmitirNFe({
        os_numero: os.numero,
        oficina: { nome: oficina?.nome ?? "Oficina", cnpj: oficina?.cnpj ?? "", cidade: oficina?.cidade ?? "", estado: oficina?.estado ?? "" },
        cliente: { nome: clienteData?.nome ?? "Cliente", cpf_cnpj: clienteData?.cpf_cnpj, email: clienteData?.email },
        itens: servicos.map(s => ({ ...s, tipo: "servico", preco_unitario: s.valor })),
        total: Number(os.total),
        forma_pagamento: os.forma_pagamento,
      });

      if (!nfeIA) return NextResponse.json({ error: "Falha ao gerar NF-e" }, { status: 500 });
      nfeNumero = nfeIA.numero;
      nfeChave  = nfeIA.chave_acesso;
    }

    // ── Atualizar OS ──────────────────────────────────────────────────────────
    await supabase.from("ordens_servico").update({
      status: "faturada",
      nf_numero: nfeNumero ?? null,
      nf_chave:  nfeChave ?? null,
      updated_at: new Date().toISOString(),
    }).eq("id", os_id);

    // ── Criar conta a receber ─────────────────────────────────────────────────
    const { data: existente } = await supabase.from("financeiro")
      .select("id").eq("os_id", os_id).eq("tipo", "receber").maybeSingle();

    if (!existente) {
      await supabase.from("financeiro").insert({
        oficina_id: mecanico.oficina_id,
        tipo: "receber",
        descricao: `OS #${os.numero} — ${clienteData?.nome ?? "Cliente"}`,
        valor: Number(os.total),
        vencimento: new Date().toISOString().split("T")[0],
        categoria: "OS",
        os_id,
        pago: os.pago ?? false,
      });
    }

    // ── Log ───────────────────────────────────────────────────────────────────
    await supabase.from("agente_logs").insert({
      oficina_id: mecanico.oficina_id,
      agente: "financeiro",
      acao: "emitir_nfe",
      contexto: { os_id, os_numero: os.numero, modo: modoEmissao },
      resultado: { nf_numero: nfeNumero, chave: nfeChave, link_pdf: linkPdf },
      sucesso: true,
    });

    return NextResponse.json({
      ok: true,
      modo: modoEmissao,
      aviso: modoEmissao === "ia"
        ? "NF-e gerada via IA (estrutura). Configure NFEIO_API_KEY para emissão fiscal real."
        : undefined,
      nfe: { numero: nfeNumero, chave: nfeChave, link_pdf: linkPdf },
    });
  } catch (err) {
    console.error("NF-e error:", err);
    return NextResponse.json({ error: "Erro ao emitir NF-e" }, { status: 500 });
  }
}
