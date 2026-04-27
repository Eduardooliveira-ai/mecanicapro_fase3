"use client";

import Sidebar from "@/components/layout/Sidebar";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { Skeleton } from "@/components/ui/Skeleton";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, useEffect, useMemo } from "react";
import { Plus, Search, AlertTriangle, TrendingDown, BarChart2, X, Loader2, Edit2, ArrowUpCircle } from "lucide-react";
import { clsx } from "clsx";
import type { PecaRow } from "@/types/supabase";

// ── Hooks ────────────────────────────────────────────────────────────────────
function usePecas(search: string) {
  return useQuery<{ pecas: PecaRow[] }>({
    queryKey: ["pecas", search],
    queryFn: async () => {
      const res = await fetch(`/api/estoque?search=${encodeURIComponent(search)}`);
      if (!res.ok) throw new Error("Erro ao buscar peças");
      return res.json();
    },
    staleTime: 1000 * 30,
  });
}

interface Movimento {
  id: string; tipo: string; quantidade: number;
  estoque_anterior: number; estoque_posterior: number;
  motivo: string | null; criado_em: string;
  pecas: { nome: string; codigo: string | null } | null;
  ordens_servico: { numero: number } | null;
}

function useMovimentos() {
  return useQuery<{ movimentos: Movimento[] }>({
    queryKey: ["movimentos-estoque"],
    queryFn: async () => {
      const res = await fetch("/api/estoque/movimentos");
      if (!res.ok) throw new Error("Erro");
      return res.json();
    },
    staleTime: 1000 * 30,
  });
}

// ── Status ────────────────────────────────────────────────────────────────────
function statusEstoque(p: PecaRow) {
  if (p.estoque_atual <= 0)                return { label: "Zerado",  cls: "bg-red-900 text-red-300"    };
  if (p.estoque_atual <= p.estoque_minimo) return { label: "Crítico", cls: "bg-amber-900 text-amber-300" };
  return                                          { label: "OK",      cls: "bg-green-900 text-green-300" };
}

