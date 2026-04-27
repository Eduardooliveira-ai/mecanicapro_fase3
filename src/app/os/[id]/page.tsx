"use client";

import Sidebar from "@/components/layout/Sidebar";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { OSDetailSkeleton } from "@/components/ui/Skeleton";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { queries } from "@/lib/queries";
import { useOficinaId } from "@/hooks/useOficinaId";
import { useRouter, useParams } from "next/navigation";
import {
  ArrowLeft, User, Car, Wrench, ClipboardList, DollarSign, MessageSquare, Printer, Camera,
  CheckCircle, Play, Pause, XCircle, FileText, Edit2, Save, X
} from "lucide-react";
import { clsx } from "clsx";
import { useState, useEffect } from "react";
import type { OSStatus } from "@/types/supabase";

const STATUS_CONFIG: Record<OSStatus, { label: string; icon: React.ReactNode; className: string; next?: OSStatus }> = {
  orcamento:    { label: "Orçamento",    icon: <FileText size={14} />,   className: "bg-slate-700 text-slate-200",   next: "aprovada" },
  aprovada:     { label: "Aprovada",     icon: <CheckCircle size={14} />, className: "bg-blue-900 text-blue-200",     next: "em_andamento" },
  em_andamento: { label: "Em andamento", icon: <Play size={14} />,        className: "bg-amber-900 text-amber-200",   next: "concluida" },
  concluida:    { label: "Concluída",    icon: <CheckCircle size={14} />, className: "bg-green-900 text-green-200",   next: "faturada" },
  faturada:     { label: "Faturada",     icon: <DollarSign size={14} />,  className: "bg-purple-900 text-purple-200" },
  cancelada:    { label: "Cancelada",    icon: <XCircle size={14} />,     className: "bg-red-900 text-red-200" },
};

const STATUS_ACTIONS: { status: OSStatus; label: string; className: string }[] = [
  { status: "aprovada",     label: "Aprovar",     className: "bg-blue-700 hover:bg-blue-600 text-white" },
  { status: "em_andamento", label: "Iniciar",     className: "bg-amber-600 hover:bg-amber-500 text-white" },
  { status: "concluida",    label: "Concluir",    className: "bg-green-700 hover:bg-green-600 text-white" },
  { status: "faturada",     label: "Faturar",     className: "bg-purple-700 hover:bg-purple-600 text-white" },
  { status: "cancelada",    label: "Cancelar",    className: "bg-red-900 hover:bg-red-800 text-red-200" },
];

