import { NextRequest, NextResponse } from "next/server";
import { getServerApiUrl } from "@/server/api-url";

export const dynamic = "force-dynamic";

const PUBLIC_PATHS = new Set(["signup", "recover", "password/reset", "health"]);

async function handlePublic(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> },
) {
  const { path: segments } = await context.params;
  const joined = segments.join("/");
  if (!PUBLIC_PATHS.has(joined)) {
    return NextResponse.json(
      { message: "Rota pública não permitida.", data: null, errors: [] },
      { status: 403 },
    );
  }

  const targetUrl = `${getServerApiUrl()}/${joined}${req.nextUrl.search}`;
  const method = req.method.toUpperCase();
  const body = method !== "GET" && method !== "HEAD" ? await req.arrayBuffer() : undefined;
  const contentType = req.headers.get("content-type");

  try {
    const upstream = await fetch(targetUrl, {
      method,
      headers: contentType ? { "Content-Type": contentType } : undefined,
      body,
      cache: "no-store",
    });

    const data = await upstream.arrayBuffer();
    const headers = new Headers();
    const ct = upstream.headers.get("content-type");
    if (ct) headers.set("Content-Type", ct);
    headers.set("Cache-Control", "no-store");

    return new NextResponse(data, { status: upstream.status, headers });
  } catch {
    return NextResponse.json(
      { message: "Serviço de autenticação indisponível no momento.", data: null, errors: [] },
      { status: 502 },
    );
  }
}

export const GET = handlePublic;
export const POST = handlePublic;
export const PATCH = handlePublic;
