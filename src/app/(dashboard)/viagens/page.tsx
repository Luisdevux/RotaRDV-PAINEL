"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle2,
  Download,
  Eye,
  FileDown,
  Gauge,
  Loader2,
  Plus,
  Receipt,
  Route,
  Search,
  Trash2,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import {
  CategoryPill,
  MercosulPlate,
  RouteTrail,
  StatStrip,
  TripStatusPill,
} from "@/components/domain/LogisticsUi";
import { PageHeader } from "@/components/layout/PageHeader";
import { UserAvatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { DataTablePagination } from "@/components/ui/data-table-pagination";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { QueryErrorCard } from "@/components/ui/query-error-card";
import { SelectField } from "@/components/ui/select-field";
import { Skeleton } from "@/components/ui/skeleton";
import { apiClient, ApiClientError } from "@/core/api/api-client";
import { useDebounce } from "@/core/hooks/use-debounce";
import { useConfirm } from "@/core/providers/ConfirmProvider";
import { useTenant } from "@/core/providers/TenantProvider";
import { queryKeys } from "@/core/query/query-client";
import { downloadCsv } from "@/core/utils/export-csv";
import { exportTripRdvPdf } from "@/core/utils/export-pdf";
import {
  EXPENSE_CATEGORY_META,
  formatConsumption,
  formatCurrency,
  formatDate,
  formatKm,
  formatLiters,
  formatLocation,
  toInputDate,
  TRIP_STATUS_META,
} from "@/core/utils/format";
import type { Despesa, PaginatedResponse, TripStatus, Usuario, Veiculo, Viagem } from "@/types/domain";

function ViagensContent() {
  const searchParams = useSearchParams();
  const qc = useQueryClient();
  const confirm = useConfirm();
  const { activeEmpresaId, activeEmpresa, incluirFiliais, isReady } = useTenant();

  const [busca, setBusca] = React.useState("");
  const debouncedBusca = useDebounce(busca, 300);
  const [status, setStatus] = React.useState<string>(searchParams.get("status") ?? "");
  const [dataInicio, setDataInicio] = React.useState("");
  const [dataFim, setDataFim] = React.useState("");
  const [page, setPage] = React.useState(1);
  const [limite, setLimite] = React.useState(10);

  // Modais
  const [createOpen, setCreateOpen] = React.useState(false);
  const [detailTrip, setDetailTrip] = React.useState<Viagem | null>(null);
  const [finishTrip, setFinishTrip] = React.useState<Viagem | null>(null);
  const [cancelTrip, setCancelTrip] = React.useState<Viagem | null>(null);

  // Form Criar Viagem
  const [newUsuarioId, setNewUsuarioId] = React.useState("");
  const [newVeiculoId, setNewVeiculoId] = React.useState("");
  const [newOrigCidade, setNewOrigCidade] = React.useState("");
  const [newOrigUf, setNewOrigUf] = React.useState("");
  const [newDestCidade, setNewDestCidade] = React.useState("");
  const [newDestUf, setNewDestUf] = React.useState("");
  const [newKmInicial, setNewKmInicial] = React.useState("");
  const [newDataInicio, setNewDataInicio] = React.useState(() => toInputDate(new Date()));
  const [newDescricao, setNewDescricao] = React.useState("");

  // Form Concluir / Cancelar
  const [kmFinal, setKmFinal] = React.useState("");
  const [dataFimClose, setDataFimClose] = React.useState(() => toInputDate(new Date()));
  const [motivoObs, setMotivoObs] = React.useState("");

  React.useEffect(() => {
    setPage(1);
  }, [debouncedBusca, status, dataInicio, dataFim, activeEmpresaId, incluirFiliais]);

  const listParams = React.useMemo(
    () => ({
      empresa_id: activeEmpresaId || undefined,
      incluir_filiais: incluirFiliais ? "true" : undefined,
      busca: debouncedBusca || undefined,
      status: status || undefined,
      data_inicio: dataInicio || undefined,
      data_fim: dataFim || undefined,
      page,
      limite,
    }),
    [activeEmpresaId, incluirFiliais, debouncedBusca, status, dataInicio, dataFim, page, limite],
  );

  const viagensQuery = useQuery({
    queryKey: queryKeys.viagens.list(listParams),
    queryFn: () => apiClient.get<PaginatedResponse<Viagem>>("viagens", listParams),
    enabled: isReady,
  });

  const motoristasQuery = useQuery({
    queryKey: queryKeys.motoristas.list({ todos: true, empresa_id: activeEmpresaId }),
    queryFn: () =>
      apiClient.get<PaginatedResponse<Usuario>>("usuarios", {
        todos: true,
        role: "motorista",
        status: "ativo",
        empresa_id: activeEmpresaId || undefined,
      }),
    enabled: createOpen && isReady,
  });

  const veiculosQuery = useQuery({
    queryKey: queryKeys.veiculos.list({ todos: true, empresa_id: activeEmpresaId }),
    queryFn: () =>
      apiClient.get<PaginatedResponse<Veiculo>>("veiculos", {
        todos: true,
        status: "ativo",
        empresa_id: activeEmpresaId || undefined,
      }),
    enabled: createOpen && isReady,
  });

  const detailExpensesQuery = useQuery({
    queryKey: queryKeys.despesas.byTrip(detailTrip?._id ?? ""),
    queryFn: () =>
      apiClient.get<PaginatedResponse<Despesa>>("despesas", {
        viagem_id: detailTrip!._id,
        todos: true,
      }),
    enabled: Boolean(detailTrip?._id),
  });

  const invalidateAll = () => {
    void qc.invalidateQueries({ queryKey: queryKeys.viagens.all });
    void qc.invalidateQueries({ queryKey: ["analytics"] });
  };

  const createMutation = useMutation({
    mutationFn: () =>
      apiClient.post<Viagem>("viagens", {
        usuario_id: newUsuarioId,
        veiculo_id: newVeiculoId,
        empresa_id: activeEmpresaId || undefined,
        origem: { cidade: newOrigCidade.trim(), estado: newOrigUf.trim().toUpperCase() },
        destino: { cidade: newDestCidade.trim(), estado: newDestUf.trim().toUpperCase() },
        km_inicial: Number(newKmInicial),
        data_inicio: new Date(`${newDataInicio}T08:00:00`).toISOString(),
        descricao: newDescricao.trim(),
      }),
    onSuccess: () => {
      toast.success("Viagem aberta com sucesso!");
      setCreateOpen(false);
      setNewOrigCidade("");
      setNewOrigUf("");
      setNewDestCidade("");
      setNewDestUf("");
      setNewKmInicial("");
      setNewDescricao("");
      invalidateAll();
    },
    onError: (err) => toast.error(err instanceof ApiClientError ? err.message : "Erro ao abrir viagem."),
  });

  const finishMutation = useMutation({
    mutationFn: () =>
      apiClient.patch<Viagem>(`viagens/${finishTrip!._id}`, {
        status: "concluída",
        km_final: Number(kmFinal),
        data_fim: new Date(`${dataFimClose}T18:00:00`).toISOString(),
        ...(motivoObs.trim() ? { descricao: motivoObs.trim() } : {}),
      }),
    onSuccess: () => {
      toast.success("Viagem concluída e odômetro do veículo atualizado!");
      setFinishTrip(null);
      setDetailTrip(null);
      invalidateAll();
    },
    onError: (err) => toast.error(err instanceof ApiClientError ? err.message : "Erro ao concluir viagem."),
  });

  const cancelMutation = useMutation({
    mutationFn: () =>
      apiClient.patch<Viagem>(`viagens/${cancelTrip!._id}`, {
        status: "cancelada",
        data_fim: new Date().toISOString(),
        ...(motivoObs.trim() ? { descricao: motivoObs.trim() } : {}),
      }),
    onSuccess: () => {
      toast.success("Viagem cancelada.");
      setCancelTrip(null);
      setDetailTrip(null);
      invalidateAll();
    },
    onError: (err) => toast.error(err instanceof ApiClientError ? err.message : "Erro ao cancelar viagem."),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiClient.delete(`viagens/${id}`),
    onSuccess: () => {
      toast.success("Viagem e despesas vinculadas removidas.");
      setDetailTrip(null);
      invalidateAll();
      void qc.invalidateQueries({ queryKey: queryKeys.despesas.all });
    },
    onError: (err) => toast.error(err instanceof ApiClientError ? err.message : "Erro ao excluir viagem."),
  });

  const handleExportCsv = async () => {
    try {
      const all = await apiClient.get<PaginatedResponse<Viagem>>("viagens", {
        ...listParams,
        todos: true,
        page: undefined,
        limite: undefined,
      });
      downloadCsv(
        `viagens_rotardv_${new Date().toISOString().slice(0, 10)}.csv`,
        [
          "Início",
          "Fim",
          "Status",
          "Motorista",
          "Placa",
          "Modelo",
          "Origem",
          "Destino",
          "KM Inicial",
          "KM Final",
          "KM Percorrido",
          "Consumo (km/L)",
          "Total Despesas",
        ],
        all.docs.map((v) => [
          formatDate(v.data_inicio),
          formatDate(v.data_fim),
          TRIP_STATUS_META[v.status]?.label || v.status,
          v.usuario_snapshot.nome,
          v.veiculo_snapshot.placa,
          v.veiculo_snapshot.modelo,
          formatLocation(v.origem),
          formatLocation(v.destino),
          v.km_inicial,
          v.km_final ?? "",
          v.resumo_financeiro?.metricas.km_percorrido ?? 0,
          v.resumo_financeiro?.metricas.media_consumo ?? 0,
          v.resumo_financeiro?.total_geral ?? 0,
        ]),
      );
      toast.success(`${all.docs.length} viagem(ns) exportada(s) em CSV.`);
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Erro ao exportar CSV.");
    }
  };

  const docs = viagensQuery.data?.docs ?? [];
  const totalDocs = viagensQuery.data?.totalDocs ?? 0;

  const pageSummary = React.useMemo(() => {
    let emAndamento = 0;
    let concluidas = 0;
    let volumeRdv = 0;
    for (const v of docs) {
      if (v.status === "em_andamento") emAndamento += 1;
      if (v.status === "concluída") concluidas += 1;
      volumeRdv += v.resumo_financeiro?.total_geral ?? 0;
    }
    return { emAndamento, concluidas, volumeRdv };
  }, [docs]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Viagens & RDV"
        description="Acompanhe rotas em trânsito, encerre odômetros, emita relatórios RDV em PDF e abra novas viagens."
        actions={
          <>
            <Button size="sm" variant="outline" onClick={() => void handleExportCsv()}>
              <Download className="h-3.5 w-3.5" /> Exportar CSV
            </Button>
            <Button size="sm" onClick={() => setCreateOpen(true)}>
              <Plus className="h-3.5 w-3.5" /> Nova Viagem
            </Button>
          </>
        }
      />

      <StatStrip
        items={[
          {
            label: "Viagens Encontradas",
            value: totalDocs,
            hint: "no filtro",
            icon: Route,
            tone: "brand",
          },
          {
            label: "Em Trânsito",
            value: pageSummary.emAndamento,
            hint: "nesta página",
            icon: Gauge,
            tone: "sky",
          },
          {
            label: "Concluídas",
            value: pageSummary.concluidas,
            hint: "nesta página",
            icon: CheckCircle2,
            tone: "emerald",
          },
          {
            label: "Volume RDV",
            value: formatCurrency(pageSummary.volumeRdv),
            icon: Receipt,
            tone: "violet",
          },
        ]}
      />

      {/* Barra de Filtros Server-Side */}
      <Card>
        <CardContent className="grid grid-cols-1 gap-2.5 pt-5 sm:grid-cols-2 lg:flex lg:flex-wrap lg:items-center">
          <div className="relative sm:col-span-2 lg:min-w-[220px] lg:flex-1">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar por motorista, placa, cidade ou UF..."
              className="h-9 pl-9 text-xs"
            />
          </div>
          <SelectField
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="h-9 w-full text-xs lg:w-44"
          >
            <option value="">Todos os status</option>
            <option value="em_andamento">Em andamento</option>
            <option value="concluída">Concluída</option>
            <option value="cancelada">Cancelada</option>
          </SelectField>
          <div className="grid grid-cols-2 gap-2 lg:flex lg:items-center">
            <Input
              type="date"
              value={dataInicio}
              onChange={(e) => setDataInicio(e.target.value)}
              className="h-9 w-full text-xs lg:w-36"
              aria-label="Data inicial"
            />
            <Input
              type="date"
              value={dataFim}
              onChange={(e) => setDataFim(e.target.value)}
              className="h-9 w-full text-xs lg:w-36"
              aria-label="Data final"
            />
          </div>
          {(busca || status || dataInicio || dataFim) && (
            <Button
              size="sm"
              variant="ghost"
              className="h-9 text-xs"
              onClick={() => {
                setBusca("");
                setStatus("");
                setDataInicio("");
                setDataFim("");
              }}
            >
              Limpar
            </Button>
          )}
        </CardContent>
      </Card>

      {viagensQuery.isError && (
        <QueryErrorCard
          error={viagensQuery.error}
          title="Erro ao listar viagens"
          onRetry={() => void viagensQuery.refetch()}
          isRetrying={viagensQuery.isFetching}
        />
      )}

      <Card>
        <CardContent className="pt-5">
          {viagensQuery.isLoading ? (
            <div className="space-y-2.5">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-14 w-full rounded-xl" />
              ))}
            </div>
          ) : docs.length === 0 ? (
            <EmptyState
              icon={Route}
              title="Nenhuma viagem encontrada"
              description="Ajuste os filtros aplicados ou abra uma nova viagem para um motorista."
            />
          ) : (
            <>
              {/* Mobile Card View (< md) */}
              <div className="space-y-3 md:hidden">
                {docs.map((v) => (
                  <div key={v._id} className="space-y-3 rounded-xl border bg-background/50 p-3.5">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-medium text-muted-foreground tabular-nums">
                          {formatDate(v.data_inicio)}
                          {v.data_fim ? ` até ${formatDate(v.data_fim)}` : " • em curso"}
                        </span>
                        <TripStatusPill status={v.status as TripStatus} />
                      </div>
                      <RouteTrail
                        origin={formatLocation(v.origem)}
                        destination={formatLocation(v.destino)}
                        compact
                      />
                    </div>

                    <div className="flex items-center justify-between gap-2 border-y border-border/60 py-2.5 text-xs">
                      <div className="flex min-w-0 items-center gap-2">
                        <UserAvatar name={v.usuario_snapshot.nome} className="h-7 w-7" />
                        <span className="truncate font-semibold text-foreground">
                          {v.usuario_snapshot.nome}
                        </span>
                      </div>
                      <MercosulPlate plate={v.veiculo_snapshot.placa} size="sm" />
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <div className="text-xs tabular-nums">
                        <span className="text-muted-foreground">Total RDV: </span>
                        <span className="font-mono font-bold text-foreground">
                          {formatCurrency(v.resumo_financeiro?.total_geral ?? 0)}
                        </span>
                      </div>
                      <div className="inline-flex items-center gap-1">
                        <Button size="sm" variant="outline" className="h-7.5 px-2.5 text-xs" onClick={() => setDetailTrip(v)}>
                          <Eye className="h-3.5 w-3.5" /> Detalhes
                        </Button>
                        {v.status === "em_andamento" && (
                          <Button
                            size="icon"
                            variant="outline"
                            className="h-7.5 w-7.5 text-emerald-600"
                            title="Concluir viagem"
                            onClick={() => {
                              setKmFinal(String(v.km_inicial));
                              setDataFimClose(toInputDate(new Date()));
                              setMotivoObs(v.descricao || "");
                              setFinishTrip(v);
                            }}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop Table View (>= md) — dimensionada para caber 100% em 1280px e 1440px */}
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b bg-muted/40 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      <th className="rounded-l-lg py-2.5 pl-3 pr-2">Rota &amp; Período</th>
                      <th className="py-2.5 pr-2">Motorista</th>
                      <th className="py-2.5 pr-2">Veículo</th>
                      <th className="py-2.5 pr-2">Odômetro / Consumo</th>
                      <th className="py-2.5 pr-2">Status</th>
                      <th className="py-2.5 pr-2 text-right">Total RDV</th>
                      <th className="rounded-r-lg py-2.5 pr-2 text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {docs.map((v) => (
                      <tr key={v._id} className="transition-colors hover:bg-muted/35">
                        <td className="py-3 pl-3 pr-2">
                          <RouteTrail
                            origin={formatLocation(v.origem)}
                            destination={formatLocation(v.destino)}
                            compact
                          />
                          <div className="mt-1 text-[11px] text-muted-foreground tabular-nums">
                            {formatDate(v.data_inicio)}
                            {v.data_fim ? ` até ${formatDate(v.data_fim)}` : " • em curso"}
                          </div>
                        </td>
                        <td className="py-3 pr-2">
                          <div className="flex items-center gap-2">
                            <UserAvatar name={v.usuario_snapshot.nome} className="h-7 w-7 text-[11px]" />
                            <span
                              className="max-w-[130px] truncate text-[13px] font-semibold text-foreground"
                              title={v.usuario_snapshot.nome}
                            >
                              {v.usuario_snapshot.nome}
                            </span>
                          </div>
                        </td>
                        <td className="py-3 pr-2">
                          <div className="flex flex-col items-start gap-0.5">
                            <MercosulPlate plate={v.veiculo_snapshot.placa} size="sm" />
                            <span
                              className="max-w-[115px] truncate text-[11px] text-muted-foreground"
                              title={v.veiculo_snapshot.modelo}
                            >
                              {v.veiculo_snapshot.modelo}
                            </span>
                          </div>
                        </td>
                        <td className="whitespace-nowrap py-3 pr-2 tabular-nums">
                          <div className="font-mono text-[11px] font-medium text-foreground">
                            {v.km_inicial.toLocaleString("pt-BR")} →{" "}
                            {v.km_final != null ? `${v.km_final.toLocaleString("pt-BR")} km` : "—"}
                          </div>
                          <div className="mt-0.5 font-mono text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                            {formatConsumption(v.resumo_financeiro?.metricas.media_consumo)}
                          </div>
                        </td>
                        <td className="whitespace-nowrap py-3 pr-2">
                          <TripStatusPill status={v.status as TripStatus} />
                        </td>
                        <td className="whitespace-nowrap py-3 pr-2 text-right font-mono text-[13px] font-semibold tabular-nums">
                          {formatCurrency(v.resumo_financeiro?.total_geral ?? 0)}
                        </td>
                        <td className="whitespace-nowrap py-3 pr-2 text-right">
                          <div className="inline-flex items-center gap-0.5">
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-7 w-7"
                              title="Ver detalhes e emitir RDV"
                              onClick={() => setDetailTrip(v)}
                            >
                              <Eye className="h-3.5 w-3.5" />
                            </Button>
                            {v.status === "em_andamento" && (
                              <>
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  className="h-7 w-7 text-emerald-600 hover:bg-emerald-500/10 hover:text-emerald-600 dark:text-emerald-400"
                                  title="Concluir viagem"
                                  onClick={() => {
                                    setKmFinal(String(v.km_inicial));
                                    setDataFimClose(toInputDate(new Date()));
                                    setMotivoObs(v.descricao || "");
                                    setFinishTrip(v);
                                  }}
                                >
                                  <CheckCircle2 className="h-3.5 w-3.5" />
                                </Button>
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  className="h-7 w-7 text-amber-600 hover:bg-amber-500/10 hover:text-amber-600 dark:text-amber-400"
                                  title="Cancelar viagem"
                                  onClick={() => {
                                    setMotivoObs("");
                                    setCancelTrip(v);
                                  }}
                                >
                                  <XCircle className="h-3.5 w-3.5" />
                                </Button>
                              </>
                            )}
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-7 w-7 text-rose-500 hover:bg-rose-500/10 hover:text-rose-600"
                              title="Excluir viagem"
                              onClick={async () => {
                                if (
                                  await confirm({
                                    title: "Excluir viagem permanentemente",
                                    description: `Excluir a viagem ${formatLocation(v.origem)} → ${formatLocation(v.destino)} (${v.veiculo_snapshot.placa})? TODAS as despesas vinculadas serão removidas em cascata.`,
                                    variant: "destructive",
                                    confirmLabel: "Excluir Viagem",
                                  })
                                ) {
                                  deleteMutation.mutate(v._id);
                                }
                              }}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <DataTablePagination
                page={page}
                pageSize={limite}
                total={totalDocs}
                onPageChange={setPage}
                onPageSizeChange={setLimite}
              />
            </>
          )}
        </CardContent>
      </Card>

      {/* Modal Abrir Nova Viagem */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Abrir Nova Viagem</DialogTitle>
            <DialogDescription>
              Crie uma viagem diretamente pelo painel. O motorista já a verá sincronizada no aplicativo mobile.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              createMutation.mutate();
            }}
            className="space-y-3 text-xs"
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <label className="font-medium text-muted-foreground">Motorista *</label>
                <SelectField
                  required
                  value={newUsuarioId}
                  onChange={(e) => {
                    const uid = e.target.value;
                    setNewUsuarioId(uid);
                    const mot = (motoristasQuery.data?.docs ?? []).find((m) => m._id === uid);
                    const vObj = mot?.veiculo_id && typeof mot.veiculo_id === "object" ? mot.veiculo_id : null;
                    if (vObj?._id) {
                      setNewVeiculoId(vObj._id);
                      if (vObj.km_atual != null) setNewKmInicial(String(vObj.km_atual));
                    }
                  }}
                >
                  <option value="">Selecione o motorista</option>
                  {(motoristasQuery.data?.docs ?? []).map((m) => (
                    <option key={m._id} value={m._id}>
                      {m.nome}
                    </option>
                  ))}
                </SelectField>
              </div>

              <div className="space-y-1">
                <label className="font-medium text-muted-foreground">Veículo *</label>
                <SelectField
                  required
                  value={newVeiculoId}
                  onChange={(e) => {
                    const vid = e.target.value;
                    setNewVeiculoId(vid);
                    const v = (veiculosQuery.data?.docs ?? []).find((item) => item._id === vid);
                    if (v?.km_atual != null) setNewKmInicial(String(v.km_atual));
                  }}
                >
                  <option value="">Selecione o caminhão</option>
                  {(veiculosQuery.data?.docs ?? []).map((v) => (
                    <option key={v._id} value={v._id}>
                      {v.placa} — {v.modelo}
                    </option>
                  ))}
                </SelectField>
              </div>

              <div className="space-y-1">
                <label className="font-medium text-muted-foreground">Cidade Origem *</label>
                <Input required value={newOrigCidade} onChange={(e) => setNewOrigCidade(e.target.value)} placeholder="Vilhena" />
              </div>
              <div className="space-y-1">
                <label className="font-medium text-muted-foreground">UF Origem *</label>
                <Input
                  required
                  maxLength={2}
                  value={newOrigUf}
                  onChange={(e) => setNewOrigUf(e.target.value.toUpperCase())}
                  placeholder="RO"
                  className="font-mono uppercase"
                />
              </div>

              <div className="space-y-1">
                <label className="font-medium text-muted-foreground">Cidade Destino *</label>
                <Input required value={newDestCidade} onChange={(e) => setNewDestCidade(e.target.value)} placeholder="Cuiabá" />
              </div>
              <div className="space-y-1">
                <label className="font-medium text-muted-foreground">UF Destino *</label>
                <Input
                  required
                  maxLength={2}
                  value={newDestUf}
                  onChange={(e) => setNewDestUf(e.target.value.toUpperCase())}
                  placeholder="MT"
                  className="font-mono uppercase"
                />
              </div>

              <div className="space-y-1">
                <label className="font-medium text-muted-foreground">Odômetro Inicial (KM) *</label>
                <Input
                  type="number"
                  min={0}
                  required
                  value={newKmInicial}
                  onChange={(e) => setNewKmInicial(e.target.value)}
                  className="font-mono"
                />
              </div>
              <div className="space-y-1">
                <label className="font-medium text-muted-foreground">Data de Início *</label>
                <Input
                  type="date"
                  required
                  value={newDataInicio}
                  onChange={(e) => setNewDataInicio(e.target.value)}
                  className="font-mono"
                />
              </div>

              <div className="space-y-1 sm:col-span-2">
                <label className="font-medium text-muted-foreground">Observações / Carga (opcional)</label>
                <Input
                  value={newDescricao}
                  onChange={(e) => setNewDescricao(e.target.value)}
                  placeholder="Ex: Frete grãos — NF 10492"
                />
              </div>
            </div>

            <DialogFooter>
              <Button type="button" size="sm" variant="outline" onClick={() => setCreateOpen(false)}>
                Cancelar
              </Button>
              <Button type="submit" size="sm" disabled={createMutation.isPending}>
                {createMutation.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Abrir Viagem
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal Detalhes + Emitir RDV */}
      <Dialog open={Boolean(detailTrip)} onOpenChange={(open) => !open && setDetailTrip(null)}>
        <DialogContent className="max-w-2xl">
          {detailTrip && (
            <>
              <DialogHeader>
                <div className="flex flex-wrap items-center gap-2.5 pr-6">
                  <DialogTitle asChild>
                    <div>
                      <RouteTrail
                        origin={formatLocation(detailTrip.origem)}
                        destination={formatLocation(detailTrip.destino)}
                        className="font-display text-base font-bold"
                      />
                    </div>
                  </DialogTitle>
                  <TripStatusPill status={detailTrip.status} />
                </div>
                <DialogDescription className="flex flex-wrap items-center gap-2 pt-1">
                  <MercosulPlate plate={detailTrip.veiculo_snapshot.placa} size="sm" />
                  <span>
                    {detailTrip.usuario_snapshot.nome} • {detailTrip.veiculo_snapshot.modelo} • Início{" "}
                    {formatDate(detailTrip.data_inicio)}
                  </span>
                </DialogDescription>
              </DialogHeader>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 text-xs">
                <div className="rounded-lg border bg-muted/30 p-3">
                  <p className="text-[11px] text-muted-foreground">Total Despesas</p>
                  <p className="mt-0.5 font-mono text-base font-bold tabular-nums">
                    {formatCurrency(detailTrip.resumo_financeiro?.total_geral ?? 0)}
                  </p>
                </div>
                <div className="rounded-lg border bg-muted/30 p-3">
                  <p className="text-[11px] text-muted-foreground">Distância Percorrida</p>
                  <p className="mt-0.5 font-mono text-base font-bold tabular-nums">
                    {formatKm(detailTrip.resumo_financeiro?.metricas.km_percorrido ?? 0)}
                  </p>
                </div>
                <div className="rounded-lg border bg-muted/30 p-3">
                  <p className="text-[11px] text-muted-foreground">Consumo / Combustível</p>
                  <p className="mt-0.5 font-mono text-base font-bold tabular-nums">
                    {formatConsumption(detailTrip.resumo_financeiro?.metricas.media_consumo)}
                  </p>
                  <p className="font-mono text-[10px] text-muted-foreground">
                    {formatLiters(detailTrip.resumo_financeiro?.metricas.total_litros)} • Arla{" "}
                    {formatLiters(detailTrip.resumo_financeiro?.metricas.total_litros_arla)}
                  </p>
                </div>
              </div>

              {detailTrip.descricao && (
                <div className="rounded-lg border bg-muted/20 px-3 py-2 text-xs text-muted-foreground">
                  <strong className="text-foreground">Observação:</strong> {detailTrip.descricao}
                </div>
              )}

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Despesas desta Viagem ({detailExpensesQuery.data?.docs.length ?? 0})
                  </h4>
                  <Button asChild size="sm" variant="link" className="h-auto p-0 text-xs">
                    <Link href={`/despesas?viagem_id=${detailTrip._id}`}>Abrir tela de despesas →</Link>
                  </Button>
                </div>

                {detailExpensesQuery.isLoading ? (
                  <Skeleton className="h-24 w-full" />
                ) : (detailExpensesQuery.data?.docs.length ?? 0) === 0 ? (
                  <p className="rounded-lg border border-dashed py-5 text-center text-xs text-muted-foreground">
                    Nenhuma despesa registrada nesta viagem até o momento.
                  </p>
                ) : (
                  <div className="max-h-56 divide-y overflow-y-auto rounded-lg border text-xs">
                    {detailExpensesQuery.data!.docs.map((d) => (
                      <div key={d._id} className="flex items-center justify-between gap-2 px-3 py-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <CategoryPill category={d.tipo} />
                            <span className="text-[11px] text-muted-foreground">{formatDate(d.data)}</span>
                            {!d.foto_anexo && (
                              <Badge variant="warning" className="text-[10px]">
                                Sem nota
                              </Badge>
                            )}
                          </div>
                          <p className="mt-0.5 truncate text-muted-foreground">
                            {d.local || d.descricao || "—"}
                          </p>
                        </div>
                        <span className="shrink-0 font-mono font-semibold tabular-nums">
                          {formatCurrency(d.valor_total)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <DialogFooter>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    exportTripRdvPdf(detailTrip, detailExpensesQuery.data?.docs ?? [], activeEmpresa)
                  }
                >
                  <FileDown className="h-3.5 w-3.5" /> Emitir RDV (PDF)
                </Button>
                <Button type="button" size="sm" onClick={() => setDetailTrip(null)}>
                  Fechar
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Modal Concluir Viagem */}
      <Dialog open={Boolean(finishTrip)} onOpenChange={(open) => !open && setFinishTrip(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Concluir Viagem</DialogTitle>
            <DialogDescription>
              Informe o odômetro final (KM inicial: {formatKm(finishTrip?.km_inicial)}). O KM atual do veículo será atualizado automaticamente.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              finishMutation.mutate();
            }}
            className="space-y-3 text-xs"
          >
            <div className="space-y-1">
              <label className="font-medium text-muted-foreground">KM Final *</label>
              <Input
                type="number"
                required
                min={finishTrip?.km_inicial ?? 0}
                value={kmFinal}
                onChange={(e) => setKmFinal(e.target.value)}
                className="font-mono"
              />
            </div>
            <div className="space-y-1">
              <label className="font-medium text-muted-foreground">Data de Conclusão *</label>
              <Input
                type="date"
                required
                value={dataFimClose}
                onChange={(e) => setDataFimClose(e.target.value)}
                className="font-mono"
              />
            </div>
            <div className="space-y-1">
              <label className="font-medium text-muted-foreground">Observação de Encerramento</label>
              <Input value={motivoObs} onChange={(e) => setMotivoObs(e.target.value)} />
            </div>
            <DialogFooter>
              <Button type="button" size="sm" variant="outline" onClick={() => setFinishTrip(null)}>
                Cancelar
              </Button>
              <Button type="submit" size="sm" disabled={finishMutation.isPending}>
                {finishMutation.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Confirmar Conclusão
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal Cancelar Viagem */}
      <Dialog open={Boolean(cancelTrip)} onOpenChange={(open) => !open && setCancelTrip(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Cancelar Viagem</DialogTitle>
            <DialogDescription>
              Viagens canceladas são desconsideradas das métricas financeiras e bloqueiam novos lançamentos.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              cancelMutation.mutate();
            }}
            className="space-y-3 text-xs"
          >
            <div className="space-y-1">
              <label className="font-medium text-muted-foreground">Motivo do Cancelamento (opcional)</label>
              <Input
                value={motivoObs}
                onChange={(e) => setMotivoObs(e.target.value)}
                placeholder="Ex: Abertura duplicada ou alteração de frete"
              />
            </div>
            <DialogFooter>
              <Button type="button" size="sm" variant="outline" onClick={() => setCancelTrip(null)}>
                Voltar
              </Button>
              <Button type="submit" size="sm" variant="destructive" disabled={cancelMutation.isPending}>
                {cancelMutation.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Confirmar Cancelamento
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function ViagensPage() {
  return (
    <React.Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <ViagensContent />
    </React.Suspense>
  );
}
