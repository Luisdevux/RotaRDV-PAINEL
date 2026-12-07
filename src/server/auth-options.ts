import type { NextAuthOptions } from "next-auth";
import type { JWT } from "next-auth/jwt";
import CredentialsProvider from "next-auth/providers/credentials";
import GoogleProvider from "next-auth/providers/google";
import type { UserRole } from "@/types/domain";
import { getAuthSecret, getServerApiUrl, isGoogleAuthEnabled } from "./api-url";

const ALLOWED_PANEL_ROLES = new Set<UserRole>(["superAdmin", "admin", "gestor"]);
export const SESSION_MAX_AGE_SECONDS = 3 * 24 * 60 * 60; // 3 dias (alinhado ao refresh token da API)

export function decodeJwtExpirationMs(accessToken: string): number {
  try {
    const parts = accessToken.split(".");
    if (parts.length !== 3 || !parts[1]) return Date.now() + 90_000;
    const payload = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8")) as { exp?: number };
    if (typeof payload.exp === "number") {
      // Margem de 20s antes da expiração real para renovação proativa
      return payload.exp * 1000 - 20_000;
    }
  } catch {
    // fallback
  }
  return Date.now() + 90_000;
}

function normalizeRole(raw: unknown): UserRole {
  if (raw === "superAdmin" || raw === "admin" || raw === "gestor" || raw === "motorista") {
    return raw;
  }
  return "motorista";
}

function extractApiError(json: Record<string, unknown>, fallback: string): string {
  const errors = Array.isArray(json.errors) ? (json.errors as Array<{ message?: string }>) : [];
  if (errors[0]?.message) return errors[0].message;
  if (typeof json.message === "string" && json.message.trim()) return json.message;
  return fallback;
}

