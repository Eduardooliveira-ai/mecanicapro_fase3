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

async function getOficinaId(supabase: ReturnType<typeof makeSupabase>, userId: string) {
  const { data } = await supabase
    .from("mecanicos").select("oficina_id").eq("auth_user_id", userId).single();
  return data?.oficina_id ?? null;
}

// GET — lista contas do mês
export async function GET(req: NextRequest) {
  const supabase = makeSupabase();
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return NextResponse.json({ error: "Não autenticado" }, { status: 401 });

  const oficina_id = await getOficinaId(supabase, session.user.id);
  if (!oficina_id) return NextResponse.json({ error: "Oficina não encontrada" }, { status: 404 });

  const { searchParams } = new URL(req.url);
  const mes = searchParams.get("mes"); // formato: "2026-04"

  let query = supabase
    .from("financeiro")
    .select("*")
    .eq("oficina_id", oficina_id)
    .order("vencimento", { ascending: true });

  if (mes) {
    query = query
      .gte("vencimento", `${mes}-01`)
      .lte("vencimento", `${mes}-31`);
  }

  const { data, error } = await query;
  if (error) throw error;
  return NextResponse.json({ contas: data ?? [] });
}

// POST — criar nova conta
export async function POST(req: NextRequest) {
  const supabase = makeSupabase();
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return NextResponse.json({ error: "Não autenticado" }, { status: 401 });

  const oficina_id = await getOficinaId(supabase, session.user.id);
  if (!oficina_id) return NextResponse.json({ error: "Oficina não encontrada" }, { status: 404 });

  try {
    const body = await req.json();
    const { tipo, descricao, valor, vencimento, categoria, codigo_barras, os_id } = body;
    if (!tipo || !descricao || !valor || !vencimento)
      return NextResponse.json({ error: "Campos obrigatórios: tipo, descricao, valor, vencimento" }, { status: 400 });

    const { data, error } = await supabase
      .from("financeiro")
      .insert({ oficina_id, tipo, descricao, valor: Number(valor), vencimento, categoria, codigo_barras, os_id })
      .select().single();

    if (error) throw error;
    return NextResponse.json({ ok: true, conta: data });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Erro ao criar conta" }, { status: 500 });
  }
}

// PUT — marcar como pago ou atualizar
export async function PUT(req: NextRequest) {
  const supabase = makeSupabase();
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return NextResponse.json({ error: "Não autenticado" }, { status: 401 });

  const oficina_id = await getOficinaId(supabase, session.user.id);
  if (!oficina_id) return NextResponse.json({ error: "Oficina não encontrada" }, { status: 404 });

  try {
    const { id, pago, ...rest } = await req.json();
    if (!id) return NextResponse.json({ error: "ID obrigatório" }, { status: 400 });

    const update: Record<string, unknown> = { ...rest };
    if (pago !== undefined) {
      update.pago = pago;
      update.pago_em = pago ? new Date().toISOString().split("T")[0] : null;
    }

    const { data, error } = await supabase
      .from("financeiro")
      .update(update)
      .eq("id", id)
      .eq("oficina_id", oficina_id)
      .select().single();

    if (error) throw error;
    return NextResponse.json({ ok: true, conta: data });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Erro ao atualizar conta" }, { status: 500 });
  }
}
