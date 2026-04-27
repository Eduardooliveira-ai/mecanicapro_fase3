# MecanicaPro 🔧

**O sistema que nenhuma oficina já viu.**  
SaaS completo para oficinas mecânicas com 4 Agentes de Inteligência Artificial.

---

## 🚀 Como rodar (Fase 1 — MVP)

### 1. Instalar dependências

```bash
npm install
```

### 2. Configurar variáveis de ambiente

```bash
cp .env.local.example .env.local
```

Edite o `.env.local` e preencha:

| Variável | Onde obter |
|----------|-----------|
| `NEXT_PUBLIC_SUPABASE_URL` | [supabase.com](https://supabase.com) → seu projeto → Settings → API |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Mesmo lugar |
| `ANTHROPIC_API_KEY` | [console.anthropic.com](https://console.anthropic.com) |
| `EVOLUTION_API_URL` | Sua instância Evolution API (WhatsApp) |
| `EVOLUTION_API_KEY` | Gerado na Evolution API |

### 3. Criar o banco de dados

1. Acesse seu projeto no [Supabase Dashboard](https://supabase.com)
2. Vá em **SQL Editor**
3. Cole e execute o conteúdo de `supabase/schema.sql`

### 4. Rodar o projeto

```bash
npm run dev
```

Acesse: **http://localhost:3000**

---

## 📁 Estrutura do projeto

```
mecanicapro/
├── src/
│   ├── app/
│   │   ├── page.tsx              # Dashboard principal
│   │   ├── os/page.tsx           # Ordens de Serviço
│   │   ├── clientes/page.tsx     # CRM de Clientes
│   │   ├── agenda/               # Agenda (Fase 2)
│   │   ├── estoque/              # Estoque (Fase 2)
│   │   ├── financeiro/           # Financeiro (Fase 2)
│   │   ├── agentes/page.tsx      # Monitor dos Agentes de IA
│   │   └── api/
│   │       ├── whatsapp/webhook/ # Webhook da Evolution API
│   │       └── diagnostico/      # API de diagnóstico por IA
│   ├── components/
│   │   └── layout/Sidebar.tsx    # Navegação lateral
│   └── lib/
│       ├── supabase.ts           # Client e tipos do banco
│       └── agentes.ts            # Lógica dos 4 Agentes de IA
├── supabase/
│   └── schema.sql                # Schema completo do banco
└── .env.local.example            # Template de variáveis
```

---

## 🤖 Os 4 Agentes de IA

| Agente | Função | Arquivo |
|--------|--------|---------|
| **Vendas** | Atende WhatsApp, gera OS, cobra PIX | `src/lib/agentes.ts` → `agenteVendas()` |
| **Compras** | Cota fornecedores, faz pedidos | `src/lib/agentes.ts` → `agenteCompras()` |
| **Financeiro** | Lê boletos, emite NF-e, concilia | `src/lib/agentes.ts` → `agenteLerBoleto()` |
| **Orquestrador** | Coordena os outros 3 | `src/lib/agentes.ts` → `agenteOrquestrador()` |

---

## 📡 Configurar o WhatsApp (Evolution API)

1. Suba a Evolution API (Docker recomendado):
   ```bash
   docker run -d -p 8080:8080 atendai/evolution-api:latest
   ```

2. Crie uma instância chamada `mecanicapro`

3. Configure o webhook para:
   ```
   POST http://seu-servidor/api/whatsapp/webhook
   ```

4. Escaneie o QR Code com o WhatsApp da oficina

---

## 📋 Fase 1 — MVP (implementado)

- [x] Dashboard com métricas em tempo real
- [x] Monitor de baias da oficina
- [x] Lista de Ordens de Serviço com filtros
- [x] CRM de clientes com score de fidelidade
- [x] Monitor dos 4 Agentes de IA
- [x] Webhook WhatsApp → Agente de Vendas
- [x] API de diagnóstico assistido por IA
- [x] Schema completo do banco de dados

## 🔜 Fase 2 (próximo)

- [ ] Módulo de Estoque completo
- [ ] Financeiro + Boletos via OCR
- [ ] Agente Financeiro (NF-e + SEFAZ)
- [ ] Conciliação bancária (Open Banking)
- [ ] Checklist digital com fotos
- [ ] DRE automático

---

**MecanicaPro v1.0 MVP — Abril 2026**

---

## ⚙️ Configuração inicial obrigatória

### Supabase Auth — Desabilitar confirmação de e-mail (desenvolvimento)
1. Supabase Dashboard → Authentication → Providers → Email
2. Desmarque "Confirm email" para testes em dev
3. Em produção: manter ativado e configurar o template de e-mail

### Supabase Storage — Criar bucket de fotos
```sql
-- No SQL Editor do Supabase:
INSERT INTO storage.buckets (id, name, public)
VALUES ('os-fotos', 'os-fotos', true);

CREATE POLICY "fotos_publicas" ON storage.objects
  FOR SELECT USING (bucket_id = 'os-fotos');

CREATE POLICY "fotos_upload_auth" ON storage.objects
  FOR INSERT WITH CHECK (bucket_id = 'os-fotos' AND auth.role() = 'authenticated');

CREATE POLICY "fotos_delete_auth" ON storage.objects
  FOR DELETE USING (bucket_id = 'os-fotos' AND auth.role() = 'authenticated');
```

### NFe.io (NF-e fiscal real)
1. Crie conta em https://nfe.io
2. Cadastre sua empresa com CNPJ, inscrição municipal e CSC
3. Gere a API Key e o Company ID
4. Adicione ao `.env.local`: `NFEIO_API_KEY` e `NFEIO_COMPANY_ID`

### Evolution API (WhatsApp)
```bash
docker run -d -p 8080:8080 \
  -e AUTHENTICATION_API_KEY=sua_chave \
  atendai/evolution-api:latest
```
Após subir, crie a instância `mecanicapro` e configure o webhook:
`POST https://seu-dominio.com/api/whatsapp/webhook`

### Deploy Vercel
```bash
npm i -g vercel
vercel --prod
```
Configure as variáveis de ambiente no painel da Vercel.
