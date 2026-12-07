import { apiClient } from "@/core/api/api-client";
import type {
  AnalyticsDashboardResponse,
  AnalyticsPeriod,
  AnalyticsSaasResponse,
} from "@/types/domain";

export interface AnalyticsDashboardParams {
  empresa_id?: string | null;
  incluir_filiais?: boolean;
  periodo?: Exclude<AnalyticsPeriod, "custom">;
  data_inicio?: string;
  data_fim?: string;
  veiculo_id?: string;
  usuario_id?: string;
}

export const analyticsApi = {
  getDashboard: (params: AnalyticsDashboardParams) =>
    apiClient.get<AnalyticsDashboardResponse>("analytics/dashboard", {
      empresa_id: params.empresa_id || undefined,
      incluir_filiais: params.incluir_filiais ? "true" : undefined,
      periodo: params.data_inicio || params.data_fim ? undefined : params.periodo || "30d",
      data_inicio: params.data_inicio || undefined,
      data_fim: params.data_fim || undefined,
      veiculo_id: params.veiculo_id || undefined,
      usuario_id: params.usuario_id || undefined,
    }),

  getSaasOverview: () => apiClient.get<AnalyticsSaasResponse>("analytics/saas"),
};
