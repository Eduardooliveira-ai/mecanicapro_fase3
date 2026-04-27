"use client";

import Sidebar from "@/components/layout/Sidebar";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { Skeleton } from "@/components/ui/Skeleton";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { queries } from "@/lib/queries";
import { useOficinaId } from "@/hooks/useOficinaId";
import { useParams, useRouter } from "next/navigation";
import { useRef, useState } from "react";
import {
  ArrowLeft, Camera, Upload, Trash2, Loader2,
  CheckCircle, ImageIcon, AlertCircle,
} from "lucide-react";
import { clsx } from "clsx";

type TipoFoto = "recepcao" | "servico" | "conclusao";

const TIPO_CONFIG: Record<TipoFoto, { label: string; cor: string; descricao: string }> = {
  recepcao:  { label: "Recepção",   cor: "blue",   descricao: "Estado do veículo na entrada" },
  servico:   { label: "Serviço",    cor: "amber",  descricao: "Progresso durante o serviço" },
  conclusao: { label: "Conclusão",  cor: "green",  descricao: "Resultado final antes da entrega" },
};

interface Foto {
  id: string;
  os_id: string;
  url: string;
  tipo: TipoFoto;
  descricao?: string | null;
  criado_em: string;
}

// ── Hook de fotos ─────────────────────────────────────────────────────────────
function useFotos(osId: string) {
  return useQuery<{ fotos: Foto[] }>({
    queryKey: ["fotos", osId],
    queryFn: async () => {
      const res = await fetch(`/api/os/fotos?os_id=${osId}`);
      if (!res.ok) throw new Error("Erro ao buscar fotos");
      return res.json();
    },
    enabled: Boolean(osId),
    staleTime: 0,
  });
}

