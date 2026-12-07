"use client";

import * as React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { useSession } from "next-auth/react";
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Building2,
  ChevronRight,
  FileDown,
  Fuel,
  Gauge,
  MapPin,
  Receipt,
  RefreshCw,
  Route,
  ShieldAlert,
  ShieldCheck,
  Truck,
  Users,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { RouteTrail } from "@/components/domain/LogisticsUi";
import { PageHeader } from "@/components/layout/PageHeader";
import { UserAvatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { QueryErrorCard } from "@/components/ui/query-error-card";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useTenant } from "@/core/providers/TenantProvider";
import { queryKeys } from "@/core/query/query-client";
import { cn } from "@/core/utils/cn";
import { exportExecutiveAnalyticsPdf } from "@/core/utils/export-pdf";
import {
  EXPENSE_CATEGORY_META,
  formatCompactCurrency,
  formatConsumption,
  formatCurrency,
  formatKm,
  formatLiters,
  formatNumber,
} from "@/core/utils/format";
import { analyticsApi } from "@/features/dashboard/api/analytics.api";
import type { AnalyticsPeriod } from "@/types/domain";

const PERIOD_OPTIONS: Array<{ id: Exclude<AnalyticsPeriod, "custom">; label: string }> = [
  { id: "7d", label: "7d" },
  { id: "30d", label: "30d" },
  { id: "90d", label: "90d" },
  { id: "mes_atual", label: "Mês" },
  { id: "12m", label: "12m" },
  { id: "tudo", label: "Tudo" },
];

const TOOLTIP_STYLE = {
  backgroundColor: "var(--popover)",
  border: "1px solid var(--border)",
  borderRadius: "12px",
  fontSize: "12px",
  color: "var(--popover-foreground)",
  boxShadow: "0 10px 25px -5px rgba(15, 23, 42, 0.16)",
};

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Bom dia";
  if (hour < 18) return "Boa tarde";
  return "Boa noite";
}

function splitRouteParts(rota: string): [string, string] | null {
  const parts = rota.split(/\s*(?:→|->)\s*/);
  if (parts.length === 2 && parts[0] && parts[1]) return [parts[0], parts[1]];
  return null;
}

function DeltaPill({ value, invertGood = false }: { value: number | null; invertGood?: boolean }) {
  if (value === null || Number.isNaN(value)) return null;
  const isUp = value > 0;
  const isGood = invertGood ? value <= 0 : value >= 0;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums",
        isGood
          ? "bg-emerald-500/12 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400"
          : "bg-rose-500/12 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300",
      )}
    >
      {isUp ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
      {Math.abs(value).toFixed(1)}%
    </span>
  );
}

function MeterBar({ percent, invertThreshold = false }: { percent: number; invertThreshold?: boolean }) {
  const clamped = Math.max(0, Math.min(100, percent));
  const color = invertThreshold
    ? clamped >= 85
      ? "bg-emerald-500"
      : clamped >= 65
        ? "bg-amber-500"
        : "bg-rose-500"
    : clamped >= 85
      ? "bg-rose-500"
      : clamped >= 65
        ? "bg-amber-500"
        : "bg-emerald-500";
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
      <div
        className={cn("h-full rounded-full transition-all duration-500", color)}
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
}

