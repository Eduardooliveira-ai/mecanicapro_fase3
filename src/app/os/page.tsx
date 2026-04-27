"use client";

import Sidebar from "@/components/layout/Sidebar";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { OSRowSkeleton } from "@/components/ui/Skeleton";
import { useMemo, useState, useEffect, useRef, useCallback } from "react";
import { useOSMutations } from "@/hooks/useOSMutations";
import { useOSInfinite, useOS } from "@/hooks/useOS";
import { useRouter } from "next/navigation";
import { Plus, Search, User, Wrench, Play, CheckCircle, Loader2 } from "lucide-react";
import { clsx } from "clsx";
import { useOficinaId } from "@/hooks/useOficinaId";
import type { OSStatus } from "@/types/supabase";

type StatusFiltro = OSStatus | "todos";

const STATUS_CONFIG: Record<OSStatus, { label: string; className: string }> = {
  orcamento:    { label: "Orçamento",    className: "bg-slate-700 text-slate-200" },
  aprovada:     { label: "Aprovada",     className: "bg-blue-900 text-blue-200" },
  em_andamento: { label: "Em andamento", className: "bg-amber-900 text-amber-200" },
  concluida:    { label: "Concluída",    className: "bg-green-900 text-green-200" },
  faturada:     { label: "Faturada",     className: "bg-purple-900 text-purple-200" },
  cancelada:    { label: "Cancelada",    className: "bg-red-900 text-red-200" },
};

