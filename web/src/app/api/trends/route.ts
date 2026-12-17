import { NextRequest, NextResponse } from "next/server";
import { gatewayKeyOk, saveTrends, scanPeriod, scanTargets } from "@/lib/trends";

export const dynamic = "force-dynamic";

/** For the n8n weekly trend scan: which week to research and which industries our clients are in. */
export async function GET(req: NextRequest) {
  if (!gatewayKeyOk(req.headers.get("x-qw-key"))) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  return NextResponse.json({ period: scanPeriod(), industries: scanTargets() }, { headers: { "Cache-Control": "no-store" } });
}

/** The scan posts { period, general, industries: { "<industry>": "notes" } }. */
export async function POST(req: NextRequest) {
  if (!gatewayKeyOk(req.headers.get("x-qw-key"))) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => null);
  if (!body || typeof body.period !== "string") return NextResponse.json({ error: "period is required" }, { status: 400 });
  const industries = body.industries && typeof body.industries === "object" ? body.industries : {};
  const clean: Record<string, string> = {};
  for (const [k, v] of Object.entries(industries)) if (typeof v === "string") clean[k] = v;
  try {
    const saved = saveTrends(body.period, typeof body.general === "string" ? body.general : "", clean);
    return NextResponse.json({ ok: true, period: body.period, saved });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
}
