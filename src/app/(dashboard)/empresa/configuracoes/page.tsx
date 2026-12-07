"use client";

import * as React from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useSession } from "next-auth/react";
import { Building2, Loader2, Save, Search, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { QueryErrorCard } from "@/components/ui/query-error-card";
import { Skeleton } from "@/components/ui/skeleton";
import { apiClient, ApiClientError } from "@/core/api/api-client";
import { useConfirm } from "@/core/providers/ConfirmProvider";
import { useTenant } from "@/core/providers/TenantProvider";
import { queryKeys } from "@/core/query/query-client";
import { formatCnpj, maskCep, maskPhone, onlyDigits } from "@/core/utils/masks";
import { lookupViaCep } from "@/core/utils/viacep";
import type { Empresa } from "@/types/domain";

export default function EmpresaConfiguracoesPage() {
  const { data: session } = useSession();
  const confirm = useConfirm();
  const { activeEmpresaId, refreshTenants } = useTenant();
  const canEdit = session?.user?.role === "admin" || session?.user?.role === "superAdmin";
  const fileRef = React.useRef<HTMLInputElement | null>(null);

  const empresaQuery = useQuery({
    queryKey: queryKeys.empresas.detail(activeEmpresaId ?? ""),
    queryFn: () => apiClient.get<Empresa>(`empresas/${activeEmpresaId}`),
    enabled: Boolean(activeEmpresaId),
  });

  const [nomeEmpresa, setNomeEmpresa] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [telefone, setTelefone] = React.useState("");
  const [cep, setCep] = React.useState("");
  const [logradouro, setLogradouro] = React.useState("");
  const [numero, setNumero] = React.useState("");
  const [bairro, setBairro] = React.useState("");
  const [cidade, setCidade] = React.useState("");
  const [estado, setEstado] = React.useState("");
  const [cepLoading, setCepLoading] = React.useState(false);

  React.useEffect(() => {
    const emp = empresaQuery.data;
    if (!emp) return;
    setNomeEmpresa(emp.nome_empresa || "");
    setEmail(emp.email || "");
    setTelefone(emp.telefone ? maskPhone(emp.telefone) : "");
    setCep(emp.endereco?.cep ? maskCep(emp.endereco.cep) : "");
    setLogradouro(emp.endereco?.logradouro || "");
    setNumero(emp.endereco?.numero || "");
    setBairro(emp.endereco?.bairro || "");
    setCidade(emp.endereco?.cidade || "");
    setEstado(emp.endereco?.estado || "");
  }, [empresaQuery.data]);

  const saveMutation = useMutation({
    mutationFn: () =>
      apiClient.patch<Empresa>(`empresas/${activeEmpresaId}`, {
        nome_empresa: nomeEmpresa.trim(),
        email: email.trim().toLowerCase(),
        telefone: onlyDigits(telefone),
        endereco: {
          cep: onlyDigits(cep),
          logradouro: logradouro.trim(),
          numero: numero.trim(),
          bairro: bairro.trim(),
          cidade: cidade.trim(),
          estado: estado.trim().toUpperCase(),
        },
      }),
    onSuccess: async () => {
      toast.success("Configurações da empresa salvas!");
      await empresaQuery.refetch();
      await refreshTenants();
    },
    onError: (err) => toast.error(err instanceof ApiClientError ? err.message : "Erro ao salvar."),
  });

  const uploadLogoMutation = useMutation({
    mutationFn: (file: File) => {
      const fd = new FormData();
      fd.append("file", file);
      return apiClient.post(`empresas/${activeEmpresaId}/foto`, fd);
    },
    onSuccess: async () => {
      toast.success("Logotipo atualizado!");
      await empresaQuery.refetch();
      await refreshTenants();
    },
    onError: (err) => toast.error(err instanceof ApiClientError ? err.message : "Erro ao enviar logo."),
  });

  const removeLogoMutation = useMutation({
    mutationFn: () => apiClient.delete(`empresas/${activeEmpresaId}/foto`),
    onSuccess: async () => {
      toast.success("Logotipo removido.");
      await empresaQuery.refetch();
      await refreshTenants();
    },
    onError: (err) => toast.error(err instanceof ApiClientError ? err.message : "Erro ao remover logo."),
  });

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

  return (
    <div className="space-y-5">
      <PageHeader
        title="Configurações da Empresa"
        description="Identidade visual, logotipo para relatórios RDV e endereço cadastral da unidade ativa."
      />

      {!activeEmpresaId ? (
        <EmptyState
          icon={Building2}
          title="Selecione uma unidade no topo"
          description="Você está no modo Visão Global (SaaS). Escolha uma transportadora específica no seletor do cabeçalho para editar suas configurações."
        />
      ) : empresaQuery.isError ? (
        <QueryErrorCard
          error={empresaQuery.error}
          onRetry={() => void empresaQuery.refetch()}
          isRetrying={empresaQuery.isFetching}
        />
      ) : empresaQuery.isLoading || !empresaQuery.data ? (
        <Skeleton className="h-80 w-full rounded-xl" />
      ) : (
        <div className="grid items-start gap-5 lg:grid-cols-3">
          {/* Card Logo */}
          <Card>
            <CardHeader>
              <CardTitle>Logotipo da Unidade</CardTitle>
              <CardDescription>Exibido no cabeçalho corporativo e nos relatórios RDV.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex h-44 items-center justify-center rounded-2xl border border-dashed bg-muted/25 p-5">
                {empresaQuery.data.foto_logo ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={empresaQuery.data.foto_logo}
                    alt={empresaQuery.data.nome_empresa}
                    className="max-h-32 max-w-full rounded-lg object-contain"
                  />
                ) : (
                  <div className="flex flex-col items-center gap-2 text-muted-foreground">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand/10 text-brand">
                      <Building2 className="h-6 w-6" />
                    </div>
                    <span className="text-xs">Sem logotipo cadastrado</span>
                  </div>
                )}
              </div>

              <input
                ref={fileRef}
                type="file"
                accept="image/jpeg,image/png,image/svg+xml"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) uploadLogoMutation.mutate(file);
                  e.target.value = "";
                }}
              />

              {canEdit && (
                <div className="flex gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="flex-1"
                    disabled={uploadLogoMutation.isPending}
                    onClick={() => fileRef.current?.click()}
                  >
                    {uploadLogoMutation.isPending ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Upload className="h-3.5 w-3.5" />
                    )}
                    Enviar Logo
                  </Button>
                  {empresaQuery.data.foto_logo && (
                    <Button
                      type="button"
                      size="sm"
                      variant="destructive"
                      disabled={removeLogoMutation.isPending}
                      onClick={async () => {
                        if (await confirm("Remover o logotipo atual da empresa?")) {
                          removeLogoMutation.mutate();
                        }
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Card Dados Cadastrais */}
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>Dados Cadastrais &amp; Endereço</CardTitle>
              <CardDescription>
                {canEdit
                  ? "Atualize os dados institucionais da transportadora."
                  : "Modo somente leitura — apenas Administradores podem editar os dados da empresa."}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  saveMutation.mutate();
                }}
                className="space-y-4 text-xs"
              >
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1 sm:col-span-2">
                    <label className="font-medium text-muted-foreground">Razão Social *</label>
                    <Input
                      required
                      disabled={!canEdit}
                      value={nomeEmpresa}
                      onChange={(e) => setNomeEmpresa(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-medium text-muted-foreground">CNPJ (Registro)</label>
                    <Input disabled value={formatCnpj(empresaQuery.data.cnpj)} className="font-mono" />
                  </div>
                  <div className="space-y-1">
                    <label className="font-medium text-muted-foreground">Telefone</label>
                    <Input
                      disabled={!canEdit}
                      value={telefone}
                      onChange={(e) => setTelefone(maskPhone(e.target.value))}
                      className="font-mono"
                    />
                  </div>
                  <div className="space-y-1 sm:col-span-2">
                    <label className="font-medium text-muted-foreground">E-mail Institucional *</label>
                    <Input
                      type="email"
                      required
                      disabled={!canEdit}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="font-mono"
                    />
                  </div>
                </div>

                <div className="grid gap-2.5 rounded-lg border bg-muted/20 p-3.5 sm:grid-cols-6">
                  <div className="flex gap-1.5 sm:col-span-3">
                    <Input
                      disabled={!canEdit}
                      value={cep}
                      onChange={(e) => setCep(maskCep(e.target.value))}
                      placeholder="CEP"
                      className="h-8 font-mono text-xs"
                    />
                    {canEdit && (
                      <Button type="button" size="sm" variant="outline" onClick={() => void handleCepLookup()} disabled={cepLoading}>
                        {cepLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Search className="h-3.5 w-3.5" />}
                      </Button>
                    )}
                  </div>
                  <Input disabled={!canEdit} value={logradouro} onChange={(e) => setLogradouro(e.target.value)} placeholder="Logradouro" className="h-8 text-xs sm:col-span-3" />
                  <Input disabled={!canEdit} value={numero} onChange={(e) => setNumero(e.target.value)} placeholder="Nº" className="h-8 text-xs sm:col-span-1" />
                  <Input disabled={!canEdit} value={bairro} onChange={(e) => setBairro(e.target.value)} placeholder="Bairro" className="h-8 text-xs sm:col-span-2" />
                  <Input disabled={!canEdit} value={cidade} onChange={(e) => setCidade(e.target.value)} placeholder="Cidade" className="h-8 text-xs sm:col-span-2" />
                  <Input disabled={!canEdit} value={estado} onChange={(e) => setEstado(e.target.value.toUpperCase().slice(0, 2))} placeholder="UF" className="h-8 font-mono text-xs uppercase sm:col-span-1" />
                </div>

                {canEdit && (
                  <Button type="submit" size="sm" disabled={saveMutation.isPending}>
                    {saveMutation.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                    Salvar Configurações
                  </Button>
                )}
              </form>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
