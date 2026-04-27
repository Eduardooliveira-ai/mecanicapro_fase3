import { describe, it, expect } from "vitest";
import { statusTemNotificacao } from "@/lib/notificacoes";
import type { OSStatus } from "@/lib/notificacoes";

describe("statusTemNotificacao", () => {
  it("deve retornar true para status com template", () => {
    const statusComNotificacao: OSStatus[] = ["aprovada", "em_andamento", "concluida", "faturada", "cancelada"];
    statusComNotificacao.forEach(s => {
      expect(statusTemNotificacao(s)).toBe(true);
    });
  });

  it("deve retornar false para orcamento", () => {
    expect(statusTemNotificacao("orcamento")).toBe(false);
  });
});
