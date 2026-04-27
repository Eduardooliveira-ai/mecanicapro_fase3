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

async function getOficinaId(s: ReturnType<typeof makeSupabase>, uid: string) {
  const { data } = await s.from("mecanicos").select("oficina_id").eq("auth_user_id", uid).single();
  return data?.oficina_id ?? null;
}

// GET — histórico de movimentos de uma peça
export async function GET(req: NextRequest) {
  const supabase = makeSupabase();
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  const oid = await getOficinaId(supabase, session.user.id);
  if (!oid) return NextResponse.json({ error: "Oficina não encontrada" }, { status: 404 });

  const { searchParams } = new URL(req.url);
  const peca_id = searchParams.get("peca_id");

  let q = supabase
    .from("movimentos_estoque")
    .select("*, pecas(nome, codigo), ordens_servico(numero)")
    .eq("oficina_id", oid)
    .order("criado_em", { ascending: false })
    .limit(50);

  if (peca_id) q = q.eq("peca_id", peca_id);

  const { data, error } = await q;
  if (error) throw error;
  return NextResponse.json({ movimentos: data ?? [] });
}

// POST — registrar movimento manual (entrada/ajuste)
export async function POST(req: NextRequest) {
  const supabase = makeSupabase();
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  const oid = await getOficinaId(supabase, session.user.id);
  if (!oid) return NextResponse.json({ error: "Oficina não encontrada" }, { status: 404 });

  try {
    const { peca_id, tipo, quantidade, motivo } = await req.json();
    if (!peca_id || !tipo || !quantidade)
      return NextResponse.json({ error: "peca_id, tipo e quantidade são obrigatórios" }, { status: 400 });

    // Buscar estoque atual
    const { data: peca, error: pecaErr } = await supabase
      .from("pecas").select("estoque_atual").eq("id", peca_id).eq("oficina_id", oid).single();
    if (pecaErr || !peca) return NextResponse.json({ error: "Peça não encontrada" }, { status: 404 });

    const qtd = Number(quantidade);
    const anterior = Number(peca.estoque_atual);
    const posterior = tipo === "saida"
      ? Math.max(0, anterior - qtd)
      : anterior + qtd; // entrada ou ajuste

    // Atualizar estoque
    await supabase.from("pecas")
      .update({ estoque_atual: posterior })
      .eq("id", peca_id).eq("oficina_id", oid);

    // Registrar movimento
    const { data: mov } = await supabase.from("movimentos_estoque").insert({
      oficina_id: oid, peca_id, tipo, quantidade: qtd,
      estoque_anterior: anterior, estoque_posterior: posterior,
      motivo: motivo ?? null,
    }).select().single();

    return NextResponse.json({ ok: true, estoque_atual: posterior, movimento: mov });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Erro ao registrar movimento" }, { status: 500 });
  }
}
