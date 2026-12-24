/**
 * Finds the ad account that belongs to a client, from the accounts already shared with the Meta ads token.
 *
 * A wrong match would spend another client's money, so it is only picked without a person when Meta itself links the
 * two: the account and the client's Page sit in the same business portfolio, which isn't ours and holds no other
 * client's Page, and it is the only account shared from there. Everything else is a suggestion a person confirms.
 * Read only: nothing here changes anything in Meta.
 */
import { and, eq, isNotNull, ne } from "drizzle-orm";
import { db, schema } from "@/db";
import { open } from "./crypto";
import { pageBusiness } from "./meta";
import { adsReady, adsToken, listAdAccounts, type AdAccount } from "./metaAds";
import { adAccountOf, setAdAccount } from "./campaigns";

/** Our "BrandMint AI" portfolio, which holds the clients' accounts: the ID clients enter to share with us. */
export const agencyBusinessId = () => process.env.META_BUSINESS_ID || "1157333117463456";
const VISION_IMPACT = "1838532116570701"; // also ours, but clients don't share with it

export const ACCOUNT_STATUS: Record<number, string> = {
  1: "active", 2: "disabled", 3: "unpaid balance", 7: "in risk review", 8: "payment pending", 9: "in grace period", 100: "closing", 101: "closed",
};

export type AccountMatch = AdAccount & { level: "certain" | "likely" | "none"; why: string | null; usedBy: string | null };
type Facts = {
  pageId: string; businessName: string; pageName: string | null;
  pageBusinessId: string | null; // portfolio of the client's Page, null when unknown
  portfolioShared: boolean; // another client's Page is (or may be) in the same portfolio
  usedBy: Map<string, string>; // ad account id -> other client using it
};

// The client page can reload every few seconds while a campaign is being made, so Meta's answers are kept for 2 minutes.
const KEEP_MS = 2 * 60_000;
const kept = new Map<string, { at: number; value: Promise<unknown> }>();
function keep<T>(key: string, load: () => Promise<T>): Promise<T> {
  const hit = kept.get(key);
  if (hit && Date.now() - hit.at < KEEP_MS) return hit.value as Promise<T>;
  const value = load();
  kept.set(key, { at: Date.now(), value });
  const drop = () => { if (kept.get(key)?.value === value) kept.delete(key); };
  value.then((v) => { if (v === undefined) drop(); }, drop); // failures are asked again
  return value;
}

const words = (s: string | null) => (s || "").toLowerCase().normalize("NFKD").replace(/[^\p{L}\p{N}]+/gu, " ").trim();

/** Pure ranking, best first. Only one account can ever be "certain". */
export function matchAccounts(accounts: AdAccount[], f: Facts): AccountMatch[] {
  const portfolio = f.pageBusinessId && ![agencyBusinessId(), VISION_IMPACT].includes(f.pageBusinessId) ? f.pageBusinessId : null;
  const fromPortfolio = portfolio ? accounts.filter((a) => a.business?.id === portfolio) : [];
  const names = [words(f.businessName), words(f.pageName)].filter((n) => n.length >= 4);
  const rank = { certain: 0, likely: 1, none: 2 };
  return accounts.map((a): AccountMatch => {
    const usedBy = f.usedBy.get(a.id) || null;
    const samePortfolio = fromPortfolio.includes(a);
    const promoted = !!a.promotedPages?.includes(f.pageId);
    const onlyThisPage = !!a.promotedPages && a.promotedPages.every((p) => p === f.pageId);
    const n = words(a.name);
    const sameName = n.length >= 4 && names.some((x) => ` ${n} `.includes(` ${x} `) || ` ${x} `.includes(` ${n} `));
    const why = samePortfolio ? "same business portfolio as the Page" : promoted ? "has run ads for this Page" : sameName ? "similar name" : null;
    const certain = samePortfolio && fromPortfolio.length === 1 && !f.portfolioShared && onlyThisPage && a.account_status === 1 && !usedBy;
    return { ...a, usedBy, why, level: certain ? "certain" : why && !usedBy ? "likely" : "none" };
  }).sort((a, b) => rank[a.level] - rank[b.level] || Number(!!a.usedBy) - Number(!!b.usedBy) || a.name.localeCompare(b.name));
}

