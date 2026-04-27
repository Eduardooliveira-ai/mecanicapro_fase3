"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { Wrench, Eye, EyeOff, Loader2 } from "lucide-react";

function formatarCNPJ(valor: string) {
  const nums = valor.replace(/\D/g, "").slice(0, 14);
  return nums
    .replace(/^(\d{2})(\d)/, "$1.$2")
    .replace(/^(\d{2})\.(\d{3})(\d)/, "$1.$2.$3")
    .replace(/\.(\d{3})(\d)/, ".$1/$2")
    .replace(/(\d{4})(\d)/, "$1-$2");
}

export default function LoginPage() {
  const router = useRouter();
  const [cnpj, setCnpj] = useState("");
  const [senha, setSenha] = useState("");
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState("");

  async function entrar(e: React.FormEvent) {
    e.preventDefault();
    setErro("");
    setCarregando(true);

    try {
      const cnpjNumerico = cnpj.replace(/\D/g, "");

      // 1. Buscar oficina pelo CNPJ
      const { data: oficina } = await supabase
        .from("oficinas")
        .select("id")
        .eq("cnpj", cnpj)
        .maybeSingle();

      if (!oficina) {
        setErro("CNPJ não encontrado. Verifique ou crie sua conta.");
        return;
      }

      // 2. Buscar o gestor da oficina
      const { data: mecanico } = await supabase
        .from("mecanicos")
        .select("auth_user_id")
        .eq("oficina_id", oficina.id)
        .eq("cargo", "gestor")
        .maybeSingle();

      if (!mecanico?.auth_user_id) {
        setErro("Gestor não encontrado. Refaça o cadastro.");
        return;
      }

      // 3. Buscar e-mail via rota server-side (service role)
      const emailRes = await fetch("/api/auth/email-por-cnpj", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ user_id: mecanico.auth_user_id }),
      });
      const emailData = await emailRes.json();

      if (!emailRes.ok || !emailData.email) {
        setErro("Não foi possível recuperar as credenciais. Tente novamente.");
        return;
      }

      // 4. Login com e-mail + senha
      const { error } = await supabase.auth.signInWithPassword({
        email: emailData.email,
        password: senha,
      });

      if (error) {
        setErro("Senha incorreta. Tente novamente.");
        return;
      }

      router.push("/");
      router.refresh();
    } catch {
      setErro("Erro ao fazer login. Tente novamente.");
    } finally {
      setCarregando(false);
    }
  }

  return (
    <div className="min-h-screen bg-surface flex items-center justify-center p-4">
      <div className="w-full max-w-sm">
        <div className="flex flex-col items-center mb-8">
          <div className="w-14 h-14 bg-brand rounded-2xl flex items-center justify-center mb-4 shadow-lg shadow-brand/20">
            <Wrench size={28} className="text-black" />
          </div>
          <h1 className="text-2xl font-bold text-white">MecanicaPro</h1>
          <p className="text-sm text-slate-500 mt-1">Acesse com o CNPJ da sua oficina</p>
        </div>

        <div className="card p-6">
          <form onSubmit={entrar} className="space-y-4">
            <div>
              <label className="text-xs text-slate-400 mb-1.5 block font-medium">CNPJ da oficina</label>
              <input
                type="text"
                className="input-dark w-full tracking-widest font-mono"
                placeholder="00.000.000/0000-00"
                value={cnpj}
                onChange={e => setCnpj(formatarCNPJ(e.target.value))}
                maxLength={18}
                autoComplete="username"
                required
              />
            </div>

            <div>
              <label className="text-xs text-slate-400 mb-1.5 block font-medium">Senha</label>
              <div className="relative">
                <input
                  type={mostrarSenha ? "text" : "password"}
                  className="input-dark w-full pr-10"
                  placeholder="••••••••"
                  value={senha}
                  onChange={e => setSenha(e.target.value)}
                  autoComplete="current-password"
                  required
                />
                <button
                  type="button"
                  onClick={() => setMostrarSenha(!mostrarSenha)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 transition-colors"
                >
                  {mostrarSenha ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>

            {erro && (
              <div className="bg-red-950 border border-red-800 rounded-lg px-3 py-2">
                <p className="text-xs text-red-400">{erro}</p>
              </div>
            )}

            <button
              type="submit"
              disabled={carregando}
              className="btn-primary w-full flex items-center justify-center gap-2 py-2.5 mt-2"
            >
              {carregando
                ? <><Loader2 size={16} className="animate-spin" /> Entrando...</>
                : "Entrar"}
            </button>
          </form>

          <div className="mt-4 pt-4 border-t border-surface-border text-center">
            <p className="text-xs text-slate-500">
              Primeira vez?{" "}
              <button
                onClick={() => router.push("/cadastro")}
                className="text-brand hover:text-brand-dark transition-colors"
              >
                Criar conta da oficina
              </button>
            </p>
          </div>
        </div>

        <p className="text-center text-xs text-slate-600 mt-6">MecanicaPro v1.0</p>
      </div>
    </div>
  );
}
