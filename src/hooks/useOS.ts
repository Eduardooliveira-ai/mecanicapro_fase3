"use client";

import { useQuery, useInfiniteQuery } from "@tanstack/react-query";
import { queries } from "@/lib/queries";
import type { OSStatus } from "@/types/supabase";

const PAGE_SIZE = 15;

type UseOSParams = {
  oficinaId?: string | null;
  status?: OSStatus;
  search?: string;
};

/** Hook simples — retorna todos de uma vez (contadores/dashboard) */
export function useOS({ oficinaId, status, search }: UseOSParams) {
  return useQuery({
    queryKey: ["os", oficinaId, status ?? "todos", search ?? ""],
    queryFn: () => queries.getOS(oficinaId as string, status, search),
    enabled: Boolean(oficinaId),
    staleTime: 1000 * 30,
  });
}

/** Hook com infinite scroll — carrega página a página */
export function useOSInfinite({ oficinaId, status, search }: UseOSParams) {
  return useInfiniteQuery({
    queryKey: ["os-infinite", oficinaId, status ?? "todos", search ?? ""],
    queryFn: ({ pageParam = 1 }) =>
      queries.getOSPaginated(
        oficinaId as string,
        pageParam as number,
        PAGE_SIZE,
        status,
        search
      ),
    getNextPageParam: (lastPage, allPages) => {
      const loaded = allPages.reduce((acc, p) => acc + p.data.length, 0);
      return loaded < lastPage.count ? allPages.length + 1 : undefined;
    },
    initialPageParam: 1,
    enabled: Boolean(oficinaId),
    staleTime: 1000 * 30,
  });
}
