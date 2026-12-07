import type { UserRole } from "@/types/domain";
import "next-auth";
import "next-auth/jwt";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      nome: string;
      email: string;
      role: UserRole;
      isAdmin: boolean;
      empresa_id: string | null;
      foto_perfil: string;
      status: "ativo" | "inativo";
      authProvider: "local" | "google";
    };
    error?: "RefreshAccessTokenError";
  }

  interface User {
    id: string;
    nome: string;
    email: string;
    role: UserRole;
    isAdmin: boolean;
    empresa_id: string | null;
    foto_perfil: string;
    status: "ativo" | "inativo";
    authProvider: "local" | "google";
    accessToken: string;
    refreshToken: string;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id: string;
    nome: string;
    email: string;
    role: UserRole;
    isAdmin: boolean;
    empresa_id: string | null;
    foto_perfil: string;
    status: "ativo" | "inativo";
    authProvider: "local" | "google";
    accessToken: string;
    refreshToken: string;
    accessTokenExpires: number;
    error?: "RefreshAccessTokenError";
  }
}
