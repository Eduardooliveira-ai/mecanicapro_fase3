import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

function makeSupabase() {
  const c = cookies();
  return createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { cookies: { get: (n) => c.get(n)?.value, set: () => {}, remove: () => {} } });
}
async function getOficinaId(s: ReturnType<typeof makeSupabase>, uid: string) {
  const { data } = await s.from("mecanicos").select("oficina_id").eq("auth_user_id", uid).single();
  return data?.oficina_id ?? null;
}

// GET — agendamentos do período
export async function GET(req: NextRequest) {
  const supabase = makeSupabase();
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  const oid = await getOficinaId(supabase, session.user.id);
  if (!oid) return NextResponse.json({ error: "Oficina não encontrada" }, { status: 404 });

  const { searchParams } = new URL(req.url);
  const inicio = searchParams.get("inicio");
  const fim    = searchParams.get("fim");

  let q = supabase.from("agendamentos")
    .select(`*, clientes(nome, telefone), veiculos(marca, modelo, placa), mecanicos(nome)`)
    .eq("oficina_id", oid).order("data_hora");
  if (inicio) q = q.gte("data_hora", inicio);
  if (fim)    q = q.lte("data_hora", fim);

  const { data, error } = await q;
  if (error) throw error;
  return NextResponse.json({ agendamentos: data ?? [] });
}

// POST — criar agendamento
export async function POST(req: NextRequest) {
  const supabase = makeSupabase();
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  const oid = await getOficinaId(supabase, session.user.id);
  if (!oid) return NextResponse.json({ error: "Oficina não encontrada" }, { status: 404 });

  const body = await req.json();
  const { cliente_id, veiculo_id, data_hora, duracao_minutos, servico_descricao, mecanico_id } = body;
  if (!cliente_id || !veiculo_id || !data_hora)
    return NextResponse.json({ error: "cliente_id, veiculo_id e data_hora são obrigatórios" }, { status: 400 });

  const { data, error } = await supabase.from("agendamentos")
    .insert({ oficina_id: oid, cliente_id, veiculo_id, data_hora, mecanico_id,
      duracao_minutos: duracao_minutos ?? 60, servico_descricao, status: "confirmado" })
    .select().single();
  if (error) throw error;
  return NextResponse.json({ ok: true, agendamento: data });
}

// PUT — atualizar status
export async function PUT(req: NextRequest) {
  const supabase = makeSupabase();
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  const oid = await getOficinaId(supabase, session.user.id);
  if (!oid) return NextResponse.json({ error: "Oficina não encontrada" }, { status: 404 });

  const { id, ...fields } = await req.json();
  const { data, error } = await supabase.from("agendamentos").update(fields).eq("id", id).eq("oficina_id", oid).select().single();
  if (error) throw error;
  return NextResponse.json({ ok: true, agendamento: data });
}
