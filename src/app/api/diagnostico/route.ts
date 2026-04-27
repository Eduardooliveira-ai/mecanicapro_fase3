import { NextRequest, NextResponse } from "next/server";
import { diagnosticarVeiculo } from "@/lib/agentes";
import { supabase } from "@/lib/supabase";

// POST /api/diagnostico
// Mecânico descreve sintomas, IA retorna diagnóstico + peças necessárias
export async function POST(req: NextRequest) {
  try {
    const { sintomas, veiculo_id, os_id } = await req.json();

    if (!sintomas || !veiculo_id) {
      return NextResponse.json({ error: "sintomas e veiculo_id são obrigatórios" }, { status: 400 });
    }

    // Buscar dados do veículo
    const { data: veiculo } = await supabase
      .from("veiculos")
      .select("marca, modelo, ano, km_atual")
      .eq("id", veiculo_id)
      .single();

    if (!veiculo) {
      return NextResponse.json({ error: "Veículo não encontrado" }, { status: 404 });
    }

    // Buscar histórico de OS do veículo
    const { data: historico } = await supabase
      .from("ordens_servico")
      .select("descricao_problema, data_entrada")
      .eq("veiculo_id", veiculo_id)
      .order("data_entrada", { ascending: false })
      .limit(5);

    const historicoTexto = historico
      ?.map((h) => `${h.data_entrada?.split("T")[0]}: ${h.descricao_problema}`)
      .join("\n") ?? "";

    // Acionar IA
    const diagnostico = await diagnosticarVeiculo({
      sintomas,
      veiculo: {
        marca: veiculo.marca ?? "Desconhecida",
        modelo: veiculo.modelo ?? "Desconhecido",
        ano: veiculo.ano ?? 2020,
        km: veiculo.km_atual ?? 0,
      },
      historico: historicoTexto,
    });

    // Salvar diagnóstico na OS se fornecida
    if (os_id && diagnostico) {
      await supabase
        .from("ordens_servico")
        .update({ diagnostico: JSON.stringify(diagnostico) })
        .eq("id", os_id);
    }

    return NextResponse.json({ diagnostico });
  } catch (err) {
    console.error("Diagnóstico error:", err);
    return NextResponse.json({ error: "Erro ao processar diagnóstico" }, { status: 500 });
  }
}
