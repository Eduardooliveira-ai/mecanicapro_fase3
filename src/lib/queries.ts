import { supabase } from "./supabase";
import { type Database, type OSStatus } from "../types/supabase";

export type OS = Database["public"]["Tables"]["ordens_servico"]["Row"] & {
  clientes?: { nome: string | null; telefone: string | null } | null;
  veiculos?: { modelo: string | null; placa: string | null; ano: number | null } | null;
  mecanicos?: { nome: string | null } | null;
};

export type OSDetalhe = OS & {
  clientes?: { nome: string | null; telefone: string | null; whatsapp: string | null } | null;
  veiculos?: { id: string; modelo: string | null; placa: string | null; ano: number | null; marca: string | null; km_atual: number | null } | null;
  os_itens?: OsItem[] | null;
};

export type OsItem = {
  id: string;
  tipo: "peca" | "servico";
  descricao: string;
  quantidade: number;
  preco_unitario: number;
  custo_unitario: number;
  total: number;
};

export type Cliente = {
  id: string;
  nome: string;
  telefone: string | null;
  whatsapp: string | null;
  email: string | null;
  cpf_cnpj: string | null;
  score_fidelidade: number;
  total_gasto: number;
  ultima_visita: string | null;
  veiculos?: VeiculoBasico[];
};

export type VeiculoBasico = {
  id: string;
  placa: string;
  marca: string | null;
  modelo: string | null;
  ano: number | null;
};

export const queries = {
  // ── OS queries ───────────────────────────────────────────────────────────

  getOS: async (oficina_id: string, status?: OSStatus, search?: string) => {
    let query = supabase
      .from("ordens_servico")
      .select(
        `*,
        clientes(nome, telefone),
        veiculos(modelo, placa, ano),
        mecanicos(nome)`
      )
      .eq("oficina_id", oficina_id)
      .order("created_at", { ascending: false });

    if (status) query = query.eq("status", status);
    if (search && search.trim().length > 0) {
      const term = search.trim();
      query = query.or(`numero::text.ilike.%${term}%,descricao_problema.ilike.%${term}%`);
    }

    const { data, error } = await query;
    if (error) throw error;
    return (data ?? []) as OS[];
  },

  getOSById: async (oficina_id: string, os_id: string) => {
    const { data, error } = await supabase
      .from("ordens_servico")
      .select(
        `*,
        clientes(nome, telefone, whatsapp),
        veiculos(id, modelo, placa, ano, marca, km_atual),
        mecanicos(nome),
        os_itens(*)`
      )
      .eq("oficina_id", oficina_id)
      .eq("id", os_id)
      .single();

    if (error) throw error;
    return data as OSDetalhe;
  },

  getOSPaginated: async (
    oficina_id: string,
    page = 1,
    limit = 15,
    status?: OSStatus,
    search?: string
  ) => {
    const from = (page - 1) * limit;
    const to = from + limit - 1;

    let query = supabase
      .from("ordens_servico")
      .select(
        `*,
        clientes(nome, telefone),
        veiculos(modelo, placa, ano),
        mecanicos(nome)`,
        { count: "exact" }
      )
      .eq("oficina_id", oficina_id)
      .range(from, to)
      .order("created_at", { ascending: false });

    if (status) query = query.eq("status", status);
    if (search && search.trim().length > 0) {
      const term = search.trim();
      query = query.or(`numero::text.ilike.%${term}%,descricao_problema.ilike.%${term}%`);
    }

    const { data, error, count } = await query;
    if (error) throw error;
    return { data: (data ?? []) as OS[], count: count ?? 0 };
  },

  getOSCount: async (oficina_id: string) => {
    const { count, error } = await supabase
      .from("ordens_servico")
      .select("*", { count: "exact", head: true })
      .eq("oficina_id", oficina_id);
    if (error) throw error;
    return count ?? 0;
  },

  // ── Cliente queries ───────────────────────────────────────────────────────

  getClientes: async (oficina_id: string, search?: string) => {
    let query = supabase
      .from("clientes")
      .select("*, veiculos(id, placa, marca, modelo, ano)")
      .eq("oficina_id", oficina_id)
      .order("nome", { ascending: true });

    if (search && search.trim().length > 0) {
      const term = search.trim();
      query = query.or(
        `nome.ilike.%${term}%,telefone.ilike.%${term}%,whatsapp.ilike.%${term}%,email.ilike.%${term}%,cpf_cnpj.ilike.%${term}%`
      );
    }

    const { data, error } = await query;
    if (error) throw error;
    return (data ?? []) as Cliente[];
  },

  getClienteById: async (oficina_id: string, cliente_id: string) => {
    const { data, error } = await supabase
      .from("clientes")
      .select("*, veiculos(id, placa, marca, modelo, ano)")
      .eq("oficina_id", oficina_id)
      .eq("id", cliente_id)
      .single();

    if (error) throw error;
    return data as Cliente;
  },
};

// ── OS por cliente ────────────────────────────────────────────────────────────
export const getOSByCliente = async (cliente_id: string, oficina_id?: string) => {
  let query = supabase
    .from("ordens_servico")
    .select(`*,
      veiculos(modelo, placa, ano),
      mecanicos(nome)`)
    .eq("cliente_id", cliente_id)
    .order("created_at", { ascending: false });

  // Filtrar por oficina se fornecido (RLS cobre isso server-side, mas filtramos client-side também)
  if (oficina_id) query = query.eq("oficina_id", oficina_id);

  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as OS[];
};
