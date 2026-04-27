"use client";

import Sidebar from "@/components/layout/Sidebar";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { Skeleton } from "@/components/ui/Skeleton";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { queries, getOSByCliente } from "@/lib/queries";
import { useOficinaId } from "@/hooks/useOficinaId";
import { useRouter, useParams } from "next/navigation";
import { useState } from "react";
import {
  ArrowLeft, Phone, Mail, MapPin, Hash, Car, ClipboardList,
  TrendingUp, Star, Edit2, Save, X, Plus, Loader2,
} from "lucide-react";
import { clsx } from "clsx";
import type { OSStatus } from "@/types/supabase";

const STATUS_CONFIG: Record<OSStatus, { label: string; className: string }> = {
  orcamento:    { label: "Orçamento",    className: "bg-slate-700 text-slate-200" },
  aprovada:     { label: "Aprovada",     className: "bg-blue-900 text-blue-200" },
  em_andamento: { label: "Em andamento", className: "bg-amber-900 text-amber-200" },
  concluida:    { label: "Concluída",    className: "bg-green-900 text-green-200" },
  faturada:     { label: "Faturada",     className: "bg-purple-900 text-purple-200" },
  cancelada:    { label: "Cancelada",    className: "bg-red-900 text-red-200" },
};

function InfoRow({ label, value }: { label: string; value?: string | null }) {
  return (
    <div>
      <p className="text-xs text-slate-500">{label}</p>
      <p className="text-sm text-white mt-0.5">{value || "—"}</p>
    </div>
  );
}

// ── Formulário de edição inline ───────────────────────────────────────────────
interface EditFormProps {
  cliente: { id: string; nome: string; telefone?: string | null; whatsapp?: string | null; email?: string | null; cpf_cnpj?: string | null; cidade?: string | null };
  onCancel: () => void;
  onSaved: () => void;
}
function EditForm({ cliente, onCancel, onSaved }: EditFormProps) {
  const [form, setForm] = useState({
    nome: cliente.nome,
    telefone: cliente.telefone ?? "",
    whatsapp: cliente.whatsapp ?? "",
    email: cliente.email ?? "",
    cpf_cnpj: cliente.cpf_cnpj ?? "",
    cidade: cliente.cidade ?? "",
  });
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");

  function set(f: string, v: string) { setForm((p) => ({ ...p, [f]: v })); setErro(""); }

  async function salvar() {
    if (!form.nome.trim()) { setErro("Nome é obrigatório"); return; }
    setSalvando(true);
    try {
      const res = await fetch("/api/clientes", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: cliente.id, ...form }),
      });
      if (!res.ok) throw new Error((await res.json()).error);
      onSaved();
    } catch (e: unknown) {
      setErro(e instanceof Error ? e.message : "Erro ao salvar");
    } finally {
      setSalvando(false);
    }
  }

  const fields = [
    { key: "nome",     label: "Nome *",            icon: Star,   placeholder: "Nome completo" },
    { key: "telefone", label: "Telefone",           icon: Phone,  placeholder: "(51) 99999-0000" },
    { key: "whatsapp", label: "WhatsApp",           icon: Phone,  placeholder: "5551999990000" },
    { key: "email",    label: "E-mail",             icon: Mail,   placeholder: "email@exemplo.com" },
    { key: "cpf_cnpj",label: "CPF / CNPJ",         icon: Hash,   placeholder: "000.000.000-00" },
    { key: "cidade",   label: "Cidade",             icon: MapPin, placeholder: "Porto Alegre" },
  ] as const;

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        {fields.map(({ key, label, icon: Icon, placeholder }) => (
          <div key={key}>
            <label className="text-xs text-slate-500 mb-1 block">{label}</label>
            <div className="relative">
              <Icon size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
              <input
                className="input-dark w-full pl-9"
                placeholder={placeholder}
                value={form[key]}
                onChange={(e) => set(key, e.target.value)}
              />
            </div>
          </div>
        ))}
      </div>
      {erro && <p className="text-red-400 text-xs">{erro}</p>}
      <div className="flex justify-end gap-2 pt-1">
        <button onClick={onCancel} className="btn-secondary text-xs">Cancelar</button>
        <button onClick={salvar} disabled={salvando} className="btn-primary flex items-center gap-1.5 text-xs">
          {salvando ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />}
          Salvar
        </button>
      </div>
    </div>
  );
}

