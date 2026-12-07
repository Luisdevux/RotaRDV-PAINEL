import * as React from "react";
import {
  ArrowRight,
  Fuel,
  Milestone,
  Package,
  Utensils,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/core/utils/cn";
import { EXPENSE_CATEGORY_META, TRIP_STATUS_META } from "@/core/utils/format";
import type { ExpenseCategory, TripStatus } from "@/types/domain";

/**
 * Mini placa estilizada no padrão Mercosul (tarja azul superior + código em mono bold).
 */
export function MercosulPlate({
  plate,
  size = "md",
  className,
}: {
  plate?: string | null;
  size?: "sm" | "md";
  className?: string;
}) {
  const clean = (plate || "—").toUpperCase();
  const isSm = size === "sm";

  return (
    <span
      className={cn(
        "inline-flex flex-col overflow-hidden rounded-[5px] border border-slate-300 bg-white text-slate-900 shadow-[0_1px_1px_rgba(15,23,42,0.08)] dark:border-slate-500/80 dark:bg-slate-100 dark:text-slate-950",
        isSm ? "min-w-[70px]" : "min-w-[82px]",
        className,
      )}
    >
      <span
        className={cn(
          "flex items-center justify-between bg-[#003399] px-1.5 font-sans font-bold uppercase tracking-wider text-white",
          isSm ? "h-[9px] text-[6px]" : "h-[11px] text-[7px]",
        )}
      >
        <span>BR</span>
        <span className="opacity-85">MERCOSUL</span>
      </span>
      <span
        className={cn(
          "px-1.5 text-center font-mono font-bold tracking-[0.08em] leading-none",
          isSm ? "py-[2px] text-[10px]" : "py-[3px] text-[11px]",
        )}
      >
        {clean}
      </span>
    </span>
  );
}

/**
 * Indicador visual de corredor rodoviário: Origem ● ───→ ● Destino
 */
export function RouteTrail({
  origin,
  destination,
  compact = false,
  className,
}: {
  origin: string;
  destination: string;
  compact?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "inline-flex max-w-full items-center gap-1.5 font-medium text-foreground",
        compact ? "text-xs" : "text-[13px]",
        className,
      )}
    >
      <span className="inline-flex min-w-0 items-center gap-1.5">
        <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-500 ring-2 ring-emerald-500/20" />
        <span className="truncate">{origin}</span>
      </span>

      <span className="inline-flex shrink-0 items-center gap-0.5 text-muted-foreground/70">
        <span className="h-px w-3 border-t border-dashed border-muted-foreground/50 sm:w-4" />
        <ArrowRight className="h-3 w-3 text-brand" />
      </span>

      <span className="inline-flex min-w-0 items-center gap-1.5">
        <span className="h-2 w-2 shrink-0 rounded-full bg-brand ring-2 ring-brand/25" />
        <span className="truncate">{destination}</span>
      </span>
    </div>
  );
}

/**
 * Pill de status operacional com indicador luminoso (pulsa em viagens ativas).
 */
export function TripStatusPill({ status }: { status: TripStatus }) {
  const meta = TRIP_STATUS_META[status];
  const isActive = status === "em_andamento";

  const styles =
    status === "em_andamento"
      ? "border-sky-500/25 bg-sky-500/10 text-sky-700 dark:border-sky-400/25 dark:bg-sky-500/15 dark:text-sky-300"
      : status === "concluída"
        ? "border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:border-emerald-400/25 dark:bg-emerald-500/15 dark:text-emerald-300"
        : "border-rose-500/25 bg-rose-500/10 text-rose-700 dark:border-rose-400/25 dark:bg-rose-500/15 dark:text-rose-300";

  const dotColor =
    status === "em_andamento"
      ? "bg-sky-500"
      : status === "concluída"
        ? "bg-emerald-500"
        : "bg-rose-500";

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap",
        styles,
      )}
    >
      <span className="relative flex h-2 w-2">
        {isActive && (
          <span
            className={cn(
              "absolute inline-flex h-full w-full animate-ping rounded-full opacity-75",
              dotColor,
            )}
          />
        )}
        <span className={cn("relative inline-flex h-2 w-2 rounded-full", dotColor)} />
      </span>
      {meta?.label ?? status}
    </span>
  );
}

