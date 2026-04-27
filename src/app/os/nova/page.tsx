"use client";

import Sidebar from "@/components/layout/Sidebar";
import { useState, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { useRouter } from "next/navigation";
import { Search, Plus, Trash2, ChevronRight, Car, User, Wrench, CheckCircle, Loader2 } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useOficinaId } from "@/hooks/useOficinaId";

// ─── Tipos ───────────────────────────────────────────────────
interface ClienteBusca {
  id: string;
  nome: string;
  telefone: string | null;
  whatsapp: string | null;
  cpf_cnpj: string | null;
  veiculos: VeiculoBusca[];
}
interface VeiculoBusca {
  id: string;
  placa: string;
  modelo: string | null;
  marca: string | null;
  ano: number | null;
}
interface ItemOS {
  id: string;
  tipo: "peca" | "servico";
  descricao: string;
  quantidade: number;
  preco_unitario: number;
  peca_id?: string; // vinculado ao estoque
}

const SERVICOS_PADRAO = [
  { descricao: "Troca de óleo e filtro",        preco: 120.00 },
  { descricao: "Alinhamento e balanceamento",    preco: 150.00 },
  { descricao: "Revisão de freios",              preco: 200.00 },
  { descricao: "Troca de correia dentada",       preco: 350.00 },
  { descricao: "Diagnóstico eletrônico",         preco: 80.00  },
  { descricao: "Troca de velas",                 preco: 160.00 },
  { descricao: "Revisão de suspensão",           preco: 180.00 },
  { descricao: "Troca de pastilhas de freio",    preco: 220.00 },
];

const ETAPAS = ["Cliente", "Veículo", "Serviços", "Confirmar"];

