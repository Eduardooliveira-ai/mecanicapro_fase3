import { describe, it, expect } from "vitest";

// Testar lógica de dias para vencer
function diasParaVencer(vencimento: string): number {
  const hoje = new Date();
  hoje.setHours(0, 0, 0, 0);
  const v = new Date(vencimento + "T12:00:00");
  return Math.round((v.getTime() - hoje.getTime()) / (1000 * 60 * 60 * 24));
}

function badgeVencimento(pago: boolean, vencimento: string) {
  if (pago) return "Pago";
  const dias = diasParaVencer(vencimento);
  if (dias < 0)   return `Vencido há ${Math.abs(dias)}d`;
  if (dias === 0)  return "Vence hoje";
  if (dias <= 3)   return `${dias}d`;
  return `${dias}d`;
}

describe("badgeVencimento", () => {
  it("deve retornar 'Pago' para contas pagas", () => {
    expect(badgeVencimento(true, "2020-01-01")).toBe("Pago");
  });

  it("deve retornar 'Vence hoje' para vencimento hoje", () => {
    const hoje = new Date().toISOString().split("T")[0];
    expect(badgeVencimento(false, hoje)).toBe("Vence hoje");
  });
});

// Testar categorização de transações bancárias
function categorizar(descricao: string): string {
  const d = descricao.toLowerCase();
  if (d.includes("pix") || d.includes("os #")) return "OS";
  if (d.includes("luz") || d.includes("energia") || d.includes("aluguel")) return "Fixo";
  if (d.includes("distribuidora") || d.includes("autopratense")) return "Fornecedor";
  if (d.includes("salario") || d.includes("salário")) return "Salário";
  return "Outros";
}

describe("categorizar transação bancária", () => {
  it("deve categorizar PIX como OS", () => { expect(categorizar("PIX OS #1042")).toBe("OS"); });
  it("deve categorizar energia como Fixo", () => { expect(categorizar("ENERGIA ELETRICA")).toBe("Fixo"); });
  it("deve categorizar fornecedor corretamente", () => { expect(categorizar("Autopratense Pecas")).toBe("Fornecedor"); });
  it("deve categorizar como Outros se não reconhecer", () => { expect(categorizar("xyzabc")).toBe("Outros"); });
});
