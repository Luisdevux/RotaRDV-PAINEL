export type UserRole = "superAdmin" | "admin" | "gestor" | "motorista";
export type EntityStatus = "ativo" | "inativo";
export type TripStatus = "em_andamento" | "concluída" | "cancelada";
export type ExpenseCategory = "ABASTECIMENTO" | "ALIMENTACAO" | "MANUTENCAO" | "PEDAGIO" | "OUTROS";
export type FuelType = "DIESEL_S10" | "DIESEL_S500" | "GASOLINA" | "ETANOL" | "ARLA_32" | "OUTRO";
export type AnalyticsPeriod = "7d" | "30d" | "90d" | "mes_atual" | "12m" | "tudo" | "custom";

export interface PaginatedResponse<T> {
  docs: T[];
  totalDocs: number;
  limit: number;
  totalPages: number;
  page: number;
  pagingCounter?: number;
  hasPrevPage: boolean;
  hasNextPage: boolean;
  prevPage: number | null;
  nextPage: number | null;
}

export interface Endereco {
  cep?: string;
  logradouro?: string;
  numero?: string;
  complemento?: string;
  bairro?: string;
  cidade?: string;
  estado?: string;
}

export interface Empresa {
  _id: string;
  nome_empresa: string;
  cnpj: string;
  email: string;
  telefone?: string;
  endereco?: Endereco;
  status: EntityStatus;
  foto_logo?: string;
  admin_id?: string | { _id: string; nome: string; email: string; foto_perfil?: string } | null;
  matriz_id?: string | { _id: string; nome_empresa: string; cnpj: string } | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface Reboque {
  modelo?: string;
  placas?: string[];
  ano_fabricacao?: number | null;
}

export interface Veiculo {
  _id: string;
  modelo: string;
  placa: string;
  combustivel_preferencial: FuelType;
  status: EntityStatus;
  capacidade_tanque?: number;
  capacidade_arla?: number | null;
  ano_fabricacao?: number;
  km_atual?: number;
  reboque?: Reboque;
  empresa_id?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface Usuario {
  _id: string;
  nome: string;
  email: string;
  cpf?: string;
  cnh?: string;
  telefone?: string;
  status: EntityStatus;
  isAdmin?: boolean;
  role: UserRole;
  authProvider?: "local" | "google";
  foto_perfil?: string;
  empresa_id?: string | null;
  empresa?: {
    nome?: string;
    cargo?: string;
  };
  veiculo_id?: string | Veiculo | null;
  email_verificado?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface Localidade {
  cidade: string;
  estado: string;
}

export interface ViagemResumoFinanceiro {
  total_geral: number;
  por_categoria: Record<ExpenseCategory, number>;
  metricas: {
    km_percorrido: number;
    total_litros: number;
    total_litros_arla: number;
    media_consumo: number;
  };
}

export interface Viagem {
  _id: string;
  usuario_id: string | { _id: string; nome: string; email: string; cpf?: string };
  empresa_id?: string | null;
  usuario_snapshot: { nome: string; email: string };
  veiculo_id:
    | string
    | {
        _id: string;
        modelo: string;
        placa: string;
        capacidade_tanque?: number;
        capacidade_arla?: number | null;
        combustivel_preferencial?: FuelType;
      };
  veiculo_snapshot: {
    placa: string;
    modelo: string;
    reboque?: { modelo?: string; placas?: string[] };
  };
  origem: Localidade;
  destino: Localidade;
  data_inicio: string;
  data_fim?: string | null;
  km_inicial: number;
  km_final?: number | null;
  descricao?: string;
  status: TripStatus;
  resumo_financeiro?: ViagemResumoFinanceiro;
  createdAt?: string;
  updatedAt?: string;
}

export interface Despesa {
  _id: string;
  viagem_id: string;
  tipo: ExpenseCategory;
  valor_total: number;
  data: string;
  local?: string;
  descricao?: string;
  foto_anexo?: string;
  // Discriminators
  litros?: number;
  valor_litro?: number;
  tipo_combustivel?: FuelType;
  km_atual?: number;
  tipo_refeicao?: string;
  oficina_nome?: string;
  praca_nome?: string;
  // Enriquecimento opcional (incluir_viagem=true)
  viagem_resumo?: {
    _id: string;
    status: TripStatus;
    data_inicio: string;
    data_fim?: string | null;
    origem: Localidade;
    destino: Localidade;
    usuario_snapshot: { nome: string; email: string };
    veiculo_snapshot: { placa: string; modelo: string };
    usuario_id: string;
    veiculo_id: string;
    empresa_id?: string | null;
  } | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface AnalyticsDashboardResponse {
  escopo: {
    modo: "empresa" | "grupo" | "global";
    empresa_id: string | null;
    empresas_incluidas: number;
    nome_exibicao: string;
    periodo: AnalyticsPeriod;
    data_inicio: string | null;
    data_fim: string | null;
  };
  kpis: {
    total_despesas: number;
    delta_despesas_pct: number | null;
    total_km_rodado: number;
    delta_km_pct: number | null;
    custo_medio_km: number;
    delta_custo_km_pct: number | null;
    media_consumo_frota: number;
    total_litros: number;
    total_litros_arla: number;
    preco_medio_litro: number;
    total_lancamentos: number;
    ticket_medio_despesa: number;
    viagens_em_andamento: number;
    viagens_concluidas: number;
    viagens_canceladas: number;
    total_motoristas: number;
    motoristas_ativos: number;
    total_veiculos: number;
    veiculos_ativos: number;
    compliance_comprovantes_pct: number;
    despesas_sem_comprovante_qtd: number;
    despesas_sem_comprovante_valor: number;
  };
  despesas_por_categoria: Array<{
    tipo: ExpenseCategory;
    total: number;
    quantidade: number;
    ticket_medio: number;
    percentual: number;
  }>;
  evolucao: Array<{
    chave: string;
    label: string;
    total: number;
    ABASTECIMENTO: number;
    ALIMENTACAO: number;
    MANUTENCAO: number;
    PEDAGIO: number;
    OUTROS: number;
    litros: number;
    quantidade: number;
  }>;
  ranking_veiculos: Array<{
    veiculo_id: string;
    placa: string;
    modelo: string;
    status: EntityStatus;
    viagens_total: number;
    viagens_concluidas: number;
    km_rodado: number;
    total_despesas: number;
    custo_abastecimento: number;
    custo_manutencao: number;
    litros_combustivel: number;
    litros_arla: number;
    media_consumo: number;
    custo_por_km: number;
  }>;
  ranking_motoristas: Array<{
    usuario_id: string;
    nome: string;
    email: string;
    status: EntityStatus;
    viagens_total: number;
    viagens_concluidas: number;
    km_rodado: number;
    total_despesas: number;
    media_por_viagem: number;
    media_consumo: number;
    sem_comprovante_qtd: number;
    sem_comprovante_valor: number;
  }>;
  top_rotas: Array<{
    rota: string;
    origem: string;
    destino: string;
    viagens: number;
    km_medio: number;
    custo_total: number;
    custo_medio: number;
  }>;
  combustiveis: Array<{
    tipo_combustivel: FuelType;
    total_valor: number;
    total_litros: number;
    preco_medio_litro: number;
    quantidade: number;
  }>;
  alertas: Array<{
    tipo: "viagem_longa" | "sem_comprovante" | "motorista_sem_veiculo" | "manutencao_alta";
    severidade: "critical" | "warning" | "info";
    titulo: string;
    descricao: string;
    link: string;
    quantidade: number;
    valor: number;
  }>;
}

export interface AnalyticsSaasResponse {
  resumo: {
    total_empresas: number;
    empresas_ativas: number;
    matrizes: number;
    filiais: number;
    total_veiculos: number;
    usuarios_por_role: Record<string, { total: number; ativos: number }>;
    total_despesas_plataforma: number;
    total_viagens_plataforma: number;
  };
  ranking_empresas: Array<{
    empresa_id: string;
    nome_empresa: string;
    cnpj: string;
    status: EntityStatus;
    tipo: "matriz" | "filial";
    cidade: string;
    estado: string;
    viagens: number;
    viagens_em_andamento: number;
    km_rodado: number;
    total_despesas: number;
    lancamentos: number;
  }>;
}
