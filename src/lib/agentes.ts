// ============================================================
// MECANICAPRO — Agentes de IA (Claude API)
// Arquivo: src/lib/agentes.ts
// ============================================================

import Anthropic from "@anthropic-ai/sdk";

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

// ============================================================
// AGENTE DE VENDAS
// Atende o cliente via WhatsApp, gera OS, cobra pagamento
// ============================================================
export async function agenteVendas(mensagemCliente: string, contexto: {
  cliente?: { nome: string; historico: string };
  os?: { numero: number; total: number; status: string };
  agenda?: string[];
}) {
  const system = `Você é o assistente de vendas da oficina mecânica MecanicaPro.
Seu nome é Max. Você atende clientes pelo WhatsApp com tom amigável e profissional.

Suas responsabilidades:
- Recepcionar clientes e entender o problema do veículo
- Informar status da Ordem de Serviço em tempo real
- Apresentar orçamentos de forma clara
- Confirmar agendamentos
- Cobrar pagamento via PIX e confirmar recebimento
- Avisar quando o veículo está pronto

REGRAS:
- Seja CONCISO. Máximo 3 parágrafos por mensagem.
- Use emojis com moderação (1-2 por mensagem)
- Nunca prometa prazos sem consultar a agenda
- Se não souber algo, transfira para o gestor
- Sempre confirme o nome do cliente

Contexto atual:
${JSON.stringify(contexto, null, 2)}`;

  const response = await anthropic.messages.create({
    model: "claude-sonnet-4-20250514",
    max_tokens: 500,
    system,
    messages: [{ role: "user", content: mensagemCliente }],
  });

  return response.content[0].type === "text" ? response.content[0].text : "";
}

// ============================================================
// AGENTE DE COMPRAS
// Cota peças, compara preços, faz pedidos
// ============================================================
export async function agenteCompras(solicitacao: {
  pecas: Array<{ nome: string; quantidade: number; codigo?: string }>;
  os_numero: number;
  fornecedores: Array<{ nome: string; whatsapp: string }>;
}) {
  const system = `Você é o agente de compras da oficina MecanicaPro.
Sua função é criar mensagens de cotação profissionais para fornecedores via WhatsApp.

Para cada fornecedor, gere uma mensagem de cotação formatada com:
- Identificação da oficina
- Lista de peças com código e quantidade
- Número da OS para referência
- Solicitação de prazo de entrega e disponibilidade

Responda em JSON com o formato:
{
  "mensagens": [
    {
      "fornecedor": "nome",
      "whatsapp": "numero",
      "mensagem": "texto da mensagem"
    }
  ]
}`;

  const response = await anthropic.messages.create({
    model: "claude-sonnet-4-20250514",
    max_tokens: 1000,
    system,
    messages: [{
      role: "user",
      content: `Gere mensagens de cotação para:\n${JSON.stringify(solicitacao, null, 2)}`
    }],
  });

  const text = response.content[0].type === "text" ? response.content[0].text : "{}";
  try {
    return JSON.parse(text.replace(/```json|```/g, "").trim());
  } catch {
    return { mensagens: [] };
  }
}

// ============================================================
// AGENTE FINANCEIRO
// Lê boletos, organiza contas, concilia banco
// ============================================================
export async function agenteLerBoleto(textoBoleto: string) {
  const system = `Você é o agente financeiro da MecanicaPro especializado em leitura de boletos bancários.
Extraia as informações do boleto e retorne APENAS JSON válido no formato:
{
  "fornecedor": "nome ou null",
  "valor": 0.00,
  "vencimento": "YYYY-MM-DD",
  "codigo_barras": "string",
  "linha_digitavel": "string ou null",
  "banco": "nome do banco ou null"
}`;

  const response = await anthropic.messages.create({
    model: "claude-sonnet-4-20250514",
    max_tokens: 300,
    system,
    messages: [{ role: "user", content: `Extraia dados do boleto:\n${textoBoleto}` }],
  });

  const text = response.content[0].type === "text" ? response.content[0].text : "{}";
  try {
    return JSON.parse(text.replace(/```json|```/g, "").trim());
  } catch {
    return null;
  }
}

// ============================================================
// AGENTE ORQUESTRADOR
// Decide qual agente acionar em cada situação
// ============================================================
export async function agenteOrquestrador(evento: {
  tipo: string;
  dados: Record<string, unknown>;
}) {
  const system = `Você é o orquestrador dos agentes da MecanicaPro.
Analise o evento e decida qual ação tomar.

Retorne JSON:
{
  "acao": "notificar_gestor | acionar_compras | acionar_vendas | acionar_financeiro | registrar",
  "agente": "compras | vendas | financeiro | nenhum",
  "prioridade": "alta | media | baixa",
  "mensagem": "descrição da ação tomada",
  "dados": {}
}`;

  const response = await anthropic.messages.create({
    model: "claude-sonnet-4-20250514",
    max_tokens: 300,
    system,
    messages: [{
      role: "user",
      content: `Evento recebido:\n${JSON.stringify(evento, null, 2)}`
    }],
  });

  const text = response.content[0].type === "text" ? response.content[0].text : "{}";
  try {
    return JSON.parse(text.replace(/```json|```/g, "").trim());
  } catch {
    return { acao: "registrar", agente: "nenhum", prioridade: "baixa" };
  }
}

