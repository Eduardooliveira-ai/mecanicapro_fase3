"use client";

import Sidebar from "@/components/layout/Sidebar";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { Skeleton } from "@/components/ui/Skeleton";
import { useClientes } from "@/hooks/useClientes";
import { useOficinaId } from "@/hooks/useOficinaId";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import {
  Plus, Search, Star, Car, Phone, Calendar, TrendingUp,
  X, Loader2, User, Mail, MapPin, Hash,
} from "lucide-react";
import { clsx } from "clsx";
import type { Cliente } from "@/lib/queries";

// ── Helpers de status ─────────────────────────────────────────────────────────
function clienteStatus(c: Cliente): "vip" | "ativo" | "sumido" {
  if (c.score_fidelidade >= 80) return "vip";
  if (!c.ultima_visita) return "sumido";
  const diasSemVisita = (Date.now() - new Date(c.ultima_visita).getTime()) / (1000 * 60 * 60 * 24);
  if (diasSemVisita > 90) return "sumido";
  return "ativo";
}

const STATUS_MAP = {
  vip:    { label: "VIP",    className: "bg-amber-900 text-amber-300" },
  ativo:  { label: "Ativo",  className: "bg-green-900 text-green-300" },
  sumido: { label: "Sumido", className: "bg-red-900 text-red-300" },
};

function ScoreBadge({ score }: { score: number }) {
  const color = score >= 80 ? "text-amber-400" : score >= 50 ? "text-slate-400" : "text-red-400";
  return (
    <div className="flex items-center gap-1">
      <Star size={11} className={color} fill="currentColor" />
      <span className={`text-xs font-bold ${color}`}>{score}</span>
    </div>
  );
}

