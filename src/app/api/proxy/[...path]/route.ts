import { NextRequest, NextResponse } from "next/server";
import { encode, getToken, type JWT } from "next-auth/jwt";
import { getAuthSecret, getServerApiUrl } from "@/server/api-url";
import { refreshApiTokenServer, SESSION_MAX_AGE_SECONDS } from "@/server/auth-options";

export const dynamic = "force-dynamic";

const ALLOWED_PREFIXES = new Set([
  "analytics",
  "audit-logs",
  "relatorios",
  "rotas-metas",
  "jornadas",
  "rdv-fechamentos",
  "empresas",
  "usuarios",
  "veiculos",
  "viagens",
  "despesas",
  "password",
  "health",
]);

function getSessionCookieName(req: NextRequest): string {
  if (req.cookies.has("__Secure-next-auth.session-token")) {
    return "__Secure-next-auth.session-token";
  }
  return "next-auth.session-token";
}

function buildTargetUrl(segments: string[], search: string): string | null {
  if (!segments.length) return null;
  const first = segments[0];
  if (!first || !ALLOWED_PREFIXES.has(first)) return null;
  if (segments.some((s) => !s || s === "." || s === ".." || s.includes("\\"))) return null;
  const safePath = segments.map((s) => encodeURIComponent(s)).join("/");
  return `${getServerApiUrl()}/${safePath}${search}`;
}

async function forwardUpstream(
  method: string,
  targetUrl: string,
  accessToken: string,
  contentType: string | null,
  bodyBuffer: ArrayBuffer | null,
): Promise<Response> {
  const headers = new Headers();
  headers.set("Authorization", `Bearer ${accessToken}`);
  if (contentType) {
    headers.set("Content-Type", contentType);
  }

  return fetch(targetUrl, {
    method,
    headers,
    body: bodyBuffer && method !== "GET" && method !== "HEAD" ? bodyBuffer : undefined,
    cache: "no-store",
  });
}

async function handleProxy(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> },
) {
  const { path: segments } = await context.params;
  const targetUrl = buildTargetUrl(segments, req.nextUrl.search);
  if (!targetUrl) {
    return NextResponse.json(
      { message: "Endpoint não permitido pelo proxy BFF.", data: null, errors: [] },
      { status: 403 },
    );
  }

  const secret = getAuthSecret();
  let token = (await getToken({ req, secret })) as JWT | null;

  if (!token || !token.accessToken || token.error === "RefreshAccessTokenError") {
    return NextResponse.json(
      { message: "Sessão expirada. Faça login novamente.", data: null, errors: [] },
      { status: 401 },
    );
  }

  let refreshedToken: JWT | null = null;
  if (Date.now() >= (token.accessTokenExpires || 0)) {
    const next = await refreshApiTokenServer(token);
    if (next.error === "RefreshAccessTokenError") {
      return NextResponse.json(
        { message: "Sessão expirada. Faça login novamente.", data: null, errors: [] },
        { status: 401 },
      );
    }
    token = next;
    refreshedToken = next;
  }

  const method = req.method.toUpperCase();
  const contentType = req.headers.get("content-type");
  const bodyBuffer = method !== "GET" && method !== "HEAD" ? await req.arrayBuffer() : null;

  let upstream: Response;
  try {
    upstream = await forwardUpstream(method, targetUrl, token.accessToken, contentType, bodyBuffer);

    // A API retorna HTTP 498 (INVALID_TOKEN) quando o Access Token expira!
    if ((upstream.status === 498 || upstream.status === 401) && token.refreshToken) {
      const next = await refreshApiTokenServer(token);
      if (next.error !== "RefreshAccessTokenError" && next.accessToken) {
        token = next;
        refreshedToken = next;
        upstream = await forwardUpstream(method, targetUrl, token.accessToken, contentType, bodyBuffer);
      } else {
        return NextResponse.json(
          { message: "Sessão expirada. Faça login novamente.", data: null, errors: [] },
          { status: 401 },
        );
      }
    }
  } catch {
    return NextResponse.json(
      { message: "Não foi possível comunicar com a API RotaRDV.", data: null, errors: [] },
      { status: 502 },
    );
  }

  const responseText = await upstream.arrayBuffer();
  const status = upstream.status === 498 ? 401 : upstream.status;
  const outHeaders = new Headers();
  const upstreamType = upstream.headers.get("content-type");
  if (upstreamType) outHeaders.set("Content-Type", upstreamType);
  outHeaders.set("Cache-Control", "no-store");

  const response = new NextResponse(responseText, { status, headers: outHeaders });

  // Persiste o novo JWT criptografado no cookie HttpOnly quando houve refresh silencioso
  if (refreshedToken) {
    const cookieName = getSessionCookieName(req);
    const encoded = await encode({
      token: refreshedToken,
      secret,
      maxAge: SESSION_MAX_AGE_SECONDS,
    });
    response.cookies.set(cookieName, encoded, {
      httpOnly: true,
      sameSite: "lax",
      secure: cookieName.startsWith("__Secure-") || process.env.NODE_ENV === "production",
      path: "/",
      maxAge: SESSION_MAX_AGE_SECONDS,
    });
  }

  return response;
}

export const GET = handleProxy;
export const POST = handleProxy;
export const PUT = handleProxy;
export const PATCH = handleProxy;
export const DELETE = handleProxy;
