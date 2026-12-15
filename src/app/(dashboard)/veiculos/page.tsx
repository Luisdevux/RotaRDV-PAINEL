"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle2,
  Edit3,
  Fuel,
  Layers,
  Loader2,
  Plus,
  Power,
  Search,
  Trash2,
  Truck,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { MercosulPlate, StatStrip } from "@/components/domain/LogisticsUi";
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
import { formatKm, FUEL_LABELS } from "@/core/utils/format";
import { maskPlate } from "@/core/utils/masks";
import type { FuelType, PaginatedResponse, Veiculo } from "@/types/domain";

export default function VeiculosPage() {
  const qc = useQueryClient();
  const confirm = useConfirm();
  const { activeEmpresaId, activeEmpresa, incluirFiliais, isReady } = useTenant();

  const [busca, setBusca] = React.useState("");
  const debouncedBusca = useDebounce(busca, 300);
  const [status, setStatus] = React.useState("");
  const [page, setPage] = React.useState(1);
  const [limite, setLimite] = React.useState(10);

  // Modal Criar/Editar
  const [modalOpen, setModalOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<Veiculo | null>(null);
  const [modelo, setModelo] = React.useState("");
  const [placa, setPlaca] = React.useState("");
  const [numeroFrota, setNumeroFrota] = React.useState("");
  const [configuracaoEixos, setConfiguracaoEixos] = React.useState("");
  const [quantidadeEixos, setQuantidadeEixos] = React.useState("");
  const [capacidadeCargaM3, setCapacidadeCargaM3] = React.useState("");
  const [capacidadeCargaLitros, setCapacidadeCargaLitros] = React.useState("");
  const [capacidadeCargaKg, setCapacidadeCargaKg] = React.useState("");
  const [combustivel, setCombustivel] = React.useState<FuelType>("DIESEL_S10");
  const [tanque, setTanque] = React.useState("400");
  const [arla, setArla] = React.useState("100");
  const [ano, setAno] = React.useState(String(new Date().getFullYear()));
  const [kmAtual, setKmAtual] = React.useState("0");
  const [reboqueModelo, setReboqueModelo] = React.useState("");
  const [reboqueAno, setReboqueAno] = React.useState("");
  const [reboquePlacas, setReboquePlacas] = React.useState<string[]>([]);
  const [novaPlacaReboque, setNovaPlacaReboque] = React.useState("");

  const eixosDisponiveis = React.useMemo(
    () =>
      activeEmpresa?.configuracoes?.combustivel?.configuracoes_eixos?.length
        ? activeEmpresa.configuracoes.combustivel.configuracoes_eixos
        : [
            { codigo: "7_EIXOS", label: "7 Eixos", eixos: 7 },
            { codigo: "9_EIXOS", label: "9 Eixos", eixos: 9 },
          ],
    [activeEmpresa],
  );

  React.useEffect(() => {
    setPage(1);
  }, [debouncedBusca, status, activeEmpresaId, incluirFiliais]);

  const listParams = React.useMemo(
    () => ({
      empresa_id: activeEmpresaId || undefined,
      incluir_filiais: incluirFiliais ? "true" : undefined,
      busca: debouncedBusca || undefined,
      status: status || undefined,
      page,
      limite,
    }),
    [activeEmpresaId, incluirFiliais, debouncedBusca, status, page, limite],
  );

  const veiculosQuery = useQuery({
    queryKey: queryKeys.veiculos.list(listParams),
    queryFn: () => apiClient.get<PaginatedResponse<Veiculo>>("veiculos", listParams),
    enabled: isReady,
  });

  const openCreate = () => {
    setEditing(null);
    setModelo("");
    setPlaca("");
    setNumeroFrota("");
    setConfiguracaoEixos("");
    setQuantidadeEixos("");
    setCapacidadeCargaM3("");
    setCapacidadeCargaLitros("");
    setCapacidadeCargaKg("");
    setCombustivel("DIESEL_S10");
    setTanque("400");
    setArla("100");
    setAno(String(new Date().getFullYear()));
    setKmAtual("0");
    setReboqueModelo("");
    setReboqueAno("");
    setReboquePlacas([]);
    setNovaPlacaReboque("");
    setModalOpen(true);
  };

  const openEdit = (v: Veiculo) => {
    setEditing(v);
    setModelo(v.modelo);
    setPlaca(v.placa);
    setNumeroFrota(v.numero_frota ?? "");
    setConfiguracaoEixos(v.configuracao_eixos ?? "");
    setQuantidadeEixos(v.quantidade_eixos != null ? String(v.quantidade_eixos) : "");
    setCapacidadeCargaM3(v.capacidade_carga_m3 != null ? String(v.capacidade_carga_m3) : "");
    setCapacidadeCargaLitros(v.capacidade_carga_litros != null ? String(v.capacidade_carga_litros) : "");
    setCapacidadeCargaKg(v.capacidade_carga_kg != null ? String(v.capacidade_carga_kg) : "");
    setCombustivel(v.combustivel_preferencial);
    setTanque(String(v.capacidade_tanque ?? 400));
    setArla(v.capacidade_arla != null ? String(v.capacidade_arla) : "");
    setAno(String(v.ano_fabricacao ?? new Date().getFullYear()));
    setKmAtual(String(v.km_atual ?? 0));
    setReboqueModelo(v.reboque?.modelo ?? "");
    setReboqueAno(v.reboque?.ano_fabricacao ? String(v.reboque.ano_fabricacao) : "");
    setReboquePlacas(v.reboque?.placas ?? []);
    setNovaPlacaReboque("");
    setModalOpen(true);
  };

  const invalidateAll = () => {
    void qc.invalidateQueries({ queryKey: queryKeys.veiculos.all });
    void qc.invalidateQueries({ queryKey: ["analytics"] });
  };

  const saveMutation = useMutation({
    mutationFn: () => {
      const payload: Record<string, unknown> = {
        modelo: modelo.trim(),
        placa: maskPlate(placa),
        numero_frota: numeroFrota.trim(),
        configuracao_eixos: configuracaoEixos.trim(),
        quantidade_eixos: quantidadeEixos.trim() ? Number(quantidadeEixos) : null,
        capacidade_carga_m3: capacidadeCargaM3.trim() ? Number(capacidadeCargaM3) : null,
        capacidade_carga_litros: capacidadeCargaLitros.trim() ? Number(capacidadeCargaLitros) : null,
        capacidade_carga_kg: capacidadeCargaKg.trim() ? Number(capacidadeCargaKg) : null,
        combustivel_preferencial: combustivel,
        capacidade_tanque: Number(tanque) || 400,
        capacidade_arla: arla.trim() ? Number(arla) : null,
        ano_fabricacao: Number(ano) || new Date().getFullYear(),
        km_atual: Number(kmAtual) || 0,
        ...(activeEmpresaId ? { empresa_id: activeEmpresaId } : {}),
      };
      if (reboqueModelo.trim() || reboquePlacas.length > 0) {
        payload.reboque = {
          modelo: reboqueModelo.trim(),
          placas: reboquePlacas,
          ...(reboqueAno.trim() ? { ano_fabricacao: Number(reboqueAno) } : {}),
        };
      }
      return editing
        ? apiClient.patch<Veiculo>(`veiculos/${editing._id}`, payload)
        : apiClient.post<Veiculo>("veiculos", payload);
    },
    onSuccess: () => {
      toast.success(editing ? "Veículo atualizado!" : "Veículo cadastrado na frota!");
      setModalOpen(false);
      invalidateAll();
    },
    onError: (err) => toast.error(err instanceof ApiClientError ? err.message : "Erro ao salvar veículo."),
  });

  const toggleStatusMutation = useMutation({
    mutationFn: ({ id, nextStatus }: { id: string; nextStatus: "ativo" | "inativo" }) =>
      apiClient.patch(`veiculos/${id}/status`, { status: nextStatus }),
    onSuccess: () => {
      toast.success("Status do veículo atualizado.");
      invalidateAll();
    },
    onError: (err) => toast.error(err instanceof ApiClientError ? err.message : "Erro ao alterar status."),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiClient.delete(`veiculos/${id}`),
    onSuccess: () => {
      toast.success("Veículo removido da frota.");
      invalidateAll();
    },
    onError: (err) => toast.error(err instanceof ApiClientError ? err.message : "Erro ao excluir veículo."),
  });

  const addReboquePlaca = () => {
    const clean = maskPlate(novaPlacaReboque);
    if (clean.length < 7) {
      toast.error("Informe uma placa válida com 7 caracteres.");
      return;
    }
    if (reboquePlacas.includes(clean)) {
      toast.error("Esta placa de reboque já foi adicionada.");
      return;
    }
    setReboquePlacas((prev) => [...prev, clean]);
    setNovaPlacaReboque("");
  };

  const docs = veiculosQuery.data?.docs ?? [];
  const totalDocs = veiculosQuery.data?.totalDocs ?? 0;

  const fleetSummary = React.useMemo(() => {
    const ativos = docs.filter((v) => v.status === "ativo").length;
    const comReboque = docs.filter((v) => (v.reboque?.placas?.length ?? 0) > 0).length;
    const avgTank =
      docs.length > 0
        ? Math.round(docs.reduce((acc, v) => acc + (v.capacidade_tanque ?? 400), 0) / docs.length)
        : 0;
    return { ativos, comReboque, avgTank };
  }, [docs]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Gestão de Frota (Veículos)"
        description="Cadastre cavalos mecânicos, capacidades de tanque e Arla 32, odômetro e implementos rodoviários."
        actions={
          <Button size="sm" onClick={openCreate}>
            <Plus className="h-3.5 w-3.5" /> Novo Veículo
          </Button>
        }
      />

      <StatStrip
        items={[
          { label: "Frota Cadastrada", value: totalDocs, icon: Truck, tone: "brand" },
          {
            label: "Veículos Ativos",
            value: fleetSummary.ativos,
            hint: "nesta página",
            icon: CheckCircle2,
            tone: "emerald",
          },
          {
            label: "Com Carreta / Implemento",
            value: fleetSummary.comReboque,
            icon: Layers,
            tone: "sky",
          },
          {
            label: "Tanque Médio",
            value: fleetSummary.avgTank > 0 ? `${fleetSummary.avgTank} L` : "—",
            icon: Fuel,
            tone: "amber",
          },
        ]}
      />

      <Card>
        <CardContent className="flex flex-wrap items-center gap-2.5 pt-5">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar por placa, modelo, reboque ou combustível..."
              className="h-9 pl-9 text-xs"
            />
          </div>
          <SelectField value={status} onChange={(e) => setStatus(e.target.value)} className="h-9 w-44 text-xs">
            <option value="">Todos os status</option>
            <option value="ativo">Ativos</option>
            <option value="inativo">Inativos</option>
          </SelectField>
          {(busca || status) && (
            <Button size="sm" variant="ghost" className="h-9 text-xs" onClick={() => { setBusca(""); setStatus(""); }}>
              Limpar
            </Button>
          )}
        </CardContent>
      </Card>

      {veiculosQuery.isError && (
        <QueryErrorCard
          error={veiculosQuery.error}
          title="Erro ao carregar veículos"
          onRetry={() => void veiculosQuery.refetch()}
          isRetrying={veiculosQuery.isFetching}
        />
      )}

      <Card>
        <CardContent className="pt-5">
          {veiculosQuery.isLoading ? (
            <div className="space-y-2.5">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-14 w-full rounded-xl" />
              ))}
            </div>
          ) : docs.length === 0 ? (
            <EmptyState
              icon={Truck}
              title="Nenhum veículo cadastrado"
              description="Cadastre os caminhões da transportadora para habilitar viagens e controle de consumo."
              action={
                <Button size="sm" onClick={openCreate}>
                  <Plus className="h-3.5 w-3.5" /> Cadastrar Veículo
                </Button>
              }
            />
          ) : (
            <>
              {/* Mobile Card View (< md) */}
              <div className="space-y-3 md:hidden">
                {docs.map((v) => (
                  <div key={v._id} className="space-y-2.5 rounded-xl border bg-background/50 p-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <MercosulPlate plate={v.placa} size="sm" />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-foreground">{v.modelo}</p>
                          <p className="text-xs text-muted-foreground">
                            Ano {v.ano_fabricacao || "—"} • {formatKm(v.km_atual ?? 0)}
                          </p>
                        </div>
                      </div>
                      <Badge variant={v.status === "ativo" ? "success" : "destructive"} className="text-[11px]">
                        {v.status === "ativo" ? "Ativo" : "Inativo"}
                      </Badge>
                    </div>
                    <div className="flex items-center justify-between gap-2 border-t border-border/60 pt-2.5 text-xs">
                      <span className="text-muted-foreground">
                        {FUEL_LABELS[v.combustivel_preferencial] || v.combustivel_preferencial} •{" "}
                        {v.capacidade_tanque ?? 400} L
                      </span>
                      <div className="inline-flex items-center gap-1">
                        <Button size="sm" variant="outline" className="h-7.5 px-2.5 text-xs" onClick={() => openEdit(v)}>
                          <Edit3 className="h-3.5 w-3.5" /> Editar
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop Table View (>= md) */}
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b bg-muted/40 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      <th className="rounded-l-lg py-2.5 pl-3 pr-3">Cavalo / Placa</th>
                      <th className="py-2.5 pr-3">Combustível &amp; Tanques</th>
                      <th className="py-2.5 pr-3">Implemento / Carretas</th>
                      <th className="py-2.5 pr-3">Odômetro</th>
                      <th className="py-2.5 pr-3">Status</th>
                      <th className="rounded-r-lg py-2.5 pr-3 text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {docs.map((v) => (
                      <tr key={v._id} className="transition-colors hover:bg-muted/35">
                        <td className="py-3.5 pl-3 pr-3">
                          <div className="flex items-center gap-3">
                            <MercosulPlate plate={v.placa} />
                            <div>
                              <div className="flex items-center gap-1.5 font-semibold text-foreground">
                                <span>{v.modelo}</span>
                                {v.numero_frota && (
                                  <Badge variant="secondary" className="font-mono text-[10px]">
                                    Frota {v.numero_frota}
                                  </Badge>
                                )}
                              </div>
                              <div className="text-xs text-muted-foreground">
                                Ano {v.ano_fabricacao || "—"}
                                {v.quantidade_eixos ? ` • ${v.quantidade_eixos} eixos` : ""}
                                {v.capacidade_carga_m3 ? ` • ${v.capacidade_carga_m3} m³` : ""}
                                {v.capacidade_carga_litros ? ` • ${v.capacidade_carga_litros.toLocaleString("pt-BR")} L` : ""}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 pr-3 text-xs">
                          <div className="flex items-center gap-1.5 font-semibold text-foreground">
                            <Fuel className="h-3.5 w-3.5 text-brand" />
                            {FUEL_LABELS[v.combustivel_preferencial] || v.combustivel_preferencial}
                          </div>
                          <div className="mt-0.5 text-muted-foreground tabular-nums">
                            Tanque: {v.capacidade_tanque ?? 400} L
                            {v.capacidade_arla ? ` • Arla: ${v.capacidade_arla} L` : ""}
                          </div>
                        </td>
                        <td className="py-3.5 pr-3">
                          {v.reboque?.placas?.length ? (
                            <div className="space-y-1">
                              {v.reboque.modelo && (
                                <div className="text-xs font-medium text-muted-foreground">
                                  {v.reboque.modelo}
                                </div>
                              )}
                              <div className="flex flex-wrap gap-1.5">
                                {v.reboque.placas.map((p) => (
                                  <MercosulPlate key={p} plate={p} size="sm" />
                                ))}
                              </div>
                            </div>
                          ) : (
                            <span className="text-xs text-muted-foreground">—</span>
                          )}
                        </td>
                        <td className="py-3.5 pr-3 font-mono text-xs font-semibold tabular-nums">
                          {formatKm(v.km_atual ?? 0)}
                        </td>
                        <td className="py-3.5 pr-3">
                          <Badge variant={v.status === "ativo" ? "success" : "destructive"} className="text-[11px]">
                            {v.status === "ativo" ? "Ativo" : "Inativo"}
                          </Badge>
                        </td>
                        <td className="py-3.5 pr-2 text-right">
                          <div className="inline-flex items-center gap-1">
                            <Button size="icon" variant="ghost" className="h-8 w-8" title="Editar" onClick={() => openEdit(v)}>
                              <Edit3 className="h-4 w-4" />
                            </Button>
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-8 w-8"
                              title={v.status === "ativo" ? "Inativar" : "Ativar"}
                              onClick={() =>
                                toggleStatusMutation.mutate({
                                  id: v._id,
                                  nextStatus: v.status === "ativo" ? "inativo" : "ativo",
                                })
                              }
                            >
                              <Power className={`h-4 w-4 ${v.status === "ativo" ? "text-amber-500" : "text-emerald-500"}`} />
                            </Button>
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-8 w-8 text-rose-500 hover:bg-rose-500/10 hover:text-rose-600"
                              title="Excluir"
                              onClick={async () => {
                                if (
                                  await confirm({
                                    title: "Excluir veículo",
                                    description: `Remover o veículo ${v.placa} (${v.modelo}) da frota?`,
                                    variant: "destructive",
                                    confirmLabel: "Excluir",
                                  })
                                ) {
                                  deleteMutation.mutate(v._id);
                                }
                              }}
                            >
                              <Trash2 className="h-4 w-4" />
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

      {/* Modal Criar / Editar Veículo */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing ? `Editar Veículo ${editing.placa}` : "Cadastrar Novo Veículo"}</DialogTitle>
            <DialogDescription>
              A capacidade de tanque e o combustível preferencial são validados automaticamente nos abastecimentos.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              saveMutation.mutate();
            }}
            className="space-y-3.5 text-xs"
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <label className="font-medium text-muted-foreground">Placa (Mercosul ou Antiga) *</label>
                <Input
                  required
                  value={placa}
                  onChange={(e) => setPlaca(maskPlate(e.target.value))}
                  placeholder="ABC1D23"
                  className="font-mono uppercase"
                />
              </div>
              <div className="space-y-1">
                <label className="font-medium text-muted-foreground">Nº da Frota</label>
                <Input
                  value={numeroFrota}
                  onChange={(e) => setNumeroFrota(e.target.value)}
                  placeholder="Ex: 68"
                  className="font-mono"
                />
              </div>
              <div className="space-y-1 sm:col-span-2">
                <label className="font-medium text-muted-foreground">Modelo *</label>
                <Input
                  required
                  value={modelo}
                  onChange={(e) => setModelo(e.target.value)}
                  placeholder="Volvo FH 540 6x4"
                />
              </div>
              <div className="space-y-1">
                <label className="font-medium text-muted-foreground">Configuração de Eixos (Metas)</label>
                <SelectField
                  value={configuracaoEixos}
                  onChange={(e) => {
                    const cod = e.target.value;
                    setConfiguracaoEixos(cod);
                    const found = eixosDisponiveis.find((x) => x.codigo === cod);
                    if (found) setQuantidadeEixos(String(found.eixos));
                  }}
                >
                  <option value="">Não definida</option>
                  {eixosDisponiveis.map((eixo) => (
                    <option key={eixo.codigo} value={eixo.codigo}>
                      {eixo.label} ({eixo.eixos} eixos)
                    </option>
                  ))}
                </SelectField>
              </div>
              <div className="space-y-1">
                <label className="font-medium text-muted-foreground">Qtd. Eixos</label>
                <Input
                  type="number"
                  min={2}
                  max={20}
                  value={quantidadeEixos}
                  onChange={(e) => setQuantidadeEixos(e.target.value)}
                  placeholder="Ex: 9"
                  className="font-mono"
                />
              </div>
              <div className="space-y-1">
                <label className="font-medium text-muted-foreground">Capacidade Carga (m³)</label>
                <Input
                  type="number"
                  step="0.1"
                  min={0}
                  value={capacidadeCargaM3}
                  onChange={(e) => setCapacidadeCargaM3(e.target.value)}
                  placeholder="Ex: 70"
                  className="font-mono"
                />
              </div>
              <div className="space-y-1">
                <label className="font-medium text-muted-foreground">Capacidade Carga (Litros)</label>
                <Input
                  type="number"
                  min={0}
                  value={capacidadeCargaLitros}
                  onChange={(e) => setCapacidadeCargaLitros(e.target.value)}
                  placeholder="Ex: 66000"
                  className="font-mono"
                />
              </div>
              <div className="space-y-1">
                <label className="font-medium text-muted-foreground">Capacidade Carga (Kg)</label>
                <Input
                  type="number"
                  min={0}
                  value={capacidadeCargaKg}
                  onChange={(e) => setCapacidadeCargaKg(e.target.value)}
                  placeholder="Opcional (carga seca)"
                  className="font-mono"
                />
              </div>
              <div className="space-y-1">
                <label className="font-medium text-muted-foreground">Combustível Preferencial *</label>
                <SelectField value={combustivel} onChange={(e) => setCombustivel(e.target.value as FuelType)}>
                  {Object.entries(FUEL_LABELS).map(([k, lbl]) => (
                    <option key={k} value={k}>
                      {lbl}
                    </option>
                  ))}
                </SelectField>
              </div>
              <div className="space-y-1">
                <label className="font-medium text-muted-foreground">Ano Fabricação</label>
                <Input type="number" min={1970} max={2035} value={ano} onChange={(e) => setAno(e.target.value)} className="font-mono" />
              </div>
              <div className="space-y-1">
                <label className="font-medium text-muted-foreground">Tanque Combustível (L)</label>
                <Input type="number" min={20} max={5000} value={tanque} onChange={(e) => setTanque(e.target.value)} className="font-mono" />
              </div>
              <div className="space-y-1">
                <label className="font-medium text-muted-foreground">Reservatório Arla 32 (L)</label>
                <Input type="number" min={0} max={500} value={arla} onChange={(e) => setArla(e.target.value)} className="font-mono" placeholder="Ex: 100" />
              </div>
              <div className="space-y-1 sm:col-span-2">
                <label className="font-medium text-muted-foreground">Odômetro Atual (KM)</label>
                <Input type="number" min={0} value={kmAtual} onChange={(e) => setKmAtual(e.target.value)} className="font-mono" />
              </div>
            </div>

            {/* Implemento / Multi-Carretas */}
            <div className="space-y-2.5 rounded-lg border bg-muted/20 p-3">
              <p className="font-semibold text-foreground">Implemento / Carretas (Bitrem / Rodotrem)</p>
              <div className="grid gap-2 sm:grid-cols-3">
                <Input
                  value={reboqueModelo}
                  onChange={(e) => setReboqueModelo(e.target.value)}
                  placeholder="Modelo carreta (ex: Randon Graneleira)"
                  className="h-8 text-xs sm:col-span-2"
                />
                <Input
                  type="number"
                  value={reboqueAno}
                  onChange={(e) => setReboqueAno(e.target.value)}
                  placeholder="Ano"
                  className="h-8 font-mono text-xs"
                />
              </div>
              <div className="flex gap-1.5">
                <Input
                  value={novaPlacaReboque}
                  onChange={(e) => setNovaPlacaReboque(maskPlate(e.target.value))}
                  placeholder="Placa do reboque (ex: XYZ9K88)"
                  className="h-8 font-mono text-xs uppercase"
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addReboquePlaca();
                    }
                  }}
                />
                <Button type="button" size="sm" variant="outline" onClick={addReboquePlaca}>
                  Adicionar
                </Button>
              </div>
              {reboquePlacas.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {reboquePlacas.map((p) => (
                    <Badge key={p} variant="secondary" className="gap-1 font-mono text-[10px]">
                      {p}
                      <button
                        type="button"
                        onClick={() => setReboquePlacas((prev) => prev.filter((x) => x !== p))}
                        className="hover:text-rose-500 cursor-pointer"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </Badge>
                  ))}
                </div>
              )}
            </div>

            <DialogFooter>
              <Button type="button" size="sm" variant="outline" onClick={() => setModalOpen(false)}>
                Cancelar
              </Button>
              <Button type="submit" size="sm" disabled={saveMutation.isPending}>
                {saveMutation.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {editing ? "Salvar Alterações" : "Cadastrar Veículo"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
