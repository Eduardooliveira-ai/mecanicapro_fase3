"use client";

import Sidebar from "@/components/layout/Sidebar";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { Skeleton } from "@/components/ui/Skeleton";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useOficinaId } from "@/hooks/useOficinaId";
import { useRouter } from "next/navigation";
import { useState, useMemo } from "react";
import { ChevronLeft, ChevronRight, Plus, Clock, X, Loader2, FileText } from "lucide-react";
import { clsx } from "clsx";
import { supabase } from "@/lib/supabase";
import type { AgendamentoRow } from "@/types/supabase";

const DIAS_SEMANA = ["Dom","Seg","Ter","Qua","Qui","Sex","Sáb"];
const MESES = ["Janeiro","Fevereiro","Março","Abril","Maio","Junho","Julho","Agosto","Setembro","Outubro","Novembro","Dezembro"];
const HORARIOS = ["07:00","08:00","09:00","10:00","11:00","12:00","13:00","14:00","15:00","16:00","17:00","18:00"];

const STATUS_COR: Record<string,string> = {
  confirmado:    "bg-blue-900 border-blue-700 text-blue-200",
  concluido:     "bg-green-900 border-green-700 text-green-200",
  cancelado:     "bg-red-900 border-red-700 text-red-200",
  nao_compareceu:"bg-slate-700 border-slate-600 text-slate-300",
};

type AgendamentoCompleto = AgendamentoRow & {
  clientes?: { nome: string | null; telefone: string | null } | null;
  veiculos?: { marca: string | null; modelo: string | null; placa: string | null } | null;
  mecanicos?: { nome: string | null } | null;
};

function getSemana(base: Date) {
  const seg = new Date(base);
  seg.setDate(base.getDate() - ((base.getDay() || 7) - 1));
  return Array.from({ length: 7 }, (_, i) => { const d = new Date(seg); d.setDate(seg.getDate() + i); return d; });
}
function mesmodia(a: Date, b: Date) {
  return a.getDate() === b.getDate() && a.getMonth() === b.getMonth() && a.getFullYear() === b.getFullYear();
}

