// ============================================================
// MECANICAPRO — Notificações de status de OS via WhatsApp
// ============================================================

import { enviarWhatsApp } from "./whatsapp";

export type OSStatus =
  | "orcamento" | "aprovada" | "em_andamento"
  | "concluida" | "faturada" | "cancelada";

interface DadosNotificacao {
  os_numero: number;
  cliente_nome: string;
  cliente_whatsapp: string | null;
  veiculo: string; // ex: "Honda Civic 2019 · ABC-1234"
  total: number;
  data_previsao?: string | null;
  oficina_nome: string;
  instancia_evolution?: string;
}

// ── Templates por status ──────────────────────────────────────────────────────
const TEMPLATES: Partial<Record<OSStatus, (d: DadosNotificacao) => string>> = {

  aprovada: (d) =>
    `✅ Olá, *${d.cliente_nome}*!\n\n` +
    `Seu orçamento da OS *#${d.os_numero}* foi aprovado.\n` +
    `🚗 Veículo: ${d.veiculo}\n` +
    `💰 Valor aprovado: *R$ ${d.total.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}*\n\n` +
    `Em breve iniciaremos os serviços. Qualquer dúvida, é só chamar! 👨‍🔧\n\n` +
    `_${d.oficina_nome}_`,

  em_andamento: (d) =>
    `🔧 Olá, *${d.cliente_nome}*!\n\n` +
    `Boa notícia! Os serviços no seu *${d.veiculo}* já começaram.\n` +
    `📋 OS *#${d.os_numero}*\n` +
    (d.data_previsao
      ? `📅 Previsão de entrega: *${new Date(d.data_previsao).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}*\n`
      : "") +
    `\nAvisaremos quando estiver pronto! 🚀\n\n` +
    `_${d.oficina_nome}_`,

  concluida: (d) =>
    `🎉 Olá, *${d.cliente_nome}*!\n\n` +
    `Seu *${d.veiculo}* está *pronto para retirada!* ✅\n\n` +
    `📋 OS *#${d.os_numero}*\n` +
    `💰 Valor total: *R$ ${d.total.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}*\n\n` +
    `Nosso horário de funcionamento: seg–sex 8h–18h / sáb 8h–12h.\n` +
    `Aguardamos você! 😊\n\n` +
    `_${d.oficina_nome}_`,

  faturada: (d) =>
    `🧾 Olá, *${d.cliente_nome}*!\n\n` +
    `A Nota Fiscal da OS *#${d.os_numero}* foi emitida.\n` +
    `💰 Valor: *R$ ${d.total.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}*\n\n` +
    `O documento será enviado por e-mail. Obrigado pela confiança! 🤝\n\n` +
    `_${d.oficina_nome}_`,

  cancelada: (d) =>
    `ℹ️ Olá, *${d.cliente_nome}*!\n\n` +
    `A OS *#${d.os_numero}* referente ao ${d.veiculo} foi cancelada.\n\n` +
    `Caso tenha dúvidas ou queira reagendar, entre em contato conosco.\n\n` +
    `_${d.oficina_nome}_`,
};

// ── Verificar se o status tem template de notificação ───────────────────────
export function statusTemNotificacao(status: OSStatus): boolean {
  return status in TEMPLATES;
}

// ── Função principal ─────────────────────────────────────────────────────────
export async function notificarClienteStatus(
  novoStatus: OSStatus,
  dados: DadosNotificacao
): Promise<{ enviou: boolean; motivo?: string }> {

  const template = TEMPLATES[novoStatus];
  if (!template) {
    return { enviou: false, motivo: `Status "${novoStatus}" não tem template de notificação` };
  }

  if (!dados.cliente_whatsapp) {
    return { enviou: false, motivo: "Cliente sem WhatsApp cadastrado" };
  }

  const mensagem = template(dados);

  const resultado = await enviarWhatsApp(
    dados.cliente_whatsapp,
    mensagem,
    dados.instancia_evolution ?? "mecanicapro"
  );

  if (!resultado.sucesso) {
    return { enviou: false, motivo: resultado.erro };
  }

  return { enviou: true };
}
