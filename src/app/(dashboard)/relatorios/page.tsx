"use client";

import * as React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  Download,
  FileDown,
  Fuel,
  MapPin,
  RefreshCw,
  ShieldCheck,
  Truck,
  Users,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { MercosulPlate, RouteTrail } from "@/components/domain/LogisticsUi";
import { PageHeader } from "@/components/layout/PageHeader";
import { UserAvatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { QueryErrorCard } from "@/components/ui/query-error-card";
import { SelectField } from "@/components/ui/select-field";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { apiClient } from "@/core/api/api-client";
import { useTenant } from "@/core/providers/TenantProvider";
import { queryKeys } from "@/core/query/query-client";
import { cn } from "@/core/utils/cn";
import { downloadCsv } from "@/core/utils/export-csv";
import { exportExecutiveAnalyticsPdf } from "@/core/utils/export-pdf";
import {
  formatCompactCurrency,
  formatConsumption,
  formatCurrency,
  formatKm,
  formatLiters,
  FUEL_LABELS,
} from "@/core/utils/format";
import { analyticsApi } from "@/features/dashboard/api/analytics.api";
import type { AnalyticsPeriod, PaginatedResponse, Usuario, Veiculo } from "@/types/domain";

const TOOLTIP_STYLE = {
  backgroundColor: "var(--popover)",
  border: "1px solid var(--border)",
  borderRadius: "12px",
  fontSize: "12px",
  color: "var(--popover-foreground)",
  boxShadow: "0 10px 25px -5px rgba(15, 23, 42, 0.16)",
};

function splitRouteParts(rota: string): [string, string] | null {
  const parts = rota.split(/\s*(?:→|->)\s*/);
  if (parts.length === 2 && parts[0] && parts[1]) return [parts[0], parts[1]];
  return null;
}

export default function RelatoriosPage() {
  const { activeEmpresaId, activeEmpresa, incluirFiliais, isReady } = useTenant();

  const [periodo, setPeriodo] = React.useState<Exclude<AnalyticsPeriod, "custom">>("90d");
  const [dataInicio, setDataInicio] = React.useState("");
  const [dataFim, setDataFim] = React.useState("");
  const [veiculoId, setVeiculoId] = React.useState("");
  const [usuarioId, setUsuarioId] = React.useState("");

  const veiculosQuery = useQuery({
    queryKey: queryKeys.veiculos.list({ todos: true, empresa_id: activeEmpresaId }),
    queryFn: () =>
      apiClient.get<PaginatedResponse<Veiculo>>("veiculos", {
        todos: true,
        empresa_id: activeEmpresaId || undefined,
      }),
    enabled: isReady,
    staleTime: 60_000,
  });

  const motoristasQuery = useQuery({
    queryKey: queryKeys.motoristas.list({ todos: true, empresa_id: activeEmpresaId }),
    queryFn: () =>
      apiClient.get<PaginatedResponse<Usuario>>("usuarios", {
        todos: true,
        role: "motorista",
        empresa_id: activeEmpresaId || undefined,
      }),
    enabled: isReady,
    staleTime: 60_000,
  });

  const analyticsParams = React.useMemo(
    () => ({
      empresa_id: activeEmpresaId,
      incluir_filiais: incluirFiliais,
      periodo,
      data_inicio: dataInicio || undefined,
      data_fim: dataFim || undefined,
      veiculo_id: veiculoId || undefined,
      usuario_id: usuarioId || undefined,
    }),
    [activeEmpresaId, incluirFiliais, periodo, dataInicio, dataFim, veiculoId, usuarioId],
  );

  const reportQuery = useQuery({
    queryKey: queryKeys.analytics.dashboard(analyticsParams),
    queryFn: () => analyticsApi.getDashboard(analyticsParams),
    enabled: isReady,
  });

  const data = reportQuery.data;

  const exportVeiculosCsv = () => {
    if (!data) return;
    downloadCsv(
      `eficiencia_frota_${new Date().toISOString().slice(0, 10)}.csv`,
      [
        "Placa",
        "Modelo",
        "Status",
        "Viagens",
        "KM Rodado",
        "Litros Combustível",
        "Litros Arla 32",
        "Consumo (km/L)",
        "Custo Abastecimento",
        "Custo Manutenção",
        "Custo/KM",
        "Total Despesas",
      ],
      data.ranking_veiculos.map((v) => [
        v.placa,
        v.modelo,
        v.status,
        v.viagens_total,
        v.km_rodado,
        v.litros_combustivel,
        v.litros_arla,
        v.media_consumo,
        v.custo_abastecimento,
        v.custo_manutencao,
        v.custo_por_km,
        v.total_despesas,
      ]),
    );
  };

  const exportMotoristasCsv = () => {
    if (!data) return;
    downloadCsv(
      `ranking_motoristas_${new Date().toISOString().slice(0, 10)}.csv`,
      [
        "Motorista",
        "E-mail",
        "Viagens",
        "KM Rodado",
        "Consumo (km/L)",
        "Média por Viagem",
        "Despesas sem Nota",
        "Valor sem Nota",
        "Total Despesas",
      ],
      data.ranking_motoristas.map((m) => [
        m.nome,
        m.email,
        m.viagens_total,
        m.km_rodado,
        m.media_consumo,
        m.media_por_viagem,
        m.sem_comprovante_qtd,
        m.sem_comprovante_valor,
        m.total_despesas,
      ]),
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Relatórios & Inteligência Operacional"
        description="Compare eficiência por veículo (km/L e R$/km), condutores, combustíveis e compliance fiscal."
        actions={
          <>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => void reportQuery.refetch()}
              disabled={reportQuery.isFetching}
            >
              <RefreshCw className={cn("h-3.5 w-3.5", reportQuery.isFetching && "animate-spin")} />
              Atualizar
            </Button>
            {data && (
              <Button
                type="button"
                size="sm"
                onClick={() => exportExecutiveAnalyticsPdf(data, activeEmpresa)}
              >
                <FileDown className="h-3.5 w-3.5" />
                Exportar PDF
              </Button>
            )}
          </>
        }
      />

      {/* Filtros avançados */}
      <Card>
        <CardContent className="grid gap-3 pt-5 sm:grid-cols-2 lg:grid-cols-6">
          <div className="space-y-1">
            <label className="text-xs font-semibold text-foreground/80">Período</label>
            <SelectField
              value={periodo}
              onChange={(e) => {
                setDataInicio("");
                setDataFim("");
                setPeriodo(e.target.value as Exclude<AnalyticsPeriod, "custom">);
              }}
              className="h-9 text-xs"
            >
              <option value="7d">Últimos 7 dias</option>
              <option value="30d">Últimos 30 dias</option>
              <option value="90d">Últimos 90 dias</option>
              <option value="mes_atual">Mês atual</option>
              <option value="12m">Últimos 12 meses</option>
              <option value="tudo">Todo o histórico</option>
            </SelectField>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-foreground/80">Data inicial</label>
            <Input
              type="date"
              value={dataInicio}
              onChange={(e) => setDataInicio(e.target.value)}
              className="h-9 text-xs"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-foreground/80">Data final</label>
            <Input
              type="date"
              value={dataFim}
              onChange={(e) => setDataFim(e.target.value)}
              className="h-9 text-xs"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-foreground/80">Veículo</label>
            <SelectField
              value={veiculoId}
              onChange={(e) => setVeiculoId(e.target.value)}
              className="h-9 text-xs"
            >
              <option value="">Todos os veículos</option>
              {(veiculosQuery.data?.docs ?? []).map((v) => (
                <option key={v._id} value={v._id}>
                  {v.placa} — {v.modelo}
                </option>
              ))}
            </SelectField>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-foreground/80">Motorista</label>
            <SelectField
              value={usuarioId}
              onChange={(e) => setUsuarioId(e.target.value)}
              className="h-9 text-xs"
            >
              <option value="">Todos os motoristas</option>
              {(motoristasQuery.data?.docs ?? []).map((m) => (
                <option key={m._id} value={m._id}>
                  {m.nome}
                </option>
              ))}
            </SelectField>
          </div>

          <div className="flex items-end">
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-9 w-full text-xs"
              onClick={() => {
                setPeriodo("90d");
                setDataInicio("");
                setDataFim("");
                setVeiculoId("");
                setUsuarioId("");
              }}
            >
              Limpar filtros
            </Button>
          </div>
        </CardContent>
      </Card>

      {reportQuery.isError && (
        <QueryErrorCard
          error={reportQuery.error}
          title="Erro ao gerar relatórios analíticos"
          onRetry={() => void reportQuery.refetch()}
          isRetrying={reportQuery.isFetching}
        />
      )}

      {reportQuery.isLoading || !data ? (
        <div className="space-y-4">
          <Skeleton className="h-10 w-80 rounded-xl" />
          <Skeleton className="h-80 w-full rounded-2xl" />
        </div>
      ) : (
        <Tabs defaultValue="frota">
          <TabsList>
            <TabsTrigger value="frota">
              <Truck className="h-3.5 w-3.5" /> Eficiência da Frota
            </TabsTrigger>
            <TabsTrigger value="motoristas">
              <Users className="h-3.5 w-3.5" /> Motoristas
            </TabsTrigger>
            <TabsTrigger value="combustiveis">
              <Fuel className="h-3.5 w-3.5" /> Combustível &amp; Arla 32
            </TabsTrigger>
            <TabsTrigger value="auditoria">
              <ShieldCheck className="h-3.5 w-3.5" /> Rotas &amp; Compliance
            </TabsTrigger>
          </TabsList>

          {/* ABA 1: EFICIÊNCIA DA FROTA */}
          <TabsContent value="frota" className="space-y-4">
            <Card>
              <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-2">
                <div>
                  <CardTitle>Comparativo de Eficiência — Consumo (km/L) &amp; Custo (R$/km)</CardTitle>
                  <CardDescription>
                    Identifique caminhões com maior custo operacional ou consumo abaixo da média.
                  </CardDescription>
                </div>
                <Button size="sm" variant="outline" onClick={exportVeiculosCsv}>
                  <Download className="h-3.5 w-3.5" /> CSV Frota
                </Button>
              </CardHeader>
              <CardContent className="space-y-5">
                {data.ranking_veiculos.length === 0 ? (
                  <EmptyState icon={Truck} title="Nenhum veículo com dados no recorte atual" />
                ) : (
                  <>
                    <div className="h-68 min-w-0">
                      <ResponsiveContainer width="100%" height={268} minWidth={0}>
                        <BarChart
                          data={data.ranking_veiculos.slice(0, 10)}
                          margin={{ top: 10, right: 12, left: -8, bottom: 0 }}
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
                          />
                          <Tooltip contentStyle={TOOLTIP_STYLE} />
                          <Legend wrapperStyle={{ fontSize: "12px", paddingTop: "8px" }} />
                          <Bar
                            dataKey="media_consumo"
                            name="Média (km/L)"
                            fill="#10B981"
                            maxBarSize={42}
                            radius={[6, 6, 0, 0]}
                            isAnimationActive={false}
                          />
                          <Bar
                            dataKey="custo_por_km"
                            name="Custo (R$/km)"
                            fill="#FF851A"
                            maxBarSize={42}
                            radius={[6, 6, 0, 0]}
                            isAnimationActive={false}
                          />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead>
                          <tr className="border-b bg-muted/40 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                            <th className="rounded-l-lg py-2.5 pl-3 pr-3">Veículo</th>
                            <th className="py-2.5 pr-3">Viagens</th>
                            <th className="py-2.5 pr-3">KM Rodado</th>
                            <th className="py-2.5 pr-3">Diesel / Arla</th>
                            <th className="py-2.5 pr-3">Consumo</th>
                            <th className="py-2.5 pr-3">R$/km</th>
                            <th className="py-2.5 pr-3">Manutenção</th>
                            <th className="rounded-r-lg py-2.5 pr-3 text-right">Total</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y">
                          {data.ranking_veiculos.map((v) => (
                            <tr key={v.veiculo_id} className="transition-colors hover:bg-muted/35">
                              <td className="py-3 pl-3 pr-3">
                                <div className="flex items-center gap-2.5">
                                  <MercosulPlate plate={v.placa} size="sm" />
                                  <span className="font-semibold text-foreground">{v.modelo}</span>
                                </div>
                              </td>
                              <td className="py-3 pr-3 text-xs tabular-nums">{v.viagens_total}</td>
                              <td className="py-3 pr-3 font-mono text-xs tabular-nums">
                                {formatKm(v.km_rodado)}
                              </td>
                              <td className="py-3 pr-3 font-mono text-xs text-muted-foreground tabular-nums">
                                {formatLiters(v.litros_combustivel)} / {formatLiters(v.litros_arla)}
                              </td>
                              <td className="py-3 pr-3 font-mono text-xs font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                                {formatConsumption(v.media_consumo)}
                              </td>
                              <td className="py-3 pr-3 font-mono text-xs tabular-nums">
                                {v.custo_por_km > 0 ? formatCurrency(v.custo_por_km) : "—"}
                              </td>
                              <td className="py-3 pr-3 font-mono text-xs text-rose-600 dark:text-rose-400 tabular-nums">
                                {formatCurrency(v.custo_manutencao)}
                              </td>
                              <td className="py-3 pr-3 text-right font-mono text-sm font-semibold tabular-nums">
                                {formatCurrency(v.total_despesas)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* ABA 2: MOTORISTAS */}
          <TabsContent value="motoristas">
            <Card>
              <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-2">
                <div>
                  <CardTitle>Ranking de Motoristas &amp; Disciplina Fiscal</CardTitle>
                  <CardDescription>
                    Acompanhamento de gasto médio por viagem, consumo e comprovantes pendentes por condutor.
                  </CardDescription>
                </div>
                <Button size="sm" variant="outline" onClick={exportMotoristasCsv}>
                  <Download className="h-3.5 w-3.5" /> CSV Motoristas
                </Button>
              </CardHeader>
              <CardContent>
                {data.ranking_motoristas.length === 0 ? (
                  <EmptyState icon={Users} title="Nenhum motorista com movimentação no período" />
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead>
                        <tr className="border-b bg-muted/40 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                          <th className="rounded-l-lg py-2.5 pl-3 pr-3">Motorista</th>
                          <th className="py-2.5 pr-3">Viagens</th>
                          <th className="py-2.5 pr-3">KM Rodado</th>
                          <th className="py-2.5 pr-3">Consumo</th>
                          <th className="py-2.5 pr-3">Média / Viagem</th>
                          <th className="py-2.5 pr-3">Pendências NF</th>
                          <th className="rounded-r-lg py-2.5 pr-3 text-right">Total Gasto</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {data.ranking_motoristas.map((m) => (
                          <tr key={m.usuario_id} className="transition-colors hover:bg-muted/35">
                            <td className="py-3 pl-3 pr-3">
                              <div className="flex items-center gap-2.5">
                                <UserAvatar name={m.nome} className="h-8 w-8" />
                                <div>
                                  <div className="font-semibold text-foreground">{m.nome}</div>
                                  <div className="text-xs text-muted-foreground">{m.email}</div>
                                </div>
                              </div>
                            </td>
                            <td className="py-3 pr-3 text-xs tabular-nums">{m.viagens_total}</td>
                            <td className="py-3 pr-3 font-mono text-xs tabular-nums">
                              {formatKm(m.km_rodado)}
                            </td>
                            <td className="py-3 pr-3 font-mono text-xs font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                              {formatConsumption(m.media_consumo)}
                            </td>
                            <td className="py-3 pr-3 font-mono text-xs tabular-nums">
                              {formatCurrency(m.media_por_viagem)}
                            </td>
                            <td className="py-3 pr-3">
                              {m.sem_comprovante_qtd > 0 ? (
                                <Badge variant="warning" className="font-mono text-[10px]">
                                  {m.sem_comprovante_qtd} ({formatCompactCurrency(m.sem_comprovante_valor)})
                                </Badge>
                              ) : (
                                <Badge variant="success" className="text-[10px]">
                                  100% em dia
                                </Badge>
                              )}
                            </td>
                            <td className="py-3 pr-3 text-right font-mono text-sm font-semibold tabular-nums">
                              {formatCurrency(m.total_despesas)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* ABA 3: COMBUSTÍVEL & ARLA 32 */}
          <TabsContent value="combustiveis" className="space-y-4">
            <div className="grid gap-5 lg:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle>Resumo por Tipo de Fluido</CardTitle>
                  <CardDescription>
                    Volume abastecido, gasto acumulado e preço médio por litro.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {data.combustiveis.length === 0 ? (
                    <EmptyState icon={Fuel} title="Nenhum abastecimento no período" />
                  ) : (
                    <div className="divide-y rounded-xl border">
                      {data.combustiveis.map((c) => (
                        <div
                          key={c.tipo_combustivel}
                          className="flex items-center justify-between gap-3 px-4 py-3.5 transition-colors hover:bg-muted/35"
                        >
                          <div className="flex items-center gap-3">
                            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-orange-500/12 text-orange-600 dark:text-orange-400">
                              <Fuel className="h-4.5 w-4.5" />
                            </div>
                            <div>
                              <p className="text-sm font-semibold text-foreground">
                                {FUEL_LABELS[c.tipo_combustivel] || c.tipo_combustivel}
                              </p>
                              <p className="text-xs text-muted-foreground tabular-nums">
                                {c.quantidade} abastecimento(s) • {formatLiters(c.total_litros)}
                              </p>
                            </div>
                          </div>
                          <div className="text-right font-mono tabular-nums">
                            <p className="text-sm font-semibold text-foreground">
                              {formatCurrency(c.total_valor)}
                            </p>
                            <p className="text-xs font-medium text-primary">
                              méd. {formatCurrency(c.preco_medio_litro)}/L
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Volume Abastecido no Período (Litros)</CardTitle>
                  <CardDescription>
                    Consumo de combustível ao longo da janela temporal.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="h-64 min-w-0">
                    <ResponsiveContainer width="100%" height={252} minWidth={0}>
                      <BarChart
                        data={data.evolucao}
                        margin={{ top: 10, right: 12, left: -12, bottom: 0 }}
                      >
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
                        />
                        <Tooltip
                          contentStyle={TOOLTIP_STYLE}
                          formatter={(val) => [formatLiters(Number(val)), "Litros"]}
                        />
                        <Bar
                          dataKey="litros"
                          name="Litros"
                          fill="#FF851A"
                          maxBarSize={42}
                          radius={[6, 6, 0, 0]}
                          isAnimationActive={false}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* ABA 4: ROTAS & COMPLIANCE */}
          <TabsContent value="auditoria" className="space-y-4">
            <div className="grid gap-5 lg:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <MapPin className="h-4.5 w-4.5 text-brand" />
                    Rotas Mais Frequentes &amp; Custo Médio
                  </CardTitle>
                  <CardDescription>Corredores logísticos com maior volume financeiro.</CardDescription>
                </CardHeader>
                <CardContent>
                  {data.top_rotas.length === 0 ? (
                    <EmptyState icon={MapPin} title="Nenhuma rota registrada" />
                  ) : (
                    <div className="divide-y rounded-xl border">
                      {data.top_rotas.map((r) => {
                        const parts = splitRouteParts(r.rota);
                        return (
                          <div
                            key={r.rota}
                            className="flex items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-muted/35"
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
                            <div className="shrink-0 text-right font-mono tabular-nums">
                              <p className="text-sm font-semibold text-foreground">
                                {formatCurrency(r.custo_total)}
                              </p>
                              <p className="text-[11px] text-muted-foreground">
                                {formatCurrency(r.custo_medio)} / viagem
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <ShieldCheck className="h-4.5 w-4.5 text-emerald-500" />
                    Painel de Compliance &amp; Alertas
                  </CardTitle>
                  <CardDescription>
                    Pontos de atenção detectados automaticamente na operação.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  {data.alertas.length === 0 ? (
                    <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/10 p-4 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                      Nenhuma anomalia fiscal ou operacional encontrada no período selecionado.
                    </div>
                  ) : (
                    data.alertas.map((a) => (
                      <Link
                        key={a.tipo}
                        href={a.link}
                        className="flex items-start gap-3 rounded-xl border p-3.5 text-xs transition-colors hover:bg-muted/50"
                      >
                        <AlertTriangle
                          className={cn(
                            "mt-0.5 h-4 w-4 shrink-0",
                            a.severidade === "critical"
                              ? "text-rose-500"
                              : a.severidade === "warning"
                                ? "text-amber-500"
                                : "text-sky-500",
                          )}
                        />
                        <div>
                          <p className="font-semibold text-foreground">{a.titulo}</p>
                          <p className="mt-0.5 text-muted-foreground">{a.descricao}</p>
                        </div>
                      </Link>
                    ))
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
}
