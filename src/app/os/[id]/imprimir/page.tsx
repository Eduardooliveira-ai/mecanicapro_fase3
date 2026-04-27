"use client";

import { useQuery } from "@tanstack/react-query";
import { queries } from "@/lib/queries";
import { useOficinaId } from "@/hooks/useOficinaId";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Printer, ArrowLeft, Loader2 } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { clsx } from "clsx";

const STATUS_LABELS: Record<string, string> = {
  orcamento: "Orçamento", aprovada: "Aprovada", em_andamento: "Em Andamento",
  concluida: "Concluída", faturada: "Faturada", cancelada: "Cancelada",
};

interface Oficina {
  nome: string; cnpj?: string; telefone?: string;
  whatsapp?: string; endereco?: string; cidade?: string; estado?: string;
}

export default function ImprimirOSPage() {
  const { id: osId } = useParams() as { id: string };
  const { oficinaId, loading: loadingOficina } = useOficinaId();
  const router = useRouter();
  const [oficina, setOficina] = useState<Oficina | null>(null);

  const { data: os, isLoading } = useQuery({
    queryKey: ["os", osId],
    queryFn: () => queries.getOSById(oficinaId as string, osId),
    enabled: Boolean(oficinaId) && Boolean(osId),
  });

  // Buscar dados da oficina
  useEffect(() => {
    if (!oficinaId) return;
    supabase.from("oficinas").select("nome, cnpj, telefone, whatsapp, endereco, cidade, estado")
      .eq("id", oficinaId).single()
      .then(({ data }) => { if (data) setOficina(data as Oficina); });
  }, [oficinaId]);

  const loading = isLoading || loadingOficina;

  function imprimir() { window.print(); }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <Loader2 size={32} className="animate-spin text-gray-400" />
      </div>
    );
  }

  if (!os) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <p className="text-gray-500">OS não encontrada.</p>
      </div>
    );
  }

  const itens = (os.os_itens ?? []) as {
    id: string; tipo: string; descricao: string;
    quantidade: number; preco_unitario: number; total: number;
  }[];

  const totalServicos = itens.filter(i => i.tipo === "servico").reduce((a, i) => a + Number(i.total), 0);
  const totalPecas    = itens.filter(i => i.tipo === "peca").reduce((a, i) => a + Number(i.total), 0);

  return (
    <div className="bg-gray-100 min-h-screen">
      {/* Barra de ações — some na impressão */}
      <div className="no-print bg-white border-b border-gray-200 px-6 py-3 flex items-center gap-4 sticky top-0 z-10 shadow-sm">
        <button
          onClick={() => router.back()}
          className="flex items-center gap-2 text-sm text-gray-600 hover:text-gray-900 transition-colors"
        >
          <ArrowLeft size={16} /> Voltar
        </button>
        <div className="flex-1" />
        <button
          onClick={imprimir}
          className="flex items-center gap-2 px-5 py-2 bg-black text-white text-sm font-semibold rounded-lg hover:bg-gray-800 transition-colors"
        >
          <Printer size={16} /> Imprimir / Salvar PDF
        </button>
      </div>

      {/* Documento — aparece na impressão */}
      <div className="print-page bg-white shadow-lg mx-auto my-6 max-w-4xl p-10 rounded-lg">

        {/* Cabeçalho */}
        <div className="flex items-start justify-between mb-8 pb-6 border-b-2 border-black">
          <div>
            <h1 className="text-2xl font-bold text-black tracking-tight">
              {oficina?.nome ?? "Oficina Mecânica"}
            </h1>
            {oficina?.cnpj && <p className="text-sm text-gray-600 mt-0.5">CNPJ: {oficina.cnpj}</p>}
            {(oficina?.endereco || oficina?.cidade) && (
              <p className="text-sm text-gray-600">
                {[oficina.endereco, oficina.cidade, oficina.estado].filter(Boolean).join(", ")}
              </p>
            )}
            {(oficina?.telefone || oficina?.whatsapp) && (
              <p className="text-sm text-gray-600">
                Tel: {oficina.telefone ?? oficina.whatsapp}
              </p>
            )}
          </div>
          <div className="text-right">
            <div className="inline-block bg-black text-white px-4 py-2 rounded">
              <p className="text-xs uppercase tracking-widest font-medium">Ordem de Serviço</p>
              <p className="text-3xl font-bold">#{os.numero}</p>
            </div>
            <p className="text-sm text-gray-600 mt-2">
              Emitida em: {new Date(os.data_entrada ?? os.created_at).toLocaleDateString("pt-BR")}
            </p>
            <p className="text-sm font-semibold mt-1">
              Status:{" "}
              <span className={clsx(
                "px-2 py-0.5 rounded text-xs",
                os.status === "concluida" ? "bg-green-100 text-green-800" :
                os.status === "em_andamento" ? "bg-amber-100 text-amber-800" :
                os.status === "cancelada" ? "bg-red-100 text-red-800" :
                "bg-gray-100 text-gray-800"
              )}>
                {STATUS_LABELS[os.status] ?? os.status}
              </span>
            </p>
          </div>
        </div>

        {/* Cliente e veículo */}
        <div className="grid grid-cols-2 gap-6 mb-8">
          <div className="border border-gray-200 rounded-lg p-4">
            <h2 className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-3">Cliente</h2>
            <p className="font-semibold text-black">
              {(os.clientes as { nome?: string } | null)?.nome ?? "—"}
            </p>
            {(os.clientes as { telefone?: string } | null)?.telefone && (
              <p className="text-sm text-gray-600 mt-1">
                Tel: {(os.clientes as { telefone?: string }).telefone}
              </p>
            )}
            {(os.clientes as { whatsapp?: string } | null)?.whatsapp && (
              <p className="text-sm text-gray-600">
                WhatsApp: {(os.clientes as { whatsapp?: string }).whatsapp}
              </p>
            )}
          </div>
          <div className="border border-gray-200 rounded-lg p-4">
            <h2 className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-3">Veículo</h2>
            <p className="font-semibold text-black">
              {[
                (os.veiculos as { marca?: string } | null)?.marca,
                (os.veiculos as { modelo?: string } | null)?.modelo,
                (os.veiculos as { ano?: number } | null)?.ano,
              ].filter(Boolean).join(" ") || "—"}
            </p>
            <p className="text-sm text-gray-600 mt-1">
              Placa: <strong>{(os.veiculos as { placa?: string } | null)?.placa ?? "—"}</strong>
            </p>
            {os.km_entrada && (
              <p className="text-sm text-gray-600">
                KM entrada: {Number(os.km_entrada).toLocaleString("pt-BR")} km
              </p>
            )}
            {os.data_previsao && (
              <p className="text-sm text-gray-600">
                Previsão: {new Date(os.data_previsao).toLocaleDateString("pt-BR")}
              </p>
            )}
          </div>
        </div>

        {/* Problema relatado */}
        <div className="mb-6">
          <h2 className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2">Problema Relatado</h2>
          <div className="border border-gray-200 rounded-lg p-3 bg-gray-50">
            <p className="text-sm text-gray-800">{os.descricao_problema ?? "—"}</p>
          </div>
        </div>

        {/* Diagnóstico */}
        {os.diagnostico && (
          <div className="mb-6">
            <h2 className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2">Diagnóstico Técnico</h2>
            <div className="border border-gray-200 rounded-lg p-3 bg-gray-50">
              <p className="text-sm text-gray-800">{os.diagnostico}</p>
            </div>
          </div>
        )}

        {/* Itens */}
        {itens.length > 0 && (
          <div className="mb-8">
            <h2 className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-3">Serviços e Peças</h2>
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="bg-gray-100">
                  <th className="text-left py-2 px-3 border border-gray-200 font-semibold text-gray-700">Tipo</th>
                  <th className="text-left py-2 px-3 border border-gray-200 font-semibold text-gray-700">Descrição</th>
                  <th className="text-right py-2 px-3 border border-gray-200 font-semibold text-gray-700">Qtd</th>
                  <th className="text-right py-2 px-3 border border-gray-200 font-semibold text-gray-700">Unit.</th>
                  <th className="text-right py-2 px-3 border border-gray-200 font-semibold text-gray-700">Total</th>
                </tr>
              </thead>
              <tbody>
                {itens.map((item) => (
                  <tr key={item.id} className="hover:bg-gray-50">
                    <td className="py-2 px-3 border border-gray-200">
                      <span className={clsx(
                        "px-1.5 py-0.5 rounded text-xs font-medium",
                        item.tipo === "servico" ? "bg-blue-100 text-blue-700" : "bg-amber-100 text-amber-700"
                      )}>
                        {item.tipo === "servico" ? "Serviço" : "Peça"}
                      </span>
                    </td>
                    <td className="py-2 px-3 border border-gray-200 text-gray-800">{item.descricao}</td>
                    <td className="py-2 px-3 border border-gray-200 text-right text-gray-700">{item.quantidade}</td>
                    <td className="py-2 px-3 border border-gray-200 text-right text-gray-700">
                      R$ {Number(item.preco_unitario).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                    </td>
                    <td className="py-2 px-3 border border-gray-200 text-right font-semibold text-gray-900">
                      R$ {Number(item.total).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Totais */}
        <div className="flex justify-end mb-8">
          <div className="w-72 space-y-1">
            {totalServicos > 0 && (
              <div className="flex justify-between text-sm">
                <span className="text-gray-600">Subtotal serviços</span>
                <span>R$ {totalServicos.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}</span>
              </div>
            )}
            {totalPecas > 0 && (
              <div className="flex justify-between text-sm">
                <span className="text-gray-600">Subtotal peças</span>
                <span>R$ {totalPecas.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}</span>
              </div>
            )}
            {Number(os.desconto ?? 0) > 0 && (
              <div className="flex justify-between text-sm text-red-600">
                <span>Desconto</span>
                <span>- R$ {Number(os.desconto).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}</span>
              </div>
            )}
            <div className="flex justify-between text-base font-bold pt-2 border-t-2 border-black">
              <span>TOTAL</span>
              <span>R$ {Number(os.total ?? 0).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}</span>
            </div>
            {os.forma_pagamento && (
              <div className="flex justify-between text-sm text-gray-600 pt-1">
                <span>Forma de pagamento</span>
                <span>{os.forma_pagamento}</span>
              </div>
            )}
          </div>
        </div>

        {/* Observações */}
        {os.observacoes && (
          <div className="mb-8">
            <h2 className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2">Observações</h2>
            <div className="border border-gray-200 rounded-lg p-3 bg-gray-50">
              <p className="text-sm text-gray-700">{os.observacoes}</p>
            </div>
          </div>
        )}

        {/* Assinatura */}
        <div className="mt-12 pt-6 border-t border-gray-300">
          <div className="grid grid-cols-2 gap-16">
            <div className="text-center">
              <div className="border-t border-gray-400 pt-2 mt-10">
                <p className="text-sm text-gray-600">Assinatura do cliente</p>
                <p className="text-sm font-medium">
                  {(os.clientes as { nome?: string } | null)?.nome ?? "—"}
                </p>
              </div>
            </div>
            <div className="text-center">
              <div className="border-t border-gray-400 pt-2 mt-10">
                <p className="text-sm text-gray-600">Responsável técnico</p>
                <p className="text-sm font-medium">
                  {(os.mecanicos as { nome?: string } | null)?.nome ?? "—"}
                </p>
              </div>
            </div>
          </div>
          <p className="text-center text-xs text-gray-400 mt-8">
            Documento gerado em {new Date().toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" })}
            {os.nf_numero && ` · NF-e nº ${os.nf_numero}`}
          </p>
        </div>
      </div>
    </div>
  );
}
