import { sqliteTable, text, integer, real, uniqueIndex, primaryKey } from "drizzle-orm/sqlite-core";
import { sql } from "drizzle-orm";

const id = () => text("id").primaryKey().$defaultFn(() => crypto.randomUUID());
const now = (name: string) => integer(name, { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`);

export const users = sqliteTable("users", {
  id: id(),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  passwordHash: text("password_hash").notNull(),
  role: text("role").notNull().default("owner"), // owner | admin | removed (former admin, Admin → Team)
  customerId: text("customer_id"),
  sessionVersion: integer("session_version").notNull().default(0), // bump to sign out every session
  createdAt: now("created_at"),
});

export const customers = sqliteTable("customers", {
  id: id(),
  businessName: text("business_name").notNull(),
  status: text("status").notNull().default("onboarding"), // onboarding | active | paused
  onboardStep: integer("onboard_step").notNull().default(1),
  details: text("details"), // JSON business form
  websiteUrl: text("website_url"),
  logoPath: text("logo_path"),
  brandColors: text("brand_colors"), // JSON ["#hex"]
  postingTimes: text("posting_times"), // JSON ["10:00","18:30"]
  nicheId: text("niche_id"), // research_niches: whose competitor ads this client sees
  createdAt: now("created_at"),
});

export const plans = sqliteTable("plans", {
  id: text("id").primaryKey(), // starter | growth | scale
  name: text("name").notNull(),
  priceInr: integer("price_inr").notNull(),
  posts: integer("posts").notNull(),
  reels: integer("reels").notNull(),
  revisions: integer("revisions").notNull().default(2), // revision rounds per monthly cycle (one round = one batch of notes)
  campaigns: integer("campaigns").notNull().default(0), // Meta ad campaigns set up and managed by the team
  adBudgetInr: integer("ad_budget_inr").notNull().default(0), // suggested Meta ad budget per campaign, paid by the client to Meta
  report: integer("report", { mode: "boolean" }).notNull().default(false),
  features: text("features").notNull(), // JSON list
  sort: integer("sort").notNull().default(0),
});

export const subscriptions = sqliteTable("subscriptions", {
  id: id(),
  customerId: text("customer_id").notNull().unique(),
  planId: text("plan_id").notNull(),
  status: text("status").notNull().default("pending"), // pending | active | past_due | cancelled
  provider: text("provider").notNull().default("demo"), // razorpay | demo
  orderId: text("order_id"),
  paymentId: text("payment_id"),
  periodStart: integer("period_start", { mode: "timestamp_ms" }),
  periodEnd: integer("period_end", { mode: "timestamp_ms" }),
  rzpSubscriptionId: text("rzp_subscription_id"), // Razorpay auto-pay subscription
  rzpStatus: text("rzp_status"), // created | authenticated | active | pending | halted | cancelled | completed
  createdAt: now("created_at"),
});

export const metaConnections = sqliteTable("meta_connections", {
  id: id(),
  customerId: text("customer_id").notNull().unique(),
  mode: text("mode").notNull().default("demo"), // live | demo
  kind: text("kind").notNull().default("facebook"), // facebook (Page + linked IG) | instagram (Instagram Login, IG only)
  metaUserId: text("meta_user_id"), // Facebook or Instagram app-scoped user id, used by deauthorize/data-deletion callbacks
  pageId: text("page_id"),
  pageName: text("page_name"),
  igUserId: text("ig_user_id"),
  igUsername: text("ig_username"),
  pageToken: text("page_token"), // encrypted (Page token, or Instagram user token for kind=instagram)
  tokenExpiresAt: integer("token_expires_at", { mode: "timestamp_ms" }), // null = does not expire
  status: text("status").notNull().default("connected"), // connected | needs_reconnect
  lastError: text("last_error"),
  lastCheckedAt: integer("last_checked_at", { mode: "timestamp_ms" }),
  connectedAt: now("connected_at"),
});

/** Short-lived holding area while an owner with several Pages picks one. */
export const metaPending = sqliteTable("meta_pending", {
  id: id(),
  customerId: text("customer_id").notNull(),
  payload: text("payload").notNull(), // encrypted JSON { metaUserId, pages: [{ id, name, token, igId, igUsername }] }
  createdAt: now("created_at"),
});

export const brandProfiles = sqliteTable("brand_profiles", {
  id: id(),
  customerId: text("customer_id").notNull(),
  version: integer("version").notNull(),
  summary: text("summary").notNull(),
  profileMd: text("profile_md").notNull(),
  pillars: text("pillars").notNull().default("[]"), // JSON [{name, why}]
  confirmed: integer("confirmed", { mode: "boolean" }).notNull().default(false),
  createdAt: now("created_at"),
});

export const contentPlans = sqliteTable(
  "content_plans",
  {
    id: id(),
    customerId: text("customer_id").notNull(),
    month: text("month").notNull(), // 2026-11
    status: text("status").notNull().default("draft"), // draft | generating | review | done
    createdAt: now("created_at"),
  },
  (t) => [uniqueIndex("plan_customer_month").on(t.customerId, t.month)],
);

export const contentItems = sqliteTable("content_items", {
  id: id(),
  customerId: text("customer_id").notNull(),
  planId: text("plan_id").notNull(),
  type: text("type").notNull(), // post | reel
  slotAt: integer("slot_at", { mode: "timestamp_ms" }).notNull(),
  pillar: text("pillar").notNull(),
  brief: text("brief").notNull(), // JSON concept from the month plan
  copy: text("copy"), // JSON generated copy
  mediaPath: text("media_path"),
  thumbPath: text("thumb_path"),
  status: text("status").notNull().default("planned"),
  // planned | generating | awaiting_approval | changes_requested | approved | scheduled | published | failed
  revisionCount: integer("revision_count").notNull().default(0),
  pendingNote: text("pending_note"), // change the owner noted for the next revision round
  error: text("error"),
  costUsd: real("cost_usd").notNull().default(0),
  updatedAt: now("updated_at"),
});

export const approvals = sqliteTable("approvals", {
  id: id(),
  itemId: text("item_id").notNull(),
  decision: text("decision").notNull(), // approved | changes
  comment: text("comment"),
  charge: text("charge").notNull().default("free"), // round (part of a revision round) | paid | retry | free (older remakes)
  createdAt: now("created_at"),
});

export const publishJobs = sqliteTable("publish_jobs", {
  id: id(),
  itemId: text("item_id").notNull(),
  platform: text("platform").notNull(), // facebook | instagram
  scheduledAt: integer("scheduled_at", { mode: "timestamp_ms" }).notNull(),
  status: text("status").notNull().default("scheduled"), // scheduled | published | failed
  remoteId: text("remote_id"),
  error: text("error"),
  createdAt: now("created_at"),
});

export const jobs = sqliteTable("jobs", {
  id: id(),
  customerId: text("customer_id"),
  type: text("type").notNull(), // brand_profile | plan_month | generate_item | publish_due
  payload: text("payload").notNull().default("{}"),
  status: text("status").notNull().default("queued"), // queued | running | done | failed
  attempts: integer("attempts").notNull().default(0),
  runAt: integer("run_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`),
  error: text("error"),
  step: text("step"), // live progress label while running
  startedAt: integer("started_at", { mode: "timestamp_ms" }),
  createdAt: now("created_at"),
  finishedAt: integer("finished_at", { mode: "timestamp_ms" }),
});

