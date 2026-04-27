"use client";

import Sidebar from "@/components/layout/Sidebar";
import { Skeleton } from "@/components/ui/Skeleton";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { useOficinaId } from "@/hooks/useOficinaId";
import { useState } from "react";
import { Bot, Zap, ShoppingCart, MessageSquare, DollarSign, Activity, CheckCircle, XCircle } from "lucide-react";
import { clsx } from "clsx";

type AgenteId = "compras" | "vendas" | "financeiro" | "orquestrador";

interface AgenteLog {
  id: string;
  agente: AgenteId;
  acao: string;
  contexto: Record<string, unknown> | null;
  resultado: Record<string, unknown> | null;
  sucesso: boolean;
  erro: string | null;
  criado_em: string;
}

const AGENTES_CONFIG: Record<AgenteId, { nome: string; icon: React.ElementType; cor: string; descricao: string }> = {
  compras:     { nome: "Agente de Compras",     icon: ShoppingCart, cor: "amber",  descricao: "Cota peças com fornecedores via WhatsApp e portais" },
  vendas:      { nome: "Agente de Vendas",      icon: MessageSquare,cor: "blue",   descricao: "Atende clientes via WhatsApp 24h, gera OS e cobra" },
  financeiro:  { nome: "Agente Financeiro",     icon: DollarSign,   cor: "green",  descricao: "Emite NF-e, lê boletos por IA e registra contas" },
  orquestrador:{ nome: "Agente Orquestrador",   icon: Activity,     cor: "purple", descricao: "Coordena os outros 3 agentes e monitora eventos" },
};

const CORES: Record<string, { card: string; badge: string; dot: string; icon: string }> = {
  amber:  { card: "border-amber-800 bg-amber-950/30",   badge: "bg-amber-900 text-amber-300",   dot: "bg-amber-400",  icon: "text-amber-400"  },
  blue:   { card: "border-blue-800 bg-blue-950/30",     badge: "bg-blue-900 text-blue-300",     dot: "bg-blue-400",   icon: "text-blue-400"   },
  green:  { card: "border-green-800 bg-green-950/30",   badge: "bg-green-900 text-green-300",   dot: "bg-green-400",  icon: "text-green-400"  },
  purple: { card: "border-purple-800 bg-purple-950/30", badge: "bg-purple-900 text-purple-300", dot: "bg-purple-400", icon: "text-purple-400" },
};

function useAgenteLogs(agenteId: AgenteId, oficinaId: string | null) {
  return useQuery<AgenteLog[]>({
    queryKey: ["agente_logs", agenteId, oficinaId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("agente_logs")
        .select("*")
        .eq("oficina_id", oficinaId as string)
        .eq("agente", agenteId)
        .order("criado_em", { ascending: false })
        .limit(20);
      if (error) throw error;
      return (data ?? []) as AgenteLog[];
    },
    enabled: Boolean(oficinaId),
    staleTime: 1000 * 30,
    refetchInterval: 1000 * 60, // refetch a cada minuto
  });
}

function useAgenteStats(oficinaId: string | null) {
  return useQuery<Record<AgenteId, number>>({
    queryKey: ["agente_stats", oficinaId],
    queryFn: async () => {
      const hoje = new Date().toISOString().split("T")[0];
      const { data } = await supabase
        .from("agente_logs")
        .select("agente")
        .eq("oficina_id", oficinaId as string)
        .gte("criado_em", `${hoje}T00:00:00`);
      const stats: Record<string, number> = { compras: 0, vendas: 0, financeiro: 0, orquestrador: 0 };
      (data ?? []).forEach((r: { agente: string }) => { stats[r.agente] = (stats[r.agente] ?? 0) + 1; });
      return stats as Record<AgenteId, number>;
    },
    enabled: Boolean(oficinaId),
    staleTime: 1000 * 30,
  });
}

function formatAcao(acao: string): string {
  return acao.replace(/_/g, " ").replace(/\b\w/g, l => l.toUpperCase());
}

