import { requireAdmin } from "@/lib/auth";
import { AdminShell } from "../AdminShell";
import { SETTINGS, settingStatus } from "@/lib/secrets";
import { SettingForm, TestButton } from "./Forms";

export const metadata = { title: "Settings" };
export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  await requireAdmin();
  const rows = SETTINGS.map((s) => ({ ...s, ...settingStatus(s.name, s.secret) }));
  const flow = rows.filter((r) => r.name.startsWith("FLOW_"));
  const openai = rows.filter((r) => r.name === "OPENAI_API_KEY");
  const meta = rows.filter((r) => r.name === "META_ADS_TOKEN");
  return (
    <AdminShell active="settings">
      <h1 className="font-display text-[2.2rem] leading-none tracking-[-0.03em]" style={{ fontWeight: 800 }}>Settings</h1>
      <p className="mt-3 max-w-[75ch] text-ink-2">Keys for the services BrandMint uses. Paste them here instead of sending them in chat or email: they are stored encrypted in this server’s database and take effect right away (no redeploy).</p>

      <section className="mt-6 rounded-[14px] bg-sheet p-5 ring-1 ring-line">
        <h2 className="font-bold">Google Flow (images and videos)</h2>
        <p className="mt-1 text-sm text-ink-2">Create a member called <b>brandmint-server</b> in Flow Automator → Admin · Team members and paste its key. If Flow isn’t set up or fails, post images fall back to OpenAI.</p>
        <div className="mt-4 grid gap-3">{flow.map((r) => <SettingForm key={r.name} name={r.name} label={r.label} hint={r.hint} secret={r.secret} source={r.source} shown={r.shown} />)}</div>
        <div className="mt-3"><TestButton what="flow" /></div>
      </section>

      <section className="mt-6 rounded-[14px] bg-sheet p-5 ring-1 ring-line">
        <h2 className="font-bold">OpenAI (lead finder)</h2>
        <p className="mt-1 text-sm text-ink-2">Used for the web search that finds trial leads. Writing captions and plans still goes through the n8n gateway.</p>
        <div className="mt-4 grid gap-3">{openai.map((r) => <SettingForm key={r.name} name={r.name} label={r.label} hint={r.hint} secret={r.secret} source={r.source} shown={r.shown} />)}</div>
        <div className="mt-3"><TestButton what="openai" /></div>
      </section>
      <section className="mt-6 rounded-[14px] bg-sheet p-5 ring-1 ring-line">
        <h2 className="font-bold">Meta ads (client campaigns)</h2>
        <p className="mt-1 text-sm text-ink-2">A system-user token from the <b>BrandMint AI</b> business portfolio (the one that holds the clients’ accounts) with <b>ads_management</b>, <b>ads_read</b>, <b>pages_manage_ads</b> and <b>business_management</b>, assigned to the client ad accounts and Pages we have partner access to. Campaigns are always created paused; nothing spends until you click Go live on an approved campaign. If empty, the server’s posting token is used, which has no ads permission.</p>
        <div className="mt-4 grid gap-3">{meta.map((r) => <SettingForm key={r.name} name={r.name} label={r.label} hint={r.hint} secret={r.secret} source={r.source} shown={r.shown} />)}</div>
        <div className="mt-3"><TestButton what="meta" /></div>
      </section>
    </AdminShell>
  );
}
