// Offline checks for the limits Meta puts on a campaign. Temporary database and a stand-in Meta; nothing leaves this machine.
//   npx tsx scripts/test-meta-limits.mts
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "limits-"));
process.env.DATABASE_URL = `file:${path.join(dir, "test.db")}`;
process.env.STORAGE_DIR = path.join(dir, "storage");
process.env.TOKEN_KEY = "0".repeat(64);
process.env.META_ADS_TOKEN = "test-token";
execFileSync("npx", ["drizzle-kit", "push", "--force"], { env: process.env, stdio: "ignore" }); // the temporary database only

// a stand-in Meta that is as strict as the documented limits
const cities: Record<string, string> = { Bengaluru: "1", Bangalore: "1", Mysuru: "2" };
let creativeError = 0;
const sent: Record<string, URLSearchParams[]> = {};
globalThis.fetch = (async (input: string | URL, init?: RequestInit) => {
  const u = new URL(String(input)), end = u.pathname.split("/").pop()!;
  assert.equal(u.hostname, "graph.facebook.com");
  const send = (j: unknown, status = 200) => new Response(JSON.stringify(j), { status });
  const no = (error_user_msg: string, error_subcode = 1) => send({ error: { message: "Invalid parameter", code: 100, error_subcode, error_user_msg } }, 400);
  if (init?.method !== "POST") {
    if (end === "search") { const key = cities[u.searchParams.get("q")!]; return send({ data: key ? [{ key, name: "x" }] : [] }); }
    return send({ id: end, account_status: 1, data: [] });
  }
  const body = init.body as URLSearchParams;
  (sent[end] ||= []).push(body);
  if (end === "adsets") {
    const t = JSON.parse(body.get("targeting")!);
    if (!t.geo_locations.cities) return no("would run all over India");
    if (t.geo_locations.cities.some((c: { radius: number }) => c.radius < 17 || c.radius > 80)) return no("radius out of bounds");
    if (t.targeting_automation.advantage_audience && (t.age_min > 25 || t.age_max !== 65)) return no("ages not allowed with Advantage+ audience");
  }
  if (end === "adcreatives" && creativeError) return no("refused", creativeError);
  return send(end === "adimages" ? { images: { x: { hash: "h" } } } : { id: `${end}-${sent[end].length}` });
}) as typeof fetch;

const { db, schema } = await import("../src/db");
const { eq } = await import("drizzle-orm");
const { advantageAudience, cityRadius, phoneForMeta, planProblems, webAddress } = await import("../src/lib/metaLimits");
const { blockApproval, createInMeta } = await import("../src/lib/campaigns");
const { saveFile } = await import("../src/lib/storage");

assert.deepEqual([3, 15, 17, 20, 80, 200, undefined, "x"].map(cityRadius), [17, 17, 17, 20, 80, 80, 20, 20]);
assert.ok(advantageAudience(18, 65) && advantageAudience(25, 65) && !advantageAudience(26, 65) && !advantageAudience(21, 55));
assert.deepEqual(["9876543210", "080 4123 4567", "+91 80 4123 4567", "123", ""].map(phoneForMeta), ["919876543210", "918041234567", "918041234567", null, null]);
assert.deepEqual(["tees.example.in", "https://tees.example.in/a", "tees", "", undefined].map(webAddress), ["https://tees.example.in/", "https://tees.example.in/a", null, null, null]);

const good = { objective: "whatsapp" as const, daily_budget_inr: 500, start: "2030-01-05", end: "2030-01-18", locations: ["Bengaluru"], radius_km: 20, age_min: 24, age_max: 55 };
const d = { whatsapp: "9876543210", phone: "080 4123 4567" }, ad = [{ primaryText: "Team tees", headline: "Tees" }], today = "2030-01-01";
const has = (change: object, re: RegExp, details: object = d) => assert.match(planProblems({ ...good, ...change }, { ...details }, ad, today).join(), re);
assert.deepEqual(planProblems(good, d, ad, today), []);
has({ radius_km: 15 }, /15 km. Meta allows 17 to 80/);
assert.deepEqual(planProblems({ ...good, locations: [], radius_km: 5 }, d, ad, today), [], "the radius only counts around a city");
has({ age_min: 40, age_max: 30 }, /Ages/); has({ start: "2029-12-31" }, /start date has passed/); has({ end: good.start }, /at least 2 days/);
has({}, /WhatsApp number/, {}); has({ objective: "calls" }, /phone number/, {}); has({ objective: "traffic", website: "tees" }, /website/);
assert.match(planProblems(good, d, [{ primaryText: "", headline: "x" }], today).join(), /Ad 1 needs/);

