"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Edit3,
  ExternalLink,
  FileCheck2,
  FileDown,
  Image as ImageIcon,
  Loader2,
  Plus,
  Receipt,
  RotateCw,
  Search,
  Trash2,
  Upload,
  Wallet,
  XCircle,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { toast } from "sonner";
import { CategoryPill, MercosulPlate, StatStrip } from "@/components/domain/LogisticsUi";
import { PageHeader } from "@/components/layout/PageHeader";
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
import { exportExpensesConsolidatedPdf } from "@/core/utils/export-pdf";
import {
  EXPENSE_CATEGORY_META,
  formatCurrency,
  formatDate,
  formatLiters,
  formatLocation,
  FUEL_LABELS,
  toInputDate,
} from "@/core/utils/format";
import type {
  Despesa,
  ExpenseAuditStatus,
  ExpenseCategory,
  FuelType,
  PaginatedResponse,
  Viagem,
} from "@/types/domain";

const AUDIT_STATUS_META: Record<ExpenseAuditStatus, { label: string; variant: "warning" | "success" | "destructive" }> = {
  pendente: { label: "Pendente", variant: "warning" },
  aprovada: { label: "Aprovada", variant: "success" },
  reprovada: { label: "Reprovada", variant: "destructive" },
};

function DespesasContent() {
  const searchParams = useSearchParams();
  const qc = useQueryClient();
  const confirm = useConfirm();
  const { activeEmpresaId, activeEmpresa, incluirFiliais, isReady } = useTenant();

  const [busca, setBusca] = React.useState("");
  const debouncedBusca = useDebounce(busca, 300);
  const [tipo, setTipo] = React.useState<string>("");
  const [statusAuditoria, setStatusAuditoria] = React.useState<string>("");
  const [viagemIdFilter, setViagemIdFilter] = React.useState<string>(searchParams.get("viagem_id") ?? "");
  const [semComprovante, setSemComprovante] = React.useState<string>(searchParams.get("sem_comprovante") ?? "");
  const [dataInicio, setDataInicio] = React.useState("");
  const [dataFim, setDataFim] = React.useState("");
  const [page, setPage] = React.useState(1);
  const [limite, setLimite] = React.useState(10);

  // Seleção em lote e modais
  const [selectedIds, setSelectedIds] = React.useState<string[]>([]);
  const [createOpen, setCreateOpen] = React.useState(false);
  const [editingExpense, setEditingExpense] = React.useState<Despesa | null>(null);
  const [rejectTarget, setRejectTarget] = React.useState<{ ids: string[]; label: string } | null>(null);
  const [rejectReason, setRejectReason] = React.useState("");
  const [receiptTarget, setReceiptTarget] = React.useState<Despesa | null>(null);
  const [zoom, setZoom] = React.useState(1);
  const [rotation, setRotation] = React.useState(0);
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);
  const [uploadingForId, setUploadingForId] = React.useState<string | null>(null);

  // Form Nova / Editar Despesa
  const [formViagemId, setFormViagemId] = React.useState(viagemIdFilter);
  const [formTipo, setFormTipo] = React.useState<ExpenseCategory>("ABASTECIMENTO");
  const [formData, setFormData] = React.useState(() => toInputDate(new Date()));
  const [formValor, setFormValor] = React.useState("");
  const [formLocal, setFormLocal] = React.useState("");
  const [formNumeroNota, setFormNumeroNota] = React.useState("");
  const [formDescricao, setFormDescricao] = React.useState("");
  const [formMotivoEdicao, setFormMotivoEdicao] = React.useState("");
  // Campos específicos
  const [formLitros, setFormLitros] = React.useState("");
  const [formValorLitro, setFormValorLitro] = React.useState("");
  const [formCombustivel, setFormCombustivel] = React.useState<FuelType>("DIESEL_S10");
  const [formKmAtual, setFormKmAtual] = React.useState("");
  const [formTanqueCheio, setFormTanqueCheio] = React.useState(true);
  const [formPagoMotorista, setFormPagoMotorista] = React.useState(false);
  const [formRefeicao, setFormRefeicao] = React.useState("");
  const [formOficina, setFormOficina] = React.useState("");
  const [formPraca, setFormPraca] = React.useState("");

  React.useEffect(() => {
    setPage(1);
    setSelectedIds([]);
  }, [debouncedBusca, tipo, statusAuditoria, viagemIdFilter, semComprovante, dataInicio, dataFim, activeEmpresaId, incluirFiliais]);

  // Auto-calcula valor total em abastecimentos para bater exatamente com a regra da API
  React.useEffect(() => {
    if (formTipo !== "ABASTECIMENTO") return;
    const l = Number(formLitros);
    const vl = Number(formValorLitro);
    if (l > 0 && vl > 0) {
      setFormValor((l * vl).toFixed(2));
    }
  }, [formTipo, formLitros, formValorLitro]);

  const listParams = React.useMemo(
    () => ({
      empresa_id: activeEmpresaId || undefined,
      incluir_filiais: incluirFiliais ? "true" : undefined,
      viagem_id: viagemIdFilter || undefined,
      tipo: tipo || undefined,
      status_auditoria: statusAuditoria || undefined,
      sem_comprovante: semComprovante || undefined,
      busca: debouncedBusca || undefined,
      data_inicio: dataInicio || undefined,
      data_fim: dataFim || undefined,
      incluir_viagem: "true",
      page,
      limite,
    }),
    [
      activeEmpresaId,
      incluirFiliais,
      viagemIdFilter,
      tipo,
      statusAuditoria,
      semComprovante,
      debouncedBusca,
      dataInicio,
      dataFim,
      page,
      limite,
    ],
  );

  const despesasQuery = useQuery({
    queryKey: queryKeys.despesas.list(listParams),
    queryFn: () => apiClient.get<PaginatedResponse<Despesa>>("despesas", listParams),
    enabled: isReady,
  });

  const viagensForCreateQuery = useQuery({
    queryKey: queryKeys.viagens.list({ empresa_id: activeEmpresaId, incluir_filiais: incluirFiliais, limite: 100 }),
    queryFn: () =>
      apiClient.get<PaginatedResponse<Viagem>>("viagens", {
        empresa_id: activeEmpresaId || undefined,
        incluir_filiais: incluirFiliais ? "true" : undefined,
        limite: 100,
      }),
    enabled: createOpen && isReady,
  });

  const invalidateAll = () => {
    void qc.invalidateQueries({ queryKey: queryKeys.despesas.all });
    void qc.invalidateQueries({ queryKey: queryKeys.viagens.all });
    void qc.invalidateQueries({ queryKey: ["analytics"] });
  };

  const openEditExpense = (d: Despesa) => {
    setEditingExpense(d);
    setFormTipo(d.tipo);
    setFormData(toInputDate(d.data));
    setFormValor(String(d.valor_total ?? ""));
    setFormLocal(d.local || "");
    setFormNumeroNota(d.numero_nota || "");
    setFormDescricao(d.descricao || "");
    setFormMotivoEdicao("");
    setFormLitros(d.litros != null ? String(d.litros) : "");
    setFormValorLitro(d.valor_litro != null ? String(d.valor_litro) : "");
    setFormCombustivel(d.tipo_combustivel || "DIESEL_S10");
    setFormKmAtual(d.km_atual != null ? String(d.km_atual) : "");
    setFormTanqueCheio(d.tanque_cheio !== false);
    setFormPagoMotorista(Boolean(d.pago_pelo_motorista));
    setFormRefeicao(d.tipo_refeicao || "");
    setFormOficina(d.oficina_nome || "");
    setFormPraca(d.praca_nome || "");
  };

  const createMutation = useMutation({
    mutationFn: () => {
      const base: Record<string, unknown> = {
        viagem_id: formViagemId,
        tipo: formTipo,
        valor_total: Number(formValor),
        data: new Date(`${formData}T12:00:00`).toISOString(),
        local: formLocal.trim(),
        numero_nota: formNumeroNota.trim(),
        descricao: formDescricao.trim(),
        pago_pelo_motorista: formPagoMotorista,
      };
      if (formTipo === "ABASTECIMENTO") {
        base.litros = Number(formLitros);
        base.valor_litro = Number(formValorLitro);
        base.tipo_combustivel = formCombustivel;
        base.km_atual = Number(formKmAtual);
        base.tanque_cheio = formTanqueCheio;
      } else if (formTipo === "ALIMENTACAO") {
        base.tipo_refeicao = formRefeicao.trim();
      } else if (formTipo === "MANUTENCAO") {
        base.oficina_nome = formOficina.trim();
      } else if (formTipo === "PEDAGIO") {
        base.praca_nome = formPraca.trim();
      }
      return apiClient.post<Despesa>("despesas", base);
    },
    onSuccess: () => {
      toast.success("Despesa lançada com sucesso!");
      setCreateOpen(false);
      setFormValor("");
      setFormLocal("");
      setFormNumeroNota("");
      setFormDescricao("");
      setFormLitros("");
      setFormValorLitro("");
      setFormKmAtual("");
      setFormPagoMotorista(false);
      invalidateAll();
    },
    onError: (err) => toast.error(err instanceof ApiClientError ? err.message : "Erro ao lançar despesa."),
  });

  const editMutation = useMutation({
    mutationFn: () => {
      const payload: Record<string, unknown> = {
        valor_total: Number(formValor),
        data: new Date(`${formData}T12:00:00`).toISOString(),
        local: formLocal.trim(),
        numero_nota: formNumeroNota.trim(),
        descricao: formDescricao.trim(),
        pago_pelo_motorista: formPagoMotorista,
        motivo_edicao: formMotivoEdicao.trim(),
      };
      if (editingExpense?.tipo === "ABASTECIMENTO") {
        payload.litros = Number(formLitros);
        payload.valor_litro = Number(formValorLitro);
        payload.tipo_combustivel = formCombustivel;
        payload.km_atual = Number(formKmAtual);
        payload.tanque_cheio = formTanqueCheio;
      } else if (editingExpense?.tipo === "ALIMENTACAO") {
        payload.tipo_refeicao = formRefeicao.trim();
      } else if (editingExpense?.tipo === "MANUTENCAO") {
        payload.oficina_nome = formOficina.trim();
      } else if (editingExpense?.tipo === "PEDAGIO") {
        payload.praca_nome = formPraca.trim();
      }
      return apiClient.patch<Despesa>(`despesas/${editingExpense!._id}`, payload);
    },
    onSuccess: () => {
      toast.success("Despesa atualizada e registrada na trilha de auditoria!");
      setEditingExpense(null);
      invalidateAll();
    },
    onError: (err) => toast.error(err instanceof ApiClientError ? err.message : "Erro ao editar despesa."),
  });

  const auditSingleMutation = useMutation({
    mutationFn: ({ id, status_auditoria, motivo_reprovacao }: { id: string; status_auditoria: ExpenseAuditStatus; motivo_reprovacao?: string }) =>
      apiClient.patch<Despesa>(`despesas/${id}/auditoria`, { status_auditoria, motivo_reprovacao: motivo_reprovacao || "" }),
    onSuccess: () => {
      toast.success("Conferência atualizada!");
      setRejectTarget(null);
      setRejectReason("");
      invalidateAll();
    },
    onError: (err) => toast.error(err instanceof ApiClientError ? err.message : "Erro ao auditar despesa."),
  });

  const auditBatchMutation = useMutation({
    mutationFn: ({ ids, status_auditoria, motivo_reprovacao }: { ids: string[]; status_auditoria: ExpenseAuditStatus; motivo_reprovacao?: string }) =>
      apiClient.patch<{ atualizadas: number }>("despesas/auditoria/lote", {
        ids,
        status_auditoria,
        motivo_reprovacao: motivo_reprovacao || "",
      }),
    onSuccess: (res) => {
      toast.success(`${res.atualizadas} despesa(s) atualizada(s) em lote!`);
      setSelectedIds([]);
      setRejectTarget(null);
      setRejectReason("");
      invalidateAll();
    },
    onError: (err) => toast.error(err instanceof ApiClientError ? err.message : "Erro na auditoria em lote."),
  });

  const uploadReceiptMutation = useMutation({
    mutationFn: async ({ id, file }: { id: string; file: File }) => {
      const fd = new FormData();
      fd.append("comprovante", file);
      return apiClient.post<{ url?: string }>(`despesas/${id}/foto`, fd);
    },
    onSuccess: (res) => {
      toast.success("Comprovante fiscal anexado!");
      if (receiptTarget && res?.url) {
        setReceiptTarget({ ...receiptTarget, foto_anexo: res.url });
      }
      setUploadingForId(null);
      invalidateAll();
    },
    onError: (err) => {
      setUploadingForId(null);
      toast.error(err instanceof ApiClientError ? err.message : "Erro ao enviar comprovante.");
    },
  });

  const deleteReceiptMutation = useMutation({
    mutationFn: (id: string) => apiClient.delete(`despesas/${id}/foto`),
    onSuccess: () => {
      toast.success("Comprovante removido.");
      setReceiptTarget(null);
      invalidateAll();
    },
    onError: (err) => toast.error(err instanceof ApiClientError ? err.message : "Erro ao remover foto."),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiClient.delete(`despesas/${id}`),
    onSuccess: () => {
      toast.success("Despesa excluída.");
      invalidateAll();
    },
    onError: (err) => toast.error(err instanceof ApiClientError ? err.message : "Erro ao excluir despesa."),
  });

  const fetchAllFiltered = () =>
    apiClient.get<PaginatedResponse<Despesa>>("despesas", {
      ...listParams,
      todos: true,
      page: undefined,
      limite: undefined,
    });

  const handleExportPdf = async () => {
    try {
      const all = await fetchAllFiltered();
      const periodoLabel =
        dataInicio || dataFim
          ? `${dataInicio || "Início"} até ${dataFim || "Hoje"}`
          : "Todo o filtro ativo";
      exportExpensesConsolidatedPdf(all.docs, { periodoLabel, empresa: activeEmpresa });
      toast.success(`PDF gerado com ${all.docs.length} despesa(s).`);
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Erro ao gerar PDF.");
    }
  };

  const handleExportCsv = async () => {
    try {
      const all = await fetchAllFiltered();
      downloadCsv(
        `despesas_rotardv_${new Date().toISOString().slice(0, 10)}.csv`,
        ["Data", "Categoria", "Nº Nota", "Motorista", "Placa", "Local", "Detalhe", "Litros", "R$/Litro", "Auditoria", "Comprovante", "Valor"],
        all.docs.map((d) => [
          formatDate(d.data),
          EXPENSE_CATEGORY_META[d.tipo]?.label || d.tipo,
          d.numero_nota || "",
          d.viagem_resumo?.usuario_snapshot.nome || "—",
          d.viagem_resumo?.veiculo_snapshot.placa || "—",
          d.local || "",
          d.oficina_nome || d.praca_nome || d.tipo_refeicao || d.descricao || "",
          d.litros ?? "",
          d.valor_litro ?? "",
          d.status_auditoria || "pendente",
          d.foto_anexo ? "Sim" : "Pendente",
          d.valor_total,
        ]),
      );
      toast.success(`CSV gerado com ${all.docs.length} despesa(s).`);
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Erro ao exportar CSV.");
    }
  };

  const triggerFilePicker = (despesaId: string) => {
    setUploadingForId(despesaId);
    fileInputRef.current?.click();
  };

  const docs = despesasQuery.data?.docs ?? [];
  const totalDocs = despesasQuery.data?.totalDocs ?? 0;

  const pageSummary = React.useMemo(() => {
    let totalValor = 0;
    let comNota = 0;
    let semNota = 0;
    for (const d of docs) {
      totalValor += Number(d.valor_total ?? 0);
      if (d.foto_anexo) comNota += 1;
      else semNota += 1;
    }
    return { totalValor, comNota, semNota };
  }, [docs]);

  return (
    <div className="space-y-5">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file && uploadingForId) {
            uploadReceiptMutation.mutate({ id: uploadingForId, file });
          }
          e.target.value = "";
        }}
      />

      <PageHeader
        title="Despesas & Auditoria Fiscal"
        description="Audite lançamentos, visualize ou anexe notas fiscais, filtre pendências e exporte PDF/CSV."
        actions={
          <>
            <Button size="sm" variant="outline" onClick={() => void handleExportCsv()}>
              <Download className="h-3.5 w-3.5" /> CSV
            </Button>
            <Button size="sm" variant="outline" onClick={() => void handleExportPdf()}>
              <FileDown className="h-3.5 w-3.5" /> PDF Consolidado
            </Button>
            <Button
              size="sm"
              onClick={() => {
                setFormViagemId(viagemIdFilter);
                setCreateOpen(true);
              }}
            >
              <Plus className="h-3.5 w-3.5" /> Lançar Despesa
            </Button>
          </>
        }
      />

      <StatStrip
        items={[
          {
            label: "Lançamentos Encontrados",
            value: totalDocs,
            hint: "no filtro",
            icon: Receipt,
            tone: "brand",
          },
          {
            label: "Soma Exibida",
            value: formatCurrency(pageSummary.totalValor),
            icon: Wallet,
            tone: "sky",
          },
          {
            label: "Com Nota Fiscal",
            value: pageSummary.comNota,
            hint: "nesta página",
            icon: FileCheck2,
            tone: "emerald",
          },
          {
            label: "Sem Comprovante",
            value: pageSummary.semNota,
            hint: "nesta página",
            icon: AlertTriangle,
            tone: pageSummary.semNota > 0 ? "amber" : "emerald",
          },
        ]}
      />

      {/* Filtros Server-Side */}
      <Card>
        <CardContent className="grid grid-cols-1 gap-2.5 pt-5 sm:grid-cols-2 lg:flex lg:flex-wrap lg:items-center">
          <div className="relative sm:col-span-2 lg:min-w-[220px] lg:flex-1">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar por motorista, placa, posto, oficina ou descrição..."
              className="h-9 pl-9 text-xs"
            />
          </div>
          <SelectField value={tipo} onChange={(e) => setTipo(e.target.value)} className="h-9 w-full text-xs lg:w-44">
            <option value="">Todas categorias</option>
            <option value="ABASTECIMENTO">Abastecimento</option>
            <option value="ALIMENTACAO">Alimentação</option>
            <option value="MANUTENCAO">Manutenção</option>
            <option value="PEDAGIO">Pedágio</option>
            <option value="OUTROS">Outros</option>
          </SelectField>
          <SelectField
            value={statusAuditoria}
            onChange={(e) => setStatusAuditoria(e.target.value)}
            className="h-9 w-full text-xs lg:w-40"
          >
            <option value="">Todas auditorias</option>
            <option value="pendente">Pendentes</option>
            <option value="aprovada">Aprovadas</option>
            <option value="reprovada">Reprovadas</option>
          </SelectField>
          <SelectField
            value={semComprovante}
            onChange={(e) => setSemComprovante(e.target.value)}
            className="h-9 w-full text-xs lg:w-44"
          >
            <option value="">Todos comprovantes</option>
            <option value="true">Sem nota (pendentes)</option>
            <option value="false">Com nota anexada</option>
          </SelectField>
          <div className="grid grid-cols-2 gap-2 sm:col-span-2 lg:flex lg:items-center">
            <Input
              type="date"
              value={dataInicio}
              onChange={(e) => setDataInicio(e.target.value)}
              className="h-9 w-full text-xs lg:w-36"
            />
            <Input
              type="date"
              value={dataFim}
              onChange={(e) => setDataFim(e.target.value)}
              className="h-9 w-full text-xs lg:w-36"
            />
          </div>
          {(busca || tipo || statusAuditoria || semComprovante || viagemIdFilter || dataInicio || dataFim) && (
            <Button
              size="sm"
              variant="ghost"
              className="h-9 text-xs"
              onClick={() => {
                setBusca("");
                setTipo("");
                setStatusAuditoria("");
                setSemComprovante("");
                setViagemIdFilter("");
                setDataInicio("");
                setDataFim("");
              }}
            >
              Limpar
            </Button>
          )}
        </CardContent>
      </Card>

      {selectedIds.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-brand/30 bg-brand/10 px-4 py-2.5 text-xs">
          <span className="font-semibold text-foreground">
            {selectedIds.length} despesa(s) selecionada(s) para conferência em lote
          </span>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              className="h-7.5 border-emerald-500/40 bg-emerald-500/10 text-xs text-emerald-700 dark:text-emerald-300"
              disabled={auditBatchMutation.isPending}
              onClick={() => auditBatchMutation.mutate({ ids: selectedIds, status_auditoria: "aprovada" })}
            >
              <CheckCircle2 className="h-3.5 w-3.5" /> Aprovar Selecionadas
            </Button>
            <Button
              size="sm"
              variant="destructive"
              className="h-7.5 text-xs"
              disabled={auditBatchMutation.isPending}
              onClick={() => {
                setRejectReason("");
                setRejectTarget({ ids: selectedIds, label: `${selectedIds.length} despesa(s) selecionada(s)` });
              }}
            >
              <XCircle className="h-3.5 w-3.5" /> Reprovar Selecionadas
            </Button>
            <Button size="sm" variant="ghost" className="h-7.5 text-xs" onClick={() => setSelectedIds([])}>
              Limpar seleção
            </Button>
          </div>
        </div>
      )}

      {viagemIdFilter && (
        <div className="flex items-center justify-between rounded-xl border border-sky-500/25 bg-sky-500/10 px-4 py-2.5 text-xs text-sky-800 dark:text-sky-300">
          <span>
            Filtrando despesas da viagem <code className="font-mono font-semibold">{viagemIdFilter}</code>
          </span>
          <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => setViagemIdFilter("")}>
            Ver todas
          </Button>
        </div>
      )}

      {despesasQuery.isError && (
        <QueryErrorCard
          error={despesasQuery.error}
          title="Erro ao carregar despesas"
          onRetry={() => void despesasQuery.refetch()}
          isRetrying={despesasQuery.isFetching}
        />
      )}

      <Card>
        <CardContent className="pt-5">
          {despesasQuery.isLoading ? (
            <div className="space-y-2.5">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-14 w-full rounded-xl" />
              ))}
            </div>
          ) : docs.length === 0 ? (
            <EmptyState
              icon={Receipt}
              title="Nenhuma despesa encontrada"
              description="Nenhum lançamento corresponde aos filtros aplicados."
            />
          ) : (
            <>
              {/* Mobile Card View (< md) */}
              <div className="space-y-3 md:hidden">
                {docs.map((d) => (
                  <div key={d._id} className="space-y-2.5 rounded-xl border bg-background/50 p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <CategoryPill category={d.tipo} />
                      <span className="font-mono text-sm font-bold tabular-nums">
                        {formatCurrency(d.valor_total)}
                      </span>
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-foreground">{d.local || "—"}</p>
                      <p className="text-xs text-muted-foreground">
                        {d.viagem_resumo?.usuario_snapshot.nome || "—"} • {formatDate(d.data)}
                      </p>
                    </div>
                    <div className="flex items-center justify-between gap-2 border-t border-border/60 pt-2.5">
                      {d.viagem_resumo ? (
                        <MercosulPlate plate={d.viagem_resumo.veiculo_snapshot.placa} size="sm" />
                      ) : (
                        <span />
                      )}
                      {d.foto_anexo ? (
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7.5 gap-1.5 border-emerald-500/30 bg-emerald-500/8 text-xs text-emerald-700 dark:text-emerald-300"
                          onClick={() => {
                            setZoom(1);
                            setRotation(0);
                            setReceiptTarget(d);
                          }}
                        >
                          <ImageIcon className="h-3.5 w-3.5" /> Ver Nota
                        </Button>
                      ) : (
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7.5 gap-1.5 border-amber-500/30 bg-amber-500/8 text-xs text-amber-700 dark:text-amber-300"
                          disabled={uploadReceiptMutation.isPending}
                          onClick={() => triggerFilePicker(d._id)}
                        >
                          <Upload className="h-3.5 w-3.5" /> Anexar
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop Table View (>= md) */}
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b bg-muted/40 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      <th className="rounded-l-lg py-2.5 pl-3 pr-2 w-8">
                        <input
                          type="checkbox"
                          aria-label="Selecionar todas"
                          checked={docs.length > 0 && docs.every((d) => selectedIds.includes(d._id))}
                          onChange={(e) =>
                            setSelectedIds(e.target.checked ? docs.map((d) => d._id) : [])
                          }
                          className="h-3.5 w-3.5 accent-brand"
                        />
                      </th>
                      <th className="py-2.5 pr-3">Data &amp; Categoria</th>
                      <th className="py-2.5 pr-3">Motorista / Veículo</th>
                      <th className="py-2.5 pr-3">Local, NF &amp; Detalhes</th>
                      <th className="py-2.5 pr-3">Auditoria &amp; Nota</th>
                      <th className="py-2.5 pr-3 text-right">Valor</th>
                      <th className="rounded-r-lg py-2.5 pr-3 text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {docs.map((d) => {
                      const catMeta = EXPENSE_CATEGORY_META[d.tipo];
                      const auditStatus: ExpenseAuditStatus = d.status_auditoria || "pendente";
                      const auditMeta = AUDIT_STATUS_META[auditStatus];
                      const detailLine =
                        d.tipo === "ABASTECIMENTO"
                          ? `${formatLiters(d.litros)} ${d.tipo_combustivel ? FUEL_LABELS[d.tipo_combustivel] : ""} • R$ ${Number(d.valor_litro ?? 0).toFixed(4)}/L • ${d.km_atual ?? 0} km`
                          : d.oficina_nome || d.praca_nome || d.tipo_refeicao || d.descricao || "";
                      const isSelected = selectedIds.includes(d._id);

                      return (
                        <tr key={d._id} className="transition-colors hover:bg-muted/35">
                          <td className="py-3.5 pl-3 pr-2">
                            <input
                              type="checkbox"
                              aria-label={`Selecionar despesa ${d._id}`}
                              checked={isSelected}
                              onChange={(e) =>
                                setSelectedIds((prev) =>
                                  e.target.checked ? [...prev, d._id] : prev.filter((id) => id !== d._id),
                                )
                              }
                              className="h-3.5 w-3.5 accent-brand"
                            />
                          </td>
                          <td className="py-3.5 pr-3">
                            <CategoryPill category={d.tipo} />
                            <div className="mt-1 text-xs text-muted-foreground tabular-nums">
                              {formatDate(d.data)}
                            </div>
                          </td>
                          <td className="py-3.5 pr-3">
                            <div className="font-semibold text-foreground">
                              {d.viagem_resumo?.usuario_snapshot.nome || "—"}
                            </div>
                            <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                              {d.viagem_resumo ? (
                                <>
                                  <MercosulPlate
                                    plate={d.viagem_resumo.veiculo_snapshot.placa}
                                    size="sm"
                                  />
                                  <span className="truncate">
                                    {formatLocation(d.viagem_resumo.origem)} →{" "}
                                    {formatLocation(d.viagem_resumo.destino)}
                                  </span>
                                </>
                              ) : (
                                <span className="font-mono">{d.viagem_id.slice(0, 8)}</span>
                              )}
                            </div>
                          </td>
                          <td className="max-w-[260px] py-3.5 pr-3">
                            <div className="flex items-center gap-1.5">
                              <span className="truncate font-semibold text-foreground" title={d.local || ""}>
                                {d.local || "—"}
                              </span>
                              {d.numero_nota && (
                                <Badge variant="secondary" className="shrink-0 font-mono text-[10px]">
                                  NF {d.numero_nota}
                                </Badge>
                              )}
                              {d.origem_leitura && d.origem_leitura !== "MANUAL" && (
                                <Badge
                                  variant="info"
                                  className="shrink-0 text-[10px]"
                                  title={d.chave_nfe ? `Chave NF-e: ${d.chave_nfe}` : `Capturado via ${d.origem_leitura}`}
                                >
                                  {d.origem_leitura === "QR_CODE" ? "QR" : "OCR"}
                                </Badge>
                              )}
                              {d.localizacao && typeof d.localizacao.latitude === "number" && (
                                <a
                                  href={`https://www.openstreetmap.org/?mlat=${d.localizacao.latitude}&mlon=${d.localizacao.longitude}#map=15/${d.localizacao.latitude}/${d.localizacao.longitude}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  title={`Local GPS da despesa: ${d.localizacao.latitude.toFixed(5)}, ${d.localizacao.longitude.toFixed(5)}`}
                                  className="shrink-0 rounded-full border border-sky-500/30 bg-sky-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-sky-700 hover:bg-sky-500/20 dark:text-sky-300"
                                >
                                  GPS
                                </a>
                              )}
                              {d.pago_pelo_motorista && (
                                <Badge className="shrink-0 bg-amber-500/15 text-[10px] text-amber-700 dark:text-amber-300">
                                  Reembolso
                                </Badge>
                              )}
                            </div>
                            {detailLine && (
                              <div className="mt-0.5 truncate text-xs text-muted-foreground" title={detailLine}>
                                {detailLine}
                              </div>
                            )}
                          </td>
                          <td className="py-3.5 pr-3">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <Badge
                                variant={auditMeta.variant}
                                className="text-[10px]"
                                title={d.auditoria?.motivo_reprovacao || ""}
                              >
                                {auditMeta.label}
                              </Badge>
                              {d.foto_anexo ? (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="h-7 gap-1 border-emerald-500/30 bg-emerald-500/8 px-2 text-[11px] text-emerald-700 hover:bg-emerald-500/15 dark:text-emerald-300"
                                  onClick={() => {
                                    setZoom(1);
                                    setRotation(0);
                                    setReceiptTarget(d);
                                  }}
                                >
                                  <ImageIcon className="h-3 w-3" />
                                  Ver NF
                                </Button>
                              ) : (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="h-7 gap-1 border-amber-500/30 bg-amber-500/8 px-2 text-[11px] text-amber-700 hover:bg-amber-500/15 dark:text-amber-300"
                                  disabled={uploadReceiptMutation.isPending}
                                  onClick={() => triggerFilePicker(d._id)}
                                >
                                  <Upload className="h-3 w-3" /> Anexar
                                </Button>
                              )}
                            </div>
                          </td>
                          <td className="py-3.5 pr-3 text-right font-mono text-sm font-semibold tabular-nums">
                            {formatCurrency(d.valor_total)}
                          </td>
                          <td className="py-3.5 pr-2 text-right">
                            <div className="inline-flex items-center gap-0.5">
                              {auditStatus !== "aprovada" && (
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  className="h-7.5 w-7.5 text-emerald-600 hover:bg-emerald-500/10"
                                  title="Aprovar despesa"
                                  onClick={() => auditSingleMutation.mutate({ id: d._id, status_auditoria: "aprovada" })}
                                >
                                  <CheckCircle2 className="h-3.5 w-3.5" />
                                </Button>
                              )}
                              {auditStatus !== "reprovada" && (
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  className="h-7.5 w-7.5 text-amber-600 hover:bg-amber-500/10"
                                  title="Reprovar despesa"
                                  onClick={() => {
                                    setRejectReason("");
                                    setRejectTarget({ ids: [d._id], label: `${catMeta?.label} (${formatCurrency(d.valor_total)})` });
                                  }}
                                >
                                  <XCircle className="h-3.5 w-3.5" />
                                </Button>
                              )}
                              <Button
                                size="icon"
                                variant="ghost"
                                className="h-7.5 w-7.5"
                                title="Editar despesa (auditado)"
                                onClick={() => openEditExpense(d)}
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                size="icon"
                                variant="ghost"
                                className="h-7.5 w-7.5 text-rose-500 hover:bg-rose-500/10 hover:text-rose-600"
                                title="Excluir despesa"
                                onClick={async () => {
                                  if (
                                    await confirm({
                                      title: "Excluir despesa",
                                      description: `Remover o lançamento de ${formatCurrency(d.valor_total)} (${catMeta?.label})? Esta ação não pode ser desfeita.`,
                                      variant: "destructive",
                                      confirmLabel: "Excluir",
                                    })
                                  ) {
                                    deleteMutation.mutate(d._id);
                                  }
                                }}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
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

      {/* Modal Lançar Nova Despesa */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Lançar Despesa Manualmente</DialogTitle>
            <DialogDescription>
              A validação mecânica (tanque, combustível compatível, odômetro e litros × preço) é aplicada em tempo real pela API.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              createMutation.mutate();
            }}
            className="space-y-3 text-xs"
          >
            <div className="space-y-1">
              <label className="font-medium text-muted-foreground">Viagem *</label>
              <SelectField
                required
                value={formViagemId}
                onChange={(e) => {
                  const vid = e.target.value;
                  setFormViagemId(vid);
                  const trip = (viagensForCreateQuery.data?.docs ?? []).find((v) => v._id === vid);
                  if (trip) {
                    setFormKmAtual(String(trip.km_inicial));
                    const veic = typeof trip.veiculo_id === "object" ? trip.veiculo_id : null;
                    if (veic?.combustivel_preferencial) setFormCombustivel(veic.combustivel_preferencial);
                  }
                }}
              >
                <option value="">Selecione a viagem</option>
                {(viagensForCreateQuery.data?.docs ?? [])
                  .filter((v) => v.status !== "cancelada")
                  .map((v) => (
                    <option key={v._id} value={v._id}>
                      {v.veiculo_snapshot.placa} • {v.usuario_snapshot.nome} ({formatLocation(v.origem)}→
                      {formatLocation(v.destino)}) [{formatDate(v.data_inicio)}]
                    </option>
                  ))}
              </SelectField>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1">
                <label className="font-medium text-muted-foreground">Categoria *</label>
                <SelectField
                  value={formTipo}
                  onChange={(e) => setFormTipo(e.target.value as ExpenseCategory)}
                >
                  <option value="ABASTECIMENTO">Abastecimento</option>
                  <option value="ALIMENTACAO">Alimentação</option>
                  <option value="MANUTENCAO">Manutenção</option>
                  <option value="PEDAGIO">Pedágio</option>
                  <option value="OUTROS">Outros</option>
                </SelectField>
              </div>
              <div className="space-y-1">
                <label className="font-medium text-muted-foreground">Data *</label>
                <Input
                  type="date"
                  required
                  value={formData}
                  onChange={(e) => setFormData(e.target.value)}
                  className="font-mono"
                />
              </div>
              <div className="space-y-1">
                <label className="font-medium text-muted-foreground">Valor Total (R$) *</label>
                <Input
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  value={formValor}
                  onChange={(e) => setFormValor(e.target.value)}
                  className="font-mono"
                />
              </div>
            </div>

            {formTipo === "ABASTECIMENTO" && (
              <div className="grid gap-3 rounded-lg border bg-muted/20 p-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <label className="font-medium text-muted-foreground">Combustível / Fluido *</label>
                  <SelectField
                    value={formCombustivel}
                    onChange={(e) => setFormCombustivel(e.target.value as FuelType)}
                  >
                    {Object.entries(FUEL_LABELS).map(([k, lbl]) => (
                      <option key={k} value={k}>
                        {lbl}
                      </option>
                    ))}
                  </SelectField>
                </div>
                <div className="space-y-1">
                  <label className="font-medium text-muted-foreground">Odômetro (KM) *</label>
                  <Input
                    type="number"
                    min="1"
                    required
                    value={formKmAtual}
                    onChange={(e) => setFormKmAtual(e.target.value)}
                    className="font-mono"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-medium text-muted-foreground">Litros *</label>
                  <Input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={formLitros}
                    onChange={(e) => setFormLitros(e.target.value)}
                    className="font-mono"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-medium text-muted-foreground">Valor por Litro (R$ — 4 casas) *</label>
                  <Input
                    type="number"
                    step="0.0001"
                    min="0.01"
                    required
                    value={formValorLitro}
                    onChange={(e) => setFormValorLitro(e.target.value)}
                    placeholder="6.3899"
                    className="font-mono"
                  />
                </div>
                <label className="flex items-center gap-2 sm:col-span-2 text-xs text-muted-foreground">
                  <input
                    type="checkbox"
                    checked={formTanqueCheio}
                    onChange={(e) => setFormTanqueCheio(e.target.checked)}
                    className="h-3.5 w-3.5 accent-brand"
                  />
                  Tanque cheio (usado no cálculo exato de média de consumo)
                </label>
              </div>
            )}

            {formTipo === "ALIMENTACAO" && (
              <div className="space-y-1">
                <label className="font-medium text-muted-foreground">Tipo de Refeição</label>
                <Input value={formRefeicao} onChange={(e) => setFormRefeicao(e.target.value)} placeholder="Almoço, Jantar, Café" />
              </div>
            )}
            {formTipo === "MANUTENCAO" && (
              <div className="space-y-1">
                <label className="font-medium text-muted-foreground">Oficina / Borracharia</label>
                <Input value={formOficina} onChange={(e) => setFormOficina(e.target.value)} placeholder="Nome da oficina" />
              </div>
            )}
            {formTipo === "PEDAGIO" && (
              <div className="space-y-1">
                <label className="font-medium text-muted-foreground">Praça de Pedágio</label>
                <Input value={formPraca} onChange={(e) => setFormPraca(e.target.value)} placeholder="BR-364 Km 210" />
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1">
                <label className="font-medium text-muted-foreground">Nº da Nota / Cupom</label>
                <Input value={formNumeroNota} onChange={(e) => setFormNumeroNota(e.target.value)} placeholder="Ex: 824693" className="font-mono" />
              </div>
              <div className="space-y-1">
                <label className="font-medium text-muted-foreground">Estabelecimento / Local</label>
                <Input value={formLocal} onChange={(e) => setFormLocal(e.target.value)} placeholder="Posto Rodovia / VHA" />
              </div>
              <div className="space-y-1">
                <label className="font-medium text-muted-foreground">Descrição</label>
                <Input value={formDescricao} onChange={(e) => setFormDescricao(e.target.value)} placeholder="Detalhes adicionais" />
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs text-muted-foreground">
              <input
                type="checkbox"
                checked={formPagoMotorista}
                onChange={(e) => setFormPagoMotorista(e.target.checked)}
                className="h-3.5 w-3.5 accent-brand"
              />
              Pago com dinheiro próprio do motorista (solicitar reembolso no acerto da viagem)
            </label>

            <DialogFooter>
              <Button type="button" size="sm" variant="outline" onClick={() => setCreateOpen(false)}>
                Cancelar
              </Button>
              <Button type="submit" size="sm" disabled={createMutation.isPending}>
                {createMutation.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Salvar Despesa
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal Editar Despesa (Auditado) */}
      <Dialog open={Boolean(editingExpense)} onOpenChange={(open) => !open && setEditingExpense(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Editar Despesa (Ação Auditada)</DialogTitle>
            <DialogDescription>
              Toda alteração em despesa lançada é gravada na Trilha de Auditoria com snapshot Antes/Depois.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              editMutation.mutate();
            }}
            className="space-y-3 text-xs"
          >
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1">
                <label className="font-medium text-muted-foreground">Data *</label>
                <Input type="date" required value={formData} onChange={(e) => setFormData(e.target.value)} className="font-mono" />
              </div>
              <div className="space-y-1">
                <label className="font-medium text-muted-foreground">Nº da Nota</label>
                <Input value={formNumeroNota} onChange={(e) => setFormNumeroNota(e.target.value)} className="font-mono" />
              </div>
              <div className="space-y-1">
                <label className="font-medium text-muted-foreground">Valor Total (R$) *</label>
                <Input type="number" step="0.01" min="0.01" required value={formValor} onChange={(e) => setFormValor(e.target.value)} className="font-mono" />
              </div>
            </div>
            {editingExpense?.tipo === "ABASTECIMENTO" && (
              <div className="grid gap-3 rounded-lg border bg-muted/20 p-3 sm:grid-cols-3">
                <div className="space-y-1">
                  <label className="font-medium text-muted-foreground">KM Atual *</label>
                  <Input type="number" min="1" required value={formKmAtual} onChange={(e) => setFormKmAtual(e.target.value)} className="font-mono" />
                </div>
                <div className="space-y-1">
                  <label className="font-medium text-muted-foreground">Litros *</label>
                  <Input type="number" step="0.01" min="0.01" required value={formLitros} onChange={(e) => setFormLitros(e.target.value)} className="font-mono" />
                </div>
                <div className="space-y-1">
                  <label className="font-medium text-muted-foreground">R$/Litro (4 casas) *</label>
                  <Input type="number" step="0.0001" min="0.01" required value={formValorLitro} onChange={(e) => setFormValorLitro(e.target.value)} className="font-mono" />
                </div>
              </div>
            )}
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <label className="font-medium text-muted-foreground">Local</label>
                <Input value={formLocal} onChange={(e) => setFormLocal(e.target.value)} />
              </div>
              <div className="space-y-1">
                <label className="font-medium text-muted-foreground">Descrição</label>
                <Input value={formDescricao} onChange={(e) => setFormDescricao(e.target.value)} />
              </div>
            </div>
            <label className="flex items-center gap-2 text-xs text-muted-foreground">
              <input
                type="checkbox"
                checked={formPagoMotorista}
                onChange={(e) => setFormPagoMotorista(e.target.checked)}
                className="h-3.5 w-3.5 accent-brand"
              />
              Pago com dinheiro próprio do motorista (entra no acerto de reembolso da viagem)
            </label>
            <div className="space-y-1">
              <label className="font-medium text-muted-foreground">Motivo da Edição (Auditoria)</label>
              <Input
                value={formMotivoEdicao}
                onChange={(e) => setFormMotivoEdicao(e.target.value)}
                placeholder="Ex: Correção de digitação conforme cupom fiscal"
              />
            </div>
            <DialogFooter>
              <Button type="button" size="sm" variant="outline" onClick={() => setEditingExpense(null)}>
                Cancelar
              </Button>
              <Button type="submit" size="sm" disabled={editMutation.isPending}>
                {editMutation.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Salvar Alterações
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal Reprovar Despesa(s) */}
      <Dialog open={Boolean(rejectTarget)} onOpenChange={(open) => !open && setRejectTarget(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Reprovar Despesa</DialogTitle>
            <DialogDescription>
              Informe o motivo da reprovação para {rejectTarget?.label}. Ficará registrado na auditoria.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!rejectTarget) return;
              if (rejectTarget.ids.length === 1) {
                auditSingleMutation.mutate({
                  id: rejectTarget.ids[0],
                  status_auditoria: "reprovada",
                  motivo_reprovacao: rejectReason.trim(),
                });
              } else {
                auditBatchMutation.mutate({
                  ids: rejectTarget.ids,
                  status_auditoria: "reprovada",
                  motivo_reprovacao: rejectReason.trim(),
                });
              }
            }}
            className="space-y-3 text-xs"
          >
            <div className="space-y-1">
              <label className="font-medium text-muted-foreground">Motivo da Reprovação *</label>
              <Input
                required
                minLength={3}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="Ex: Cupom ilegível ou valor divergente da nota"
              />
            </div>
            <DialogFooter>
              <Button type="button" size="sm" variant="outline" onClick={() => setRejectTarget(null)}>
                Cancelar
              </Button>
              <Button
                type="submit"
                size="sm"
                variant="destructive"
                disabled={auditSingleMutation.isPending || auditBatchMutation.isPending}
              >
                Confirmar Reprovação
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal Visualizador Avançado de Comprovante */}
      <Dialog open={Boolean(receiptTarget)} onOpenChange={(open) => !open && setReceiptTarget(null)}>
        <DialogContent className="max-w-2xl">
          {receiptTarget && (
            <>
              <DialogHeader>
                <DialogTitle>Comprovante Fiscal</DialogTitle>
                <DialogDescription>
                  {EXPENSE_CATEGORY_META[receiptTarget.tipo]?.label} • {formatCurrency(receiptTarget.valor_total)} • {formatDate(receiptTarget.data)}
                </DialogDescription>
              </DialogHeader>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-muted/30 px-3 py-2">
                <div className="flex items-center gap-1">
                  <Button size="icon" variant="outline" className="h-7 w-7" onClick={() => setZoom((z) => Math.max(0.5, z - 0.25))}>
                    <ZoomOut className="h-3.5 w-3.5" />
                  </Button>
                  <span className="w-12 text-center font-mono text-xs">{Math.round(zoom * 100)}%</span>
                  <Button size="icon" variant="outline" className="h-7 w-7" onClick={() => setZoom((z) => Math.min(3, z + 0.25))}>
                    <ZoomIn className="h-3.5 w-3.5" />
                  </Button>
                  <Button size="icon" variant="outline" className="h-7 w-7" onClick={() => setRotation((r) => (r + 90) % 360)}>
                    <RotateCw className="h-3.5 w-3.5" />
                  </Button>
                </div>
                <div className="flex items-center gap-1.5">
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-7 text-xs"
                    disabled={uploadReceiptMutation.isPending}
                    onClick={() => triggerFilePicker(receiptTarget._id)}
                  >
                    <Upload className="h-3 w-3" /> Trocar Foto
                  </Button>
                  {receiptTarget.foto_anexo && (
                    <Button asChild size="sm" variant="outline" className="h-7 text-xs">
                      <a href={receiptTarget.foto_anexo} target="_blank" rel="noopener noreferrer">
                        <ExternalLink className="h-3 w-3" /> Original
                      </a>
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="destructive"
                    className="h-7 text-xs"
                    disabled={deleteReceiptMutation.isPending}
                    onClick={async () => {
                      if (await confirm("Remover o comprovante anexado desta despesa?")) {
                        deleteReceiptMutation.mutate(receiptTarget._id);
                      }
                    }}
                  >
                    <Trash2 className="h-3 w-3" /> Remover
                  </Button>
                </div>
              </div>

              <div className="flex max-h-[58vh] items-center justify-center overflow-auto rounded-lg border bg-black/80 p-4">
                {receiptTarget.foto_anexo && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={receiptTarget.foto_anexo}
                    alt="Nota fiscal"
                    style={{
                      transform: `scale(${zoom}) rotate(${rotation}deg)`,
                      transition: "transform 150ms ease",
                    }}
                    className="max-h-[50vh] max-w-full rounded object-contain"
                  />
                )}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function DespesasPage() {
  return (
    <React.Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <DespesasContent />
    </React.Suspense>
  );
}
