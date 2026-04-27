"use client";

import Sidebar from "@/components/layout/Sidebar";
import { useDashboard } from "@/hooks/useDashboard";
import { useQuery } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/Skeleton";
import { useRouter } from "next/navigation";
import { Bot, Car, Wrench, TrendingUp, Users, DollarSign, ClipboardList, AlertTriangle } from "lucide-react";
import { clsx } from "clsx";
import type { OSStatus } from "@/types/supabase";

const STATUS_COR: Record<OSStatus | "livre", string> = {
  orcamento:    "bg-slate-700 text-slate-200",
  aprovada:     "bg-blue-900 text-blue-200",
  em_andamento: "bg-amber-900 text-amber-200",
  concluida:    "bg-green-900 text-green-200",
  faturada:     "bg-purple-900 text-purple-200",
  cancelada:    "bg-red-900 text-red-200",
  livre:        "bg-surface-hover text-slate-500",
};
const STATUS_NOME: Record<string, string> = {
  orcamento: "Orçamento", aprovada: "Aprovada",
  em_andamento: "Em andamento", concluida: "Concluída",
  faturada: "Faturada", cancelada: "Cancelada", livre: "Livre",
};

const AGENTES = [
  { nome: "Compras",      cor: "bg-amber-900 border-amber-700 text-amber-300",   dot: "bg-amber-400"  },
  { nome: "Vendas",       cor: "bg-blue-900 border-blue-700 text-blue-300",       dot: "bg-blue-400"   },
  { nome: "Financeiro",   cor: "bg-green-900 border-green-700 text-green-300",    dot: "bg-green-400"  },
  { nome: "Orquestrador", cor: "bg-purple-900 border-purple-700 text-purple-300", dot: "bg-purple-400" },
];

