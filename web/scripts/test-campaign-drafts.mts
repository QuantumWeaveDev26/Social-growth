// Offline checks for campaign drafts that use Market research. Temporary database, stand-in AI gateway; no credit is spent and nothing reaches Meta.
//   npx tsx scripts/test-campaign-drafts.mts
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "drafts-"));
process.env.DATABASE_URL = `file:${path.join(dir, "test.db")}`;
process.env.STORAGE_DIR = path.join(dir, "storage");
process.env.TOKEN_KEY = "0".repeat(64);
process.env.AI_GATEWAY_URL = "http://stand-in.test/";
process.env.IMAGE_ENGINE = "openai";
execFileSync("npx", ["drizzle-kit", "push", "--force"], { env: process.env, stdio: "ignore" }); // the temporary database only

const RIVAL = "Looking for branded t-shirts for your team, event, staff, or promotions?";
const sent: string[] = [];
let answers: unknown[] = [];
const sharp = (await import("sharp")).default;
const png = (await sharp({ create: { width: 40, height: 60, channels: 3, background: "#1F9D74" } }).png().toBuffer()).toString("base64");
globalThis.fetch = (async (input: string | URL, init?: RequestInit) => {
  assert.equal(String(input), "http://stand-in.test/", "only the AI stand-in may be called");
  const body = JSON.parse(String(init!.body));
  if (body.type === "image") return new Response(JSON.stringify({ b64: png }));
  assert.equal(body.type, "chat");
  sent.push(JSON.stringify(body.request.messages));
  return new Response(JSON.stringify({ content: JSON.stringify(answers.shift()), usage: { prompt_tokens: 4000, completion_tokens: 1000 } }));
}) as typeof fetch;

const { db, schema } = await import("../src/db");
const { eq } = await import("drizzle-orm");
const { currentWeek } = await import("../src/lib/format");
const { adProblems, competitorLines } = await import("../src/lib/adIdeas");
const { avoidsPrice, draftNotes, outOfSeason, reasonSource, websiteFacts, withoutNumber } = await import("../src/lib/adFacts");
const { autoFirstDrafts, draftCampaign, ideasFor, setAutoDrafts, startDraft } = await import("../src/lib/campaigns");
const { setGenerationPaused } = await import("../src/lib/jobs");

