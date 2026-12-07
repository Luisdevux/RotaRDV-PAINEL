/**
 * Resolve a URL base da API exclusivamente no servidor (BFF) em tempo de execução.
 * Permite usar a mesma imagem Docker em Dev, QA e Produção via ConfigMap/env.
 */
export function getServerApiUrl(): string {
  const raw =
    process.env.API_URL_SERVER_SIDED?.trim() ||
    process.env.NEXT_PUBLIC_API_URL?.trim() ||
    "http://localhost:5040";
  return raw.replace(/\/+$/, "");
}

export function getAuthSecret(): string {
  const secret = process.env.NEXTAUTH_SECRET?.trim();
  const isBuildPhase = process.env.NEXT_PHASE === "phase-production-build";
  if (!secret && process.env.NODE_ENV === "production" && !isBuildPhase) {
    throw new Error("FATAL: NEXTAUTH_SECRET não está configurado em produção.");
  }
  return secret || "rotardv-build-or-dev-placeholder-secret";
}

export function isGoogleAuthEnabled(): boolean {
  return Boolean(process.env.GOOGLE_CLIENT_ID?.trim() && process.env.GOOGLE_CLIENT_SECRET?.trim());
}
