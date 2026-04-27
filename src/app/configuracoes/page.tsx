"use client";

import Sidebar from "@/components/layout/Sidebar";
import { useOficinaId } from "@/hooks/useOficinaId";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { useState, useEffect } from "react";
import { Save, Loader2, CheckCircle, Settings, Wrench, Wifi } from "lucide-react";
import type { OficinaRow } from "@/types/supabase";

function useOficina(oficinaId: string | null) {
  return useQuery<OficinaRow>({
    queryKey: ["oficina", oficinaId],
    queryFn: async () => {
      const { data, error } = await supabase.from("oficinas").select("*").eq("id", oficinaId as string).single();
      if (error) throw error;
      return data as OficinaRow;
    },
    enabled: Boolean(oficinaId),
  });
}

export default function ConfiguracoesPage() {
  const { oficinaId } = useOficinaId();
  const qc = useQueryClient();
  const { data: oficina, isLoading } = useOficina(oficinaId);
  const [salvando, setSalvando] = useState(false);
  const [sucesso, setSucesso] = useState(false);
  const [form, setForm] = useState({
    nome: "", cnpj: "", telefone: "", whatsapp: "",
    endereco: "", cidade: "", estado: "",
  });

  useEffect(() => {
    if (oficina) setForm({
      nome:     oficina.nome ?? "",
      cnpj:     oficina.cnpj ?? "",
      telefone: oficina.telefone ?? "",
      whatsapp: oficina.whatsapp ?? "",
      endereco: oficina.endereco ?? "",
      cidade:   oficina.cidade ?? "",
      estado:   oficina.estado ?? "",
    });
  }, [oficina]);

  async function salvar() {
    if (!oficinaId || !form.nome) return;
    setSalvando(true);
    try {
      const { error } = await supabase.from("oficinas").update(form).eq("id", oficinaId);
      if (error) throw error;
      qc.invalidateQueries({ queryKey: ["oficina"] });
      setSucesso(true);
      setTimeout(() => setSucesso(false), 3000);
    } catch (e) { console.error(e); }
    finally { setSalvando(false); }
  }

  const campos = [
    { key: "nome",     label: "Nome da oficina *", placeholder: "Ex: Oficina do João",      col: 2 },
    { key: "cnpj",     label: "CNPJ",              placeholder: "00.000.000/0001-00",        col: 1 },
    { key: "telefone", label: "Telefone",           placeholder: "(51) 99999-0000",           col: 1 },
    { key: "whatsapp", label: "WhatsApp (Evolution API)", placeholder: "5551999990000",      col: 1 },
    { key: "endereco", label: "Endereço",           placeholder: "Rua das Flores, 100",       col: 1 },
    { key: "cidade",   label: "Cidade",             placeholder: "Porto Alegre",              col: 1 },
    { key: "estado",   label: "Estado",             placeholder: "RS",                        col: 1 },
  ] as const;

  return (
    <div className="flex min-h-screen">
      <Sidebar />
      <main className="flex-1 ml-56 p-6 max-w-3xl">
        <div className="mb-6">
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <Settings size={20} className="text-brand" /> Configurações
          </h1>
          <p className="text-sm text-slate-500">Dados da sua oficina</p>
        </div>

        {/* Dados da oficina */}
        <div className="card mb-4">
          <div className="flex items-center gap-2 mb-5">
            <Wrench size={15} className="text-brand" />
            <h2 className="text-sm font-semibold text-slate-200">Informações da Oficina</h2>
          </div>

          {isLoading ? (
            <div className="grid grid-cols-2 gap-3">
              {Array.from({ length: 7 }).map((_, i) => (
                <div key={i} className="space-y-1">
                  <div className="h-3 w-24 bg-surface-border rounded animate-pulse" />
                  <div className="h-10 w-full bg-surface-border rounded animate-pulse" />
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              {campos.map(({ key, label, placeholder, col }) => (
                <div key={key} className={col === 2 ? "col-span-2" : ""}>
                  <label className="text-xs text-slate-500 mb-1 block">{label}</label>
                  <input
                    className="input-dark w-full"
                    placeholder={placeholder}
                    value={form[key]}
                    onChange={e => setForm(p => ({ ...p, [key]: e.target.value }))}
                  />
                </div>
              ))}
            </div>
          )}

          <div className="flex items-center gap-3 mt-5">
            <button
              onClick={salvar}
              disabled={salvando || isLoading}
              className="btn-primary flex items-center gap-2"
            >
              {salvando ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
              {salvando ? "Salvando..." : "Salvar alterações"}
            </button>
            {sucesso && (
              <span className="flex items-center gap-1.5 text-sm text-green-400">
                <CheckCircle size={14} /> Salvo com sucesso!
              </span>
            )}
          </div>
        </div>

        {/* Integrações */}
        <div className="card">
          <div className="flex items-center gap-2 mb-5">
            <Wifi size={15} className="text-brand" />
            <h2 className="text-sm font-semibold text-slate-200">Integrações</h2>
          </div>
          <div className="space-y-4">
            {[
              { nome: "Supabase", desc: "Banco de dados e autenticação", env: "NEXT_PUBLIC_SUPABASE_URL", cor: "green" },
              { nome: "Anthropic (Claude)", desc: "IA para diagnóstico, boletos e NF-e", env: "ANTHROPIC_API_KEY", cor: "amber" },
              { nome: "Evolution API (WhatsApp)", desc: "Atendimento e notificações automáticas", env: "EVOLUTION_API_URL", cor: "blue" },
            ].map(({ nome, desc, cor }) => (
              <div key={nome} className="flex items-center justify-between px-4 py-3 bg-surface-hover rounded-lg border border-surface-border">
                <div>
                  <p className="text-sm font-medium text-white">{nome}</p>
                  <p className="text-xs text-slate-500">{desc}</p>
                </div>
                <span className={clsx("px-2 py-0.5 rounded text-xs font-medium",
                  cor === "green" ? "bg-green-900 text-green-300" :
                  cor === "amber" ? "bg-amber-900 text-amber-300" :
                  "bg-blue-900 text-blue-300"
                )}>
                  Configurado via .env.local
                </span>
              </div>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}