const cust = db.insert(schema.customers).values({ businessName: "Test Tees", details: JSON.stringify({ ...d, ad_account_id: "act_1" }) }).returning().get();
db.insert(schema.metaConnections).values({ customerId: cust.id, mode: "live", pageId: "P1", pageName: "Test Tees" }).run();
const sharp = (await import("sharp")).default;
const file = saveFile("t/ad.png", await sharp({ create: { width: 20, height: 25, channels: 3, background: "#1F9D74" } }).png().toBuffer());
const make = (change: object) => {
  const id = db.insert(schema.campaigns).values({ customerId: cust.id, month: "2030-01", name: "Test", status: "approved", spec: JSON.stringify({ ...good, ...change }) }).returning().get().id;
  db.insert(schema.campaignAds).values({ campaignId: id, source: "ai", mediaPath: file, kind: "image", primaryText: "Team tees", headline: "Tees" }).run();
  return id;
};
const last = (k: string) => sent[k].at(-1)!;

// asked before approval, and nothing is made in Meta for a plan it would refuse
const small = make({ radius_km: 15 }), unknown = make({ locations: ["Bengaluru", "Behind the market"] });
assert.match((await blockApproval(small))!, /17 to 80/);
assert.match((await blockApproval(unknown))!, /doesn't know "Behind the market"/);
await assert.rejects(createInMeta(small), /Meta would refuse this campaign.*17 to 80/);
await assert.rejects(createInMeta(unknown), /doesn't know "Behind the market"/);
assert.ok(!sent.campaigns, "no empty campaign is left in Meta");
assert.equal(JSON.parse(db.select().from(schema.campaigns).where(eq(schema.campaigns.id, small)).get()!.spec).radius_km, 15, "an approved plan is never changed by the app");

// narrower ages are kept exactly, and two names of one city count once
const ok = make({ locations: ["Bengaluru", "Bangalore", "Mysuru"] });
assert.equal(await blockApproval(ok), null);
await createInMeta(ok);
let t = JSON.parse(last("adsets").get("targeting")!);
assert.deepEqual([t.age_min, t.age_max, t.targeting_automation.advantage_audience, t.geo_locations.cities.length], [24, 55, 0, 2]);
await createInMeta(make({ age_min: 18, age_max: 65 }));
t = JSON.parse(last("adsets").get("targeting")!);
assert.equal(t.targeting_automation.advantage_audience, 1);

// an approval that is a few days old: the start date has passed, the end hasn't
await createInMeta(make({ start: "2020-01-01" }));
assert.equal(last("adsets").get("start_time"), null);
await assert.rejects(createInMeta(make({ start: "2020-01-01", end: "2020-01-14" })), /start date has passed/);

// call and website ads carry a full number and a full address
await createInMeta(make({ objective: "calls" }));
let link = JSON.parse(last("adcreatives").get("object_story_spec")!).link_data;
assert.deepEqual([link.link, link.call_to_action.value.link], ["https://www.facebook.com/P1", "tel:+918041234567"]);
await createInMeta(make({ objective: "traffic", website: "tees.example.in" }));
link = JSON.parse(last("adcreatives").get("object_story_spec")!).link_data;
assert.equal(link.link, "https://tees.example.in/");

// refusals a person must solve in Meta come in plain words
creativeError = 1885183; await assert.rejects(createInMeta(make({})), /app is still in development mode/);
creativeError = 1815199; await assert.rejects(createInMeta(make({})), /can't use their Instagram account/);

fs.rmSync(dir, { recursive: true, force: true });
console.log("meta limits: all checks passed");
