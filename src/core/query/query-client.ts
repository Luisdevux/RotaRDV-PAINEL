import { QueryClient } from "@tanstack/react-query";
import { ApiClientError } from "../api/api-client";

export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: (failureCount, error) => {
          if (error instanceof ApiClientError && (error.status === 401 || error.status === 403 || error.status === 404)) {
            return false;
          }
          return failureCount < 1;
        },
        refetchOnWindowFocus: false,
        staleTime: 15_000,
      },
    },
  });
}

export const queryKeys = {
  analytics: {
    dashboard: (params: Record<string, unknown>) => ["analytics", "dashboard", params] as const,
    saas: ["analytics", "saas"] as const,
  },
  empresas: {
    all: ["empresas"] as const,
    list: (params: Record<string, unknown>) => ["empresas", "list", params] as const,
    detail: (id: string) => ["empresas", "detail", id] as const,
    config: (id: string) => ["empresas", "config", id] as const,
  },
  auditoria: {
    all: ["auditoria"] as const,
    list: (params: Record<string, unknown>) => ["auditoria", "list", params] as const,
  },
  metas: {
    all: ["metas"] as const,
    list: (params: Record<string, unknown>) => ["metas", "list", params] as const,
    ranking: (params: Record<string, unknown>) => ["metas", "ranking", params] as const,
  },
  jornadas: {
    all: ["jornadas"] as const,
    list: (params: Record<string, unknown>) => ["jornadas", "list", params] as const,
    fechamentos: (params: Record<string, unknown>) => ["rdv-fechamentos", params] as const,
  },
  viagens: {
    all: ["viagens"] as const,
    list: (params: Record<string, unknown>) => ["viagens", "list", params] as const,
    detail: (id: string) => ["viagens", "detail", id] as const,
  },
  despesas: {
    all: ["despesas"] as const,
    list: (params: Record<string, unknown>) => ["despesas", "list", params] as const,
    byTrip: (viagemId: string) => ["despesas", "trip", viagemId] as const,
  },
  veiculos: {
    all: ["veiculos"] as const,
    list: (params: Record<string, unknown>) => ["veiculos", "list", params] as const,
  },
  motoristas: {
    all: ["motoristas"] as const,
    list: (params: Record<string, unknown>) => ["motoristas", "list", params] as const,
  },
  equipe: {
    all: ["equipe"] as const,
    list: (params: Record<string, unknown>) => ["equipe", "list", params] as const,
  },
  perfil: {
    me: (id: string) => ["perfil", id] as const,
  },
};
