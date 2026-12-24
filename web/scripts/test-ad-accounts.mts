// Offline checks for finding a client's ad account. Uses a temporary database and a fake Meta; nothing leaves this machine.
//   npx tsx scripts/test-ad-accounts.mts
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ad-accounts-"));
process.env.DATABASE_URL = `file:${path.join(dir, "test.db")}`;
process.env.TOKEN_KEY = "0".repeat(64);
process.env.META_ADS_TOKEN = "test-token";
execFileSync("npx", ["drizzle-kit", "push", "--force"], { env: process.env, stdio: "ignore" }); // the temporary database only

const OURS = "1157333117463456";
let shared: Array<Record<string, unknown>> = [];
let pageBiz: Record<string, string | null> = {}; // null = Meta refuses to say
let refusePromoted = false;
const calls: string[] = [];
globalThis.fetch = (async (input: string | URL, init?: RequestInit) => {
  const u = new URL(String(input));
  assert.equal(init?.method || "GET", "GET", "nothing may be changed in Meta");
  calls.push(u.pathname);
  const send = (j: unknown, status = 200) => new Response(JSON.stringify(j), { status });
  if (u.pathname.endsWith("/me/adaccounts")) {
    if (refusePromoted && u.searchParams.get("fields")!.includes("promote_pages")) return send({ error: { message: "no", code: 100 } }, 400);
    const strip = (a: Record<string, unknown>) => { const { promote_pages: _, ...rest } = a; void _; return rest; };
    return send({ data: refusePromoted ? shared.map(strip) : shared });
  }
  const id = u.pathname.split("/").pop()!;
  const b = pageBiz[id];
  if (b === null) return send({ error: { message: "no permission", code: 200 } }, 403);
  return send({ id, ...(b ? { business: { id: b, name: `Portfolio ${b}` } } : {}) });
}) as typeof fetch;

const { db, schema } = await import("../src/db");
const { adAccountOf, setAdAccount } = await import("../src/lib/campaigns");
const lib = await import("../src/lib/adAccounts");
const realNow = Date.now;
let skew = 0;
Date.now = () => realNow() + skew;

const acc = (id: string, name: string, business: string | null, promoted: string[] = [], account_status = 1) =>
  ({ id, name, account_status, currency: "INR", ...(business ? { business: { id: business, name: "B" } } : {}), promote_pages: { data: promoted.map((p) => ({ id: p })) } });

async function run(o: { accounts: typeof shared; biz: Record<string, string | null>; other?: { page: string; account?: string }; noPromoted?: boolean; before?: (id: string) => void }) {
  db.delete(schema.customers).run(); db.delete(schema.metaConnections).run(); db.delete(schema.campaigns).run();
  skew += 10 * 60_000; // past the 2 minute memory
  shared = o.accounts; pageBiz = o.biz; refusePromoted = !!o.noPromoted;
  const add = (name: string, page: string) => {
    const c = db.insert(schema.customers).values({ businessName: name }).returning().get();
    db.insert(schema.metaConnections).values({ customerId: c.id, mode: "live", pageId: page, pageName: name }).run();
    return c.id;
  };
  const id = add("Custom Teamwear", "P1");
  if (o.other) { const x = add("Other Client", o.other.page); if (o.other.account) setAdAccount(x, o.other.account); }
  o.before?.(id);
  await lib.autoSetAdAccount(id);
  return { id, account: adAccountOf(id), found: await lib.findAdAccounts(id) };
}

