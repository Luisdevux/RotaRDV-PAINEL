import { NextRequest, NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";
import { getAuthSecret, getServerApiUrl } from "@/server/api-url";

export const dynamic = "force-dynamic";

/**
 * Revoga o refresh token diretamente no backend da API antes do signOut do NextAuth.
 */
export async function POST(req: NextRequest) {
  try {
    const token = await getToken({ req, secret: getAuthSecret() });
    if (token?.accessToken) {
      await fetch(`${getServerApiUrl()}/logout`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token.accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ access_token: token.accessToken }),
        cache: "no-store",
      }).catch(() => undefined);
    }
  } catch {
    // Sempre permite concluir o logout local mesmo se a API estiver temporariamente offline
  }

  return NextResponse.json({ ok: true });
}
