"use client";

import Sidebar from "@/components/layout/Sidebar";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { Skeleton } from "@/components/ui/Skeleton";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { TrendingUp, DollarSign, ClipboardList, Users, Star, Wrench } from "lucide-react";
import { clsx } from "clsx";
import {
  AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from "recharts";

const PERIODO_OPTS = [
  { label: "30 dias",  value: "30"  },
  { label: "90 dias",  value: "90"  },
  { label: "6 meses",  value: "180" },
  { label: "1 ano",    value: "365" },
];

const STATUS_LABELS: Record<string, string> = {
  orcamento: "Orçamento", aprovada: "Aprovada",
  em_andamento: "Em andamento", concluida: "Concluída",
  faturada: "Faturada", cancelada: "Cancelada",
};
const STATUS_CORES = ["#f59e0b","#3b82f6","#f97316","#22c55e","#a855f7","#ef4444"];

interface DadosRelatorio {
  resumo: { totalReceita: number; ticketMedio: number; totalOS: number; totalClientes: number };
  faturamentoPorMes: { mes: string; receita: number; pecas: number; servicos: number }[];
  servicosMaisFeitos: { nome: string; qtd: number; receita: number }[];
  topClientes: { nome: string; total_gasto: number; score_fidelidade: number }[];
  osPorStatus: { status: string; count: number }[];
  mecanicosProdutivos: { nome: string; os: number; receita: number }[];
}

function useRelatorios(periodo: string) {
  return useQuery<DadosRelatorio>({
    queryKey: ["relatorios", periodo],
    queryFn: async () => {
      const res = await fetch(`/api/relatorios?periodo=${periodo}`);
      if (!res.ok) throw new Error("Erro ao buscar relatórios");
      return res.json();
    },
    staleTime: 1000 * 60 * 5,
  });
}

function fmt(v: number) {
  return `R$ ${v.toLocaleString("pt-BR", { maximumFractionDigits: 0 })}`;
}

function CardMetrica({ icon: Icon, label, value, sub, color }: {
  icon: React.ElementType; label: string; value: string; sub?: string; color: string;
}) {
  return (
    <div className="card">
      <div className="flex items-center gap-2 mb-1">
        <Icon size={13} className={color} />
        <p className="text-xs text-slate-500 uppercase tracking-wide">{label}</p>
      </div>
      <p className={clsx("text-2xl font-bold mt-1", color)}>{value}</p>
      {sub && <p className="text-xs text-slate-500 mt-1">{sub}</p>}
    </div>
  );
}

const tooltipStyle = {
  backgroundColor: "#1e2740", border: "1px solid #2d3a5a",
  borderRadius: "8px", color: "#e2e8f0", fontSize: 12,
};

export default function RelatoriosPage() {
  const [periodo, setPeriodo] = useState("90");
  const { data, isLoading, isError } = useRelatorios(periodo);

  return (
    <div className="flex min-h-screen">
      <Sidebar />
      <main className="flex-1 ml-56 p-6">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-xl font-bold text-white">Relatórios</h1>
            <p className="text-sm text-slate-500">Análise de performance da oficina</p>
          </div>
          <div className="flex gap-1">
            {PERIODO_OPTS.map(o => (
              <button key={o.value} onClick={() => setPeriodo(o.value)}
                className={clsx("px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors",
                  periodo === o.value
                    ? "bg-brand text-black border-brand"
                    : "bg-surface-card text-slate-400 border-surface-border hover:text-white"
                )}>
                {o.label}
              </button>
            ))}
          </div>
        </div>

        <ErrorBoundary>
          {isError && <div className="card p-4 border border-red-900 mb-4"><p className="text-red-400 text-sm">Erro ao carregar relatórios.</p></div>}

          {/* Métricas resumo */}
          <div className="grid grid-cols-4 gap-4 mb-6">
            {isLoading ? Array.from({length:4}).map((_,i) => (
              <div key={i} className="card space-y-2"><Skeleton className="h-3 w-24"/><Skeleton className="h-8 w-28"/></div>
            )) : (
              <>
                <CardMetrica icon={DollarSign}    label="Receita total"  value={fmt(data?.resumo.totalReceita ?? 0)}  color="text-green-400" />
                <CardMetrica icon={ClipboardList} label="OS concluídas"  value={String(data?.resumo.totalOS ?? 0)}    color="text-blue-400" sub={`Período de ${periodo} dias`} />
                <CardMetrica icon={TrendingUp}    label="Ticket médio"   value={fmt(data?.resumo.ticketMedio ?? 0)}   color="text-amber-400" />
                <CardMetrica icon={Users}         label="Top clientes"   value={String(data?.resumo.totalClientes ?? 0)} color="text-purple-400" />
              </>
            )}
          </div>

          {/* Faturamento por mês */}
          <div className="card mb-4">
            <h2 className="text-sm font-semibold text-slate-200 mb-4">Faturamento mensal — Peças vs Serviços</h2>
            {isLoading ? <Skeleton className="h-56 w-full" /> : (
              <ResponsiveContainer width="100%" height={220}>
                <AreaChart data={data?.faturamentoPorMes ?? []} margin={{ top: 5, right: 10, left: 10, bottom: 0 }}>
                  <defs>
                    <linearGradient id="gradServicos" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                    </linearGradient>
                    <linearGradient id="gradPecas" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="#f59e0b" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e2740" />
                  <XAxis dataKey="mes" tick={{ fill: "#64748b", fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: "#64748b", fontSize: 11 }} axisLine={false} tickLine={false}
                    tickFormatter={v => `R$${(v/1000).toFixed(0)}k`} />
                  <Tooltip contentStyle={tooltipStyle}
                    formatter={(v: number, name: string) => [fmt(v), name === "servicos" ? "Serviços" : "Peças"]} />
                  <Legend wrapperStyle={{ fontSize: 11, color: "#94a3b8" }}
                    formatter={v => v === "servicos" ? "Serviços" : "Peças"} />
                  <Area type="monotone" dataKey="servicos" stroke="#3b82f6" fill="url(#gradServicos)" strokeWidth={2} />
                  <Area type="monotone" dataKey="pecas"    stroke="#f59e0b" fill="url(#gradPecas)"    strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>

          <div className="grid grid-cols-3 gap-4 mb-4">
            {/* Serviços mais realizados */}
            <div className="col-span-2 card">
              <h2 className="text-sm font-semibold text-slate-200 mb-4">Serviços mais realizados</h2>
              {isLoading ? <Skeleton className="h-48 w-full" /> : (
                <ResponsiveContainer width="100%" height={200}>
                  <BarChart data={data?.servicosMaisFeitos ?? []} layout="vertical"
                    margin={{ top: 0, right: 10, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e2740" horizontal={false} />
                    <XAxis type="number" tick={{ fill: "#64748b", fontSize: 10 }} axisLine={false} tickLine={false} />
                    <YAxis type="category" dataKey="nome" width={160}
                      tick={{ fill: "#94a3b8", fontSize: 10 }} axisLine={false} tickLine={false}
                      tickFormatter={v => v.length > 22 ? v.slice(0, 22) + "…" : v} />
                    <Tooltip contentStyle={tooltipStyle}
                      formatter={(v: number, name: string) => [name === "qtd" ? `${v}x` : fmt(v), name === "qtd" ? "Qtd" : "Receita"]} />
                    <Bar dataKey="qtd" fill="#3b82f6" radius={[0,4,4,0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>

            {/* OS por status */}
            <div className="card">
              <h2 className="text-sm font-semibold text-slate-200 mb-4">OS por status</h2>
              {isLoading ? <Skeleton className="h-48 w-full" /> : (
                <ResponsiveContainer width="100%" height={200}>
                  <PieChart>
                    <Pie data={data?.osPorStatus ?? []} dataKey="count" nameKey="status"
                      cx="50%" cy="50%" outerRadius={70} innerRadius={35}>
                      {(data?.osPorStatus ?? []).map((_, i) => (
                        <Cell key={i} fill={STATUS_CORES[i % STATUS_CORES.length]} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={tooltipStyle}
                      formatter={(v: number, name: string) => [v, STATUS_LABELS[name] ?? name]} />
                    <Legend wrapperStyle={{ fontSize: 10, color: "#94a3b8" }}
                      formatter={v => STATUS_LABELS[v] ?? v} />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            {/* Top clientes */}
            <div className="card">
              <div className="flex items-center gap-2 mb-4">
                <Star size={14} className="text-amber-400" />
                <h2 className="text-sm font-semibold text-slate-200">Top 10 clientes</h2>
              </div>
              {isLoading ? <div className="space-y-2">{Array.from({length:5}).map((_,i)=><Skeleton key={i} className="h-8 w-full"/>)}</div> : (
                <div className="space-y-2">
                  {(data?.topClientes ?? []).map((c, i) => (
                    <div key={c.nome} className="flex items-center gap-3">
                      <span className="text-xs font-mono text-slate-500 w-5">{i+1}</span>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm text-slate-200 truncate">{c.nome}</p>
                        <div className="h-1.5 bg-surface-border rounded-full mt-1">
                          <div className="h-full bg-amber-400 rounded-full"
                            style={{ width: `${Math.min(100, (c.total_gasto / (data?.topClientes[0]?.total_gasto || 1)) * 100)}%` }} />
                        </div>
                      </div>
                      <span className="text-sm font-semibold text-green-400 shrink-0">
                        {fmt(c.total_gasto)}
                      </span>
                    </div>
                  ))}
                  {(data?.topClientes ?? []).length === 0 && (
                    <p className="text-slate-600 text-sm text-center py-4">Sem dados no período</p>
                  )}
                </div>
              )}
            </div>

            {/* Mecânicos produtivos */}
            <div className="card">
              <div className="flex items-center gap-2 mb-4">
                <Wrench size={14} className="text-brand" />
                <h2 className="text-sm font-semibold text-slate-200">Mecânicos — produtividade</h2>
              </div>
              {isLoading ? <div className="space-y-2">{Array.from({length:4}).map((_,i)=><Skeleton key={i} className="h-12 w-full"/>)}</div> : (
                <div className="space-y-3">
                  {(data?.mecanicosProdutivos ?? []).map((m) => (
                    <div key={m.nome} className="flex items-center justify-between px-3 py-2.5 bg-surface-hover rounded-lg border border-surface-border">
                      <div>
                        <p className="text-sm font-medium text-white">{m.nome}</p>
                        <p className="text-xs text-slate-500">{m.os} OS concluídas</p>
                      </div>
                      <span className="text-sm font-semibold text-green-400">{fmt(m.receita)}</span>
                    </div>
                  ))}
                  {(data?.mecanicosProdutivos ?? []).length === 0 && (
                    <p className="text-slate-600 text-sm text-center py-4">Sem dados no período</p>
                  )}
                </div>
              )}
            </div>
          </div>
        </ErrorBoundary>
      </main>
    </div>
  );
}
