import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { notificarClienteStatus, statusTemNotificacao } from "@/lib/notificacoes";
import { enviarWhatsApp } from "@/lib/whatsapp";
import { enviarWhatsApp } from "@/lib/whatsapp";
import type { OSStatus } from "@/lib/notificacoes";

function makeSupabase() {
  const cookieStore = cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get: (name) => cookieStore.get(name)?.value,
        set: () => {},
        remove: () => {},
      },
    }
  );
}

async function getMecanicoOficina(supabase: ReturnType<typeof makeSupabase>, userId: string) {
  const { data } = await supabase
    .from("mecanicos")
    .select("oficina_id, id")
    .eq("auth_user_id", userId)
    .single();
  return data;
}

// ── PUT — atualiza status, observações ou diagnóstico ─────────────────────────
export async function PUT(req: NextRequest) {
  const supabase = makeSupabase();
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return NextResponse.json({ error: "Não autenticado" }, { status: 401 });

  try {
    const body = await req.json();
    const { id, status, observacoes, diagnostico, notificar = true } = body;

    if (!id) return NextResponse.json({ error: "ID obrigatório" }, { status: 400 });

    const mecanico = await getMecanicoOficina(supabase, session.user.id);
    if (!mecanico) return NextResponse.json({ error: "Oficina não encontrada" }, { status: 404 });

    const updateData: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (status !== undefined)      updateData.status = status;
    if (observacoes !== undefined) updateData.observacoes = observacoes;
    if (diagnostico !== undefined) updateData.diagnostico = diagnostico;
    if (status === "concluida")    updateData.data_conclusao = new Date().toISOString();

    const { data: os, error } = await supabase
      .from("ordens_servico")
      .update(updateData)
      .eq("id", id)
      .eq("oficina_id", mecanico.oficina_id)
      .select(`
        *,
        clientes(nome, whatsapp, telefone),
        veiculos(marca, modelo, ano, placa),
        oficinas:oficina_id(nome)
      `)
      .single();

    if (error) throw error;

    // ── Notificação WhatsApp automática ──────────────────────────────────────
    let notificacao: { enviou: boolean; motivo?: string } = { enviou: false, motivo: "Status sem notificação" };

    if (status && notificar && statusTemNotificacao(status as OSStatus)) {
      const whatsapp =
        (os.clientes as { nome?: string; whatsapp?: string; telefone?: string } | null)?.whatsapp ??
        (os.clientes as { nome?: string; whatsapp?: string; telefone?: string } | null)?.telefone ??
        null;

      const veiculo = [
        (os.veiculos as { marca?: string; modelo?: string; ano?: number; placa?: string } | null)?.marca,
        (os.veiculos as { marca?: string; modelo?: string; ano?: number; placa?: string } | null)?.modelo,
        (os.veiculos as { marca?: string; modelo?: string; ano?: number; placa?: string } | null)?.ano,
        "·",
        (os.veiculos as { marca?: string; modelo?: string; ano?: number; placa?: string } | null)?.placa,
      ]
        .filter(Boolean)
        .join(" ");

      notificacao = await notificarClienteStatus(status as OSStatus, {
        os_numero: os.numero,
        cliente_nome: (os.clientes as { nome?: string } | null)?.nome ?? "Cliente",
        cliente_whatsapp: whatsapp,
        veiculo: veiculo || "veículo",
        total: Number(os.total ?? 0),
        data_previsao: os.data_previsao,
        oficina_nome: (os.oficinas as { nome?: string } | null)?.nome ?? "Oficina",
      });

      // Registrar no log do agente
      if (notificacao.enviou) {
        await supabase.from("agente_logs").insert({
          oficina_id: mecanico.oficina_id,
          agente: "vendas",
          acao: "notificar_status_os",
          contexto: { os_id: id, os_numero: os.numero, novo_status: status },
          resultado: { enviou: true, whatsapp },
          sucesso: true,
        });
      }
    }

    return NextResponse.json({
      ok: true,
      os,
      notificacao,
    });
  } catch (err) {
    console.error("Erro ao atualizar OS:", err);
    return NextResponse.json({ error: "Erro ao atualizar OS" }, { status: 500 });
  }
}