export default function NovaOSPage() {
  const router = useRouter();
  const { oficinaId: oficina_id } = useOficinaId();
  const oficinaId = oficina_id; // alias
  const searchParams = useSearchParams();

  // Pré-preencher a partir da agenda (/os/nova?cliente_id=...&veiculo_id=...&servico=...)
  const clienteIdParam  = searchParams.get("cliente_id");
  const veiculoIdParam  = searchParams.get("veiculo_id");
  const servicoParam    = searchParams.get("servico");
  const [etapa, setEtapa] = useState(0);
  const [salvando, setSalvando] = useState(false);
  const [sucesso, setSucesso] = useState(false);

  // Etapa 1 — Cliente
  const [buscaCliente, setBuscaCliente] = useState("");
  const [buscando, setBuscando] = useState(false);
  const [clientesEncontrados, setClientesEncontrados] = useState<ClienteBusca[]>([]);
  const [clienteSelecionado, setClienteSelecionado] = useState<ClienteBusca | null>(null);
  const [novoCliente, setNovoCliente] = useState(false);
  const [nomeNovo, setNomeNovo] = useState("");
  const [telefoneNovo, setTelefoneNovo] = useState("");

  // Etapa 2 — Veículo
  const [veiculoSelecionado, setVeiculoSelecionado] = useState<VeiculoBusca | null>(null);
  const [novoVeiculo, setNovoVeiculo] = useState(false);
  const [placaNova, setPlacaNova] = useState("");
  const [marcaNova, setMarcaNova] = useState("");
  const [modeloNovo, setModeloNovo] = useState("");
  const [anoNovo, setAnoNovo] = useState("");
  const [kmEntrada, setKmEntrada] = useState("");

  // Etapa 3 — Problema e itens
  const [descricaoProblema, setDescricaoProblema] = useState("");
  const [itens, setItens] = useState<ItemOS[]>([]);
  const [descricaoItem, setDescricaoItem] = useState("");
  const [tipoItem, setTipoItem] = useState<"peca" | "servico">("servico");
  const [qtdItem, setQtdItem] = useState("1");
  const [precoItem, setPrecoItem] = useState("");
  const [dataPrevisao, setDataPrevisao] = useState("");

  const totalOS = itens.reduce((acc, i) => acc + i.quantidade * i.preco_unitario, 0);

  // ─── Pré-preencher dados vindos da agenda ────────────────────────────────────
  useEffect(() => {
    if (!oficina_id || !clienteIdParam) return;
    // Buscar cliente pelo ID
    supabase
      .from("clientes")
      .select("id, nome, telefone, whatsapp, cpf_cnpj, veiculos(id, placa, marca, modelo, ano)")
      .eq("id", clienteIdParam)
      .single()
      .then(({ data }) => {
        if (data) {
          setClienteSelecionado(data as unknown as ClienteBusca);
          setBuscaCliente(data.nome);
          if (veiculoIdParam) {
            const vei = (data.veiculos as VeiculoBusca[])?.find(v => v.id === veiculoIdParam);
            if (vei) setVeiculoSelecionado(vei);
          }
          if (servicoParam) setDescricaoProblema(decodeURIComponent(servicoParam));
          setEtapa(veiculoIdParam ? 2 : 1); // pular direto para serviços se tiver veículo
        }
      });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [oficina_id]);

  // ─── Busca de clientes real (Supabase) ────────────────────────────────────
  useEffect(() => {
    if (!buscaCliente.trim() || !oficinaId || clienteSelecionado) {
      setClientesEncontrados([]);
      return;
    }

    const timer = setTimeout(async () => {
      setBuscando(true);
      try {
        const term = buscaCliente.trim();
        const { data } = await supabase
          .from("clientes")
          .select("id, nome, telefone, whatsapp, cpf_cnpj, veiculos(id, placa, marca, modelo, ano)")
          .eq("oficina_id", oficinaId)
          .or(
            `nome.ilike.%${term}%,telefone.ilike.%${term}%,whatsapp.ilike.%${term}%,cpf_cnpj.ilike.%${term}%`
          )
          .limit(8);
        setClientesEncontrados((data as unknown as ClienteBusca[]) ?? []);
      } finally {
        setBuscando(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [buscaCliente, oficinaId, clienteSelecionado]);

  // ─── Helpers ─────────────────────────────────────────────────────────────
  function adicionarItem() {
    if (!descricaoItem || !precoItem) return;
    setItens((prev) => [
      ...prev,
      {
        id: Math.random().toString(36).slice(2),
        tipo: tipoItem,
        descricao: descricaoItem,
        quantidade: Number(qtdItem) || 1,
        preco_unitario: Number(precoItem) || 0,
      },
    ]);
    setDescricaoItem("");
    setPrecoItem("");
    setQtdItem("1");
  }

  function removerItem(id: string) {
    setItens((prev) => prev.filter((i) => i.id !== id));
  }

  function adicionarServicoPadrao(s: { descricao: string; preco: number }) {
    setItens((prev) => [
      ...prev,
      {
        id: Math.random().toString(36).slice(2),
        tipo: "servico",
        descricao: s.descricao,
        quantidade: 1,
        preco_unitario: s.preco,
      },
    ]);
  }

  async function salvarOS() {
    setSalvando(true);
    try {
      const res = await fetch("/api/os", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cliente_id: clienteSelecionado?.id ?? null,
          cliente_novo:
            !clienteSelecionado && novoCliente
              ? { nome: nomeNovo, telefone: telefoneNovo }
              : null,
          veiculo_id: veiculoSelecionado?.id ?? null,
          veiculo_novo:
            !veiculoSelecionado && (novoVeiculo || !clienteSelecionado)
              ? { placa: placaNova, marca: marcaNova, modelo: modeloNovo, ano: anoNovo }
              : null,
          km_entrada: kmEntrada,
          descricao_problema,
          data_previsao: dataPrevisao,
          itens,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setSucesso(true);
      setTimeout(() => router.push("/os"), 2000);
    } catch (err) {
      console.error(err);
      alert("Erro ao salvar OS. Verifique o console.");
    } finally {
      setSalvando(false);
    }
  }

  // ─── Tela de sucesso ──────────────────────────────────────────────────────
  if (sucesso) {
    return (
      <div className="flex min-h-screen">
        <Sidebar />
        <main className="flex-1 ml-56 flex items-center justify-center">
          <div className="text-center">
            <div className="w-16 h-16 bg-green-900 rounded-full flex items-center justify-center mx-auto mb-4">
              <CheckCircle size={32} className="text-green-400" />
            </div>
            <h2 className="text-xl font-bold text-white mb-2">OS criada com sucesso!</h2>
            <p className="text-slate-500 text-sm">Redirecionando para a lista...</p>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen">
      <Sidebar />
      <main className="flex-1 ml-56 p-6 max-w-3xl">

        {/* Header */}
        <div className="mb-6">
          <h1 className="text-xl font-bold text-white">Nova Ordem de Serviço</h1>
          <p className="text-sm text-slate-500">Preencha as etapas abaixo</p>
        </div>

        {/* Progress steps */}
        <div className="flex items-center gap-2 mb-8">
          {ETAPAS.map((label, i) => (
            <div key={i} className="flex items-center gap-2">
              <div className={`flex items-center gap-2 ${i <= etapa ? "opacity-100" : "opacity-40"}`}>
                <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-colors ${
                  i < etapa ? "bg-green-600 text-white"
                  : i === etapa ? "bg-brand text-black"
                  : "bg-surface-border text-slate-400"
                }`}>
                  {i < etapa ? "✓" : i + 1}
                </div>
                <span className={`text-sm ${i === etapa ? "text-white font-medium" : "text-slate-500"}`}>
                  {label}
                </span>
              </div>
              {i < ETAPAS.length - 1 && <ChevronRight size={14} className="text-slate-600 mx-1" />}
            </div>
          ))}
        </div>

        {/* ── ETAPA 1: CLIENTE ── */}
        {etapa === 0 && (
          <div className="card space-y-4">
            <div className="flex items-center gap-2 mb-2">
              <User size={16} className="text-brand" />
              <h2 className="font-semibold text-slate-200">Selecionar Cliente</h2>
            </div>

            {!novoCliente ? (
              <>
                <div className="relative">
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                  <input
                    className="input-dark w-full pl-9"
                    placeholder="Buscar por nome, telefone ou CPF/CNPJ..."
                    value={buscaCliente}
                    onChange={(e) => { setBuscaCliente(e.target.value); setClienteSelecionado(null); }}
                  />
                  {buscando && (
                    <Loader2 size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 animate-spin" />
                  )}
                </div>

                {buscaCliente && !clienteSelecionado && (
                  <div className="space-y-1">
                    {!buscando && clientesEncontrados.length === 0 && (
                      <p className="text-sm text-slate-500 py-2">Nenhum cliente encontrado para &quot;{buscaCliente}&quot;</p>
                    )}
                    {clientesEncontrados.map((c) => (
                      <button
                        key={c.id}
                        onClick={() => { setClienteSelecionado(c); setBuscaCliente(c.nome); }}
                        className="w-full text-left px-3 py-2.5 rounded-lg border bg-surface-hover border-surface-border text-slate-300 hover:border-slate-500 transition-colors"
                      >
                        <p className="text-sm font-medium">{c.nome}</p>
                        <p className="text-xs text-slate-500">
                          {c.telefone ?? c.whatsapp ?? "—"}
                          {c.cpf_cnpj && ` · ${c.cpf_cnpj}`}
                          {` · ${c.veiculos?.length ?? 0} veículo(s)`}
                        </p>
                      </button>
                    ))}
                  </div>
                )}

                {clienteSelecionado && (
                  <div className="px-3 py-2.5 rounded-lg border bg-brand/10 border-brand text-white">
                    <p className="text-sm font-medium">{clienteSelecionado.nome}</p>
                    <p className="text-xs text-slate-400">{clienteSelecionado.telefone ?? clienteSelecionado.whatsapp}</p>
                  </div>
                )}

                <button
                  onClick={() => setNovoCliente(true)}
                  className="flex items-center gap-2 text-sm text-brand hover:text-brand-dark transition-colors"
                >
                  <Plus size={14} />
                  Cadastrar novo cliente
                </button>
              </>
            ) : (
              <>
                <div className="space-y-3">
                  <input className="input-dark w-full" placeholder="Nome completo *"
                    value={nomeNovo} onChange={(e) => setNomeNovo(e.target.value)} />
                  <input className="input-dark w-full" placeholder="WhatsApp / Telefone *"
                    value={telefoneNovo} onChange={(e) => setTelefoneNovo(e.target.value)} />
                </div>
                <button onClick={() => setNovoCliente(false)} className="text-sm text-slate-500 hover:text-slate-300">
                  ← Voltar para busca
                </button>
              </>
            )}

            <div className="pt-2 flex justify-end">
              <button
                className="btn-primary"
                disabled={!clienteSelecionado && !(novoCliente && nomeNovo && telefoneNovo)}
                onClick={() => setEtapa(1)}
              >
                Próximo →
              </button>
            </div>
          </div>
        )}

        {/* ── ETAPA 2: VEÍCULO ── */}
        {etapa === 1 && (
          <div className="card space-y-4">
            <div className="flex items-center gap-2 mb-2">
              <Car size={16} className="text-brand" />
              <h2 className="font-semibold text-slate-200">Selecionar Veículo</h2>
            </div>

            <div className="bg-surface-hover rounded-lg px-3 py-2 text-sm text-slate-400 mb-2">
              Cliente: <span className="text-white font-medium">{clienteSelecionado?.nome ?? nomeNovo}</span>
            </div>

            {!novoVeiculo && (clienteSelecionado?.veiculos?.length ?? 0) > 0 ? (
              <>
                <div className="space-y-2">
                  {clienteSelecionado!.veiculos.map((v) => (
                    <button
                      key={v.id}
                      onClick={() => setVeiculoSelecionado(v)}
                      className={`w-full text-left px-3 py-3 rounded-lg border transition-colors ${
                        veiculoSelecionado?.id === v.id
                          ? "bg-brand/20 border-brand"
                          : "bg-surface-hover border-surface-border hover:border-slate-500"
                      }`}
                    >
                      <p className="text-sm font-medium text-white">{v.marca} {v.modelo} {v.ano}</p>
                      <p className="text-xs text-slate-500">Placa: {v.placa}</p>
                    </button>
                  ))}
                </div>
                <button
                  onClick={() => setNovoVeiculo(true)}
                  className="flex items-center gap-2 text-sm text-brand hover:text-brand-dark transition-colors"
                >
                  <Plus size={14} />
                  Adicionar outro veículo
                </button>
              </>
            ) : (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <input className="input-dark" placeholder="Placa *" value={placaNova}
                    onChange={(e) => setPlacaNova(e.target.value.toUpperCase())} />
                  <input className="input-dark" placeholder="Marca *" value={marcaNova}
                    onChange={(e) => setMarcaNova(e.target.value)} />
                  <input className="input-dark" placeholder="Modelo *" value={modeloNovo}
                    onChange={(e) => setModeloNovo(e.target.value)} />
                  <input className="input-dark" placeholder="Ano *" value={anoNovo}
                    onChange={(e) => setAnoNovo(e.target.value)} />
                </div>
                {(clienteSelecionado?.veiculos?.length ?? 0) > 0 && (
                  <button onClick={() => setNovoVeiculo(false)} className="text-sm text-slate-500 hover:text-slate-300">
                    ← Ver veículos cadastrados
                  </button>
                )}
              </div>
            )}

            <div className="space-y-2">
              <label className="text-xs text-slate-500">KM na entrada</label>
              <input className="input-dark w-full" placeholder="Ex: 45000" type="number"
                value={kmEntrada} onChange={(e) => setKmEntrada(e.target.value)} />
            </div>

            <div className="pt-2 flex justify-between">
              <button className="btn-secondary" onClick={() => setEtapa(0)}>← Voltar</button>
              <button
                className="btn-primary"
                disabled={!veiculoSelecionado && !(novoVeiculo || !clienteSelecionado) || (novoVeiculo && !placaNova)}
                onClick={() => setEtapa(2)}
              >
                Próximo →
              </button>
            </div>
          </div>
        )}

        {/* ── ETAPA 3: SERVIÇOS ── */}
        {etapa === 2 && (
          <div className="space-y-4">
            <div className="card space-y-4">
              <div className="flex items-center gap-2">
                <Wrench size={16} className="text-brand" />
                <h2 className="font-semibold text-slate-200">Problema e Serviços</h2>
              </div>

              <div>
                <label className="text-xs text-slate-500 mb-1 block">Descrição do problema *</label>
                <textarea
                  className="input-dark w-full resize-none"
                  rows={3}
                  placeholder="Descreva o que o cliente relatou..."
                  value={descricaoProblema}
                  onChange={(e) => setDescricaoProblema(e.target.value)}
                />
              </div>

              <div>
                <label className="text-xs text-slate-500 mb-1 block">Previsão de entrega</label>
                <input type="datetime-local" className="input-dark w-full" value={dataPrevisao}
                  onChange={(e) => setDataPrevisao(e.target.value)} />
              </div>
            </div>

            {/* Serviços rápidos */}
            <div className="card">
              <h3 className="text-sm font-semibold text-slate-300 mb-3">Serviços frequentes</h3>
              <div className="flex flex-wrap gap-2">
                {SERVICOS_PADRAO.map((s) => (
                  <button
                    key={s.descricao}
                    onClick={() => adicionarServicoPadrao(s)}
                    className="px-3 py-1.5 bg-surface-hover border border-surface-border hover:border-brand text-xs text-slate-300 hover:text-white rounded-lg transition-colors"
                  >
                    + {s.descricao}
                  </button>
                ))}
              </div>
            </div>

            {/* Adicionar item manual */}
            <div className="card">
              <h3 className="text-sm font-semibold text-slate-300 mb-3">Adicionar peça ou serviço</h3>
              <div className="flex gap-2 mb-3">
                {(["servico", "peca"] as const).map((tipo) => (
                  <button
                    key={tipo}
                    onClick={() => setTipoItem(tipo)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                      tipoItem === tipo ? "bg-brand text-black border-brand" : "bg-surface-card border-surface-border text-slate-400"
                    }`}
                  >
                    {tipo === "servico" ? "Serviço" : "Peça"}
                  </button>
                ))}
              </div>
              <div className="flex gap-2">
                <input className="input-dark flex-1" placeholder="Descrição"
                  value={descricaoItem} onChange={(e) => setDescricaoItem(e.target.value)} />
                <input className="input-dark w-16" placeholder="Qtd" type="number" min="1"
                  value={qtdItem} onChange={(e) => setQtdItem(e.target.value)} />
                <input className="input-dark w-28" placeholder="R$ preço" type="number"
                  value={precoItem} onChange={(e) => setPrecoItem(e.target.value)} />
                <button onClick={adicionarItem} className="btn-primary px-3">
                  <Plus size={16} />
                </button>
              </div>
            </div>

            {/* Lista de itens */}
            {itens.length > 0 && (
              <div className="card">
                <h3 className="text-sm font-semibold text-slate-300 mb-3">Itens da OS</h3>
                <div className="space-y-2">
                  {itens.map((item) => (
                    <div key={item.id} className="flex items-center justify-between py-2 border-b border-surface-border last:border-0">
                      <div className="flex items-center gap-3">
                        <span className={`px-2 py-0.5 rounded text-xs ${item.tipo === "servico" ? "bg-blue-900 text-blue-300" : "bg-amber-900 text-amber-300"}`}>
                          {item.tipo === "servico" ? "Serviço" : "Peça"}
                        </span>
                        <span className="text-sm text-slate-200">{item.descricao}</span>
                        <span className="text-xs text-slate-500">x{item.quantidade}</span>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-sm font-semibold text-green-400">
                          R$ {(item.quantidade * item.preco_unitario).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                        </span>
                        <button onClick={() => removerItem(item.id)} className="text-slate-600 hover:text-red-400 transition-colors">
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  ))}
                  <div className="flex justify-between pt-2">
                    <span className="text-sm font-semibold text-slate-300">Total estimado</span>
                    <span className="text-base font-bold text-green-400">
                      R$ {totalOS.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                    </span>
                  </div>
                </div>
              </div>
            )}

            <div className="flex justify-between">
              <button className="btn-secondary" onClick={() => setEtapa(1)}>← Voltar</button>
              <button className="btn-primary" disabled={!descricaoProblema} onClick={() => setEtapa(3)}>
                Revisar OS →
              </button>
            </div>
          </div>
        )}

        {/* ── ETAPA 4: CONFIRMAR ── */}
        {etapa === 3 && (
          <div className="space-y-4">
            <div className="card">
              <h2 className="font-semibold text-slate-200 mb-4">Revisão da OS</h2>
              <div className="space-y-3">
                <div className="flex justify-between py-2 border-b border-surface-border">
                  <span className="text-sm text-slate-500">Cliente</span>
                  <span className="text-sm text-white font-medium">{clienteSelecionado?.nome ?? nomeNovo}</span>
                </div>
                <div className="flex justify-between py-2 border-b border-surface-border">
                  <span className="text-sm text-slate-500">Veículo</span>
                  <span className="text-sm text-white">
                    {veiculoSelecionado
                      ? `${veiculoSelecionado.marca ?? ""} ${veiculoSelecionado.modelo ?? ""} · ${veiculoSelecionado.placa}`
                      : `${marcaNova} ${modeloNovo} · ${placaNova}`}
                  </span>
                </div>
                {kmEntrada && (
                  <div className="flex justify-between py-2 border-b border-surface-border">
                    <span className="text-sm text-slate-500">KM entrada</span>
                    <span className="text-sm text-white">{Number(kmEntrada).toLocaleString("pt-BR")} km</span>
                  </div>
                )}
                <div className="py-2 border-b border-surface-border">
                  <span className="text-sm text-slate-500 block mb-1">Problema</span>
                  <span className="text-sm text-white">{descricaoProblema}</span>
                </div>
                <div className="py-2 border-b border-surface-border">
                  <span className="text-sm text-slate-500 block mb-2">Itens ({itens.length})</span>
                  {itens.length === 0 ? (
                    <span className="text-sm text-slate-600">Nenhum item adicionado</span>
                  ) : (
                    itens.map((item) => (
                      <div key={item.id} className="flex justify-between text-sm mb-1">
                        <span className="text-slate-300">{item.descricao} x{item.quantidade}</span>
                        <span className="text-green-400">
                          R$ {(item.quantidade * item.preco_unitario).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                        </span>
                      </div>
                    ))
                  )}
                </div>
                <div className="flex justify-between py-2">
                  <span className="font-semibold text-white">Total da OS</span>
                  <span className="text-lg font-bold text-green-400">
                    R$ {totalOS.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex justify-between">
              <button className="btn-secondary" onClick={() => setEtapa(2)}>← Voltar</button>
              <button
                className="btn-primary flex items-center gap-2 px-6"
                onClick={salvarOS}
                disabled={salvando}
              >
                {salvando ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    Salvando...
                  </>
                ) : "✓ Criar OS"}
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
