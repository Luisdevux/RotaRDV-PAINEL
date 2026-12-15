"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Download,
  Edit3,
  Factory,
  Plus,
  Search,
  Sparkles,
  Target,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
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
import { apiClient, getApiErrorMessage } from "@/core/api/api-client";
import { useConfirm } from "@/core/providers/ConfirmProvider";
import { useTenant } from "@/core/providers/TenantProvider";
import { queryKeys } from "@/core/query/query-client";
import { downloadCsv } from "@/core/utils/export-csv";
import { formatKm } from "@/core/utils/format";
import type {
  EmpresaConfiguracoes,
  PaginatedResponse,
  RotaMeta,
  RotaMetaPorEixo,
  RotaMetaPreset,
} from "@/types/domain";

const REGIMES = ["C/C", "V/C", "V/V", "CITY", "OUTRO"] as const;

interface RotaFormState {
  origem_cidade: string;
  origem_estado: string;
  origem_local: string;
  unidade_produtora: string;
  destino_cidade: string;
  destino_estado: string;
  destino_local: string;
  regime_carga: string;
  km_padrao: string;
  versao_tabela: string;
  observacoes: string;
  status: "ativo" | "inativo";
  metas_por_eixo: Array<{ codigo_eixo: string; meta_km_l: string }>;
}

function createEmptyForm(eixosPadrao: string[]): RotaFormState {
  return {
    origem_cidade: "",
    origem_estado: "",
    origem_local: "",
    unidade_produtora: "",
    destino_cidade: "",
    destino_estado: "",
    destino_local: "",
    regime_carga: "V/C",
    km_padrao: "",
    versao_tabela: "v1",
    observacoes: "",
    status: "ativo",
    metas_por_eixo:
      eixosPadrao.length > 0
        ? eixosPadrao.map((codigo) => ({ codigo_eixo: codigo, meta_km_l: "" }))
        : [
            { codigo_eixo: "7_EIXOS", meta_km_l: "" },
            { codigo_eixo: "9_EIXOS", meta_km_l: "" },
          ],
  };
}

