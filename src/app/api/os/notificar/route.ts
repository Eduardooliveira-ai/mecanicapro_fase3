import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { notificarClienteStatus, statusTemNotificacao } from "@/lib/notificacoes";
import type { OSStatus } from "@/lib/notificacoes";

function makeSupabase() {
  const c = cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { cookies: { get: (n) => c.get(n)?.value, set: () => {}, remove: () => {} } }
  );
}

// POST /api/os/notificar — reenvio manual da notificação de status
export async function POST(req: NextRequest) {
  const supabase = makeSupabase();
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return NextResponse.json({ error: "Não autenticado" }, { status: 401 });

  try {
    const { os_id } = await req.json();
    if (!os_id) return NextResponse.json({ error: "os_id obrigatório" }, { status: 400 });

    const { data: mecanico } = await supabase
      .from("mecanicos")
      .select("oficina_id")
      .eq("auth_user_id", session.user.id)
      .single();
    if (!mecanico) return NextResponse.json({ error: "Oficina não encontrada" }, { status: 404 });

    // Buscar OS com dados completos
    const { data: os, error } = await supabase
      .from("ordens_servico")
      .select(`
        *,
        clientes(nome, whatsapp, telefone),
        veiculos(marca, modelo, ano, placa),
        oficinas:oficina_id(nome)
      `)
      .eq("id", os_id)
      .eq("oficina_id", mecanico.oficina_id)
      .single();

    if (error || !os) return NextResponse.json({ error: "OS não encontrada" }, { status: 404 });

    if (!statusTemNotificacao(os.status as OSStatus)) {
      return NextResponse.json({
        ok: false,
        motivo: `Status "${os.status}" não tem mensagem de notificação configurada`,
      });
    }

    const whatsapp =
      (os.clientes as { whatsapp?: string; telefone?: string } | null)?.whatsapp ??
      (os.clientes as { whatsapp?: string; telefone?: string } | null)?.telefone ??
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

    const resultado = await notificarClienteStatus(os.status as OSStatus, {
      os_numero: os.numero,
      cliente_nome: (os.clientes as { nome?: string } | null)?.nome ?? "Cliente",
      cliente_whatsapp: whatsapp,
      veiculo: veiculo || "veículo",
      total: Number(os.total ?? 0),
      data_previsao: os.data_previsao,
      oficina_nome: (os.oficinas as { nome?: string } | null)?.nome ?? "Oficina",
    });

    // Log
    await supabase.from("agente_logs").insert({
      oficina_id: mecanico.oficina_id,
      agente: "vendas",
      acao: "reenviar_notificacao_os",
      contexto: { os_id, os_numero: os.numero, status: os.status },
      resultado,
      sucesso: resultado.enviou,
    });

    return NextResponse.json({ ok: resultado.enviou, ...resultado });
  } catch (err) {
    console.error("Erro ao notificar:", err);
    return NextResponse.json({ error: "Erro ao enviar notificação" }, { status: 500 });
  }
}
