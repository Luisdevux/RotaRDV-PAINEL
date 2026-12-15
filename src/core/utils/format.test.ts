import { describe, expect, it } from "vitest";
import { filterNavSectionsByRole } from "@/components/layout/navigation";
import { getApiErrorMessage, ApiClientError } from "@/core/api/api-client";
import { formatDurationMinutes, toInputDate } from "@/core/utils/format";

describe("Formatadores & Utilitários de Evolução (RDV / Metas / Auditoria)", () => {
  it("converte datas ISO, Date e formato BR em YYYY-MM-DD para inputs HTML", () => {
    expect(toInputDate("15/08/2026")).toBe("2026-08-15");
    expect(toInputDate("2026-12-07T14:30:00.000Z")).toBe("2026-12-07");
    expect(toInputDate(new Date(2026, 3, 5))).toBe("2026-04-05");
    expect(toInputDate(null)).toBe("");
    expect(toInputDate("")).toBe("");
  });

  it("formata minutos de jornada/espera CLT no padrão HHhMM", () => {
    expect(formatDurationMinutes(0)).toBe("00h00");
    expect(formatDurationMinutes(60)).toBe("01h00");
    expect(formatDurationMinutes(660)).toBe("11h00");
    expect(formatDurationMinutes(335)).toBe("05h35");
    expect(formatDurationMinutes(-10)).toBe("00h00");
    expect(formatDurationMinutes(null)).toBe("00h00");
  });

  it("normaliza mensagens de erro com getApiErrorMessage", () => {
    expect(getApiErrorMessage(new ApiClientError(409, "Ciclo bloqueado."))).toBe("Ciclo bloqueado.");
    expect(getApiErrorMessage(new Error("Falha local"))).toBe("Falha local");
    expect(getApiErrorMessage("erro desconhecido", "Fallback padrão")).toBe("Fallback padrão");
  });

  it("expõe as rotas de Metas, RDV/Jornada e Auditoria no menu conforme RBAC", () => {
    const gestorPaths = filterNavSectionsByRole("gestor").flatMap((s) => s.items.map((i) => i.path));
    expect(gestorPaths).toContain("/metas");
    expect(gestorPaths).toContain("/rdv-jornada");
    expect(gestorPaths).toContain("/auditoria");

    const adminPaths = filterNavSectionsByRole("admin").flatMap((s) => s.items.map((i) => i.path));
    expect(adminPaths).toContain("/metas");
    expect(adminPaths).toContain("/rdv-jornada");
    expect(adminPaths).toContain("/auditoria");
  });
});
