"use client";

import { useCallback, useEffect, useState } from "react";
import { useSupabase } from "@/providers/SupabaseProviders";
import toast from "react-hot-toast";
import type { OSStatus } from "@/types/supabase";

type OsAtiva = {
  id: string;
  numero: number;
  status: OSStatus;
  clientes?: { nome?: string | null } | null;
  veiculos?: { placa?: string | null; modelo?: string | null } | null;
};

export function useDashboard() {
  const supabase = useSupabase();
  const [loading, setLoading] = useState(true);
  const [osAtivas, setOsAtivas] = useState<OsAtiva[]>([]);
  const [metrics, setMetrics] = useState({
    faturamentoHoje: 0,
    faturamentoMes: 0,
    osAndamento: 0,
    totalClientes: 0,
    ticketMedio: 0,
  });

  const fetchDashboard = useCallback(async () => {
    try {
      setLoading(true);

      // OS ativas (para monitor de baias)
      const { data: osData } = await supabase
        .from("ordens_servico")
        .select("id, numero, status, clientes(nome), veiculos(placa, modelo)")
        .in("status", ["orcamento", "aprovada", "em_andamento"])
        .order("created_at", { ascending: false })
        .limit(8);

      setOsAtivas((osData ?? []) as unknown as OsAtiva[]);

      // Total de clientes
      const { count: clientesCount } = await supabase
        .from("clientes")
        .select("*", { count: "exact", head: true });

      // OS em andamento
      const { count: osCount } = await supabase
        .from("ordens_servico")
        .select("*", { count: "exact", head: true })
        .in("status", ["em_andamento", "aprovada"]);

      // Faturamento de hoje (OS concluídas/faturadas hoje)
      const hoje = new Date().toISOString().split("T")[0];
      const { data: osHoje } = await supabase
        .from("ordens_servico")
        .select("total")
        .in("status", ["concluida", "faturada"])
        .gte("updated_at", `${hoje}T00:00:00`)
        .lte("updated_at", `${hoje}T23:59:59`);

      const faturamentoHoje = (osHoje ?? []).reduce(
        (a, o) => a + Number(o.total ?? 0), 0
      );

      // Faturamento do mês
      const primeiroDiaMes = `${new Date().toISOString().slice(0, 7)}-01`;
      const { data: osMes } = await supabase
        .from("ordens_servico")
        .select("total")
        .in("status", ["concluida", "faturada"])
        .gte("updated_at", `${primeiroDiaMes}T00:00:00`);

      const faturamentoMes = (osMes ?? []).reduce(
        (a, o) => a + Number(o.total ?? 0), 0
      );

      // Ticket médio (todas OS concluídas)
      const { data: osTicket } = await supabase
        .from("ordens_servico")
        .select("total")
        .in("status", ["concluida", "faturada"])
        .limit(100);

      const ticketMedio =
        osTicket && osTicket.length > 0
          ? osTicket.reduce((a, o) => a + Number(o.total ?? 0), 0) / osTicket.length
          : 0;

      setMetrics({
        faturamentoHoje,
        faturamentoMes,
        osAndamento: osCount ?? 0,
        totalClientes: clientesCount ?? 0,
        ticketMedio,
      });
    } catch (error) {
      toast.error("Erro no dashboard. Verifique conexão com Supabase.");
      console.error(error);
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => {
    fetchDashboard();

    const channel = supabase
      .channel("dashboard-realtime")
      .on("postgres_changes", { event: "*", schema: "public", table: "ordens_servico" },
        () => fetchDashboard()
      )
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [supabase, fetchDashboard]);

  return { osAtivas, metrics, loading, refetch: fetchDashboard };
}
