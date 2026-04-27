"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

export function useOficinaId() {
  const [oficinaId, setOficinaId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (!user) {
          if (active) {
            setOficinaId(null);
            setLoading(false);
          }
          return;
        }

        const { data: mecanico } = await supabase
          .from("mecanicos")
          .select("oficina_id")
          .eq("auth_user_id", user.id)
          .maybeSingle();

        if (active) {
          setOficinaId(mecanico?.oficina_id ?? null);
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    load();

    return () => {
      active = false;
    };
  }, []);

  return { oficinaId, loading };
}
