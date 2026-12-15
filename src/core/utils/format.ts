import type { ExpenseCategory, FuelType, TripStatus, UserRole } from "@/types/domain";

/**
 * Converte datas nos dois formatos retornados pela API RotaRDV:
 * - "DD/MM/YYYY" (brazilianDatePlugin em queries paginadas)
 * - ISO-8601 (queries com .lean() / todos=true / analytics)
 */
export function parseApiDate(raw?: string | Date | null): Date | null {
  if (!raw) return null;
  if (raw instanceof Date) return Number.isNaN(raw.getTime()) ? null : raw;
  const trimmed = String(raw).trim();
  if (!trimmed) return null;

  const brMatch = /^(\d{2})\/(\d{2})\/(\d{4})(?:\s+(\d{2}):(\d{2})(?::(\d{2}))?)?$/.exec(trimmed);
  if (brMatch) {
    const [, dd, mm, yyyy, hh = "0", min = "0", ss = "0"] = brMatch;
    const d = new Date(
      Number(yyyy),
      Number(mm) - 1,
      Number(dd),
      Number(hh),
      Number(min),
      Number(ss),
    );
    return Number.isNaN(d.getTime()) ? null : d;
  }

  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function formatDate(raw?: string | Date | null): string {
  const d = parseApiDate(raw);
  if (!d) return "—";
  return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });
}

export function formatDateTime(raw?: string | Date | null): string {
  const d = parseApiDate(raw);
  if (!d) return "—";
  return d.toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function toInputDate(raw?: Date | string | null): string {
  const d = parseApiDate(raw);
  if (!d) return "";
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

export function formatCurrency(value?: number | null): string {
  const n = Number(value ?? 0);
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number.isFinite(n) ? n : 0);
}

export function formatCompactCurrency(value?: number | null): string {
  const n = Number(value ?? 0);
  if (!Number.isFinite(n)) return "R$ 0";
  if (Math.abs(n) >= 1_000_000) return `R$ ${(n / 1_000_000).toFixed(1)}M`;
  if (Math.abs(n) >= 1_000) return `R$ ${(n / 1_000).toFixed(1)}k`;
  return `R$ ${n.toFixed(0)}`;
}

export function formatNumber(value?: number | null, digits = 0): string {
  const n = Number(value ?? 0);
  return new Intl.NumberFormat("pt-BR", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(Number.isFinite(n) ? n : 0);
}

export function formatKm(value?: number | null): string {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return "—";
  return `${formatNumber(value, 0)} km`;
}

export function formatConsumption(value?: number | null): string {
  const n = Number(value ?? 0);
  if (!Number.isFinite(n) || n <= 0) return "—";
  return `${formatNumber(n, 2)} km/L`;
}

export function formatLiters(value?: number | null): string {
  const n = Number(value ?? 0);
  if (!Number.isFinite(n)) return "0 L";
  return `${formatNumber(n, 1)} L`;
}

export function formatLocation(loc?: { cidade?: string; estado?: string } | null): string {
  if (!loc?.cidade) return "—";
  return loc.estado ? `${loc.cidade}/${loc.estado}` : loc.cidade;
}

export function formatDurationMinutes(minutes?: number | null): string {
  const total = Math.max(0, Math.round(Number(minutes) || 0));
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${String(h).padStart(2, "0")}h${String(m).padStart(2, "0")}`;
}

export const EXPENSE_CATEGORY_META: Record<
  ExpenseCategory,
  {
    label: string;
    color: string;
    badgeVariant: "brand" | "info" | "success" | "warning" | "destructive" | "violet" | "secondary";
  }
> = {
  ABASTECIMENTO: { label: "Abastecimento", color: "#FF851A", badgeVariant: "brand" },
  MANUTENCAO: { label: "Manutenção", color: "#F43F5E", badgeVariant: "destructive" },
  PEDAGIO: { label: "Pedágio", color: "#0EA5E9", badgeVariant: "info" },
  ALIMENTACAO: { label: "Alimentação", color: "#10B981", badgeVariant: "success" },
  OUTROS: { label: "Outros", color: "#8B5CF6", badgeVariant: "violet" },
};

export const FUEL_LABELS: Record<FuelType, string> = {
  DIESEL_S10: "Diesel S10",
  DIESEL_S500: "Diesel S500",
  GASOLINA: "Gasolina",
  ETANOL: "Etanol",
  ARLA_32: "Arla 32",
  OUTRO: "Outro",
};

export const TRIP_STATUS_META: Record<
  TripStatus,
  { label: string; badgeVariant: "info" | "success" | "destructive" }
> = {
  em_andamento: { label: "Em andamento", badgeVariant: "info" },
  "concluída": { label: "Concluída", badgeVariant: "success" },
  cancelada: { label: "Cancelada", badgeVariant: "destructive" },
};

export const ROLE_LABELS: Record<UserRole, string> = {
  superAdmin: "Super Admin",
  admin: "Administrador",
  gestor: "Gestor de Frota",
  motorista: "Motorista",
};
