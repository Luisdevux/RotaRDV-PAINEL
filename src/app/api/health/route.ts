import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({
    ok: true,
    service: "rotardv-painel",
    timestamp: new Date().toISOString(),
  });
}
