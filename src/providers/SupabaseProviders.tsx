"use client";

import { createContext, useContext, useState } from "react";
import { createClient, SupabaseClient } from "@supabase/supabase-js";

const supabaseUrl  = process.env.NEXT_PUBLIC_SUPABASE_URL  ?? "https://placeholder.supabase.co";
const supabaseAnon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "placeholder";

const SupabaseContext = createContext<SupabaseClient | null>(null);

/** Exportado como AMBOS os nomes para compatibilidade total */
export function SupabaseProvider({ children }: { children: React.ReactNode }) {
  const [client] = useState(() => createClient(supabaseUrl, supabaseAnon));
  return (
    <SupabaseContext.Provider value={client}>
      {children}
    </SupabaseContext.Provider>
  );
}

/** Alias — layout.tsx e outros podem importar qualquer um dos dois */
export const SupabaseProviders = SupabaseProvider;

export const useSupabase = (): SupabaseClient => {
  const ctx = useContext(SupabaseContext);
  if (!ctx) throw new Error("useSupabase deve ser usado dentro de SupabaseProvider");
  return ctx;
};
