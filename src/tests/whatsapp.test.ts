import { describe, it, expect, vi, beforeEach } from "vitest";
import { enviarWhatsApp } from "@/lib/whatsapp";

// Mock fetch global
const fetchMock = vi.fn();
global.fetch = fetchMock;

beforeEach(() => {
  fetchMock.mockReset();
  process.env.EVOLUTION_API_URL = "http://localhost:8080";
  process.env.EVOLUTION_API_KEY = "test-key";
});

describe("enviarWhatsApp", () => {
  it("deve retornar erro se Evolution API não configurada", async () => {
    delete process.env.EVOLUTION_API_URL;
    const r = await enviarWhatsApp("5551999990000", "Olá");
    expect(r.sucesso).toBe(false);
    expect(r.erro).toContain("não configurad");
  });

  it("deve retornar erro se telefone inválido", async () => {
    const r = await enviarWhatsApp("123", "Olá");
    expect(r.sucesso).toBe(false);
    expect(r.erro).toContain("inválido");
  });

  it("deve retornar sucesso quando API responde OK", async () => {
    fetchMock.mockResolvedValueOnce({ ok: true, json: async () => ({}) } as Response);
    const r = await enviarWhatsApp("5551999990000", "Teste de mensagem");
    expect(r.sucesso).toBe(true);
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("/message/sendText/mecanicapro"),
      expect.objectContaining({ method: "POST" })
    );
  });

  it("deve sanitizar telefone removendo caracteres não numéricos", async () => {
    fetchMock.mockResolvedValueOnce({ ok: true, json: async () => ({}) } as Response);
    await enviarWhatsApp("(55) 51 9999-0000", "Teste");
    const body = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(body.number).toBe("5551999990000");
  });
});