/** One row per worker process; the heartbeat tells the UI whether background work is alive. */
export const workers = sqliteTable("workers", {
  id: text("id").primaryKey(),
  host: text("host").notNull(),
  concurrency: integer("concurrency").notNull(),
  active: integer("active").notNull().default(0),
  startedAt: integer("started_at", { mode: "timestamp_ms" }).notNull(),
  beatAt: integer("beat_at", { mode: "timestamp_ms" }).notNull(),
});

export type Customer = typeof customers.$inferSelect;
export type ContentItem = typeof contentItems.$inferSelect;
export type Plan = typeof plans.$inferSelect;

/** In-app notifications; email is sent by the worker when emailStatus = "pending". */
export const notifications = sqliteTable(
  "notifications",
  {
    id: id(),
    customerId: text("customer_id"),
    userId: text("user_id"), // set for account emails (password reset)
    kind: text("kind").notNull(), // month_ready | approvals_due | connection_broken | post_failed | renewal_due | renewed | past_due | password_reset | welcome
    dedupeKey: text("dedupe_key"), // one notification per key
    title: text("title").notNull(),
    body: text("body").notNull(),
    link: text("link"),
    emailStatus: text("email_status").notNull().default("none"), // none | pending | sent | failed
    emailError: text("email_error"),
    readAt: integer("read_at", { mode: "timestamp_ms" }),
    createdAt: now("created_at"),
  },
  (t) => [uniqueIndex("notifications_dedupe").on(t.dedupeKey)],
);