export default function DashboardPage() {
  const router = useRouter();
  const { osAtivas, metrics, loading } = useDashboard();

  // Peças abaixo do estoque mínimo
  const { data: estoqueData } = useQuery({
    queryKey: ["estoque-critico"],
    queryFn: async () => {
      const res = await fetch("/api/estoque");
      if (!res.ok) return { pecas: [] };
      return res.json();
    },
    staleTime: 1000 * 60 * 5,
  });
  const pecasCriticas = (estoqueData?.pecas ?? []).filter(
    (p: { estoque_atual: number; estoque_minimo: number }) =>
      p.estoque_atual <= p.estoque_minimo
  );

  // Montar baias (até 8) preenchendo com "livre"
  const baias = Array.from({ length: 8 }, (_, i) => {
    const os = osAtivas[i];
    return os
      ? { numero: i + 1, modelo: os.veiculos?.modelo ?? "—", cliente: os.clientes?.nome ?? "—", status: os.status as string, id: os.id }
      : { numero: i + 1, modelo: null, cliente: null, status: "livre", id: null };
  });

  return (
    <div className="flex min-h-screen">
      <Sidebar />
      <main className="flex-1 ml-56 p-6">
        <div className="mb-6">
          <h1 className="text-xl font-bold text-white">Dashboard</h1>
          <p className="text-sm text-slate-500">
            {new Date().toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" })}
          </p>
        </div>

        {/* Alerta de estoque crítico */}
        {pecasCriticas.length > 0 && (
          <div
            onClick={() => router.push("/estoque")}
            className="mb-4 flex items-center gap-3 px-4 py-3 bg-amber-950/50 border border-amber-800 rounded-xl cursor-pointer hover:border-amber-600 transition-colors"
          >
            <AlertTriangle size={16} className="text-amber-400 shrink-0" />
            <p className="text-sm text-amber-300">
              <strong>{pecasCriticas.length} {pecasCriticas.length === 1 ? "peça" : "peças"}</strong>
              {" "}abaixo do estoque mínimo —{" "}
              <span className="underline">ver estoque →</span>
            </p>
          </div>
        )}

        {/* Métricas */}
        <div className="grid grid-cols-5 gap-4 mb-6">
          {loading ? (
            Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="card space-y-2">
                <Skeleton className="h-3 w-24" />
                <Skeleton className="h-8 w-32" />
              </div>
            ))
          ) : (
            <>
              <div className="card">
                <div className="flex items-center gap-2 mb-1">
                  <DollarSign size={13} className="text-amber-400" />
                  <p className="text-xs text-slate-500 uppercase tracking-wide">Faturamento hoje</p>
                </div>
                <p className="text-2xl font-bold text-amber-400">
                  R$ {metrics.faturamentoHoje.toLocaleString("pt-BR", { minimumFractionDigits: 0 })}
                </p>
              </div>
              <div className="card">
                <div className="flex items-center gap-2 mb-1">
                  <TrendingUp size={13} className="text-green-400" />
                  <p className="text-xs text-slate-500 uppercase tracking-wide">Faturamento mês</p>
                </div>
                <p className="text-2xl font-bold text-green-400">
                  R$ {metrics.faturamentoMes.toLocaleString("pt-BR", { minimumFractionDigits: 0 })}
                </p>
              </div>
              <div
                className="card cursor-pointer hover:border-amber-700 transition-colors"
                onClick={() => router.push("/os")}
              >
                <div className="flex items-center gap-2 mb-1">
                  <Wrench size={13} className="text-blue-400" />
                  <p className="text-xs text-slate-500 uppercase tracking-wide">OS em andamento</p>
                </div>
                <p className="text-2xl font-bold text-blue-400">{metrics.osAndamento}</p>
              </div>
              <div
                className="card cursor-pointer hover:border-slate-600 transition-colors"
                onClick={() => router.push("/clientes")}
              >
                <div className="flex items-center gap-2 mb-1">
                  <Users size={13} className="text-slate-400" />
                  <p className="text-xs text-slate-500 uppercase tracking-wide">Clientes</p>
                </div>
                <p className="text-2xl font-bold text-white">{metrics.totalClientes}</p>
              </div>
              <div className="card">
                <div className="flex items-center gap-2 mb-1">
                  <ClipboardList size={13} className="text-purple-400" />
                  <p className="text-xs text-slate-500 uppercase tracking-wide">Ticket médio</p>
                </div>
                <p className="text-2xl font-bold text-purple-400">
                  R$ {metrics.ticketMedio.toLocaleString("pt-BR", { maximumFractionDigits: 0 })}
                </p>
              </div>
            </>
          )}
        </div>

        <div className="grid grid-cols-3 gap-4">
          {/* Monitor de baias */}
          <div className="col-span-2 card">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Car size={15} className="text-brand" />
                <h2 className="text-sm font-semibold text-slate-200">Monitor de Baias</h2>
              </div>
              <span className="text-xs text-slate-500">
                {baias.filter(b => b.status !== "livre").length} ocupadas / {baias.length} baias
              </span>
            </div>
            <div className="grid grid-cols-4 gap-3">
              {baias.map((baia) => (
                <div
                  key={baia.numero}
                  onClick={() => baia.id && router.push(`/os/${baia.id}`)}
                  className={clsx(
                    "rounded-xl border p-3 transition-colors",
                    baia.status === "livre"
                      ? "border-surface-border bg-surface-hover/30"
                      : "border-surface-border bg-surface-hover cursor-pointer hover:border-slate-500"
                  )}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-mono text-slate-500">#{baia.numero}</span>
                    <span className={clsx("w-2 h-2 rounded-full", baia.status === "livre" ? "bg-slate-600" : "bg-amber-400 animate-pulse")} />
                  </div>
                  {baia.status === "livre" ? (
                    <p className="text-xs text-slate-600 font-medium">Livre</p>
                  ) : (
                    <>
                      <p className="text-xs font-semibold text-white truncate">{baia.modelo}</p>
                      <p className="text-xs text-slate-500 truncate mt-0.5">{baia.cliente}</p>
                      <span className={clsx("mt-2 inline-block px-1.5 py-0.5 rounded text-xs font-medium", STATUS_COR[baia.status as keyof typeof STATUS_COR] ?? STATUS_COR.orcamento)}>
                        {STATUS_NOME[baia.status] ?? baia.status}
                      </span>
                    </>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Agentes */}
          <div className="card">
            <div className="flex items-center gap-2 mb-4">
              <Bot size={15} className="text-brand" />
              <h2 className="text-sm font-semibold text-slate-200">Agentes de IA</h2>
            </div>
            <div className="space-y-2">
              {AGENTES.map((a) => (
                <div
                  key={a.nome}
                  onClick={() => router.push("/agentes")}
                  className={clsx("flex items-center justify-between px-3 py-2.5 rounded-lg border cursor-pointer hover:opacity-80 transition-opacity", a.cor)}
                >
                  <div className="flex items-center gap-2">
                    <span className={clsx("w-2 h-2 rounded-full animate-pulse", a.dot)} />
                    <span className="text-xs font-medium">{a.nome}</span>
                  </div>
                  <span className="text-xs opacity-70">ativo</span>
                </div>
              ))}
            </div>
            <button
              onClick={() => router.push("/agentes")}
              className="mt-3 w-full text-xs text-slate-500 hover:text-brand transition-colors"
            >
              Ver logs dos agentes →
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