// ── Página de detalhe ─────────────────────────────────────────────────────────
export default function ClienteDetailPage() {
  const router = useRouter();
  const { id: clienteId } = useParams() as { id: string };
  const queryClient = useQueryClient();
  const { oficinaId, loading: oficinaLoading } = useOficinaId();
  const [editando, setEditando] = useState(false);

  const { data: cliente, isLoading: loadingCliente, isError } = useQuery({
    queryKey: ["cliente", clienteId],
    queryFn: () => queries.getClienteById(oficinaId as string, clienteId),
    enabled: Boolean(oficinaId) && Boolean(clienteId),
  });

  const { data: historico = [], isLoading: loadingOS } = useQuery({
    queryKey: ["os-cliente", clienteId],
    queryFn: () => getOSByCliente(clienteId, oficinaId ?? undefined),
    enabled: Boolean(clienteId),
  });

  const loading = loadingCliente || oficinaLoading;

  // Estatísticas derivadas do histórico
  const stats = {
    totalOS: historico.length,
    totalGasto: historico.reduce((a, o) => a + Number(o.total ?? 0), 0),
    osAberta: historico.filter((o) => !["concluida", "cancelada", "faturada"].includes(o.status)).length,
  };

  const veiculos = (cliente?.veiculos ?? []) as { id: string; placa: string; marca: string | null; modelo: string | null; ano: number | null }[];

  return (
    <div className="flex min-h-screen">
      <Sidebar />
      <main className="flex-1 ml-56 p-6 max-w-5xl">
        {/* Header */}
        <div className="flex items-center gap-4 mb-6">
          <button
            onClick={() => router.push("/clientes")}
            className="p-2 text-slate-400 hover:text-white hover:bg-surface-hover rounded-lg transition-colors"
          >
            <ArrowLeft size={16} />
          </button>
          {loading ? (
            <Skeleton className="h-7 w-48" />
          ) : (
            <div>
              <h1 className="text-xl font-bold text-white">{cliente?.nome}</h1>
              <p className="text-sm text-slate-500">
                Cliente desde{" "}
                {cliente?.criado_em
                  ? new Date(cliente.criado_em as string).toLocaleDateString("pt-BR", { month: "long", year: "numeric" })
                  : "—"}
              </p>
            </div>
          )}
        </div>

        <ErrorBoundary>
          {isError && (
            <div className="card p-6 border border-red-900">
              <p className="text-red-400 text-sm">Erro ao carregar cliente.</p>
            </div>
          )}

          {!loading && cliente && (
            <div className="space-y-4">

              {/* Stats rápidas */}
              <div className="grid grid-cols-4 gap-4">
                <div className="card text-center">
                  <p className="text-2xl font-bold text-white">{stats.totalOS}</p>
                  <p className="text-xs text-slate-500 mt-1">Ordens de serviço</p>
                </div>
                <div className="card text-center">
                  <p className="text-2xl font-bold text-green-400">
                    R$ {stats.totalGasto.toLocaleString("pt-BR", { maximumFractionDigits: 0 })}
                  </p>
                  <p className="text-xs text-slate-500 mt-1">Total gasto</p>
                </div>
                <div className="card text-center">
                  <p className="text-2xl font-bold text-amber-400">{veiculos.length}</p>
                  <p className="text-xs text-slate-500 mt-1">Veículos</p>
                </div>
                <div className="card text-center">
                  <div className="flex items-center justify-center gap-1">
                    <Star size={18} className="text-amber-400" fill="currentColor" />
                    <p className="text-2xl font-bold text-amber-400">{cliente.score_fidelidade}</p>
                  </div>
                  <p className="text-xs text-slate-500 mt-1">Score fidelidade</p>
                </div>
              </div>

              {/* Dados do cliente */}
              <div className="card">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-sm font-semibold text-slate-200">Dados do cliente</h2>
                  {!editando ? (
                    <button
                      onClick={() => setEditando(true)}
                      className="flex items-center gap-1.5 text-xs text-slate-500 hover:text-brand transition-colors"
                    >
                      <Edit2 size={13} /> Editar
                    </button>
                  ) : null}
                </div>

                {editando ? (
                  <EditForm
                    cliente={cliente as Parameters<typeof EditForm>[0]["cliente"]}
                    onCancel={() => setEditando(false)}
                    onSaved={() => {
                      setEditando(false);
                      queryClient.invalidateQueries({ queryKey: ["cliente", clienteId] });
                      queryClient.invalidateQueries({ queryKey: ["clientes"] });
                    }}
                  />
                ) : (
                  <div className="grid grid-cols-3 gap-4">
                    <InfoRow label="Nome" value={cliente.nome} />
                    <InfoRow label="Telefone" value={cliente.telefone} />
                    <InfoRow label="WhatsApp" value={cliente.whatsapp} />
                    <InfoRow label="E-mail" value={cliente.email} />
                    <InfoRow label="CPF / CNPJ" value={cliente.cpf_cnpj} />
                    <InfoRow label="Cidade" value={cliente.cidade as string | undefined} />
                    <InfoRow
                      label="Última visita"
                      value={cliente.ultima_visita
                        ? new Date(cliente.ultima_visita).toLocaleDateString("pt-BR")
                        : undefined}
                    />
                    {cliente.whatsapp && (
                      <div>
                        <p className="text-xs text-slate-500">Contato rápido</p>
                        <a
                          href={`https://wa.me/${cliente.whatsapp.replace(/\D/g, "")}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-sm text-green-400 hover:text-green-300 mt-0.5 inline-block"
                        >
                          Abrir WhatsApp →
                        </a>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Veículos */}
              <div className="card">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <Car size={14} className="text-brand" />
                    <h2 className="text-sm font-semibold text-slate-200">Veículos</h2>
                  </div>
                  <button
                    onClick={() => router.push(`/os/nova?cliente_id=${cliente.id}`)}
                    className="flex items-center gap-1.5 text-xs text-brand hover:text-white transition-colors"
                  >
                    <Plus size={13} /> Nova OS com este cliente
                  </button>
                </div>

                {veiculos.length === 0 ? (
                  <p className="text-slate-600 text-sm italic">Nenhum veículo cadastrado</p>
                ) : (
                  <div className="grid grid-cols-2 gap-3">
                    {veiculos.map((v) => (
                      <div key={v.id} className="px-3 py-2.5 bg-surface-hover border border-surface-border rounded-lg">
                        <p className="text-sm font-medium text-white">
                          {v.marca} {v.modelo} {v.ano}
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5">Placa: {v.placa}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Histórico de OS */}
              <div className="card">
                <div className="flex items-center gap-2 mb-4">
                  <ClipboardList size={14} className="text-brand" />
                  <h2 className="text-sm font-semibold text-slate-200">
                    Histórico de Ordens de Serviço
                    {stats.osAberta > 0 && (
                      <span className="ml-2 px-1.5 py-0.5 bg-amber-900 text-amber-300 text-xs rounded">
                        {stats.osAberta} em aberto
                      </span>
                    )}
                  </h2>
                </div>

                {loadingOS ? (
                  <div className="space-y-2">
                    {Array.from({ length: 3 }).map((_, i) => (
                      <div key={i} className="flex justify-between py-2 border-b border-surface-border">
                        <Skeleton className="h-4 w-48" />
                        <Skeleton className="h-4 w-24" />
                      </div>
                    ))}
                  </div>
                ) : historico.length === 0 ? (
                  <p className="text-slate-600 text-sm italic">Nenhuma OS encontrada</p>
                ) : (
                  <div className="space-y-0">
                    {historico.map((os) => (
                      <div
                        key={os.id}
                        onClick={() => router.push(`/os/${os.id}`)}
                        className="flex items-center justify-between py-3 border-b border-surface-border last:border-0 hover:bg-surface-hover -mx-4 px-4 cursor-pointer transition-colors rounded"
                      >
                        <div className="flex items-center gap-3">
                          <span className="text-xs font-mono text-brand">#{os.numero}</span>
                          <div>
                            <p className="text-sm text-slate-200">
                              {os.descricao_problema ?? "—"}
                            </p>
                            <p className="text-xs text-slate-500 mt-0.5">
                              {os.veiculos?.modelo ?? "—"} · {os.veiculos?.placa ?? "—"}
                              {os.mecanicos?.nome ? ` · ${os.mecanicos.nome}` : ""}
                              {" · "}
                              {new Date(os.created_at).toLocaleDateString("pt-BR")}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          <span className="text-sm font-semibold text-green-400">
                            R$ {Number(os.total ?? 0).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                          </span>
                          <span className={clsx("px-2 py-0.5 rounded text-xs font-medium", STATUS_CONFIG[os.status].className)}>
                            {STATUS_CONFIG[os.status].label}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Total no rodapé */}
                {historico.length > 0 && (
                  <div className="flex justify-between items-center pt-3 mt-1 border-t border-surface-border">
                    <div className="flex items-center gap-1.5 text-slate-500 text-sm">
                      <TrendingUp size={14} />
                      <span>{historico.length} ordens</span>
                    </div>
                    <span className="font-bold text-green-400">
                      R$ {stats.totalGasto.toLocaleString("pt-BR", { minimumFractionDigits: 2 })} total
                    </span>
                  </div>
                )}
              </div>

            </div>
          )}

          {/* Skeleton da página inteira */}
          {loading && (
            <div className="space-y-4">
              <div className="grid grid-cols-4 gap-4">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="card text-center py-4 space-y-2">
                    <Skeleton className="h-8 w-16 mx-auto" />
                    <Skeleton className="h-3 w-24 mx-auto" />
                  </div>
                ))}
              </div>
              <div className="card space-y-3">
                <Skeleton className="h-5 w-40" />
                <div className="grid grid-cols-3 gap-4">
                  {Array.from({ length: 6 }).map((_, i) => (
                    <div key={i} className="space-y-1">
                      <Skeleton className="h-3 w-20" />
                      <Skeleton className="h-4 w-32" />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </ErrorBoundary>
      </main>
    </div>
  );
}
