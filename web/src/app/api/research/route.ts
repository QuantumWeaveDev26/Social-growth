import { NextRequest, NextResponse } from "next/server";
import { gatewayKeyOk } from "@/lib/trends";
import { saveSearch } from "@/lib/research";
import { claimSearches, saveSearchesLeft } from "@/lib/researchRun";

export const dynamic = "force-dynamic";

/** For the n8n "competitor ads" workflow: the searches to make, as SearchApi parameters. ?run=<id> for a run started in the app. */
export async function GET(req: NextRequest) {
  if (!gatewayKeyOk(req.headers.get("x-qw-key"))) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  return NextResponse.json(claimSearches(req.nextUrl.searchParams.get("run")), { headers: { "Cache-Control": "no-store" } });
}

/** One search's answer: { niche, week, kind, value, response } (or error instead of response), or SearchApi's { account }. */
export async function POST(req: NextRequest) {
  if (!gatewayKeyOk(req.headers.get("x-qw-key"))) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const b = await req.json().catch(() => null);
  if (b?.account) return NextResponse.json({ ok: saveSearchesLeft(b) });
  if (!b || typeof b.niche !== "string" || typeof b.week !== "string" || typeof b.kind !== "string" || typeof b.value !== "string") {
    return NextResponse.json({ error: "niche, week, kind and value are required" }, { status: 400 });
  }
  try {
    return NextResponse.json({ ok: true, ...saveSearch({ niche: b.niche, week: b.week, kind: b.kind, value: b.value, response: b.response, error: typeof b.error === "string" ? b.error : undefined }) });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
}