const CATEGORY_ICON_MAP: Record<ExpenseCategory, LucideIcon> = {
  ABASTECIMENTO: Fuel,
  MANUTENCAO: Wrench,
  PEDAGIO: Milestone,
  ALIMENTACAO: Utensils,
  OUTROS: Package,
};

const CATEGORY_STYLE_MAP: Record<ExpenseCategory, string> = {
  ABASTECIMENTO:
    "border-orange-500/25 bg-orange-500/10 text-orange-700 dark:border-orange-400/25 dark:bg-orange-500/15 dark:text-orange-300",
  MANUTENCAO:
    "border-rose-500/25 bg-rose-500/10 text-rose-700 dark:border-rose-400/25 dark:bg-rose-500/15 dark:text-rose-300",
  PEDAGIO:
    "border-sky-500/25 bg-sky-500/10 text-sky-700 dark:border-sky-400/25 dark:bg-sky-500/15 dark:text-sky-300",
  ALIMENTACAO:
    "border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:border-emerald-400/25 dark:bg-emerald-500/15 dark:text-emerald-300",
  OUTROS:
    "border-violet-500/25 bg-violet-500/10 text-violet-700 dark:border-violet-400/25 dark:bg-violet-500/15 dark:text-violet-300",
};

/**
 * Pill de categoria de despesa com ícone semântico do domínio rodoviário.
 */
export function CategoryPill({
  category,
  className,
}: {
  category: ExpenseCategory;
  className?: string;
}) {
  const Icon = CATEGORY_ICON_MAP[category] ?? Package;
  const meta = EXPENSE_CATEGORY_META[category];

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap",
        CATEGORY_STYLE_MAP[category] ?? "border-border bg-muted text-foreground",
        className,
      )}
    >
      <Icon className="h-3 w-3 shrink-0" />
      {meta?.label ?? category}
    </span>
  );
}

export interface StatStripItem {
  label: string;
  value: React.ReactNode;
  hint?: string;
  icon: LucideIcon;
  tone?: "brand" | "sky" | "emerald" | "amber" | "rose" | "violet";
}

const TONE_BOX: Record<NonNullable<StatStripItem["tone"]>, string> = {
  brand: "bg-orange-500/12 text-orange-600 dark:bg-orange-500/15 dark:text-orange-400",
  sky: "bg-sky-500/12 text-sky-600 dark:bg-sky-500/15 dark:text-sky-400",
  emerald: "bg-emerald-500/12 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400",
  amber: "bg-amber-500/12 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400",
  rose: "bg-rose-500/12 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400",
  violet: "bg-violet-500/12 text-violet-600 dark:bg-violet-500/15 dark:text-violet-400",
};

/**
 * Faixa de resumo rápido no topo das páginas operacionais.
 */
export function StatStrip({ items }: { items: StatStripItem[] }) {
  return (
    <div
      className={cn(
        "grid gap-3 grid-cols-2",
        items.length >= 4 ? "xl:grid-cols-4" : "lg:grid-cols-3",
      )}
    >
      {items.map((item) => {
        const Icon = item.icon;
        const tone = item.tone ?? "brand";
        return (
          <div
            key={item.label}
            className="flex items-center gap-3 rounded-xl border bg-card px-3.5 py-3 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-colors hover:border-border/80 sm:px-4 sm:py-3.5"
          >
            <div
              className={cn(
                "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg sm:h-10 sm:w-10",
                TONE_BOX[tone],
              )}
            >
              <Icon className="h-4.5 w-4.5 sm:h-5 sm:w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[11px] font-medium text-muted-foreground sm:text-xs">
                {item.label}
              </p>
              <div className="mt-0.5 flex flex-wrap items-baseline gap-x-1.5">
                <p className="truncate font-display text-[15px] font-bold tracking-tight tabular-nums text-foreground sm:text-lg">
                  {item.value}
                </p>
                {item.hint && (
                  <span className="truncate text-[11px] text-muted-foreground">{item.hint}</span>
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
