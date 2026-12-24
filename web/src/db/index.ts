import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import * as schema from "./schema";

const file = (process.env.DATABASE_URL || "file:./dev.db").replace(/^file:/, "");

const g = globalThis as unknown as { __sqlite?: Database.Database };
const sqlite = g.__sqlite ?? new Database(file);
if (!g.__sqlite) {
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("busy_timeout = 5000");
  migrate(sqlite);
  g.__sqlite = sqlite;
}

export const db = drizzle(sqlite, { schema });
export { sqlite };
export { schema };

/** Small additive migrations so existing databases pick up new columns without a manual step. */
function migrate(d: Database.Database) {
  const cols = (t: string) => (d.prepare(`pragma table_info(${t})`).all() as { name: string }[]).map((c) => c.name);
  const jobCols = cols("jobs");
  if (jobCols.length) {
    if (!jobCols.includes("step")) d.exec("alter table jobs add column step text");
    if (!jobCols.includes("started_at")) d.exec("alter table jobs add column started_at integer");
  }
  const mc = cols("meta_connections");
  if (mc.length) {
    const add = (c: string, t: string) => { if (!mc.includes(c)) d.exec(`alter table meta_connections add column ${c} ${t}`); };
    add("kind", "text not null default 'facebook'");
    add("meta_user_id", "text");
    add("token_expires_at", "integer");
    add("last_error", "text");
    add("last_checked_at", "integer");
  }
  d.exec(`create table if not exists meta_pending (
    id text primary key not null, customer_id text not null, payload text not null,
    created_at integer not null default (unixepoch() * 1000))`);
  const uc = cols("users");
  if (uc.length && !uc.includes("session_version")) d.exec("alter table users add column session_version integer not null default 0");
  d.exec(`create table if not exists notifications (
    id text primary key not null, customer_id text, user_id text, kind text not null, dedupe_key text,
    title text not null, body text not null, link text, email_status text not null default 'none', email_error text,
    read_at integer, created_at integer not null default (unixepoch() * 1000))`);
  d.exec("create unique index if not exists notifications_dedupe on notifications (dedupe_key)");
  d.exec(`create table if not exists password_resets (
    id text primary key not null, user_id text not null, token_hash text not null unique,
    expires_at integer not null, used_at integer, created_at integer not null default (unixepoch() * 1000))`);
  d.exec(`create table if not exists payments (
    id text primary key not null, customer_id text not null, plan_id text not null, amount_inr integer not null,
    provider text not null, order_id text, payment_id text, status text not null default 'paid',
    period_start integer, period_end integer, created_at integer not null default (unixepoch() * 1000))`);
  const addCol = (t: string, c: string, type: string) => { const have = cols(t); if (have.length && !have.includes(c)) d.exec(`alter table ${t} add column ${c} ${type}`); };
  addCol("payments", "kind", "text not null default 'plan'");
  addCol("payments", "item_id", "text");
  addCol("payments", "note", "text");
  addCol("subscriptions", "rzp_subscription_id", "text");
  addCol("subscriptions", "rzp_status", "text");
  addCol("approvals", "charge", "text not null default 'free'");
  addCol("plans", "campaigns", "integer not null default 0");
  addCol("plans", "ad_budget_inr", "integer not null default 0");
  addCol("content_items", "pending_note", "text"); // change noted for the next revision round
  d.exec("create table if not exists kv (key text primary key not null, value text not null)");
  d.exec(`create table if not exists leads (
    id text primary key not null, customer_id text not null, kind text not null default 'business', name text not null,
    category text, location text, website text, phone text, email text, contact_name text, source_url text, signal text,
    why_fit text, first_message text, score integer not null default 0, status text not null default 'review',
    engine text, run_id text, created_at integer not null default (unixepoch() * 1000))`);
  d.exec(`create index if not exists leads_customer on leads (customer_id, status)`);
  d.exec(`create table if not exists campaigns (
    id text primary key not null, customer_id text not null, month text not null, name text not null,
    status text not null default 'draft', spec text not null default '{}', client_note text, meta_campaign_id text,
    meta_adset_id text, meta_status text, meta_issues text, insights text, error text, step text,
    created_at integer not null default (unixepoch() * 1000), updated_at integer not null default (unixepoch() * 1000))`);
  d.exec(`create index if not exists campaigns_customer on campaigns (customer_id, month)`);
  d.exec(`create table if not exists campaign_ads (
    id text primary key not null, campaign_id text not null, source text not null, content_item_id text,
    media_path text not null, kind text not null default 'image', primary_text text, headline text, description text,
    meta_creative_id text, meta_ad_id text, meta_status text, meta_issues text,
    created_at integer not null default (unixepoch() * 1000))`);
  addCol("campaigns", "auto", "integer not null default 0");
  addCol("campaign_ads", "why", "text");
  d.exec(`create table if not exists workers (
    id text primary key not null, host text not null, concurrency integer not null,
    active integer not null default 0, started_at integer not null, beat_at integer not null)`);
  // client photos and videos (onboarding + Brand → Photos & videos); the planner uses them before AI images
  d.exec(`create table if not exists brand_assets (
    id text primary key not null, customer_id text not null, kind text not null, path text not null,
    clip_path text, thumb_path text, original_name text, label text not null default 'other', note text,
    description text, tags text not null default '[]', duration_sec real, status text not null default 'new',
    error text, used_count integer not null default 0, created_at integer not null default (unixepoch() * 1000))`);
  d.exec(`create index if not exists brand_assets_customer on brand_assets (customer_id, status)`);
  // competitor ad research (src/lib/research.ts)
  addCol("customers", "niche_id", "text");
  d.exec(`create table if not exists research_niches (
    id text primary key not null, name text not null, keywords text not null default '[]', country text not null default 'IN',
    page_types text not null default '[]', collect integer not null default 0, created_at integer not null default (unixepoch() * 1000))`);
  d.exec(`create table if not exists competitors (
    id text primary key not null, niche_id text not null, name text not null, meta_page_id text, website text,
    category text,
    source text not null default 'ads', status text not null default 'review', created_at integer not null default (unixepoch() * 1000))`);
  d.exec(`create index if not exists competitors_niche on competitors (niche_id)`);
  d.exec(`create table if not exists competitor_ads (
    id text primary key not null, niche_id text not null, competitor_id text not null, source text not null, ext_id text not null,
    body text, title text, cta text, link_url text, format text, platforms text not null default '[]', started_at integer,
    ended_at integer, active integer not null default 1, versions integer not null default 1, rank integer,
    first_week text not null, last_week text not null, created_at integer not null default (unixepoch() * 1000))`);
  d.exec(`create unique index if not exists competitor_ads_ext on competitor_ads (niche_id, source, ext_id)`);
  d.exec(`create table if not exists ad_sightings (
    ad_id text not null, week text not null, rank integer, versions integer not null default 1, primary key (ad_id, week))`);
  d.exec(`create table if not exists research_searches (
    id text primary key not null, niche_id text not null, week text not null, kind text not null, value text not null,
    ads integer not null default 0, total integer not null default 0, error text, at integer not null default (unixepoch() * 1000))`);
}