// ============================================================
// DIAGNÓSTICO ASSISTIDO POR IA
// Mecânico descreve sintomas, IA sugere causas e peças
// ============================================================
export async function diagnosticarVeiculo(dados: {
  sintomas: string;
  veiculo: { marca: string; modelo: string; ano: number; km: number };
  historico?: string;
}) {
  const system = `Você é um mecânico especialista com 20 anos de experiência.
Analise os sintomas e o histórico do veículo e forneça um diagnóstico técnico.

Retorne JSON:
{
  "causas_provaveis": ["causa1", "causa2"],
  "pecas_necessarias": [
    { "nome": "nome da peça", "codigo_ref": "codigo ou null", "urgencia": "alta|media|baixa" }
  ],
  "servicos_necessarios": ["servico1"],
  "tempo_estimado_horas": 2,
  "observacoes": "texto",
  "nivel_urgencia": "imediato|normal|preventivo"
}`;

  const response = await anthropic.messages.create({
    model: "claude-sonnet-4-20250514",
    max_tokens: 600,
    system,
    messages: [{
      role: "user",
      content: `Sintomas: ${dados.sintomas}\nVeículo: ${dados.veiculo.marca} ${dados.veiculo.modelo} ${dados.veiculo.ano} - ${dados.veiculo.km}km\nHistórico: ${dados.historico || "Sem histórico"}`
    }],
  });

  const text = response.content[0].type === "text" ? response.content[0].text : "{}";
  try {
    return JSON.parse(text.replace(/```json|```/g, "").trim());
  } catch {
    return null;
  }
}

// ============================================================
// AGENTE FINANCEIRO — Leitura de boleto por IMAGEM (Claude Vision)
// ============================================================
export async function agenteLerBoletoImagem(
  base64: string,
  mediaType: "image/jpeg" | "image/png" | "image/webp" | "application/pdf" = "image/jpeg"
) {
  const system = `Você é especialista em documentos financeiros brasileiros.
Analise a imagem do boleto bancário e extraia os dados com precisão.
Retorne APENAS JSON válido, sem markdown, no formato:
{
  "fornecedor": "nome do cedente/favorecido ou null",
  "valor": 0.00,
  "vencimento": "YYYY-MM-DD",
  "codigo_barras": "código numérico sem espaços",
  "linha_digitavel": "linha digitável formatada ou null",
  "banco": "nome do banco ou null",
  "descricao": "descrição do documento ou null"
}`;

  const response = await anthropic.messages.create({
    model: "claude-sonnet-4-20250514",
    max_tokens: 400,
    system,
    messages: [{
      role: "user",
      content: [
        {
          type: "image",
          source: { type: "base64", media_type: mediaType, data: base64 },
        },
        { type: "text", text: "Extraia todos os dados deste boleto bancário." },
      ],
    }],
  });

  const text = response.content[0].type === "text" ? response.content[0].text : "{}";
  try {
    return JSON.parse(text.replace(/```json|```/g, "").trim());
  } catch {
    return null;
  }
}

// ============================================================
// AGENTE FINANCEIRO — Emissão de NF-e (estrutura + validação)
// ============================================================
export async function agenteEmitirNFe(dados: {
  os_numero: number;
  oficina: { nome: string; cnpj: string; cidade: string; estado: string };
  cliente: { nome: string; cpf_cnpj?: string | null; email?: string | null };
  itens: Array<{ descricao: string; tipo: string; quantidade: number; preco_unitario: number; total: number }>;
  total: number;
  forma_pagamento?: string | null;
}) {
  const system = `Você é especialista em NF-e (Nota Fiscal eletrônica) brasileira.
Gere os dados estruturados para emissão de uma NF-e de serviços (NFS-e) para oficina mecânica.
Retorne APENAS JSON válido:
{
  "numero": "número sequencial",
  "serie": "1",
  "natureza_operacao": "PRESTAÇÃO DE SERVIÇOS",
  "data_emissao": "YYYY-MM-DDTHH:mm:ss",
  "chave_acesso": "chave de 44 dígitos simulada",
  "emitente": { "nome": "", "cnpj": "", "cidade": "", "estado": "" },
  "destinatario": { "nome": "", "cpf_cnpj": "", "email": "" },
  "itens": [{ "descricao": "", "cfop": "5933", "ncm": "", "quantidade": 1, "valor_unitario": 0, "valor_total": 0 }],
  "totais": { "base_calculo": 0, "valor_iss": 0, "aliquota_iss": 0.05, "valor_nota": 0 },
  "forma_pagamento": "",
  "observacoes": "OS #NUMERO - Serviços de mecânica automotiva"
}`;

  const response = await anthropic.messages.create({
    model: "claude-sonnet-4-20250514",
    max_tokens: 800,
    system,
    messages: [{
      role: "user",
      content: `Emita NF-e para:\n${JSON.stringify(dados, null, 2)}`,
    }],
  });

  const text = response.content[0].type === "text" ? response.content[0].text : "{}";
  try {
    return JSON.parse(text.replace(/```json|```/g, "").trim());
  } catch {
    return null;
  }
}
