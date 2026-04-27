"use client";

import Sidebar from "@/components/layout/Sidebar";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { Skeleton } from "@/components/ui/Skeleton";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useOficinaId } from "@/hooks/useOficinaId";
import { useState, useRef, useMemo } from "react";
import {
  Plus, TrendingUp, TrendingDown, DollarSign, Upload,
  Copy, CheckCircle, X, FileText, Loader2, AlertCircle,
  Receipt, RefreshCw,
} from "lucide-react";
import { clsx } from "clsx";

// ── Tipos ─────────────────────────────────────────────────────────────────────
interface Conta {
  id: string;
  tipo: "pagar" | "receber";
  descricao: string;
  valor: number;
  vencimento: string;
  pago: boolean;
  pago_em?: string | null;
  categoria?: string | null;
  codigo_barras?: string | null;
  os_id?: string | null;
}

// ── Helpers ───────────────────────────────────────────────────────────────────
function diasParaVencer(vencimento: string) {
  const hoje = new Date();
  hoje.setHours(0, 0, 0, 0);
  const v = new Date(vencimento + "T12:00:00");
  return Math.round((v.getTime() - hoje.getTime()) / (1000 * 60 * 60 * 24));
}

function badgeVencimento(conta: Conta) {
  if (conta.pago) return { label: "Pago", cls: "bg-green-900 text-green-300" };
  const dias = diasParaVencer(conta.vencimento);
  if (dias < 0)  return { label: `Vencido há ${Math.abs(dias)}d`, cls: "bg-red-900 text-red-300" };
  if (dias === 0) return { label: "Vence hoje", cls: "bg-red-900 text-red-300" };
  if (dias <= 3)  return { label: `${dias}d`, cls: "bg-amber-900 text-amber-300" };
  return               { label: `${dias}d`, cls: "bg-slate-700 text-slate-300" };
}

// ── Hook de dados financeiros ─────────────────────────────────────────────────
function useFinanceiro(mes: string) {
  return useQuery<{ contas: Conta[] }>({
    queryKey: ["financeiro", mes],
    queryFn: async () => {
      const res = await fetch(`/api/financeiro?mes=${mes}`);
      if (!res.ok) throw new Error("Erro ao buscar contas");
      return res.json();
    },
    staleTime: 1000 * 30,
  });
}

