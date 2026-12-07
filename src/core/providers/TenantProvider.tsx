"use client";

import * as React from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useSession } from "next-auth/react";
import { apiClient } from "@/core/api/api-client";
import { queryKeys } from "@/core/query/query-client";
import type { Empresa, PaginatedResponse } from "@/types/domain";

const STORAGE_EMPRESA_KEY = "rotardv_active_empresa_id";
const STORAGE_FILIAIS_KEY = "rotardv_incluir_filiais";

interface TenantContextValue {
  empresas: Empresa[];
  activeEmpresaId: string | null;
  activeEmpresa: Empresa | null;
  incluirFiliais: boolean;
  canSwitchTenant: boolean;
  hasMultipleEmpresas: boolean;
  isGlobalMode: boolean;
  isLoading: boolean;
  isReady: boolean;
  setActiveEmpresaId: (id: string | null) => void;
  setIncluirFiliais: (value: boolean) => void;
  refreshTenants: () => Promise<void>;
}

const TenantContext = React.createContext<TenantContextValue | null>(null);

export function TenantProvider({ children }: { children: React.ReactNode }) {
  const { data: session, status } = useSession();
  const qc = useQueryClient();
  const user = session?.user;
  const isAuthenticated = status === "authenticated" && Boolean(user) && !session?.error;
  const isSuperAdmin = user?.role === "superAdmin";
  const isAdmin = user?.role === "admin";
  const canSwitchTenant = isSuperAdmin || isAdmin;

  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [incluirFiliais, setIncluirFiliaisState] = React.useState(false);
  const [hydratedStorage, setHydratedStorage] = React.useState(false);

  React.useEffect(() => {
    try {
      const savedId = window.localStorage.getItem(STORAGE_EMPRESA_KEY);
      if (savedId) setSelectedId(savedId === "__GLOBAL__" ? null : savedId);
      const savedFiliais = window.localStorage.getItem(STORAGE_FILIAIS_KEY);
      if (savedFiliais === "true") setIncluirFiliaisState(true);
    } catch {
      // ignore
    } finally {
      setHydratedStorage(true);
    }
  }, []);

  const empresasQuery = useQuery({
    queryKey: queryKeys.empresas.list({ todos: true, scope: user?.id }),
    queryFn: () => apiClient.get<PaginatedResponse<Empresa>>("empresas", { todos: true }),
    enabled: isAuthenticated && (isSuperAdmin || Boolean(user?.empresa_id)),
    staleTime: 60_000,
  });

  const empresas = React.useMemo(() => empresasQuery.data?.docs ?? [], [empresasQuery.data]);

  // Determina a empresa ativa válida sem race conditions
  const activeEmpresaId = React.useMemo<string | null>(() => {
    if (!isAuthenticated || !user) return null;
    if (user.role === "gestor") {
      return user.empresa_id || empresas[0]?._id || null;
    }
    if (isSuperAdmin) {
      if (selectedId && empresas.some((e) => e._id === selectedId)) return selectedId;
      return null; // null para superAdmin = Visão Global SaaS!
    }
    // Admin de transportadora (Matriz + Filiais)
    if (selectedId && empresas.some((e) => e._id === selectedId)) {
      return selectedId;
    }
    return user.empresa_id || empresas[0]?._id || null;
  }, [isAuthenticated, user, isSuperAdmin, selectedId, empresas]);

  const activeEmpresa = React.useMemo(
    () => (activeEmpresaId ? empresas.find((e) => e._id === activeEmpresaId) ?? null : null),
    [activeEmpresaId, empresas],
  );

  const setActiveEmpresaId = React.useCallback((id: string | null) => {
    setSelectedId(id);
    try {
      window.localStorage.setItem(STORAGE_EMPRESA_KEY, id ?? "__GLOBAL__");
    } catch {
      // ignore
    }
  }, []);

  const setIncluirFiliais = React.useCallback((value: boolean) => {
    setIncluirFiliaisState(value);
    try {
      window.localStorage.setItem(STORAGE_FILIAIS_KEY, String(value));
    } catch {
      // ignore
    }
  }, []);

  const refreshTenants = React.useCallback(async () => {
    await qc.invalidateQueries({ queryKey: queryKeys.empresas.all });
  }, [qc]);

  const isLoading = status === "loading" || !hydratedStorage || (isAuthenticated && empresasQuery.isLoading);
  const isReady = isAuthenticated && hydratedStorage && !empresasQuery.isLoading;

  const value: TenantContextValue = {
    empresas,
    activeEmpresaId,
    activeEmpresa,
    incluirFiliais: isAdmin ? incluirFiliais : false,
    canSwitchTenant,
    hasMultipleEmpresas: empresas.length > 1,
    isGlobalMode: isSuperAdmin && activeEmpresaId === null,
    isLoading,
    isReady,
    setActiveEmpresaId,
    setIncluirFiliais,
    refreshTenants,
  };

  return <TenantContext.Provider value={value}>{children}</TenantContext.Provider>;
}

export function useTenant(): TenantContextValue {
  const ctx = React.useContext(TenantContext);
  if (!ctx) throw new Error("useTenant deve ser usado dentro de TenantProvider.");
  return ctx;
}
