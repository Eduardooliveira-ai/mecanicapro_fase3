import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

function makeSupabase() {
  const c = cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { cookies: { get: (n) => c.get(n)?.value, set: () => {}, remove: () => {} } }
  );
}

export async function GET(req: NextRequest) {
  const supabase = makeSupabase();
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return NextResponse.json({ error: "Não autenticado" }, { status: 401 });

  const { data: mecanico } = await supabase
    .from("mecanicos").select("oficina_id").eq("auth_user_id", session.user.id).single();
  if (!mecanico) return NextResponse.json({ error: "Oficina não encontrada" }, { status: 404 });
  const oid = mecanico.oficina_id;

  const { searchParams } = new URL(req.url);
  const periodo = searchParams.get("periodo") ?? "90"; // dias
  const dataInicio = new Date();
  dataInicio.setDate(dataInicio.getDate() - Number(periodo));
  const inicioISO = dataInicio.toISOString();

  // 1. Faturamento por mês (últimos N dias)
  const { data: osFinalizadas } = await supabase
    .from("ordens_servico")
    .select("total, created_at, status, subtotal_pecas, subtotal_servicos")
    .eq("oficina_id", oid)
    .in("status", ["concluida", "faturada"])
    .gte("created_at", inicioISO)
    .order("created_at");

  // 2. Serviços mais realizados
  const { data: itensOS } = await supabase
    .from("os_itens")
    .select("descricao, tipo, total, quantidade")
    .eq("tipo", "servico")
    .in("os_id",
      (await supabase.from("ordens_servico").select("id").eq("oficina_id", oid).then(r => r.data?.map(o => o.id) ?? []))
    )
    .gte("id", "00000000-0000-0000-0000-000000000000");

  // 3. Top clientes
  const { data: topClientes } = await supabase
    .from("clientes")
    .select("nome, total_gasto, score_fidelidade")
    .eq("oficina_id", oid)
    .order("total_gasto", { ascending: false })
    .limit(10);

  // 4. OS por status
  const { data: osPorStatus } = await supabase
    .from("ordens_servico")
    .select("status")
    .eq("oficina_id", oid)
    .gte("created_at", inicioISO);

  // 5. Mecânicos mais produtivos
  const { data: osMecanicos } = await supabase
    .from("ordens_servico")
    .select("mecanico_id, total, mecanicos(nome)")
    .eq("oficina_id", oid)
    .in("status", ["concluida", "faturada"])
    .gte("created_at", inicioISO)
    .not("mecanico_id", "is", null);

  // Processar faturamento por mês
  const faturamentoPorMes: Record<string, { mes: string; receita: number; pecas: number; servicos: number }> = {};
  (osFinalizadas ?? []).forEach(os => {
    const mes = os.created_at.slice(0, 7); // "2026-04"
    const [ano, m] = mes.split("-");
    const label = `${["Jan","Fev","Mar","Abr","Mai","Jun","Jul","Ago","Set","Out","Nov","Dez"][Number(m)-1]}/${ano.slice(2)}`;
    if (!faturamentoPorMes[mes]) faturamentoPorMes[mes] = { mes: label, receita: 0, pecas: 0, servicos: 0 };
    faturamentoPorMes[mes].receita   += Number(os.total ?? 0);
    faturamentoPorMes[mes].pecas     += Number(os.subtotal_pecas ?? 0);
    faturamentoPorMes[mes].servicos  += Number(os.subtotal_servicos ?? 0);
  });

  // Processar serviços mais comuns
  const servicosMap: Record<string, { nome: string; qtd: number; receita: number }> = {};
  (itensOS ?? []).forEach(item => {
    const key = item.descricao.toLowerCase().slice(0, 40);
    if (!servicosMap[key]) servicosMap[key] = { nome: item.descricao, qtd: 0, receita: 0 };
    servicosMap[key].qtd     += Number(item.quantidade);
    servicosMap[key].receita += Number(item.total);
  });

  // Processar OS por status
  const statusMap: Record<string, number> = {};
  (osPorStatus ?? []).forEach(os => { statusMap[os.status] = (statusMap[os.status] ?? 0) + 1; });

  // Processar mecânicos
  const mecMap: Record<string, { nome: string; os: number; receita: number }> = {};
  (osMecanicos ?? []).forEach(os => {
    const id = os.mecanico_id as string;
    const nome = (os.mecanicos as { nome?: string } | null)?.nome ?? "—";
    if (!mecMap[id]) mecMap[id] = { nome, os: 0, receita: 0 };
    mecMap[id].os++;
    mecMap[id].receita += Number(os.total ?? 0);
  });

  const totalReceita = (osFinalizadas ?? []).reduce((a, o) => a + Number(o.total ?? 0), 0);
  const ticketMedio = osFinalizadas?.length ? totalReceita / osFinalizadas.length : 0;

  return NextResponse.json({
    resumo: {
      totalReceita,
      ticketMedio,
      totalOS: osFinalizadas?.length ?? 0,
      totalClientes: topClientes?.length ?? 0,
    },
    faturamentoPorMes: Object.values(faturamentoPorMes).sort((a, b) => a.mes.localeCompare(b.mes)),
    servicosMaisFeitos: Object.values(servicosMap).sort((a, b) => b.qtd - a.qtd).slice(0, 8),
    topClientes: topClientes ?? [],
    osPorStatus: Object.entries(statusMap).map(([status, count]) => ({ status, count })),
    mecanicosProdutivos: Object.values(mecMap).sort((a, b) => b.receita - a.receita).slice(0, 5),
  });
}
