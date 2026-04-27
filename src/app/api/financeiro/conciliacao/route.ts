import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

function makeSupabase() {
  const c = cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { cookies: { get: (n) => c.get(n)?.value, set: () => {}, remove: () => {} } }
  );
}

interface TransacaoBancaria {
  data: string;
  valor: number;
  tipo: "credito" | "debito";
  descricao: string;
  id_banco?: string;
}

interface ResultadoConciliacao {
  transacoes: TransacaoBancaria[];
  conciliados: { transacao: TransacaoBancaria; conta_id: string; descricao_conta: string }[];
  nao_conciliados: TransacaoBancaria[];
  novos_sugeridos: { transacao: TransacaoBancaria; tipo: "pagar" | "receber"; categoria: string }[];
}

function parseOFX(conteudo: string): TransacaoBancaria[] {
  const transacoes: TransacaoBancaria[] = [];
  const regex = /<STMTTRN>([\s\S]*?)<\/STMTTRN>/g;
  let match;

  while ((match = regex.exec(conteudo)) !== null) {
    const bloco = match[1];
    const getTag = (tag: string) => {
      const m = bloco.match(new RegExp(`<${tag}>([^<\n\r]+)`));
      return m ? m[1].trim() : "";
    };

    const trntype = getTag("TRNTYPE");
    const dtposted = getTag("DTPOSTED");
    const trnamt = getTag("TRNAMT");
    const memo = getTag("MEMO") || getTag("NAME");
    const fitid = getTag("FITID");

    if (!dtposted || !trnamt) continue;

    // Formatar data YYYYMMDD → YYYY-MM-DD
    const data = dtposted.length >= 8
      ? `${dtposted.slice(0,4)}-${dtposted.slice(4,6)}-${dtposted.slice(6,8)}`
      : dtposted;

    const valor = Math.abs(parseFloat(trnamt.replace(",", ".")));
    const tipo: "credito" | "debito" = trntype === "CREDIT" || parseFloat(trnamt) > 0 ? "credito" : "debito";

    transacoes.push({ data, valor, tipo, descricao: memo, id_banco: fitid });
  }

  return transacoes;
}

function parseCSV(conteudo: string): TransacaoBancaria[] {
  const linhas = conteudo.split("\n").filter(l => l.trim());
  if (linhas.length < 2) return [];

  const header = linhas[0].toLowerCase().split(/[;,]/);
  const dataIdx = header.findIndex(h => h.includes("data") || h.includes("date"));
  const valorIdx = header.findIndex(h => h.includes("valor") || h.includes("amount") || h.includes("value"));
  const descIdx = header.findIndex(h => h.includes("descri") || h.includes("memo") || h.includes("hist"));

  if (dataIdx < 0 || valorIdx < 0) return [];

  return linhas.slice(1).map(linha => {
    const cols = linha.split(/[;,]/);
    const valorRaw = (cols[valorIdx] ?? "0").replace(/[R$\s.]/g, "").replace(",", ".").trim();
    const valor = Math.abs(parseFloat(valorRaw) || 0);
    const tipo: "credito" | "debito" = parseFloat(valorRaw) >= 0 ? "credito" : "debito";
    return {
      data: (cols[dataIdx] ?? "").trim(),
      valor,
      tipo,
      descricao: descIdx >= 0 ? (cols[descIdx] ?? "").trim() : "Transação bancária",
    };
  }).filter(t => t.valor > 0);
}