export default function OSPage() {
  const router = useRouter();
  const [busca, setBusca] = useState("");
  const [filtroStatus, setFiltroStatus] = useState<StatusFiltro>("todos");
  const sentinelRef = useRef<HTMLDivElement>(null);

  const { oficinaId, loading: oficinaLoading } = useOficinaId();
  const { updateStatus } = useOSMutations();

  const statusQuery = filtroStatus === "todos" ? undefined : filtroStatus;

  // Hook com infinite scroll para a lista principal
  const {
    data: pages,
    isLoading,
    isError,
    isFetchingNextPage,
    hasNextPage,
    fetchNextPage,
  } = useOSInfinite({ oficinaId, status: statusQuery, search: busca });

  // Hook simples para contadores (sem paginação)
  const { data: todosOS = [] } = useOS({ oficinaId });

  const osFiltradas = useMemo(
    () => pages?.pages.flatMap((p) => p.data) ?? [],
    [pages]
  );

  const totalCount = pages?.pages[0]?.count ?? 0;

  const contadores = useMemo(() => {
    const base: Record<string, number> = {};
    (Object.keys(STATUS_CONFIG) as OSStatus[]).forEach((s) => {
      base[s] = todosOS.filter((o) => o.status === s).length;
    });
    return base;
  }, [todosOS]);

  // Infinite scroll com IntersectionObserver
  const handleObserver = useCallback(
    (entries: IntersectionObserverEntry[]) => {
      if (entries[0].isIntersecting && hasNextPage && !isFetchingNextPage) {
        fetchNextPage();
      }
    },
    [hasNextPage, isFetchingNextPage, fetchNextPage]
  );

  useEffect(() => {
    const el = sentinelRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(handleObserver, { threshold: 0.1 });
    observer.observe(el);
    return () => observer.disconnect();
  }, [handleObserver]);

  return (
    <div className="flex min-h-screen">
      <Sidebar />
      <main className="flex-1 ml-56 p-6">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-xl font-bold text-white">Ordens de Serviço</h1>
            <p className="text-sm text-slate-500">
              {isLoading ? "Carregando..." : `${totalCount} ordens no total`}
            </p>
          </div>
          <button
            onClick={() => router.push("/os/nova")}
            className="btn-primary flex items-center gap-2"
          >
            <Plus size={16} />
            Nova OS
          </button>
        </div>

        {/* Filtros de status */}
        <div className="flex gap-2 mb-4 flex-wrap">
          <button
            onClick={() => setFiltroStatus("todos")}
            className={clsx(
              "px-3 py-1.5 rounded-lg text-xs font-medium transition-colors border",
              filtroStatus === "todos"
                ? "bg-brand text-black border-brand"
                : "bg-surface-card text-slate-400 border-surface-border hover:text-white"
            )}
          >
            Todos ({todosOS.length})
          </button>
          {(Object.keys(STATUS_CONFIG) as OSStatus[]).map((s) => (
            <button
              key={s}
              onClick={() => setFiltroStatus(s)}
              className={clsx(
                "px-3 py-1.5 rounded-lg text-xs font-medium transition-colors",
                filtroStatus === s
                  ? STATUS_CONFIG[s].className + " border border-current"
                  : "bg-surface-card text-slate-400 border border-surface-border hover:text-white"
              )}
            >
              {STATUS_CONFIG[s].label} ({contadores[s] ?? 0})
            </button>
          ))}
        </div>

        {/* Busca */}
        <div className="relative mb-4">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
          <input
            type="text"
            placeholder="Buscar por número, problema..."
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            className="input-dark w-full pl-9"
          />
        </div>

        {/* Tabela */}
        <ErrorBoundary>
          {isError && (
            <div className="card p-6 mb-4 border border-red-900">
              <p className="text-red-400 text-sm">
                Erro ao carregar OS. Verifique a conexão e as permissões.
              </p>
            </div>
          )}

          <div className="card overflow-hidden p-0">
            <table className="w-full">
              <thead>
                <tr className="border-b border-surface-border">
                  <th className="text-left text-xs text-slate-500 font-medium px-4 py-3">Nº</th>
                  <th className="text-left text-xs text-slate-500 font-medium px-4 py-3">Cliente / Veículo</th>
                  <th className="text-left text-xs text-slate-500 font-medium px-4 py-3">Problema</th>
                  <th className="text-left text-xs text-slate-500 font-medium px-4 py-3">Mecânico</th>
                  <th className="text-left text-xs text-slate-500 font-medium px-4 py-3">KM entrada</th>
                  <th className="text-left text-xs text-slate-500 font-medium px-4 py-3">Total</th>
                  <th className="text-left text-xs text-slate-500 font-medium px-4 py-3">Status</th>
                  <th className="text-left text-xs text-slate-500 font-medium px-4 py-3"></th>
                </tr>
              </thead>
              <tbody>
                {/* Skeletons durante carregamento */}
                {(oficinaLoading || isLoading) &&
                  Array.from({ length: 8 }).map((_, i) => <OSRowSkeleton key={i} />)}

                {/* Linhas reais */}
                {osFiltradas.map((os) => (
                  <tr
                    key={os.id}
                    className="border-b border-surface-border hover:bg-surface-hover transition-colors cursor-pointer"
                    onClick={() => router.push(`/os/${os.id}`)}
                  >
                    <td className="px-4 py-3">
                      <span className="text-xs font-mono text-brand">#{os.numero}</span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 bg-surface-border rounded-full flex items-center justify-center">
                          <User size={12} className="text-slate-400" />
                        </div>
                        <div>
                          <p className="text-sm text-slate-200">{os.clientes?.nome ?? "—"}</p>
                          <p className="text-xs text-slate-500">
                            {os.veiculos?.modelo ?? "—"} · {os.veiculos?.placa ?? "—"}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-sm text-slate-300 max-w-xs truncate">
                        {os.descricao_problema ?? "—"}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        <Wrench size={12} className="text-slate-500" />
                        <span className="text-sm text-slate-400">{os.mecanicos?.nome ?? "—"}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-sm text-slate-400">{os.km_entrada ?? "—"} km</span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-sm font-semibold text-green-400">
                        R$ {Number(os.total ?? 0).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className={clsx("px-2 py-0.5 rounded text-xs font-medium", STATUS_CONFIG[os.status].className)}>
                        {STATUS_CONFIG[os.status].label}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                        <button
                          onClick={() => {
                            if (confirm(`Iniciar OS #${os.numero}?`)) {
                              updateStatus.mutate({ id: os.id, status: "em_andamento" });
                            }
                          }}
                          className="p-1 text-amber-400 hover:text-amber-300 transition-colors"
                          title="Iniciar"
                          disabled={updateStatus.isPending}
                        >
                          <Play size={14} />
                        </button>
                        <button
                          onClick={() => {
                            if (confirm(`Concluir OS #${os.numero}?`)) {
                              updateStatus.mutate({ id: os.id, status: "concluida" });
                            }
                          }}
                          className="p-1 text-green-400 hover:text-green-300 transition-colors"
                          title="Concluir"
                          disabled={updateStatus.isPending}
                        >
                          <CheckCircle size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {!isLoading && !oficinaLoading && osFiltradas.length === 0 && (
              <div className="py-12 text-center">
                <p className="text-slate-500 text-sm">Nenhuma OS encontrada</p>
              </div>
            )}
          </div>

          {/* Sentinel para infinite scroll */}
          <div ref={sentinelRef} className="h-4 mt-2" />

          {/* Loading mais páginas */}
          {isFetchingNextPage && (
            <div className="flex justify-center py-4">
              <Loader2 size={20} className="animate-spin text-slate-500" />
            </div>
          )}

          {/* Fim da lista */}
          {!hasNextPage && osFiltradas.length > 0 && !isLoading && (
            <p className="text-center text-xs text-slate-600 py-4">
              Mostrando todas as {osFiltradas.length} ordens
            </p>
          )}
        </ErrorBoundary>
      </main>
    </div>
  );
}
