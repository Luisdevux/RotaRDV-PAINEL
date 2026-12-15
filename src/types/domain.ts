export type UserRole = "superAdmin" | "admin" | "gestor" | "motorista";
export type EntityStatus = "ativo" | "inativo";
export type TripStatus = "em_andamento" | "concluída" | "cancelada";
export type ExpenseCategory = "ABASTECIMENTO" | "ALIMENTACAO" | "MANUTENCAO" | "PEDAGIO" | "OUTROS";
export type ExpenseAuditStatus = "pendente" | "aprovada" | "reprovada";
export type FuelType = "DIESEL_S10" | "DIESEL_S500" | "GASOLINA" | "ETANOL" | "ARLA_32" | "OUTRO";
export type RegimeCarga = "C/C" | "V/C" | "V/V" | "CITY" | "";
export type UnidadeCarga = "L" | "M3" | "KG" | "TON" | "";
export type AnalyticsPeriod = "7d" | "30d" | "90d" | "mes_atual" | "12m" | "tudo" | "custom";

export interface ConfiguracaoEixo {
  codigo: string;
  label: string;
  eixos: number;
}

export interface MetaGeralRegime {
  codigo_eixo: string;
  regime_carga: Exclude<RegimeCarga, "">;
  meta_km_l: number;
}

export interface EmpresaConfiguracoes {
  timezone: string;
  rdv: {
    dia_inicio_ciclo: number;
    refeicao_minima_minutos: number;
    interjornada_minima_minutos: number;
    max_direcao_continua_minutos: number;
    intervalo_direcao_minutos: number;
    intervalo_curto_apos_minutos: number;
    intervalo_curto_minutos: number;
    max_dias_sem_folga: number;
    velocidade_pista_seca_kmh: number;
    velocidade_pista_molhada_kmh: number;
    telefone_emergencia: string;
    setor_emissor: string;
    revisao_documento: string;
  };
  combustivel: {
    tolerancia_bomba_reais: number;
    casas_decimais_valor_litro: number;
    exigir_numero_nota_abastecimento: boolean;
    exigir_comprovante_abastecimento: boolean;
    permitir_motorista_trocar_veiculo: boolean;
    configuracoes_eixos: ConfiguracaoEixo[];
    metas_gerais_por_regime: MetaGeralRegime[];
  };
  rastreamento?: {
    ativo: boolean;
    intervalo_segundos: number;
    distancia_minima_metros: number;
    precisao_maxima_metros: number;
    tolerancia_desvio_km_percentual: number;
    velocidade_alerta_kmh: number;
    tempo_minimo_parada_minutos: number;
  };
}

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
  inscricao_estadual?: string;
  email: string;
  telefone?: string;
  endereco?: Endereco;
  status: EntityStatus;
  foto_logo?: string;
  admin_id?: string | { _id: string; nome: string; email: string; foto_perfil?: string } | null;
  matriz_id?: string | { _id: string; nome_empresa: string; cnpj: string } | null;
  herdar_configuracoes_matriz?: boolean;
  configuracoes?: EmpresaConfiguracoes;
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
  numero_frota?: string;
  configuracao_eixos?: string;
  quantidade_eixos?: number | null;
  capacidade_carga_m3?: number | null;
  capacidade_carga_litros?: number | null;
  capacidade_carga_kg?: number | null;
  ultimo_local_abastecimento?: string;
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
  rg?: string;
  matricula?: string;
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
  veiculos_autorizados?: string[];
  email_verificado?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface Localidade {
  local_nome?: string;
  cidade: string;
  estado: string;
}

export interface PontoIntermediario {
  nome?: string;
  cidade?: string;
  estado?: string;
}

export interface TrechoViagem {
  _id?: string;
  data?: string | null;
  origem_nome?: string;
  origem_cidade?: string;
  origem_estado?: string;
  destino_nome?: string;
  destino_cidade?: string;
  destino_estado?: string;
  capacidade_utilizada?: number | null;
  unidade_carga?: UnidadeCarga;
  produto?: string;
  numero_cte?: string;
  observacao?: string;
}

