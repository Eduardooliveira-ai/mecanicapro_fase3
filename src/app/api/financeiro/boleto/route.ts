import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { agenteLerBoleto, agenteLerBoletoImagem } from "@/lib/agentes";

function makeSupabase() {
  const c = cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { cookies: { get: (n) => c.get(n)?.value, set: () => {}, remove: () => {} } }
  );
}

// POST — processa boleto (texto OU imagem base64) e salva na tabela financeiro
export async function POST(req: NextRequest) {
  const supabase = makeSupabase();
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return NextResponse.json({ error: "Não autenticado" }, { status: 401 });

  const { data: mecanico } = await supabase
    .from("mecanicos").select("oficina_id").eq("auth_user_id", session.user.id).single();
  if (!mecanico) return NextResponse.json({ error: "Oficina não encontrada" }, { status: 404 });

  try {
    const body = await req.json();
    const { texto, imagem_base64, media_type } = body;

    if (!texto && !imagem_base64)
      return NextResponse.json({ error: "Envie texto ou imagem_base64 do boleto" }, { status: 400 });

    if (!process.env.ANTHROPIC_API_KEY)
      return NextResponse.json({ error: "ANTHROPIC_API_KEY não configurada" }, { status: 503 });

    // Processar boleto via IA
    let dadosBoleto: Record<string, unknown> | null = null;

    if (imagem_base64) {
      const mt = (media_type ?? "image/jpeg") as "image/jpeg" | "image/png" | "image/webp";
      dadosBoleto = await agenteLerBoletoImagem(imagem_base64, mt);
    } else {
      dadosBoleto = await agenteLerBoleto(texto);
    }

    if (!dadosBoleto || !dadosBoleto.valor || !dadosBoleto.vencimento)
      return NextResponse.json({ error: "Não foi possível extrair dados do boleto" }, { status: 422 });

    // Salvar na tabela financeiro
    const { data: conta, error } = await supabase
      .from("financeiro")
      .insert({
        oficina_id: mecanico.oficina_id,
        tipo: "pagar",
        descricao: dadosBoleto.fornecedor ?? "Boleto bancário",
        valor: Number(dadosBoleto.valor),
        vencimento: dadosBoleto.vencimento,
        categoria: "Fornecedor",
        codigo_barras: dadosBoleto.codigo_barras ?? null,
      })
      .select().single();

    if (error) throw error;

    // Log no agente financeiro
    await supabase.from("agente_logs").insert({
      oficina_id: mecanico.oficina_id,
      agente: "financeiro",
      acao: "ler_boleto",
      contexto: { fonte: imagem_base64 ? "imagem" : "texto" },
      resultado: dadosBoleto,
      sucesso: true,
    });

    return NextResponse.json({ ok: true, dados: dadosBoleto, conta });
  } catch (err) {
    console.error("Boleto error:", err);
    return NextResponse.json({ error: "Erro ao processar boleto" }, { status: 500 });
  }
}