export default function MetasPage() {
  const { activeEmpresaId, incluirFiliais, isReady } = useTenant();
  const confirm = useConfirm();
  const queryClient = useQueryClient();

  const [busca, setBusca] = React.useState("");
  const [regimeFilter, setRegimeFilter] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState("ativo");
  const [eixoFilter, setEixoFilter] = React.useState("");
  const [page, setPage] = React.useState(1);

  const [formOpen, setFormOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<RotaMeta | null>(null);
  const [presetOpen, setPresetOpen] = React.useState(false);
  const [selectedPreset, setSelectedPreset] = React.useState("");
  const [substituirExistentes, setSubstituirExistentes] = React.useState(false);

  const configQuery = useQuery({
    queryKey: queryKeys.empresas.config(activeEmpresaId || "default"),
    queryFn: () =>
      apiClient.get<{ configuracoes?: EmpresaConfiguracoes }>(`empresas/${activeEmpresaId}/configuracoes`),
    enabled: isReady && Boolean(activeEmpresaId),
    staleTime: 60_000,
  });

  const eixosConfig = React.useMemo(
    () =>
      configQuery.data?.configuracoes?.combustivel?.configuracoes_eixos?.length
        ? configQuery.data.configuracoes.combustivel.configuracoes_eixos
        : [
            { codigo: "7_EIXOS", label: "7 Eixos", eixos: 7 },
            { codigo: "9_EIXOS", label: "9 Eixos", eixos: 9 },
          ],
    [configQuery.data],
  );

  const [form, setForm] = React.useState<RotaFormState>(() =>
    createEmptyForm(["7_EIXOS", "9_EIXOS"]),
  );

  const params = React.useMemo(
    () => ({
      empresa_id: activeEmpresaId || undefined,
      incluir_filiais: incluirFiliais ? "true" : undefined,
      busca: busca.trim() || undefined,
      regime_carga: regimeFilter || undefined,
      status: statusFilter || undefined,
      codigo_eixo: eixoFilter || undefined,
      page,
      limit: 25,
    }),
    [activeEmpresaId, incluirFiliais, busca, regimeFilter, statusFilter, eixoFilter, page],
  );

  const metasQuery = useQuery({
    queryKey: queryKeys.metas.list(params),
    queryFn: () => apiClient.get<PaginatedResponse<RotaMeta>>("rotas-metas", params),
    enabled: isReady,
  });

  const presetsQuery = useQuery({
    queryKey: ["rotas-metas", "presets"],
    queryFn: () => apiClient.get<RotaMetaPreset[]>("rotas-metas/presets"),
    enabled: presetOpen,
  });

  React.useEffect(() => {
    const first = presetsQuery.data?.[0]?.codigo;
    if (first && !selectedPreset) {
      setSelectedPreset(first);
    }
  }, [presetsQuery.data, selectedPreset]);

  const saveMutation = useMutation({
    mutationFn: async (payload: Record<string, unknown>) => {
      if (editing) {
        return apiClient.patch<RotaMeta>(`rotas-metas/${editing._id}`, payload);
      }
      return apiClient.post<RotaMeta>("rotas-metas", payload);
    },
    onSuccess: () => {
      toast.success(editing ? "Rota/Meta atualizada!" : "Rota/Meta cadastrada!");
      setFormOpen(false);
      setEditing(null);
      void queryClient.invalidateQueries({ queryKey: queryKeys.metas.all });
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiClient.delete(`rotas-metas/${id}`),
    onSuccess: () => {
      toast.success("Rota/Meta removida.");
      void queryClient.invalidateQueries({ queryKey: queryKeys.metas.all });
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const handleDelete = async (rota: RotaMeta) => {
    const ok = await confirm({
      title: "Remover rota/meta",
      description: `Deseja remover a rota ${rota.origem_cidade} → ${rota.destino_cidade}? Viagens já realizadas mantêm o snapshot histórico congelado.`,
      confirmLabel: "Remover",
      variant: "destructive",
    });
    if (ok) deleteMutation.mutate(rota._id);
  };

  const importPresetMutation = useMutation({
    mutationFn: () =>
      apiClient.post<{ importadas: number }>("rotas-metas/importar-preset", {
        preset: selectedPreset,
        empresa_id: activeEmpresaId || undefined,
        substituir_existentes: substituirExistentes,
      }),
    onSuccess: (res) => {
      toast.success(`${res.importadas} rota(s) importadas com sucesso!`);
      setPresetOpen(false);
      void queryClient.invalidateQueries({ queryKey: queryKeys.metas.all });
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const openCreate = () => {
    setEditing(null);
    setForm(createEmptyForm(eixosConfig.map((e) => e.codigo)));
    setFormOpen(true);
  };

  const openEdit = (rota: RotaMeta) => {
    setEditing(rota);
    setForm({
      origem_cidade: rota.origem_cidade,
      origem_estado: rota.origem_estado || "",
      origem_local: rota.origem_local || "",
      unidade_produtora: rota.unidade_produtora || "",
      destino_cidade: rota.destino_cidade,
      destino_estado: rota.destino_estado || "",
      destino_local: rota.destino_local || "",
      regime_carga: rota.regime_carga || "V/C",
      km_padrao: rota.km_padrao != null ? String(rota.km_padrao) : "",
      versao_tabela: rota.versao_tabela || "v1",
      observacoes: rota.observacoes || "",
      status: rota.status,
      metas_por_eixo: rota.metas_por_eixo.map((m) => ({
        codigo_eixo: m.codigo_eixo,
        meta_km_l: String(m.meta_km_l),
      })),
    });
    setFormOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const metasValidas: RotaMetaPorEixo[] = form.metas_por_eixo
      .filter((m) => m.codigo_eixo.trim() && Number(m.meta_km_l.replace(",", ".")) > 0)
      .map((m) => ({
        codigo_eixo: m.codigo_eixo.trim().toUpperCase(),
        meta_km_l: Number(m.meta_km_l.replace(",", ".")),
      }));

    if (metasValidas.length === 0) {
      toast.error("Informe ao menos uma meta (km/L) válida.");
      return;
    }

    saveMutation.mutate({
      empresa_id: activeEmpresaId || undefined,
      origem_cidade: form.origem_cidade.trim(),
      origem_estado: form.origem_estado.trim().toUpperCase(),
      origem_local: form.origem_local.trim(),
      unidade_produtora: form.unidade_produtora.trim(),
      destino_cidade: form.destino_cidade.trim(),
      destino_estado: form.destino_estado.trim().toUpperCase(),
      destino_local: form.destino_local.trim(),
      regime_carga: form.regime_carga,
      km_padrao: form.km_padrao.trim() ? Number(form.km_padrao.replace(",", ".")) : null,
      versao_tabela: form.versao_tabela.trim() || "v1",
      observacoes: form.observacoes.trim(),
      status: form.status,
      metas_por_eixo: metasValidas,
    });
  };

  const docs = metasQuery.data?.docs ?? [];

  const handleExportCsv = () => {
    downloadCsv(
      `quadro_rotas_metas_${new Date().toISOString().slice(0, 10)}.csv`,
      ["Origem", "UF", "UP / Usina", "Destino", "UF Dest.", "Regime", "KM Padrão", "Metas por Eixo", "Versão", "Status"],
      docs.map((r) => [
        r.origem_cidade,
        r.origem_estado || "",
        r.unidade_produtora || "",
        r.destino_cidade,
        r.destino_estado || "",
        r.regime_carga || "",
        r.km_padrao ?? "",
        r.metas_por_eixo.map((m) => `${m.codigo_eixo}: ${m.meta_km_l.toFixed(2)} km/L`).join(" | "),
        r.versao_tabela,
        r.status,
      ]),
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Quadro de Rotas & Metas de Média"
        description="Cadastre rotas oficiais (De × UP/Usina × Para × Regime) e metas esperadas de consumo (km/L) por configuração de eixos."
        actions={
          <>
            <Button size="sm" variant="outline" onClick={() => setPresetOpen(true)}>
              <Sparkles className="h-3.5 w-3.5" />
              Importar Preset
            </Button>
            <Button size="sm" variant="outline" onClick={handleExportCsv} disabled={docs.length === 0}>
              <Download className="h-3.5 w-3.5" />
              CSV
            </Button>
            <Button size="sm" onClick={openCreate}>
              <Plus className="h-3.5 w-3.5" />
              Nova Rota / Meta
            </Button>
          </>
        }
      />

      <Card>
        <CardContent className="grid gap-3 pt-5 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Buscar cidade, UP / Usina ou observação..."
              value={busca}
              onChange={(e) => {
                setBusca(e.target.value);
                setPage(1);
              }}
              className="h-9 pl-9 text-xs"
            />
          </div>
          <SelectField
            value={regimeFilter}
            onChange={(e) => {
              setRegimeFilter(e.target.value);
              setPage(1);
            }}
            className="h-9 text-xs"
          >
            <option value="">Todos os regimes</option>
            {REGIMES.map((r) => (
              <option key={r} value={r}>
                Regime {r}
              </option>
            ))}
          </SelectField>
          <SelectField
            value={eixoFilter}
            onChange={(e) => {
              setEixoFilter(e.target.value);
              setPage(1);
            }}
            className="h-9 text-xs"
          >
            <option value="">Todos os eixos</option>
            {eixosConfig.map((e) => (
              <option key={e.codigo} value={e.codigo}>
                {e.label} ({e.codigo})
              </option>
            ))}
          </SelectField>
          <SelectField
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="h-9 text-xs"
          >
            <option value="">Todos os status</option>
            <option value="ativo">Ativas</option>
            <option value="inativo">Inativas / Históricas</option>
          </SelectField>
        </CardContent>
      </Card>

      {metasQuery.isError && (
        <QueryErrorCard
          error={metasQuery.error}
          title="Erro ao carregar rotas e metas"
          onRetry={() => void metasQuery.refetch()}
        />
      )}

      <Card>
        <CardContent className="pt-5">
          {metasQuery.isLoading ? (
            <div className="space-y-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-12 w-full rounded-xl" />
              ))}
            </div>
          ) : docs.length === 0 ? (
            <EmptyState
              icon={Target}
              title="Nenhuma rota/meta cadastrada"
              description="Cadastre rotas manualmente ou importe um preset de referência para calcular economia e ranking automaticamente."
              action={
                <div className="flex flex-wrap justify-center gap-2">
                  <Button size="sm" variant="outline" onClick={() => setPresetOpen(true)}>
                    <Sparkles className="h-3.5 w-3.5" /> Importar Preset
                  </Button>
                  <Button size="sm" onClick={openCreate}>
                    <Plus className="h-3.5 w-3.5" /> Nova Rota
                  </Button>
                </div>
              }
            />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b bg-muted/40 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      <th className="rounded-l-lg py-2.5 pl-3 pr-3">Origem (De)</th>
                      <th className="py-2.5 pr-3">UP / Usina</th>
                      <th className="py-2.5 pr-3">Destino (Para)</th>
                      <th className="py-2.5 pr-3">Regime</th>
                      <th className="py-2.5 pr-3">KM Padrão</th>
                      <th className="py-2.5 pr-3">Metas por Eixo</th>
                      <th className="py-2.5 pr-3">Versão</th>
                      <th className="rounded-r-lg py-2.5 pr-3 text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {docs.map((r) => (
                      <tr key={r._id} className="transition-colors hover:bg-muted/30">
                        <td className="py-3 pl-3 pr-3">
                          <p className="font-semibold text-foreground">
                            {r.origem_cidade}
                            {r.origem_estado ? `/${r.origem_estado}` : ""}
                          </p>
                          {r.origem_local && (
                            <p className="text-[11px] text-muted-foreground">{r.origem_local}</p>
                          )}
                        </td>
                        <td className="py-3 pr-3">
                          {r.unidade_produtora ? (
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-foreground">
                              <Factory className="h-3.5 w-3.5 text-primary" />
                              {r.unidade_produtora}
                            </span>
                          ) : (
                            <span className="text-xs text-muted-foreground">—</span>
                          )}
                        </td>
                        <td className="py-3 pr-3">
                          <p className="font-semibold text-foreground">
                            {r.destino_cidade}
                            {r.destino_estado ? `/${r.destino_estado}` : ""}
                          </p>
                          {r.destino_local && (
                            <p className="text-[11px] text-muted-foreground">{r.destino_local}</p>
                          )}
                        </td>
                        <td className="py-3 pr-3">
                          <Badge variant="outline">{r.regime_carga || "—"}</Badge>
                        </td>
                        <td className="py-3 pr-3 font-mono text-xs tabular-nums">
                          {r.km_padrao != null ? formatKm(r.km_padrao) : "—"}
                        </td>
                        <td className="py-3 pr-3">
                          <div className="flex flex-wrap gap-1.5">
                            {r.metas_por_eixo.map((m) => (
                              <Badge key={m.codigo_eixo} variant="secondary" className="font-mono text-[11px]">
                                {m.codigo_eixo}: {m.meta_km_l.toFixed(2)} km/L
                              </Badge>
                            ))}
                          </div>
                        </td>
                        <td className="py-3 pr-3 text-xs text-muted-foreground">
                          <div className="flex items-center gap-1.5">
                            <span>{r.versao_tabela}</span>
                            {r.status === "inativo" && <Badge variant="outline">Inativa</Badge>}
                          </div>
                        </td>
                        <td className="py-3 pr-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-8 w-8"
                              onClick={() => openEdit(r)}
                              title="Editar"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-8 w-8 text-rose-500 hover:text-rose-600"
                              onClick={() => void handleDelete(r)}
                              title="Remover"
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

              {metasQuery.data && (
                <div className="mt-4">
                  <DataTablePagination
                    page={metasQuery.data.page}
                    pageSize={metasQuery.data.limit}
                    total={metasQuery.data.totalDocs}
                    onPageChange={setPage}
                  />
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      {/* Modal Criar / Editar RotaMeta */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? "Editar Rota & Meta" : "Nova Rota & Meta de Consumo"}</DialogTitle>
            <DialogDescription>
              A meta congelada na viagem será resolvida automaticamente por rota, UP, regime e configuração de eixos do veículo.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1 sm:col-span-2">
                <label className="text-xs font-semibold">Cidade de Origem *</label>
                <Input
                  required
                  value={form.origem_cidade}
                  onChange={(e) => setForm({ ...form, origem_cidade: e.target.value })}
                  placeholder="Ex: Porto Velho"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold">UF Origem</label>
                <Input
                  maxLength={2}
                  value={form.origem_estado}
                  onChange={(e) => setForm({ ...form, origem_estado: e.target.value.toUpperCase() })}
                  placeholder="RO"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <label className="text-xs font-semibold">Companhia / Base Origem (opcional)</label>
                <Input
                  value={form.origem_local}
                  onChange={(e) => setForm({ ...form, origem_local: e.target.value })}
                  placeholder="Ex: Base / Terminal de Origem"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold">UP / Usina Intermediária (opcional)</label>
                <Input
                  value={form.unidade_produtora}
                  onChange={(e) => setForm({ ...form, unidade_produtora: e.target.value })}
                  placeholder="Ex: Unidade Produtora / Ponto de Carga"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1 sm:col-span-2">
                <label className="text-xs font-semibold">Cidade de Destino *</label>
                <Input
                  required
                  value={form.destino_cidade}
                  onChange={(e) => setForm({ ...form, destino_cidade: e.target.value })}
                  placeholder="Ex: Vilhena"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold">UF Destino</label>
                <Input
                  maxLength={2}
                  value={form.destino_estado}
                  onChange={(e) => setForm({ ...form, destino_estado: e.target.value.toUpperCase() })}
                  placeholder="RO"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-4">
              <div className="space-y-1">
                <label className="text-xs font-semibold">Regime de Carga</label>
                <SelectField
                  value={form.regime_carga}
                  onChange={(e) => setForm({ ...form, regime_carga: e.target.value })}
                >
                  {REGIMES.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </SelectField>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold">KM Padrão</label>
                <Input
                  type="number"
                  step="0.1"
                  value={form.km_padrao}
                  onChange={(e) => setForm({ ...form, km_padrao: e.target.value })}
                  placeholder="Ex: 1620"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold">Versão Tabela</label>
                <Input
                  value={form.versao_tabela}
                  onChange={(e) => setForm({ ...form, versao_tabela: e.target.value })}
                  placeholder="Ex: 2026-Q4"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold">Status</label>
                <SelectField
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value as "ativo" | "inativo" })}
                >
                  <option value="ativo">Ativa</option>
                  <option value="inativo">Inativa</option>
                </SelectField>
              </div>
            </div>

            <div className="space-y-2 rounded-xl border p-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Metas de Consumo por Configuração de Eixos *
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    setForm({
                      ...form,
                      metas_por_eixo: [...form.metas_por_eixo, { codigo_eixo: "", meta_km_l: "" }],
                    })
                  }
                >
                  <Plus className="h-3 w-3" /> Adicionar Eixo
                </Button>
              </div>
              {form.metas_por_eixo.map((item, idx) => (
                <div key={idx} className="grid grid-cols-12 items-center gap-2">
                  <Input
                    className="col-span-6 text-xs uppercase"
                    placeholder="Código (ex: 7_EIXOS, 9_EIXOS)"
                    value={item.codigo_eixo}
                    onChange={(e) => {
                      const next = [...form.metas_por_eixo];
                      next[idx] = { ...next[idx], codigo_eixo: e.target.value.toUpperCase() };
                      setForm({ ...form, metas_por_eixo: next });
                    }}
                  />
                  <Input
                    className="col-span-4 text-xs"
                    type="number"
                    step="0.01"
                    placeholder="Meta km/L (ex: 1.85)"
                    value={item.meta_km_l}
                    onChange={(e) => {
                      const next = [...form.metas_por_eixo];
                      next[idx] = { ...next[idx], meta_km_l: e.target.value };
                      setForm({ ...form, metas_por_eixo: next });
                    }}
                  />
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="col-span-2 h-8 w-8 text-rose-500"
                    disabled={form.metas_por_eixo.length <= 1}
                    onClick={() =>
                      setForm({
                        ...form,
                        metas_por_eixo: form.metas_por_eixo.filter((_, i) => i !== idx),
                      })
                    }
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              ))}
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold">Observações (opcional)</label>
              <Input
                value={form.observacoes}
                onChange={(e) => setForm({ ...form, observacoes: e.target.value })}
                placeholder="Detalhes da rota, serra, rodovia..."
              />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setFormOpen(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={saveMutation.isPending}>
                {saveMutation.isPending ? "Salvando..." : editing ? "Salvar Alterações" : "Cadastrar Rota"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal Importar Preset Opcional */}
      <Dialog open={presetOpen} onOpenChange={setPresetOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Importar Tabela Preset de Referência</DialogTitle>
            <DialogDescription>
              Importa um conjunto inicial opcional de rotas e metas para a transportadora ativa. Você poderá editar ou excluir qualquer linha depois.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            {(presetsQuery.data ?? []).map((p) => (
              <label
                key={p.codigo}
                className="flex cursor-pointer items-start gap-3 rounded-xl border p-3 hover:bg-muted/40"
              >
                <input
                  type="radio"
                  name="preset"
                  checked={selectedPreset === p.codigo}
                  onChange={() => setSelectedPreset(p.codigo)}
                  className="mt-1"
                />
                <div className="text-xs">
                  <p className="font-semibold text-foreground">
                    {p.nome} ({p.total_rotas} rotas)
                  </p>
                  <p className="mt-0.5 text-muted-foreground">{p.descricao}</p>
                </div>
              </label>
            ))}

            <label className="flex items-center gap-2 text-xs text-muted-foreground">
              <input
                type="checkbox"
                checked={substituirExistentes}
                onChange={(e) => setSubstituirExistentes(e.target.checked)}
              />
              Inativar rotas ativas anteriores desta empresa antes de importar
            </label>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPresetOpen(false)}>
              Cancelar
            </Button>
            <Button
              onClick={() => importPresetMutation.mutate()}
              disabled={!selectedPreset || importPresetMutation.isPending}
            >
              {importPresetMutation.isPending ? "Importando..." : "Importar Preset"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