const mine = acc("act_1", "Whatever", "B1");
const cases: Array<[string, Parameters<typeof run>[0], string | null, string]> = [
  ["same portfolio, only account", { accounts: [acc("act_9", "Else", "B9"), mine], biz: { P1: "B1" } }, "act_1", "certain"],
  ["already advertised this Page", { accounts: [acc("act_1", "X", "B1", ["P1"])], biz: { P1: "B1" } }, "act_1", "certain"],
  ["two accounts in the portfolio", { accounts: [mine, acc("act_2", "Second", "B1")], biz: { P1: "B1" } }, null, "likely"],
  ["our own portfolio", { accounts: [acc("act_1", "BrandMint", OURS)], biz: { P1: OURS } }, null, "none"],
  ["Vision Impact portfolio", { accounts: [acc("act_1", "X", "1838532116570701")], biz: { P1: "1838532116570701" } }, null, "none"],
  ["account advertised another Page", { accounts: [acc("act_1", "X", "B1", ["P1", "P7"])], biz: { P1: "B1" } }, null, "likely"],
  ["advertised Pages unknown", { accounts: [mine], biz: { P1: "B1" }, noPromoted: true }, null, "likely"],
  ["another client's Page in the portfolio", { accounts: [mine], biz: { P1: "B1", P2: "B1" }, other: { page: "P2" } }, null, "likely"],
  ["another client's portfolio unknown", { accounts: [mine], biz: { P1: "B1", P2: null }, other: { page: "P2" } }, null, "likely"],
  ["another client elsewhere", { accounts: [mine], biz: { P1: "B1", P2: "B2" }, other: { page: "P2" } }, "act_1", "certain"],
  ["used by another client", { accounts: [mine], biz: { P1: "B1", P2: "B2" }, other: { page: "P2", account: "act_1" } }, null, "none"],
  ["disabled account", { accounts: [acc("act_1", "X", "B1", [], 2)], biz: { P1: "B1" } }, null, "likely"],
  ["similar name only", { accounts: [acc("act_1", "Custom Teamwear Ads", "B5")], biz: { P1: "B1" } }, null, "likely"],
  ["ran ads for the Page, other portfolio", { accounts: [acc("act_1", "Freelancer", "B5", ["P1"])], biz: { P1: "B1" } }, null, "likely"],
  ["Page portfolio unknown", { accounts: [mine], biz: { P1: null } }, null, "none"],
  ["nothing shared", { accounts: [], biz: { P1: "B1" } }, null, ""],
  ["cleared by the team", { accounts: [mine], biz: { P1: "B1" }, before: (id) => setAdAccount(id, null) }, null, "certain"],
  ["chosen by the team", { accounts: [mine], biz: { P1: "B1" }, before: (id) => setAdAccount(id, "act_5") }, "act_5", "certain"],
];
for (const [name, input, account, level] of cases) {
  const r = await run(input);
  assert.equal(r.account, account, name);
  assert.equal(r.found[0]?.level ?? "", level, name);
  console.log("ok", name);
}

// repeated page loads don't ask Meta again
{
  const r = await run({ accounts: [mine], biz: { P1: "B1" } });
  const n = calls.length;
  await lib.findAdAccounts(r.id); await lib.findAdAccounts(r.id);
  assert.equal(calls.length, n); console.log("ok answers are kept for 2 minutes");
}
// changing the account makes a built campaign need building again
{
  const { needsBuild, settingsFingerprint } = await import("../src/lib/campaignApproval");
  const { id } = await run({ accounts: [mine], biz: { P1: "B1" } });
  const spec = { objective: "calls", daily_budget_inr: 300, start: "", end: "", locations: [], radius_km: 5, age_min: 21, age_max: 55 };
  db.insert(schema.campaigns).values({ customerId: id, month: "2026-12", name: "Test", status: "in_meta", metaCampaignId: "c", metaAdsetId: "s", spec: JSON.stringify({ ...spec, meta_settings: settingsFingerprint(spec as never) }) }).run();
  const camp = () => db.select().from(schema.campaigns).get()!;
  assert.equal(needsBuild(camp()), false);
  setAdAccount(id, "act_1"); assert.equal(needsBuild(camp()), false);
  setAdAccount(id, "act_2"); assert.equal(needsBuild(camp()), true);
  console.log("ok a new ad account means the campaign is built again");
}
fs.rmSync(dir, { recursive: true, force: true });
