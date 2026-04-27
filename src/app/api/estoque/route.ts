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
  const { data } = await supabase.from("mecanicos").select("oficina_id").eq("auth_user_id", userId).single();
  return data?.oficina_id ?? null;
}

export async function GET(req: NextRequest) {
  const supabase = makeSupabase();
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  const oid = await getOficinaId(supabase, session.user.id);
  if (!oid) return NextResponse.json({ error: "Oficina não encontrada" }, { status: 404 });

  const { searchParams } = new URL(req.url);
  const search = searchParams.get("search") ?? "";
  let q = supabase.from("pecas").select("*").eq("oficina_id", oid).order("nome");
  if (search) q = q.or(`nome.ilike.%${search}%,codigo.ilike.%${search}%,categoria.ilike.%${search}%`);
  const { data, error } = await q;
  if (error) throw error;
  return NextResponse.json({ pecas: data ?? [] });
}

export async function POST(req: NextRequest) {
  const supabase = makeSupabase();
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  const oid = await getOficinaId(supabase, session.user.id);
  if (!oid) return NextResponse.json({ error: "Oficina não encontrada" }, { status: 404 });

  const body = await req.json();
  const { nome, codigo, categoria, estoque_atual, estoque_minimo, custo_medio, preco_venda } = body;
  if (!nome) return NextResponse.json({ error: "Nome obrigatório" }, { status: 400 });

  const margem = custo_medio > 0 ? ((preco_venda - custo_medio) / custo_medio) * 100 : 0;
  const { data, error } = await supabase.from("pecas")
    .insert({ oficina_id: oid, nome, codigo, categoria, estoque_atual: Number(estoque_atual) || 0,
      estoque_minimo: Number(estoque_minimo) || 0, custo_medio: Number(custo_medio) || 0,
      preco_venda: Number(preco_venda) || 0, margem_padrao: margem })
    .select().single();
  if (error) throw error;
  return NextResponse.json({ ok: true, peca: data });
}

export async function PUT(req: NextRequest) {
  const supabase = makeSupabase();
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  const oid = await getOficinaId(supabase, session.user.id);
  if (!oid) return NextResponse.json({ error: "Oficina não encontrada" }, { status: 404 });

  const { id, ...fields } = await req.json();
  if (!id) return NextResponse.json({ error: "ID obrigatório" }, { status: 400 });
  if (fields.custo_medio && fields.preco_venda) {
    fields.margem_padrao = ((fields.preco_venda - fields.custo_medio) / fields.custo_medio) * 100;
  }
  const { data, error } = await supabase.from("pecas").update(fields).eq("id", id).eq("oficina_id", oid).select().single();
  if (error) throw error;
  return NextResponse.json({ ok: true, peca: data });
}
