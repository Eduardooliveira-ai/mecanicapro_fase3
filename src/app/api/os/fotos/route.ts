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

// GET — lista fotos de uma OS
export async function GET(req: NextRequest) {
  const supabase = makeSupabase();
  const { searchParams } = new URL(req.url);
  const os_id = searchParams.get("os_id");
  if (!os_id) return NextResponse.json({ error: "os_id obrigatório" }, { status: 400 });

  const { data, error } = await supabase
    .from("os_fotos")
    .select("*")
    .eq("os_id", os_id)
    .order("criado_em", { ascending: true });

  if (error) throw error;
  return NextResponse.json({ fotos: data ?? [] });
}

// POST — faz upload de foto para o Supabase Storage e registra em os_fotos
export async function POST(req: NextRequest) {
  const supabase = makeSupabase();
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return NextResponse.json({ error: "Não autenticado" }, { status: 401 });

  try {
    const body = await req.json();
    const { os_id, imagem_base64, media_type, tipo, descricao } = body;

    if (!os_id || !imagem_base64)
      return NextResponse.json({ error: "os_id e imagem_base64 são obrigatórios" }, { status: 400 });

    // Converter base64 para Buffer
    const buffer = Buffer.from(imagem_base64, "base64");
    const ext = (media_type ?? "image/jpeg").split("/")[1] ?? "jpg";
    const fileName = `${os_id}/${Date.now()}_${tipo ?? "recepcao"}.${ext}`;

    // Upload para Supabase Storage (bucket: os-fotos)
    const { error: uploadError } = await supabase.storage
      .from("os-fotos")
      .upload(fileName, buffer, {
        contentType: media_type ?? "image/jpeg",
        upsert: false,
      });

    if (uploadError) {
      // Se bucket não existir, salvar URL fake para não travar o fluxo em dev
      console.warn("[Fotos] Storage error:", uploadError.message);
      const fakeUrl = `data:${media_type ?? "image/jpeg"};base64,${imagem_base64.slice(0, 20)}...`;
      const { data, error } = await supabase
        .from("os_fotos")
        .insert({ os_id, url: fakeUrl, tipo: tipo ?? "recepcao", descricao })
        .select().single();
      if (error) throw error;
      return NextResponse.json({ ok: true, foto: data, aviso: "Storage não configurado — URL temporária" });
    }

    // Obter URL pública
    const { data: publicData } = supabase.storage.from("os-fotos").getPublicUrl(fileName);
    const url = publicData.publicUrl;

    // Registrar em os_fotos
    const { data: foto, error: dbError } = await supabase
      .from("os_fotos")
      .insert({ os_id, url, tipo: tipo ?? "recepcao", descricao })
      .select().single();

    if (dbError) throw dbError;
    return NextResponse.json({ ok: true, foto });
  } catch (err) {
    console.error("[Fotos]", err);
    return NextResponse.json({ error: "Erro ao salvar foto" }, { status: 500 });
  }
}

// DELETE — remove foto
export async function DELETE(req: NextRequest) {
  const supabase = makeSupabase();
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return NextResponse.json({ error: "Não autenticado" }, { status: 401 });

  try {
    const { foto_id } = await req.json();
    const { error } = await supabase.from("os_fotos").delete().eq("id", foto_id);
    if (error) throw error;
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[Fotos DELETE]", err);
    return NextResponse.json({ error: "Erro ao remover foto" }, { status: 500 });
  }
}