export async function refreshApiTokenServer(token: JWT): Promise<JWT> {
  try {
    const res = await fetch(`${getServerApiUrl()}/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh_token: token.refreshToken }),
      cache: "no-store",
    });

    const json = (await res.json().catch(() => ({}))) as {
      data?: { user?: Record<string, unknown> };
    };

    if (!res.ok) {
      return { ...token, error: "RefreshAccessTokenError" };
    }

    const userObj = json.data?.user;
    const newAccessToken = String(userObj?.accessToken || userObj?.accesstoken || "");
    const newRefreshToken = String(userObj?.refreshtoken || token.refreshToken || "");

    if (!newAccessToken) {
      return { ...token, error: "RefreshAccessTokenError" };
    }

    const role = userObj?.role ? normalizeRole(userObj.role) : token.role;

    return {
      ...token,
      nome: typeof userObj?.nome === "string" ? userObj.nome : token.nome,
      email: typeof userObj?.email === "string" ? userObj.email : token.email,
      role,
      isAdmin: role === "admin" || role === "superAdmin",
      empresa_id:
        userObj?.empresa_id !== undefined
          ? (userObj.empresa_id ? String(userObj.empresa_id) : null)
          : token.empresa_id,
      foto_perfil: typeof userObj?.foto_perfil === "string" ? userObj.foto_perfil : token.foto_perfil,
      status: userObj?.status === "inativo" ? "inativo" : "ativo",
      accessToken: newAccessToken,
      refreshToken: newRefreshToken,
      accessTokenExpires: decodeJwtExpirationMs(newAccessToken),
      error: undefined,
    };
  } catch {
    return { ...token, error: "RefreshAccessTokenError" };
  }
}

async function fetchLatestUserProfile(token: JWT): Promise<JWT> {
  try {
    const res = await fetch(`${getServerApiUrl()}/usuarios/${encodeURIComponent(token.id)}`, {
      method: "GET",
      headers: { Authorization: `Bearer ${token.accessToken}` },
      cache: "no-store",
    });
    if (!res.ok) return token;
    const json = (await res.json().catch(() => ({}))) as { data?: Record<string, unknown> };
    const u = json.data;
    if (!u) return token;
    const role = u.role ? normalizeRole(u.role) : token.role;
    return {
      ...token,
      nome: typeof u.nome === "string" ? u.nome : token.nome,
      email: typeof u.email === "string" ? u.email : token.email,
      role,
      isAdmin: role === "admin" || role === "superAdmin",
      empresa_id: u.empresa_id ? String(u.empresa_id) : null,
      foto_perfil: typeof u.foto_perfil === "string" ? u.foto_perfil : "",
      status: u.status === "inativo" ? "inativo" : "ativo",
    };
  } catch {
    return token;
  }
}

function buildProviders(): NextAuthOptions["providers"] {
  const providers: NextAuthOptions["providers"] = [
    CredentialsProvider({
      name: "Credenciais",
      credentials: {
        email: { label: "E-mail", type: "email" },
        senha: { label: "Senha", type: "password" },
      },
      async authorize(credentials) {
        const email = credentials?.email?.trim().toLowerCase() ?? "";
        const senha = credentials?.senha ?? "";
        if (!email || !senha) {
          throw new Error("Informe e-mail e senha para entrar.");
        }

        const res = await fetch(`${getServerApiUrl()}/login`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, senha }),
          cache: "no-store",
        });

        const json = (await res.json().catch(() => ({}))) as {
          message?: string;
          errors?: Array<{ message?: string }>;
          data?: { user?: Record<string, unknown> };
        };

        if (!res.ok) {
          throw new Error(extractApiError(json, "E-mail ou senha inválidos."));
        }

        const u = json.data?.user;
        if (!u) {
          throw new Error("Resposta inválida do servidor de autenticação.");
        }

        const role = normalizeRole(u.role);
        if (!ALLOWED_PANEL_ROLES.has(role)) {
          throw new Error(
            "Acesso restrito: contas de motorista devem utilizar o aplicativo mobile RotaRDV.",
          );
        }

        const accessToken = String(u.accessToken || u.accesstoken || "");
        const refreshToken = String(u.refreshtoken || "");
        if (!accessToken || !refreshToken) {
          throw new Error("Falha ao receber credenciais de sessão da API.");
        }

        return {
          id: String(u._id || ""),
          nome: String(u.nome || email),
          email: String(u.email || email),
          role,
          isAdmin: role === "admin" || role === "superAdmin",
          empresa_id: u.empresa_id ? String(u.empresa_id) : null,
          foto_perfil: String(u.foto_perfil || ""),
          status: u.status === "inativo" ? "inativo" : "ativo",
          authProvider: u.authProvider === "google" ? "google" : "local",
          accessToken,
          refreshToken,
        };
      },
    }),
  ];

  if (isGoogleAuthEnabled()) {
    providers.push(
      GoogleProvider({
        clientId: process.env.GOOGLE_CLIENT_ID!.trim(),
        clientSecret: process.env.GOOGLE_CLIENT_SECRET!.trim(),
      }),
    );
  }

  return providers;
}

/**
 * Monta as opções do NextAuth em tempo de execução (lazy), garantindo que:
 * 1. O build Docker/CI funcione sem precisar de segredos em tempo de build;
 * 2. Variáveis injetadas em runtime (NEXTAUTH_SECRET, GOOGLE_CLIENT_ID/SECRET) sejam lidas dinamicamente.
 */
export function getAuthOptions(): NextAuthOptions {
  return {
    secret: getAuthSecret(),
    session: {
      strategy: "jwt",
      maxAge: SESSION_MAX_AGE_SECONDS,
    },
    pages: {
      signIn: "/login",
      error: "/login",
    },
    providers: buildProviders(),
    callbacks: {
      async signIn({ user, account }) {
        if (account?.provider === "google") {
          if (!account.id_token) return "/login?error=GoogleTokenAusente";
          try {
            const res = await fetch(`${getServerApiUrl()}/google`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ idToken: account.id_token }),
              cache: "no-store",
            });
            const json = (await res.json().catch(() => ({}))) as {
              data?: { user?: Record<string, unknown> };
            };
            if (!res.ok || !json.data?.user) {
              return `/login?error=${res.status === 404 ? "ContaNaoEncontrada" : "GoogleAuthFalhou"}`;
            }
            const u = json.data.user;
            const role = normalizeRole(u.role);
            if (!ALLOWED_PANEL_ROLES.has(role)) {
              return "/login?error=MotoristaRestrito";
            }
            user.id = String(u._id || "");
            user.nome = String(u.nome || user.name || "");
            user.email = String(u.email || user.email || "");
            user.role = role;
            user.isAdmin = role === "admin" || role === "superAdmin";
            user.empresa_id = u.empresa_id ? String(u.empresa_id) : null;
            user.foto_perfil = String(u.foto_perfil || user.image || "");
            user.status = u.status === "inativo" ? "inativo" : "ativo";
            user.authProvider = "google";
            user.accessToken = String(u.accessToken || u.accesstoken || "");
            user.refreshToken = String(u.refreshtoken || "");
            return true;
          } catch {
            return "/login?error=ApiIndisponivel";
          }
        }
        return true;
      },

      async jwt({ token, user, trigger }) {
        if (user) {
          return {
            ...token,
            id: user.id,
            nome: user.nome,
            email: user.email,
            role: user.role,
            isAdmin: user.isAdmin,
            empresa_id: user.empresa_id,
            foto_perfil: user.foto_perfil,
            status: user.status,
            authProvider: user.authProvider,
            accessToken: user.accessToken,
            refreshToken: user.refreshToken,
            accessTokenExpires: decodeJwtExpirationMs(user.accessToken),
            error: undefined,
          };
        }

        if (token.error === "RefreshAccessTokenError") {
          return token;
        }

        let currentToken = token;
        if (Date.now() >= (currentToken.accessTokenExpires || 0)) {
          currentToken = await refreshApiTokenServer(currentToken);
        }

        if (trigger === "update" && currentToken.error !== "RefreshAccessTokenError") {
          currentToken = await fetchLatestUserProfile(currentToken);
        }

        return currentToken;
      },

      /**
       * SEGURANÇA BFF: NUNCA expõe accessToken nem refreshToken ao browser!
       * Todas as chamadas à API passam pelo proxy server-side `/api/proxy/*`.
       */
      async session({ session, token }) {
        session.user = {
          id: token.id,
          nome: token.nome,
          email: token.email,
          role: token.role,
          isAdmin: token.isAdmin,
          empresa_id: token.empresa_id,
          foto_perfil: token.foto_perfil,
          status: token.status,
          authProvider: token.authProvider,
        };
        if (token.error) {
          session.error = token.error;
        }
        return session;
      },
    },
  };
}
