// Offline checks for the WhatsApp number in Meta campaigns. Temporary database and a stand-in Meta; nothing leaves this machine.
//   npx tsx scripts/test-whatsapp-number.mts
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "whatsapp-"));
process.env.DATABASE_URL = `file:${path.join(dir, "test.db")}`;
process.env.STORAGE_DIR = path.join(dir, "storage");
process.env.TOKEN_KEY = "0".repeat(64);
process.env.META_ADS_TOKEN = "test-token";
execFileSync("npx", ["drizzle-kit", "push", "--force"], { env: process.env, stdio: "ignore" }); // the temporary database only

const NUM = "9876543210", META = "919876543210";
let linked = false, onPage: string | null = null, usedBefore: string[] = [], refuse = 1487246;
const made: string[] = [], numbersSent: string[] = [];
globalThis.fetch = (async (input: string | URL, init?: RequestInit) => {
  const u = new URL(String(input)), post = init?.method === "POST", end = u.pathname.split("/").pop()!;
  assert.equal(u.hostname, "graph.facebook.com");
  const send = (j: unknown, status = 200) => new Response(JSON.stringify(j), { status });
  if (!post) {
    if (end === "act_1") return send({ id: "act_1", account_status: 1 });
    if (end === "search") return send({ data: [{ key: "1", name: "Bengaluru" }] });
    if (end === "adsets") return send({ data: usedBefore.map((n) => ({ promoted_object: { page_id: "P1", whatsapp_phone_number: n } })).concat([{ promoted_object: { page_id: "OTHER", whatsapp_phone_number: "919000000009" } }]) });
    if (end === "P1") return onPage ? send({ whatsapp_number: onPage }) : send({ error: { message: "no permission", code: 10 } }, 403);
    return send({ data: [] });
  }
  const body = init!.body as URLSearchParams;
  if (end === "campaigns" || end === "adsets" || end === "ads") assert.equal(body.get("status"), "PAUSED", "everything is made paused");
  if (end === "adsets") {
    numbersSent.push(JSON.parse(body.get("promoted_object")!).whatsapp_phone_number);
    if (!linked) return send({ error: { message: "Invalid parameter", code: 100, error_subcode: refuse, error_user_title: "Campaign creation failed", error_user_msg: "This WhatsApp phone number is not linked to your account" } }, 400);
  }
  made.push(end);
  return send(end === "adimages" ? { images: { x: { hash: "h" } } } : { id: `${end}-${made.length}` });
}) as typeof fetch;

const { db, schema } = await import("../src/db");
const { eq } = await import("drizzle-orm");
const { whatsappForMeta, numbersIn } = await import("../src/lib/whatsappNumber");
const { createInMeta, goLive } = await import("../src/lib/campaigns");
const { approvalValid, approvedSpec, needsBuild } = await import("../src/lib/campaignApproval");
const { saveFile } = await import("../src/lib/storage");

for (const [raw, want] of [
  [NUM, META], ["+91 98765 43210", META], ["098765-43210", META], ["91 9876543210", META], ["+91 (0) 98765 43210", META], ["0091 9876543210", META],
  ["+971 50 123 4567", "971501234567"], ["+1 415 555 0100", "14155550100"], ["+65 9123 4567", "6591234567"],
  ["9876543210 / 9876543211", null], ["12345", null], ["", null], [undefined, null], ["91987654321", null],
] as const) assert.equal(whatsappForMeta(raw), want, String(raw));
assert.deepEqual(numbersIn(`WhatsApp ${NUM} or +91 98765 43211. 100+ pieces, 2026`), [META, "919876543211"]);

const cust = db.insert(schema.customers).values({ businessName: "Test Tees", details: JSON.stringify({ whatsapp: NUM, ad_account_id: "act_1" }) }).returning().get();
db.insert(schema.metaConnections).values({ customerId: cust.id, mode: "live", pageId: "P1", pageName: "Test Tees" }).run();
const details = (whatsapp: string) => db.update(schema.customers).set({ details: JSON.stringify({ whatsapp, ad_account_id: "act_1" }) }).where(eq(schema.customers.id, cust.id)).run();
const sharp = (await import("sharp")).default;
const png = await sharp({ create: { width: 20, height: 25, channels: 3, background: "#1F9D74" } }).png().toBuffer();
const spec = { objective: "whatsapp", daily_budget_inr: 500, start: "2030-01-01", end: "2030-01-14", locations: ["Bengaluru"], radius_km: 20, age_min: 21, age_max: 55 };
const id = db.insert(schema.campaigns).values({ customerId: cust.id, month: "2030-01", name: "Test", status: "approved", spec: JSON.stringify(spec) }).returning().get().id;
db.insert(schema.campaignAds).values({ campaignId: id, source: "ai", mediaPath: saveFile("t/ad.png", png), kind: "image", primaryText: `Team tees\nWhatsApp ${NUM}`, headline: "Tees" }).run();
const camp = () => db.select().from(schema.campaigns).where(eq(schema.campaigns.id, id)).get()!;
db.update(schema.campaigns).set({ spec: approvedSpec(camp(), "the client") }).where(eq(schema.campaigns.id, id)).run();
assert.ok(approvalValid(camp()));

// refused: a plain message that fits the case, the campaign shell and the approval are kept
await assert.rejects(createInMeta(id), /isn't linked.*ask the client to link it.*may need access.*nothing was spent/);
assert.equal(numbersSent.at(-1), META, "the country code is sent");
onPage = "+91 90000 00001";
await assert.rejects(createInMeta(id), /The Page shows \+91 90000 00001 instead/);
onPage = null; usedBefore = [META]; refuse = 2446886;
await assert.rejects(createInMeta(id), /earlier ads for this Page used it, so our system user may not have access/);
assert.ok(camp().error!.length < 600, "the message isn't cut off");
assert.equal(camp().status, "error");
assert.deepEqual(made, ["campaigns"], "three tries, one campaign in Meta");
assert.ok(approvalValid(camp()), "the approval stays");
// another kind of error is passed on as Meta wrote it
refuse = 1; await assert.rejects(createInMeta(id), /Campaign creation failed: This WhatsApp.*Meta code 100/);
// linked: the same campaign is finished, once
linked = true; await createInMeta(id);
assert.deepEqual(made, ["campaigns", "adsets", "adimages", "adcreatives", "ads"]);
assert.ok(camp().status === "in_meta" && approvalValid(camp()) && !needsBuild(camp()));
// the client's number changes: nothing goes live on the old one, and an ad showing the old one isn't built with the new one
details("9876500000");
assert.ok(needsBuild(camp()));
await assert.rejects(goLive(id), /WhatsApp number changed/);
await assert.rejects(createInMeta(id), /An ad shows the number \+91 98765 43210/);
details("98765 / 43"); await assert.rejects(createInMeta(id), /doesn't look like one WhatsApp number/);
details(""); await assert.rejects(createInMeta(id), /has no WhatsApp number/);
assert.equal(made.filter((x) => x === "campaigns").length, 1);

fs.rmSync(dir, { recursive: true, force: true });
console.log("whatsapp number: all checks passed");