export default function DashboardPage() {
  const { data: session } = useSession();
  const { activeEmpresaId, activeEmpresa, incluirFiliais, isGlobalMode, isReady } = useTenant();
  const isSuperAdmin = session?.user?.role === "superAdmin";
  const firstName = session?.user?.nome?.trim().split(/\s+/)[0] || "Gestor";

  const [periodo, setPeriodo] = React.useState<Exclude<AnalyticsPeriod, "custom">>("30d");
  const [chartMode, setChartMode] = React.useState<"total" | "stacked">("total");

  const queryParams = React.useMemo(
    () => ({
      empresa_id: activeEmpresaId,
      incluir_filiais: incluirFiliais,
      periodo,
    }),
    [activeEmpresaId, incluirFiliais, periodo],
  );

  const dashQuery = useQuery({
    queryKey: queryKeys.analytics.dashboard(queryParams),
    queryFn: () => analyticsApi.getDashboard(queryParams),
    enabled: isReady,
  });

  const saasQuery = useQuery({
    queryKey: queryKeys.analytics.saas,
    queryFn: analyticsApi.getSaasOverview,
    enabled: isReady && isSuperAdmin && isGlobalMode,
  });

  const data = dashQuery.data;
  const kpis = data?.kpis;

  const pieData = React.useMemo(
    () =>
      (data?.despesas_por_categoria ?? [])
        .filter((c) => c.total > 0)
        .map((c) => ({
          ...c,
          label: EXPENSE_CATEGORY_META[c.tipo].label,
          color: EXPENSE_CATEGORY_META[c.tipo].color,
        })),
    [data],
  );

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <Building2 className="h-3.5 w-3.5 text-brand" />
            {data?.escopo?.nome_exibicao || activeEmpresa?.nome_empresa || "Visão Consolidada"}
          </span>
        }
        title={`${getGreeting()}, ${firstName}`}
        description="Acompanhe custos rodoviários, consumo da frota e auditoria fiscal em tempo real."
        actions={
          <>
            <div className="inline-flex items-center gap-0.5 rounded-lg border bg-card p-1 shadow-2xs">
              {PERIOD_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setPeriodo(opt.id)}
                  className={cn(
                    "h-7 rounded-md px-2.5 text-xs font-semibold transition-colors cursor-pointer",
                    periodo === opt.id
                      ? "bg-primary text-primary-foreground shadow-2xs"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground",
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => void dashQuery.refetch()}
              disabled={dashQuery.isFetching}
            >
              <RefreshCw className={cn("h-3.5 w-3.5", dashQuery.isFetching && "animate-spin")} />
              Atualizar
            </Button>
            {data && (
              <Button
                type="button"
                size="sm"
                onClick={() => exportExecutiveAnalyticsPdf(data, activeEmpresa)}
              >
                <FileDown className="h-3.5 w-3.5" />
                PDF Executivo
              </Button>
            )}
          </>
        }
      />

      {dashQuery.isError && (
        <QueryErrorCard
          error={dashQuery.error}
          title="Erro ao carregar indicadores do Dashboard"
          onRetry={() => void dashQuery.refetch()}
          isRetrying={dashQuery.isFetching}
        />
      )}

      {dashQuery.isLoading || !data || !kpis ? (
        <div className="space-y-5">
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-36 w-full rounded-2xl" />
            ))}
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-20 w-full rounded-xl" />
            ))}
          </div>
          <div className="grid gap-4 lg:grid-cols-3">
            <Skeleton className="h-80 w-full rounded-2xl lg:col-span-2" />
            <Skeleton className="h-80 w-full rounded-2xl" />
          </div>
        </div>
      ) : (
        <>
          {/* 4 Main Executive Metric Cards */}
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {/* Hero Featured KPI Card: Despesas */}
            <Card className="relative flex flex-col justify-between overflow-hidden">
              <div className="h-[3px] w-full bg-brand" />
              <div className="flex flex-1 flex-col justify-between p-4 2xl:p-5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-muted-foreground">
                      Despesas no Período
                    </p>
                    <p className="mt-2 truncate font-display text-xl font-bold leading-none tracking-tight tabular-nums text-foreground 2xl:text-2xl">
                      {formatCurrency(kpis.total_despesas)}
                    </p>
                  </div>
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-orange-500/12 text-orange-600 dark:bg-orange-500/15 dark:text-orange-400">
                    <Receipt className="h-4.5 w-4.5" />
                  </div>
                </div>
                <div className="mt-4 flex items-center justify-between gap-2 pt-2 border-t border-border/50">
                  <span className="truncate text-[11px] text-muted-foreground">
                    Ticket:{" "}
                    <strong className="font-mono font-semibold text-foreground tabular-nums">
                      {formatCurrency(kpis.ticket_medio_despesa)}
                    </strong>
                  </span>
                  <DeltaPill value={kpis.delta_despesas_pct} invertGood />
                </div>
              </div>
            </Card>

            {/* Distância & Custo/KM */}
            <Card className="flex flex-col justify-between overflow-hidden">
              <div className="h-[3px] w-full bg-transparent" />
              <div className="flex flex-1 flex-col justify-between p-4 2xl:p-5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-muted-foreground">
                      Distância &amp; Custo/KM
                    </p>
                    <p className="mt-2 truncate font-display text-xl font-bold leading-none tracking-tight tabular-nums text-foreground 2xl:text-2xl">
                      {formatKm(kpis.total_km_rodado)}
                    </p>
                  </div>
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-sky-500/12 text-sky-600 dark:bg-sky-500/15 dark:text-sky-400">
                    <Gauge className="h-4.5 w-4.5" />
                  </div>
                </div>
                <div className="mt-4 flex items-center justify-between gap-2 pt-2 border-t border-border/50">
                  <span className="truncate text-[11px] text-muted-foreground">
                    Média:{" "}
                    <strong className="font-mono font-semibold text-foreground tabular-nums">
                      {formatCurrency(kpis.custo_medio_km)}/km
                    </strong>
                  </span>
                  <DeltaPill value={kpis.delta_km_pct} />
                </div>
              </div>
            </Card>

            {/* Eficiência de Combustível */}
            <Card className="flex flex-col justify-between overflow-hidden">
              <div className="h-[3px] w-full bg-transparent" />
              <div className="flex flex-1 flex-col justify-between p-4 2xl:p-5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-muted-foreground">Consumo da Frota</p>
                    <p className="mt-2 truncate font-display text-xl font-bold leading-none tracking-tight tabular-nums text-foreground 2xl:text-2xl">
                      {formatConsumption(kpis.media_consumo_frota)}
                    </p>
                  </div>
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-500/12 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
                    <Fuel className="h-4.5 w-4.5" />
                  </div>
                </div>
                <div className="mt-4 flex items-center justify-between gap-2 pt-2 border-t border-border/50">
                  <span className="truncate text-[11px] text-muted-foreground tabular-nums">
                    {formatLiters(kpis.total_litros)}
                    {kpis.total_litros_arla > 0 ? ` • Arla ${formatLiters(kpis.total_litros_arla)}` : " diesel"}
                  </span>
                  <Badge variant="outline" className="shrink-0 font-mono text-[10px]">
                    {formatCurrency(kpis.preco_medio_litro)}/L
                  </Badge>
                </div>
              </div>
            </Card>

            {/* Compliance Fiscal */}
            <Card className="flex flex-col justify-between overflow-hidden">
              <div className="h-[3px] w-full bg-transparent" />
              <div className="flex flex-1 flex-col justify-between p-4 2xl:p-5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-muted-foreground">
                      Compliance Fiscal (NF)
                    </p>
                    <p className="mt-2 truncate font-display text-xl font-bold leading-none tracking-tight tabular-nums text-foreground 2xl:text-2xl">
                      {formatNumber(kpis.compliance_comprovantes_pct, 1)}%
                    </p>
                  </div>
                  <div
                    className={cn(
                      "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg",
                      kpis.compliance_comprovantes_pct >= 85
                        ? "bg-emerald-500/12 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400"
                        : "bg-amber-500/12 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400",
                    )}
                  >
                    {kpis.compliance_comprovantes_pct >= 85 ? (
                      <ShieldCheck className="h-4.5 w-4.5" />
                    ) : (
                      <ShieldAlert className="h-4.5 w-4.5" />
                    )}
                  </div>
                </div>
                <div className="mt-3 space-y-1.5 pt-1">
                  <MeterBar percent={kpis.compliance_comprovantes_pct} invertThreshold />
                  <p className="truncate text-[11px] text-muted-foreground tabular-nums">
                    {kpis.total_lancamentos - kpis.despesas_sem_comprovante_qtd} de{" "}
                    {kpis.total_lancamentos}{" "}
                    {kpis.total_lancamentos === 1 ? "lançamento" : "lançamentos"} com nota
                  </p>
                </div>
              </div>
            </Card>
          </div>

          {/* Actionable Operations Quick Strip */}
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            <Link
              href="/viagens?status=em_andamento"
              className="group flex items-center justify-between gap-2 rounded-xl border bg-card px-3.5 py-3 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-all hover:border-sky-500/40 hover:shadow-sm sm:px-4"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <div className="flex h-8.5 w-8.5 shrink-0 items-center justify-center rounded-lg bg-sky-500/12 text-sky-600 dark:text-sky-400">
                  <Route className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 whitespace-nowrap text-[11px] font-medium text-muted-foreground">
                    Em Trânsito
                    {kpis.viagens_em_andamento > 0 && (
                      <span className="relative flex h-2 w-2 shrink-0">
                        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-sky-400 opacity-75" />
                        <span className="relative inline-flex h-2 w-2 rounded-full bg-sky-500" />
                      </span>
                    )}
                  </p>
                  <p className="font-display text-lg font-bold leading-tight tabular-nums">
                    {kpis.viagens_em_andamento}
                  </p>
                </div>
              </div>
              <div className="hidden shrink-0 items-center gap-1 sm:flex">
                <Badge variant="info" className="text-[10px]">
                  {kpis.viagens_concluidas} concl.
                </Badge>
                <ChevronRight className="h-3.5 w-3.5 text-muted-foreground/50 transition-transform group-hover:translate-x-0.5 group-hover:text-foreground" />
              </div>
            </Link>

            <Link
              href="/despesas?sem_comprovante=true"
              className="group flex items-center justify-between gap-2 rounded-xl border bg-card px-3.5 py-3 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-all hover:border-amber-500/40 hover:shadow-sm sm:px-4"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <div className="flex h-8.5 w-8.5 shrink-0 items-center justify-center rounded-lg bg-amber-500/12 text-amber-600 dark:text-amber-400">
                  <Receipt className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="whitespace-nowrap text-[11px] font-medium text-muted-foreground">
                    Sem Nota
                  </p>
                  <p className="font-display text-lg font-bold leading-tight tabular-nums">
                    {kpis.despesas_sem_comprovante_qtd}
                  </p>
                </div>
              </div>
              <div className="hidden shrink-0 items-center gap-1 sm:flex">
                <Badge
                  variant={kpis.despesas_sem_comprovante_qtd > 0 ? "warning" : "success"}
                  className="font-mono text-[10px]"
                >
                  {formatCompactCurrency(kpis.despesas_sem_comprovante_valor)}
                </Badge>
                <ChevronRight className="h-3.5 w-3.5 text-muted-foreground/50 transition-transform group-hover:translate-x-0.5 group-hover:text-foreground" />
              </div>
            </Link>

            <Link
              href="/veiculos"
              className="group flex items-center justify-between gap-2 rounded-xl border bg-card px-3.5 py-3 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-all hover:border-emerald-500/40 hover:shadow-sm sm:px-4"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <div className="flex h-8.5 w-8.5 shrink-0 items-center justify-center rounded-lg bg-emerald-500/12 text-emerald-600 dark:text-emerald-400">
                  <Truck className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="whitespace-nowrap text-[11px] font-medium text-muted-foreground">
                    Frota Ativa
                  </p>
                  <p className="whitespace-nowrap font-display text-lg font-bold leading-tight tabular-nums">
                    {kpis.veiculos_ativos}
                    <span className="text-xs font-medium text-muted-foreground">
                      /{kpis.total_veiculos}
                    </span>
                  </p>
                </div>
              </div>
              <div className="hidden shrink-0 items-center gap-1 sm:flex">
                <Badge variant="outline" className="font-mono text-[10px]">
                  {formatLiters(kpis.total_litros)}
                </Badge>
                <ChevronRight className="h-3.5 w-3.5 text-muted-foreground/50 transition-transform group-hover:translate-x-0.5 group-hover:text-foreground" />
              </div>
            </Link>

            <Link
              href="/motoristas"
              className="group flex items-center justify-between gap-2 rounded-xl border bg-card px-3.5 py-3 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-all hover:border-violet-500/40 hover:shadow-sm sm:px-4"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <div className="flex h-8.5 w-8.5 shrink-0 items-center justify-center rounded-lg bg-violet-500/12 text-violet-600 dark:text-violet-400">
                  <Users className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="whitespace-nowrap text-[11px] font-medium text-muted-foreground">
                    Motoristas
                  </p>
                  <p className="whitespace-nowrap font-display text-lg font-bold leading-tight tabular-nums">
                    {kpis.motoristas_ativos}
                    <span className="text-xs font-medium text-muted-foreground">
                      /{kpis.total_motoristas}
                    </span>
                  </p>
                </div>
              </div>
              <div className="hidden shrink-0 items-center gap-1 sm:flex">
                <Badge variant="secondary" className="text-[10px]">
                  {kpis.total_lancamentos}{" "}
                  {kpis.total_lancamentos === 1 ? "nota" : "notas"}
                </Badge>
                <ChevronRight className="h-3.5 w-3.5 text-muted-foreground/50 transition-transform group-hover:translate-x-0.5 group-hover:text-foreground" />
              </div>
            </Link>
          </div>

          {/* Operational Alerts */}
          {data.alertas.length > 0 && (
            <div className="grid gap-3 md:grid-cols-2">
              {data.alertas.map((alerta) => (
                <Link
                  key={alerta.tipo}
                  href={alerta.link}
                  className={cn(
                    "group flex items-center gap-3 rounded-xl border px-4 py-3 text-xs transition-all hover:shadow-sm",
                    alerta.severidade === "critical"
                      ? "border-rose-500/25 bg-rose-500/8 text-rose-800 dark:bg-rose-500/12 dark:text-rose-200"
                      : alerta.severidade === "warning"
                        ? "border-amber-500/25 bg-amber-500/8 text-amber-800 dark:bg-amber-500/12 dark:text-amber-200"
                        : "border-sky-500/25 bg-sky-500/8 text-sky-800 dark:bg-sky-500/12 dark:text-sky-200",
                  )}
                >
                  <div
                    className={cn(
                      "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg",
                      alerta.severidade === "critical"
                        ? "bg-rose-500/15 text-rose-600 dark:text-rose-300"
                        : alerta.severidade === "warning"
                          ? "bg-amber-500/15 text-amber-600 dark:text-amber-300"
                          : "bg-sky-500/15 text-sky-600 dark:text-sky-300",
                    )}
                  >
                    <AlertTriangle className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{alerta.titulo}</p>
                    <p className="mt-0.5 opacity-85">{alerta.descricao}</p>
                  </div>
                  <ChevronRight className="h-4 w-4 shrink-0 opacity-50 transition-transform group-hover:translate-x-0.5 group-hover:opacity-100" />
                </Link>
              ))}
            </div>
          )}

          {/* Main Charts: 2/3 Evolution + 1/3 Category Breakdown */}
          <div className="grid items-start gap-5 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-3">
                <div>
                  <CardTitle>Evolução Temporal de Despesas</CardTitle>
                  <CardDescription>
                    Tendência de custos rodoviários ao longo do período selecionado.
                  </CardDescription>
                </div>
                <div className="inline-flex rounded-xl border bg-muted/50 p-0.5">
                  <button
                    type="button"
                    onClick={() => setChartMode("total")}
                    className={cn(
                      "rounded-lg px-2.5 py-1 text-xs font-semibold transition-all cursor-pointer",
                      chartMode === "total"
                        ? "bg-card text-foreground shadow-2xs"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    Total
                  </button>
                  <button
                    type="button"
                    onClick={() => setChartMode("stacked")}
                    className={cn(
                      "rounded-lg px-2.5 py-1 text-xs font-semibold transition-all cursor-pointer",
                      chartMode === "stacked"
                        ? "bg-card text-foreground shadow-2xs"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    Por Categoria
                  </button>
                </div>
              </CardHeader>
              <CardContent>
                {data.evolucao.length === 0 ? (
                  <EmptyState
                    icon={Receipt}
                    title="Sem despesas no período"
                    description="Ajuste o filtro temporal ou aguarde novos lançamentos das viagens."
                  />
                ) : (
                  <div className="h-72 min-w-0">
                    <ResponsiveContainer width="100%" height={284} minWidth={0}>
                      <AreaChart
                        data={data.evolucao}
                        margin={{ top: 10, right: 12, left: -4, bottom: 0 }}
                      >
                        <defs>
                          <linearGradient id="rotardvTotalGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#FF851A" stopOpacity={0.34} />
                            <stop offset="95%" stopColor="#FF851A" stopOpacity={0.01} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid
                          strokeDasharray="3 3"
                          stroke="var(--border)"
                          vertical={false}
                        />
                        <XAxis
                          dataKey="label"
                          tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                          axisLine={false}
                          tickLine={false}
                          minTickGap={18}
                        />
                        <YAxis
                          tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                          axisLine={false}
                          tickLine={false}
                          tickFormatter={(v) => formatCompactCurrency(Number(v))}
                        />
                        <Tooltip
                          contentStyle={TOOLTIP_STYLE}
                          formatter={(val, name) => [formatCurrency(Number(val)), String(name)]}
                        />
                        <Legend wrapperStyle={{ fontSize: "12px", paddingTop: "8px" }} />
                        {chartMode === "total" ? (
                          <Area
                            type="monotone"
                            dataKey="total"
                            name="Total Gasto"
                            stroke="#FF851A"
                            fill="url(#rotardvTotalGrad)"
                            strokeWidth={2.5}
                            isAnimationActive={false}
                          />
                        ) : (
                          (
                            ["ABASTECIMENTO", "MANUTENCAO", "PEDAGIO", "ALIMENTACAO", "OUTROS"] as const
                          ).map((cat) => (
                            <Area
                              key={cat}
                              type="monotone"
                              stackId="1"
                              dataKey={cat}
                              name={EXPENSE_CATEGORY_META[cat].label}
                              stroke={EXPENSE_CATEGORY_META[cat].color}
                              fill={EXPENSE_CATEGORY_META[cat].color}
                              fillOpacity={0.28}
                              strokeWidth={1.8}
                              isAnimationActive={false}
                            />
                          ))
                        )}
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle>Distribuição por Categoria</CardTitle>
                <CardDescription>Composição do gasto total no período.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {pieData.length === 0 ? (
                  <EmptyState
                    icon={Receipt}
                    title="Sem dados"
                    description="Nenhuma categoria contabilizada neste período."
                  />
                ) : (
                  <>
                    <div className="relative h-48 min-w-0">
                      <ResponsiveContainer width="100%" height={192} minWidth={0}>
                        <PieChart>
                          <Pie
                            data={pieData}
                            dataKey="total"
                            nameKey="label"
                            innerRadius={56}
                            outerRadius={82}
                            paddingAngle={3}
                            strokeWidth={0}
                            isAnimationActive={false}
                          >
                            {pieData.map((entry) => (
                              <Cell key={entry.tipo} fill={entry.color} />
                            ))}
                          </Pie>
                          <Tooltip
                            contentStyle={TOOLTIP_STYLE}
                            formatter={(val, name) => [formatCurrency(Number(val)), String(name)]}
                          />
                        </PieChart>
                      </ResponsiveContainer>
                      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                        <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                          Total
                        </span>
                        <span className="font-display text-sm font-bold tabular-nums text-foreground">
                          {formatCompactCurrency(kpis.total_despesas)}
                        </span>
                      </div>
                    </div>

                    <div className="space-y-3">
                      {data.despesas_por_categoria.map((cat) => {
                        const meta = EXPENSE_CATEGORY_META[cat.tipo];
                        return (
                          <div key={cat.tipo} className="space-y-1.5 text-xs">
                            <div className="flex items-center justify-between gap-2">
                              <span className="flex items-center gap-2 font-medium text-foreground">
                                <span
                                  className="h-2.5 w-2.5 rounded-full"
                                  style={{ backgroundColor: meta.color }}
                                />
                                {meta.label}
                              </span>
                              <span className="font-mono tabular-nums">
                                <span className="font-semibold text-foreground">
                                  {formatCurrency(cat.total)}
                                </span>{" "}
                                <span className="text-muted-foreground">({cat.percentual}%)</span>
                              </span>
                            </div>
                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                              <div
                                className="h-full rounded-full"
                                style={{
                                  width: `${Math.min(100, cat.percentual)}%`,
                                  backgroundColor: meta.color,
                                }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Bottom Row: Top Vehicles Chart + Drivers/Routes Tabs */}
          <div className="grid items-start gap-5 lg:grid-cols-2">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <div>
                  <CardTitle>Custos por Veículo (Top Frota)</CardTitle>
                  <CardDescription>
                    Comparativo entre Abastecimento e Manutenção por placa.
                  </CardDescription>
                </div>
                <Button asChild size="sm" variant="ghost" className="h-8 text-xs text-primary">
                  <Link href="/relatorios">
                    Ver completo <ChevronRight className="h-3.5 w-3.5" />
                  </Link>
                </Button>
              </CardHeader>
              <CardContent>
                {data.ranking_veiculos.length === 0 ? (
                  <EmptyState
                    icon={Truck}
                    title="Sem movimentação de frota"
                    description="Os veículos aparecerão aqui assim que houver viagens ou despesas no período."
                  />
                ) : (
                  <div className="h-68 min-w-0">
                    <ResponsiveContainer width="100%" height={268} minWidth={0}>
                      <BarChart
                        data={data.ranking_veiculos.slice(0, 7)}
                        margin={{ top: 10, right: 12, left: -4, bottom: 0 }}
                        barCategoryGap="24%"
                      >
                        <CartesianGrid
                          strokeDasharray="3 3"
                          stroke="var(--border)"
                          vertical={false}
                        />
                        <XAxis
                          dataKey="placa"
                          tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <YAxis
                          tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                          axisLine={false}
                          tickLine={false}
                          tickFormatter={(v) => formatCompactCurrency(Number(v))}
                        />
                        <Tooltip
                          contentStyle={TOOLTIP_STYLE}
                          formatter={(val, name) => [formatCurrency(Number(val)), String(name)]}
                        />
                        <Legend wrapperStyle={{ fontSize: "12px", paddingTop: "8px" }} />
                        <Bar
                          dataKey="custo_abastecimento"
                          name="Abastecimento"
                          stackId="a"
                          fill="#FF851A"
                          maxBarSize={44}
                          radius={[0, 0, 0, 0]}
                          isAnimationActive={false}
                        />
                        <Bar
                          dataKey="custo_manutencao"
                          name="Manutenção"
                          stackId="a"
                          fill="#F43F5E"
                          maxBarSize={44}
                          radius={[6, 6, 0, 0]}
                          isAnimationActive={false}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle>Operação em Destaque</CardTitle>
                <CardDescription>
                  Ranking de condutores e corredores rodoviários mais recorrentes.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Tabs defaultValue="motoristas">
                  <TabsList>
                    <TabsTrigger value="motoristas">
                      <Users className="h-3.5 w-3.5" /> Motoristas ({data.ranking_motoristas.length})
                    </TabsTrigger>
                    <TabsTrigger value="rotas">
                      <MapPin className="h-3.5 w-3.5" /> Top Rotas ({data.top_rotas.length})
                    </TabsTrigger>
                  </TabsList>

                  <TabsContent value="motoristas">
                    {data.ranking_motoristas.length === 0 ? (
                      <EmptyState icon={Users} title="Sem dados de motoristas" />
                    ) : (
                      <div className="divide-y rounded-xl border">
                        {data.ranking_motoristas.slice(0, 6).map((m, idx) => (
                          <div
                            key={m.usuario_id}
                            className="flex items-center justify-between gap-3 px-3.5 py-3 transition-colors hover:bg-muted/35"
                          >
                            <div className="flex min-w-0 items-center gap-3">
                              <span
                                className={cn(
                                  "flex h-6 w-6 shrink-0 items-center justify-center rounded-full font-display text-[11px] font-bold",
                                  idx === 0
                                    ? "bg-orange-500/15 text-orange-600 dark:text-orange-400"
                                    : "bg-muted text-muted-foreground",
                                )}
                              >
                                {idx + 1}
                              </span>
                              <UserAvatar name={m.nome} className="h-8 w-8" />
                              <div className="min-w-0">
                                <p className="truncate text-sm font-semibold text-foreground">
                                  {m.nome}
                                </p>
                                <p className="text-xs text-muted-foreground tabular-nums">
                                  {m.viagens_total}{" "}
                                  {m.viagens_total === 1 ? "viagem" : "viagens"} •{" "}
                                  {formatKm(m.km_rodado)} • {formatConsumption(m.media_consumo)}
                                </p>
                              </div>
                            </div>
                            <div className="shrink-0 text-right tabular-nums">
                              <p className="font-mono text-sm font-semibold text-foreground">
                                {formatCurrency(m.total_despesas)}
                              </p>
                              {m.sem_comprovante_qtd > 0 && (
                                <p className="text-[11px] font-medium text-amber-600 dark:text-amber-400">
                                  {m.sem_comprovante_qtd} sem nota
                                </p>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </TabsContent>

                  <TabsContent value="rotas">
                    {data.top_rotas.length === 0 ? (
                      <EmptyState icon={MapPin} title="Sem rotas registradas no período" />
                    ) : (
                      <div className="divide-y rounded-xl border">
                        {data.top_rotas.slice(0, 6).map((r) => {
                          const parts = splitRouteParts(r.rota);
                          return (
                            <div
                              key={r.rota}
                              className="flex items-center justify-between gap-3 px-3.5 py-3 transition-colors hover:bg-muted/35"
                            >
                              <div className="min-w-0">
                                {parts ? (
                                  <RouteTrail origin={parts[0]} destination={parts[1]} />
                                ) : (
                                  <p className="truncate text-sm font-semibold">{r.rota}</p>
                                )}
                                <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
                                  {r.viagens} viagem(ns) • KM médio: {formatKm(r.km_medio)}
                                </p>
                              </div>
                              <div className="shrink-0 text-right tabular-nums">
                                <p className="font-mono text-sm font-semibold text-foreground">
                                  {formatCurrency(r.custo_total)}
                                </p>
                                <p className="text-[11px] text-muted-foreground">
                                  méd. {formatCurrency(r.custo_medio)}
                                </p>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </TabsContent>
                </Tabs>
              </CardContent>
            </Card>
          </div>

          {/* SaaS Platform Overview (SuperAdmin em modo Global) */}
          {isSuperAdmin && isGlobalMode && saasQuery.data && (
            <Card>
              <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-3">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <Building2 className="h-4.5 w-4.5 text-brand" />
                    Panorama Geral — Transportadoras na Plataforma
                  </CardTitle>
                  <CardDescription>
                    {saasQuery.data.resumo.empresas_ativas} ativas de{" "}
                    {saasQuery.data.resumo.total_empresas} ({saasQuery.data.resumo.matrizes}{" "}
                    matrizes e {saasQuery.data.resumo.filiais} filiais).
                  </CardDescription>
                </div>
                <Button asChild size="sm" variant="outline">
                  <Link href="/empresas">Gerenciar Empresas</Link>
                </Button>
              </CardHeader>
              <CardContent>
                {/* Mobile Cards (< md) */}
                <div className="space-y-2.5 md:hidden">
                  {saasQuery.data.ranking_empresas.slice(0, 8).map((emp) => (
                    <div key={emp.empresa_id} className="rounded-lg border bg-background/50 p-3 text-xs">
                      <div className="flex items-start justify-between gap-2">
                        <p className="font-semibold text-foreground">{emp.nome_empresa}</p>
                        <Badge variant={emp.tipo === "matriz" ? "brand" : "outline"} className="shrink-0 text-[10px]">
                          {emp.tipo === "matriz" ? "Matriz" : "Filial"}
                        </Badge>
                      </div>
                      <div className="mt-2 flex items-center justify-between text-muted-foreground tabular-nums">
                        <span>
                          {emp.cidade ? `${emp.cidade}/${emp.estado}` : "—"} • {emp.viagens} viagens
                        </span>
                        <span className="font-mono font-semibold text-foreground">
                          {formatCurrency(emp.total_despesas)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Desktop Table (>= md) */}
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b bg-muted/40 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                        <th className="rounded-l-lg py-2.5 pl-3 pr-3">Empresa</th>
                        <th className="py-2.5 pr-3">Tipo</th>
                        <th className="py-2.5 pr-3">Local</th>
                        <th className="py-2.5 pr-3">Viagens</th>
                        <th className="py-2.5 pr-3">KM Rodado</th>
                        <th className="rounded-r-lg py-2.5 pr-3 text-right">Volume Financeiro</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {saasQuery.data.ranking_empresas.slice(0, 8).map((emp) => (
                        <tr key={emp.empresa_id} className="transition-colors hover:bg-muted/35">
                          <td className="py-3 pl-3 pr-3 font-semibold text-foreground">
                            {emp.nome_empresa}
                            {emp.status === "inativo" && (
                              <Badge variant="destructive" className="ml-2 text-[10px]">
                                Inativa
                              </Badge>
                            )}
                          </td>
                          <td className="py-3 pr-3">
                            <Badge variant={emp.tipo === "matriz" ? "brand" : "outline"} className="text-[10px]">
                              {emp.tipo === "matriz" ? "Matriz" : "Filial"}
                            </Badge>
                          </td>
                          <td className="py-3 pr-3 text-xs text-muted-foreground">
                            {emp.cidade ? `${emp.cidade}/${emp.estado}` : "—"}
                          </td>
                          <td className="py-3 pr-3 text-xs tabular-nums">
                            <span className="font-semibold text-foreground">{emp.viagens}</span>{" "}
                            <span className="text-muted-foreground">
                              ({emp.viagens_em_andamento} ativas)
                            </span>
                          </td>
                          <td className="py-3 pr-3 font-mono text-xs tabular-nums">
                            {formatKm(emp.km_rodado)}
                          </td>
                          <td className="py-3 pr-3 text-right font-mono text-sm font-semibold tabular-nums">
                            {formatCurrency(emp.total_despesas)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