// ── Modal Nova/Editar Peça ────────────────────────────────────────────────────
function ModalPeca({ peca, onClose, onSaved }: { peca?: PecaRow | null; onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState({
    nome: peca?.nome ?? "", codigo: peca?.codigo ?? "", categoria: peca?.categoria ?? "",
    estoque_atual: String(peca?.estoque_atual ?? ""), estoque_minimo: String(peca?.estoque_minimo ?? ""),
    custo_medio: String(peca?.custo_medio ?? ""), preco_venda: String(peca?.preco_venda ?? ""),
  });
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");

  const margem = form.custo_medio && form.preco_venda && Number(form.custo_medio) > 0
    ? (((Number(form.preco_venda) - Number(form.custo_medio)) / Number(form.custo_medio)) * 100).toFixed(1) : "—";

  async function salvar() {
    if (!form.nome) { setErro("Nome é obrigatório"); return; }
    setSalvando(true);
    try {
      const res = await fetch("/api/estoque", {
        method: peca ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...(peca ? { id: peca.id } : {}), ...form }),
      });
      if (!res.ok) throw new Error((await res.json()).error);
      onSaved(); onClose();
    } catch (e: unknown) { setErro(e instanceof Error ? e.message : "Erro"); }
    finally { setSalvando(false); }
  }

  const campos = [
    { key: "nome",         label: "Nome *",          placeholder: "Ex: Filtro de óleo Honda", col: 2 },
    { key: "codigo",       label: "Código",          placeholder: "FO-001",                   col: 1 },
    { key: "categoria",    label: "Categoria",       placeholder: "Filtros",                   col: 1 },
    { key: "estoque_atual",label: "Estoque atual",   placeholder: "0",                         col: 1, type: "number" },
    { key: "estoque_minimo",label:"Estoque mínimo",  placeholder: "2",                         col: 1, type: "number" },
    { key: "custo_medio",  label: "Custo (R$)",      placeholder: "0,00",                      col: 1, type: "number" },
    { key: "preco_venda",  label: "Preço venda (R$)",placeholder: "0,00",                      col: 1, type: "number" },
  ] as const;

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50">
      <div className="bg-surface-card border border-surface-border rounded-xl p-6 w-full max-w-lg shadow-2xl">
        <div className="flex justify-between mb-5">
          <h2 className="font-semibold text-white">{peca ? "Editar Peça" : "Nova Peça"}</h2>
          <button onClick={onClose}><X size={18} className="text-slate-500" /></button>
        </div>
        <div className="grid grid-cols-2 gap-3">
          {campos.map(({ key, label, placeholder, col, type }) => (
            <div key={key} className={col === 2 ? "col-span-2" : ""}>
              <label className="text-xs text-slate-500 mb-1 block">{label}</label>
              <input className="input-dark w-full" placeholder={placeholder} type={type ?? "text"}
                value={form[key]} onChange={e => setForm(p => ({ ...p, [key]: e.target.value }))} />
            </div>
          ))}
          <div className="col-span-2 flex items-center justify-between px-3 py-2 bg-surface-hover rounded-lg">
            <span className="text-xs text-slate-500">Margem calculada</span>
            <span className="text-sm font-bold text-green-400">{margem}%</span>
          </div>
        </div>
        {erro && <p className="text-red-400 text-xs mt-3">{erro}</p>}
        <div className="flex gap-3 mt-5">
          <button onClick={onClose} className="btn-secondary flex-1">Cancelar</button>
          <button onClick={salvar} disabled={salvando} className="btn-primary flex-1 flex items-center justify-center gap-2">
            {salvando && <Loader2 size={14} className="animate-spin" />}
            {salvando ? "Salvando..." : "Salvar"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Modal de Movimentação ─────────────────────────────────────────────────────
function ModalMovimento({ peca, onClose, onSaved }: { peca: PecaRow; onClose: () => void; onSaved: () => void }) {
  const [tipo, setTipo] = useState<"entrada" | "saida" | "ajuste">("entrada");
  const [qtd, setQtd] = useState("");
  const [motivo, setMotivo] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");

  async function salvar() {
    if (!qtd || Number(qtd) <= 0) { setErro("Informe uma quantidade válida"); return; }
    setSalvando(true);
    try {
      const res = await fetch("/api/estoque/movimentos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ peca_id: peca.id, tipo, quantidade: Number(qtd), motivo }),
      });
      if (!res.ok) throw new Error((await res.json()).error);
      onSaved(); onClose();
    } catch (e: unknown) { setErro(e instanceof Error ? e.message : "Erro"); }
    finally { setSalvando(false); }
  }

  const estoqueApos = qtd && Number(qtd) > 0
    ? tipo === "saida" ? Math.max(0, peca.estoque_atual - Number(qtd)) : peca.estoque_atual + Number(qtd)
    : peca.estoque_atual;

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50">
      <div className="bg-surface-card border border-surface-border rounded-xl p-6 w-full max-w-sm shadow-2xl">
        <div className="flex justify-between mb-4">
          <div>
            <h2 className="font-semibold text-white">Movimentação de Estoque</h2>
            <p className="text-xs text-slate-500 mt-0.5">{peca.nome} · atual: <strong className="text-white">{peca.estoque_atual}</strong></p>
          </div>
          <button onClick={onClose}><X size={18} className="text-slate-500" /></button>
        </div>
        <div className="space-y-3">
          <div className="flex gap-2">
            {(["entrada","saida","ajuste"] as const).map(t => (
              <button key={t} onClick={() => setTipo(t)} className={clsx(
                "flex-1 py-2 rounded-lg text-xs font-medium border capitalize transition-colors",
                tipo === t
                  ? t === "saida" ? "bg-red-900 border-red-700 text-red-200"
                    : t === "entrada" ? "bg-green-900 border-green-700 text-green-200"
                    : "bg-blue-900 border-blue-700 text-blue-200"
                  : "border-surface-border text-slate-400"
              )}>{t}</button>
            ))}
          </div>
          <div>
            <label className="text-xs text-slate-500 mb-1 block">Quantidade *</label>
            <input type="number" min="0.01" step="0.01" className="input-dark w-full"
              placeholder="Ex: 5" value={qtd} onChange={e => setQtd(e.target.value)} />
          </div>
          <div>
            <label className="text-xs text-slate-500 mb-1 block">Motivo</label>
            <input className="input-dark w-full" placeholder="Ex: Compra fornecedor / Perda"
              value={motivo} onChange={e => setMotivo(e.target.value)} />
          </div>
          {erro && <p className="text-red-400 text-xs">{erro}</p>}
          <div className="flex items-center justify-between px-3 py-2 bg-surface-hover rounded-lg text-sm">
            <span className="text-slate-500">Estoque após movimento</span>
            <span className={clsx("font-bold", estoqueApos <= peca.estoque_minimo ? "text-amber-400" : "text-white")}>
              {estoqueApos}
            </span>
          </div>
        </div>
        <div className="flex gap-3 mt-4">
          <button onClick={onClose} className="btn-secondary flex-1">Cancelar</button>
          <button onClick={salvar} disabled={salvando} className="btn-primary flex-1 flex items-center justify-center gap-2">
            {salvando && <Loader2 size={14} className="animate-spin" />}
            {salvando ? "Salvando..." : "Confirmar"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Página principal ──────────────────────────────────────────────────────────
export default function EstoquePage() {
  const qc = useQueryClient();
  const [aba, setAba] = useState<"pecas" | "historico">("pecas");
  const [busca, setBusca] = useState("");
  const [buscaDebounced, setBuscaDebounced] = useState("");
  const [filtro, setFiltro] = useState<"todos" | "critico" | "baixo" | "ok">("todos");
  const [modal, setModal] = useState<{ aberto: boolean; peca?: PecaRow | null }>({ aberto: false });
  const [modalMov, setModalMov] = useState<{ aberto: boolean; peca?: PecaRow | null }>({ aberto: false });

  useEffect(() => {
    const t = setTimeout(() => setBuscaDebounced(busca), 300);
    return () => clearTimeout(t);
  }, [busca]);

  const { data, isLoading, isError } = usePecas(buscaDebounced);
  const { data: movData, isLoading: movLoading } = useMovimentos();
  const pecas: PecaRow[] = data?.pecas ?? [];
  const movimentos: Movimento[] = movData?.movimentos ?? [];

  const pecasFiltradas = useMemo(() => pecas.filter(p => {
    if (filtro === "critico") return p.estoque_atual <= 0;
    if (filtro === "baixo")   return p.estoque_atual > 0 && p.estoque_atual <= p.estoque_minimo;
    if (filtro === "ok")      return p.estoque_atual > p.estoque_minimo;
    return true;
  }), [pecas, filtro]);

  const categorias = useMemo(() =>
    ["Todas", ...Array.from(new Set(pecas.map(p => p.categoria).filter(Boolean) as string[]))], [pecas]);
  const [categoria, setCategoria] = useState("Todas");
  const pecasExibidas = categoria === "Todas" ? pecasFiltradas : pecasFiltradas.filter(p => p.categoria === categoria);

  const stats = useMemo(() => ({
    valorTotal: pecas.reduce((a, p) => a + p.estoque_atual * p.custo_medio, 0),
    zerados:    pecas.filter(p => p.estoque_atual <= 0).length,
    criticos:   pecas.filter(p => p.estoque_atual > 0 && p.estoque_atual <= p.estoque_minimo).length,
    margemMedia: pecas.length > 0 ? pecas.reduce((a, p) => a + p.margem_padrao, 0) / pecas.length : 0,
  }), [pecas]);

  function refresh() { qc.invalidateQueries({ queryKey: ["pecas"] }); qc.invalidateQueries({ queryKey: ["movimentos-estoque"] }); }

  return (
    <>
      {modal.aberto && (
        <ModalPeca peca={modal.peca} onClose={() => setModal({ aberto: false })} onSaved={refresh} />
      )}
      {modalMov.aberto && modalMov.peca && (
        <ModalMovimento peca={modalMov.peca} onClose={() => setModalMov({ aberto: false })} onSaved={refresh} />
      )}

      <div className="flex min-h-screen">
        <Sidebar />
        <main className="flex-1 ml-56 p-6">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h1 className="text-xl font-bold text-white">Estoque</h1>
              <p className="text-sm text-slate-500">{pecas.length} itens cadastrados</p>
            </div>
            <button onClick={() => setModal({ aberto: true, peca: null })} className="btn-primary flex items-center gap-2">
              <Plus size={16} /> Nova Peça
            </button>
          </div>

          {/* Métricas */}
          <div className="grid grid-cols-4 gap-4 mb-6">
            {isLoading ? Array.from({length:4}).map((_,i) => <div key={i} className="card space-y-2"><Skeleton className="h-3 w-24"/><Skeleton className="h-8 w-28"/></div>) : (
              <>
                <div className="card">
                  <p className="text-xs text-slate-500 uppercase tracking-wide">Valor em estoque</p>
                  <p className="text-2xl font-bold text-blue-400 mt-1">R$ {stats.valorTotal.toLocaleString("pt-BR",{maximumFractionDigits:0})}</p>
                </div>
                <div className="card cursor-pointer hover:border-red-700 transition-colors" onClick={() => { setAba("pecas"); setFiltro("critico"); }}>
                  <div className="flex items-center gap-2"><AlertTriangle size={13} className="text-red-400"/><p className="text-xs text-slate-500 uppercase tracking-wide">Zerados</p></div>
                  <p className="text-2xl font-bold text-red-400 mt-1">{stats.zerados}</p>
                </div>
                <div className="card cursor-pointer hover:border-amber-700 transition-colors" onClick={() => { setAba("pecas"); setFiltro("baixo"); }}>
                  <div className="flex items-center gap-2"><TrendingDown size={13} className="text-amber-400"/><p className="text-xs text-slate-500 uppercase tracking-wide">Estoque baixo</p></div>
                  <p className="text-2xl font-bold text-amber-400 mt-1">{stats.criticos}</p>
                </div>
                <div className="card">
                  <div className="flex items-center gap-2"><BarChart2 size={13} className="text-green-400"/><p className="text-xs text-slate-500 uppercase tracking-wide">Margem média</p></div>
                  <p className="text-2xl font-bold text-green-400 mt-1">{stats.margemMedia.toFixed(1)}%</p>
                </div>
              </>
            )}
          </div>

          {/* Abas */}
          <div className="flex gap-1 mb-5 border-b border-surface-border">
            {([["pecas","Peças"], ["historico","Histórico de movimentos"]] as const).map(([v,l]) => (
              <button key={v} onClick={() => setAba(v)} className={clsx(
                "px-4 py-2 text-sm font-medium transition-colors border-b-2 -mb-px",
                aba === v ? "border-brand text-white" : "border-transparent text-slate-500 hover:text-slate-300"
              )}>{l}</button>
            ))}
          </div>

          <ErrorBoundary>
            {isError && <div className="card p-4 border border-red-900 mb-4"><p className="text-red-400 text-sm">Erro ao carregar estoque.</p></div>}

            {/* ── ABA PEÇAS ── */}
            {aba === "pecas" && (
              <>
                <div className="flex gap-3 mb-4 flex-wrap">
                  <div className="relative flex-1 min-w-48">
                    <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500"/>
                    <input className="input-dark w-full pl-9" placeholder="Buscar por nome ou código..." value={busca} onChange={e=>setBusca(e.target.value)}/>
                  </div>
                  <select className="input-dark w-40" value={categoria} onChange={e=>setCategoria(e.target.value)}>
                    {categorias.map(c=><option key={c}>{c}</option>)}
                  </select>
                  <div className="flex gap-1">
                    {([["todos","Todos"],["critico","Zerado"],["baixo","Crítico"],["ok","OK"]] as const).map(([v,l])=>(
                      <button key={v} onClick={()=>setFiltro(v)} className={clsx("px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors",
                        filtro===v ? "bg-brand text-black border-brand" : "bg-surface-card text-slate-400 border-surface-border hover:text-white"
                      )}>{l}</button>
                    ))}
                  </div>
                </div>
                <div className="card overflow-hidden p-0">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b border-surface-border">
                        {["Código","Nome / Categoria","Estoque","Mínimo","Custo","Venda","Margem","Status",""].map(h=>(
                          <th key={h} className="text-left text-xs text-slate-500 font-medium px-4 py-3">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {isLoading ? Array.from({length:6}).map((_,i)=>(
                        <tr key={i} className="border-b border-surface-border">
                          {Array.from({length:9}).map((__,j)=><td key={j} className="px-4 py-3"><Skeleton className="h-4 w-16"/></td>)}
                        </tr>
                      )) : pecasExibidas.map(p=>{
                        const st = statusEstoque(p);
                        return (
                          <tr key={p.id} className="border-b border-surface-border hover:bg-surface-hover transition-colors">
                            <td className="px-4 py-3"><span className="text-xs font-mono text-slate-400">{p.codigo ?? "—"}</span></td>
                            <td className="px-4 py-3"><p className="text-sm text-slate-200">{p.nome}</p><p className="text-xs text-slate-500">{p.categoria ?? "—"}</p></td>
                            <td className="px-4 py-3"><span className={clsx("text-sm font-bold", p.estoque_atual<=0?"text-red-400":p.estoque_atual<=p.estoque_minimo?"text-amber-400":"text-white")}>{p.estoque_atual}</span></td>
                            <td className="px-4 py-3 text-sm text-slate-500">{p.estoque_minimo}</td>
                            <td className="px-4 py-3 text-sm text-slate-400">R$ {Number(p.custo_medio).toLocaleString("pt-BR",{minimumFractionDigits:2})}</td>
                            <td className="px-4 py-3 text-sm text-white font-medium">R$ {Number(p.preco_venda).toLocaleString("pt-BR",{minimumFractionDigits:2})}</td>
                            <td className="px-4 py-3 text-sm text-green-400 font-semibold">{Number(p.margem_padrao).toFixed(1)}%</td>
                            <td className="px-4 py-3"><span className={clsx("px-2 py-0.5 rounded text-xs font-medium", st.cls)}>{st.label}</span></td>
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-0.5">
                                <button onClick={()=>setModal({aberto:true,peca:p})} className="p-1 text-slate-500 hover:text-brand transition-colors" title="Editar"><Edit2 size={13}/></button>
                                <button onClick={()=>setModalMov({aberto:true,peca:p})} className="p-1 text-slate-500 hover:text-green-400 transition-colors" title="Movimentar estoque"><ArrowUpCircle size={13}/></button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                  {!isLoading && pecasExibidas.length === 0 && (
                    <div className="py-12 text-center">
                      <p className="text-slate-500 text-sm">{busca ? `Nada encontrado para "${busca}"` : "Nenhuma peça cadastrada"}</p>
                      <button onClick={()=>setModal({aberto:true,peca:null})} className="mt-2 text-brand text-sm hover:underline">+ Cadastrar primeira peça</button>
                    </div>
                  )}
                </div>
              </>
            )}

            {/* ── ABA HISTÓRICO ── */}
            {aba === "historico" && (
              <div className="card overflow-hidden p-0">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-surface-border">
                      {["Data","Peça","Tipo","Quantidade","Antes","Depois","Motivo / OS"].map(h=>(
                        <th key={h} className="text-left text-xs text-slate-500 font-medium px-4 py-3">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {movLoading ? Array.from({length:5}).map((_,i)=>(
                      <tr key={i} className="border-b border-surface-border">
                        {Array.from({length:7}).map((__,j)=><td key={j} className="px-4 py-3"><Skeleton className="h-4 w-16"/></td>)}
                      </tr>
                    )) : movimentos.map(m=>(
                      <tr key={m.id} className="border-b border-surface-border hover:bg-surface-hover transition-colors">
                        <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">
                          {new Date(m.criado_em).toLocaleDateString("pt-BR")}
                        </td>
                        <td className="px-4 py-3">
                          <p className="text-sm text-slate-200">{m.pecas?.nome ?? "—"}</p>
                          {m.pecas?.codigo && <p className="text-xs text-slate-500 font-mono">{m.pecas.codigo}</p>}
                        </td>
                        <td className="px-4 py-3">
                          <span className={clsx("px-2 py-0.5 rounded text-xs font-medium",
                            m.tipo==="entrada"?"bg-green-900 text-green-300":
                            m.tipo==="saida"?"bg-red-900 text-red-300":"bg-blue-900 text-blue-300"
                          )}>{m.tipo}</span>
                        </td>
                        <td className="px-4 py-3 text-sm font-semibold text-white">{m.quantidade}</td>
                        <td className="px-4 py-3 text-sm text-slate-400">{m.estoque_anterior}</td>
                        <td className="px-4 py-3 text-sm text-white">{m.estoque_posterior}</td>
                        <td className="px-4 py-3 text-sm text-slate-400">
                          {m.ordens_servico ? `OS #${m.ordens_servico.numero}` : m.motivo ?? "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {!movLoading && movimentos.length === 0 && (
                  <div className="py-10 text-center">
                    <p className="text-slate-500 text-sm">Nenhuma movimentação registrada ainda</p>
                    <p className="text-xs text-slate-600 mt-1">As movimentações aparecem aqui quando OS com peças são criadas ou quando você registra entradas manualmente</p>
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
