"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSession } from "next-auth/react";
import { Edit3, Loader2, Plus, Power, Search, ShieldCheck, Trash2 } from "lucide-react";
import { toast } from "sonner";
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
import { ROLE_LABELS } from "@/core/utils/format";
import {
  formatCpf,
  isValidCpf,
  maskCpf,
  maskPhone,
  onlyDigits,
  STRONG_PASSWORD_HINT,
  STRONG_PASSWORD_REGEX,
} from "@/core/utils/masks";
import type { PaginatedResponse, UserRole, Usuario } from "@/types/domain";

export default function EquipePage() {
  const { data: session } = useSession();
  const qc = useQueryClient();
  const confirm = useConfirm();
  const { activeEmpresaId, incluirFiliais, isReady } = useTenant();
  const currentUser = session?.user;
  const canManageTeam = currentUser?.role === "admin" || currentUser?.role === "superAdmin";

  const [busca, setBusca] = React.useState("");
  const debouncedBusca = useDebounce(busca, 300);
  const [roleFilter, setRoleFilter] = React.useState("admin,gestor");
  const [statusFilter, setStatusFilter] = React.useState("");
  const [page, setPage] = React.useState(1);
  const [limite, setLimite] = React.useState(10);

  // Modal Criar / Editar
  const [modalOpen, setModalOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<Usuario | null>(null);
  const [nome, setNome] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [cpf, setCpf] = React.useState("");
  const [telefone, setTelefone] = React.useState("");
  const [cargo, setCargo] = React.useState("");
  const [role, setRole] = React.useState<UserRole>("gestor");
  const [senha, setSenha] = React.useState("");

  React.useEffect(() => {
    setPage(1);
  }, [debouncedBusca, roleFilter, statusFilter, activeEmpresaId, incluirFiliais]);

  const listParams = React.useMemo(
    () => ({
      empresa_id: activeEmpresaId || undefined,
      incluir_filiais: incluirFiliais ? "true" : undefined,
      role: roleFilter,
      status: statusFilter || undefined,
      busca: debouncedBusca || undefined,
      page,
      limite,
    }),
    [activeEmpresaId, incluirFiliais, roleFilter, statusFilter, debouncedBusca, page, limite],
  );

  const equipeQuery = useQuery({
    queryKey: queryKeys.equipe.list(listParams),
    queryFn: () => apiClient.get<PaginatedResponse<Usuario>>("usuarios", listParams),
    enabled: isReady,
  });

  const openCreate = () => {
    setEditing(null);
    setNome("");
    setEmail("");
    setCpf("");
    setTelefone("");
    setCargo("Gestor de Frota");
    setRole("gestor");
    setSenha("");
    setModalOpen(true);
  };

  const openEdit = (u: Usuario) => {
    setEditing(u);
    setNome(u.nome);
    setEmail(u.email);
    setCpf(u.cpf ? maskCpf(u.cpf) : "");
    setTelefone(u.telefone ? maskPhone(u.telefone) : "");
    setCargo(u.empresa?.cargo ?? "");
    setRole(u.role);
    setSenha("");
    setModalOpen(true);
  };

  const invalidate = () => void qc.invalidateQueries({ queryKey: queryKeys.equipe.all });

  const saveMutation = useMutation({
    mutationFn: () => {
      if (cpf.trim() && !isValidCpf(cpf)) throw new Error("CPF inválido.");
      if (editing) {
        return apiClient.patch(`usuarios/${editing._id}`, {
          nome: nome.trim(),
          ...(cpf.trim() ? { cpf: onlyDigits(cpf) } : {}),
          telefone: onlyDigits(telefone),
          role,
          empresa: { ...editing.empresa, cargo: cargo.trim() },
        });
      }
      if (!isValidCpf(cpf)) throw new Error("CPF válido é obrigatório para novo membro.");
      if (!STRONG_PASSWORD_REGEX.test(senha)) throw new Error(STRONG_PASSWORD_HINT);
      return apiClient.post("usuarios", {
        nome: nome.trim(),
        email: email.trim().toLowerCase(),
        cpf: onlyDigits(cpf),
        telefone: onlyDigits(telefone),
        senha,
        role,
        isAdmin: role === "admin" || role === "superAdmin",
        ...(activeEmpresaId ? { empresa_id: activeEmpresaId } : {}),
        empresa: { cargo: cargo.trim() || (role === "admin" ? "Administrador" : "Gestor de Frota") },
      });
    },
    onSuccess: () => {
      toast.success(editing ? "Membro atualizado!" : "Membro adicionado à equipe administrativa!");
      setModalOpen(false);
      invalidate();
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Erro ao salvar membro."),
  });

  const toggleStatusMutation = useMutation({
    mutationFn: ({ id, nextStatus }: { id: string; nextStatus: "ativo" | "inativo" }) =>
      apiClient.patch(`usuarios/${id}/status`, { status: nextStatus }),
    onSuccess: () => {
      toast.success("Status atualizado.");
      invalidate();
    },
    onError: (err) => toast.error(err instanceof ApiClientError ? err.message : "Erro ao alterar status."),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiClient.delete(`usuarios/${id}`),
    onSuccess: () => {
      toast.success("Conta removida.");
      invalidate();
    },
    onError: (err) => toast.error(err instanceof ApiClientError ? err.message : "Erro ao excluir conta."),
  });

  const docs = equipeQuery.data?.docs ?? [];
  const totalDocs = equipeQuery.data?.totalDocs ?? 0;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Equipe Administrativa & Permissões"
        description="Gerencie administradores e gestores de frota com acesso ao painel web."
        actions={
          canManageTeam && (
            <Button size="sm" onClick={openCreate}>
              <Plus className="h-3.5 w-3.5" /> Novo Membro
            </Button>
          )
        }
      />

      <Card>
        <CardContent className="flex flex-wrap items-center gap-2.5 pt-5">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar por nome, e-mail, CPF ou cargo..."
              className="h-9 pl-9 text-xs"
            />
          </div>
          <SelectField value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)} className="h-9 w-48 text-xs">
            <option value="admin,gestor">Admins e Gestores</option>
            <option value="admin">Somente Admins</option>
            <option value="gestor">Somente Gestores</option>
            {currentUser?.role === "superAdmin" && <option value="superAdmin,admin,gestor">Incluir Super Admins</option>}
          </SelectField>
          <SelectField value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="h-9 w-40 text-xs">
            <option value="">Todos status</option>
            <option value="ativo">Ativos</option>
            <option value="inativo">Inativos</option>
          </SelectField>
        </CardContent>
      </Card>

      {equipeQuery.isError && (
        <QueryErrorCard
          error={equipeQuery.error}
          title="Erro ao carregar equipe"
          onRetry={() => void equipeQuery.refetch()}
          isRetrying={equipeQuery.isFetching}
        />
      )}

      <Card>
        <CardContent className="pt-5">
          {equipeQuery.isLoading ? (
            <div className="space-y-2.5">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-14 w-full rounded-xl" />
              ))}
            </div>
          ) : docs.length === 0 ? (
            <EmptyState icon={ShieldCheck} title="Nenhum membro administrativo encontrado" />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b bg-muted/40 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      <th className="rounded-l-lg py-2.5 pl-3 pr-3">Usuário</th>
                      <th className="py-2.5 pr-3">Cargo &amp; Perfil</th>
                      <th className="py-2.5 pr-3">CPF</th>
                      <th className="py-2.5 pr-3">Status</th>
                      {canManageTeam && <th className="rounded-r-lg py-2.5 pr-3 text-right">Ações</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {docs.map((u) => {
                      const isSelf = u._id === currentUser?.id;
                      return (
                        <tr key={u._id} className="transition-colors hover:bg-muted/35">
                          <td className="py-3.5 pl-3 pr-3">
                            <div className="flex items-center gap-3">
                              <UserAvatar src={u.foto_perfil} name={u.nome} />
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <span className="truncate font-semibold text-foreground">{u.nome}</span>
                                  {isSelf && (
                                    <Badge variant="brand" className="text-[10px]">
                                      Você
                                    </Badge>
                                  )}
                                </div>
                                <p className="truncate text-xs text-muted-foreground">{u.email}</p>
                              </div>
                            </div>
                          </td>
                          <td className="py-3.5 pr-3">
                            <Badge
                              variant={u.role === "superAdmin" ? "info" : u.role === "admin" ? "brand" : "secondary"}
                              className="text-[11px]"
                            >
                              {ROLE_LABELS[u.role]}
                            </Badge>
                            {u.empresa?.cargo && (
                              <div className="mt-1 text-xs text-muted-foreground">{u.empresa.cargo}</div>
                            )}
                          </td>
                          <td className="py-3.5 pr-3 font-mono text-xs text-muted-foreground">
                            {formatCpf(u.cpf)}
                          </td>
                          <td className="py-3.5 pr-3">
                            <Badge variant={u.status === "ativo" ? "success" : "destructive"} className="text-[11px]">
                              {u.status === "ativo" ? "Ativo" : "Inativo"}
                            </Badge>
                          </td>
                          {canManageTeam && (
                            <td className="py-3.5 pr-2 text-right">
                              <div className="inline-flex items-center gap-1">
                                <Button size="icon" variant="ghost" className="h-8 w-8" title="Editar" onClick={() => openEdit(u)}>
                                  <Edit3 className="h-4 w-4" />
                                </Button>
                                {!isSelf && (
                                  <>
                                    <Button
                                      size="icon"
                                      variant="ghost"
                                      className="h-8 w-8"
                                      title={u.status === "ativo" ? "Inativar" : "Ativar"}
                                      onClick={() =>
                                        toggleStatusMutation.mutate({
                                          id: u._id,
                                          nextStatus: u.status === "ativo" ? "inativo" : "ativo",
                                        })
                                      }
                                    >
                                      <Power className={`h-4 w-4 ${u.status === "ativo" ? "text-amber-500" : "text-emerald-500"}`} />
                                    </Button>
                                    <Button
                                      size="icon"
                                      variant="ghost"
                                      className="h-8 w-8 text-rose-500 hover:bg-rose-500/10 hover:text-rose-600"
                                      title="Excluir conta"
                                      onClick={async () => {
                                        if (
                                          await confirm({
                                            title: "Excluir membro da equipe",
                                            description: `Remover permanentemente a conta de ${u.nome} (${u.email})?`,
                                            variant: "destructive",
                                            confirmLabel: "Excluir",
                                          })
                                        ) {
                                          deleteMutation.mutate(u._id);
                                        }
                                      }}
                                    >
                                      <Trash2 className="h-4 w-4" />
                                    </Button>
                                  </>
                                )}
                              </div>
                            </td>
                          )}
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

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editing ? `Editar ${editing.nome}` : "Adicionar Membro à Equipe"}</DialogTitle>
            <DialogDescription>
              Gestores operam viagens, despesas, frota e motoristas; Administradores também gerenciam filiais e equipe.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              saveMutation.mutate();
            }}
            className="space-y-3 text-xs"
          >
            <div className="space-y-1">
              <label className="font-medium text-muted-foreground">Nome Completo *</label>
              <Input required value={nome} onChange={(e) => setNome(e.target.value)} />
            </div>
            {!editing && (
              <div className="space-y-1">
                <label className="font-medium text-muted-foreground">E-mail de Acesso *</label>
                <Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="font-mono" />
              </div>
            )}
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <label className="font-medium text-muted-foreground">CPF *</label>
                <Input required={!editing} value={cpf} onChange={(e) => setCpf(maskCpf(e.target.value))} className="font-mono" />
              </div>
              <div className="space-y-1">
                <label className="font-medium text-muted-foreground">Telefone</label>
                <Input value={telefone} onChange={(e) => setTelefone(maskPhone(e.target.value))} className="font-mono" />
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <label className="font-medium text-muted-foreground">Perfil de Acesso *</label>
                <SelectField value={role} onChange={(e) => setRole(e.target.value as UserRole)}>
                  <option value="gestor">Gestor de Frota</option>
                  <option value="admin">Administrador</option>
                  {currentUser?.role === "superAdmin" && <option value="superAdmin">Super Admin</option>}
                </SelectField>
              </div>
              <div className="space-y-1">
                <label className="font-medium text-muted-foreground">Cargo</label>
                <Input value={cargo} onChange={(e) => setCargo(e.target.value)} placeholder="Ex: Financeiro" />
              </div>
            </div>
            {!editing && (
              <div className="space-y-1">
                <label className="font-medium text-muted-foreground">Senha Inicial *</label>
                <Input type="password" required value={senha} onChange={(e) => setSenha(e.target.value)} />
                <p className="text-[11px] text-muted-foreground">{STRONG_PASSWORD_HINT}</p>
              </div>
            )}
            <DialogFooter>
              <Button type="button" size="sm" variant="outline" onClick={() => setModalOpen(false)}>
                Cancelar
              </Button>
              <Button type="submit" size="sm" disabled={saveMutation.isPending}>
                {saveMutation.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Salvar
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
