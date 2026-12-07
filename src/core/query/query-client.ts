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
