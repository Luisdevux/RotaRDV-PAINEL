"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  CheckCircle2,
  Edit3,
  Link2,
  Loader2,
  Plus,
  Power,
  Search,
  Truck,
  Unlink,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { MercosulPlate, StatStrip } from "@/components/domain/LogisticsUi";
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
import {
  formatCpf,
  formatPhone,
  isValidCpf,
  maskCpf,
  maskPhone,
  onlyDigits,
  STRONG_PASSWORD_HINT,
  STRONG_PASSWORD_REGEX,
} from "@/core/utils/masks";
import type { PaginatedResponse, Usuario, Veiculo } from "@/types/domain";

export default function MotoristasPage() {
  const qc = useQueryClient();
  const confirm = useConfirm();
  const { activeEmpresaId, incluirFiliais, isReady } = useTenant();

  const [busca, setBusca] = React.useState("");
  const debouncedBusca = useDebounce(busca, 300);
  const [status, setStatus] = React.useState("");
  const [page, setPage] = React.useState(1);
  const [limite, setLimite] = React.useState(10);

  // Modais
  const [createOpen, setCreateOpen] = React.useState(false);
  const [linkOpen, setLinkOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<Usuario | null>(null);

  // Form Criar/Editar
  const [nome, setNome] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [cpf, setCpf] = React.useState("");
  const [cnh, setCnh] = React.useState("");
  const [rg, setRg] = React.useState("");
  const [matricula, setMatricula] = React.useState("");
  const [telefone, setTelefone] = React.useState("");
  const [senha, setSenha] = React.useState("");
  const [veiculoId, setVeiculoId] = React.useState("");

  // Form Vincular Existente
  const [linkEmailOrCpf, setLinkEmailOrCpf] = React.useState("");
  const [linkVeiculoId, setLinkVeiculoId] = React.useState("");

  React.useEffect(() => {
    setPage(1);
  }, [debouncedBusca, status, activeEmpresaId, incluirFiliais]);

  const listParams = React.useMemo(
    () => ({
      empresa_id: activeEmpresaId || undefined,
      incluir_filiais: incluirFiliais ? "true" : undefined,
      role: "motorista",
      busca: debouncedBusca || undefined,
      status: status || undefined,
      page,
      limite,
    }),
    [activeEmpresaId, incluirFiliais, debouncedBusca, status, page, limite],
  );

  const motoristasQuery = useQuery({
    queryKey: queryKeys.motoristas.list(listParams),
    queryFn: () =>
      activeEmpresaId && !incluirFiliais
        ? apiClient.get<PaginatedResponse<Usuario>>(`empresas/${activeEmpresaId}/motoristas`, {
            busca: debouncedBusca || undefined,
            status: status || undefined,
            page,
            limite,
          })
        : apiClient.get<PaginatedResponse<Usuario>>("usuarios", listParams),
    enabled: isReady,
  });

  const veiculosQuery = useQuery({
    queryKey: queryKeys.veiculos.list({ todos: true, empresa_id: activeEmpresaId }),
    queryFn: () =>
      apiClient.get<PaginatedResponse<Veiculo>>("veiculos", {
        todos: true,
        status: "ativo",
        empresa_id: activeEmpresaId || undefined,
      }),
    enabled: (createOpen || linkOpen || Boolean(editing)) && isReady,
  });

  const invalidateAll = () => {
    void qc.invalidateQueries({ queryKey: queryKeys.motoristas.all });
    void qc.invalidateQueries({ queryKey: ["analytics"] });
  };

  const openCreate = () => {
    if (!activeEmpresaId) {
      toast.error("Selecione uma transportadora no topo para cadastrar um motorista.");
      return;
    }
    setNome("");
    setEmail("");
    setCpf("");
    setCnh("");
    setRg("");
    setMatricula("");
    setTelefone("");
    setSenha("");
    setVeiculoId("");
    setCreateOpen(true);
  };

  const openEdit = (m: Usuario) => {
    setEditing(m);
    setNome(m.nome);
    setEmail(m.email);
    setCpf(m.cpf ? maskCpf(m.cpf) : "");
    setCnh(m.cnh || "");
    setRg(m.rg || "");
    setMatricula(m.matricula || "");
    setTelefone(m.telefone ? maskPhone(m.telefone) : "");
    setVeiculoId(typeof m.veiculo_id === "object" && m.veiculo_id ? m.veiculo_id._id : (m.veiculo_id || ""));
  };

  const createMutation = useMutation({
    mutationFn: () => {
      if (!isValidCpf(cpf)) {
        throw new Error("CPF inválido.");
      }
      if (senha.trim() && !STRONG_PASSWORD_REGEX.test(senha)) {
        throw new Error(STRONG_PASSWORD_HINT);
      }
      return apiClient.post<Usuario>(`empresas/${activeEmpresaId}/motoristas`, {
        nome: nome.trim(),
        email: email.trim().toLowerCase(),
        cpf: onlyDigits(cpf),
        ...(onlyDigits(cnh) ? { cnh: onlyDigits(cnh) } : {}),
        ...(rg.trim() ? { rg: rg.trim() } : {}),
        ...(matricula.trim() ? { matricula: matricula.trim() } : {}),
        ...(onlyDigits(telefone) ? { telefone: onlyDigits(telefone) } : {}),
        ...(senha.trim() ? { senha } : {}),
        ...(veiculoId ? { veiculo_id: veiculoId } : {}),
      });
    },
    onSuccess: () => {
      toast.success("Motorista cadastrado e e-mail de boas-vindas disparado!");
      setCreateOpen(false);
      invalidateAll();
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Erro ao cadastrar motorista."),
  });

  const linkMutation = useMutation({
    mutationFn: () => {
      const raw = linkEmailOrCpf.trim();
      const isEmail = raw.includes("@");
      return apiClient.post(`empresas/${activeEmpresaId}/motoristas/vincular`, {
        ...(isEmail ? { email: raw.toLowerCase() } : { cpf: onlyDigits(raw) }),
        ...(linkVeiculoId ? { veiculo_id: linkVeiculoId } : {}),
      });
    },
    onSuccess: () => {
      toast.success("Motorista vinculado à transportadora!");
      setLinkOpen(false);
      setLinkEmailOrCpf("");
      setLinkVeiculoId("");
      invalidateAll();
    },
    onError: (err) => toast.error(err instanceof ApiClientError ? err.message : "Erro ao vincular motorista."),
  });

  const editMutation = useMutation({
    mutationFn: () => {
      if (cpf.trim() && !isValidCpf(cpf)) {
        throw new Error("CPF inválido.");
      }
      return apiClient.patch(`usuarios/${editing!._id}`, {
        nome: nome.trim(),
        ...(cpf.trim() ? { cpf: onlyDigits(cpf) } : {}),
        ...(cnh.trim() ? { cnh: onlyDigits(cnh) } : {}),
        rg: rg.trim(),
        matricula: matricula.trim(),
        telefone: onlyDigits(telefone),
        veiculo_id: veiculoId || null,
      });
    },
    onSuccess: () => {
      toast.success("Dados do motorista atualizados!");
      setEditing(null);
      invalidateAll();
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Erro ao atualizar motorista."),
  });

  const toggleStatusMutation = useMutation({
    mutationFn: ({ id, nextStatus }: { id: string; nextStatus: "ativo" | "inativo" }) =>
      apiClient.patch(`usuarios/${id}/status`, { status: nextStatus }),
    onSuccess: () => {
      toast.success("Status do motorista atualizado (tokens revogados se inativado).");
      invalidateAll();
    },
    onError: (err) => toast.error(err instanceof ApiClientError ? err.message : "Erro ao alterar status."),
  });

  const unlinkMutation = useMutation({
    mutationFn: (motoristaId: string) =>
      apiClient.delete(`empresas/${activeEmpresaId}/motoristas/${motoristaId}`),
    onSuccess: () => {
      toast.success("Motorista desvinculado da empresa.");
      invalidateAll();
    },
    onError: (err) => toast.error(err instanceof ApiClientError ? err.message : "Erro ao desvincular."),
  });

  const docs = motoristasQuery.data?.docs ?? [];
  const totalDocs = motoristasQuery.data?.totalDocs ?? 0;

  const driverSummary = React.useMemo(() => {
    const ativos = docs.filter((m) => m.status === "ativo").length;
    const comVeiculo = docs.filter((m) => Boolean(m.veiculo_id)).length;
    const semVeiculo = docs.length - comVeiculo;
    return { ativos, comVeiculo, semVeiculo };
  }, [docs]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Motoristas & Condutores"
        description="Pré-cadastre ou vincule motoristas existentes, atribua caminhões e controle o acesso ao app mobile."
        actions={
          <>
            {activeEmpresaId && (
              <Button size="sm" variant="outline" onClick={() => setLinkOpen(true)}>
                <Link2 className="h-3.5 w-3.5" /> Vincular Existente
              </Button>
            )}
            <Button size="sm" onClick={openCreate}>
              <Plus className="h-3.5 w-3.5" /> Novo Motorista
            </Button>
          </>
        }
      />

      <StatStrip
        items={[
          { label: "Total de Motoristas", value: totalDocs, icon: Users, tone: "brand" },
          {
            label: "Ativos",
            value: driverSummary.ativos,
            hint: "nesta página",
            icon: CheckCircle2,
            tone: "emerald",
          },
          {
            label: "Com Veículo",
            value: driverSummary.comVeiculo,
            icon: Truck,
            tone: "sky",
          },
          {
            label: "Sem Caminhão",
            value: driverSummary.semVeiculo,
            icon: AlertTriangle,
            tone: driverSummary.semVeiculo > 0 ? "amber" : "emerald",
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
              placeholder="Buscar por nome, e-mail, CPF, CNH ou telefone..."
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

      {motoristasQuery.isError && (
        <QueryErrorCard
          error={motoristasQuery.error}
          title="Erro ao carregar motoristas"
          onRetry={() => void motoristasQuery.refetch()}
          isRetrying={motoristasQuery.isFetching}
        />
      )}

      <Card>
        <CardContent className="pt-5">
          {motoristasQuery.isLoading ? (
            <div className="space-y-2.5">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-14 w-full rounded-xl" />
              ))}
            </div>
          ) : docs.length === 0 ? (
            <EmptyState
              icon={Users}
              title="Nenhum motorista encontrado"
              description="Cadastre novos condutores ou vincule um motorista já existente na plataforma."
              action={
                <Button size="sm" onClick={openCreate}>
                  <Plus className="h-3.5 w-3.5" /> Novo Motorista
                </Button>
              }
            />
          ) : (
            <>
              {/* Mobile Card View (< md) */}
              <div className="space-y-3 md:hidden">
                {docs.map((m) => {
                  const veic = typeof m.veiculo_id === "object" && m.veiculo_id ? m.veiculo_id : null;
                  return (
                    <div key={m._id} className="space-y-2.5 rounded-xl border bg-background/50 p-3.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <UserAvatar src={m.foto_perfil} name={m.nome} />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-foreground">{m.nome}</p>
                            <p className="truncate text-xs text-muted-foreground">{m.email}</p>
                          </div>
                        </div>
                        <Badge variant={m.status === "ativo" ? "success" : "destructive"} className="text-[11px]">
                          {m.status === "ativo" ? "Ativo" : "Inativo"}
                        </Badge>
                      </div>
                      <div className="flex items-center justify-between gap-2 border-t border-border/60 pt-2.5">
                        {veic ? (
                          <MercosulPlate plate={veic.placa} size="sm" />
                        ) : (
                          <Badge variant="warning" className="text-[11px]">
                            Sem caminhão
                          </Badge>
                        )}
                        <Button size="sm" variant="outline" className="h-7.5 px-2.5 text-xs" onClick={() => openEdit(m)}>
                          <Edit3 className="h-3.5 w-3.5" /> Editar
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop Table View (>= md) */}
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b bg-muted/40 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      <th className="rounded-l-lg py-2.5 pl-3 pr-3">Motorista</th>
                      <th className="py-2.5 pr-3">Documentos &amp; Contato</th>
                      <th className="py-2.5 pr-3">Veículo Vinculado</th>
                      <th className="py-2.5 pr-3">Status</th>
                      <th className="rounded-r-lg py-2.5 pr-3 text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {docs.map((m) => {
                      const veic = typeof m.veiculo_id === "object" && m.veiculo_id ? m.veiculo_id : null;
                      return (
                        <tr key={m._id} className="transition-colors hover:bg-muted/35">
                          <td className="py-3.5 pl-3 pr-3">
                            <div className="flex items-center gap-3">
                              <UserAvatar src={m.foto_perfil} name={m.nome} />
                              <div className="min-w-0">
                                <p className="truncate font-semibold text-foreground">{m.nome}</p>
                                <p className="truncate text-xs text-muted-foreground">{m.email}</p>
                              </div>
                            </div>
                          </td>
                          <td className="py-3.5 pr-3 text-xs text-muted-foreground">
                            <div className="font-mono text-foreground/90">CPF: {formatCpf(m.cpf)}</div>
                            <div className="mt-0.5 font-mono text-[11px]">
                              CNH: {m.cnh || "—"} • {formatPhone(m.telefone)}
                            </div>
                          </td>
                          <td className="py-3.5 pr-3">
                            {veic ? (
                              <div className="flex items-center gap-2">
                                <MercosulPlate plate={veic.placa} size="sm" />
                                <span className="max-w-[140px] truncate text-xs font-medium text-muted-foreground">
                                  {veic.modelo}
                                </span>
                              </div>
                            ) : (
                              <Badge variant="warning" className="text-[11px]">
                                Sem caminhão
                              </Badge>
                            )}
                          </td>
                          <td className="py-3.5 pr-3">
                            <Badge variant={m.status === "ativo" ? "success" : "destructive"} className="text-[11px]">
                              {m.status === "ativo" ? "Ativo" : "Inativo"}
                            </Badge>
                          </td>
                          <td className="py-3.5 pr-2 text-right">
                            <div className="inline-flex items-center gap-1">
                              <Button size="icon" variant="ghost" className="h-8 w-8" title="Editar" onClick={() => openEdit(m)}>
                                <Edit3 className="h-4 w-4" />
                              </Button>
                              <Button
                                size="icon"
                                variant="ghost"
                                className="h-8 w-8"
                                title={m.status === "ativo" ? "Inativar conta" : "Ativar conta"}
                                onClick={() =>
                                  toggleStatusMutation.mutate({
                                    id: m._id,
                                    nextStatus: m.status === "ativo" ? "inativo" : "ativo",
                                  })
                                }
                              >
                                <Power className={`h-4 w-4 ${m.status === "ativo" ? "text-amber-500" : "text-emerald-500"}`} />
                              </Button>
                              {activeEmpresaId && (
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  className="h-8 w-8 text-rose-500 hover:bg-rose-500/10 hover:text-rose-600"
                                  title="Desvincular da transportadora"
                                  onClick={async () => {
                                    if (
                                      await confirm({
                                        title: "Desvincular motorista",
                                        description: `Desvincular ${m.nome} desta transportadora? O histórico de viagens anteriores será preservado.`,
                                        variant: "destructive",
                                        confirmLabel: "Desvincular",
                                      })
                                    ) {
                                      unlinkMutation.mutate(m._id);
                                    }
                                  }}
                                >
                                  <Unlink className="h-4 w-4" />
                                </Button>
                              )}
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

      {/* Modal Cadastrar Novo Motorista */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Cadastrar Novo Motorista</DialogTitle>
            <DialogDescription>
              O motorista receberá o e-mail de boas-vindas e já poderá acessar o app mobile RotaRDV.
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
              <div className="space-y-1 sm:col-span-2">
                <label className="font-medium text-muted-foreground">Nome Completo *</label>
                <Input required value={nome} onChange={(e) => setNome(e.target.value)} />
              </div>
              <div className="space-y-1 sm:col-span-2">
                <label className="font-medium text-muted-foreground">E-mail de Acesso (App Mobile) *</label>
                <Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="font-mono" />
              </div>
              <div className="space-y-1">
                <label className="font-medium text-muted-foreground">CPF *</label>
                <Input required value={cpf} onChange={(e) => setCpf(maskCpf(e.target.value))} placeholder="000.000.000-00" className="font-mono" />
              </div>
              <div className="space-y-1">
                <label className="font-medium text-muted-foreground">CNH (11 dígitos)</label>
                <Input value={cnh} onChange={(e) => setCnh(onlyDigits(e.target.value).slice(0, 11))} className="font-mono" />
              </div>
              <div className="space-y-1">
                <label className="font-medium text-muted-foreground">RG (RDV Legal)</label>
                <Input value={rg} onChange={(e) => setRg(e.target.value)} placeholder="Ex: 1354390" className="font-mono" />
              </div>
              <div className="space-y-1">
                <label className="font-medium text-muted-foreground">Matrícula</label>
                <Input value={matricula} onChange={(e) => setMatricula(e.target.value)} placeholder="Opcional" className="font-mono" />
              </div>
              <div className="space-y-1">
                <label className="font-medium text-muted-foreground">Telefone</label>
                <Input value={telefone} onChange={(e) => setTelefone(maskPhone(e.target.value))} className="font-mono" />
              </div>
              <div className="space-y-1">
                <label className="font-medium text-muted-foreground">Veículo Atribuído</label>
                <SelectField value={veiculoId} onChange={(e) => setVeiculoId(e.target.value)}>
                  <option value="">Sem veículo no momento</option>
                  {(veiculosQuery.data?.docs ?? []).map((v) => (
                    <option key={v._id} value={v._id}>
                      {v.placa} — {v.modelo}
                    </option>
                  ))}
                </SelectField>
              </div>
              <div className="space-y-1 sm:col-span-2">
                <label className="font-medium text-muted-foreground">Senha Inicial (opcional — se vazio, gera segura aleatória)</label>
                <Input type="password" value={senha} onChange={(e) => setSenha(e.target.value)} placeholder="Opcional (ou use Google/Esqueci senha no app)" />
                <p className="text-[11px] text-muted-foreground">{STRONG_PASSWORD_HINT}</p>
              </div>
            </div>
            <DialogFooter>
              <Button type="button" size="sm" variant="outline" onClick={() => setCreateOpen(false)}>
                Cancelar
              </Button>
              <Button type="submit" size="sm" disabled={createMutation.isPending}>
                {createMutation.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Cadastrar Motorista
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal Vincular Motorista Existente */}
      <Dialog open={linkOpen} onOpenChange={setLinkOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Vincular Motorista Existente</DialogTitle>
            <DialogDescription>
              Reincorpore um motorista já cadastrado na plataforma (sem vínculo atual) pelo e-mail ou CPF.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              linkMutation.mutate();
            }}
            className="space-y-3 text-xs"
          >
            <div className="space-y-1">
              <label className="font-medium text-muted-foreground">E-mail ou CPF do Motorista *</label>
              <Input
                required
                value={linkEmailOrCpf}
                onChange={(e) => setLinkEmailOrCpf(e.target.value)}
                placeholder="motorista@email.com ou 000.000.000-00"
                className="font-mono"
              />
            </div>
            <div className="space-y-1">
              <label className="font-medium text-muted-foreground">Atribuir Veículo (opcional)</label>
              <SelectField value={linkVeiculoId} onChange={(e) => setLinkVeiculoId(e.target.value)}>
                <option value="">Manter atual / Sem veículo</option>
                {(veiculosQuery.data?.docs ?? []).map((v) => (
                  <option key={v._id} value={v._id}>
                    {v.placa} — {v.modelo}
                  </option>
                ))}
              </SelectField>
            </div>
            <DialogFooter>
              <Button type="button" size="sm" variant="outline" onClick={() => setLinkOpen(false)}>
                Cancelar
              </Button>
              <Button type="submit" size="sm" disabled={linkMutation.isPending}>
                {linkMutation.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Vincular
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal Editar Motorista */}
      <Dialog open={Boolean(editing)} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Editar Motorista</DialogTitle>
            <DialogDescription>{editing?.email}</DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              editMutation.mutate();
            }}
            className="space-y-3 text-xs"
          >
            <div className="space-y-1">
              <label className="font-medium text-muted-foreground">Nome Completo *</label>
              <Input required value={nome} onChange={(e) => setNome(e.target.value)} />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <label className="font-medium text-muted-foreground">CPF</label>
                <Input value={cpf} onChange={(e) => setCpf(maskCpf(e.target.value))} className="font-mono" />
              </div>
              <div className="space-y-1">
                <label className="font-medium text-muted-foreground">CNH</label>
                <Input value={cnh} onChange={(e) => setCnh(onlyDigits(e.target.value).slice(0, 11))} className="font-mono" />
              </div>
              <div className="space-y-1">
                <label className="font-medium text-muted-foreground">RG (RDV Legal)</label>
                <Input value={rg} onChange={(e) => setRg(e.target.value)} className="font-mono" />
              </div>
              <div className="space-y-1">
                <label className="font-medium text-muted-foreground">Matrícula</label>
                <Input value={matricula} onChange={(e) => setMatricula(e.target.value)} className="font-mono" />
              </div>
            </div>
            <div className="space-y-1">
              <label className="font-medium text-muted-foreground">Telefone</label>
              <Input value={telefone} onChange={(e) => setTelefone(maskPhone(e.target.value))} className="font-mono" />
            </div>
            <div className="space-y-1">
              <label className="font-medium text-muted-foreground">Veículo Vinculado</label>
              <SelectField value={veiculoId} onChange={(e) => setVeiculoId(e.target.value)}>
                <option value="">Sem veículo</option>
                {(veiculosQuery.data?.docs ?? []).map((v) => (
                  <option key={v._id} value={v._id}>
                    {v.placa} — {v.modelo}
                  </option>
                ))}
              </SelectField>
            </div>
            <DialogFooter>
              <Button type="button" size="sm" variant="outline" onClick={() => setEditing(null)}>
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
    </div>
  );
}
