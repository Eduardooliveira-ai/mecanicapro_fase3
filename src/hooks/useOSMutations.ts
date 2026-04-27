"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useOficinaId } from "./useOficinaId";
import type { OS } from "@/lib/queries";
import type { OSStatus } from "@/types/supabase";

type CreateOSBody = {
  cliente_id?: string;
  cliente_novo?: { nome: string; telefone: string };
  veiculo_id?: string;
  veiculo_novo?: { placa: string; marca: string; modelo: string; ano: number };
  km_entrada?: number;
  descricao_problema: string;
  mecanico_id?: string;
  data_previsao?: string;
  itens: Array<{
    tipo: "peca" | "servico";
    descricao: string;
    quantidade: number;
    preco_unitario: number;
    custo_unitario?: number;
  }>;
};

export function useOSMutations() {
  const queryClient = useQueryClient();
  const { oficinaId } = useOficinaId();

  const createOS = useMutation({
    mutationFn: async (body: CreateOSBody) => {
      const res = await fetch("/api/os", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Erro ao criar OS");
      }
      return res.json();
    },
    onSuccess: () => {
      // Invalidate/refetch OS list
      queryClient.invalidateQueries({ queryKey: ["os"] });
    },
  });

  const updateStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: OSStatus }) => {
      const res = await fetch("/api/os", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, status }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Erro ao atualizar status");
      }
      return res.json();
    },
    onMutate: async ({ id, status }: { id: string; status: OSStatus }) => {
      // Cancel outgoing refetches
      await queryClient.cancelQueries({ queryKey: ["os"] });

      // Snapshot previous value
      const previousOS = queryClient.getQueryData<OS[]>(["os"]);

      // Optimistically update
      queryClient.setQueryData<OS[]>(["os"], (old = []) =>
        old.map((os) => (os.id === id ? { ...os, status, updated_at: new Date().toISOString() } : os))
      );

      return { previousOS };
    },
    onError: (err, variables, context) => {
      // Rollback on error
      queryClient.setQueryData(["os"], context?.previousOS);
    },
    onSettled: () => {
      // Always refetch
      queryClient.invalidateQueries({ queryKey: ["os"] });
    },
  });

  return {
    createOS,
    updateStatus,
  };
}
