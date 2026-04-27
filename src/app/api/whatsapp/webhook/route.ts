import { NextRequest, NextResponse } from "next/server";
import { agenteVendas } from "@/lib/agentes";
import { createClient } from "@supabase/supabase-js";

// Cria cliente admin para o webhook (sem sessão de usuário)
function makeAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
}

// POST /api/whatsapp/webhook
// Recebe mensagens da Evolution API e aciona o Agente de Vendas
export async function GET() {
  // Validação de webhook pela Evolution API (ping)
  return NextResponse.json({ ok: true, status: "webhook ativo" });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    // Formato da Evolution API
    const { data, instance } = body;
    if (!data?.message?.conversation && !data?.message?.extendedTextMessage) {
      return NextResponse.json({ ok: true }); // ignorar outros tipos de mensagem
    }

    const texto = data.message.conversation ?? data.message.extendedTextMessage?.text ?? "";
    const telefone = (data.key?.remoteJid ?? "").replace("@s.whatsapp.net", "");

    if (!telefone) return NextResponse.json({ ok: true });

    const supabase = makeAdminClient();
    if (!supabase) {
      console.warn("Webhook: Supabase não configurado");
      return NextResponse.json({ ok: true });
    }

    // Identificar a oficina pelo nome da instância Evolution API
    // Convenção: instância = slug da oficina (ex: "mecanicapro" → busca pela oficina)
    let oficina_id: string | null = null;

    if (instance) {
      const { data: oficina } = await supabase
        .from("oficinas")
        .select("id")
        .ilike("nome", `%${instance}%`)
        .limit(1)
        .maybeSingle();
      oficina_id = oficina?.id ?? null;
    }

    // Buscar cliente pelo WhatsApp (dentro da oficina, se identificada)
    let clienteQuery = supabase
      .from("clientes")
      .select("id, nome, ultima_visita, total_gasto, oficina_id")
      .or(`whatsapp.eq.${telefone},telefone.eq.${telefone}`)
      .limit(1);

    if (oficina_id) clienteQuery = clienteQuery.eq("oficina_id", oficina_id);

    const { data: cliente } = await clienteQuery.maybeSingle();

    // Se encontrou o cliente, usa a oficina dele
    if (cliente && !oficina_id) oficina_id = cliente.oficina_id;

    // Buscar OS ativa do cliente
    const { data: osAtiva } = cliente
      ? await supabase
          .from("ordens_servico")
          .select("numero, total, status")
          .eq("cliente_id", cliente.id)
          .in("status", ["aprovada", "em_andamento", "orcamento"])
          .order("data_entrada", { ascending: false })
          .limit(1)
          .maybeSingle()
      : { data: null };

    // Acionar agente de vendas
    let resposta = "Recebemos sua mensagem! Em breve nossa equipe entra em contato. 👨‍🔧";
    if (process.env.ANTHROPIC_API_KEY) {
      try {
        resposta = await agenteVendas(texto, {
          cliente: cliente
            ? {
                nome: cliente.nome,
                historico: `Última visita: ${cliente.ultima_visita ?? "nunca"}, Total gasto: R$ ${cliente.total_gasto}`,
              }
            : undefined,
          os: osAtiva
            ? { numero: osAtiva.numero, total: osAtiva.total, status: osAtiva.status }
            : undefined,
        });
      } catch (agentErr) {
        console.error("Agente de vendas erro:", agentErr);
      }
    }

    // Enviar resposta via Evolution API
    const evolutionUrl = process.env.EVOLUTION_API_URL;
    const evolutionKey = process.env.EVOLUTION_API_KEY;
    const instanceName = instance ?? "mecanicapro";

    if (evolutionUrl && evolutionKey) {
      await fetch(`${evolutionUrl}/message/sendText/${instanceName}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: evolutionKey,
        },
        body: JSON.stringify({ number: telefone, text: resposta }),
      });
    }

    // Log da ação (se tiver oficina identificada)
    if (oficina_id) {
      await supabase.from("agente_logs").insert({
        oficina_id,
        agente: "vendas",
        acao: "responder_whatsapp",
        contexto: { telefone, mensagem: texto, cliente_encontrado: Boolean(cliente) },
        resultado: { resposta },
        sucesso: true,
      });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Webhook error:", err);
    return NextResponse.json({ error: "Erro interno" }, { status: 500 });
  }
}