// ── Componente de upload por tipo ────────────────────────────────────────────
function SecaoFotos({
  tipo, osId, fotos, onUploaded, onDelete,
}: {
  tipo: TipoFoto;
  osId: string;
  fotos: Foto[];
  onUploaded: () => void;
  onDelete: (id: string) => void;
}) {
  const cfg = TIPO_CONFIG[tipo];
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [erro, setErro] = useState("");
  const [descricao, setDescricao] = useState("");
  const [preview, setPreview] = useState<string | null>(null);
  const [fileData, setFileData] = useState<{ base64: string; mediaType: string } | null>(null);

  const corMap: Record<string, string> = {
    blue:  "border-blue-700 bg-blue-950/20",
    amber: "border-amber-700 bg-amber-950/20",
    green: "border-green-700 bg-green-950/20",
  };

  function handleFile(file: File) {
    setErro("");
    if (file.size > 8 * 1024 * 1024) { setErro("Imagem muito grande. Máximo 8 MB."); return; }
    const reader = new FileReader();
    reader.onload = (e) => {
      const dataUrl = e.target?.result as string;
      setPreview(dataUrl);
      setFileData({ base64: dataUrl.split(",")[1], mediaType: file.type });
    };
    reader.readAsDataURL(file);
  }

  async function enviar() {
    if (!fileData) return;
    setUploading(true);
    setErro("");
    try {
      const res = await fetch("/api/os/fotos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          os_id: osId,
          imagem_base64: fileData.base64,
          media_type: fileData.mediaType,
          tipo,
          descricao: descricao || null,
        }),
      });
      if (!res.ok) throw new Error((await res.json()).error);
      setPreview(null);
      setFileData(null);
      setDescricao("");
      onUploaded();
    } catch (e: unknown) {
      setErro(e instanceof Error ? e.message : "Erro ao enviar");
    } finally {
      setUploading(false);
    }
  }

  function cancelar() { setPreview(null); setFileData(null); setDescricao(""); setErro(""); }

  const fotsDoTipo = fotos.filter((f) => f.tipo === tipo);

  return (
    <div className={clsx("card border", corMap[cfg.cor])}>
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="font-semibold text-white">{cfg.label}</h3>
          <p className="text-xs text-slate-500">{cfg.descricao}</p>
        </div>
        <span className="text-xs text-slate-500">{fotsDoTipo.length} foto(s)</span>
      </div>

      {/* Grid de fotos salvas */}
      {fotsDoTipo.length > 0 && (
        <div className="grid grid-cols-3 gap-2 mb-4">
          {fotsDoTipo.map((foto) => (
            <div key={foto.id} className="relative group rounded-lg overflow-hidden aspect-square bg-surface-border">
              {foto.url.startsWith("data:") ? (
                <div className="w-full h-full flex items-center justify-center">
                  <ImageIcon size={24} className="text-slate-500" />
                  <span className="text-xs text-slate-500 ml-1">Preview</span>
                </div>
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={foto.url}
                  alt={foto.descricao ?? tipo}
                  className="w-full h-full object-cover"
                />
              )}
              {foto.descricao && (
                <div className="absolute bottom-0 left-0 right-0 bg-black/70 px-2 py-1">
                  <p className="text-xs text-white truncate">{foto.descricao}</p>
                </div>
              )}
              <button
                onClick={() => onDelete(foto.id)}
                className="absolute top-1 right-1 p-1 bg-red-900/80 text-red-300 rounded opacity-0 group-hover:opacity-100 transition-opacity"
              >
                <Trash2 size={12} />
              </button>
              <p className="absolute top-1 left-1 text-xs text-white/70 bg-black/50 px-1 rounded">
                {new Date(foto.criado_em).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* Preview da nova foto */}
      {preview ? (
        <div className="space-y-3">
          <div className="relative rounded-lg overflow-hidden aspect-video bg-surface-border">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={preview} alt="preview" className="w-full h-full object-contain" />
          </div>
          <input
            className="input-dark w-full text-sm"
            placeholder="Descrição (opcional) — ex: 'Motor dianteiro com vazamento'"
            value={descricao}
            onChange={(e) => setDescricao(e.target.value)}
          />
          {erro && (
            <div className="flex items-center gap-2 text-red-400 text-xs">
              <AlertCircle size={13} /> {erro}
            </div>
          )}
          <div className="flex gap-2">
            <button onClick={cancelar} className="btn-secondary flex-1 text-xs">Cancelar</button>
            <button
              onClick={enviar}
              disabled={uploading}
              className="btn-primary flex-1 text-xs flex items-center justify-center gap-1.5"
            >
              {uploading ? <Loader2 size={13} className="animate-spin" /> : <CheckCircle size={13} />}
              {uploading ? "Salvando..." : "Salvar foto"}
            </button>
          </div>
        </div>
      ) : (
        <div>
          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFile(f); e.target.value = ""; }}
          />
          {erro && (
            <div className="flex items-center gap-2 text-red-400 text-xs mb-2">
              <AlertCircle size={13} /> {erro}
            </div>
          )}
          <div className="flex gap-2">
            <button
              onClick={() => { if (inputRef.current) { inputRef.current.removeAttribute("capture"); inputRef.current.click(); } }}
              className="flex-1 flex items-center justify-center gap-2 py-2.5 border border-dashed border-surface-border hover:border-slate-500 text-slate-400 hover:text-slate-200 rounded-lg text-xs transition-colors"
            >
              <Upload size={14} /> Galeria
            </button>
            <button
              onClick={() => { if (inputRef.current) { inputRef.current.setAttribute("capture", "environment"); inputRef.current.click(); } }}
              className="flex-1 flex items-center justify-center gap-2 py-2.5 border border-dashed border-surface-border hover:border-slate-500 text-slate-400 hover:text-slate-200 rounded-lg text-xs transition-colors"
            >
              <Camera size={14} /> Câmera
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Checklist de itens de inspeção ────────────────────────────────────────────
const CHECKLIST_ITENS = [
  { id: "lataria",    label: "Lataria sem amassados novos" },
  { id: "vidros",     label: "Vidros sem trincas" },
  { id: "pneus",      label: "Pneus em bom estado" },
  { id: "rodas",      label: "Rodas e calotas presentes" },
  { id: "retrovisores", label: "Retrovisores intactos" },
  { id: "tapetes",    label: "Tapetes e acabamentos internos" },
  { id: "estepe",     label: "Estepe e macaco presentes" },
  { id: "documentos", label: "Documentos do veículo conferidos" },
];

// ── Página principal ──────────────────────────────────────────────────────────
export default function ChecklistPage() {
  const { id: osId } = useParams() as { id: string };
  const { oficinaId, loading: loadingOficina } = useOficinaId();
  const queryClient = useQueryClient();
  const router = useRouter();

  const { data: osData, isLoading: loadingOS } = useQuery({
    queryKey: ["os", osId],
    queryFn: () => queries.getOSById(oficinaId as string, osId),
    enabled: Boolean(oficinaId) && Boolean(osId),
  });

  const { data: fotosData, isLoading: loadingFotos } = useFotos(osId);
  const fotos: Foto[] = (fotosData?.fotos ?? []) as Foto[];

  const [checklist, setChecklist] = useState<Record<string, boolean>>({});
  const [deletando, setDeletando] = useState<string | null>(null);

  function toggleItem(id: string) {
    setChecklist((p) => ({ ...p, [id]: !p[id] }));
  }

  async function deletarFoto(id: string) {
    setDeletando(id);
    try {
      await fetch("/api/os/fotos", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ foto_id: id }),
      });
      queryClient.invalidateQueries({ queryKey: ["fotos", osId] });
    } finally {
      setDeletando(null);
    }
  }

  const loading = loadingOS || loadingOficina;
  const os = osData;
  const totalFotos = fotos.length;
  const checklistOk = Object.values(checklist).filter(Boolean).length;

  return (
    <div className="flex min-h-screen">
      <Sidebar />
      <main className="flex-1 ml-56 p-6 max-w-4xl">
        {/* Header */}
        <div className="flex items-center gap-4 mb-6">
          <button
            onClick={() => router.push(`/os/${osId}`)}
            className="p-2 text-slate-400 hover:text-white hover:bg-surface-hover rounded-lg transition-colors"
          >
            <ArrowLeft size={16} />
          </button>
          <div className="flex-1">
            {loading ? (
              <Skeleton className="h-6 w-48" />
            ) : (
              <>
                <h1 className="text-xl font-bold text-white">
                  Checklist — OS #{os?.numero}
                </h1>
                <p className="text-sm text-slate-500">
                  {(os?.clientes as { nome?: string } | null)?.nome ?? "—"} ·{" "}
                  {(os?.veiculos as { modelo?: string; placa?: string } | null)?.modelo ?? "—"} ·{" "}
                  {(os?.veiculos as { placa?: string } | null)?.placa ?? "—"}
                </p>
              </>
            )}
          </div>
          <div className="flex items-center gap-3 text-xs text-slate-500">
            <span className="flex items-center gap-1">
              <ImageIcon size={13} /> {totalFotos} foto(s)
            </span>
            <span className="flex items-center gap-1">
              <CheckCircle size={13} /> {checklistOk}/{CHECKLIST_ITENS.length} itens
            </span>
          </div>
        </div>

        <ErrorBoundary>
          <div className="space-y-6">
            {/* ── Checklist de inspeção ── */}
            <div className="card">
              <h2 className="text-sm font-semibold text-slate-200 mb-4">
                Inspeção de recepção
                <span className="ml-2 text-xs font-normal text-slate-500">
                  ({checklistOk}/{CHECKLIST_ITENS.length} OK)
                </span>
              </h2>
              <div className="grid grid-cols-2 gap-2">
                {CHECKLIST_ITENS.map((item) => (
                  <label
                    key={item.id}
                    className={clsx(
                      "flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-colors",
                      checklist[item.id]
                        ? "bg-green-950/40 border-green-800 text-green-300"
                        : "bg-surface-hover border-surface-border text-slate-400 hover:border-slate-500"
                    )}
                  >
                    <input
                      type="checkbox"
                      className="hidden"
                      checked={!!checklist[item.id]}
                      onChange={() => toggleItem(item.id)}
                    />
                    <div className={clsx(
                      "w-5 h-5 rounded border-2 flex items-center justify-center shrink-0 transition-colors",
                      checklist[item.id] ? "bg-green-600 border-green-600" : "border-slate-600"
                    )}>
                      {checklist[item.id] && <CheckCircle size={12} className="text-white" />}
                    </div>
                    <span className="text-sm">{item.label}</span>
                  </label>
                ))}
              </div>
              {checklistOk === CHECKLIST_ITENS.length && (
                <div className="mt-4 flex items-center gap-2 text-green-400 text-sm">
                  <CheckCircle size={16} />
                  <span className="font-medium">Todos os itens conferidos! ✅</span>
                </div>
              )}
            </div>

            {/* ── Upload de fotos por etapa ── */}
            <div>
              <h2 className="text-sm font-semibold text-slate-200 mb-3">
                Registro fotográfico
              </h2>
              {loadingFotos ? (
                <div className="grid grid-cols-3 gap-4">
                  {Array.from({ length: 3 }).map((_, i) => (
                    <div key={i} className="card space-y-3">
                      <Skeleton className="h-5 w-24" />
                      <Skeleton className="h-32 w-full rounded-lg" />
                    </div>
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-4">
                  {(Object.keys(TIPO_CONFIG) as TipoFoto[]).map((tipo) => (
                    <SecaoFotos
                      key={tipo}
                      tipo={tipo}
                      osId={osId}
                      fotos={fotos}
                      onUploaded={() => queryClient.invalidateQueries({ queryKey: ["fotos", osId] })}
                      onDelete={deletarFoto}
                    />
                  ))}
                </div>
              )}
            </div>

            {/* Rodapé informativo */}
            {totalFotos > 0 && (
              <div className="card bg-surface-hover/50">
                <div className="flex items-center justify-between">
                  <p className="text-sm text-slate-400">
                    <strong className="text-white">{totalFotos}</strong> foto(s) registrada(s) nesta OS
                    {" — "}
                    <span className="text-xs">
                      {fotos.filter(f => f.tipo === "recepcao").length} recepção ·{" "}
                      {fotos.filter(f => f.tipo === "servico").length} serviço ·{" "}
                      {fotos.filter(f => f.tipo === "conclusao").length} conclusão
                    </span>
                  </p>
                  <button
                    onClick={() => router.push(`/os/${osId}`)}
                    className="text-xs text-brand hover:underline"
                  >
                    ← Voltar para a OS
                  </button>
                </div>
              </div>
            )}
          </div>
        </ErrorBoundary>
      </main>
    </div>
  );
}