// ── Modal: Lançar Boleto ──────────────────────────────────────────────────────
function ModalBoleto({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [modo, setModo] = useState<"upload" | "texto">("upload");
  const [texto, setTexto] = useState("");
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [processando, setProcessando] = useState(false);
  const [resultado, setResultado] = useState<Record<string, unknown> | null>(null);
  const [erro, setErro] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  async function processar() {
    setProcessando(true);
    setErro("");
    try {
      let body: Record<string, unknown>;

      if (modo === "upload" && arquivo) {
        // Converter para base64
        const base64 = await new Promise<string>((res, rej) => {
          const r = new FileReader();
          r.onload = () => res((r.result as string).split(",")[1]);
          r.onerror = () => rej(new Error("Falha ao ler arquivo"));
          r.readAsDataURL(arquivo);
        });
        const mt = arquivo.type === "application/pdf" ? "image/jpeg" : (arquivo.type as "image/jpeg" | "image/png");
        body = { imagem_base64: base64, media_type: mt };
      } else if (modo === "texto" && texto.trim()) {
        body = { texto: texto.trim() };
      } else {
        setErro("Selecione um arquivo ou cole o código de barras.");
        return;
      }

      const res = await fetch("/api/financeiro/boleto", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setResultado(data.dados);
    } catch (e: unknown) {
      setErro(e instanceof Error ? e.message : "Erro ao processar boleto");
    } finally {
      setProcessando(false);
    }
  }

  function confirmar() {
    onSaved();
    onClose();
  }

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50">
      <div className="bg-surface-card border border-surface-border rounded-xl p-6 w-full max-w-lg shadow-2xl">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2 className="font-semibold text-white">Lançar Boleto com IA</h2>
            <p className="text-xs text-slate-500 mt-0.5">A IA lê e preenche tudo automaticamente</p>
          </div>
          <button onClick={onClose} className="text-slate-500 hover:text-white"><X size={18} /></button>
        </div>

        {!resultado ? (
          <>
            {/* Selector de modo */}
            <div className="flex gap-2 mb-4">
              {(["upload", "texto"] as const).map((m) => (
                <button
                  key={m}
                  onClick={() => setModo(m)}
                  className={clsx(
                    "px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors",
                    modo === m ? "bg-brand text-black border-brand" : "bg-surface-hover border-surface-border text-slate-400"
                  )}
                >
                  {m === "upload" ? "📎 Upload imagem/PDF" : "⌨️ Código de barras"}
                </button>
              ))}
            </div>

            {modo === "upload" ? (
              <div
                onClick={() => inputRef.current?.click()}
                className={clsx(
                  "border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-colors mb-4",
                  arquivo ? "border-brand bg-brand/5" : "border-surface-border hover:border-slate-500"
                )}
              >
                <input
                  ref={inputRef}
                  type="file"
                  accept="image/*,application/pdf"
                  className="hidden"
                  onChange={(e) => setArquivo(e.target.files?.[0] ?? null)}
                />
                <Upload size={24} className={clsx("mx-auto mb-2", arquivo ? "text-brand" : "text-slate-500")} />
                {arquivo ? (
                  <p className="text-sm text-brand font-medium">{arquivo.name}</p>
                ) : (
                  <>
                    <p className="text-sm text-slate-400">Clique ou arraste a imagem / PDF do boleto</p>
                    <p className="text-xs text-slate-600 mt-1">JPG, PNG ou PDF</p>
                  </>
                )}
              </div>
            ) : (
              <textarea
                className="input-dark w-full font-mono text-xs resize-none mb-4"
                rows={4}
                placeholder={"Cole o código de barras ou a linha digitável aqui...\n\nEx: 34191.09008 01043.510047 91020.150008 5 000000012400"}
                value={texto}
                onChange={(e) => setTexto(e.target.value)}
              />
            )}

            {erro && (
              <div className="flex items-center gap-2 text-red-400 text-xs mb-3">
                <AlertCircle size={13} /> {erro}
              </div>
            )}

            <div className="flex gap-3">
              <button onClick={onClose} className="btn-secondary flex-1">Cancelar</button>
              <button
                onClick={processar}
                disabled={processando || (modo === "upload" ? !arquivo : !texto.trim())}
                className="btn-primary flex-1 flex items-center justify-center gap-2"
              >
                {processando ? <Loader2 size={14} className="animate-spin" /> : null}
                {processando ? "Processando..." : "Processar com IA ✨"}
              </button>
            </div>
          </>
        ) : (
          /* Resultado extraído */
          <div className="space-y-4">
            <div className="bg-green-950 border border-green-800 rounded-xl p-4">
              <div className="flex items-center gap-2 mb-3">
                <CheckCircle size={16} className="text-green-400" />
                <p className="text-sm font-semibold text-green-300">Boleto lido com sucesso!</p>
              </div>
              <div className="grid grid-cols-2 gap-2 text-sm">
                <div>
                  <p className="text-xs text-slate-500">Favorecido</p>
                  <p className="text-white">{String(resultado.fornecedor ?? "—")}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Valor</p>
                  <p className="text-green-400 font-bold">
                    R$ {Number(resultado.valor ?? 0).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Vencimento</p>
                  <p className="text-white">
                    {resultado.vencimento
                      ? new Date(String(resultado.vencimento) + "T12:00:00").toLocaleDateString("pt-BR")
                      : "—"}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Banco</p>
                  <p className="text-white">{String(resultado.banco ?? "—")}</p>
                </div>
              </div>
              {resultado.codigo_barras && (
                <div className="mt-3">
                  <p className="text-xs text-slate-500 mb-1">Código de barras</p>
                  <code className="text-xs text-slate-400 break-all">{String(resultado.codigo_barras)}</code>
                </div>
              )}
            </div>
            <p className="text-xs text-slate-500">O boleto foi salvo nas suas contas a pagar.</p>
            <div className="flex gap-3">
              <button onClick={() => setResultado(null)} className="btn-secondary flex items-center gap-1.5">
                <RefreshCw size={13} /> Processar outro
              </button>
              <button onClick={confirmar} className="btn-primary flex-1">Fechar</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ── Modal: Nova Conta manual ──────────────────────────────────────────────────
function ModalNovaConta({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");
  const [form, setForm] = useState({ tipo: "pagar", descricao: "", valor: "", vencimento: "", categoria: "" });

  function set(f: string, v: string) { setForm((p) => ({ ...p, [f]: v })); }

  async function salvar() {
    if (!form.descricao || !form.valor || !form.vencimento) { setErro("Preencha todos os campos obrigatórios"); return; }
    setSalvando(true);
    try {
      const res = await fetch("/api/financeiro", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, valor: Number(form.valor) }),
      });
      if (!res.ok) throw new Error((await res.json()).error);
      onSaved();
      onClose();
    } catch (e: unknown) {
      setErro(e instanceof Error ? e.message : "Erro ao salvar");
    } finally {
      setSalvando(false);
    }
  }

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50">
      <div className="bg-surface-card border border-surface-border rounded-xl p-6 w-full max-w-md shadow-2xl">
        <div className="flex items-center justify-between mb-5">
          <h2 className="font-semibold text-white">Nova Conta</h2>
          <button onClick={onClose} className="text-slate-500 hover:text-white"><X size={18} /></button>
        </div>
        <div className="space-y-3">
          <div>
            <label className="text-xs text-slate-500 mb-1 block">Tipo *</label>
            <div className="flex gap-2">
              {(["pagar", "receber"] as const).map((t) => (
                <button key={t} onClick={() => set("tipo", t)}
                  className={clsx("flex-1 py-2 rounded-lg text-sm font-medium border transition-colors",
                    form.tipo === t
                      ? t === "pagar" ? "bg-red-900 border-red-700 text-red-200" : "bg-green-900 border-green-700 text-green-200"
                      : "border-surface-border text-slate-400"
                  )}>
                  {t === "pagar" ? "💸 A Pagar" : "💰 A Receber"}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="text-xs text-slate-500 mb-1 block">Descrição *</label>
            <input className="input-dark w-full" placeholder="Ex: Aluguel abril" value={form.descricao} onChange={(e) => set("descricao", e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-slate-500 mb-1 block">Valor *</label>
              <input className="input-dark w-full" type="number" placeholder="0,00" value={form.valor} onChange={(e) => set("valor", e.target.value)} />
            </div>
            <div>
              <label className="text-xs text-slate-500 mb-1 block">Vencimento *</label>
              <input className="input-dark w-full" type="date" value={form.vencimento} onChange={(e) => set("vencimento", e.target.value)} />
            </div>
          </div>
          <div>
            <label className="text-xs text-slate-500 mb-1 block">Categoria</label>
            <select className="input-dark w-full" value={form.categoria} onChange={(e) => set("categoria", e.target.value)}>
              <option value="">Selecionar...</option>
              {["OS", "Fornecedor", "Fixo", "Imposto", "Salário", "Outros"].map((c) => <option key={c}>{c}</option>)}
            </select>
          </div>
        </div>
        {erro && <p className="text-red-400 text-xs mt-3">{erro}</p>}
        <div className="flex gap-3 mt-5">
          <button onClick={onClose} className="btn-secondary flex-1">Cancelar</button>
          <button onClick={salvar} disabled={salvando} className="btn-primary flex-1 flex items-center justify-center gap-2">
            {salvando ? <Loader2 size={14} className="animate-spin" /> : null}
            {salvando ? "Salvando..." : "Salvar"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Página principal ──────────────────────────────────────────────────────────
export default function FinanceiroPage() {
  const queryClient = useQueryClient();
  const { oficinaId } = useOficinaId();
  const [aba, setAba] = useState<"contas" | "boletos" | "dre" | "conciliacao">("contas");
  const [modalBoleto, setModalBoleto] = useState(false);
  const [modalConta, setModalConta] = useState(false);
  const [copiado, setCopiado] = useState<string | null>(null);
  const [nfeEmitindo, setNfeEmitindo] = useState<string | null>(null);
  const [nfeSucesso, setNfeSucesso] = useState<string | null>(null);
  const [extratoTexto, setExtratoTexto] = useState("");
  const [formatoExtrato, setFormatoExtrato] = useState<"ofx" | "csv">("ofx");
  const [processandoExtrato, setProcessandoExtrato] = useState(false);
  const [resultadoConciliacao, setResultadoConciliacao] = useState<{
    total: number; conciliados: number; nao_conciliados: number;
    resultado: { conciliados: { transacao: { data: string; valor: number; descricao: string }; conta_id: string; descricao_conta: string }[];
      novos_sugeridos: { transacao: { data: string; valor: number; tipo: string; descricao: string }; tipo: string; categoria: string }[] };
  } | null>(null);
  const [confirmandoConciliacao, setConfirmandoConciliacao] = useState(false);

  // Mês atual
  const mesAtual = new Date().toISOString().slice(0, 7); // "2026-04"
  const mesLabel = new Date().toLocaleDateString("pt-BR", { month: "long", year: "numeric" });

  const { data, isLoading, isError } = useFinanceiro(mesAtual);
  const contas: Conta[] = data?.contas ?? [];

  const markPaid = useMutation({
    mutationFn: async ({ id, pago }: { id: string; pago: boolean }) => {
      const res = await fetch("/api/financeiro", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, pago }),
      });
      if (!res.ok) throw new Error("Erro ao atualizar");
      return res.json();
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["financeiro"] }),
  });

  async function emitirNFe(os_id: string) {
    setNfeEmitindo(os_id);
    try {
      const res = await fetch("/api/financeiro/nfe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ os_id }),
      });
      if (!res.ok) throw new Error((await res.json()).error);
      setNfeSucesso(os_id);
      queryClient.invalidateQueries({ queryKey: ["financeiro"] });
      setTimeout(() => setNfeSucesso(null), 3000);
    } catch (e) {
      alert(e instanceof Error ? e.message : "Erro ao emitir NF-e");
    } finally {
      setNfeEmitindo(null);
    }
  }

  function copiarCodigo(id: string, codigo: string) {
    navigator.clipboard.writeText(codigo);
    setCopiado(id);
    setTimeout(() => setCopiado(null), 2000);
  }

  // Resumos
  const resumo = useMemo(() => {
    const receber  = contas.filter((c) => c.tipo === "receber" && !c.pago).reduce((a, c) => a + c.valor, 0);
    const pagar    = contas.filter((c) => c.tipo === "pagar"   && !c.pago).reduce((a, c) => a + c.valor, 0);
    const recebido = contas.filter((c) => c.tipo === "receber" && c.pago ).reduce((a, c) => a + c.valor, 0);
    const saldo = recebido + receber - pagar;
    return { receber, pagar, recebido, saldo };
  }, [contas]);

  // DRE calculado dos dados reais
  const dre = useMemo(() => {
    const receitaBruta = contas.filter((c) => c.tipo === "receber" && c.pago).reduce((a, c) => a + c.valor, 0);
    const custoFornecedores = contas.filter((c) => c.tipo === "pagar" && c.categoria === "Fornecedor").reduce((a, c) => a + c.valor, 0);
    const fixos = contas.filter((c) => c.tipo === "pagar" && c.categoria === "Fixo").reduce((a, c) => a + c.valor, 0);
    const outros = contas.filter((c) => c.tipo === "pagar" && !["Fornecedor", "Fixo"].includes(c.categoria ?? "")).reduce((a, c) => a + c.valor, 0);
    const lucroBruto = receitaBruta - custoFornecedores;
    const lucroLiquido = lucroBruto - fixos - outros;
    return [
      { label: "Receita bruta (pago)",     valor: receitaBruta,       tipo: "receita"  },
      { label: "(-) Custo de fornecedores",valor: -custoFornecedores, tipo: "custo"    },
      { label: "(=) Lucro bruto",          valor: lucroBruto,         tipo: "subtotal" },
      { label: "(-) Custos fixos",         valor: -fixos,             tipo: "custo"    },
      { label: "(-) Outros custos",        valor: -outros,            tipo: "custo"    },
      { label: "(=) Resultado líquido",    valor: lucroLiquido,       tipo: "total"    },
    ];
  }, [contas]);

  const boletos = contas.filter((c) => c.tipo === "pagar" && c.codigo_barras);
  const contasOS = contas.filter((c) => c.os_id);

  function refresh() {
    queryClient.invalidateQueries({ queryKey: ["financeiro"] });
  }

  return (
    <>
      {modalBoleto && (
        <ModalBoleto onClose={() => setModalBoleto(false)} onSaved={refresh} />
      )}
      {modalConta && (
        <ModalNovaConta onClose={() => setModalConta(false)} onSaved={refresh} />
      )}

      <div className="flex min-h-screen">
        <Sidebar />
        <main className="flex-1 ml-56 p-6">
          {/* Header */}
          <div className="flex items-center justify-between mb-6">
            <div>
              <h1 className="text-xl font-bold text-white">Financeiro</h1>
              <p className="text-sm text-slate-500 capitalize">{mesLabel}</p>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => setModalBoleto(true)}
                className="btn-secondary flex items-center gap-2 text-sm"
              >
                <Upload size={14} /> Lançar Boleto IA
              </button>
              <button
                onClick={() => setModalConta(true)}
                className="btn-primary flex items-center gap-2"
              >
                <Plus size={16} /> Nova Conta
              </button>
            </div>
          </div>

          {/* Cards de resumo */}
          {isLoading ? (
            <div className="grid grid-cols-4 gap-4 mb-6">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="card space-y-2">
                  <Skeleton className="h-3 w-24" />
                  <Skeleton className="h-7 w-32" />
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-4 gap-4 mb-6">
              <div className="card">
                <div className="flex items-center gap-2 mb-1">
                  <TrendingUp size={14} className="text-green-400" />
                  <p className="text-xs text-slate-500">A Receber</p>
                </div>
                <p className="text-xl font-bold text-green-400">
                  R$ {resumo.receber.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                </p>
              </div>
              <div className="card">
                <div className="flex items-center gap-2 mb-1">
                  <TrendingDown size={14} className="text-red-400" />
                  <p className="text-xs text-slate-500">A Pagar</p>
                </div>
                <p className="text-xl font-bold text-red-400">
                  R$ {resumo.pagar.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                </p>
              </div>
              <div className="card">
                <div className="flex items-center gap-2 mb-1">
                  <CheckCircle size={14} className="text-blue-400" />
                  <p className="text-xs text-slate-500">Recebido no mês</p>
                </div>
                <p className="text-xl font-bold text-blue-400">
                  R$ {resumo.recebido.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                </p>
              </div>
              <div className="card">
                <div className="flex items-center gap-2 mb-1">
                  <DollarSign size={14} className={resumo.saldo >= 0 ? "text-green-400" : "text-red-400"} />
                  <p className="text-xs text-slate-500">Saldo projetado</p>
                </div>
                <p className={clsx("text-xl font-bold", resumo.saldo >= 0 ? "text-green-400" : "text-red-400")}>
                  R$ {resumo.saldo.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                </p>
              </div>
            </div>
          )}

          {/* Abas */}
          <div className="flex gap-1 mb-5 border-b border-surface-border">
            {([ ["contas", "Contas"], ["boletos", `Boletos (${boletos.length})`], ["dre", "DRE"], ["conciliacao", "Conciliação"] ] as const).map(([v, l]) => (
              <button
                key={v}
                onClick={() => setAba(v)}
                className={clsx(
                  "px-4 py-2 text-sm font-medium transition-colors border-b-2 -mb-px",
                  aba === v ? "border-brand text-white" : "border-transparent text-slate-500 hover:text-slate-300"
                )}
              >
                {l}
              </button>
            ))}
          </div>

          <ErrorBoundary>
            {isError && (
              <div className="card p-4 border border-red-900 mb-4">
                <p className="text-red-400 text-sm">Erro ao carregar dados financeiros.</p>
              </div>
            )}

            {/* ── ABA: CONTAS ── */}
            {aba === "contas" && (
              <div className="card overflow-hidden p-0">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-surface-border">
                      {["Tipo", "Descrição", "Vencimento", "Valor", "Prazo", ""].map((h) => (
                        <th key={h} className="text-left text-xs text-slate-500 font-medium px-4 py-3">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {isLoading
                      ? Array.from({ length: 5 }).map((_, i) => (
                          <tr key={i} className="border-b border-surface-border">
                            <td className="px-4 py-3"><Skeleton className="h-5 w-16 rounded" /></td>
                            <td className="px-4 py-3"><Skeleton className="h-4 w-48" /></td>
                            <td className="px-4 py-3"><Skeleton className="h-4 w-24" /></td>
                            <td className="px-4 py-3"><Skeleton className="h-4 w-24" /></td>
                            <td className="px-4 py-3"><Skeleton className="h-5 w-16 rounded" /></td>
                            <td className="px-4 py-3"><Skeleton className="h-6 w-20 rounded" /></td>
                          </tr>
                        ))
                      : contas.map((c) => {
                          const badge = badgeVencimento(c);
                          const isOS = Boolean(c.os_id);
                          return (
                            <tr key={c.id} className="border-b border-surface-border hover:bg-surface-hover transition-colors">
                              <td className="px-4 py-3">
                                <span className={clsx("px-2 py-0.5 rounded text-xs font-medium",
                                  c.tipo === "receber" ? "bg-green-900 text-green-300" : "bg-red-900 text-red-300"
                                )}>
                                  {c.tipo === "receber" ? "Receber" : "Pagar"}
                                </span>
                              </td>
                              <td className="px-4 py-3">
                                <p className="text-sm text-slate-200">{c.descricao}</p>
                                <p className="text-xs text-slate-500">{c.categoria ?? "—"}</p>
                              </td>
                              <td className="px-4 py-3 text-sm text-slate-400">
                                {new Date(c.vencimento + "T12:00:00").toLocaleDateString("pt-BR")}
                              </td>
                              <td className="px-4 py-3">
                                <span className={clsx("text-sm font-semibold",
                                  c.tipo === "receber" ? "text-green-400" : "text-red-400"
                                )}>
                                  R$ {Number(c.valor).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                                </span>
                              </td>
                              <td className="px-4 py-3">
                                <span className={clsx("px-2 py-0.5 rounded text-xs font-medium", badge.cls)}>
                                  {badge.label}
                                </span>
                              </td>
                              <td className="px-4 py-3">
                                <div className="flex items-center gap-1.5">
                                  {/* Marcar pago */}
                                  {!c.pago ? (
                                    <button
                                      onClick={() => markPaid.mutate({ id: c.id, pago: true })}
                                      disabled={markPaid.isPending}
                                      className="px-2 py-1 text-xs bg-surface-border hover:bg-green-900 text-slate-400 hover:text-green-300 rounded-lg transition-colors"
                                      title="Marcar como pago"
                                    >
                                      ✓ Pagar
                                    </button>
                                  ) : (
                                    <button
                                      onClick={() => markPaid.mutate({ id: c.id, pago: false })}
                                      disabled={markPaid.isPending}
                                      className="px-2 py-1 text-xs text-slate-600 hover:text-slate-400 transition-colors"
                                      title="Desfazer pagamento"
                                    >
                                      Desfazer
                                    </button>
                                  )}
                                  {/* NF-e para OS */}
                                  {isOS && c.tipo === "receber" && (
                                    <button
                                      onClick={() => emitirNFe(c.os_id!)}
                                      disabled={nfeEmitindo === c.os_id}
                                      className={clsx(
                                        "flex items-center gap-1 px-2 py-1 text-xs rounded-lg transition-colors",
                                        nfeSucesso === c.os_id
                                          ? "bg-green-900 text-green-300"
                                          : "bg-purple-900/50 text-purple-300 hover:bg-purple-900"
                                      )}
                                      title="Emitir NF-e"
                                    >
                                      {nfeEmitindo === c.os_id ? (
                                        <Loader2 size={11} className="animate-spin" />
                                      ) : nfeSucesso === c.os_id ? (
                                        <CheckCircle size={11} />
                                      ) : (
                                        <Receipt size={11} />
                                      )}
                                      NF-e
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                  </tbody>
                </table>
                {!isLoading && contas.length === 0 && (
                  <div className="py-12 text-center">
                    <p className="text-slate-500 text-sm">Nenhuma conta lançada este mês</p>
                    <button onClick={() => setModalConta(true)} className="mt-2 text-brand text-sm hover:underline">
                      + Lançar primeira conta
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* ── ABA: BOLETOS ── */}
            {aba === "boletos" && (
              <div className="space-y-3">
                {boletos.length === 0 && (
                  <div className="py-12 text-center">
                    <FileText size={32} className="text-slate-600 mx-auto mb-3" />
                    <p className="text-slate-500 text-sm mb-2">Nenhum boleto lançado</p>
                    <button onClick={() => setModalBoleto(true)} className="btn-primary text-sm">
                      Lançar boleto com IA
                    </button>
                  </div>
                )}
                {boletos.map((b) => {
                  const badge = badgeVencimento(b);
                  const dias = diasParaVencer(b.vencimento);
                  return (
                    <div
                      key={b.id}
                      className={clsx(
                        "card border transition-colors",
                        dias <= 0 ? "border-red-800" : dias <= 3 ? "border-amber-800" : ""
                      )}
                    >
                      <div className="flex items-start justify-between mb-3">
                        <div>
                          <p className="font-semibold text-white">{b.descricao}</p>
                          <p className="text-xs text-slate-500 mt-0.5">
                            Vence em: {new Date(b.vencimento + "T12:00:00").toLocaleDateString("pt-BR")}
                          </p>
                        </div>
                        <div className="flex items-center gap-3">
                          <p className="text-lg font-bold text-red-400">
                            R$ {Number(b.valor).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                          </p>
                          <span className={clsx("px-2 py-0.5 rounded text-xs font-medium", badge.cls)}>
                            {badge.label}
                          </span>
                        </div>
                      </div>
                      <div className="bg-surface-hover rounded-lg px-3 py-2 flex items-center justify-between gap-3">
                        <code className="text-xs text-slate-400 truncate flex-1">{b.codigo_barras}</code>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            onClick={() => copiarCodigo(b.id, b.codigo_barras!)}
                            className={clsx(
                              "flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg transition-colors",
                              copiado === b.id
                                ? "bg-green-900 text-green-300"
                                : "bg-surface-border text-slate-300 hover:bg-surface-border/80"
                            )}
                          >
                            {copiado === b.id ? <><CheckCircle size={12} /> Copiado!</> : <><Copy size={12} /> Copiar</>}
                          </button>
                          {!b.pago && (
                            <button
                              onClick={() => markPaid.mutate({ id: b.id, pago: true })}
                              className="flex items-center gap-1.5 text-xs px-3 py-1.5 bg-green-900 text-green-300 hover:bg-green-800 rounded-lg transition-colors"
                            >
                              ✓ Pago
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* ── ABA: DRE ── */}
            {aba === "dre" && (
              <div className="grid grid-cols-2 gap-4">
                <div className="card">
                  <h3 className="text-sm font-semibold text-slate-300 mb-1 capitalize">DRE — {mesLabel}</h3>
                  <p className="text-xs text-slate-600 mb-4">Baseado nas contas lançadas no mês</p>
                  {isLoading ? (
                    <div className="space-y-2">
                      {Array.from({ length: 6 }).map((_, i) => (
                        <div key={i} className="flex justify-between py-2">
                          <Skeleton className="h-4 w-40" />
                          <Skeleton className="h-4 w-24" />
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="space-y-1">
                      {dre.map((item, i) => (
                        <div
                          key={i}
                          className={clsx("flex justify-between py-2",
                            item.tipo !== "total" && "border-b border-surface-border/50"
                          )}
                        >
                          <span className={clsx("text-sm",
                            item.tipo === "total"    ? "font-bold text-white"
                            : item.tipo === "subtotal" ? "font-semibold text-slate-200"
                            : "text-slate-400"
                          )}>
                            {item.label}
                          </span>
                          <span className={clsx("text-sm font-semibold",
                            item.tipo === "total"    ? "text-green-400 text-base"
                            : item.tipo === "subtotal" ? "text-blue-400"
                            : item.valor > 0 ? "text-green-400" : "text-red-400"
                          )}>
                            {item.valor < 0 ? "- " : ""}
                            R$ {Math.abs(item.valor).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="card">
                  <h3 className="text-sm font-semibold text-slate-300 mb-4">Distribuição de custos</h3>
                  {!isLoading && (
                    <div className="space-y-3">
                      {["Fornecedor", "Fixo", "OS", "Imposto", "Salário", "Outros"].map((cat) => {
                        const total = contas
                          .filter((c) => c.tipo === "pagar" && (c.categoria === cat || (!c.categoria && cat === "Outros")))
                          .reduce((a, c) => a + c.valor, 0);
                        const totalGeral = contas.filter((c) => c.tipo === "pagar").reduce((a, c) => a + c.valor, 0);
                        const pct = totalGeral > 0 ? (total / totalGeral) * 100 : 0;
                        if (total === 0) return null;
                        return (
                          <div key={cat}>
                            <div className="flex justify-between text-xs mb-1">
                              <span className="text-slate-400">{cat}</span>
                              <span className="text-slate-300">
                                R$ {total.toLocaleString("pt-BR", { minimumFractionDigits: 2 })} ({pct.toFixed(0)}%)
                              </span>
                            </div>
                            <div className="h-1.5 bg-surface-border rounded-full overflow-hidden">
                              <div
                                className="h-full bg-brand rounded-full transition-all"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                      {contas.filter((c) => c.tipo === "pagar").length === 0 && (
                        <p className="text-slate-600 text-sm text-center py-4">Sem custos lançados</p>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}
          {/* ── ABA: CONCILIAÇÃO ── */}
            {aba === "conciliacao" && (
              <div className="space-y-4">
                <div className="card">
                  <h3 className="text-sm font-semibold text-slate-200 mb-1">Importar extrato bancário</h3>
                  <p className="text-xs text-slate-500 mb-4">Importe o arquivo OFX do seu banco ou um CSV exportado. O sistema faz o matching automático com suas contas.</p>

                  <div className="flex gap-2 mb-3">
                    {(["ofx","csv"] as const).map(f => (
                      <button key={f} onClick={() => setFormatoExtrato(f)}
                        className={clsx("px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors uppercase",
                          formatoExtrato === f ? "bg-brand text-black border-brand" : "bg-surface-hover border-surface-border text-slate-400"
                        )}>{f}</button>
                    ))}
                  </div>

                  <textarea
                    className="input-dark w-full font-mono text-xs resize-none mb-3"
                    rows={8}
                    placeholder={formatoExtrato === "ofx"
                      ? "Cole o conteúdo do arquivo OFX aqui...

Exemplo:
<STMTTRN>
<TRNTYPE>DEBIT
<DTPOSTED>20260409
<TRNAMT>-1240.00
<MEMO>PIX Autopratense Pecas
</STMTTRN>"
                      : "Cole o CSV aqui (separado por ; ou ,):

data;descricao;valor
09/04/2026;PIX Autopratense;-1240.00
09/04/2026;Pagamento OS 1042;1250.00"
                    }
                    value={extratoTexto}
                    onChange={e => setExtratoTexto(e.target.value)}
                  />

                  <button
                    onClick={async () => {
                      if (!extratoTexto.trim()) return;
                      setProcessandoExtrato(true);
                      try {
                        const res = await fetch("/api/financeiro/conciliacao", {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ conteudo: extratoTexto, formato: formatoExtrato }),
                        });
                        const data = await res.json();
                        if (!res.ok) throw new Error(data.error);
                        setResultadoConciliacao(data);
                      } catch (e) {
                        alert(e instanceof Error ? e.message : "Erro ao processar extrato");
                      } finally { setProcessandoExtrato(false); }
                    }}
                    disabled={processandoExtrato || !extratoTexto.trim()}
                    className="btn-primary flex items-center gap-2"
                  >
                    {processandoExtrato ? <Loader2 size={14} className="animate-spin" /> : null}
                    {processandoExtrato ? "Processando..." : "Conciliar extrato"}
                  </button>
                </div>

                {resultadoConciliacao && (
                  <div className="space-y-4">
                    {/* Resumo */}
                    <div className="grid grid-cols-3 gap-3">
                      <div className="card text-center">
                        <p className="text-2xl font-bold text-white">{resultadoConciliacao.total}</p>
                        <p className="text-xs text-slate-500 mt-1">Transações importadas</p>
                      </div>
                      <div className="card text-center">
                        <p className="text-2xl font-bold text-green-400">{resultadoConciliacao.conciliados}</p>
                        <p className="text-xs text-slate-500 mt-1">Conciliadas automaticamente</p>
                      </div>
                      <div className="card text-center">
                        <p className="text-2xl font-bold text-amber-400">{resultadoConciliacao.nao_conciliados}</p>
                        <p className="text-xs text-slate-500 mt-1">Novas / não reconhecidas</p>
                      </div>
                    </div>

                    {/* Conciliadas */}
                    {resultadoConciliacao.resultado.conciliados.length > 0 && (
                      <div className="card">
                        <h3 className="text-sm font-semibold text-green-400 mb-3">
                          ✓ Conciliadas automaticamente ({resultadoConciliacao.resultado.conciliados.length})
                        </h3>
                        <div className="space-y-2">
                          {resultadoConciliacao.resultado.conciliados.map((item, i) => (
                            <div key={i} className="flex justify-between items-center py-2 border-b border-surface-border last:border-0">
                              <div>
                                <p className="text-sm text-slate-200">{item.transacao.descricao}</p>
                                <p className="text-xs text-slate-500">{item.descricao_conta} · {new Date(item.transacao.data + "T12:00:00").toLocaleDateString("pt-BR")}</p>
                              </div>
                              <span className="text-sm font-semibold text-green-400">
                                R$ {Number(item.transacao.valor).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Novas */}
                    {resultadoConciliacao.resultado.novos_sugeridos.length > 0 && (
                      <div className="card">
                        <h3 className="text-sm font-semibold text-amber-400 mb-3">
                          ⚠ Transações não reconhecidas ({resultadoConciliacao.resultado.novos_sugeridos.length})
                        </h3>
                        <p className="text-xs text-slate-500 mb-3">Estas serão criadas como novas contas ao confirmar.</p>
                        <div className="space-y-2">
                          {resultadoConciliacao.resultado.novos_sugeridos.map((item, i) => (
                            <div key={i} className="flex justify-between items-center py-2 border-b border-surface-border last:border-0">
                              <div>
                                <p className="text-sm text-slate-200">{item.transacao.descricao}</p>
                                <p className="text-xs text-slate-500">
                                  {item.tipo === "receber" ? "A receber" : "A pagar"} · {item.categoria} ·{" "}
                                  {new Date(item.transacao.data + "T12:00:00").toLocaleDateString("pt-BR")}
                                </p>
                              </div>
                              <span className={clsx("text-sm font-semibold", item.tipo === "receber" ? "text-green-400" : "text-red-400")}>
                                R$ {Number(item.transacao.valor).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    <button
                      onClick={async () => {
                        setConfirmandoConciliacao(true);
                        try {
                          const res = await fetch("/api/financeiro/conciliacao", {
                            method: "PUT",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({
                              confirmar: resultadoConciliacao.resultado.conciliados.map(c => ({ conta_id: c.conta_id, data: c.transacao.data })),
                              criar_novos: resultadoConciliacao.resultado.novos_sugeridos.map(n => ({
                                tipo: n.tipo, descricao: n.transacao.descricao,
                                valor: n.transacao.valor, data: n.transacao.data, categoria: n.categoria,
                              })),
                            }),
                          });
                          if (!res.ok) throw new Error((await res.json()).error);
                          refresh();
                          setResultadoConciliacao(null);
                          setExtratoTexto("");
                          alert("Conciliação confirmada com sucesso!");
                        } catch (e) {
                          alert(e instanceof Error ? e.message : "Erro ao confirmar");
                        } finally { setConfirmandoConciliacao(false); }
                      }}
                      disabled={confirmandoConciliacao}
                      className="btn-primary w-full flex items-center justify-center gap-2"
                    >
                      {confirmandoConciliacao ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle size={14} />}
                      {confirmandoConciliacao ? "Confirmando..." : "Confirmar conciliação e marcar como pago"}
                    </button>
                  </div>
                )}
              </div>
            )}

          </ErrorBoundary>
        </main>
      </div>
    </>
  );
}
