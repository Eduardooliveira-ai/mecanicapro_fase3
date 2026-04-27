"use client";

import { useQuery } from "@tanstack/react-query";
import { queries } from "@/lib/queries";

type UseClientesParams = {
  oficinaId?: string | null;
  search?: string;
};

export function useClientes({ oficinaId, search }: UseClientesParams) {
  return useQuery({
    queryKey: ["clientes", oficinaId, search ?? ""],
    queryFn: () => queries.getClientes(oficinaId as string, search),
    enabled: Boolean(oficinaId),
    staleTime: 1000 * 60,
  });
}
