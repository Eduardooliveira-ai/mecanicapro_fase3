import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

function makeSupabase() {
  const cookieStore = cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get: (n) => cookieStore.get(n)?.value,
        set: () => {},
        remove: () => {},
      },
    }
  );
}

// POST — criar novo cliente
export async function POST(req: NextRequest) {
  const supabase = makeSupabase();
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return NextResponse.json({ error: "Não autenticado" }, { status: 401 });

  try {
    const body = await req.json();
    const { nome, telefone, whatsapp, email, cpf_cnpj, endereco, cidade } = body;
    if (!nome) return NextResponse.json({ error: "Nome é obrigatório" }, { status: 400 });

    const { data: mecanico } = await supabase
      .from("mecanicos")
      .select("oficina_id")
      .eq("auth_user_id", session.user.id)
      .single();
    if (!mecanico) return NextResponse.json({ error: "Oficina não encontrada" }, { status: 404 });

    const { data, error } = await supabase
      .from("clientes")
      .insert({
        oficina_id: mecanico.oficina_id,
        nome,
        telefone: telefone || null,
        whatsapp: whatsapp || telefone || null,
        email: email || null,
        cpf_cnpj: cpf_cnpj || null,
        endereco: endereco || null,
        cidade: cidade || null,
      })
      .select()
      .single();

    if (error) {
      if (error.code === "23505") return NextResponse.json({ error: "CPF/CNPJ já cadastrado" }, { status: 409 });
      throw error;
    }
    return NextResponse.json({ ok: true, cliente: data });
  } catch (err) {
    console.error("Erro ao criar cliente:", err);
    return NextResponse.json({ error: "Erro ao criar cliente" }, { status: 500 });
  }
}

// PUT — atualizar cliente
export async function PUT(req: NextRequest) {
  const supabase = makeSupabase();
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return NextResponse.json({ error: "Não autenticado" }, { status: 401 });

  try {
    const body = await req.json();
    const { id, ...fields } = body;
    if (!id) return NextResponse.json({ error: "ID obrigatório" }, { status: 400 });

    const { data: mecanico } = await supabase
      .from("mecanicos")
      .select("oficina_id")
      .eq("auth_user_id", session.user.id)
      .single();
    if (!mecanico) return NextResponse.json({ error: "Oficina não encontrada" }, { status: 404 });

    const { data, error } = await supabase
      .from("clientes")
      .update(fields)
      .eq("id", id)
      .eq("oficina_id", mecanico.oficina_id)
      .select()
      .single();

    if (error) throw error;
    return NextResponse.json({ ok: true, cliente: data });
  } catch (err) {
    console.error("Erro ao atualizar cliente:", err);
    return NextResponse.json({ error: "Erro ao atualizar cliente" }, { status: 500 });
  }
}
