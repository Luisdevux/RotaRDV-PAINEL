"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSession } from "next-auth/react";
import {
  Building2,
  Check,
  Edit3,
  GitBranch,
  Loader2,
  Plus,
  Power,
  Search,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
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
  cleanCnpj,
  formatCnpj,
  formatPhone,
  isValidCnpj,
  maskCep,
  maskCnpj,
  maskPhone,
  onlyDigits,
} from "@/core/utils/masks";
import { lookupViaCep } from "@/core/utils/viacep";
import type { Empresa, PaginatedResponse } from "@/types/domain";

export default function EmpresasPage() {
  const { data: session } = useSession();
  const qc = useQueryClient();
  const confirm = useConfirm();
  const { activeEmpresaId, setActiveEmpresaId, setIncluirFiliais, refreshTenants } = useTenant();
  const isSuperAdmin = session?.user?.role === "superAdmin";

  const [busca, setBusca] = React.useState("");
  const debouncedBusca = useDebounce(busca, 300);
  const [status, setStatus] = React.useState("");

  // Modal Criar Matriz / Filial / Editar
  const [modalMode, setModalMode] = React.useState<"matriz" | "filial" | "edit" | null>(null);
  const [editing, setEditing] = React.useState<Empresa | null>(null);
  const [matrizTargetId, setMatrizTargetId] = React.useState<string>("");
  const [nomeEmpresa, setNomeEmpresa] = React.useState("");
  const [cnpj, setCnpj] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [telefone, setTelefone] = React.useState("");
  const [cep, setCep] = React.useState("");
  const [logradouro, setLogradouro] = React.useState("");
  const [numero, setNumero] = React.useState("");
  const [bairro, setBairro] = React.useState("");
  const [cidade, setCidade] = React.useState("");
  const [estado, setEstado] = React.useState("");
  const [cepLoading, setCepLoading] = React.useState(false);

  const listParams = React.useMemo(
    () => ({
      todos: true,
      busca: debouncedBusca || undefined,
      status: status || undefined,
    }),
    [debouncedBusca, status],
  );

  const empresasQuery = useQuery({
    queryKey: queryKeys.empresas.list(listParams),
    queryFn: () => apiClient.get<PaginatedResponse<Empresa>>("empresas", listParams),
  });

  // Organiza hierarquicamente Matriz -> Filiais sem perder filiais órfãs quando filtrado!
  const hierarchy = React.useMemo(() => {
    const docs = empresasQuery.data?.docs ?? [];
    const byId = new Map(docs.map((e) => [e._id, e]));
    const childrenMap = new Map<string, Empresa[]>();
    const roots: Empresa[] = [];

    for (const emp of docs) {
      const mId = typeof emp.matriz_id === "object" && emp.matriz_id ? emp.matriz_id._id : emp.matriz_id;
      if (mId && byId.has(mId)) {
        const arr = childrenMap.get(mId) ?? [];
        arr.push(emp);
        childrenMap.set(mId, arr);
      } else {
        roots.push(emp);
      }
    }
    return { roots, childrenMap };
  }, [empresasQuery.data]);

  const resetForm = () => {
    setEditing(null);
    setMatrizTargetId("");
    setNomeEmpresa("");
    setCnpj("");
    setEmail("");
    setTelefone("");
    setCep("");
    setLogradouro("");
    setNumero("");
    setBairro("");
    setCidade("");
    setEstado("");
  };

  const openCreateMatriz = () => {
    resetForm();
    setModalMode("matriz");
  };

  const openCreateFilial = (matrizId?: string) => {
    resetForm();
    setMatrizTargetId(matrizId || session?.user?.empresa_id || "");
    setModalMode("filial");
  };

  const openEdit = (emp: Empresa) => {
    setEditing(emp);
    setNomeEmpresa(emp.nome_empresa);
    setCnpj(formatCnpj(emp.cnpj));
    setEmail(emp.email);
    setTelefone(emp.telefone ? maskPhone(emp.telefone) : "");
    setCep(emp.endereco?.cep ? maskCep(emp.endereco.cep) : "");
    setLogradouro(emp.endereco?.logradouro ?? "");
    setNumero(emp.endereco?.numero ?? "");
    setBairro(emp.endereco?.bairro ?? "");
    setCidade(emp.endereco?.cidade ?? "");
    setEstado(emp.endereco?.estado ?? "");
    setModalMode("edit");
  };

  const handleCepLookup = async () => {
    setCepLoading(true);
    const addr = await lookupViaCep(cep);
    setCepLoading(false);
    if (!addr) {
      toast.error("CEP não encontrado.");
      return;
    }
    setLogradouro(addr.logradouro);
    setBairro(addr.bairro);
    setCidade(addr.cidade);
    setEstado(addr.estado);
  };

  const invalidateAll = async () => {
    await refreshTenants();
    await qc.invalidateQueries({ queryKey: ["analytics"] });
  };

  const saveMutation = useMutation({
    mutationFn: () => {
      if (!isValidCnpj(cnpj)) throw new Error("CNPJ inválido.");
      const endereco =
        cep || logradouro || cidade
          ? {
              cep: onlyDigits(cep),
              logradouro: logradouro.trim(),
              numero: numero.trim(),
              bairro: bairro.trim(),
              cidade: cidade.trim(),
              estado: estado.trim().toUpperCase(),
            }
          : undefined;

      if (modalMode === "edit" && editing) {
        return apiClient.patch(`empresas/${editing._id}`, {
          nome_empresa: nomeEmpresa.trim(),
          cnpj: cleanCnpj(cnpj),
          email: email.trim().toLowerCase(),
          telefone: onlyDigits(telefone),
          ...(endereco ? { endereco } : {}),
        });
      }

      if (modalMode === "filial") {
        return apiClient.post("empresas/filial", {
          nome_empresa: nomeEmpresa.trim(),
          cnpj: cleanCnpj(cnpj),
          email: email.trim().toLowerCase(),
          telefone: onlyDigits(telefone),
          ...(matrizTargetId ? { matriz_id: matrizTargetId } : {}),
          ...(endereco ? { endereco } : {}),
        });
      }

      return apiClient.post("empresas", {
        nome_empresa: nomeEmpresa.trim(),
        cnpj: cleanCnpj(cnpj),
        email: email.trim().toLowerCase(),
        telefone: onlyDigits(telefone),
        ...(endereco ? { endereco } : {}),
      });
    },
    onSuccess: async () => {
      toast.success(
        modalMode === "edit"
          ? "Dados da unidade atualizados!"
          : modalMode === "filial"
            ? "Filial cadastrada com sucesso!"
            : "Transportadora cadastrada!",
      );
      setModalMode(null);
      await invalidateAll();
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Erro ao salvar empresa."),
  });

  const toggleStatusMutation = useMutation({
    mutationFn: ({ id, nextStatus }: { id: string; nextStatus: "ativo" | "inativo" }) =>
      apiClient.patch(`empresas/${id}/status`, { status: nextStatus }),
    onSuccess: async () => {
      toast.success("Status da empresa atualizado.");
      await invalidateAll();
    },
    onError: (err) => toast.error(err instanceof ApiClientError ? err.message : "Erro ao alterar status."),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiClient.delete(`empresas/${id}`),
    onSuccess: async () => {
      toast.success("Empresa removida.");
      await invalidateAll();
    },
    onError: (err) => toast.error(err instanceof ApiClientError ? err.message : "Erro ao excluir empresa."),
  });

  const renderRow = (emp: Empresa, isBranch = false) => {
    const isActive = activeEmpresaId === emp._id;
    return (
      <tr key={emp._id} className="transition-colors hover:bg-muted/35">
        <td className="py-3.5 pl-3 pr-3">
          <div className={`flex items-center gap-3 ${isBranch ? "pl-7" : ""}`}>
            <div
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                isBranch
                  ? "bg-muted text-muted-foreground"
                  : "bg-orange-500/12 text-orange-600 dark:bg-orange-500/15 dark:text-orange-400"
              }`}
            >
              {isBranch ? <GitBranch className="h-4 w-4" /> : <Building2 className="h-4 w-4" />}
            </div>
            <div className="min-w-0 max-w-[260px]">
              <div className="flex items-center gap-1.5">
                <span className="truncate text-[13px] font-semibold text-foreground" title={emp.nome_empresa}>
                  {emp.nome_empresa}
                </span>
                <Badge variant={emp.matriz_id ? "outline" : "brand"} className="shrink-0 text-[10px]">
                  {emp.matriz_id ? "Filial" : "Matriz"}
                </Badge>
              </div>
              <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">{formatCnpj(emp.cnpj)}</p>
            </div>
          </div>
        </td>
        <td className="py-3 pr-2 text-xs text-muted-foreground">
          <div className="max-w-[185px] truncate text-foreground/90" title={emp.email}>{emp.email}</div>
          <div className="mt-0.5 font-mono text-[11px]">{formatPhone(emp.telefone)}</div>
        </td>
        <td className="whitespace-nowrap py-3 pr-2 text-xs text-muted-foreground">
          {emp.endereco?.cidade ? `${emp.endereco.cidade}/${emp.endereco.estado || "--"}` : "—"}
        </td>
        <td className="whitespace-nowrap py-3 pr-2">
          <div className="flex items-center gap-1.5">
            <Badge variant={emp.status === "ativo" ? "success" : "destructive"} className="text-[11px]">
              {emp.status === "ativo" ? "Ativa" : "Inativa"}
            </Badge>
            {isActive && (
              <Badge variant="info" className="text-[10px]">
                Em foco
              </Badge>
            )}
          </div>
        </td>
        <td className="whitespace-nowrap py-3 pr-2 text-right">
          <div className="inline-flex items-center gap-0.5">
            {!isActive && (
              <Button
                size="sm"
                variant="outline"
                className="h-7 px-2 text-[11px]"
                onClick={() => {
                  setIncluirFiliais(false);
                  setActiveEmpresaId(emp._id);
                  toast.success(`Unidade ativa alterada para ${emp.nome_empresa}.`);
                }}
              >
                <Check className="h-3 w-3" /> Selecionar
              </Button>
            )}
            {!emp.matriz_id && (
              <Button
                size="icon"
                variant="ghost"
                className="h-7 w-7 text-primary"
                title="Adicionar filial a esta matriz"
                onClick={() => openCreateFilial(emp._id)}
              >
                <GitBranch className="h-3.5 w-3.5" />
              </Button>
            )}
            <Button size="icon" variant="ghost" className="h-7 w-7" title="Editar" onClick={() => openEdit(emp)}>
              <Edit3 className="h-3.5 w-3.5" />
            </Button>
            {isSuperAdmin && (
              <>
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-7 w-7"
                  title={emp.status === "ativo" ? "Inativar" : "Ativar"}
                  onClick={() =>
                    toggleStatusMutation.mutate({
                      id: emp._id,
                      nextStatus: emp.status === "ativo" ? "inativo" : "ativo",
                    })
                  }
                >
                  <Power className={`h-3.5 w-3.5 ${emp.status === "ativo" ? "text-amber-500" : "text-emerald-500"}`} />
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-7 w-7 text-rose-500 hover:bg-rose-500/10 hover:text-rose-600"
                  title="Excluir empresa"
                  onClick={async () => {
                    if (
                      await confirm({
                        title: "Excluir transportadora",
                        description: `Excluir permanentemente "${emp.nome_empresa}"? A exclusão só é permitida se não houver motoristas nem veículos vinculados.`,
                        variant: "destructive",
                        confirmLabel: "Excluir Empresa",
                        requireTypedText: "EXCLUIR",
                      })
                    ) {
                      deleteMutation.mutate(emp._id);
                    }
                  }}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </>
            )}
          </div>
        </td>
      </tr>
    );
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Empresas & Filiais"
        description="Gerencie a hierarquia Matriz → Filiais, alterne a unidade em foco e mantenha dados cadastrais atualizados."
        actions={
          <>
            <Button size="sm" variant="outline" onClick={() => openCreateFilial()}>
              <GitBranch className="h-3.5 w-3.5" /> Nova Filial
            </Button>
            {isSuperAdmin && (
              <Button size="sm" onClick={openCreateMatriz}>
                <Plus className="h-3.5 w-3.5" /> Nova Transportadora
              </Button>
            )}
          </>
        }
      />

      <Card>
        <CardContent className="flex flex-wrap items-center gap-2.5 pt-5">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar por razão social, CNPJ, e-mail ou cidade/UF..."
              className="h-9 pl-9 text-xs"
            />
          </div>
          <SelectField value={status} onChange={(e) => setStatus(e.target.value)} className="h-9 w-44 text-xs">
            <option value="">Todos os status</option>
            <option value="ativo">Ativas</option>
            <option value="inativo">Inativas</option>
          </SelectField>
        </CardContent>
      </Card>

      {empresasQuery.isError && (
        <QueryErrorCard
          error={empresasQuery.error}
          title="Erro ao carregar empresas"
          onRetry={() => void empresasQuery.refetch()}
          isRetrying={empresasQuery.isFetching}
        />
      )}

      <Card>
        <CardContent className="pt-5">
          {empresasQuery.isLoading ? (
            <div className="space-y-2.5">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-14 w-full rounded-xl" />
              ))}
            </div>
          ) : hierarchy.roots.length === 0 ? (
            <EmptyState icon={Building2} title="Nenhuma empresa encontrada" />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b bg-muted/40 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    <th className="rounded-l-lg py-2.5 pl-3 pr-3">Unidade / CNPJ</th>
                    <th className="py-2.5 pr-3">Contato</th>
                    <th className="py-2.5 pr-3">Cidade / UF</th>
                    <th className="py-2.5 pr-3">Status</th>
                    <th className="rounded-r-lg py-2.5 pr-3 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {hierarchy.roots.map((root) => (
                    <React.Fragment key={root._id}>
                      {renderRow(root, false)}
                      {(hierarchy.childrenMap.get(root._id) ?? []).map((child) => renderRow(child, true))}
                    </React.Fragment>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Modal Criar / Editar */}
      <Dialog open={modalMode !== null} onOpenChange={(open) => !open && setModalMode(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {modalMode === "edit"
                ? `Editar ${editing?.nome_empresa}`
                : modalMode === "filial"
                  ? "Cadastrar Nova Filial"
                  : "Cadastrar Nova Transportadora"}
            </DialogTitle>
            <DialogDescription>
              Suporte completo ao CNPJ numérico tradicional e alfanumérico (IN RFB 2.229/2024).
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              saveMutation.mutate();
            }}
            className="space-y-3 text-xs"
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1 sm:col-span-2">
                <label className="font-medium text-muted-foreground">Razão Social *</label>
                <Input required value={nomeEmpresa} onChange={(e) => setNomeEmpresa(e.target.value)} />
              </div>
              <div className="space-y-1">
                <label className="font-medium text-muted-foreground">CNPJ *</label>
                <Input required value={cnpj} onChange={(e) => setCnpj(maskCnpj(e.target.value))} className="font-mono" />
              </div>
              <div className="space-y-1">
                <label className="font-medium text-muted-foreground">Telefone</label>
                <Input value={telefone} onChange={(e) => setTelefone(maskPhone(e.target.value))} className="font-mono" />
              </div>
              <div className="space-y-1 sm:col-span-2">
                <label className="font-medium text-muted-foreground">E-mail Institucional *</label>
                <Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="font-mono" />
              </div>
            </div>

            <div className="grid gap-2 rounded-lg border bg-muted/20 p-3 sm:grid-cols-6">
              <div className="flex gap-1.5 sm:col-span-3">
                <Input
                  value={cep}
                  onChange={(e) => setCep(maskCep(e.target.value))}
                  placeholder="CEP"
                  className="h-8 font-mono text-xs"
                />
                <Button type="button" size="sm" variant="outline" onClick={() => void handleCepLookup()} disabled={cepLoading}>
                  {cepLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Search className="h-3.5 w-3.5" />}
                </Button>
              </div>
              <Input value={logradouro} onChange={(e) => setLogradouro(e.target.value)} placeholder="Logradouro" className="h-8 text-xs sm:col-span-3" />
              <Input value={numero} onChange={(e) => setNumero(e.target.value)} placeholder="Nº" className="h-8 text-xs sm:col-span-1" />
              <Input value={bairro} onChange={(e) => setBairro(e.target.value)} placeholder="Bairro" className="h-8 text-xs sm:col-span-2" />
              <Input value={cidade} onChange={(e) => setCidade(e.target.value)} placeholder="Cidade" className="h-8 text-xs sm:col-span-2" />
              <Input value={estado} onChange={(e) => setEstado(e.target.value.toUpperCase().slice(0, 2))} placeholder="UF" className="h-8 font-mono text-xs uppercase sm:col-span-1" />
            </div>

            <DialogFooter>
              <Button type="button" size="sm" variant="outline" onClick={() => setModalMode(null)}>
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
