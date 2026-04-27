import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "https://placeholder.supabase.co";
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "placeholder";

export const supabase = createClient(supabaseUrl, supabaseAnonKey);
export const supabaseConfigurado = supabaseUrl !== "https://placeholder.supabase.co";

// Tipos principais
export type Status_OS =
  | "orcamento"
  | "aprovada"
  | "em_andamento"
  | "concluida"
  | "faturada"
  | "cancelada";

export type Agente = "compras" | "vendas" | "financeiro" | "orquestrador";

export interface Oficina {
  id: string;
  nome: string;
  cnpj?: string;
  telefone?: string;
  whatsapp?: string;
  cidade?: string;
  estado?: string;
}

export interface Cliente {
  id: string;
  oficina_id: string;
  nome: string;
  cpf_cnpj?: string;
  telefone?: string;
  whatsapp?: string;
  email?: string;
  score_fidelidade: number;
  ultima_visita?: string;
  total_gasto: number;
  veiculos?: Veiculo[];
}

export interface Veiculo {
  id: string;
  cliente_id: string;
  placa: string;
  marca?: string;
  modelo?: string;
  ano?: number;
  cor?: string;
  km_atual?: number;
  valor_fipe?: number;
}

export interface OrdemServico {
  id: string;
  oficina_id: string;
  numero: number;
  cliente_id: string;
  veiculo_id: string;
  mecanico_id?: string;
  status: Status_OS;
  km_entrada?: number;
  descricao_problema?: string;
  diagnostico?: string;
  subtotal_pecas: number;
  subtotal_servicos: number;
  desconto: number;
  total: number;
  forma_pagamento?: string;
  pago: boolean;
  data_entrada: string;
  data_previsao?: string;
  data_conclusao?: string;
  clientes?: Cliente;
  veiculos?: Veiculo;
  mecanicos?: Mecanico;
  os_itens?: OsItem[];
}

export interface OsItem {
  id: string;
  os_id: string;
  tipo: "peca" | "servico";
  descricao: string;
  quantidade: number;
  custo_unitario: number;
  preco_unitario: number;
  margem: number;
  total: number;
}

export interface Mecanico {
  id: string;
  nome: string;
  cargo: "gestor" | "mecanico" | "atendente";
  foto_url?: string;
}

export interface Agendamento {
  id: string;
  cliente_id: string;
  veiculo_id: string;
  data_hora: string;
  duracao_minutos: number;
  servico_descricao?: string;
  status: "confirmado" | "cancelado" | "concluido" | "nao_compareceu";
  clientes?: Cliente;
  veiculos?: Veiculo;
}

export interface Peca {
  id: string;
  codigo?: string;
  nome: string;
  categoria?: string;
  estoque_atual: number;
  estoque_minimo: number;
  custo_medio: number;
  preco_venda: number;
  margem_padrao: number;
}

export interface Financeiro {
  id: string;
  tipo: "pagar" | "receber";
  descricao: string;
  valor: number;
  vencimento: string;
  pago: boolean;
  pago_em?: string;
  categoria?: string;
  codigo_barras?: string;
}