// ---- the check on its own
const o = { claims: "Custom Teamwear\nCustom t-shirts, polos and hoodies from ₹299\nBengaluru\nMinimum 20 pieces", theirs: competitorLines([RIVAL]), rivals: ["PrintMine", "Bengaluru"] };
const ok = (t: string) => assert.deepEqual(adProblems(t, o), [], t);
const no = (t: string, re: RegExp) => assert.match(adProblems(t, o).join("; "), re, t);
ok("Need matching tees for your team?\nFrom ₹299, minimum 20 pieces. Message us on WhatsApp.");
ok("Custom hoodies made in Bengaluru");
no("Team tees from ₹199", /number.*199/);
no("Flat 20% off on hoodies", /discount/);
no("Free delivery across Bengaluru", /something free/);
no("Hurry, order today", /deadline/);
no("Bengaluru's No. 1 T-shirt printer", /best or cheapest/);
no("Looking for branded T-Shirts for your team this month?", /competitor's words/);
no("Better than PrintMine", /names a competitor/);
no("Get your tees next day", /fast delivery/);

// ---- the client's own facts: what may be used today, and where a reason comes from
const profileMd = `Identity

Makes branded teamwear for organisations.

Voice

We sound expert; never vague.

Proof

- Diwali offer: 10% discount on all bulk orders.
- Website claims/service facts: Free logo mockup in 2 hours; 3-day express dispatch; GST invoices.
- Example product price entries: Polo T-shirts ₹499–₹699.

Guardrails

- Do not name competitors.
- Free samples are never promised.`;
const strict = { different: "We deliver faster than others", offers_now: "Diwali offer 10% discount", avoid: "Don't talk about the price", whatsapp: "9876543210" };
assert.equal(outOfSeason("Diwali offer", 12), "Diwali");
assert.equal(outOfSeason("Diwali offer", 10), null);
assert.ok(avoidsPrice(strict) && !avoidsPrice({ avoid: "No health claims" }));
const site = websiteFacts(profileMd, strict, 12);
assert.ok(site.includes("3-day express dispatch") && site.some((x) => x.endsWith("Free logo mockup in 2 hours")));
assert.ok(!site.some((x) => /₹|10%|vague|samples|competitors/.test(x)), "no price, old offer, tone or rules among the facts");
assert.ok(websiteFacts(profileMd, {}, 10).some((x) => /10%/.test(x)) , "in season the offer is a fact again");
assert.equal(reasonSource("Free logo mockup in 2 hours", "", site), "website");
assert.equal(reasonSource("deliver faster than others", "We deliver faster than others", site), "details");
assert.equal(reasonSource("Free samples for everyone", "", site), null);
assert.equal(draftNotes(strict, 12).length, 2);
const cited = { claims: "Bulk T-shirts", known: profileMd, noPrice: true, theirs: new Set<string>(), reason: "Free logo mockup in 2 hours" };
assert.deepEqual(adProblems("See your logo on the shirt first.\nFree logo mockup in 2 hours.", cited), []);
assert.match(adProblems("Free delivery on every order", cited).join(), /free/);
assert.match(adProblems("Free logo mockup in 2 hours", { ...cited, reason: "" }).join(), /something free/, "a promise must come with the line it is from");
assert.match(adProblems("Polos at ₹499", cited).join(), /shows a price/);
assert.equal(withoutNumber("Event on Friday?\nWhatsApp 9876543210 with your sizes.", ["9876543210"]), "Event on Friday?\nWhatsApp us with your sizes.");
assert.equal(withoutNumber("Call us on +91 98765 43210 today.", ["9876543210"]), "Call us today.");
assert.equal(withoutNumber("Orders of 100+ pieces", ["9876543210"]), "Orders of 100+ pieces");

// ---- a niche with rivals who open with questions and with who it is for
const niche = db.insert(schema.researchNiches).values({ name: "Custom T-shirts, Bengaluru", keywords: JSON.stringify(["custom t-shirts bengaluru"]) }).returning().get();
const week = currentWeek(), ago = (d: number) => new Date(Date.now() - d * 86400e3);
db.insert(schema.researchSearches).values({ id: "s1", nicheId: niche.id, week, kind: "keyword", value: "x", at: new Date() }).run();
const bodies = [RIVAL, "Need custom uniforms for your staff?", "Want your logo on a tee?", "Custom tees for your team and office", "Uniforms made for schools and colleges", "Flat 50% off on all prints", "Trusted by 500 clients"];
bodies.forEach((body, i) => {
  const comp = db.insert(schema.competitors).values({ nicheId: niche.id, name: `Rival ${i}`, metaPageId: `p${i}`, status: "on" }).returning().get();
  db.insert(schema.competitorAds).values({ nicheId: niche.id, competitorId: comp.id, source: "meta", extId: `a${i}`, body, format: "video", startedAt: ago(200 - i), versions: 3, firstWeek: week, lastWeek: week }).run();
});
const client = (name: string, details: object, nicheId: string | null = niche.id) => db.insert(schema.customers).values({ businessName: name, status: "active", nicheId, details: JSON.stringify(details) }).returning().get();
const priced = client("Custom Teamwear", { industry: "fashion", city: "Bengaluru", offer: "Custom t-shirts, polos and hoodies", products: "T-shirts from ₹299, minimum 20 pieces", avoid: "Never offer a discount or free delivery" });
const bare = client("Plain Tees", { city: "Bengaluru", offer: "Custom t-shirts" });

const ideas = ideasFor(priced);
assert.equal(ideas[0].id, "question");
assert.match(ideas[0].why, /^3 of 7 similar businesses open an ad with a question\. The longest has run for 200 days/);
assert.ok(ideas.some((x) => x.id === "audience") && ideas.some((x) => x.id === "offer" && /^Only 1 of 7/.test(x.why)), "a price gap the client can fill");
assert.ok(!ideasFor(bare).some((x) => ["offer", "proof", "urgency"].includes(x.id)), "no idea the client has no facts for");
assert.deepEqual(ideasFor(client("No niche", {}, null)), []);

// ---- a full draft: one clean ad, one with an invented offer that gets fixed, one copy that stays bad and is dropped
const ad = (idea: string | null, primary_text: string, headline = "Custom team t-shirts") => ({ idea, primary_text, headline, description: "Message us", visual_brief: "A team in green tees", on_image_text: "Tees for your team" });
answers = [
  { name: "Team tees", objective: "whatsapp", duration_days: 14, locations: ["Bengaluru"], radius_km: 20, age_min: 24, age_max: 50, why: "x", ads: [ad("question", "Need team tees that match?"), ad("offer", "Free delivery on team tees from ₹299"), ad("audience", RIVAL)] },
  { ads: [{ n: 1, primary_text: "Team tees from ₹299, minimum 20 pieces", headline: "Tees from ₹299", description: "Message us", on_image_text: "Tees from ₹299" }, { n: 2, primary_text: RIVAL, headline: "Tees" }] },
];
const row = startDraft(priced.id);
await draftCampaign(row.id);
const read = () => db.select().from(schema.campaigns).where(eq(schema.campaigns.id, row.id)).get()!;
const adsOf = (id: string) => db.select().from(schema.campaignAds).where(eq(schema.campaignAds.campaignId, id)).all();
assert.equal(read().status, "draft", "a draft waits for people");
assert.equal(read().metaCampaignId, null);
assert.deepEqual(adsOf(row.id).map((a) => a.primaryText), ["Need team tees that match?", "Team tees from ₹299, minimum 20 pieces"]);
assert.match(adsOf(row.id)[0].why!, /open an ad with a question/);
assert.ok(Math.abs(JSON.parse(read().spec).cost_usd - (2 * 0.009 + 2 * 0.2)) < 1e-9, "writing and images are both counted");
assert.ok(!sent[0].includes("branded t-shirts for your team, event") && !sent[0].includes("Rival 0"), "competitors' texts and names never reach the AI");
// the same draft run twice (worker restart) doesn't double its ads
answers = [{ name: "Again", objective: "whatsapp", ads: [ad(null, "Matching tees for your office")] }];
await draftCampaign(row.id);
assert.equal(adsOf(row.id).length, 1);
assert.match(adsOf(row.id)[0].why!, /^Based on your own/);
// nothing usable: a clear message instead of a risky ad
answers = [{ name: "Bad", objective: "whatsapp", ads: [ad(null, "Flat 70% off")] }, { ads: [] }];
await assert.rejects(draftCampaign(startDraft(bare.id).id), /none was kept/);

// ---- a reel is used when videos lead, the reason is shown, and old offers and prices stay out
const full = db.insert(schema.customers).values({ businessName: "Bulk Tees", status: "active", nicheId: niche.id, websiteUrl: "bulk.example", details: JSON.stringify({ ...strict, offer: "Bulk T-shirts 100+ quantity", offers_now: "Navratri and Diwali offer 10% discount" }) }).returning().get();
db.insert(schema.brandProfiles).values({ customerId: full.id, version: 1, summary: "x", profileMd: profileMd, pillars: "[]" }).run();
const item = (topic: string, file: string, caption: string, status = "published") => db.insert(schema.contentItems).values({ customerId: full.id, planId: "p", type: file.endsWith("mp4") ? "reel" : "post", slotAt: new Date(), pillar: "x", brief: JSON.stringify({ topic }), copy: JSON.stringify({ instagram_caption: caption }), mediaPath: file, status }).returning().get();
const mockups = item("Digital mockup in two hours", "a/m.mp4", "Your logo becomes a digital mockup");
const boxes = item("Packing boxes", "a/b.mp4", "Cartons sealed and labelled");
item("Polo prices", "a/p.mp4", "Polos from ₹499");
const post = item("Stitching", "a/s.png", "Look at the seams");
const plan = (list: object[]) => ({ name: "Bulk", objective: "whatsapp", duration_days: 14, ads: list });
const mock = { ...ad("question", "The boss wants to see the logo first?\nFree logo mockup in 2 hours.\nWhatsApp 9876543210 with your logo.", "Mockup in 2 hours"), reason: "Free logo mockup in 2 hours" };
const fast = { ...ad("audience", "Event teams, the date won't move.\n3-day express dispatch gets shirts there."), reason: "3-day express dispatch" };
const draftFor = async (list: object[]) => { answers = [plan(list)]; const x = startDraft(full.id); await draftCampaign(x.id); return adsOf(x.id); };
let made = await draftFor([fast, mock]);
assert.deepEqual(made.map((a) => [a.kind, a.contentItemId]), [["image", null], ["video", mockups.id]], "the reel goes with the ad about the same thing");
assert.match(made[1].primaryText!, /\nWhatsApp us with your logo\.$/);
assert.match(made[1].why!, /“Free logo mockup in 2 hours” \(from the website, please check.*videos, so this one uses a reel/);
const asked = sent.at(-1)!;
assert.ok(asked.includes("exactly one ad must reuse a reel") && asked.includes("3-day express dispatch"));
assert.ok(!asked.includes("Polos from ₹499"), "a reel with a price isn't offered to a client who wants none shown");
made = await draftFor([{ ...fast, content_item_id: boxes.id }, { ...mock, content_item_id: post.id }]);
assert.deepEqual(made.map((a) => a.contentItemId), [boxes.id, post.id], "the AI's own choice of reel stays");

// ---- first drafts by themselves
db.delete(schema.campaigns).run(); db.delete(schema.jobs).run(); db.delete(schema.customers).where(eq(schema.customers.id, full.id)).run();
db.insert(schema.plans).values({ id: "t", name: "T", priceInr: 1, posts: 1, reels: 0, features: "[]", campaigns: 1 } as typeof schema.plans.$inferInsert).run();
db.insert(schema.subscriptions).values({ customerId: priced.id, planId: "t", status: "active" }).run();
const queued = () => db.select().from(schema.jobs).all().map((j) => j.type);
autoFirstDrafts(); assert.deepEqual(queued(), [], "off until someone switches it on");
setAutoDrafts(true); setGenerationPaused(true);
autoFirstDrafts(); assert.deepEqual(queued(), [], "nothing piles up while generation is paused");
setGenerationPaused(false);
assert.deepEqual(autoFirstDrafts(), { drafted: 1 }); // the client without a plan gets none
autoFirstDrafts(); assert.deepEqual(queued(), ["campaign_draft"], "one first draft per client, never Meta jobs");

fs.rmSync(dir, { recursive: true, force: true });
console.log("campaign drafts: all checks passed");