// ── Skeleton card ─────────────────────────────────────────────────────────────
function ClienteCardSkeleton() {
  return (
    <div className="card space-y-3">
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-3">
          <Skeleton className="w-10 h-10 rounded-full" />
          <div className="space-y-1.5">
            <Skeleton className="h-4 w-36" />
            <Skeleton className="h-3 w-24" />
          </div>
        </div>
        <Skeleton className="h-5 w-16 rounded" />
      </div>
      <div className="grid grid-cols-3 gap-2 pt-3 border-t border-surface-border">
        {[0, 1, 2].map((i) => (
          <div key={i} className="text-center space-y-1">
            <Skeleton className="h-5 w-8 mx-auto" />
            <Skeleton className="h-3 w-12 mx-auto" />
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Modal novo cliente ────────────────────────────────────────────────────────
function ModalNovoCliente({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");
  const [form, setForm] = useState({
    nome: "", telefone: "", email: "", cpf_cnpj: "", cidade: "",
  });

  function set(field: string, value: string) {
    setForm((p) => ({ ...p, [field]: value }));
    setErro("");
  }

  async function salvar() {
    if (!form.nome.trim()) { setErro("Nome é obrigatório"); return; }
    setSalvando(true);
    try {
      const res = await fetch("/api/clientes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      onSaved();
      onClose();
    } catch (err: unknown) {
      setErro(err instanceof Error ? err.message : "Erro ao salvar");
    } finally {
      setSalvando(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="bg-surface-card border border-surface-border rounded-xl w-full max-w-md p-6 shadow-2xl">
        <div className="flex items-center justify-between mb-5">
          <h2 className="font-semibold text-white">Novo Cliente</h2>
          <button onClick={onClose} className="text-slate-500 hover:text-white transition-colors">
            <X size={18} />
          </button>
        </div>

        <div className="space-y-3">
          {[
            { field: "nome",     label: "Nome completo *", icon: User,    placeholder: "Ex: Carlos Silva" },
            { field: "telefone", label: "Telefone / WhatsApp", icon: Phone, placeholder: "(51) 99999-0000" },
            { field: "email",    label: "E-mail",          icon: Mail,    placeholder: "email@exemplo.com" },
            { field: "cpf_cnpj",label: "CPF / CNPJ",       icon: Hash,    placeholder: "000.000.000-00" },
            { field: "cidade",   label: "Cidade",          icon: MapPin,  placeholder: "Porto Alegre" },
          ].map(({ field, label, icon: Icon, placeholder }) => (
            <div key={field}>
              <label className="text-xs text-slate-500 mb-1 block">{label}</label>
              <div className="relative">
                <Icon size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                <input
                  className="input-dark w-full pl-9"
                  placeholder={placeholder}
                  value={form[field as keyof typeof form]}
                  onChange={(e) => set(field, e.target.value)}
                />
              </div>
            </div>
          ))}
        </div>

        {erro && <p className="text-red-400 text-xs mt-3">{erro}</p>}

        <div className="flex justify-end gap-2 mt-5">
          <button onClick={onClose} className="btn-secondary">Cancelar</button>
          <button onClick={salvar} disabled={salvando} className="btn-primary flex items-center gap-2">
            {salvando ? <Loader2 size={14} className="animate-spin" /> : null}
            {salvando ? "Salvando..." : "Cadastrar"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Página principal ──────────────────────────────────────────────────────────
export default function ClientesPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { oficinaId, loading: oficinaLoading } = useOficinaId();

  const [busca, setBusca] = useState("");
  const [buscaDebounced, setBuscaDebounced] = useState("");
  const [filtro, setFiltro] = useState<"todos" | "vip" | "ativo" | "sumido">("todos");
  const [modalAberto, setModalAberto] = useState(false);

  // Debounce da busca
  useEffect(() => {
    const t = setTimeout(() => setBuscaDebounced(busca), 300);
    return () => clearTimeout(t);
  }, [busca]);

  const { data: clientes = [], isLoading, isError } = useClientes({
    oficinaId,
    search: buscaDebounced,
  });

  // Aplicar filtro de status client-side
  const clientesFiltrados = useMemo(() => {
    if (filtro === "todos") return clientes;
    return clientes.filter((c) => clienteStatus(c) === filtro);
  }, [clientes, filtro]);

  // Métricas
  const metricas = useMemo(() => {
    const vip    = clientes.filter((c) => clienteStatus(c) === "vip").length;
    const ativo  = clientes.filter((c) => clienteStatus(c) === "ativo").length;
    const sumido = clientes.filter((c) => clienteStatus(c) === "sumido").length;
    const ticketMedio = clientes.length
      ? clientes.reduce((a, c) => a + (c.total_gasto ?? 0), 0) / clientes.length
      : 0;
    return { vip, ativo, sumido, ticketMedio };
  }, [clientes]);

  const loading = isLoading || oficinaLoading;

  return (
    <>
      {modalAberto && (
        <ModalNovoCliente
          onClose={() => setModalAberto(false)}
          onSaved={() => queryClient.invalidateQueries({ queryKey: ["clientes"] })}
        />
      )}

      <div className="flex min-h-screen">
        <Sidebar />
        <main className="flex-1 ml-56 p-6">
          {/* Header */}
          <div className="flex items-center justify-between mb-6">
            <div>
              <h1 className="text-xl font-bold text-white">Clientes</h1>
              <p className="text-sm text-slate-500">
                {loading ? "Carregando..." : `${clientes.length} cadastrados`}
              </p>
            </div>
            <button
              onClick={() => setModalAberto(true)}
              className="btn-primary flex items-center gap-2"
            >
              <Plus size={16} />
              Novo Cliente
            </button>
          </div>

          {/* Métricas */}
          <div className="grid grid-cols-4 gap-4 mb-6">
            {loading ? (
              Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="card text-center space-y-2 py-4">
                  <Skeleton className="h-8 w-16 mx-auto" />
                  <Skeleton className="h-3 w-20 mx-auto" />
                </div>
              ))
            ) : (
              <>
                <div className="card text-center cursor-pointer hover:border-amber-700 transition-colors" onClick={() => setFiltro("vip")}>
                  <p className="text-2xl font-bold text-amber-400">{metricas.vip}</p>
                  <p className="text-xs text-slate-500 mt-1">Clientes VIP</p>
                </div>
                <div className="card text-center cursor-pointer hover:border-green-700 transition-colors" onClick={() => setFiltro("ativo")}>
                  <p className="text-2xl font-bold text-green-400">{metricas.ativo}</p>
                  <p className="text-xs text-slate-500 mt-1">Ativos</p>
                </div>
                <div className="card text-center cursor-pointer hover:border-red-800 transition-colors" onClick={() => setFiltro("sumido")}>
                  <p className="text-2xl font-bold text-red-400">{metricas.sumido}</p>
                  <p className="text-xs text-slate-500 mt-1">Sumidos (+90 dias)</p>
                </div>
                <div className="card text-center">
                  <p className="text-2xl font-bold text-blue-400">
                    R$ {metricas.ticketMedio.toLocaleString("pt-BR", { maximumFractionDigits: 0 })}
                  </p>
                  <p className="text-xs text-slate-500 mt-1">Ticket Médio</p>
                </div>
              </>
            )}
          </div>

          {/* Busca e filtros */}
          <div className="flex gap-3 mb-5">
            <div className="relative flex-1">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                placeholder="Buscar por nome, telefone, CPF/CNPJ..."
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                className="input-dark w-full pl-9"
              />
              {busca && buscaDebounced !== busca && (
                <Loader2 size={13} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 animate-spin" />
              )}
            </div>
            <div className="flex gap-2">
              {(["todos", "vip", "ativo", "sumido"] as const).map((f) => (
                <button
                  key={f}
                  onClick={() => setFiltro(f)}
                  className={clsx(
                    "px-3 py-1.5 rounded-lg text-xs font-medium capitalize transition-colors border",
                    filtro === f
                      ? "bg-brand text-black border-brand"
                      : "bg-surface-card text-slate-400 border-surface-border hover:text-white"
                  )}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>

          <ErrorBoundary>
            {isError && (
              <div className="card p-4 border border-red-900 mb-4">
                <p className="text-red-400 text-sm">Erro ao carregar clientes.</p>
              </div>
            )}

            {/* Grid de clientes */}
            <div className="grid grid-cols-2 gap-4">
              {loading
                ? Array.from({ length: 6 }).map((_, i) => <ClienteCardSkeleton key={i} />)
                : clientesFiltrados.map((cliente) => {
                    const status = clienteStatus(cliente);
                    const iniciais = cliente.nome
                      .split(" ")
                      .slice(0, 2)
                      .map((n) => n[0])
                      .join("")
                      .toUpperCase();
                    return (
                      <div
                        key={cliente.id}
                        onClick={() => router.push(`/clientes/${cliente.id}`)}
                        className="card hover:border-slate-600 transition-colors cursor-pointer group"
                      >
                        <div className="flex items-start justify-between mb-3">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 bg-brand/20 rounded-full flex items-center justify-center shrink-0">
                              <span className="text-brand font-bold text-sm">{iniciais}</span>
                            </div>
                            <div>
                              <p className="font-semibold text-slate-200 text-sm group-hover:text-white transition-colors">
                                {cliente.nome}
                              </p>
                              <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                                <Phone size={10} />
                                {cliente.telefone ?? cliente.whatsapp ?? "Sem telefone"}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <ScoreBadge score={cliente.score_fidelidade} />
                            <span className={clsx("px-2 py-0.5 rounded text-xs font-medium", STATUS_MAP[status].className)}>
                              {STATUS_MAP[status].label}
                            </span>
                          </div>
                        </div>

                        <div className="grid grid-cols-3 gap-2 pt-3 border-t border-surface-border">
                          <div className="text-center">
                            <div className="flex items-center justify-center mb-0.5">
                              <Car size={11} className="text-slate-500" />
                            </div>
                            <p className="text-sm font-semibold text-slate-200">
                              {(cliente.veiculos as unknown[])?.length ?? 0}
                            </p>
                            <p className="text-xs text-slate-500">veículos</p>
                          </div>
                          <div className="text-center">
                            <div className="flex items-center justify-center mb-0.5">
                              <Calendar size={11} className="text-slate-500" />
                            </div>
                            <p className="text-xs font-medium text-slate-200">
                              {cliente.ultima_visita
                                ? new Date(cliente.ultima_visita).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })
                                : "—"}
                            </p>
                            <p className="text-xs text-slate-500">última visita</p>
                          </div>
                          <div className="text-center">
                            <div className="flex items-center justify-center mb-0.5">
                              <TrendingUp size={11} className="text-slate-500" />
                            </div>
                            <p className="text-sm font-semibold text-green-400">
                              R$ {Number(cliente.total_gasto ?? 0).toLocaleString("pt-BR", { maximumFractionDigits: 0 })}
                            </p>
                            <p className="text-xs text-slate-500">total gasto</p>
                          </div>
                        </div>
                      </div>
                    );
                  })}
            </div>

            {!loading && clientesFiltrados.length === 0 && (
              <div className="py-16 text-center">
                <p className="text-slate-500 text-sm">
                  {busca ? `Nenhum cliente encontrado para "${busca}"` : "Nenhum cliente cadastrado ainda"}
                </p>
                {!busca && (
                  <button
                    onClick={() => setModalAberto(true)}
                    className="mt-3 text-brand text-sm hover:underline"
                  >
                    Cadastrar o primeiro cliente →
                  </button>
                )}
              </div>
            )}
          </ErrorBoundary>
        </main>
      </div>
    </>
  );
}
