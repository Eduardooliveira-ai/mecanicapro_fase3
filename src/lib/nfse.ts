// ============================================================
// MECANICAPRO — Integração NFe.io (NFS-e real)
// Docs: https://nfe.io/docs/nota-fiscal-servico/emissao/
//
// CONFIGURAÇÃO: adicione ao .env.local:
//   NFEIO_API_KEY=sua_chave_nfeio
//   NFEIO_COMPANY_ID=id_da_empresa_no_nfeio
// ============================================================

const NFEIO_BASE = "https://api.nfe.io/v1";

export interface NfseInput {
  os_numero: number;
  cliente: {
    nome: string;
    cpf_cnpj?: string | null;
    email?: string | null;
    endereco?: {
      logradouro?: string;
      numero?: string;
      bairro?: string;
      cidade?: string;
      estado?: string;
      cep?: string;
    } | null;
  };
  servicos: Array<{
    descricao: string;
    valor: number;
    quantidade: number;
  }>;
  total: number;
  municipio_codigo?: string; // código IBGE do município da oficina
}

export interface NfseResult {
  sucesso: boolean;
  numero?: string;
  chave?: string;
  link_pdf?: string;
  link_xml?: string;
  status?: string;
  erro?: string;
  fallback?: boolean; // true = IA foi usada como fallback
}

/**
 * Emite NFS-e real via NFe.io.
 * Se as variáveis não estiverem configuradas, retorna null para o caller
 * usar o fallback de IA.
 */
export async function emitirNfseReal(dados: NfseInput): Promise<NfseResult | null> {
  const apiKey    = process.env.NFEIO_API_KEY;
  const companyId = process.env.NFEIO_COMPANY_ID;

  if (!apiKey || !companyId) return null; // usar fallback IA

  try {
    // Montar payload NFe.io
    const payload = {
      cityServiceCode: "0107", // código de serviço — mecânica automotiva
      description: `Serviços mecânicos — OS #${dados.os_numero}. ${dados.servicos.map(s => s.descricao).join(", ")}`,
      servicesAmount: dados.total,
      borrower: {
        federalTaxNumber: dados.cliente.cpf_cnpj?.replace(/\D/g, "") ?? undefined,
        name: dados.cliente.nome,
        email: dados.cliente.email ?? undefined,
        address: dados.cliente.endereco
          ? {
              street:       dados.cliente.endereco.logradouro ?? "",
              number:       dados.cliente.endereco.numero ?? "S/N",
              district:     dados.cliente.endereco.bairro ?? "",
              city:         { ibgeCode: dados.municipio_codigo ?? "4314902" }, // POA padrão
              state:        dados.cliente.endereco.estado ?? "RS",
              postalCode:   dados.cliente.endereco.cep ?? "",
            }
          : undefined,
      },
    };

    const res = await fetch(`${NFEIO_BASE}/companies/${companyId}/serviceinvoices`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Basic ${Buffer.from(apiKey + ":").toString("base64")}`,
      },
      body: JSON.stringify(payload),
    });

    const data = await res.json();

    if (!res.ok) {
      return { sucesso: false, erro: data.message ?? `NFe.io retornou ${res.status}` };
    }

    return {
      sucesso: true,
      numero:    data.number ?? data.id,
      chave:     data.accessKey ?? data.id,
      link_pdf:  data.pdfUrl ?? undefined,
      link_xml:  data.xmlUrl ?? undefined,
      status:    data.flowStatus ?? "emitida",
    };
  } catch (err) {
    return { sucesso: false, erro: String(err) };
  }
}

/**
 * Consulta status de uma NFS-e já emitida
 */
export async function consultarNfse(invoiceId: string): Promise<{ status: string; pdf?: string } | null> {
  const apiKey    = process.env.NFEIO_API_KEY;
  const companyId = process.env.NFEIO_COMPANY_ID;
  if (!apiKey || !companyId) return null;

  try {
    const res = await fetch(`${NFEIO_BASE}/companies/${companyId}/serviceinvoices/${invoiceId}`, {
      headers: { "Authorization": `Basic ${Buffer.from(apiKey + ":").toString("base64")}` },
    });
    const data = await res.json();
    return { status: data.flowStatus ?? "desconhecido", pdf: data.pdfUrl };
  } catch {
    return null;
  }
}

/**
 * Cancela uma NFS-e
 */
export async function cancelarNfse(invoiceId: string): Promise<boolean> {
  const apiKey    = process.env.NFEIO_API_KEY;
  const companyId = process.env.NFEIO_COMPANY_ID;
  if (!apiKey || !companyId) return false;

  try {
    const res = await fetch(`${NFEIO_BASE}/companies/${companyId}/serviceinvoices/${invoiceId}`, {
      method: "DELETE",
      headers: { "Authorization": `Basic ${Buffer.from(apiKey + ":").toString("base64")}` },
    });
    return res.ok;
  } catch {
    return false;
  }
}
