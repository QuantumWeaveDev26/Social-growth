"use server";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { SETTINGS, setSetting, clearSetting, type SettingName } from "@/lib/secrets";

const back = () => revalidatePath("/admin/settings");

/** Saves one key/address (encrypted). Empty input = keep what's there. Returns a short message for the page. */
export async function saveSetting(_: unknown, fd: FormData): Promise<{ ok: boolean; msg: string }> {
  await requireAdmin();
  const name = String(fd.get("name")) as SettingName;
  const def = SETTINGS.find((s) => s.name === name);
  if (!def) return { ok: false, msg: "Unknown setting" };
  if (fd.get("clear") === "1") { clearSetting(name); back(); return { ok: true, msg: "Removed" }; }
  const value = String(fd.get("value") || "").trim();
  if (!value) return { ok: false, msg: "Nothing entered" };
  if (!def.pattern.test(value)) return { ok: false, msg: `That doesn't look like ${def.hint}` };
  setSetting(name, value);
  back();
  return { ok: true, msg: "Saved (encrypted)" };
}

/** Checks the Flow server answers with this key (no credits used). */
export async function testFlow(): Promise<{ ok: boolean; msg: string }> {
  await requireAdmin();
  try {
    const { flowPing } = await import("@/lib/flow");
    const r = await flowPing();
    return { ok: true, msg: `Connected in ${r.ms} ms. ${r.worker}` };
  } catch (e) { return { ok: false, msg: String(e instanceof Error ? e.message : e).slice(0, 300) }; }
}

/** Checks the OpenAI key with a tiny request (lists models; costs nothing). */
export async function testOpenAI(): Promise<{ ok: boolean; msg: string }> {
  await requireAdmin();
  const { getSetting } = await import("@/lib/secrets");
  const key = getSetting("OPENAI_API_KEY");
  if (!key) return { ok: false, msg: "No OpenAI key saved" };
  try {
    const r = await fetch("https://api.openai.com/v1/models", { headers: { Authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(20_000) });
    return r.ok ? { ok: true, msg: "Key works" } : { ok: false, msg: `OpenAI said ${r.status}${r.status === 401 ? " (wrong or revoked key)" : ""}` };
  } catch (e) { return { ok: false, msg: String(e instanceof Error ? e.message : e).slice(0, 200) }; }
}

/** Lists the ad accounts the Meta ads token can manage (read only). */
export async function testMetaAds(): Promise<{ ok: boolean; msg: string }> {
  await requireAdmin();
  try {
    const { listAdAccounts, adsReady, adsTokenCheck } = await import("@/lib/metaAds");
    if (!adsReady()) return { ok: false, msg: "No Meta ads token saved" };
    const check = await adsTokenCheck().catch(() => null); // if Meta won't list permissions, the account list still tells
    const lacks = check?.missing.length ? `This token is missing: ${check.missing.join(", ")}. It was made with ${check.madeWith}.` : "";
    let accs: Awaited<ReturnType<typeof listAdAccounts>>;
    try { accs = await listAdAccounts(); }
    catch (e) { if (lacks) return { ok: false, msg: `${lacks} Generate a new one with these ticked.` }; throw e; }
    const found = accs.length ? `${accs.length} ad account${accs.length === 1 ? "" : "s"}: ${accs.slice(0, 8).map((a) => `${a.name} (${a.id})`).join(", ")}` : "It can't see any ad accounts yet";
    return lacks ? { ok: false, msg: `${found}. ${lacks}` } : { ok: true, msg: `Token works. ${found}` };
  } catch (e) { return { ok: false, msg: String(e instanceof Error ? e.message : e).slice(0, 300) }; }
}