export interface MetaSnapshot {
  meta_km_l?: number | null;
  km_padrao?: number | null;
  litros_meta?: number | null;
  origem_meta?: "ROTA_OFICIAL" | "REGRA_GERAL" | "MANUAL" | "";
  versao_tabela?: string;
  codigo_eixo?: string;
  regime_carga?: string;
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
  acerto?: {
    valor_adiantamento: number;
    total_pago_empresa: number;
    total_pago_motorista: number;
    saldo_acerto: number;
    situacao: "REEMBOLSAR_MOTORISTA" | "DEVOLVER_EMPRESA" | "QUITADO";
  };
}

export interface Viagem {
  _id: string;
  usuario_id: string | { _id: string; nome: string; email: string; cpf?: string; rg?: string };
  empresa_id?: string | null;
  usuario_snapshot: { nome: string; email: string; rg?: string; cpf?: string; matricula?: string };
  veiculo_id:
    | string
    | {
        _id: string;
        modelo: string;
        placa: string;
        numero_frota?: string;
        configuracao_eixos?: string;
        capacidade_tanque?: number;
        capacidade_arla?: number | null;
        combustivel_preferencial?: FuelType;
      };
  veiculo_snapshot: {
    placa: string;
    modelo: string;
    numero_frota?: string;
    configuracao_eixos?: string;
    quantidade_eixos?: number | null;
    capacidade_carga_m3?: number | null;
    reboque?: { modelo?: string; placas?: string[] };
  };
  origem: Localidade;
  ponto_intermediario?: PontoIntermediario | null;
  destino: Localidade;
  regime_carga?: RegimeCarga;
  capacidade_utilizada?: number | null;
  unidade_carga?: UnidadeCarga;
  local_km_anterior?: string;
  trechos?: TrechoViagem[];
  rota_meta_id?: string | null;
  meta_snapshot?: MetaSnapshot | null;
  data_inicio: string;
  data_fim?: string | null;
  km_inicial: number;
  km_final?: number | null;
  valor_adiantamento?: number;
  descricao?: string;
  status: TripStatus;
  resumo_financeiro?: ViagemResumoFinanceiro;
  createdAt?: string;
  updatedAt?: string;
}

export interface DespesaAuditoria {
  avaliado_por?: string | null;
  avaliado_por_nome?: string;
  avaliado_em?: string | null;
  motivo_reprovacao?: string;
}