// POST — processa extrato OFX ou CSV e retorna conciliação
export async function POST(req: NextRequest) {
  const supabase = makeSupabase();
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return NextResponse.json({ error: "Não autenticado" }, { status: 401 });

  const { data: mecanico } = await supabase
    .from("mecanicos").select("oficina_id").eq("auth_user_id", session.user.id).single();
  if (!mecanico) return NextResponse.json({ error: "Oficina não encontrada" }, { status: 404 });

  try {
    const { conteudo, formato } = await req.json(); // formato: "ofx" | "csv"
    if (!conteudo) return NextResponse.json({ error: "Conteúdo do extrato é obrigatório" }, { status: 400 });

    // Parse do extrato
    const transacoes: TransacaoBancaria[] =
      formato === "ofx" ? parseOFX(conteudo) : parseCSV(conteudo);

    if (transacoes.length === 0)
      return NextResponse.json({ error: "Nenhuma transação encontrada no arquivo" }, { status: 422 });

    // Buscar contas não pagas da oficina para conciliar
    const { data: contasPendentes } = await supabase
      .from("financeiro")
      .select("id, tipo, descricao, valor, vencimento, pago")
      .eq("oficina_id", mecanico.oficina_id)
      .eq("pago", false);

    const resultado: ResultadoConciliacao = {
      transacoes,
      conciliados: [],
      nao_conciliados: [],
      novos_sugeridos: [],
    };

    // Algoritmo de matching: valor ± 1% + data próxima (±5 dias)
    for (const trans of transacoes) {
      let conciliado = false;

      for (const conta of (contasPendentes ?? [])) {
        const diffValor = Math.abs(Number(conta.valor) - trans.valor) / Number(conta.valor);
        const diffDias = Math.abs(
          new Date(trans.data).getTime() - new Date(conta.vencimento).getTime()
        ) / (1000 * 60 * 60 * 24);

        const tipoMatch =
          (trans.tipo === "credito" && conta.tipo === "receber") ||
          (trans.tipo === "debito"  && conta.tipo === "pagar");

        if (tipoMatch && diffValor < 0.01 && diffDias <= 5) {
          resultado.conciliados.push({
            transacao: trans,
            conta_id: conta.id,
            descricao_conta: conta.descricao,
          });
          conciliado = true;
          break;
        }
      }

      if (!conciliado) {
        // Sugerir nova conta baseado na transação
        const categoria = categorizar(trans.descricao);
        resultado.novos_sugeridos.push({
          transacao: trans,
          tipo: trans.tipo === "credito" ? "receber" : "pagar",
          categoria,
        });
        resultado.nao_conciliados.push(trans);
      }
    }

    return NextResponse.json({
      ok: true,
      total: transacoes.length,
      conciliados: resultado.conciliados.length,
      nao_conciliados: resultado.nao_conciliados.length,
      resultado,
    });
  } catch (err) {
    console.error("Conciliação error:", err);
    return NextResponse.json({ error: "Erro ao processar extrato" }, { status: 500 });
  }
}

// PUT — confirmar conciliação (marcar contas como pagas)
export async function PUT(req: NextRequest) {
  const supabase = makeSupabase();
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return NextResponse.json({ error: "Não autenticado" }, { status: 401 });

  const { data: mecanico } = await supabase
    .from("mecanicos").select("oficina_id").eq("auth_user_id", session.user.id).single();

  try {
    const { confirmar, criar_novos } = await req.json();

    // Marcar contas conciliadas como pagas
    for (const item of (confirmar ?? [])) {
      await supabase.from("financeiro")
        .update({ pago: true, pago_em: item.data })
        .eq("id", item.conta_id)
        .eq("oficina_id", mecanico!.oficina_id);
    }

    // Criar novas contas das transações não conciliadas
    for (const item of (criar_novos ?? [])) {
      await supabase.from("financeiro").insert({
        oficina_id: mecanico!.oficina_id,
        tipo: item.tipo,
        descricao: item.descricao,
        valor: item.valor,
        vencimento: item.data,
        categoria: item.categoria,
        pago: true,
        pago_em: item.data,
      });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Conciliação PUT error:", err);
    return NextResponse.json({ error: "Erro ao confirmar conciliação" }, { status: 500 });
  }
}

function categorizar(descricao: string): string {
  const d = descricao.toLowerCase();
  if (d.includes("pix") || d.includes("ted") || d.includes("os #") || d.includes("oficina")) return "OS";
  if (d.includes("luz") || d.includes("energia") || d.includes("agua") || d.includes("aluguel")) return "Fixo";
  if (d.includes("peça") || d.includes("peca") || d.includes("auto") || d.includes("distribuidora")) return "Fornecedor";
  if (d.includes("salario") || d.includes("salário") || d.includes("folha")) return "Salário";
  if (d.includes("imposto") || d.includes("das ") || d.includes("inss") || d.includes("issqn")) return "Imposto";
  return "Outros";
}
