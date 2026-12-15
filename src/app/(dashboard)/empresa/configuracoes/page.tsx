"use client";

import * as React from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useSession } from "next-auth/react";
import {
  Building2,
  Clock,
  Fuel,
  Loader2,
  Navigation,
  Plus,
  Save,
  Search,
  Trash2,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { QueryErrorCard } from "@/components/ui/query-error-card";
import { SelectField } from "@/components/ui/select-field";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { apiClient, ApiClientError } from "@/core/api/api-client";
import { useConfirm } from "@/core/providers/ConfirmProvider";
import { useTenant } from "@/core/providers/TenantProvider";
import { queryKeys } from "@/core/query/query-client";
import { formatCnpj, maskCep, maskPhone, onlyDigits } from "@/core/utils/masks";
import { lookupViaCep } from "@/core/utils/viacep";
import type { ConfiguracaoEixo, Empresa, EmpresaConfiguracoes, MetaGeralRegime } from "@/types/domain";

const DEFAULT_CONFIG: EmpresaConfiguracoes = {
  timezone: "America/Porto_Velho",
  rdv: {
    dia_inicio_ciclo: 21,
    refeicao_minima_minutos: 60,
    interjornada_minima_minutos: 660,
    max_direcao_continua_minutos: 330,
    intervalo_direcao_minutos: 30,
    intervalo_curto_apos_minutos: 120,
    intervalo_curto_minutos: 15,
    max_dias_sem_folga: 7,
    velocidade_pista_seca_kmh: 80,
    velocidade_pista_molhada_kmh: 60,
    telefone_emergencia: "",
    setor_emissor: "Coordenação de SSMA / Operações",
    revisao_documento: "Rev. 01",
  },
  combustivel: {
    tolerancia_bomba_reais: 0.1,
    casas_decimais_valor_litro: 4,
    exigir_numero_nota_abastecimento: false,
    exigir_comprovante_abastecimento: false,
    permitir_motorista_trocar_veiculo: true,
    configuracoes_eixos: [
      { codigo: "7_EIXOS", label: "7 Eixos", eixos: 7 },
      { codigo: "9_EIXOS", label: "9 Eixos", eixos: 9 },
    ],
    metas_gerais_por_regime: [],
  },
  rastreamento: {
    ativo: true,
    intervalo_segundos: 60,
    distancia_minima_metros: 250,
    precisao_maxima_metros: 100,
    tolerancia_desvio_km_percentual: 15,
    velocidade_alerta_kmh: 85,
    tempo_minimo_parada_minutos: 15,
  },
};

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

  // Dados cadastrais
  const [nomeEmpresa, setNomeEmpresa] = React.useState("");
  const [inscricaoEstadual, setInscricaoEstadual] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [telefone, setTelefone] = React.useState("");
  const [cep, setCep] = React.useState("");
  const [logradouro, setLogradouro] = React.useState("");
  const [numero, setNumero] = React.useState("");
  const [complemento, setComplemento] = React.useState("");
  const [bairro, setBairro] = React.useState("");
  const [cidade, setCidade] = React.useState("");
  const [estado, setEstado] = React.useState("");
  const [cepLoading, setCepLoading] = React.useState(false);

  // Parâmetros operacionais multi-tenant
  const [herdarMatriz, setHerdarMatriz] = React.useState(false);
  const [config, setConfig] = React.useState<EmpresaConfiguracoes>(DEFAULT_CONFIG);

  // Novo eixo / nova meta geral
  const [novoEixoCodigo, setNovoEixoCodigo] = React.useState("");
  const [novoEixoLabel, setNovoEixoLabel] = React.useState("");
  const [novoEixoQtd, setNovoEixoQtd] = React.useState("6");
  const [novaMetaEixo, setNovaMetaEixo] = React.useState("9_EIXOS");
  const [novaMetaRegime, setNovaMetaRegime] = React.useState<MetaGeralRegime["regime_carga"]>("C/C");
  const [novaMetaKmL, setNovaMetaKmL] = React.useState("1.85");

  React.useEffect(() => {
    const eixos = config.combustivel.configuracoes_eixos;
    if (eixos.length > 0 && !eixos.some((e) => e.codigo === novaMetaEixo)) {
      setNovaMetaEixo(eixos[0].codigo);
    }
  }, [config.combustivel.configuracoes_eixos, novaMetaEixo]);

  React.useEffect(() => {
    const emp = empresaQuery.data;
    if (!emp) return;
    setNomeEmpresa(emp.nome_empresa || "");
    setInscricaoEstadual(emp.inscricao_estadual || "");
    setEmail(emp.email || "");
    setTelefone(emp.telefone ? maskPhone(emp.telefone) : "");
    setCep(emp.endereco?.cep ? maskCep(emp.endereco.cep) : "");
    setLogradouro(emp.endereco?.logradouro || "");
    setNumero(emp.endereco?.numero || "");
    setComplemento(emp.endereco?.complemento || "");
    setBairro(emp.endereco?.bairro || "");
    setCidade(emp.endereco?.cidade || "");
    setEstado(emp.endereco?.estado || "");
    setHerdarMatriz(Boolean(emp.herdar_configuracoes_matriz));
    setConfig({
      timezone: emp.configuracoes?.timezone || DEFAULT_CONFIG.timezone,
      rdv: { ...DEFAULT_CONFIG.rdv, ...(emp.configuracoes?.rdv ?? {}) },
      combustivel: {
        ...DEFAULT_CONFIG.combustivel,
        ...(emp.configuracoes?.combustivel ?? {}),
        configuracoes_eixos:
          emp.configuracoes?.combustivel?.configuracoes_eixos?.length
            ? emp.configuracoes.combustivel.configuracoes_eixos
            : DEFAULT_CONFIG.combustivel.configuracoes_eixos,
        metas_gerais_por_regime: emp.configuracoes?.combustivel?.metas_gerais_por_regime ?? [],
      },
      rastreamento: {
        ...DEFAULT_CONFIG.rastreamento!,
        ...(emp.configuracoes?.rastreamento ?? {}),
      },
    });
  }, [empresaQuery.data]);

  const saveMutation = useMutation({
    mutationFn: () =>
      apiClient.patch<Empresa>(`empresas/${activeEmpresaId}`, {
        nome_empresa: nomeEmpresa.trim(),
        inscricao_estadual: inscricaoEstadual.trim(),
        email: email.trim().toLowerCase(),
        telefone: onlyDigits(telefone),
        endereco: {
          cep: onlyDigits(cep),
          logradouro: logradouro.trim(),
          numero: numero.trim(),
          complemento: complemento.trim(),
          bairro: bairro.trim(),
          cidade: cidade.trim(),
          estado: estado.trim().toUpperCase(),
        },
        herdar_configuracoes_matriz: herdarMatriz,
        configuracoes: config,
      }),
    onSuccess: async () => {
      toast.success("Configurações da empresa salvas e auditadas!");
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

  const addEixo = () => {
    const cod = novoEixoCodigo.trim().toUpperCase().replace(/\s+/g, "_");
    const lbl = novoEixoLabel.trim();
    const qtd = Number(novoEixoQtd);
    if (!cod || !lbl || !qtd || qtd < 2) {
      toast.error("Informe código, rótulo e quantidade válida de eixos.");
      return;
    }
    if (config.combustivel.configuracoes_eixos.some((e) => e.codigo === cod)) {
      toast.error("Este código de configuração já existe.");
      return;
    }
    setConfig((prev) => ({
      ...prev,
      combustivel: {
        ...prev.combustivel,
        configuracoes_eixos: [...prev.combustivel.configuracoes_eixos, { codigo: cod, label: lbl, eixos: qtd }],
      },
    }));
    setNovoEixoCodigo("");
    setNovoEixoLabel("");
  };

  const removeEixo = (codigo: string) => {
    setConfig((prev) => ({
      ...prev,
      combustivel: {
        ...prev.combustivel,
        configuracoes_eixos: prev.combustivel.configuracoes_eixos.filter((e) => e.codigo !== codigo),
      },
    }));
  };

  const addMetaGeral = () => {
    const kmL = Number(novaMetaKmL);
    if (!novaMetaEixo || !kmL || kmL <= 0) {
      toast.error("Informe eixo, regime e meta km/L válida.");
      return;
    }
    setConfig((prev) => {
      const filtered = prev.combustivel.metas_gerais_por_regime.filter(
        (m) => !(m.codigo_eixo === novaMetaEixo && m.regime_carga === novaMetaRegime),
      );
      return {
        ...prev,
        combustivel: {
          ...prev.combustivel,
          metas_gerais_por_regime: [
            ...filtered,
            { codigo_eixo: novaMetaEixo, regime_carga: novaMetaRegime, meta_km_l: kmL },
          ],
        },
      };
    });
  };

  const removeMetaGeral = (codigo_eixo: string, regime_carga: string) => {
    setConfig((prev) => ({
      ...prev,
      combustivel: {
        ...prev.combustivel,
        metas_gerais_por_regime: prev.combustivel.metas_gerais_por_regime.filter(
          (m) => !(m.codigo_eixo === codigo_eixo && m.regime_carga === regime_carga),
        ),
      },
    }));
  };

  const isFilial = Boolean(empresaQuery.data?.matriz_id);
  const paramsDisabled = !canEdit || (isFilial && herdarMatriz);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Configurações da Empresa"
        description="Identidade visual, dados fiscais (CNPJ/IE) e parâmetros operacionais multi-tenant (RDV CLT, combustível e eixos)."
        actions={
          canEdit && activeEmpresaId && (
            <Button size="sm" onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending}>
              {saveMutation.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
              Salvar Tudo
            </Button>
          )
        }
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
        <Tabs defaultValue="cadastro" className="space-y-4">
          <TabsList>
            <TabsTrigger value="cadastro">
              <Building2 className="mr-1.5 h-3.5 w-3.5" /> Cadastro &amp; Logo
            </TabsTrigger>
            <TabsTrigger value="combustivel">
              <Fuel className="mr-1.5 h-3.5 w-3.5" /> Combustível, Frota &amp; Eixos
            </TabsTrigger>
            <TabsTrigger value="rdv">
              <Clock className="mr-1.5 h-3.5 w-3.5" /> Parâmetros RDV / Lei 13.103
            </TabsTrigger>
            <TabsTrigger value="rastreamento">
              <Navigation className="mr-1.5 h-3.5 w-3.5" /> Rastreamento GPS
            </TabsTrigger>
          </TabsList>

          {/* Aba 1: Cadastro e Logo */}
          <TabsContent value="cadastro">
            <div className="grid items-start gap-5 lg:grid-cols-3">
              <Card>
                <CardHeader>
                  <CardTitle>Logotipo da Unidade</CardTitle>
                  <CardDescription>Exibido no cabeçalho corporativo e nos PDFs (RDV, Envelope e Relatórios).</CardDescription>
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

              <Card className="lg:col-span-2">
                <CardHeader>
                  <CardTitle>Dados Cadastrais &amp; Endereço</CardTitle>
                  <CardDescription>
                    {canEdit
                      ? "Atualize os dados institucionais e fiscais da transportadora."
                      : "Modo somente leitura — apenas Administradores podem editar."}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4 text-xs">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1 sm:col-span-2">
                      <label className="font-medium text-muted-foreground">Razão Social *</label>
                      <Input required disabled={!canEdit} value={nomeEmpresa} onChange={(e) => setNomeEmpresa(e.target.value)} />
                    </div>
                    <div className="space-y-1">
                      <label className="font-medium text-muted-foreground">CNPJ (Registro)</label>
                      <Input disabled value={formatCnpj(empresaQuery.data.cnpj)} className="font-mono" />
                    </div>
                    <div className="space-y-1">
                      <label className="font-medium text-muted-foreground">Inscrição Estadual (IE)</label>
                      <Input
                        disabled={!canEdit}
                        value={inscricaoEstadual}
                        onChange={(e) => setInscricaoEstadual(e.target.value)}
                        placeholder="0000000043677-1"
                        className="font-mono"
                      />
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
                    <div className="space-y-1">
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
                    <Input disabled={!canEdit} value={complemento} onChange={(e) => setComplemento(e.target.value)} placeholder="Complemento" className="h-8 text-xs sm:col-span-2" />
                    <Input disabled={!canEdit} value={bairro} onChange={(e) => setBairro(e.target.value)} placeholder="Bairro" className="h-8 text-xs sm:col-span-3" />
                    <Input disabled={!canEdit} value={cidade} onChange={(e) => setCidade(e.target.value)} placeholder="Cidade" className="h-8 text-xs sm:col-span-4" />
                    <Input disabled={!canEdit} value={estado} onChange={(e) => setEstado(e.target.value.toUpperCase().slice(0, 2))} placeholder="UF" className="h-8 font-mono text-xs uppercase sm:col-span-2" />
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* Aba 2: Combustível, Frota e Eixos */}
          <TabsContent value="combustivel" className="space-y-4">
            {isFilial && (
              <Card>
                <CardContent className="flex items-center justify-between pt-5 text-xs">
                  <div>
                    <p className="font-semibold text-foreground">Herdar configurações da Matriz</p>
                    <p className="text-muted-foreground">Quando ativo, esta filial usa automaticamente as regras operacionais definidas na Matriz.</p>
                  </div>
                  <Switch disabled={!canEdit} checked={herdarMatriz} onCheckedChange={setHerdarMatriz} />
                </CardContent>
              </Card>
            )}

            <div className="grid gap-4 lg:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle>Políticas de Abastecimento &amp; Frota</CardTitle>
                  <CardDescription>Regras sincronizadas automaticamente para a API e App Mobile.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4 text-xs">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1">
                      <label className="font-medium text-muted-foreground">Tolerância de Bomba (R$)</label>
                      <Input
                        type="number"
                        step="0.01"
                        min={0}
                        max={50}
                        disabled={paramsDisabled}
                        value={config.combustivel.tolerancia_bomba_reais}
                        onChange={(e) =>
                          setConfig((p) => ({
                            ...p,
                            combustivel: { ...p.combustivel, tolerancia_bomba_reais: Number(e.target.value) },
                          }))
                        }
                        className="font-mono"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="font-medium text-muted-foreground">Casas decimais R$/Litro</label>
                      <SelectField
                        disabled={paramsDisabled}
                        value={String(config.combustivel.casas_decimais_valor_litro)}
                        onChange={(e) =>
                          setConfig((p) => ({
                            ...p,
                            combustivel: { ...p.combustivel, casas_decimais_valor_litro: Number(e.target.value) },
                          }))
                        }
                      >
                        <option value="2">2 casas (ex: 6,53)</option>
                        <option value="3">3 casas (ex: 6,530)</option>
                        <option value="4">4 casas (ex: 6,5300)</option>
                      </SelectField>
                    </div>
                  </div>

                  <div className="space-y-3 rounded-lg border bg-muted/20 p-3">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="font-medium text-foreground">Exigir Nº da Nota Fiscal em abastecimentos</p>
                        <p className="text-[11px] text-muted-foreground">Bloqueia lançamento sem o número do cupom/NF.</p>
                      </div>
                      <Switch
                        disabled={paramsDisabled}
                        checked={config.combustivel.exigir_numero_nota_abastecimento}
                        onCheckedChange={(checked) =>
                          setConfig((p) => ({
                            ...p,
                            combustivel: { ...p.combustivel, exigir_numero_nota_abastecimento: checked },
                          }))
                        }
                      />
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="font-medium text-foreground">Exigir foto do comprovante em abastecimentos</p>
                        <p className="text-[11px] text-muted-foreground">Aplica validação de foto na API REST e no App Mobile.</p>
                      </div>
                      <Switch
                        disabled={paramsDisabled}
                        checked={config.combustivel.exigir_comprovante_abastecimento}
                        onCheckedChange={(checked) =>
                          setConfig((p) => ({
                            ...p,
                            combustivel: { ...p.combustivel, exigir_comprovante_abastecimento: checked },
                          }))
                        }
                      />
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="font-medium text-foreground">Permitir motorista trocar de caminhão/frota na viagem</p>
                        <p className="text-[11px] text-muted-foreground">Habilita seleção de outro cavalo ativo da empresa no app.</p>
                      </div>
                      <Switch
                        disabled={paramsDisabled}
                        checked={config.combustivel.permitir_motorista_trocar_veiculo}
                        onCheckedChange={(checked) =>
                          setConfig((p) => ({
                            ...p,
                            combustivel: { ...p.combustivel, permitir_motorista_trocar_veiculo: checked },
                          }))
                        }
                      />
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Configurações de Eixos da Frota</CardTitle>
                  <CardDescription>Defina os tipos de conjunto (ex: 7-Eixo, 9-Eixo, 6-Eixo) usados em veículos e tabelas de metas.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-3 text-xs">
                  <div className="space-y-1.5">
                    {config.combustivel.configuracoes_eixos.map((eixo: ConfiguracaoEixo) => (
                      <div key={eixo.codigo} className="flex items-center justify-between rounded-lg border px-3 py-2">
                        <div>
                          <span className="font-semibold text-foreground">{eixo.label}</span>
                          <span className="ml-2 font-mono text-[11px] text-muted-foreground">
                            ({eixo.codigo} • {eixo.eixos} eixos)
                          </span>
                        </div>
                        {!paramsDisabled && (
                          <Button size="icon" variant="ghost" className="h-7 w-7 text-rose-500" onClick={() => removeEixo(eixo.codigo)}>
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </div>
                    ))}
                  </div>

                  {!paramsDisabled && (
                    <div className="grid grid-cols-12 gap-2 pt-2">
                      <Input
                        placeholder="Código (ex: 6_EIXOS)"
                        value={novoEixoCodigo}
                        onChange={(e) => setNovoEixoCodigo(e.target.value)}
                        className="col-span-4 h-8 font-mono text-xs"
                      />
                      <Input
                        placeholder="Rótulo (ex: 6 Eixos)"
                        value={novoEixoLabel}
                        onChange={(e) => setNovoEixoLabel(e.target.value)}
                        className="col-span-4 h-8 text-xs"
                      />
                      <Input
                        type="number"
                        min={2}
                        max={20}
                        value={novoEixoQtd}
                        onChange={(e) => setNovoEixoQtd(e.target.value)}
                        className="col-span-2 h-8 font-mono text-xs"
                      />
                      <Button type="button" size="sm" variant="outline" className="col-span-2 h-8" onClick={addEixo}>
                        <Plus className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader>
                <CardTitle>Metas Gerais Padrão por Eixo &amp; Regime de Carga (Fallback)</CardTitle>
                <CardDescription>
                  Usadas automaticamente quando uma viagem não tiver rota específica no Quadro de Metas (ex: 9-Eixo C/C = 1,85 km/L; V/C = 2,25 km/L; V/V = 3,20 km/L; CITY = 1,60 km/L).
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                <div className="flex flex-wrap gap-2">
                  {config.combustivel.metas_gerais_por_regime.length === 0 ? (
                    <span className="text-muted-foreground">Nenhuma meta geral configurada ainda.</span>
                  ) : (
                    config.combustivel.metas_gerais_por_regime.map((m) => (
                      <div key={`${m.codigo_eixo}-${m.regime_carga}`} className="inline-flex items-center gap-2 rounded-lg border bg-muted/25 px-3 py-1.5">
                        <span className="font-mono font-semibold">{m.codigo_eixo}</span>
                        <span className="rounded bg-brand/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-brand">{m.regime_carga}</span>
                        <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">{m.meta_km_l.toFixed(2)} km/L</span>
                        {!paramsDisabled && (
                          <button type="button" className="text-rose-500 hover:text-rose-600" onClick={() => removeMetaGeral(m.codigo_eixo, m.regime_carga)}>
                            <Trash2 className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                    ))
                  )}
                </div>

                {!paramsDisabled && (
                  <div className="flex flex-wrap items-center gap-2 pt-2">
                    <SelectField value={novaMetaEixo} onChange={(e) => setNovaMetaEixo(e.target.value)} className="h-8 w-40 text-xs">
                      {config.combustivel.configuracoes_eixos.map((eixo) => (
                        <option key={eixo.codigo} value={eixo.codigo}>
                          {eixo.label}
                        </option>
                      ))}
                    </SelectField>
                    <SelectField
                      value={novaMetaRegime}
                      onChange={(e) => setNovaMetaRegime(e.target.value as MetaGeralRegime["regime_carga"])}
                      className="h-8 w-44 text-xs"
                    >
                      <option value="C/C">C/C (Carregado × Carregado)</option>
                      <option value="V/C">V/C (Vazio × Carregado)</option>
                      <option value="V/V">V/V (Vazio × Vazio)</option>
                      <option value="CITY">CITY (Urbano / City Marketing)</option>
                    </SelectField>
                    <Input
                      type="number"
                      step="0.01"
                      min="0.1"
                      value={novaMetaKmL}
                      onChange={(e) => setNovaMetaKmL(e.target.value)}
                      placeholder="Meta km/L"
                      className="h-8 w-28 font-mono text-xs"
                    />
                    <Button type="button" size="sm" variant="outline" className="h-8 text-xs" onClick={addMetaGeral}>
                      <Plus className="h-3.5 w-3.5" /> Adicionar Meta
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Aba 3: Parâmetros RDV / Lei 13.103 */}
          <TabsContent value="rdv">
            <Card>
              <CardHeader>
                <CardTitle>Regras de Jornada &amp; Diário de Bordo (Leis 12.619 e 13.103/2015)</CardTitle>
                <CardDescription>
                  Todos os alertas de compliance CLT/SSMA e o cabeçalho/rodapé do PDF RDV oficial são alimentados por estes parâmetros.
                </CardDescription>
              </CardHeader>
              <CardContent className="grid gap-3 text-xs sm:grid-cols-2 lg:grid-cols-3">
                <div className="space-y-1">
                  <label className="font-medium text-muted-foreground">Fuso Horário (IANA)</label>
                  <SelectField
                    disabled={paramsDisabled}
                    value={config.timezone}
                    onChange={(e) => setConfig((p) => ({ ...p, timezone: e.target.value }))}
                  >
                    <option value="America/Porto_Velho">America/Porto_Velho (RO — UTC-4)</option>
                    <option value="America/Cuiaba">America/Cuiaba (MT — UTC-4)</option>
                    <option value="America/Manaus">America/Manaus (AM — UTC-4)</option>
                    <option value="America/Sao_Paulo">America/Sao_Paulo (SP/BR — UTC-3)</option>
                    <option value="America/Rio_Branco">America/Rio_Branco (AC — UTC-5)</option>
                  </SelectField>
                </div>
                <div className="space-y-1">
                  <label className="font-medium text-muted-foreground">Dia de Início do Ciclo RDV (1–28)</label>
                  <Input
                    type="number"
                    min={1}
                    max={28}
                    disabled={paramsDisabled}
                    value={config.rdv.dia_inicio_ciclo}
                    onChange={(e) => setConfig((p) => ({ ...p, rdv: { ...p.rdv, dia_inicio_ciclo: Number(e.target.value) } }))}
                    className="font-mono"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-medium text-muted-foreground">Refeição Mínima (min)</label>
                  <Input
                    type="number"
                    min={15}
                    max={240}
                    disabled={paramsDisabled}
                    value={config.rdv.refeicao_minima_minutos}
                    onChange={(e) => setConfig((p) => ({ ...p, rdv: { ...p.rdv, refeicao_minima_minutos: Number(e.target.value) } }))}
                    className="font-mono"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-medium text-muted-foreground">Interjornada Mínima (min — 660 = 11h)</label>
                  <Input
                    type="number"
                    min={300}
                    max={1440}
                    disabled={paramsDisabled}
                    value={config.rdv.interjornada_minima_minutos}
                    onChange={(e) => setConfig((p) => ({ ...p, rdv: { ...p.rdv, interjornada_minima_minutos: Number(e.target.value) } }))}
                    className="font-mono"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-medium text-muted-foreground">Máx. Direção Contínua (min — 330 = 5h30)</label>
                  <Input
                    type="number"
                    min={60}
                    max={600}
                    disabled={paramsDisabled}
                    value={config.rdv.max_direcao_continua_minutos}
                    onChange={(e) => setConfig((p) => ({ ...p, rdv: { ...p.rdv, max_direcao_continua_minutos: Number(e.target.value) } }))}
                    className="font-mono"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-medium text-muted-foreground">Intervalo Obrigatório (min)</label>
                  <Input
                    type="number"
                    min={5}
                    max={120}
                    disabled={paramsDisabled}
                    value={config.rdv.intervalo_direcao_minutos}
                    onChange={(e) => setConfig((p) => ({ ...p, rdv: { ...p.rdv, intervalo_direcao_minutos: Number(e.target.value) } }))}
                    className="font-mono"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-medium text-muted-foreground">Intervalo Curto após (min — 120 = 2h)</label>
                  <Input
                    type="number"
                    min={30}
                    max={360}
                    disabled={paramsDisabled}
                    value={config.rdv.intervalo_curto_apos_minutos}
                    onChange={(e) => setConfig((p) => ({ ...p, rdv: { ...p.rdv, intervalo_curto_apos_minutos: Number(e.target.value) } }))}
                    className="font-mono"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-medium text-muted-foreground">Duração Intervalo Curto (min)</label>
                  <Input
                    type="number"
                    min={5}
                    max={60}
                    disabled={paramsDisabled}
                    value={config.rdv.intervalo_curto_minutos}
                    onChange={(e) => setConfig((p) => ({ ...p, rdv: { ...p.rdv, intervalo_curto_minutos: Number(e.target.value) } }))}
                    className="font-mono"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-medium text-muted-foreground">Limite de Dias sem Folga</label>
                  <Input
                    type="number"
                    min={1}
                    max={30}
                    disabled={paramsDisabled}
                    value={config.rdv.max_dias_sem_folga}
                    onChange={(e) => setConfig((p) => ({ ...p, rdv: { ...p.rdv, max_dias_sem_folga: Number(e.target.value) } }))}
                    className="font-mono"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-medium text-muted-foreground">Velocidade Pista Seca (km/h)</label>
                  <Input
                    type="number"
                    min={30}
                    max={120}
                    disabled={paramsDisabled}
                    value={config.rdv.velocidade_pista_seca_kmh}
                    onChange={(e) => setConfig((p) => ({ ...p, rdv: { ...p.rdv, velocidade_pista_seca_kmh: Number(e.target.value) } }))}
                    className="font-mono"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-medium text-muted-foreground">Velocidade Pista Molhada (km/h)</label>
                  <Input
                    type="number"
                    min={20}
                    max={100}
                    disabled={paramsDisabled}
                    value={config.rdv.velocidade_pista_molhada_kmh}
                    onChange={(e) => setConfig((p) => ({ ...p, rdv: { ...p.rdv, velocidade_pista_molhada_kmh: Number(e.target.value) } }))}
                    className="font-mono"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-medium text-muted-foreground">Telefone de Emergência (Rodapé RDV)</label>
                  <Input
                    disabled={paramsDisabled}
                    value={config.rdv.telefone_emergencia}
                    onChange={(e) => setConfig((p) => ({ ...p, rdv: { ...p.rdv, telefone_emergencia: e.target.value } }))}
                    placeholder="(00) 0000-0000"
                    className="font-mono"
                  />
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <label className="font-medium text-muted-foreground">Setor Emissor (SSMA / Operações)</label>
                  <Input
                    disabled={paramsDisabled}
                    value={config.rdv.setor_emissor}
                    onChange={(e) => setConfig((p) => ({ ...p, rdv: { ...p.rdv, setor_emissor: e.target.value } }))}
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-medium text-muted-foreground">Revisão do Formulário</label>
                  <Input
                    disabled={paramsDisabled}
                    value={config.rdv.revisao_documento}
                    onChange={(e) => setConfig((p) => ({ ...p, rdv: { ...p.rdv, revisao_documento: e.target.value } }))}
                    placeholder="Rev. 04"
                  />
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="rastreamento">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Geolocalização em Segundo Plano &amp; Auditoria de Rotas</CardTitle>
                <CardDescription>
                  Defina como o aplicativo mobile captura a trilha GPS durante viagens em andamento e quais tolerâncias geram alertas automáticos de desvio.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-5 text-xs">
                <div className="flex items-center justify-between rounded-xl border p-3.5">
                  <div>
                    <div className="font-semibold text-foreground">Habilitar rastreamento GPS em viagens ativas</div>
                    <div className="text-muted-foreground">
                      Captura trilha em segundo plano somente enquanto houver viagem em andamento (offline-first).
                    </div>
                  </div>
                  <Switch
                    disabled={paramsDisabled}
                    checked={config.rastreamento?.ativo ?? true}
                    onCheckedChange={(checked) =>
                      setConfig((p) => ({
                        ...p,
                        rastreamento: { ...(p.rastreamento ?? DEFAULT_CONFIG.rastreamento!), ativo: checked },
                      }))
                    }
                  />
                </div>

                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="space-y-1">
                    <label className="font-medium text-muted-foreground">Intervalo entre capturas (seg)</label>
                    <Input
                      type="number"
                      min={15}
                      max={600}
                      disabled={paramsDisabled}
                      value={config.rastreamento?.intervalo_segundos ?? 60}
                      onChange={(e) =>
                        setConfig((p) => ({
                          ...p,
                          rastreamento: {
                            ...(p.rastreamento ?? DEFAULT_CONFIG.rastreamento!),
                            intervalo_segundos: Number(e.target.value),
                          },
                        }))
                      }
                      className="font-mono"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-medium text-muted-foreground">Distância mínima (metros)</label>
                    <Input
                      type="number"
                      min={50}
                      max={5000}
                      disabled={paramsDisabled}
                      value={config.rastreamento?.distancia_minima_metros ?? 250}
                      onChange={(e) =>
                        setConfig((p) => ({
                          ...p,
                          rastreamento: {
                            ...(p.rastreamento ?? DEFAULT_CONFIG.rastreamento!),
                            distancia_minima_metros: Number(e.target.value),
                          },
                        }))
                      }
                      className="font-mono"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-medium text-muted-foreground">Precisão máxima aceita (m)</label>
                    <Input
                      type="number"
                      min={10}
                      max={500}
                      disabled={paramsDisabled}
                      value={config.rastreamento?.precisao_maxima_metros ?? 100}
                      onChange={(e) =>
                        setConfig((p) => ({
                          ...p,
                          rastreamento: {
                            ...(p.rastreamento ?? DEFAULT_CONFIG.rastreamento!),
                            precisao_maxima_metros: Number(e.target.value),
                          },
                        }))
                      }
                      className="font-mono"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-medium text-muted-foreground">Tolerância de desvio KM (%)</label>
                    <Input
                      type="number"
                      min={1}
                      max={100}
                      disabled={paramsDisabled}
                      value={config.rastreamento?.tolerancia_desvio_km_percentual ?? 15}
                      onChange={(e) =>
                        setConfig((p) => ({
                          ...p,
                          rastreamento: {
                            ...(p.rastreamento ?? DEFAULT_CONFIG.rastreamento!),
                            tolerancia_desvio_km_percentual: Number(e.target.value),
                          },
                        }))
                      }
                      className="font-mono"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-medium text-muted-foreground">Alerta de velocidade (km/h)</label>
                    <Input
                      type="number"
                      min={30}
                      max={140}
                      disabled={paramsDisabled}
                      value={config.rastreamento?.velocidade_alerta_kmh ?? 85}
                      onChange={(e) =>
                        setConfig((p) => ({
                          ...p,
                          rastreamento: {
                            ...(p.rastreamento ?? DEFAULT_CONFIG.rastreamento!),
                            velocidade_alerta_kmh: Number(e.target.value),
                          },
                        }))
                      }
                      className="font-mono"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-medium text-muted-foreground">Parada mínima detectada (min)</label>
                    <Input
                      type="number"
                      min={5}
                      max={180}
                      disabled={paramsDisabled}
                      value={config.rastreamento?.tempo_minimo_parada_minutos ?? 15}
                      onChange={(e) =>
                        setConfig((p) => ({
                          ...p,
                          rastreamento: {
                            ...(p.rastreamento ?? DEFAULT_CONFIG.rastreamento!),
                            tempo_minimo_parada_minutos: Number(e.target.value),
                          },
                        }))
                      }
                      className="font-mono"
                    />
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
}
