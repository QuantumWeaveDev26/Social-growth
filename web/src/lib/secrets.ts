/**
 * Keys the team enters in Admin → Settings (so they never go through chat or the code repo).
 * Stored in the database encrypted with AES-256-GCM (src/lib/crypto.ts, key = TOKEN_KEY). A value saved here wins
 * over the same-named server environment variable; the UI never shows a saved value back, only its last 4 characters.
 */
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { seal, open } from "./crypto";

export const SETTINGS = [
  { name: "FLOW_API_URL", label: "Flow Automator address", secret: false, hint: "https://flow-automator-dell.agentarjun.tech", pattern: /^https:\/\/[^\s/]+(\/\S*)?$/ },
  { name: "FLOW_API_KEY", label: "Flow Automator key (brandmint-server member)", secret: true, hint: "flw_…", pattern: /^flw_[\w-]{20,}$/ },
  { name: "META_ADS_TOKEN", label: "Meta ads token (system user with ads_management)", secret: true, hint: "EAA…", pattern: /^EAA[\w-]{40,}$/ },
  { name: "OPENAI_API_KEY", label: "OpenAI API key (lead finder)", secret: true, hint: "sk-…", pattern: /^sk-[\w-]{20,}$/ },
] as const;
export type SettingName = (typeof SETTINGS)[number]["name"];

const k = (name: string) => `secret:${name}`;

export function getSetting(name: SettingName): string {
  const row = db.select().from(schema.kv).where(eq(schema.kv.key, k(name))).get();
  const saved = row ? open(row.value) : null;
  return (saved || process.env[name] || "").trim();
}

export function setSetting(name: SettingName, value: string) {
  const v = seal(value.trim());
  db.insert(schema.kv).values({ key: k(name), value: v }).onConflictDoUpdate({ target: schema.kv.key, set: { value: v } }).run();
}
export function clearSetting(name: SettingName) {
  db.delete(schema.kv).where(eq(schema.kv.key, k(name))).run();
}

/** What the admin page may show: where the value comes from and a masked hint. */
export function settingStatus(name: SettingName, secret: boolean) {
  const row = db.select().from(schema.kv).where(eq(schema.kv.key, k(name))).get();
  const saved = row ? open(row.value) : null;
  const val = saved || process.env[name] || "";
  return {
    source: saved ? ("saved" as const) : process.env[name] ? ("server" as const) : ("none" as const),
    shown: !val ? "" : secret ? `…${val.slice(-4)}` : val,
  };
}
