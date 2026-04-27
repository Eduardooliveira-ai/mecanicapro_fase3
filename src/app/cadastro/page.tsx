"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { Wrench, Loader2, CheckCircle } from "lucide-react";

export default function CadastroPage() {
  const router = useRouter();
  const [passo, setPasso] = useState(1);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState("");

  // Dados da oficina
  const [nomeOficina, setNomeOficina] = useState("");
  const [cnpj, setCnpj] = useState("");
  const [cidade, setCidade] = useState("");
  const [telefone, setTelefone] = useState("");

  function formatarCNPJ(valor: string) {
    const nums = valor.replace(/\D/g, "").slice(0, 14);
    return nums
      .replace(/^(\d{2})(\d)/, "$1.$2")
      .replace(/^(\d{2})\.(\d{3})(\d)/, "$1.$2.$3")
      .replace(/\.(\d{3})(\d)/, ".$1/$2")
      .replace(/(\d{4})(\d)/, "$1-$2");
  }

  // Dados do usuário
  const [nomeUsuario, setNomeUsuario] = useState("");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");

  async function cadastrar(e: React.FormEvent) {
    e.preventDefault();
    setErro("");
    setCarregando(true);

    try {
      // 1. Criar usuário no Supabase Auth
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email,
        password: senha,
      });

      // Se e-mail já existe, tenta fazer login direto
      let userId = authData?.user?.id;
      if (authError || !userId) {
        const { data: loginData, error: loginError } = await supabase.auth.signInWithPassword({
          email, password: senha,
        });
        if (loginError || !loginData.user) {
          throw new Error("Erro ao criar usuário. Tente um e-mail diferente.");
        }
        userId = loginData.user.id;
      }

      // 2. Criar oficina
      const { data: oficina, error: oficErr } = await supabase
        .from("oficinas")
        .insert({ nome: nomeOficina, cnpj, cidade, telefone, ativo: true })
        .select()
        .single();

      if (oficErr) throw new Error("Erro ao criar oficina: " + oficErr.message);

      // 3. Criar mecânico/gestor vinculado
      const { error: mecErr } = await supabase.from("mecanicos").insert({
        oficina_id: oficina.id,
        auth_user_id: userId,
        nome: nomeUsuario,
        cargo: "gestor",
      });

      if (mecErr) throw new Error("Erro ao criar gestor: " + mecErr.message);

      setPasso(3); // sucesso
    } catch (err: unknown) {
      setErro(err instanceof Error ? err.message : "Erro ao criar conta. Tente novamente.");
      setCarregando(false);
    }
  }

  if (passo === 3) {
    return (
      <div className="min-h-screen bg-surface flex items-center justify-center p-4">
        <div className="text-center max-w-sm">
          <div className="w-16 h-16 bg-green-900 rounded-full flex items-center justify-center mx-auto mb-4">
            <CheckCircle size={32} className="text-green-400"/>
          </div>
          <h2 className="text-xl font-bold text-white mb-2">Conta criada!</h2>
          <p className="text-sm text-slate-400 mb-6">
            Confirme seu e-mail para ativar o acesso, depois faça login.
          </p>
          <button onClick={() => router.push("/login")} className="btn-primary px-8">
            Ir para o Login
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-surface flex items-center justify-center p-4">
      <div className="w-full max-w-sm">

        <div className="flex flex-col items-center mb-8">
          <div className="w-14 h-14 bg-brand rounded-2xl flex items-center justify-center mb-4">
            <Wrench size={28} className="text-black"/>
          </div>
          <h1 className="text-2xl font-bold text-white">Criar conta</h1>
          <p className="text-sm text-slate-500 mt-1">Configure sua oficina em 2 passos</p>
        </div>

        {/* Indicador de passos */}
        <div className="flex items-center justify-center gap-2 mb-6">
          {[1, 2].map(i => (
            <div key={i} className="flex items-center gap-2">
              <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold ${
                i < passo ? "bg-green-600 text-white"
                : i === passo ? "bg-brand text-black"
                : "bg-surface-border text-slate-500"
              }`}>
                {i < passo ? "✓" : i}
              </div>
              {i < 2 && <div className={`w-8 h-0.5 ${i < passo ? "bg-green-600" : "bg-surface-border"}`}/>}
            </div>
          ))}
        </div>

        <div className="card p-6">
          <form onSubmit={passo === 1 ? (e) => { e.preventDefault(); setPasso(2); } : cadastrar}
            className="space-y-4">

            {passo === 1 && (
              <>
                <h2 className="text-sm font-semibold text-slate-300 mb-3">Dados da Oficina</h2>
                <div>
                  <label className="text-xs text-slate-400 mb-1.5 block">Nome da oficina *</label>
                  <input className="input-dark w-full" placeholder="Ex: Oficina do João"
                    value={nomeOficina} onChange={e => setNomeOficina(e.target.value)} required/>
                </div>
                <div>
                  <label className="text-xs text-slate-400 mb-1.5 block">CNPJ *</label>
                  <input className="input-dark w-full font-mono tracking-widest" placeholder="00.000.000/0000-00"
                    value={cnpj} onChange={e => setCnpj(formatarCNPJ(e.target.value))} maxLength={18} required/>
                </div>
                <div>
                  <label className="text-xs text-slate-400 mb-1.5 block">Cidade *</label>
                  <input className="input-dark w-full" placeholder="Ex: Porto Alegre"
                    value={cidade} onChange={e => setCidade(e.target.value)} required/>
                </div>
                <div>
                  <label className="text-xs text-slate-400 mb-1.5 block">Telefone / WhatsApp</label>
                  <input className="input-dark w-full" placeholder="(51) 99999-0000"
                    value={telefone} onChange={e => setTelefone(e.target.value)}/>
                </div>
                <button type="submit" disabled={!nomeOficina || !cnpj || !cidade}
                  className="btn-primary w-full py-2.5 mt-2">
                  Próximo →
                </button>
              </>
            )}

            {passo === 2 && (
              <>
                <h2 className="text-sm font-semibold text-slate-300 mb-3">Dados do Gestor</h2>
                <div>
                  <label className="text-xs text-slate-400 mb-1.5 block">Seu nome *</label>
                  <input className="input-dark w-full" placeholder="Ex: João Silva"
                    value={nomeUsuario} onChange={e => setNomeUsuario(e.target.value)} required/>
                </div>
                <div>
                  <label className="text-xs text-slate-400 mb-1.5 block">E-mail *</label>
                  <input type="email" className="input-dark w-full" placeholder="seu@email.com"
                    value={email} onChange={e => setEmail(e.target.value)} required/>
                </div>
                <div>
                  <label className="text-xs text-slate-400 mb-1.5 block">Senha *</label>
                  <input type="password" className="input-dark w-full" placeholder="Mínimo 6 caracteres"
                    value={senha} onChange={e => setSenha(e.target.value)} required minLength={6}/>
                </div>

                {erro && (
                  <div className="bg-red-950 border border-red-800 rounded-lg px-3 py-2">
                    <p className="text-xs text-red-400">{erro}</p>
                  </div>
                )}

                <div className="flex gap-3 mt-2">
                  <button type="button" onClick={() => setPasso(1)} className="btn-secondary flex-1 py-2.5">
                    ← Voltar
                  </button>
                  <button type="submit" disabled={carregando || !nomeUsuario || !email || !senha}
                    className="btn-primary flex-1 py-2.5 flex items-center justify-center gap-2">
                    {carregando ? <><Loader2 size={14} className="animate-spin"/> Criando...</> : "Criar conta"}
                  </button>
                </div>
              </>
            )}
          </form>
        </div>

        <p className="text-center text-xs text-slate-600 mt-4">
          Já tem conta?{" "}
          <button onClick={() => router.push("/login")} className="text-brand hover:text-brand-dark">
            Fazer login
          </button>
        </p>
      </div>
    </div>
  );
}