export default function AgentesPage() {
  const { oficinaId } = useOficinaId();
  const [agenteAtivo, setAgenteAtivo] = useState<AgenteId>("vendas");
  const cfg = AGENTES_CONFIG[agenteAtivo];
  const c = CORES[cfg.cor];

  const { data: logs = [], isLoading } = useAgenteLogs(agenteAtivo, oficinaId);
  const { data: stats = { compras: 0, vendas: 0, financeiro: 0, orquestrador: 0 } } = useAgenteStats(oficinaId);

  const ultimaAcao = logs[0];

  return (
    <div className="flex min-h-screen">
      <Sidebar />
      <main className="flex-1 ml-56 p-6">
        <div className="mb-6">
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <Bot size={20} className="text-brand" /> Agentes de IA
          </h1>
          <p className="text-sm text-slate-500">4 agentes ativos — funcionando automaticamente</p>
        </div>

        {/* Cards dos agentes */}
        <div className="grid grid-cols-4 gap-3 mb-6">
          {(Object.entries(AGENTES_CONFIG) as [AgenteId, typeof AGENTES_CONFIG[AgenteId]][]).map(([id, ag]) => {
            const ac = CORES[ag.cor];
            const Icon = ag.icon;
            const selected = agenteAtivo === id;
            return (
              <button key={id} onClick={() => setAgenteAtivo(id)}
                className={clsx("text-left p-4 rounded-xl border transition-all",
                  selected ? `${ac.card} ring-1 ring-current ring-offset-0` : "bg-surface-card border-surface-border hover:border-slate-600"
                )}>
                <div className="flex items-center justify-between mb-2">
                  <Icon size={18} className={selected ? ac.icon : "text-slate-500"} />
                  <span className={clsx("flex items-center gap-1 text-xs px-2 py-0.5 rounded-full", ac.badge)}>
                    <span className={clsx("w-1.5 h-1.5 rounded-full animate-pulse", ac.dot)} /> ativo
                  </span>
                </div>
                <p className="text-sm font-semibold text-slate-200 leading-tight">{ag.nome}</p>
                <p className="text-xs text-slate-500 mt-1">{stats[id]} ações hoje</p>
              </button>
            );
          })}
        </div>

        {/* Detalhe */}
        <div className={clsx("rounded-xl border p-5", c.card)}>
          <div className="flex items-start justify-between mb-4">
            <div>
              <h2 className="font-bold text-white text-base">{cfg.nome}</h2>
              <p className="text-sm text-slate-400 mt-0.5">{cfg.descricao}</p>
            </div>
            <div className={clsx(c.badge, "px-3 py-1 rounded-lg text-xs")}>
              {stats[agenteAtivo]} ações hoje
            </div>
          </div>

          {/* Última ação */}
          {ultimaAcao && (
            <div className="bg-surface-card border border-surface-border rounded-lg px-3 py-2 mb-4">
              <div className="flex items-center gap-2">
                <Zap size={12} className={c.icon} />
                <span className="text-xs text-slate-400">Última ação:</span>
                <span className="text-xs text-slate-200">{formatAcao(ultimaAcao.acao)}</span>
                <span className="text-xs text-slate-600 ml-auto">
                  {new Date(ultimaAcao.criado_em).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}
                </span>
              </div>
            </div>
          )}

          {/* Log real */}
          <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-2">Log de atividade</h3>

          {isLoading ? (
            <div className="space-y-2">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="flex items-center gap-3 py-2 border-b border-surface-border/50">
                  <Skeleton className="h-3 w-10" />
                  <Skeleton className="h-3 w-3 rounded-full" />
                  <Skeleton className="h-3 flex-1" />
                </div>
              ))}
            </div>
          ) : logs.length === 0 ? (
            <p className="text-slate-600 text-sm italic py-4 text-center">
              Nenhuma atividade registrada ainda. As ações do agente aparecerão aqui.
            </p>
          ) : (
            <div className="space-y-0">
              {logs.map((log) => (
                <div key={log.id} className="flex items-start gap-3 py-2.5 border-b border-surface-border/50 last:border-0">
                  <span className="text-xs font-mono text-slate-500 w-12 shrink-0 mt-0.5">
                    {new Date(log.criado_em).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}
                  </span>
                  {log.sucesso
                    ? <CheckCircle size={13} className="text-green-500 shrink-0 mt-0.5" />
                    : <XCircle size={13} className="text-red-500 shrink-0 mt-0.5" />
                  }
                  <div className="flex-1 min-w-0">
                    <p className="text-xs text-slate-300">{formatAcao(log.acao)}</p>
                    {log.resultado && typeof log.resultado === "object" && (
                      <p className="text-xs text-slate-500 mt-0.5 truncate">
                        {Object.entries(log.resultado as Record<string, unknown>)
                          .slice(0, 2)
                          .map(([k, v]) => `${k}: ${String(v).slice(0, 30)}`)
                          .join(" · ")}
                      </p>
                    )}
                    {log.erro && <p className="text-xs text-red-400 mt-0.5">{log.erro}</p>}
                  </div>
                  <span className="text-xs text-slate-600 shrink-0">
                    {new Date(log.criado_em).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