// ── POST — cria nova OS ───────────────────────────────────────────────────────
export async function POST(req: NextRequest) {
  const supabase = makeSupabase();
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return NextResponse.json({ error: "Não autenticado" }, { status: 401 });

  try {
    const body = await req.json();
    const {
      cliente_id, cliente_novo,
      veiculo_id, veiculo_novo,
      km_entrada, descricao_problema,
      data_previsao, itens,
    } = body;

    const mecanico = await getMecanicoOficina(supabase, session.user.id);
    if (!mecanico) return NextResponse.json({ error: "Oficina não encontrada" }, { status: 404 });

    const oficina_id = mecanico.oficina_id;

    let clienteId = cliente_id;
    if (!clienteId && cliente_novo) {
      const { data: novoCliente, error } = await supabase
        .from("clientes")
        .insert({
          oficina_id,
          nome: cliente_novo.nome,
          whatsapp: cliente_novo.telefone,
          telefone: cliente_novo.telefone,
        })
        .select()
        .single();
      if (error) throw error;
      clienteId = novoCliente.id;
    }

    let veiculoId = veiculo_id;
    if (!veiculoId && veiculo_novo) {
      const { data: novoVeiculo, error } = await supabase
        .from("veiculos")
        .insert({
          oficina_id,
          cliente_id: clienteId,
          placa: veiculo_novo.placa,
          marca: veiculo_novo.marca,
          modelo: veiculo_novo.modelo,
          ano: Number(veiculo_novo.ano),
        })
        .select()
        .single();
      if (error) throw error;
      veiculoId = novoVeiculo.id;
    }

    const subtotal_pecas = (itens ?? [])
      .filter((i: { tipo: string }) => i.tipo === "peca")
      .reduce((a: number, i: { quantidade: number; preco_unitario: number }) => a + i.quantidade * i.preco_unitario, 0);
    const subtotal_servicos = (itens ?? [])
      .filter((i: { tipo: string }) => i.tipo === "servico")
      .reduce((a: number, i: { quantidade: number; preco_unitario: number }) => a + i.quantidade * i.preco_unitario, 0);
    const total = subtotal_pecas + subtotal_servicos;

    const { data: os, error: osError } = await supabase
      .from("ordens_servico")
      .insert({
        oficina_id,
        cliente_id: clienteId,
        veiculo_id: veiculoId,
        mecanico_id: mecanico.id,
        status: "orcamento",
        km_entrada: km_entrada ? Number(km_entrada) : null,
        descricao_problema,
        data_previsao: data_previsao || null,
        subtotal_pecas,
        subtotal_servicos,
        total,
      })
      .select()
      .single();

    if (osError) throw osError;

    if (itens && itens.length > 0) {
      const itensData = itens.map((item: {
        tipo: string; descricao: string; quantidade: number;
        preco_unitario: number; custo_unitario?: number;
      }) => ({
        os_id: os.id,
        tipo: item.tipo,
        descricao: item.descricao,
        quantidade: item.quantidade,
        preco_unitario: item.preco_unitario,
        custo_unitario: item.custo_unitario ?? 0,
        margem: item.custo_unitario
          ? ((item.preco_unitario - item.custo_unitario) / item.custo_unitario) * 100
          : 0,
        total: item.quantidade * item.preco_unitario,
      }));
      const { error: itensError } = await supabase.from("os_itens").insert(itensData);
      if (itensError) throw itensError;
    }

    await supabase
      .from("clientes")
      .update({ ultima_visita: new Date().toISOString() })
      .eq("id", clienteId);

    // ── Baixa de estoque para peças com peca_id vinculado ────────────────────
    const itensPeca = (itens ?? []).filter(
      (i: { tipo: string; peca_id?: string }) => i.tipo === "peca" && i.peca_id
    );
    for (const item of itensPeca as { tipo: string; peca_id: string; quantidade: number }[]) {
      const { data: peca } = await supabase
        .from("pecas").select("estoque_atual").eq("id", item.peca_id).single();
      if (peca) {
        const anterior = Number(peca.estoque_atual);
        const posterior = Math.max(0, anterior - Number(item.quantidade));
        await supabase.from("pecas")
          .update({ estoque_atual: posterior }).eq("id", item.peca_id);
        await supabase.from("movimentos_estoque").insert({
          oficina_id, peca_id: item.peca_id, os_id: os.id,
          tipo: "saida", quantidade: Number(item.quantidade),
          estoque_anterior: anterior, estoque_posterior: posterior,
          motivo: `OS #${os.numero}`,
        });
      }
    }

    // ── Notificação WhatsApp ao criar OS ─────────────────────────────────────
    try {
      const { data: cli } = await supabase
        .from("clientes").select("nome, whatsapp, telefone").eq("id", clienteId).single();
      const { data: vei } = veiculoId
        ? await supabase.from("veiculos").select("marca, modelo, placa").eq("id", veiculoId).single()
        : { data: null };
      const { data: ofi } = await supabase
        .from("oficinas").select("nome").eq("id", oficina_id).single();
      const tel = cli?.whatsapp ?? cli?.telefone;
      if (tel) {
        const veiStr = [vei?.marca, vei?.modelo, vei?.placa ? "· " + vei.placa : ""].filter(Boolean).join(" ");
        await enviarWhatsApp(tel,
          `🔧 Olá, *${cli?.nome ?? "Cliente"}*!

` +
          `Sua OS *#${os.numero}* foi aberta em *${ofi?.nome ?? "nossa oficina"}*.
` +
          `🚗 Veículo: ${veiStr || "—"}
` +
          `📋 Problema: ${descricao_problema}

` +
          `Em breve enviaremos o orçamento. Qualquer dúvida é só responder! 👨‍🔧`
        );
      }
    } catch (e) { console.warn("[OS] Notificação falhou:", e); }

    return NextResponse.json({ ok: true, os_id: os.id, numero: os.numero });
  } catch (err) {
    console.error("Erro ao criar OS:", err);
    return NextResponse.json({ error: "Erro ao criar OS" }, { status: 500 });
  }
}
