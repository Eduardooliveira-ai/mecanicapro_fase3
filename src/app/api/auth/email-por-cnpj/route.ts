import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

// Esta rota usa a SERVICE ROLE KEY para buscar o e-mail do usuário
// A service role key tem acesso admin — NUNCA exponha no client
export async function POST(req: NextRequest) {
  try {
    const { user_id } = await req.json();
    if (!user_id) return NextResponse.json({ error: "user_id obrigatório" }, { status: 400 });

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!supabaseUrl || !serviceRoleKey) {
      return NextResponse.json(
        { error: "Serviço indisponível: configuração do Supabase incompleta" },
        { status: 503 }
      );
    }

    // Usa service role para acessar auth.users
    const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const { data, error } = await supabaseAdmin.auth.admin.getUserById(user_id);
    if (error || !data.user) {
      return NextResponse.json({ error: "Usuário não encontrado" }, { status: 404 });
    }

    return NextResponse.json({ email: data.user.email });
  } catch (err) {
    console.error("email-por-cnpj route error:", err);
    return NextResponse.json({ error: "Erro interno" }, { status: 500 });
  }
}
