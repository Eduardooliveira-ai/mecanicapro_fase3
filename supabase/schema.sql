-- ============================================================
-- MECANICAPRO — Schema completo do banco de dados (Supabase)
-- Execute este arquivo no SQL Editor do seu projeto Supabase
-- ============================================================

-- Habilitar extensão UUID
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================================
-- OFICINAS (multi-tenant: cada oficina é um tenant separado)
-- ============================================================
CREATE TABLE oficinas (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  nome TEXT NOT NULL,
  cnpj TEXT UNIQUE,
  telefone TEXT,
  whatsapp TEXT,
  endereco TEXT,
  cidade TEXT,
  estado TEXT,
  logo_url TEXT,
  plano TEXT DEFAULT 'mensal' CHECK (plano IN ('mensal', 'anual')),
  ativo BOOLEAN DEFAULT true,
  criado_em TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- CLIENTES
-- ============================================================
CREATE TABLE clientes (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  oficina_id UUID NOT NULL REFERENCES oficinas(id) ON DELETE CASCADE,
  nome TEXT NOT NULL,
  cpf_cnpj TEXT,
  telefone TEXT,
  whatsapp TEXT,
  email TEXT,
  endereco TEXT,
  cidade TEXT,
  data_nascimento DATE,
  score_fidelidade INTEGER DEFAULT 0,
  ultima_visita TIMESTAMPTZ,
  total_gasto NUMERIC(10,2) DEFAULT 0,
  criado_em TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(oficina_id, cpf_cnpj)
);

-- ============================================================
-- VEÍCULOS
-- ============================================================
CREATE TABLE veiculos (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  oficina_id UUID NOT NULL REFERENCES oficinas(id) ON DELETE CASCADE,
  cliente_id UUID NOT NULL REFERENCES clientes(id) ON DELETE CASCADE,
  placa TEXT NOT NULL,
  marca TEXT,
  modelo TEXT,
  ano INTEGER,
  cor TEXT,
  km_atual INTEGER,
  combustivel TEXT,
  chassi TEXT,
  valor_fipe NUMERIC(10,2),
  criado_em TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(oficina_id, placa)
);

-- ============================================================
-- FORNECEDORES
-- ============================================================
CREATE TABLE fornecedores (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  oficina_id UUID NOT NULL REFERENCES oficinas(id) ON DELETE CASCADE,
  nome TEXT NOT NULL,
  cnpj TEXT,
  telefone TEXT,
  whatsapp TEXT,
  email TEXT,
  portal_url TEXT,
  portal_login TEXT,
  portal_senha TEXT,  -- criptografar em produção
  score INTEGER DEFAULT 100,
  prazo_entrega_horas INTEGER DEFAULT 24,
  ativo BOOLEAN DEFAULT true,
  criado_em TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- PEÇAS / ESTOQUE
-- ============================================================
CREATE TABLE pecas (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  oficina_id UUID NOT NULL REFERENCES oficinas(id) ON DELETE CASCADE,
  codigo TEXT,
  nome TEXT NOT NULL,
  descricao TEXT,
  categoria TEXT,
  unidade TEXT DEFAULT 'un',
  estoque_atual NUMERIC(10,2) DEFAULT 0,
  estoque_minimo NUMERIC(10,2) DEFAULT 1,
  custo_medio NUMERIC(10,2) DEFAULT 0,
  preco_venda NUMERIC(10,2) DEFAULT 0,
  margem_padrao NUMERIC(5,2) DEFAULT 40,
  foto_url TEXT,
  codigo_barras TEXT,
  criado_em TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- SERVIÇOS (tabela de preços)
-- ============================================================
CREATE TABLE servicos (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  oficina_id UUID NOT NULL REFERENCES oficinas(id) ON DELETE CASCADE,
  nome TEXT NOT NULL,
  descricao TEXT,
  preco NUMERIC(10,2) NOT NULL,
  tempo_estimado_minutos INTEGER,
  categoria TEXT,
  ativo BOOLEAN DEFAULT true
);

-- ============================================================
-- MECÂNICOS / USUÁRIOS
-- ============================================================
CREATE TABLE mecanicos (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  oficina_id UUID NOT NULL REFERENCES oficinas(id) ON DELETE CASCADE,
  auth_user_id UUID REFERENCES auth.users(id),
  nome TEXT NOT NULL,
  cargo TEXT DEFAULT 'mecanico' CHECK (cargo IN ('gestor', 'mecanico', 'atendente')),
  telefone TEXT,
  foto_url TEXT,
  ativo BOOLEAN DEFAULT true,
  criado_em TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- ORDENS DE SERVIÇO
-- ============================================================
CREATE TABLE ordens_servico (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  oficina_id UUID NOT NULL REFERENCES oficinas(id) ON DELETE CASCADE,
  numero SERIAL,
  cliente_id UUID NOT NULL REFERENCES clientes(id),
  veiculo_id UUID NOT NULL REFERENCES veiculos(id),
  mecanico_id UUID REFERENCES mecanicos(id),
  status TEXT DEFAULT 'orcamento' CHECK (
    status IN ('orcamento', 'aprovada', 'em_andamento', 'concluida', 'faturada', 'cancelada')
  ),
  km_entrada INTEGER,
  descricao_problema TEXT,
  diagnostico TEXT,
  observacoes TEXT,
  -- Financeiro
  subtotal_pecas NUMERIC(10,2) DEFAULT 0,
  subtotal_servicos NUMERIC(10,2) DEFAULT 0,
  desconto NUMERIC(10,2) DEFAULT 0,
  total NUMERIC(10,2) DEFAULT 0,
  -- Pagamento
  forma_pagamento TEXT,
  pago BOOLEAN DEFAULT false,
  pago_em TIMESTAMPTZ,
  -- Datas
  data_entrada TIMESTAMPTZ DEFAULT NOW(),
  data_previsao TIMESTAMPTZ,
  data_conclusao TIMESTAMPTZ,
  -- NF
  nf_numero TEXT,
  nf_chave TEXT,
  criado_em TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- ITENS DA OS (peças e serviços)
-- ============================================================
CREATE TABLE os_itens (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  os_id UUID NOT NULL REFERENCES ordens_servico(id) ON DELETE CASCADE,
  tipo TEXT NOT NULL CHECK (tipo IN ('peca', 'servico')),
  peca_id UUID REFERENCES pecas(id),
  servico_id UUID REFERENCES servicos(id),
  descricao TEXT NOT NULL,
  quantidade NUMERIC(10,2) DEFAULT 1,
  custo_unitario NUMERIC(10,2) DEFAULT 0,
  preco_unitario NUMERIC(10,2) DEFAULT 0,
  margem NUMERIC(5,2) DEFAULT 0,
  total NUMERIC(10,2) DEFAULT 0
);

-- ============================================================
-- FOTOS DA OS (checklist de recepção, progresso)
-- ============================================================
CREATE TABLE os_fotos (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  os_id UUID NOT NULL REFERENCES ordens_servico(id) ON DELETE CASCADE,
  url TEXT NOT NULL,
  tipo TEXT DEFAULT 'recepcao' CHECK (tipo IN ('recepcao', 'servico', 'conclusao')),
  descricao TEXT,
  criado_em TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- AGENDAMENTOS
-- ============================================================
CREATE TABLE agendamentos (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  oficina_id UUID NOT NULL REFERENCES oficinas(id) ON DELETE CASCADE,
  cliente_id UUID NOT NULL REFERENCES clientes(id),
  veiculo_id UUID NOT NULL REFERENCES veiculos(id),
  mecanico_id UUID REFERENCES mecanicos(id),
  os_id UUID REFERENCES ordens_servico(id),
  data_hora TIMESTAMPTZ NOT NULL,
  duracao_minutos INTEGER DEFAULT 60,
  servico_descricao TEXT,
  status TEXT DEFAULT 'confirmado' CHECK (
    status IN ('confirmado', 'cancelado', 'concluido', 'nao_compareceu')
  ),
  lembrete_enviado BOOLEAN DEFAULT false,
  criado_em TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- CONTAS A PAGAR / RECEBER
-- ============================================================
CREATE TABLE financeiro (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  oficina_id UUID NOT NULL REFERENCES oficinas(id) ON DELETE CASCADE,
  tipo TEXT NOT NULL CHECK (tipo IN ('pagar', 'receber')),
  descricao TEXT NOT NULL,
  valor NUMERIC(10,2) NOT NULL,
  vencimento DATE NOT NULL,
  pago BOOLEAN DEFAULT false,
  pago_em DATE,
  categoria TEXT,
  fornecedor_id UUID REFERENCES fornecedores(id),
  os_id UUID REFERENCES ordens_servico(id),
  codigo_barras TEXT,
  pdf_url TEXT,
  lembrete_5d BOOLEAN DEFAULT false,
  lembrete_1d BOOLEAN DEFAULT false,
  criado_em TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- LOG DOS AGENTES DE IA
-- ============================================================
CREATE TABLE agente_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  oficina_id UUID NOT NULL REFERENCES oficinas(id) ON DELETE CASCADE,
  agente TEXT NOT NULL CHECK (agente IN ('compras', 'vendas', 'financeiro', 'orquestrador')),
  acao TEXT NOT NULL,
  contexto JSONB,
  resultado JSONB,
  tokens_usados INTEGER,
  custo_estimado NUMERIC(8,4),
  sucesso BOOLEAN DEFAULT true,
  erro TEXT,
  criado_em TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- COTAÇÕES (Agente de Compras)
-- ============================================================
CREATE TABLE cotacoes (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  oficina_id UUID NOT NULL REFERENCES oficinas(id) ON DELETE CASCADE,
  os_id UUID REFERENCES ordens_servico(id),
  peca_id UUID REFERENCES pecas(id),
  peca_descricao TEXT NOT NULL,
  quantidade NUMERIC(10,2) DEFAULT 1,
  status TEXT DEFAULT 'aberta' CHECK (status IN ('aberta', 'respondida', 'aprovada', 'cancelada')),
  criado_em TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE cotacao_respostas (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  cotacao_id UUID NOT NULL REFERENCES cotacoes(id) ON DELETE CASCADE,
  fornecedor_id UUID NOT NULL REFERENCES fornecedores(id),
  preco_unitario NUMERIC(10,2),
  disponivel BOOLEAN DEFAULT true,
  prazo_entrega_horas INTEGER,
  escolhido BOOLEAN DEFAULT false,
  respondido_em TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- ROW LEVEL SECURITY — cada oficina só vê seus dados
-- ============================================================
ALTER TABLE clientes ENABLE ROW LEVEL SECURITY;
ALTER TABLE veiculos ENABLE ROW LEVEL SECURITY;
ALTER TABLE ordens_servico ENABLE ROW LEVEL SECURITY;
ALTER TABLE os_itens ENABLE ROW LEVEL SECURITY;
ALTER TABLE agendamentos ENABLE ROW LEVEL SECURITY;
ALTER TABLE financeiro ENABLE ROW LEVEL SECURITY;
ALTER TABLE pecas ENABLE ROW LEVEL SECURITY;
ALTER TABLE servicos ENABLE ROW LEVEL SECURITY;
ALTER TABLE fornecedores ENABLE ROW LEVEL SECURITY;
ALTER TABLE mecanicos ENABLE ROW LEVEL SECURITY;
ALTER TABLE agente_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE cotacoes ENABLE ROW LEVEL SECURITY;

-- Política: usuário só acessa a oficina vinculada ao seu auth.user_id
-- (Simplificada — em produção verificar mecanicos.auth_user_id -> oficina_id)
CREATE POLICY "oficina_propria" ON clientes
  USING (oficina_id IN (
    SELECT oficina_id FROM mecanicos WHERE auth_user_id = auth.uid()
  ));

-- (repita o padrão acima para cada tabela em produção)

-- ============================================================
-- DADOS DE EXEMPLO (opcional para testar)
-- ============================================================
INSERT INTO oficinas (id, nome, cnpj, telefone, whatsapp, cidade, estado)
VALUES (
  '00000000-0000-0000-0000-000000000001',
  'Oficina do João Mecânico',
  '12.345.678/0001-99',
  '(51) 99999-0000',
  '5551999990000',
  'Porto Alegre',
  'RS'
);

-- ============================================================
-- RLS POLICIES COMPLETAS
-- Execute após criar as tabelas se ainda não tiver feito
-- ============================================================

-- Helper function: retorna oficina_id do usuário logado
-- Função helper: retorna oficina_id do usuário logado
-- SECURITY DEFINER com search_path fixo para evitar RLS recursiva
CREATE OR REPLACE FUNCTION get_oficina_id()
RETURNS UUID AS $$
  SELECT oficina_id FROM public.mecanicos
  WHERE auth_user_id = auth.uid()
  LIMIT 1;
$$ LANGUAGE SQL SECURITY DEFINER STABLE
   SET search_path = public;

-- Garante que a função ignora RLS ao executar (owned by postgres)
REVOKE ALL ON FUNCTION get_oficina_id() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION get_oficina_id() TO authenticated;

-- Habilitar RLS em tabelas restantes
ALTER TABLE oficinas         ENABLE ROW LEVEL SECURITY;
ALTER TABLE os_fotos         ENABLE ROW LEVEL SECURITY;
ALTER TABLE agente_logs      ENABLE ROW LEVEL SECURITY;
ALTER TABLE cotacoes         ENABLE ROW LEVEL SECURITY;
ALTER TABLE cotacao_respostas ENABLE ROW LEVEL SECURITY;

-- ordens_servico
CREATE POLICY "os_oficina_propria" ON ordens_servico
  USING (oficina_id = get_oficina_id());

-- os_itens (acesso via OS da oficina)
CREATE POLICY "os_itens_oficina_propria" ON os_itens
  USING (os_id IN (
    SELECT id FROM ordens_servico WHERE oficina_id = get_oficina_id()
  ));

-- os_fotos
CREATE POLICY "os_fotos_oficina_propria" ON os_fotos
  USING (os_id IN (
    SELECT id FROM ordens_servico WHERE oficina_id = get_oficina_id()
  ));

-- veiculos
CREATE POLICY "veiculos_oficina_propria" ON veiculos
  USING (oficina_id = get_oficina_id());

-- mecanicos: NÃO usa get_oficina_id() para evitar recursão
-- O usuário vê apenas mecânicos da sua própria oficina
CREATE POLICY "mecanicos_oficina_propria" ON mecanicos
  USING (
    oficina_id = (
      SELECT oficina_id FROM public.mecanicos m2
      WHERE m2.auth_user_id = auth.uid()
        AND m2.id != mecanicos.id  -- evita self-reference total
      LIMIT 1
    )
    OR auth_user_id = auth.uid()  -- sempre pode ver seu próprio registro
  );

-- financeiro
CREATE POLICY "financeiro_oficina_propria" ON financeiro
  USING (oficina_id = get_oficina_id());

-- agendamentos
CREATE POLICY "agendamentos_oficina_propria" ON agendamentos
  USING (oficina_id = get_oficina_id());

-- pecas
CREATE POLICY "pecas_oficina_propria" ON pecas
  USING (oficina_id = get_oficina_id());

-- servicos
CREATE POLICY "servicos_oficina_propria" ON servicos
  USING (oficina_id = get_oficina_id());

-- fornecedores
CREATE POLICY "fornecedores_oficina_propria" ON fornecedores
  USING (oficina_id = get_oficina_id());

-- agente_logs
CREATE POLICY "agente_logs_oficina_propria" ON agente_logs
  USING (oficina_id = get_oficina_id());

-- oficinas (só lê a própria)
CREATE POLICY "oficinas_propria" ON oficinas
  USING (id = get_oficina_id());

-- cotacoes
CREATE POLICY "cotacoes_oficina_propria" ON cotacoes
  USING (oficina_id = get_oficina_id());

-- INSERT em mecanicos (necessário no cadastro de nova oficina)
CREATE POLICY "mecanicos_insert" ON mecanicos
  FOR INSERT WITH CHECK (auth_user_id = auth.uid());

-- UPDATE próprio registro
CREATE POLICY "mecanicos_update_proprio" ON mecanicos
  FOR UPDATE USING (auth_user_id = auth.uid());

-- INSERT em clientes e veiculos (necessário na criação de OS)
CREATE POLICY "clientes_insert" ON clientes
  FOR INSERT WITH CHECK (oficina_id = get_oficina_id());

CREATE POLICY "veiculos_insert" ON veiculos
  FOR INSERT WITH CHECK (oficina_id = get_oficina_id());

-- INSERT em ordens_servico
CREATE POLICY "os_insert" ON ordens_servico
  FOR INSERT WITH CHECK (oficina_id = get_oficina_id());

-- INSERT em oficinas (apenas no cadastro inicial — sem auth ainda)
CREATE POLICY "oficinas_insert" ON oficinas
  FOR INSERT WITH CHECK (true);

-- INSERT em os_itens
CREATE POLICY "os_itens_insert" ON os_itens
  FOR INSERT WITH CHECK (
    os_id IN (SELECT id FROM ordens_servico WHERE oficina_id = get_oficina_id())
  );

-- cotacao_respostas (via cotacao da oficina)
CREATE POLICY "cotacao_respostas_oficina_propria" ON cotacao_respostas
  USING (cotacao_id IN (
    SELECT id FROM cotacoes WHERE oficina_id = get_oficina_id()
  ));

-- ============================================================
-- MOVIMENTOS DE ESTOQUE
-- Registra toda entrada e saída de peças
-- ============================================================
CREATE TABLE movimentos_estoque (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  oficina_id UUID NOT NULL REFERENCES oficinas(id) ON DELETE CASCADE,
  peca_id UUID NOT NULL REFERENCES pecas(id) ON DELETE CASCADE,
  os_id UUID REFERENCES ordens_servico(id),
  tipo TEXT NOT NULL CHECK (tipo IN ('entrada', 'saida', 'ajuste')),
  quantidade NUMERIC(10,2) NOT NULL,
  estoque_anterior NUMERIC(10,2) NOT NULL,
  estoque_posterior NUMERIC(10,2) NOT NULL,
  motivo TEXT,
  criado_em TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE movimentos_estoque ENABLE ROW LEVEL SECURITY;

CREATE POLICY "movimentos_estoque_oficina_propria" ON movimentos_estoque
  USING (oficina_id = get_oficina_id());

CREATE POLICY "movimentos_estoque_insert" ON movimentos_estoque
  FOR INSERT WITH CHECK (oficina_id = get_oficina_id());