export default function OSDetailPage() {
  const router = useRouter();
  const params = useParams();
  const osId = params.id as string;
  const queryClient = useQueryClient();

  const { oficinaId, loading: oficinaLoading } = useOficinaId();
  const [editandoObs, setEditandoObs] = useState(false);
  const [observacoes, setObservacoes] = useState("");
  const [editandoDiag, setEditandoDiag] = useState(false);
  const [diagnostico, setDiagnostico] = useState("");
  const [notificando, setNotificando] = useState(false);
  const [notifStatus, setNotifStatus] = useState<"idle" | "ok" | "erro" | "semtemplate">("idle");

  const { data: os, isLoading, isError } = useQuery({
    queryKey: ["os", osId],
    queryFn: () => queries.getOSById(oficinaId as string, osId),
    enabled: Boolean(oficinaId) && Boolean(osId),
  });

  // Inicializar campos editáveis quando os dados carregam
  const [obsIniciada, setObsIniciada] = useState(false);
  const [diagIniciado, setDiagIniciado] = useState(false);
  useEffect(() => {
    if (os && !obsIniciada)  { setObservacoes(os.observacoes ?? "");  setObsIniciada(true);  }
    if (os && !diagIniciado) { setDiagnostico(os.diagnostico ?? ""); setDiagIniciado(true); }
  }, [os, obsIniciada, diagIniciado]);

  const updateStatus = useMutation({
    mutationFn: async (status: OSStatus) => {
      const res = await fetch("/api/os", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: osId, status }),
      });
      if (!res.ok) throw new Error("Erro ao atualizar status");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["os", osId] });
      queryClient.invalidateQueries({ queryKey: ["os"] });
      queryClient.invalidateQueries({ queryKey: ["os-infinite"] });
    },
  });

  const updateObs = useMutation({
    mutationFn: async (obs: string) => {
      const res = await fetch("/api/os", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: osId, observacoes: obs }),
      });
      if (!res.ok) throw new Error("Erro ao salvar observações");
      return res.json();
    },
    onSuccess: () => {
      setEditandoObs(false);
      queryClient.invalidateQueries({ queryKey: ["os", osId] });
    },
  });

  // ── Reenvio manual de notificação ──────────────────────────────────────────
  async function notificarCliente() {
    setNotificando(true);
    setNotifStatus("idle");
    try {
      const res = await fetch("/api/os/notificar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ os_id: osId }),
      });
      const data = await res.json();
      if (data.ok) {
        setNotifStatus("ok");
      } else if (data.motivo?.includes("não tem mensagem")) {
        setNotifStatus("semtemplate");
      } else {
        setNotifStatus("erro");
      }
      setTimeout(() => setNotifStatus("idle"), 4000);
    } catch {
      setNotifStatus("erro");
      setTimeout(() => setNotifStatus("idle"), 4000);
    } finally {
      setNotificando(false);
    }
  }

  const updateDiag = useMutation({
    mutationFn: async (diag: string) => {
      const res = await fetch("/api/os", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: osId, diagnostico: diag }),
      });
      if (!res.ok) throw new Error("Erro ao salvar diagnóstico");
      return res.json();
    },
    onSuccess: () => {
      setEditandoDiag(false);
      queryClient.invalidateQueries({ queryKey: ["os", osId] });
    },
  });

  const loading = isLoading || oficinaLoading;

  return (
    <div className="flex min-h-screen">
      <Sidebar />
      <main className="flex-1 ml-56 p-6 max-w-5xl">
        {/* Header */}
        <div className="flex items-center gap-4 mb-6">
          <button
            onClick={() => router.push("/os")}
            className="p-2 text-slate-400 hover:text-white hover:bg-surface-hover rounded-lg transition-colors"
          >
            <ArrowLeft size={16} />
          </button>
          <div className="flex-1">
            <div className="flex items-center gap-3">
              <h1 className="text-xl font-bold text-white">
                {loading ? "Carregando..." : `OS #${os?.numero}`}
              </h1>
              {os && (
                <span className={clsx("px-2 py-0.5 rounded text-xs font-medium flex items-center gap-1", STATUS_CONFIG[os.status].className)}>
                  {STATUS_CONFIG[os.status].icon}
                  {STATUS_CONFIG[os.status].label}
                </span>
              )}
            </div>
            {os?.data_entrada && (
              <p className="text-sm text-slate-500">
                Entrada em {new Date(os.data_entrada).toLocaleDateString("pt-BR", {
                  day: "2-digit", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit"
                })}
              </p>
            )}
          </div>
          {os && (
            <div className="flex items-center gap-2">
              <button
                onClick={() => router.push(`/os/${osId}/checklist`)}
                className="flex items-center gap-2 px-4 py-2 bg-surface-hover border border-surface-border text-slate-300 hover:text-white rounded-lg text-sm transition-colors"
              >
                <Camera size={14} /> Checklist / Fotos
              </button>
              <button
                onClick={() => router.push(`/os/${osId}/imprimir`)}
                className="flex items-center gap-2 px-4 py-2 bg-surface-hover border border-surface-border text-slate-300 hover:text-white rounded-lg text-sm transition-colors"
              >
                <Printer size={14} /> Imprimir / PDF
              </button>
            </div>
          )}
        </div>

        <ErrorBoundary>
          {loading && <OSDetailSkeleton />}

          {isError && (
            <div className="card p-6 border border-red-900">
              <p className="text-red-400 text-sm">Erro ao carregar OS. Verifique a conexão.</p>
            </div>
          )}

          {os && (
            <div className="space-y-4">
              {/* Ações de status */}
              <div className="card">
                <p className="text-xs text-slate-500 mb-3 font-medium uppercase tracking-wide">Ações</p>
                <div className="flex flex-wrap gap-2">
                  {STATUS_ACTIONS.filter((a) => a.status !== os.status).map((action) => (
                    <button
                      key={action.status}
                      onClick={() => {
                        if (confirm(`Alterar status para "${STATUS_CONFIG[action.status].label}"?`)) {
                          updateStatus.mutate(action.status);
                        }
                      }}
                      disabled={updateStatus.isPending}
                      className={clsx("px-4 py-2 rounded-lg text-sm font-medium transition-colors", action.className)}
                    >
                      {action.label}
                    </button>
                  ))}
                </div>

                {/* Notificar cliente */}
                <div className="flex items-center gap-3 pt-3 border-t border-surface-border mt-3">
                  <button
                    onClick={notificarCliente}
                    disabled={notificando}
                    className="flex items-center gap-2 px-4 py-2 bg-green-900/50 hover:bg-green-900 border border-green-800 text-green-300 rounded-lg text-sm font-medium transition-colors"
                  >
                    {notificando
                      ? <Loader2 size={14} className="animate-spin" />
                      : <MessageSquare size={14} />}
                    {notificando ? "Enviando..." : "📱 Notificar cliente no WhatsApp"}
                  </button>

                  {notifStatus === "ok" && (
                    <span className="flex items-center gap-1.5 text-xs text-green-400">
                      <CheckCircle size={13} /> Mensagem enviada!
                    </span>
                  )}
                  {notifStatus === "erro" && (
                    <span className="text-xs text-red-400">
                      ⚠️ Falha ao enviar. Verifique a Evolution API.
                    </span>
                  )}
                  {notifStatus === "semtemplate" && (
                    <span className="text-xs text-slate-500 italic">
                      Status atual não gera notificação automática.
                    </span>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                {/* Cliente e Veículo */}
                <div className="card space-y-4">
                  <div className="flex items-center gap-2">
                    <User size={14} className="text-brand" />
                    <h2 className="text-sm font-semibold text-slate-200">Cliente</h2>
                  </div>
                  <div className="space-y-2">
                    <p className="text-white font-medium">{os.clientes?.nome ?? "—"}</p>
                    {os.clientes?.telefone && (
                      <p className="text-sm text-slate-400">{os.clientes.telefone}</p>
                    )}
                    {os.clientes?.whatsapp && (
                      <a
                        href={`https://wa.me/${os.clientes.whatsapp.replace(/\D/g, "")}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs text-green-400 hover:text-green-300"
                      >
                        WhatsApp →
                      </a>
                    )}
                  </div>
                </div>

                <div className="card space-y-4">
                  <div className="flex items-center gap-2">
                    <Car size={14} className="text-brand" />
                    <h2 className="text-sm font-semibold text-slate-200">Veículo</h2>
                  </div>
                  <div className="space-y-1">
                    <p className="text-white font-medium">
                      {os.veiculos?.marca} {os.veiculos?.modelo} {os.veiculos?.ano}
                    </p>
                    <p className="text-sm text-slate-400">Placa: {os.veiculos?.placa ?? "—"}</p>
                    {os.km_entrada && (
                      <p className="text-sm text-slate-400">KM entrada: {Number(os.km_entrada).toLocaleString("pt-BR")} km</p>
                    )}
                  </div>
                </div>
              </div>

              {/* Mecânico e datas */}
              <div className="card">
                <div className="flex items-center gap-2 mb-4">
                  <Wrench size={14} className="text-brand" />
                  <h2 className="text-sm font-semibold text-slate-200">Responsável e Prazos</h2>
                </div>
                <div className="grid grid-cols-3 gap-4 text-sm">
                  <div>
                    <p className="text-slate-500 text-xs mb-1">Mecânico</p>
                    <p className="text-white">{os.mecanicos?.nome ?? "—"}</p>
                  </div>
                  <div>
                    <p className="text-slate-500 text-xs mb-1">Previsão de entrega</p>
                    <p className="text-white">
                      {os.data_previsao
                        ? new Date(os.data_previsao).toLocaleDateString("pt-BR")
                        : "—"}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500 text-xs mb-1">Conclusão</p>
                    <p className="text-white">
                      {os.data_conclusao
                        ? new Date(os.data_conclusao).toLocaleDateString("pt-BR")
                        : "—"}
                    </p>
                  </div>
                </div>
              </div>

              {/* Problema e Diagnóstico */}
              <div className="card space-y-4">
                <div className="flex items-center gap-2">
                  <ClipboardList size={14} className="text-brand" />
                  <h2 className="text-sm font-semibold text-slate-200">Problema relatado</h2>
                </div>
                <p className="text-slate-300 text-sm leading-relaxed">
                  {os.descricao_problema ?? "—"}
                </p>

                <div className="border-t border-surface-border pt-4">
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-xs text-slate-500 font-medium uppercase tracking-wide">Diagnóstico técnico</p>
                    {!editandoDiag ? (
                      <button
                        onClick={() => { setDiagnostico(os.diagnostico ?? ""); setEditandoDiag(true); }}
                        className="text-xs text-slate-500 hover:text-brand flex items-center gap-1"
                      >
                        <Edit2 size={12} /> Editar
                      </button>
                    ) : (
                      <div className="flex gap-2">
                        <button
                          onClick={() => updateDiag.mutate(diagnostico)}
                          disabled={updateDiag.isPending}
                          className="text-xs text-green-400 hover:text-green-300 flex items-center gap-1"
                        >
                          <Save size={12} /> Salvar
                        </button>
                        <button onClick={() => setEditandoDiag(false)} className="text-xs text-slate-500 hover:text-slate-300">
                          <X size={12} />
                        </button>
                      </div>
                    )}
                  </div>
                  {editandoDiag ? (
                    <textarea
                      className="input-dark w-full resize-none text-sm"
                      rows={4}
                      value={diagnostico}
                      onChange={(e) => setDiagnostico(e.target.value)}
                      placeholder="Digite o diagnóstico técnico..."
                    />
                  ) : (
                    <p className="text-slate-300 text-sm leading-relaxed">
                      {os.diagnostico ?? <span className="text-slate-600 italic">Sem diagnóstico registrado</span>}
                    </p>
                  )}
                </div>

                <div className="border-t border-surface-border pt-4">
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-xs text-slate-500 font-medium uppercase tracking-wide">Observações</p>
                    {!editandoObs ? (
                      <button
                        onClick={() => { setObservacoes(os.observacoes ?? ""); setEditandoObs(true); }}
                        className="text-xs text-slate-500 hover:text-brand flex items-center gap-1"
                      >
                        <Edit2 size={12} /> Editar
                      </button>
                    ) : (
                      <div className="flex gap-2">
                        <button
                          onClick={() => updateObs.mutate(observacoes)}
                          disabled={updateObs.isPending}
                          className="text-xs text-green-400 hover:text-green-300 flex items-center gap-1"
                        >
                          <Save size={12} /> Salvar
                        </button>
                        <button onClick={() => setEditandoObs(false)} className="text-xs text-slate-500 hover:text-slate-300">
                          <X size={12} />
                        </button>
                      </div>
                    )}
                  </div>
                  {editandoObs ? (
                    <textarea
                      className="input-dark w-full resize-none text-sm"
                      rows={3}
                      value={observacoes}
                      onChange={(e) => setObservacoes(e.target.value)}
                      placeholder="Observações internas..."
                    />
                  ) : (
                    <p className="text-slate-300 text-sm leading-relaxed">
                      {os.observacoes ?? <span className="text-slate-600 italic">Sem observações</span>}
                    </p>
                  )}
                </div>
              </div>

              {/* Itens */}
              {os.os_itens && os.os_itens.length > 0 && (
                <div className="card">
                  <div className="flex items-center gap-2 mb-4">
                    <DollarSign size={14} className="text-brand" />
                    <h2 className="text-sm font-semibold text-slate-200">Itens da OS</h2>
                  </div>
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-surface-border">
                        <th className="text-left text-xs text-slate-500 py-2">Tipo</th>
                        <th className="text-left text-xs text-slate-500 py-2">Descrição</th>
                        <th className="text-right text-xs text-slate-500 py-2">Qtd</th>
                        <th className="text-right text-xs text-slate-500 py-2">Unit.</th>
                        <th className="text-right text-xs text-slate-500 py-2">Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {os.os_itens.map((item) => (
                        <tr key={item.id} className="border-b border-surface-border last:border-0">
                          <td className="py-2.5">
                            <span className={clsx("px-1.5 py-0.5 rounded text-xs", item.tipo === "servico" ? "bg-blue-900 text-blue-300" : "bg-amber-900 text-amber-300")}>
                              {item.tipo === "servico" ? "Serviço" : "Peça"}
                            </span>
                          </td>
                          <td className="py-2.5 text-slate-200">{item.descricao}</td>
                          <td className="py-2.5 text-slate-400 text-right">{item.quantidade}</td>
                          <td className="py-2.5 text-slate-400 text-right">
                            R$ {Number(item.preco_unitario).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                          </td>
                          <td className="py-2.5 text-green-400 font-semibold text-right">
                            R$ {Number(item.total).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  {/* Totais */}
                  <div className="mt-4 pt-4 border-t border-surface-border space-y-1.5">
                    <div className="flex justify-between text-sm">
                      <span className="text-slate-500">Peças</span>
                      <span className="text-slate-300">
                        R$ {Number(os.subtotal_pecas ?? 0).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                      </span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-slate-500">Serviços</span>
                      <span className="text-slate-300">
                        R$ {Number(os.subtotal_servicos ?? 0).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                      </span>
                    </div>
                    {Number(os.desconto ?? 0) > 0 && (
                      <div className="flex justify-between text-sm">
                        <span className="text-slate-500">Desconto</span>
                        <span className="text-red-400">
                          - R$ {Number(os.desconto).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                        </span>
                      </div>
                    )}
                    <div className="flex justify-between text-base font-bold pt-1 border-t border-surface-border">
                      <span className="text-white">Total</span>
                      <span className="text-green-400">
                        R$ {Number(os.total ?? 0).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                      </span>
                    </div>
                  </div>

                  {/* Pagamento */}
                  <div className="mt-4 pt-4 border-t border-surface-border flex items-center justify-between">
                    <div>
                      <p className="text-xs text-slate-500">Forma de pagamento</p>
                      <p className="text-sm text-white">{os.forma_pagamento ?? "—"}</p>
                    </div>
                    <span className={clsx("px-3 py-1 rounded-full text-xs font-medium", os.pago ? "bg-green-900 text-green-300" : "bg-red-950 text-red-400")}>
                      {os.pago ? "✓ Pago" : "Pendente"}
                    </span>
                  </div>
                </div>
              )}
            </div>
          )}
        </ErrorBoundary>
      </main>
    </div>
  );
}
