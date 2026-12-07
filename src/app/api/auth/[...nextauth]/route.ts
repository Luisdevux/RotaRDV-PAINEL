import type { NextRequest } from "next/server";
import NextAuth from "next-auth";
import { getAuthOptions } from "@/server/auth-options";

export const dynamic = "force-dynamic";

async function handler(
  req: NextRequest,
  context: { params: Promise<{ nextauth: string[] }> },
) {
  const authHandler = NextAuth(getAuthOptions());
  return authHandler(req, context);
}

export { handler as GET, handler as POST };
