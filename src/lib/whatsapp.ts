// ============================================================
// MECANICAPRO — Helper de envio WhatsApp (Evolution API)
// ============================================================

export interface EnvioWhatsApp {
  sucesso: boolean;
  erro?: string;
}

/**
 * Envia uma mensagem de texto via Evolution API.
 * @param telefone  Número no formato E.164 sem + (ex: "5551999990000")
 * @param texto     Mensagem a enviar
 * @param instancia Nome da instância na Evolution API (default: "mecanicapro")
 */
export async function enviarWhatsApp(
  telefone: string,
  texto: string,
  instancia = "mecanicapro"
): Promise<EnvioWhatsApp> {
  const url  = process.env.EVOLUTION_API_URL;
  const key  = process.env.EVOLUTION_API_KEY;

  if (!url || !key) {
    console.warn("[WhatsApp] EVOLUTION_API_URL ou EVOLUTION_API_KEY não configurados.");
    return { sucesso: false, erro: "Evolution API não configurada" };
  }

  // Sanitizar: remover tudo que não for dígito
  const numero = telefone.replace(/\D/g, "");
  if (!numero || numero.length < 10) {
    return { sucesso: false, erro: "Número de telefone inválido" };
  }

  try {
    const res = await fetch(`${url}/message/sendText/${instancia}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: key,
      },
      body: JSON.stringify({ number: numero, text: texto }),
    });

    if (!res.ok) {
      const body = await res.text();
      console.error("[WhatsApp] Erro na Evolution API:", res.status, body);
      return { sucesso: false, erro: `Evolution API retornou ${res.status}` };
    }

    return { sucesso: true };
  } catch (err) {
    console.error("[WhatsApp] Falha ao enviar:", err);
    return { sucesso: false, erro: String(err) };
  }
}
