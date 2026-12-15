"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Edit3,
  Eraser,
  FileDown,
  Lock,
  PenTool,
  Plus,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { apiClient, getApiErrorMessage } from "@/core/api/api-client";
import { useTenant } from "@/core/providers/TenantProvider";
import { queryKeys } from "@/core/query/query-client";
import { cn } from "@/core/utils/cn";
import { exportRdvLegalDoc62Pdf } from "@/core/utils/export-pdf";
import { formatDate, formatDurationMinutes, formatKm, formatLiters } from "@/core/utils/format";
import type {
  JornadaDiaria,
  PaginatedResponse,
  RdvCicloResponse,
  RdvIntegridadeResponse,
  TipoDiaJornada,
  Usuario,
} from "@/types/domain";

const STATUS_BADGE: Record<string, { label: string; cls: string }> = {
  aberto: { label: "Aberto", cls: "bg-slate-500/15 text-slate-700 dark:text-slate-300" },
  aguardando_assinatura_motorista: { label: "Aguardando Motorista", cls: "bg-amber-500/15 text-amber-700" },
  assinado_motorista: { label: "Assinado Motorista", cls: "bg-sky-500/15 text-sky-700" },
  fechado: { label: "Fechado & Selado", cls: "bg-emerald-500/15 text-emerald-700" },
  retificado: { label: "Em Retificação", cls: "bg-orange-500/15 text-orange-700" },
};

