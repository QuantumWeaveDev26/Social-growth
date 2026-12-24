import { NextRequest, NextResponse } from "next/server";
import { gatewayKeyOk } from "@/lib/trends";
import { saveSearch, searchPlan } from "@/lib/research";

export const dynamic = "force-dynamic";

/** For the n8n "competitor ads" workflow: this week's searches still to make, as SearchApi parameters. */
export async function GET(req: NextRequest) {
  if (!gatewayKeyOk(req.headers.get("x-qw-key"))) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  return NextResponse.json(searchPlan(), { headers: { "Cache-Control": "no-store" } });
}

/** One search's answer: { niche, week, kind, value, response } (or error instead of response). */
export async function POST(req: NextRequest) {
  if (!gatewayKeyOk(req.headers.get("x-qw-key"))) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const b = await req.json().catch(() => null);
  if (!b || typeof b.niche !== "string" || typeof b.week !== "string" || typeof b.kind !== "string" || typeof b.value !== "string") {
    return NextResponse.json({ error: "niche, week, kind and value are required" }, { status: 400 });
  }
  try {
    return NextResponse.json({ ok: true, ...saveSearch({ niche: b.niche, week: b.week, kind: b.kind, value: b.value, response: b.response, error: typeof b.error === "string" ? b.error : undefined }) });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
}
