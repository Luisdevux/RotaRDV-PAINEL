import { NextResponse, type NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";
import { getAuthSecret } from "@/server/api-url";

const PUBLIC_AUTH_ROUTES = ["/login", "/cadastro", "/esqueci-senha", "/redefinir-senha"];
const PROTECTED_PREFIXES = [
  "/dashboard",
  "/relatorios",
  "/metas",
  "/rdv-jornada",
  "/viagens",
  "/despesas",
  "/veiculos",
  "/motoristas",
  "/empresas",
  "/equipe",
  "/auditoria",
  "/administrativo",
  "/empresa",
  "/perfil",
];

const ADMIN_ONLY_PREFIXES = ["/empresas"];

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/api") ||
    pathname === "/favicon.ico"
  ) {
    return NextResponse.next();
  }

  const secret = getAuthSecret();
  const token = await getToken({ req, secret });

  const isSessionValid = Boolean(
    token && token.error !== "RefreshAccessTokenError" && token.role !== "motorista",
  );
  const isPublicAuthRoute = PUBLIC_AUTH_ROUTES.some((p) => pathname.startsWith(p));
  const isProtectedRoute = PROTECTED_PREFIXES.some((p) => pathname.startsWith(p));

  if (token?.role === "motorista" && isProtectedRoute) {
    return NextResponse.redirect(new URL("/login?error=MotoristaRestrito", req.url));
  }

  if (isSessionValid && isPublicAuthRoute) {
    return NextResponse.redirect(new URL("/dashboard", req.url));
  }

  if (!isSessionValid && isProtectedRoute) {
    const loginUrl = new URL("/login", req.url);
    if (token?.error === "RefreshAccessTokenError") {
      loginUrl.searchParams.set("error", "SessionExpired");
    } else if (pathname !== "/dashboard") {
      loginUrl.searchParams.set("callbackUrl", pathname);
    }
    return NextResponse.redirect(loginUrl);
  }

  // RBAC server-side por rota
  if (isSessionValid && token) {
    const isAdminRoute = ADMIN_ONLY_PREFIXES.some((p) => pathname.startsWith(p));
    if (isAdminRoute && token.role !== "superAdmin" && token.role !== "admin") {
      return NextResponse.redirect(new URL("/dashboard", req.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|api/).*)"],
};
