import { describe, it, expect, vi } from "vitest";

// Mock supabase
vi.mock("@/lib/supabase", () => ({
  supabase: {
    from: vi.fn().mockReturnValue({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      or: vi.fn().mockReturnThis(),
      range: vi.fn().mockReturnThis(),
      single: vi.fn().mockResolvedValue({ data: null, error: null }),
      then: vi.fn(),
    }),
  },
}));

describe("queries module", () => {
  it("deve importar sem erros", async () => {
    const mod = await import("@/lib/queries");
    expect(mod.queries).toBeDefined();
    expect(typeof mod.queries.getOS).toBe("function");
    expect(typeof mod.queries.getClientes).toBe("function");
    expect(typeof mod.queries.getOSById).toBe("function");
    expect(typeof mod.queries.getOSPaginated).toBe("function");
  });
});