export const passwordResets = sqliteTable("password_resets", {
  id: id(),
  userId: text("user_id").notNull(),
  tokenHash: text("token_hash").notNull().unique(),
  expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
  usedAt: integer("used_at", { mode: "timestamp_ms" }),
  createdAt: now("created_at"),
});

/** Billing history: one row per paid (or demo) period. */
export const payments = sqliteTable("payments", {
  id: id(),
  customerId: text("customer_id").notNull(),
  planId: text("plan_id").notNull(),
  amountInr: integer("amount_inr").notNull(),
  provider: text("provider").notNull(), // razorpay | demo | admin
  kind: text("kind").notNull().default("plan"), // plan | remake
  itemId: text("item_id"), // remake: the item it paid for
  note: text("note"), // remake: the client's change request
  orderId: text("order_id"),
  paymentId: text("payment_id"),
  status: text("status").notNull().default("paid"), // created | paid | failed
  periodStart: integer("period_start", { mode: "timestamp_ms" }),
  periodEnd: integer("period_end", { mode: "timestamp_ms" }),
  createdAt: now("created_at"),
});

/** Small key/value store for scheduler bookkeeping. */
export const kv = sqliteTable("kv", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});

/** Leads found for a client (trial "first leads" and later the lead-finder service). */
export const leads = sqliteTable("leads", {
  id: id(),
  customerId: text("customer_id").notNull(),
  kind: text("kind").notNull().default("business"), // business | person_post (a public post from someone asking for this service)
  name: text("name").notNull(),
  category: text("category"),
  location: text("location"),
  website: text("website"),
  phone: text("phone"),
  email: text("email"),
  contactName: text("contact_name"),
  sourceUrl: text("source_url"), // where the signal was found (listing, post, news, tender)
  signal: text("signal"), // what shows they may need the client's offer now
  whyFit: text("why_fit"),
  firstMessage: text("first_message"), // suggested opener, for the client to edit and send
  score: integer("score").notNull().default(0), // 0-100 from the checking pass
  status: text("status").notNull().default("review"), // review (admin) | approved (client sees it) | rejected | contacted
  engine: text("engine"),
  runId: text("run_id"),
  createdAt: now("created_at"),
});

/**
 * Meta ad campaigns the team runs for a client (plan includes N per month).
 * Lifecycle: draft (AI or admin) -> client_review -> approved -> in_meta (created PAUSED in the client's ad account)
 * -> live (switched ACTIVE; Meta reviews, metaStatus shows PENDING_REVIEW / ACTIVE / DISAPPROVED / WITH_ISSUES) -> ended.
 * Nothing is created in Meta or spends money without an admin click; nothing goes live without the client's approval.
 */
export const campaigns = sqliteTable("campaigns", {
  id: id(),
  customerId: text("customer_id").notNull(),
  month: text("month").notNull(), // YYYY-MM it counts against
  name: text("name").notNull(),
  status: text("status").notNull().default("draft"), // draft | client_review | changes_requested | approved | creating | in_meta | live | paused | ended | error
  spec: text("spec").notNull().default("{}"), // JSON: objective, daily_budget_inr, start, end, locations[], radius_km, age_min, age_max, cta, destination, audience_note, why
  clientNote: text("client_note"),
  metaCampaignId: text("meta_campaign_id"),
  metaAdsetId: text("meta_adset_id"),
  metaStatus: text("meta_status"), // effective_status from Meta
  metaIssues: text("meta_issues"), // review feedback / issues text
  insights: text("insights"), // JSON {spend, impressions, reach, clicks, results, cpr, at}
  error: text("error"),
  step: text("step"), // live progress while creating in Meta
  auto: integer("auto", { mode: "boolean" }).notNull().default(false), // drafted by the daily run, not by a click
  createdAt: now("created_at"),
  updatedAt: now("updated_at"),
});

export const campaignAds = sqliteTable("campaign_ads", {
  id: id(),
  campaignId: text("campaign_id").notNull(),
  source: text("source").notNull(), // content (an existing post/reel) | flow or ai (image made for the ad) | upload
  contentItemId: text("content_item_id"),
  mediaPath: text("media_path").notNull(),
  kind: text("kind").notNull().default("image"), // image | video
  primaryText: text("primary_text"),
  headline: text("headline"),
  description: text("description"),
  why: text("why"), // plain reason shown to the team and the client
  metaCreativeId: text("meta_creative_id"),
  metaAdId: text("meta_ad_id"),
  metaStatus: text("meta_status"),
  metaIssues: text("meta_issues"),
  createdAt: now("created_at"),
});

