export type OSStatus =
  | "orcamento" | "aprovada" | "em_andamento"
  | "concluida" | "faturada" | "cancelada";

export interface OrdemServicoRow {
  id: string;
  numero: number;
  status: OSStatus;
  cliente_id: string;
  veiculo_id: string | null;
  mecanico_id: string | null;
  oficina_id: string;
  descricao_problema: string | null;
  diagnostico: string | null;
  observacoes: string | null;
  subtotal_pecas: number;
  subtotal_servicos: number;
  desconto: number;
  total: number;
  forma_pagamento: string | null;
  pago: boolean;
  pago_em: string | null;
  km_entrada: number | null;
  data_entrada: string;
  data_previsao: string | null;
  data_conclusao: string | null;
  nf_numero: string | null;
  nf_chave: string | null;
  criado_em: string;
  created_at: string;
  updated_at: string | null;
}

export interface OrdemServicoInsert {
  id?: string;
  status?: OSStatus;
  cliente_id: string;
  veiculo_id?: string | null;
  mecanico_id?: string | null;
  oficina_id: string;
  descricao_problema?: string | null;
  diagnostico?: string | null;
  observacoes?: string | null;
  subtotal_pecas?: number;
  subtotal_servicos?: number;
  desconto?: number;
  total?: number;
  forma_pagamento?: string | null;
  pago?: boolean;
  km_entrada?: number | null;
  data_previsao?: string | null;
}

export interface OrdemServicoUpdate {
  status?: OSStatus;
  descricao_problema?: string | null;
  diagnostico?: string | null;
  observacoes?: string | null;
  subtotal_pecas?: number;
  subtotal_servicos?: number;
  desconto?: number;
  total?: number;
  forma_pagamento?: string | null;
  pago?: boolean;
  pago_em?: string | null;
  km_entrada?: number | null;
  data_previsao?: string | null;
  data_conclusao?: string | null;
  nf_numero?: string | null;
  nf_chave?: string | null;
  updated_at?: string;
}

export interface ClienteRow {
  id: string;
  oficina_id: string;
  nome: string;
  cpf_cnpj: string | null;
  telefone: string | null;
  whatsapp: string | null;
  email: string | null;
  endereco: string | null;
  cidade: string | null;
  score_fidelidade: number;
  ultima_visita: string | null;
  total_gasto: number;
  criado_em: string;
}

export interface VeiculoRow {
  id: string;
  oficina_id: string;
  cliente_id: string;
  placa: string;
  marca: string | null;
  modelo: string | null;
  ano: number | null;
  cor: string | null;
  km_atual: number | null;
  combustivel: string | null;
  chassi: string | null;
  valor_fipe: number | null;
  criado_em: string;
}

export interface MecanicoRow {
  id: string;
  oficina_id: string;
  auth_user_id: string | null;
  nome: string;
  cargo: "gestor" | "mecanico" | "atendente";
  telefone: string | null;
  foto_url: string | null;
  ativo: boolean;
  criado_em: string;
}

export interface PecaRow {
  id: string;
  oficina_id: string;
  codigo: string | null;
  nome: string;
  descricao: string | null;
  categoria: string | null;
  unidade: string;
  estoque_atual: number;
  estoque_minimo: number;
  custo_medio: number;
  preco_venda: number;
  margem_padrao: number;
  criado_em: string;
}

export interface AgendamentoRow {
  id: string;
  oficina_id: string;
  cliente_id: string;
  veiculo_id: string;
  mecanico_id: string | null;
  os_id: string | null;
  data_hora: string;
  duracao_minutos: number;
  servico_descricao: string | null;
  status: "confirmado" | "cancelado" | "concluido" | "nao_compareceu";
  lembrete_enviado: boolean;
  criado_em: string;
}

export interface FinanceiroRow {
  id: string;
  oficina_id: string;
  tipo: "pagar" | "receber";
  descricao: string;
  valor: number;
  vencimento: string;
  pago: boolean;
  pago_em: string | null;
  categoria: string | null;
  codigo_barras: string | null;
  os_id: string | null;
  criado_em: string;
}

export interface OficinaRow {
  id: string;
  nome: string;
  cnpj: string | null;
  telefone: string | null;
  whatsapp: string | null;
  endereco: string | null;
  cidade: string | null;
  estado: string | null;
  logo_url: string | null;
  plano: "mensal" | "anual";
  ativo: boolean;
  criado_em: string;
}

export interface Database {
  public: {
    Tables: {
      ordens_servico: {
        Row: OrdemServicoRow;
        Insert: OrdemServicoInsert;
        Update: OrdemServicoUpdate;
      };
      clientes: {
        Row: ClienteRow;
        Insert: Omit<ClienteRow, "id" | "criado_em" | "score_fidelidade" | "total_gasto">;
        Update: Partial<ClienteRow>;
      };
      veiculos: {
        Row: VeiculoRow;
        Insert: Omit<VeiculoRow, "id" | "criado_em">;
        Update: Partial<VeiculoRow>;
      };
      mecanicos: {
        Row: MecanicoRow;
        Insert: Omit<MecanicoRow, "id" | "criado_em">;
        Update: Partial<MecanicoRow>;
      };
      pecas: {
        Row: PecaRow;
        Insert: Omit<PecaRow, "id" | "criado_em">;
        Update: Partial<PecaRow>;
      };
      agendamentos: {
        Row: AgendamentoRow;
        Insert: Omit<AgendamentoRow, "id" | "criado_em">;
        Update: Partial<AgendamentoRow>;
      };
      financeiro: {
        Row: FinanceiroRow;
        Insert: Omit<FinanceiroRow, "id" | "criado_em">;
        Update: Partial<FinanceiroRow>;
      };
      oficinas: {
        Row: OficinaRow;
        Insert: Omit<OficinaRow, "id" | "criado_em">;
        Update: Partial<OficinaRow>;
      };
    };
  };
}