export interface Despesa {
  _id: string;
  viagem_id: string;
  tipo: ExpenseCategory;
  valor_total: number;
  data: string;
  local?: string;
  numero_nota?: string;
  chave_nfe?: string;
  cnpj_fornecedor?: string;
  origem_leitura?: "MANUAL" | "QR_CODE" | "OCR";
  localizacao?: {
    latitude: number;
    longitude: number;
    precisao?: number | null;
  } | null;
  descricao?: string;
  foto_anexo?: string;
  pago_pelo_motorista?: boolean;
  status_auditoria?: ExpenseAuditStatus;
  auditoria?: DespesaAuditoria;
  // Discriminators
  litros?: number;
  valor_litro?: number;
  tipo_combustivel?: FuelType;
  km_atual?: number;
  tanque_cheio?: boolean;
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

export interface AuditLogEntry {
  _id: string;
  empresa_id?: string | null;
  ator_id: string;
  ator_nome: string;
  ator_role: string;
  acao: string;
  entidade: string;
  entidade_id: string;
  antes?: Record<string, unknown> | null;
  depois?: Record<string, unknown> | null;
  motivo?: string;
  ip?: string;
  user_agent?: string;
  createdAt: string;
}

export interface EnvelopeReportResponse {
  empresa: {
    _id: string;
    nome_empresa: string;
    cnpj: string;
    inscricao_estadual?: string;
    telefone?: string;
    endereco?: Endereco;
    foto_logo?: string;
  } | null;
  periodo: {
    ciclo_referencia: string | null;
    data_inicio: string | null;
    data_fim: string | null;
    dia_inicio_ciclo: number;
  };
  cabecalho: {
    motorista: { nome?: string; email?: string; cpf?: string; rg?: string; cnh?: string } | null;
    veiculo: { placa?: string; modelo?: string; numero_frota?: string } | null;
    km_anterior: number | null;
    local_ultimo_abastecimento: string;
    casas_decimais_valor_litro: number;
  };
  frente_abastecimentos: Array<{
    _id: string;
    viagem_id: string;
    data: string;
    numero_nota: string;
    local: string;
    km: number;
    litros: number;
    valor_litro: number;
    valor_nota_fiscal: number;
    tipo_combustivel: string;
    tanque_cheio: boolean;
    placa: string;
    numero_frota: string;
    motorista_nome: string;
    status_auditoria: ExpenseAuditStatus;
    foto_anexo: string;
  }>;
  verso_viagens_realizadas: Array<{
    viagem_id: string;
    trecho_id: string | null;
    data: string;
    capacidade: number | null;
    unidade_carga: string;
    origem: string;
    destino: string;
    produto: string;
    numero_cte: string;
    placa: string;
    motorista_nome: string;
    regime_carga?: string;
    observacao: string;
  }>;
  observacoes: string[];
  totais: {
    quantidade_abastecimentos: number;
    quantidade_viagens: number;
    total_litros_combustivel: number;
    total_litros_arla: number;
    total_valor_notas: number;
  };
}

export interface RotaMetaPorEixo {
  codigo_eixo: string;
  meta_km_l: number;
  litros_meta?: number | null;
}

export interface RotaMeta {
  _id: string;
  empresa_id: string;
  origem_cidade: string;
  origem_estado?: string;
  origem_local?: string;
  unidade_produtora?: string;
  destino_cidade: string;
  destino_estado?: string;
  destino_local?: string;
  regime_carga: RegimeCarga | "OUTRO";
  km_padrao?: number | null;
  metas_por_eixo: RotaMetaPorEixo[];
  versao_tabela: string;
  vigencia_inicio?: string;
  observacoes?: string;
  status: EntityStatus;
  createdAt?: string;
  updatedAt?: string;
}

export interface RotaMetaPreset {
  codigo: string;
  nome: string;
  descricao: string;
  versao_tabela: string;
  total_rotas: number;
}

export interface MediaRankingItem {
  posicao: number | null;
  usuario_id: string;
  nome: string;
  matricula: string;
  veiculos: string[];
  viagens: number;
  viagens_com_meta: number;
  km_rodado: number;
  litros_combustivel: number;
  litros_arla: number;
  valor_combustivel: number;
  preco_medio_litro: number | null;
  media_real: number | null;
  meta_ponderada_km_l: number | null;
  litros_meta: number | null;
  indice_pct: number | null;
  saldo_litros: number | null;
  saldo_reais: number | null;
  economia_pct: number | null;
}

export interface MediaRankingResponse {
  periodo: {
    ciclo_referencia: string | null;
    dia_inicio_ciclo: number;
    data_inicio: string | null;
    data_fim: string | null;
  };
  resumo_frota: {
    total_motoristas: number;
    total_viagens: number;
    viagens_sem_meta: number;
    km_rodado: number;
    litros_combustivel: number;
    valor_combustivel: number;
    preco_medio_litro: number | null;
    media_real: number | null;
    meta_ponderada_km_l: number | null;
    litros_meta: number | null;
    indice_pct: number | null;
    saldo_litros: number | null;
    saldo_reais: number | null;
    economia_pct: number | null;
  };
  ranking: MediaRankingItem[];
}

export interface MediaMensalLinha {
  viagem_id: string;
  data_inicio: string;
  data_fim?: string | null;
  status: TripStatus;
  frota: string;
  placa: string;
  modelo: string;
  configuracao_eixos: string;
  origem: string;
  origem_local: string;
  unidade_produtora: string;
  destino: string;
  destino_local: string;
  regime_carga: string;
  km_inicial: number;
  km_final: number | null;
  km_padrao: number | null;
  origem_meta: string | null;
  versao_tabela: string | null;
  litros_arla: number;
  km_rodado: number;
  litros_combustivel: number;
  valor_combustivel: number;
  preco_medio_litro: number | null;
  media_real: number | null;
  meta_km_l: number | null;
  indice_pct: number | null;
  litros_meta: number | null;
  saldo_litros: number | null;
  saldo_reais: number | null;
  economia_pct: number | null;
}

export interface MediaMensalResponse {
  periodo: {
    ciclo_referencia: string | null;
    dia_inicio_ciclo: number;
    data_inicio: string | null;
    data_fim: string | null;
  };
  motorista: {
    _id: string;
    nome: string;
    matricula: string;
    rg: string;
    cpf: string;
  };
  resumo: {
    total_viagens: number;
    km_rodado: number;
    litros_combustivel: number;
    litros_arla: number;
    valor_combustivel: number;
    preco_medio_litro: number | null;
    media_real: number | null;
    meta_ponderada_km_l: number | null;
    litros_meta: number | null;
    indice_pct: number | null;
    saldo_litros: number | null;
    saldo_reais: number | null;
    economia_pct: number | null;
  };
  viagens: MediaMensalLinha[];
}

export type TipoDiaJornada = "TRABALHO" | "FOLGA" | "ATESTADO" | "FERIAS" | "MANUTENCAO_BASE";

export interface RdvTempoEspera {
  _id?: string;
  hora_inicio: string;
  hora_termino?: string;
  local?: string;
  observacao?: string;
}

export interface RdvEvento {
  _id?: string;
  data_referencia?: string;
  local?: string;
  hora_inicio: string;
  hora_termino?: string;
  categoria: string;
  motivo?: string;
}

export interface RdvOcorrencia {
  _id?: string;
  data_referencia?: string;
  local?: string;
  data_hora?: string;
  descricao: string;
  autorizado_por?: string;
}

export interface RdvAlertaClt {
  codigo: string;
  severidade: "critical" | "warning" | "info";
  data_referencia: string;
  mensagem: string;
}

export interface JornadaDiaria {
  _id: string;
  empresa_id?: string | null;
  usuario_id: string;
  veiculo_id?: string | null;
  data_referencia: string;
  ciclo_referencia: string;
  tipo_dia: TipoDiaJornada;
  cidade_folga?: string;
  inicio_jornada?: { local?: string; hora?: string; km?: number | null };
  refeicao?: { hora_inicio?: string; hora_termino?: string };
  pernoite?: { local?: string; hora_inicio?: string; km?: number | null };
  tempo_espera?: RdvTempoEspera[];
  eventos?: RdvEvento[];
  ocorrencias?: RdvOcorrencia[];
  observacoes?: string;
  fechamento_rdv_id?: string | null;
  metricas_dia?: {
    minutos_jornada_liquida: number;
    minutos_refeicao: number;
    minutos_espera: number;
    minutos_eventos: number;
    km_dia: number;
  };
  alertas?: RdvAlertaClt[];
}

export interface FechamentoRdv {
  _id: string;
  empresa_id: string;
  usuario_id: string;
  ciclo_referencia: string;
  data_inicio_ciclo: string;
  data_fim_ciclo: string;
  status: "aberto" | "aguardando_assinatura_motorista" | "assinado_motorista" | "fechado" | "retificado";
  hash_sha256?: string;
  versao_retificacao?: number;
  motivo_retificacao?: string;
  assinatura_motorista?: {
    imagem_url?: string;
    confirmado_em?: string | null;
    nome_snapshot?: string;
    rg_snapshot?: string;
    cpf_snapshot?: string;
    metodo_confirmacao?: string;
  };
  assinatura_empresa?: {
    imagem_url?: string;
    nome_snapshot?: string;
    role_snapshot?: string;
    confirmado_em?: string | null;
  };
}

export interface RdvCicloResponse {
  empresa: {
    _id: string;
    nome_empresa: string;
    cnpj: string;
    inscricao_estadual?: string;
    telefone?: string;
    endereco?: Endereco;
    foto_logo?: string;
  } | null;
  parametros_rdv: EmpresaConfiguracoes["rdv"];
  periodo: {
    ciclo_referencia: string;
    dia_inicio_ciclo: number;
    data_inicio_ciclo: string;
    data_fim_ciclo: string;
  };
  motorista: {
    _id: string;
    nome: string;
    email: string;
    cpf?: string;
    rg?: string;
    cnh?: string;
    matricula?: string;
  };
  veiculo: {
    _id: string;
    placa: string;
    modelo: string;
    numero_frota?: string;
    capacidade_carga_m3?: number | null;
  } | null;
  frente_dias: JornadaDiaria[];
  verso_eventos: RdvEvento[];
  ocorrencias: RdvOcorrencia[];
  alertas_clt: RdvAlertaClt[];
  resumo_jornada: {
    dias_trabalhados: number;
    dias_folga: number;
    dias_outros: number;
    total_minutos_jornada: number;
    total_minutos_refeicao: number;
    total_minutos_espera: number;
    total_minutos_eventos: number;
    km_rodado_total: number;
    total_ocorrencias: number;
    total_alertas_clt: number;
  };
  resumo_combustivel: {
    total_abastecimentos: number;
    total_litros: number;
    total_litros_arla: number;
    total_valor: number;
  };
  fechamento: FechamentoRdv | null;
}

export interface RdvIntegridadeResponse {
  fechamento_id: string;
  ciclo_referencia: string;
  status: string;
  versao_retificacao: number;
  integro: boolean;
  snapshot_integro: boolean;
  banco_integro: boolean;
  hash_armazenado: string;
  hash_snapshot_calculado: string;
  hash_banco_atual: string;
  assinado_motorista_em: string | null;
  assinado_empresa_em: string | null;
}

export interface PontoGps {
  _id: string;
  latitude: number;
  longitude: number;
  precisao: number | null;
  velocidade_kmh: number | null;
  altitude: number | null;
  heading: number | null;
  capturado_em: string;
}

export interface ParadaDetectada {
  inicio: string;
  fim: string;
  duracao_minutos: number;
  latitude: number;
  longitude: number;
}

export interface ExcessoVelocidade {
  capturado_em: string;
  latitude: number;
  longitude: number;
  velocidade_kmh: number;
  limite_kmh: number;
}

export interface DespesaGeolocalizada {
  _id: string;
  tipo: ExpenseCategory;
  local: string;
  valor_total: number;
  data: string;
  latitude: number;
  longitude: number;
  distancia_trilha_km: number | null;
  fora_da_rota: boolean;
}

export interface AlertaAuditoriaRota {
  codigo: string;
  severidade: "critical" | "warning" | "info";
  mensagem: string;
}

export interface AuditoriaRotaResponse {
  viagem: {
    _id: string;
    status: TripStatus;
    origem: Localidade;
    destino: Localidade;
    km_inicial: number;
    km_final: number | null;
    data_inicio: string;
    data_fim?: string | null;
    usuario_snapshot: { nome: string; email: string };
    veiculo_snapshot: { placa: string; modelo: string };
    meta_snapshot?: MetaSnapshot | null;
  };
  status_auditoria_rota: "CONFORME" | "ATENCAO" | "CRITICO" | "SEM_DADOS";
  total_pontos_brutos: number;
  total_pontos_validos: number;
  distancia_gps_km: number;
  distancia_odometro_km: number | null;
  distancia_meta_km: number | null;
  divergencia_odometro_gps_km: number | null;
  divergencia_odometro_gps_percentual: number | null;
  divergencia_meta_gps_km: number | null;
  divergencia_meta_gps_percentual: number | null;
  velocidade_maxima_kmh: number;
  velocidade_media_kmh: number;
  duracao_rastreamento_minutos: number;
  excessos_velocidade: ExcessoVelocidade[];
  paradas_detectadas: ParadaDetectada[];
  despesas_geolocalizadas: DespesaGeolocalizada[];
  alertas: AlertaAuditoriaRota[];
  pontos: PontoGps[];
  parametros_auditoria: {
    precisao_maxima_metros: number;
    tolerancia_desvio_km_percentual: number;
    velocidade_alerta_kmh: number;
    tempo_minimo_parada_minutos: number;
  };
}