/** Ad accounts other clients use: account id -> client name. */
export function adAccountUsers(exceptCustomerId: string) {
  const m = new Map<string, string>();
  for (const c of db.select({ id: schema.customers.id, name: schema.customers.businessName }).from(schema.customers).where(ne(schema.customers.id, exceptCustomerId)).all()) {
    const id = adAccountOf(c.id);
    if (id) m.set(id, c.name);
  }
  return m;
}

const connOf = (customerId: string) => db.select().from(schema.metaConnections).where(eq(schema.metaConnections.customerId, customerId)).get();
type Conn = NonNullable<ReturnType<typeof connOf>>;
const businessOf = (c: Conn) => keep(`page:${c.pageId}`, () => pageBusiness(c.pageId!, [open(c.pageToken) || "", adsToken()]));

/** True unless Meta confirms that no other client's Page is in this portfolio. */
async function portfolioHasOtherClients(businessId: string, conn: Conn) {
  const others = db.select().from(schema.metaConnections)
    .where(and(ne(schema.metaConnections.customerId, conn.customerId), eq(schema.metaConnections.mode, "live"), isNotNull(schema.metaConnections.pageId))).all();
  for (const o of others) {
    if (o.pageId === conn.pageId) return true;
    const b = await businessOf(o);
    if (b === undefined || b?.id === businessId) return true;
  }
  return false;
}

/** Ad accounts shared with us, ranked for this client. */
export async function findAdAccounts(customerId: string): Promise<AccountMatch[]> {
  const conn = connOf(customerId);
  const c = db.select().from(schema.customers).where(eq(schema.customers.id, customerId)).get();
  if (!c || !conn?.pageId || conn.mode !== "live" || !adsReady()) return [];
  const [accounts, business] = await Promise.all([keep(`accounts:${adsToken()}`, listAdAccounts), businessOf(conn)]);
  const facts: Facts = {
    pageId: conn.pageId, businessName: c.businessName, pageName: conn.pageName, pageBusinessId: business?.id ?? null,
    portfolioShared: false, usedBy: adAccountUsers(customerId),
  };
  const found = matchAccounts(accounts, facts);
  // the slower check of every other client's Page is only needed when an account would be picked
  if (business && found[0]?.level === "certain" && await portfolioHasOtherClients(business.id, conn)) return matchAccounts(accounts, { ...facts, portfolioShared: true });
  return found;
}

/** Sets the client's ad account when the match is certain and nobody has chosen or cleared one. */
export async function autoSetAdAccount(customerId: string): Promise<string | null> {
  const open = () => {
    const c = db.select({ details: schema.customers.details }).from(schema.customers).where(eq(schema.customers.id, customerId)).get();
    const d = JSON.parse(c?.details || "{}");
    return !!c && !d.ad_account_id && d.ad_account_by !== "team";
  };
  if (!open()) return null;
  const pageId = connOf(customerId)?.pageId;
  const best = (await findAdAccounts(customerId))[0];
  if (best?.level !== "certain") return null;
  // things may have changed while Meta was answering
  if (!open() || connOf(customerId)?.pageId !== pageId || adAccountUsers(customerId).has(best.id)) return null;
  setAdAccount(customerId, best.id, "auto");
  return best.id;
}

/** Daily: picks up accounts that clients shared after connecting. */
export async function autoSetAllAdAccounts() {
  if (!adsReady()) return { set: 0 };
  const rows = db.select({ id: schema.metaConnections.customerId }).from(schema.metaConnections)
    .where(and(eq(schema.metaConnections.mode, "live"), isNotNull(schema.metaConnections.pageId))).all();
  let set = 0, failed = 0;
  for (const r of rows) {
    try { if (await autoSetAdAccount(r.id)) set++; }
    catch (e) { failed++; console.error("ad account", r.id, e instanceof Error ? e.message : e); }
  }
  return { set, failed };
}