/** Client photos and videos. kind image|video; status new → ready (thumb/clip made) → described (AI notes) | failed. */
export const brandAssets = sqliteTable("brand_assets", {
  id: id(),
  customerId: text("customer_id").notNull(),
  kind: text("kind").notNull(), // image | video
  path: text("path").notNull(), // the original upload
  clipPath: text("clip_path"), // video: 1080x1920 H.264 copy without sound, for reels
  thumbPath: text("thumb_path"), // JPEG preview (video: a frame)
  originalName: text("original_name"),
  label: text("label").notNull().default("other"), // product | place | people | offer | testimonial | other
  note: text("note"), // what the client says it is
  description: text("description"), // what the AI sees
  tags: text("tags").notNull().default("[]"),
  durationSec: real("duration_sec"),
  status: text("status").notNull().default("new"),
  error: text("error"),
  usedCount: integer("used_count").notNull().default(0),
  createdAt: now("created_at"),
});

/**
 * Competitor ad research. A niche ("Skin clinics, Bengaluru") is shared by every client in it, so its ads are
 * collected once a week however many clients use it. Only ads anyone can see in the public ad libraries are stored.
 */
export const researchNiches = sqliteTable("research_niches", {
  id: id(),
  name: text("name").notNull(),
  keywords: text("keywords").notNull().default("[]"), // JSON: words searched in Meta's Ad Library
  country: text("country").notNull().default("IN"),
  pageTypes: text("page_types").notNull().default("[]"), // JSON: Facebook Page categories that count as competitors when a keyword finds them
  collect: integer("collect", { mode: "boolean" }).notNull().default(false), // the weekly run includes it (uses paid searches)
  createdAt: now("created_at"),
});

export const competitors = sqliteTable("competitors", {
  id: id(),
  nicheId: text("niche_id").notNull(),
  name: text("name").notNull(),
  metaPageId: text("meta_page_id"),
  website: text("website"), // host only, used for the Google library (it can't be searched by topic)
  category: text("category"), // the Facebook Page's own category, e.g. "Clothing (Brand)"
  source: text("source").notNull().default("ads"), // ads (seen in a keyword search) | kept (the team confirmed it) | manual (the team typed it in)
  status: text("status").notNull().default("review"), // review (keyword searches also find unrelated ads) | on (in reports and scores) | hidden
  createdAt: now("created_at"),
});

export const competitorAds = sqliteTable("competitor_ads", {
  id: id(),
  nicheId: text("niche_id").notNull(),
  competitorId: text("competitor_id").notNull(),
  source: text("source").notNull(), // meta | google
  extId: text("ext_id").notNull(), // the library's own ad id
  body: text("body"),
  title: text("title"),
  cta: text("cta"),
  linkUrl: text("link_url"),
  format: text("format"), // image | video | carousel | text
  platforms: text("platforms").notNull().default("[]"),
  startedAt: integer("started_at", { mode: "timestamp_ms" }),
  endedAt: integer("ended_at", { mode: "timestamp_ms" }),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
  versions: integer("versions").notNull().default(1),
  rank: integer("rank"), // best place in Meta's "most seen" order in lastWeek; null = not in a keyword search
  firstWeek: text("first_week").notNull(),
  lastWeek: text("last_week").notNull(), // last week it was seen
  createdAt: now("created_at"),
}, (t) => [uniqueIndex("competitor_ads_ext").on(t.nicheId, t.source, t.extId)]);

/** One row per ad per weekly scan: the history that shows what stopped, returned or kept running. */
export const adSightings = sqliteTable("ad_sightings", {
  adId: text("ad_id").notNull(),
  week: text("week").notNull(),
  rank: integer("rank"),
  versions: integer("versions").notNull().default(1),
}, (t) => [primaryKey({ columns: [t.adId, t.week] })]);

/** Every search made, so the weekly run can skip finished ones and the team can see searches used and errors. */
export const researchSearches = sqliteTable("research_searches", {
  id: text("id").primaryKey(), // <week>:<niche>:<kind>:<value>
  nicheId: text("niche_id").notNull(),
  week: text("week").notNull(),
  kind: text("kind").notNull(), // find (a competitor's Page by name) | keyword | page | google
  value: text("value").notNull(),
  ads: integer("ads").notNull().default(0), // ads in the answer
  total: integer("total").notNull().default(0), // ads the library says match
  error: text("error"),
  at: now("at"),
});
