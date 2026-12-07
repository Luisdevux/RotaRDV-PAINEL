import { describe, expect, it, vi, afterEach } from "vitest";
import { filterNavSectionsByRole } from "@/components/layout/navigation";
import { apiClient, ApiClientError, registerUnauthorizedHandler } from "@/core/api/api-client";
import { buildCsvContent, escapeCsvCell } from "@/core/utils/export-csv";
import { formatCurrency, formatDate, parseApiDate } from "@/core/utils/format";
import { isValidCnpj, isValidCpf, maskCnpj, maskCpf, STRONG_PASSWORD_REGEX } from "@/core/utils/masks";

describe("Core Utils — Datas, Máscaras, Validações e CSV", () => {
  it("faz parse tanto de datas BR (DD/MM/YYYY) quanto ISO-8601", () => {
    const br = parseApiDate("15/08/2026");
    expect(br?.getFullYear()).toBe(2026);
    expect(br?.getMonth()).toBe(7);
    expect(br?.getDate()).toBe(15);
    expect(formatDate("15/08/2026")).toBe("15/08/2026");

    const iso = parseApiDate("2026-12-07T14:30:00.000Z");
    expect(iso?.getUTCFullYear()).toBe(2026);
    expect(parseApiDate("")).toBeNull();
  });

  it("valida CPF, CNPJ numérico e CNPJ alfanumérico (IN RFB 2.229/2024)", () => {
    expect(isValidCpf("52998224725")).toBe(true);
    expect(isValidCpf("11111111111")).toBe(false);
    expect(maskCpf("52998224725")).toBe("529.982.247-25");

    expect(isValidCnpj("11.222.333/0001-81")).toBe(true);
    expect(isValidCnpj("00000000000000")).toBe(false);
    expect(isValidCnpj("12.ABC.345/01DE-35")).toBe(true);
    expect(maskCnpj("12abc34501de35")).toBe("12.ABC.345/01DE-35");
  });

  it("valida política de senha forte alinhada à API", () => {
    expect(STRONG_PASSWORD_REGEX.test("SenhaForte@123")).toBe(true);
    expect(STRONG_PASSWORD_REGEX.test("123456")).toBe(false);
    expect(STRONG_PASSWORD_REGEX.test("senhasemnumero@")).toBe(false);
  });

  it("protege células CSV contra Formula Injection e formata BRL", () => {
    expect(escapeCsvCell("=CMD|' /C calc'!A0")).toBe("'=CMD|' /C calc'!A0");
    expect(escapeCsvCell("Posto; BR-364")).toBe('"Posto; BR-364"');
    const csv = buildCsvContent(["A", "B"], [["+1", "ok"]]);
    expect(csv.startsWith("\uFEFFA;B")).toBe(true);
    expect(csv).toContain("'+1;ok");
    expect(formatCurrency(1250.5)).toContain("1.250,50");
  });

  it("filtra seções de navegação corretamente por perfil RBAC", () => {
    const gestorSections = filterNavSectionsByRole("gestor");
    const gestorPaths = gestorSections.flatMap((s) => s.items.map((i) => i.path));
    expect(gestorPaths).not.toContain("/empresas");
    expect(gestorPaths).toContain("/dashboard");
    expect(gestorPaths).toContain("/viagens");

    const adminPaths = filterNavSectionsByRole("admin").flatMap((s) => s.items.map((i) => i.path));
    expect(adminPaths).toContain("/empresas");
  });
});

describe("apiClient — Proxy BFF sem exposição de tokens", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    registerUnauthorizedHandler(null);
  });

  it("chama /api/proxy/* e desempacota o envelope CommonResponse ({ data })", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ message: "ok", data: { total: 42 }, errors: [] }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const res = await apiClient.get<{ total: number }>("analytics/dashboard", { periodo: "30d" });
    expect(res).toEqual({ total: 42 });
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/proxy/analytics/dashboard?periodo=30d",
      expect.objectContaining({ method: "GET", credentials: "same-origin" }),
    );
  });

  it("dispara handler de sessão expirada em 401 e lança ApiClientError com mensagem amigável", async () => {
    const onUnauth = vi.fn();
    registerUnauthorizedHandler(onUnauth);
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({ message: "Sessão expirada.", data: null, errors: [] }),
          { status: 401, headers: { "Content-Type": "application/json" } },
        ),
      ),
    );

    await expect(apiClient.get("viagens")).rejects.toBeInstanceOf(ApiClientError);
    expect(onUnauth).toHaveBeenCalledTimes(1);
  });
});
