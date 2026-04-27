"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard, ClipboardList, Users, Calendar,
  Package, DollarSign, Bot, Settings, Wrench, ChevronRight, BarChart2, LogOut
} from "lucide-react";
import { useAuth } from "@/providers/AuthProvider";
import { clsx } from "clsx";

const nav = [
  { label: "Dashboard",        href: "/",           icon: LayoutDashboard },
  { label: "Ordens de Serviço",href: "/os",          icon: ClipboardList },
  { label: "Clientes",         href: "/clientes",    icon: Users },
  { label: "Agenda",           href: "/agenda",      icon: Calendar },
  { label: "Estoque",          href: "/estoque",     icon: Package },
  { label: "Financeiro",       href: "/financeiro",  icon: DollarSign },
  { label: "Agentes IA",       href: "/agentes",     icon: Bot },
  { label: "Relatórios",       href: "/relatorios",  icon: BarChart2 },
];

export default function Sidebar() {
  const path = usePathname();
  const { signOut } = useAuth();

  return (
    <aside className="fixed left-0 top-0 h-screen w-56 bg-surface-card border-r border-surface-border flex flex-col z-40">
      {/* Logo */}
      <div className="p-4 border-b border-surface-border">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-brand rounded-lg flex items-center justify-center">
            <Wrench size={16} className="text-black" />
          </div>
          <div>
            <p className="font-bold text-sm text-white leading-none">MecanicaPro</p>
            <p className="text-xs text-slate-500 leading-none mt-0.5">v1.0 MVP</p>
          </div>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 p-3 space-y-0.5 overflow-y-auto">
        {nav.map(({ label, href, icon: Icon }) => {
          const active = path === href || (href !== "/" && path.startsWith(href));
          return (
            <Link
              key={href}
              href={href}
              className={clsx(
                "flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors group",
                active
                  ? "bg-brand text-black font-semibold"
                  : "text-slate-400 hover:text-white hover:bg-surface-hover"
              )}
            >
              <Icon size={16} />
              <span className="flex-1">{label}</span>
              {active && <ChevronRight size={12} />}
            </Link>
          );
        })}
      </nav>

      {/* Footer */}
      <div className="p-3 border-t border-surface-border">
        <Link
          href="/configuracoes"
          className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-slate-400 hover:text-white hover:bg-surface-hover transition-colors"
        >
          <Settings size={16} />
          <span>Configurações</span>
        </Link>
        <button
          onClick={signOut}
          className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-slate-500 hover:text-red-400 hover:bg-red-950/20 transition-colors"
        >
          <LogOut size={16} />
          <span>Sair</span>
        </button>
        <div className="mt-3 px-3 py-2 bg-green-950 border border-green-800 rounded-lg">
          <p className="text-xs text-green-400 font-medium">● 4 Agentes ativos</p>
          <p className="text-xs text-green-600 mt-0.5">Todos funcionando</p>
        </div>
      </div>
    </aside>
  );
}