// ── Modal Novo Agendamento ─────────────────────────────────────────────────────
function ModalNovoAgendamento({ dataInicial, onClose, onSaved, oficinaId }: {
  dataInicial: Date; onClose: () => void; onSaved: () => void; oficinaId: string;
}) {
  const [buscaCliente, setBuscaCliente] = useState("");
  const [clienteSel, setClienteSel] = useState<{ id: string; nome: string; veiculos: { id: string; modelo: string | null; placa: string }[] } | null>(null);
  const [veiculoId, setVeiculoId] = useState("");
  const [dataHora, setDataHora] = useState(dataInicial.toISOString().slice(0, 16));
  const [duracao, setDuracao] = useState("60");
  const [servico, setServico] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [clientes, setClientes] = useState<typeof clienteSel[]>([]);

  async function buscarClientes(term: string) {
    if (term.length < 2) { setClientes([]); return; }
    const { data } = await supabase.from("clientes")
      .select("id, nome, veiculos(id, modelo, placa)")
      .eq("oficina_id", oficinaId)
      .ilike("nome", `%${term}%`).limit(5);
    setClientes((data ?? []) as typeof clienteSel[]);
  }

  async function salvar() {
    if (!clienteSel || !veiculoId || !dataHora) return;
    setSalvando(true);
    try {
      const res = await fetch("/api/agenda", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cliente_id: clienteSel.id, veiculo_id: veiculoId,
          data_hora: new Date(dataHora).toISOString(), duracao_minutos: Number(duracao), servico_descricao: servico }),
      });
      if (!res.ok) throw new Error((await res.json()).error);
      onSaved(); onClose();
    } finally { setSalvando(false); }
  }

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50">
      <div className="bg-surface-card border border-surface-border rounded-xl p-6 w-full max-w-md shadow-2xl">
        <div className="flex justify-between mb-5">
          <h2 className="font-semibold text-white">Novo Agendamento</h2>
          <button onClick={onClose}><X size={18} className="text-slate-500" /></button>
        </div>
        <div className="space-y-3">
          <div>
            <label className="text-xs text-slate-500 mb-1 block">Cliente *</label>
            {!clienteSel ? (
              <>
                <input className="input-dark w-full" placeholder="Buscar cliente..."
                  value={buscaCliente}
                  onChange={e => { setBuscaCliente(e.target.value); buscarClientes(e.target.value); }} />
                {clientes.length > 0 && (
                  <div className="mt-1 space-y-1">
                    {clientes.map(c => c && (
                      <button key={c.id} onClick={() => { setClienteSel(c); setBuscaCliente(c.nome ?? ""); }}
                        className="w-full text-left px-3 py-2 bg-surface-hover border border-surface-border rounded-lg text-sm text-slate-300 hover:border-slate-500">
                        {c.nome}
                      </button>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <div className="flex items-center justify-between px-3 py-2 bg-brand/10 border border-brand rounded-lg">
                <span className="text-sm text-white">{clienteSel.nome}</span>
                <button onClick={() => { setClienteSel(null); setVeiculoId(""); }} className="text-xs text-slate-500">trocar</button>
              </div>
            )}
          </div>
          {clienteSel && (
            <div>
              <label className="text-xs text-slate-500 mb-1 block">Veículo *</label>
              <select className="input-dark w-full" value={veiculoId} onChange={e => setVeiculoId(e.target.value)}>
                <option value="">Selecionar...</option>
                {clienteSel.veiculos.map(v => (
                  <option key={v.id} value={v.id}>{v.modelo ?? "—"} · {v.placa}</option>
                ))}
              </select>
            </div>
          )}
          <div>
            <label className="text-xs text-slate-500 mb-1 block">Data e hora *</label>
            <input type="datetime-local" className="input-dark w-full" value={dataHora} onChange={e => setDataHora(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-slate-500 mb-1 block">Duração (min)</label>
              <select className="input-dark w-full" value={duracao} onChange={e => setDuracao(e.target.value)}>
                {["30","60","90","120","180","240"].map(d => <option key={d}>{d}</option>)}
              </select>
            </div>
            <div>
              <label className="text-xs text-slate-500 mb-1 block">Serviço</label>
              <input className="input-dark w-full" placeholder="Ex: Revisão geral" value={servico} onChange={e => setServico(e.target.value)} />
            </div>
          </div>
        </div>
        <div className="flex gap-3 mt-5">
          <button onClick={onClose} className="btn-secondary flex-1">Cancelar</button>
          <button onClick={salvar} disabled={salvando || !clienteSel || !veiculoId} className="btn-primary flex-1 flex items-center justify-center gap-2">
            {salvando && <Loader2 size={14} className="animate-spin" />}
            {salvando ? "Salvando..." : "Agendar"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Página principal ──────────────────────────────────────────────────────────
export default function AgendaPage() {
  const { oficinaId } = useOficinaId();
  const router = useRouter();
  const qc = useQueryClient();
  const hoje = new Date();
  const [dataAtual, setDataAtual] = useState(new Date());
  const [diaSelecionado, setDiaSelecionado] = useState(new Date());
  const [view, setView] = useState<"semana" | "dia">("semana");
  const [modalAberto, setModalAberto] = useState(false);

  const semana = getSemana(dataAtual);
  const inicio = semana[0].toISOString().split("T")[0];
  const fim    = semana[6].toISOString().split("T")[0];

  const { data, isLoading } = useQuery<{ agendamentos: AgendamentoCompleto[] }>({
    queryKey: ["agendamentos", inicio, fim],
    queryFn: async () => {
      const res = await fetch(`/api/agenda?inicio=${inicio}T00:00:00&fim=${fim}T23:59:59`);
      if (!res.ok) throw new Error("Erro");
      return res.json();
    },
    enabled: Boolean(oficinaId),
    staleTime: 1000 * 30,
  });
  const agendamentos: AgendamentoCompleto[] = data?.agendamentos ?? [];

  function navegar(dir: number) {
    const d = new Date(dataAtual);
    d.setDate(d.getDate() + dir * (view === "semana" ? 7 : 1));
    setDataAtual(d);
  }

  function agsDia(dia: Date) {
    return agendamentos.filter(a => mesmodia(new Date(a.data_hora), dia));
  }

  const labelPeriodo = view === "semana"
    ? `${semana[0].getDate()} ${MESES[semana[0].getMonth()].slice(0,3)} — ${semana[6].getDate()} ${MESES[semana[6].getMonth()].slice(0,3)} ${semana[6].getFullYear()}`
    : `${dataAtual.getDate()} de ${MESES[dataAtual.getMonth()]} de ${dataAtual.getFullYear()}`;

  const diasExibidos = view === "semana" ? semana : [diaSelecionado];

  return (
    <>
      {modalAberto && oficinaId && (
        <ModalNovoAgendamento
          dataInicial={diaSelecionado}
          onClose={() => setModalAberto(false)}
          onSaved={() => qc.invalidateQueries({ queryKey: ["agendamentos"] })}
          oficinaId={oficinaId}
        />
      )}
      <div className="flex min-h-screen">
        <Sidebar />
        <main className="flex-1 ml-56 p-6">
          {/* Header */}
          <div className="flex items-center justify-between mb-6">
            <div>
              <h1 className="text-xl font-bold text-white">Agenda</h1>
              <p className="text-sm text-slate-500">{agendamentos.length} agendamentos no período</p>
            </div>
            <div className="flex items-center gap-3">
              <div className="flex gap-1">
                {(["semana","dia"] as const).map(v => (
                  <button key={v} onClick={() => setView(v)}
                    className={clsx("px-3 py-1.5 rounded-lg text-xs font-medium border capitalize transition-colors",
                      view === v ? "bg-brand text-black border-brand" : "bg-surface-card text-slate-400 border-surface-border hover:text-white"
                    )}>{v}</button>
                ))}
              </div>
              <div className="flex items-center gap-2">
                <button onClick={() => navegar(-1)} className="p-1.5 text-slate-400 hover:text-white hover:bg-surface-hover rounded-lg transition-colors"><ChevronLeft size={16}/></button>
                <span className="text-sm text-slate-300 min-w-52 text-center">{labelPeriodo}</span>
                <button onClick={() => navegar(1)} className="p-1.5 text-slate-400 hover:text-white hover:bg-surface-hover rounded-lg transition-colors"><ChevronRight size={16}/></button>
              </div>
              <button onClick={() => setModalAberto(true)} className="btn-primary flex items-center gap-2">
                <Plus size={16}/> Novo Agendamento
              </button>
            </div>
          </div>

          <ErrorBoundary>
            {/* Calendário semanal */}
            <div className="card overflow-hidden p-0">
              <div className={clsx("grid border-b border-surface-border", view === "semana" ? "grid-cols-8" : "grid-cols-2")}>
                <div className="px-3 py-2 border-r border-surface-border" />
                {diasExibidos.map((dia) => {
                  const isHoje = mesmodia(dia, hoje);
                  const isSel = mesmodia(dia, diaSelecionado);
                  return (
                    <div key={dia.toISOString()}
                      onClick={() => { setDiaSelecionado(dia); if (view === "semana") setView("dia"); }}
                      className={clsx("px-3 py-2 text-center border-r border-surface-border cursor-pointer hover:bg-surface-hover transition-colors",
                        isHoje && "bg-brand/10"
                      )}>
                      <p className="text-xs text-slate-500">{DIAS_SEMANA[dia.getDay()]}</p>
                      <p className={clsx("text-sm font-bold mt-0.5",
                        isHoje ? "text-brand" : isSel ? "text-white" : "text-slate-300"
                      )}>{dia.getDate()}</p>
                      {agsDia(dia).length > 0 && (
                        <div className="flex justify-center mt-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-brand" />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Grade de horários */}
              <div className="overflow-y-auto max-h-[calc(100vh-300px)]">
                {HORARIOS.map((hora) => (
                  <div key={hora} className={clsx("grid border-b border-surface-border/50", view === "semana" ? "grid-cols-8" : "grid-cols-2")}>
                    <div className="px-3 py-2 border-r border-surface-border/50 text-xs text-slate-600 font-mono">{hora}</div>
                    {diasExibidos.map((dia) => {
                      const [h] = hora.split(":").map(Number);
                      const eventos = agsDia(dia).filter(a => new Date(a.data_hora).getHours() === h);
                      return (
                        <div key={dia.toISOString()} className="border-r border-surface-border/50 p-1 min-h-[56px]">
                          {isLoading && h === 8 && <Skeleton className="h-8 w-full rounded" />}
                          {eventos.map(ag => (
                            <div key={ag.id} className={clsx("rounded-lg border px-2 py-1.5 mb-1 text-xs cursor-pointer hover:opacity-80 transition-opacity", STATUS_COR[ag.status] ?? STATUS_COR.confirmado)}>
                              <p className="font-semibold truncate">{ag.clientes?.nome ?? "—"}</p>
                              <p className="truncate opacity-80">{ag.veiculos?.modelo ?? "—"} · {ag.veiculos?.placa ?? "—"}</p>
                              {ag.servico_descricao && <p className="truncate opacity-70">{ag.servico_descricao}</p>}
                              <div className="flex items-center justify-between mt-1.5">
                                <div className="flex items-center gap-1 opacity-70">
                                  <Clock size={10} />
                                  <span>{new Date(ag.data_hora).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })} · {ag.duracao_minutos}min</span>
                                </div>
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    router.push(`/os/nova?cliente_id=${ag.cliente_id}&veiculo_id=${ag.veiculo_id}&servico=${encodeURIComponent(ag.servico_descricao ?? "")}`);
                                  }}
                                  className="opacity-80 hover:opacity-100 flex items-center gap-0.5 text-xs bg-black/30 hover:bg-black/50 px-1 py-0.5 rounded transition-all"
                                  title="Gerar OS"
                                >
                                  <FileText size={9} /> OS
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          </ErrorBoundary>
        </main>
      </div>
    </>
  );
}