export default function RdvJornadaPage() {
  const { activeEmpresaId, incluirFiliais, isReady, canSwitchTenant } = useTenant();
  const queryClient = useQueryClient();

  const [ciclo, setCiclo] = React.useState(() => new Date().toISOString().slice(0, 7));
  const [motoristaId, setMotoristaId] = React.useState("");

  // Modais
  const [signOpen, setSignOpen] = React.useState(false);
  const [retificarOpen, setRetificarOpen] = React.useState(false);
  const [motivoRetificacao, setMotivoRetificacao] = React.useState("");
  const [integridadeData, setIntegridadeData] = React.useState<RdvIntegridadeResponse | null>(null);
  const [diaModalOpen, setDiaModalOpen] = React.useState(false);

  const [diaForm, setDiaForm] = React.useState({
    data_referencia: new Date().toISOString().slice(0, 10),
    tipo_dia: "TRABALHO" as TipoDiaJornada,
    cidade_folga: "",
    inicio_local: "",
    inicio_hora: "06:00",
    inicio_km: "",
    refeicao_inicio: "12:00",
    refeicao_termino: "13:00",
    pernoite_local: "",
    pernoite_hora: "18:00",
    pernoite_km: "",
    observacoes: "",
  });

  // Canvas assinatura empresa
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);
  const drawingRef = React.useRef(false);
  const [hasStroke, setHasStroke] = React.useState(false);

  const motoristasQuery = useQuery({
    queryKey: queryKeys.motoristas.list({ todos: true, empresa_id: activeEmpresaId, incluir_filiais: incluirFiliais }),
    queryFn: () =>
      apiClient.get<PaginatedResponse<Usuario>>("usuarios", {
        todos: true,
        role: "motorista",
        empresa_id: activeEmpresaId || undefined,
        incluir_filiais: incluirFiliais ? "true" : undefined,
      }),
    enabled: isReady,
    staleTime: 60_000,
  });

  React.useEffect(() => {
    const lista = motoristasQuery.data?.docs ?? [];
    if (lista.length === 0) {
      if (motoristaId) setMotoristaId("");
      return;
    }
    const stillValid = lista.some((m) => m._id === motoristaId);
    if (!motoristaId || !stillValid) {
      setMotoristaId(lista[0]._id);
    }
  }, [motoristasQuery.data, motoristaId]);

  const openEditDia = (d: JornadaDiaria) => {
    setDiaForm({
      data_referencia: d.data_referencia,
      tipo_dia: d.tipo_dia,
      cidade_folga: d.cidade_folga || "",
      inicio_local: d.inicio_jornada?.local || "",
      inicio_hora: d.inicio_jornada?.hora || "",
      inicio_km: d.inicio_jornada?.km != null ? String(d.inicio_jornada.km) : "",
      refeicao_inicio: d.refeicao?.hora_inicio || "",
      refeicao_termino: d.refeicao?.hora_termino || "",
      pernoite_local: d.pernoite?.local || "",
      pernoite_hora: d.pernoite?.hora_inicio || "",
      pernoite_km: d.pernoite?.km != null ? String(d.pernoite.km) : "",
      observacoes: d.observacoes || "",
    });
    setDiaModalOpen(true);
  };

  const cicloQuery = useQuery({
    queryKey: queryKeys.jornadas.fechamentos({ usuario_id: motoristaId, ciclo }),
    queryFn: () =>
      apiClient.get<RdvCicloResponse>("rdv-fechamentos/ciclo", {
        usuario_id: motoristaId,
        ciclo,
      }),
    enabled: isReady && Boolean(motoristaId),
  });

  const salvarDiaMutation = useMutation({
    mutationFn: () =>
      apiClient.post("jornadas", {
        usuario_id: motoristaId,
        data_referencia: diaForm.data_referencia,
        tipo_dia: diaForm.tipo_dia,
        cidade_folga: diaForm.cidade_folga,
        inicio_jornada: {
          local: diaForm.inicio_local,
          hora: diaForm.inicio_hora,
          km: diaForm.inicio_km ? Number(diaForm.inicio_km) : null,
        },
        refeicao: {
          hora_inicio: diaForm.refeicao_inicio,
          hora_termino: diaForm.refeicao_termino,
        },
        pernoite: {
          local: diaForm.pernoite_local,
          hora_inicio: diaForm.pernoite_hora,
          km: diaForm.pernoite_km ? Number(diaForm.pernoite_km) : null,
        },
        observacoes: diaForm.observacoes,
      }),
    onSuccess: () => {
      toast.success("Apontamento diário salvo!");
      setDiaModalOpen(false);
      void queryClient.invalidateQueries({ queryKey: queryKeys.jornadas.all });
      void cicloQuery.refetch();
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const assinarEmpresaMutation = useMutation({
    mutationFn: (payload: { fechamentoId: string; assinatura_base64: string }) =>
      apiClient.post(`rdv-fechamentos/${payload.fechamentoId}/assinar-empresa`, {
        assinatura_base64: payload.assinatura_base64,
      }),
    onSuccess: () => {
      toast.success("RDV assinado pela empresa e fechado oficialmente!");
      setSignOpen(false);
      void cicloQuery.refetch();
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const retificarMutation = useMutation({
    mutationFn: (payload: { fechamentoId: string; motivo: string }) =>
      apiClient.post(`rdv-fechamentos/${payload.fechamentoId}/retificar`, {
        motivo_retificacao: payload.motivo,
      }),
    onSuccess: () => {
      toast.success("Retificação formal aberta com histórico preservado.");
      setRetificarOpen(false);
      setMotivoRetificacao("");
      void cicloQuery.refetch();
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const verificarMutation = useMutation({
    mutationFn: (fechamentoId: string) =>
      apiClient.get<RdvIntegridadeResponse>(`rdv-fechamentos/${fechamentoId}/verificar-integridade`),
    onSuccess: (res) => setIntegridadeData(res),
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const initCanvasWhite = React.useCallback(() => {
    const c = canvasRef.current;
    if (!c) return;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, c.width, c.height);
    setHasStroke(false);
  }, []);

  React.useEffect(() => {
    if (signOpen) {
      const t = setTimeout(initCanvasWhite, 60);
      return () => clearTimeout(t);
    }
  }, [signOpen, initCanvasWhite]);

  const getCanvasPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const c = canvasRef.current!;
    const rect = c.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) * c.width) / rect.width,
      y: ((e.clientY - rect.top) * c.height) / rect.height,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const c = canvasRef.current;
    if (!c) return;
    c.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    const { x, y } = getCanvasPos(e);
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 2.6;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(x, y);
    setHasStroke(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current || !canvasRef.current) return;
    const ctx = canvasRef.current.getContext("2d");
    if (!ctx) return;
    const { x, y } = getCanvasPos(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const handlePointerUp = () => {
    drawingRef.current = false;
  };

  const handleConfirmAssinaturaEmpresa = () => {
    const fech = cicloQuery.data?.fechamento;
    if (!fech || !canvasRef.current || !hasStroke) {
      toast.error("Desenhe a assinatura da empresa antes de confirmar.");
      return;
    }
    const base64 = canvasRef.current.toDataURL("image/png");
    assinarEmpresaMutation.mutate({ fechamentoId: fech._id, assinatura_base64: base64 });
  };

  const data = cicloQuery.data;
  const fech = data?.fechamento;
  const isLocked = fech?.status === "assinado_motorista" || fech?.status === "fechado";
  const statusInfo = STATUS_BADGE[fech?.status || "aberto"] ?? STATUS_BADGE.aberto;

  return (
    <div className="space-y-6">
      <PageHeader
        title="RDV Legal — Controle de Jornada & Eventos (CLT)"
        description="Conferência do ciclo operacional (Leis 12.619/2012 e 13.103/2015), alertas CLT parametrizados, assinatura digital SHA-256 e PDF oficial frente/verso."
        actions={
          <>
            <Button
              size="sm"
              variant="outline"
              onClick={() => void cicloQuery.refetch()}
              disabled={cicloQuery.isFetching}
            >
              <RefreshCw className={cn("h-3.5 w-3.5", cicloQuery.isFetching && "animate-spin")} />
              Atualizar
            </Button>
            {data && !isLocked && (
              <Button size="sm" variant="outline" onClick={() => setDiaModalOpen(true)}>
                <Plus className="h-3.5 w-3.5" />
                Lançar Dia
              </Button>
            )}
            {data && (
              <Button size="sm" onClick={() => void exportRdvLegalDoc62Pdf(data)}>
                <FileDown className="h-3.5 w-3.5" />
                PDF Oficial (Doc 62)
              </Button>
            )}
          </>
        }
      />

      {/* Filtros: Motorista + Ciclo */}
      <Card>
        <CardContent className="grid gap-3 pt-5 sm:grid-cols-3">
          <div className="space-y-1 sm:col-span-2">
            <label className="text-xs font-semibold text-foreground/80">Motorista</label>
            <SelectField
              value={motoristaId}
              onChange={(e) => setMotoristaId(e.target.value)}
              className="h-9 text-xs"
            >
              <option value="">Selecione um motorista...</option>
              {(motoristasQuery.data?.docs ?? []).map((m) => (
                <option key={m._id} value={m._id}>
                  {m.nome} {m.matricula ? `(Mat. ${m.matricula})` : ""} {m.rg ? `• RG ${m.rg}` : ""}
                </option>
              ))}
            </SelectField>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-foreground/80">Ciclo de Referência (Mês)</label>
            <Input
              type="month"
              value={ciclo}
              onChange={(e) => setCiclo(e.target.value)}
              className="h-9 text-xs"
            />
          </div>
        </CardContent>
      </Card>

      {cicloQuery.isError && (
        <QueryErrorCard
          error={cicloQuery.error}
          title="Erro ao carregar ciclo RDV"
          onRetry={() => void cicloQuery.refetch()}
        />
      )}

      {!motoristaId ? (
        <EmptyState
          icon={ClipboardCheck}
          title="Selecione um motorista"
          description="Escolha o motorista e o ciclo mensal acima para visualizar o RDV frente/verso e validar assinaturas."
        />
      ) : cicloQuery.isLoading || !data ? (
        <Skeleton className="h-72 w-full rounded-2xl" />
      ) : (
        <>
          {/* Barra de Status, Assinaturas e Selo SHA-256 */}
          <Card>
            <CardContent className="flex flex-wrap items-center justify-between gap-4 pt-5">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-base font-bold text-foreground">{data.motorista.nome}</h3>
                  <Badge className={statusInfo.cls}>{statusInfo.label}</Badge>
                  {isLocked && (
                    <Badge variant="outline" className="gap-1">
                      <Lock className="h-3 w-3" /> Anti-rasura ativo
                    </Badge>
                  )}
                </div>
                <p className="text-xs text-muted-foreground">
                  Ciclo {data.periodo.ciclo_referencia}: {formatDate(data.periodo.data_inicio_ciclo)} a{" "}
                  {formatDate(data.periodo.data_fim_ciclo)} (início dia {data.periodo.dia_inicio_ciclo}) •{" "}
                  {data.veiculo
                    ? `Veículo ${data.veiculo.numero_frota ? `[${data.veiculo.numero_frota}] ` : ""}${data.veiculo.placa}`
                    : "Sem veículo padrão"}
                </p>
                {fech?.hash_sha256 && (
                  <p className="font-mono text-[11px] text-muted-foreground">
                    SHA-256: {fech.hash_sha256.slice(0, 24)}...{fech.hash_sha256.slice(-12)}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {fech && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => verificarMutation.mutate(fech._id)}
                    disabled={verificarMutation.isPending}
                  >
                    <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                    Verificar SHA-256
                  </Button>
                )}
                {fech?.status === "assinado_motorista" && (
                  <Button size="sm" onClick={() => setSignOpen(true)}>
                    <PenTool className="h-3.5 w-3.5" />
                    Assinar pela Empresa
                  </Button>
                )}
                {fech && isLocked && canSwitchTenant && (
                  <Button size="sm" variant="outline" onClick={() => setRetificarOpen(true)}>
                    <RotateCcw className="h-3.5 w-3.5" />
                    Retificar
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Resumo KPIs do Ciclo */}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <Card>
              <CardContent className="pt-4">
                <p className="text-[11px] text-muted-foreground">Dias Trabalhados / Folga</p>
                <p className="mt-1 font-mono text-lg font-bold">
                  {data.resumo_jornada.dias_trabalhados}d / {data.resumo_jornada.dias_folga}f
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-4">
                <p className="text-[11px] text-muted-foreground">Jornada Líquida Total</p>
                <p className="mt-1 font-mono text-lg font-bold">
                  {formatDurationMinutes(data.resumo_jornada.total_minutos_jornada)}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-4">
                <p className="text-[11px] text-muted-foreground">Tempo de Espera</p>
                <p className="mt-1 font-mono text-lg font-bold">
                  {formatDurationMinutes(data.resumo_jornada.total_minutos_espera)}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-4">
                <p className="text-[11px] text-muted-foreground">KM / Combustível Ciclo</p>
                <p className="mt-1 font-mono text-base font-bold">
                  {formatKm(data.resumo_jornada.km_rodado_total)} • {formatLiters(data.resumo_combustivel.total_litros)}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-4">
                <p className="text-[11px] text-muted-foreground">Alertas CLT</p>
                <p
                  className={cn(
                    "mt-1 font-mono text-lg font-bold",
                    data.resumo_jornada.total_alertas_clt > 0 ? "text-amber-600" : "text-emerald-600",
                  )}
                >
                  {data.resumo_jornada.total_alertas_clt}
                </p>
              </CardContent>
            </Card>
          </div>

          <Tabs defaultValue="frente">
            <TabsList>
              <TabsTrigger value="frente">
                <Clock className="h-3.5 w-3.5" /> Frente: Horários ({data.frente_dias.length})
              </TabsTrigger>
              <TabsTrigger value="verso">
                <ClipboardCheck className="h-3.5 w-3.5" /> Verso: Eventos ({data.verso_eventos.length})
              </TabsTrigger>
              <TabsTrigger value="alertas">
                <AlertTriangle className="h-3.5 w-3.5" /> Alertas CLT &amp; Ocorrências (
                {data.alertas_clt.length + data.ocorrencias.length})
              </TabsTrigger>
            </TabsList>

            <TabsContent value="frente">
              <Card>
                <CardHeader>
                  <CardTitle>Horários de Trabalho e Descanso (Frente Doc 62)</CardTitle>
                  <CardDescription>
                    Parâmetros ativos da empresa: Refeição mín. {data.parametros_rdv.refeicao_minima_minutos} min •
                    Interjornada {formatDurationMinutes(data.parametros_rdv.interjornada_minima_minutos)} • Máx.{" "}
                    {data.parametros_rdv.max_dias_sem_folga} dias sem folga.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {data.frente_dias.length === 0 ? (
                    <EmptyState
                      icon={Clock}
                      title="Nenhum apontamento neste ciclo"
                      description="Os lançamentos feitos pelo motorista no Diário de Bordo do app aparecem automaticamente aqui."
                    />
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b bg-muted/40 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                            <th className="p-2.5">Data</th>
                            <th className="p-2.5">Tipo</th>
                            <th className="p-2.5">Saída (Local / Hora / KM)</th>
                            <th className="p-2.5">Refeição</th>
                            <th className="p-2.5">Pernoite (Local / Hora / KM)</th>
                            <th className="p-2.5 text-right">Jornada</th>
                            <th className="p-2.5 text-right">KM Dia</th>
                            <th className="p-2.5">Alertas</th>
                            {!isLocked && <th className="p-2.5 text-right">Ações</th>}
                          </tr>
                        </thead>
                        <tbody className="divide-y">
                          {data.frente_dias.map((d) => (
                            <tr key={d._id} className="hover:bg-muted/25">
                              <td className="p-2.5 font-mono font-semibold">
                                {d.data_referencia.split("-").reverse().join("/")}
                              </td>
                              <td className="p-2.5">
                                <Badge variant={d.tipo_dia === "FOLGA" ? "secondary" : "outline"}>
                                  {d.tipo_dia}
                                </Badge>
                                {d.cidade_folga && (
                                  <p className="mt-0.5 text-[10px] text-muted-foreground">{d.cidade_folga}</p>
                                )}
                              </td>
                              <td className="p-2.5">
                                <p className="font-medium">{d.inicio_jornada?.local || "—"}</p>
                                <p className="font-mono text-[11px] text-muted-foreground">
                                  {d.inicio_jornada?.hora || "--:--"} •{" "}
                                  {d.inicio_jornada?.km != null ? formatKm(d.inicio_jornada.km) : "—"}
                                </p>
                              </td>
                              <td className="p-2.5 font-mono">
                                {d.refeicao?.hora_inicio || d.refeicao?.hora_termino
                                  ? `${d.refeicao?.hora_inicio || "--"} - ${d.refeicao?.hora_termino || "--"}`
                                  : "—"}
                              </td>
                              <td className="p-2.5">
                                <p className="font-medium">{d.pernoite?.local || "—"}</p>
                                <p className="font-mono text-[11px] text-muted-foreground">
                                  {d.pernoite?.hora_inicio || "--:--"} •{" "}
                                  {d.pernoite?.km != null ? formatKm(d.pernoite.km) : "—"}
                                </p>
                              </td>
                              <td className="p-2.5 text-right font-mono font-semibold">
                                {d.metricas_dia ? formatDurationMinutes(d.metricas_dia.minutos_jornada_liquida) : "—"}
                              </td>
                              <td className="p-2.5 text-right font-mono">
                                {d.metricas_dia?.km_dia ? formatKm(d.metricas_dia.km_dia) : "—"}
                              </td>
                              <td className="p-2.5">
                                {(d.alertas?.length ?? 0) > 0 ? (
                                  <Badge className="bg-amber-500/15 text-amber-700">
                                    {d.alertas!.length} alerta(s)
                                  </Badge>
                                ) : (
                                  <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                                )}
                              </td>
                              {!isLocked && (
                                <td className="p-2.5 text-right">
                                  <Button
                                    size="icon"
                                    variant="ghost"
                                    className="h-7 w-7"
                                    title="Editar apontamento"
                                    onClick={() => openEditDia(d)}
                                  >
                                    <Edit3 className="h-3.5 w-3.5" />
                                  </Button>
                                </td>
                              )}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Ocorrências &amp; Fiscalização Registradas ({data.ocorrencias.length})</CardTitle>
                  <CardDescription>
                    Registros formais de ocorrências operacionais, autorizações excepcionais e abordagens em rodovia.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-2">
                  {data.ocorrencias.length === 0 ? (
                    <p className="text-xs text-muted-foreground">
                      Nenhuma ocorrência registrada neste ciclo.
                    </p>
                  ) : (
                    data.ocorrencias.map((oc, idx) => (
                      <div
                        key={oc._id || idx}
                        className="rounded-xl border bg-muted/20 p-3 text-xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-mono font-semibold">
                            {oc.data_referencia ? oc.data_referencia.split("-").reverse().join("/") : "—"}
                            {oc.local ? ` • ${oc.local}` : ""}
                          </span>
                          {oc.autorizado_por && (
                            <Badge variant="outline" className="text-[10px]">
                              Autorizado por: {oc.autorizado_por}
                            </Badge>
                          )}
                        </div>
                        <p className="mt-1 text-foreground">{oc.descricao}</p>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="verso">
              <Card>
                <CardHeader>
                  <CardTitle>Registro de Eventos Diários (Verso Doc 62)</CardTitle>
                  <CardDescription>
                    Carregamentos, descargas, intervalos de direção, abastecimentos, posto fiscal e interrupções.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {data.verso_eventos.length === 0 ? (
                    <EmptyState icon={ClipboardCheck} title="Nenhum evento diário registrado neste ciclo" />
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b bg-muted/40 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                            <th className="p-2.5">Data</th>
                            <th className="p-2.5">Categoria</th>
                            <th className="p-2.5">Horário</th>
                            <th className="p-2.5">Local</th>
                            <th className="p-2.5">Motivo / Observação</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y">
                          {data.verso_eventos.map((ev, i) => (
                            <tr key={ev._id || i}>
                              <td className="p-2.5 font-mono">
                                {ev.data_referencia ? ev.data_referencia.split("-").reverse().join("/") : "—"}
                              </td>
                              <td className="p-2.5">
                                <Badge variant="outline">{ev.categoria}</Badge>
                              </td>
                              <td className="p-2.5 font-mono">
                                {ev.hora_inicio} — {ev.hora_termino || "--:--"}
                              </td>
                              <td className="p-2.5">{ev.local || "—"}</td>
                              <td className="p-2.5 text-muted-foreground">{ev.motivo || "—"}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Ocorrências &amp; Fiscalização Registradas ({data.ocorrencias.length})</CardTitle>
                  <CardDescription>
                    Registros formais de ocorrências operacionais, autorizações excepcionais e abordagens em rodovia.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-2">
                  {data.ocorrencias.length === 0 ? (
                    <p className="text-xs text-muted-foreground">
                      Nenhuma ocorrência registrada neste ciclo.
                    </p>
                  ) : (
                    data.ocorrencias.map((oc, idx) => (
                      <div
                        key={oc._id || idx}
                        className="rounded-xl border bg-muted/20 p-3 text-xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-mono font-semibold">
                            {oc.data_referencia ? oc.data_referencia.split("-").reverse().join("/") : "—"}
                            {oc.local ? ` • ${oc.local}` : ""}
                          </span>
                          {oc.autorizado_por && (
                            <Badge variant="outline" className="text-[10px]">
                              Autorizado por: {oc.autorizado_por}
                            </Badge>
                          )}
                        </div>
                        <p className="mt-1 text-foreground">{oc.descricao}</p>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="alertas" className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle>Conformidade Lei do Motorista (Alertas CLT)</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  {data.alertas_clt.length === 0 ? (
                    <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/10 p-4 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                      Nenhuma inconformidade CLT detectada neste ciclo segundo os parâmetros configurados da transportadora.
                    </div>
                  ) : (
                    data.alertas_clt.map((al, idx) => (
                      <div
                        key={idx}
                        className="flex items-start gap-3 rounded-xl border p-3 text-xs"
                      >
                        <AlertTriangle
                          className={cn(
                            "mt-0.5 h-4 w-4 shrink-0",
                            al.severidade === "critical"
                              ? "text-rose-500"
                              : al.severidade === "warning"
                                ? "text-amber-500"
                                : "text-sky-500",
                          )}
                        />
                        <div>
                          <p className="font-semibold">
                            {al.data_referencia.split("-").reverse().join("/")} • {al.codigo}
                          </p>
                          <p className="text-muted-foreground">{al.mensagem}</p>
                        </div>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Ocorrências &amp; Fiscalização Registradas ({data.ocorrencias.length})</CardTitle>
                  <CardDescription>
                    Registros formais de ocorrências operacionais, autorizações excepcionais e abordagens em rodovia.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-2">
                  {data.ocorrencias.length === 0 ? (
                    <p className="text-xs text-muted-foreground">
                      Nenhuma ocorrência registrada neste ciclo.
                    </p>
                  ) : (
                    data.ocorrencias.map((oc, idx) => (
                      <div
                        key={oc._id || idx}
                        className="rounded-xl border bg-muted/20 p-3 text-xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-mono font-semibold">
                            {oc.data_referencia ? oc.data_referencia.split("-").reverse().join("/") : "—"}
                            {oc.local ? ` • ${oc.local}` : ""}
                          </span>
                          {oc.autorizado_por && (
                            <Badge variant="outline" className="text-[10px]">
                              Autorizado por: {oc.autorizado_por}
                            </Badge>
                          )}
                        </div>
                        <p className="mt-1 text-foreground">{oc.descricao}</p>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </>
      )}

      {/* Modal Assinatura Digital da Empresa / Digitador */}
      <Dialog open={signOpen} onOpenChange={setSignOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Assinar RDV pela Empresa / Digitador</DialogTitle>
            <DialogDescription>
              Ao assinar, o ciclo {ciclo} será fechado oficialmente mantendo o selo criptográfico SHA-256 imutável.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <div className="overflow-hidden rounded-xl border-2 border-dashed bg-white">
              <canvas
                ref={canvasRef}
                width={560}
                height={180}
                className="h-44 w-full touch-none cursor-crosshair"
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerLeave={handlePointerUp}
              />
            </div>
            <div className="flex justify-end">
              <Button type="button" size="sm" variant="ghost" onClick={initCanvasWhite}>
                <Eraser className="h-3.5 w-3.5" /> Limpar assinatura
              </Button>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSignOpen(false)}>
              Cancelar
            </Button>
            <Button
              onClick={handleConfirmAssinaturaEmpresa}
              disabled={!hasStroke || assinarEmpresaMutation.isPending}
            >
              {assinarEmpresaMutation.isPending ? "Fechando RDV..." : "Confirmar e Fechar RDV"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal Verificação de Integridade SHA-256 */}
      <Dialog open={Boolean(integridadeData)} onOpenChange={(o) => !o && setIntegridadeData(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {integridadeData?.integro ? (
                <ShieldCheck className="h-5 w-5 text-emerald-600" />
              ) : (
                <ShieldAlert className="h-5 w-5 text-rose-600" />
              )}
              Auditoria Criptográfica SHA-256
            </DialogTitle>
            <DialogDescription>
              Comparação do hash armazenado no fechamento contra o snapshot canônico e os registros vivos no banco.
            </DialogDescription>
          </DialogHeader>
          {integridadeData && (
            <div className="space-y-3 text-xs">
              <div
                className={cn(
                  "rounded-xl border p-3 font-semibold",
                  integridadeData.integro
                    ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700"
                    : "border-rose-500/30 bg-rose-500/10 text-rose-700",
                )}
              >
                {integridadeData.integro
                  ? "DOCUMENTO ÍNTEGRO — Nenhuma rasura ou alteração detectada desde a assinatura."
                  : "ALERTA DE DIVERGÊNCIA — O conteúdo atual diverge do selo original assinado!"}
              </div>
              <div className="space-y-1.5 rounded-xl border bg-muted/30 p-3 font-mono text-[11px] break-all">
                <p>
                  <span className="font-semibold">Hash Armazenado:</span> {integridadeData.hash_armazenado}
                </p>
                <p>
                  <span className="font-semibold">Hash Snapshot:</span> {integridadeData.hash_snapshot_calculado}
                </p>
                <p>
                  <span className="font-semibold">Hash Banco Atual:</span> {integridadeData.hash_banco_atual}
                </p>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button onClick={() => setIntegridadeData(null)}>Fechar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal Retificação Formal */}
      <Dialog open={retificarOpen} onOpenChange={setRetificarOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Abrir Retificação Formal do RDV</DialogTitle>
            <DialogDescription>
              O hash anterior será preservado no histórico de versões e registrado na trilha de auditoria.
            </DialogDescription>
          </DialogHeader>
          <Input
            placeholder="Motivo obrigatório da retificação (mín. 5 caracteres)..."
            value={motivoRetificacao}
            onChange={(e) => setMotivoRetificacao(e.target.value)}
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setRetificarOpen(false)}>
              Cancelar
            </Button>
            <Button
              disabled={motivoRetificacao.trim().length < 5 || retificarMutation.isPending}
              onClick={() =>
                fech && retificarMutation.mutate({ fechamentoId: fech._id, motivo: motivoRetificacao.trim() })
              }
            >
              Confirmar Retificação
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal Lançamento Manual de Dia (Admin/Gestor) */}
      <Dialog open={diaModalOpen} onOpenChange={setDiaModalOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Lançar / Atualizar Apontamento Diário</DialogTitle>
            <DialogDescription>
              Registra um dia de jornada diretamente no RDV do motorista selecionado.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <label className="text-xs font-semibold">Data</label>
              <Input
                type="date"
                value={diaForm.data_referencia}
                onChange={(e) => setDiaForm({ ...diaForm, data_referencia: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold">Tipo do Dia</label>
              <SelectField
                value={diaForm.tipo_dia}
                onChange={(e) => setDiaForm({ ...diaForm, tipo_dia: e.target.value as TipoDiaJornada })}
              >
                <option value="TRABALHO">Trabalho</option>
                <option value="FOLGA">Folga</option>
                <option value="ATESTADO">Atestado</option>
                <option value="FERIAS">Férias</option>
                <option value="MANUTENCAO_BASE">Manutenção</option>
              </SelectField>
            </div>
            {diaForm.tipo_dia === "FOLGA" ? (
              <div className="space-y-1 sm:col-span-2">
                <label className="text-xs font-semibold">Cidade da Folga</label>
                <Input
                  value={diaForm.cidade_folga}
                  onChange={(e) => setDiaForm({ ...diaForm, cidade_folga: e.target.value })}
                  placeholder="Ex: Porto Velho/RO"
                />
              </div>
            ) : (
              <>
                <Input
                  placeholder="Local Saída"
                  value={diaForm.inicio_local}
                  onChange={(e) => setDiaForm({ ...diaForm, inicio_local: e.target.value })}
                />
                <div className="grid grid-cols-2 gap-2">
                  <Input
                    placeholder="Início HH:mm"
                    value={diaForm.inicio_hora}
                    onChange={(e) => setDiaForm({ ...diaForm, inicio_hora: e.target.value })}
                  />
                  <Input
                    type="number"
                    placeholder="KM Saída"
                    value={diaForm.inicio_km}
                    onChange={(e) => setDiaForm({ ...diaForm, inicio_km: e.target.value })}
                  />
                </div>
                <Input
                  placeholder="Refeição Início (HH:mm)"
                  value={diaForm.refeicao_inicio}
                  onChange={(e) => setDiaForm({ ...diaForm, refeicao_inicio: e.target.value })}
                />
                <Input
                  placeholder="Refeição Término (HH:mm)"
                  value={diaForm.refeicao_termino}
                  onChange={(e) => setDiaForm({ ...diaForm, refeicao_termino: e.target.value })}
                />
                <Input
                  placeholder="Local Pernoite"
                  value={diaForm.pernoite_local}
                  onChange={(e) => setDiaForm({ ...diaForm, pernoite_local: e.target.value })}
                />
                <div className="grid grid-cols-2 gap-2">
                  <Input
                    placeholder="Pernoite HH:mm"
                    value={diaForm.pernoite_hora}
                    onChange={(e) => setDiaForm({ ...diaForm, pernoite_hora: e.target.value })}
                  />
                  <Input
                    type="number"
                    placeholder="KM Fim"
                    value={diaForm.pernoite_km}
                    onChange={(e) => setDiaForm({ ...diaForm, pernoite_km: e.target.value })}
                  />
                </div>
              </>
            )}
            <div className="sm:col-span-2">
              <Input
                placeholder="Observações (opcional)"
                value={diaForm.observacoes}
                onChange={(e) => setDiaForm({ ...diaForm, observacoes: e.target.value })}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDiaModalOpen(false)}>
              Cancelar
            </Button>
            <Button onClick={() => salvarDiaMutation.mutate()} disabled={salvarDiaMutation.isPending}>
              {salvarDiaMutation.isPending ? "Salvando..." : "Salvar Dia"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
