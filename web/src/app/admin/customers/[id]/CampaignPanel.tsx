import { Suspense } from "react";
import { and, desc, eq, inArray, isNotNull } from "drizzle-orm";
import { db, schema } from "@/db";
import { SubmitButton } from "@/components/SubmitButton";
import { AutoRefresh } from "@/components/AutoRefresh";
import { mediaUrl } from "@/lib/storage";
import { fmtDateTime, inr, monthLabel, currentMonth } from "@/lib/format";
import { adsReady } from "@/lib/metaAds";
import { adAccountOf, autoDraftsOn, campaignAllowance, campaignProblems, ideasFor, OBJECTIVES, STATUS_LABEL, type Spec } from "@/lib/campaigns";
import { approvalValid, needsBuild } from "@/lib/campaignApproval";
import { advantageAudience, RADIUS } from "@/lib/metaLimits";
import { generationHeldFor } from "@/lib/jobs";
import { AdAccountBox } from "./AdAccountBox";
import {
  adminDraftCampaign, adminSetAutoDrafts, adminSaveCampaign, adminSaveAd, adminAddContentAd, adminUploadAds, adminSendCampaignToClient,
  adminMarkClientApproved, adminCreateInMeta, adminGoLive, adminPauseCampaign, adminSyncCampaign, adminDeleteCampaign,
  adminHoldJob, adminRunJobNow, adminCancelJob, adminHoldAllJobs,
} from "./campaigns";

const META_CLS = (s?: string | null) =>
  !s ? "bg-paper text-ink-3 ring-1 ring-line"
  : s === "ACTIVE" ? "bg-mint-wash text-mint-deep"
  : /DISAPPROVED|WITH_ISSUES|ERROR/.test(s) ? "bg-red-50 text-red-700"
  : /PENDING|IN_REVIEW|PROCESS/.test(s) ? "bg-amber-wash text-amber-deep"
  : "bg-paper text-ink-2 ring-1 ring-line";

const day = (d: string) => new Intl.DateTimeFormat("en-IN", { timeZone: "UTC", day: "numeric", month: "short" }).format(new Date(d));

/** What to do now, in one line per state. */
const NEXT: Record<string, string> = {
  draft: "check the ads below, then send them to the client.",
  client_review: "wait for the client to approve. They see it on their Ad campaigns page.",
  changes_requested: "make the client’s changes, then send it again.",
};

/** Meta ad campaigns for this client: draft → client approval → created paused in Meta → live, with status and results. */
export function CampaignPanel({ customerId }: { customerId: string }) {
  const Hidden = () => <input type="hidden" name="customerId" value={customerId} />;
  const adAccount = adAccountOf(customerId);
  const allow = campaignAllowance(customerId);
  const conn = db.select().from(schema.metaConnections).where(eq(schema.metaConnections.customerId, customerId)).get();
  const camps = db.select().from(schema.campaigns).where(eq(schema.campaigns.customerId, customerId)).orderBy(desc(schema.campaigns.createdAt)).all();
  const adsBy = new Map<string, Array<typeof schema.campaignAds.$inferSelect>>();
  if (camps.length) for (const a of db.select().from(schema.campaignAds).where(inArray(schema.campaignAds.campaignId, camps.map((c) => c.id))).all()) adsBy.set(a.campaignId, [...(adsBy.get(a.campaignId) || []), a]);
  const library = db.select().from(schema.contentItems)
    .where(and(eq(schema.contentItems.customerId, customerId), isNotNull(schema.contentItems.mediaPath), inArray(schema.contentItems.status, ["approved", "scheduled", "published", "awaiting_approval", "ready_draft"])))
    .orderBy(desc(schema.contentItems.updatedAt)).limit(40).all();
  const busy = camps.some((c) => ["drafting", "creating"].includes(c.status) || c.step);
  const customer = db.select().from(schema.customers).where(eq(schema.customers.id, customerId)).get();
  const ideas = customer ? ideasFor(customer) : [];
  const auto = autoDraftsOn(), held = generationHeldFor(customerId);
  const ready = adsReady() && !!adAccount && !!conn?.pageId;

  return (
    <section className="mt-8 rounded-[14px] bg-sheet p-5 ring-1 ring-line">
      <AutoRefresh active={busy} ms={6000} />
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="font-bold">Meta ad campaigns</h2>
          <p className="tnum mt-1 text-sm text-ink-2">
            {allow.included ? `${monthLabel(currentMonth())}: ${allow.used} of ${allow.included} included campaign${allow.included === 1 ? "" : "s"} used` : "This client’s plan has no campaigns included"}{allow.budgetInr ? ` · suggested budget ${inr(allow.budgetInr)} per campaign (paid by the client to Meta)` : ""}.
          </p>
          <p className="mt-1 text-sm text-ink-2">Created <b>paused</b> in the client’s ad account; nothing spends until the client approves and you click <b>Go live</b>. Meta then reviews the ads.</p>
        </div>
        <form action={adminDraftCampaign} className="flex flex-wrap items-center gap-2"><Hidden />
          <input name="note" placeholder="Optional brief, e.g. ‘Diwali corporate gifting, Bengaluru offices’" className="field w-72 max-w-full py-1.5" />
          <SubmitButton className="btn btn-primary" pending="Queued">Draft a campaign with AI</SubmitButton>
        </form>
      </div>

      <div className="mt-4 rounded-[12px] bg-mint-wash p-4 text-sm">
        {ideas.length ? (
          <>
            <p className="font-semibold">The next draft will use these ideas from Market research</p>
            <ul className="mt-2 space-y-1.5">{ideas.map((x) => <li key={x.id}>{x.tip} <span className="text-ink-2">{x.why}</span></li>)}</ul>
            <p className="mt-2 text-ink-2">Only the idea is used. The words come from this client’s own details.</p>
          </>
        ) : <p>There is nothing to use from Market research yet, so a draft would come only from this client’s own details. Follow the “Next” step in Market research above first.</p>}
        {held && <p className="mt-2 font-semibold text-amber-deep">AI generation is paused. A draft you start now waits until you resume it.</p>}
        <form action={adminSetAutoDrafts} className="mt-3 flex flex-wrap items-center gap-3 border-t border-line pt-3"><Hidden /><input type="hidden" name="on" value={auto ? "0" : "1"} />
          <span className="text-ink-2">{auto ? "On for all clients: every morning, clients with a plan, market research and no campaign yet get a first draft. It uses AI credit." : "Off: a draft starts only when you click. Switch on to draft each new client’s first campaign by itself. It uses AI credit."}</span>
          <SubmitButton className="btn btn-ghost" pending="Saving">{auto ? "Switch off automatic drafts" : "Switch on automatic drafts"}</SubmitButton>
        </form>
      </div>

      <div className="mt-4 rounded-[12px] bg-white p-4 text-sm ring-1 ring-line">
        <Suspense fallback={<p className="text-ink-2">Looking for this client’s ad account…</p>}>
          <AdAccountBox customerId={customerId} />
        </Suspense>
        <p className="mt-3 border-t border-line pt-3 text-ink-2">
          Page: {conn?.pageName ? `${conn.pageName}${conn.igUsername ? ` · @${conn.igUsername}` : " (no Instagram linked)"}` : <span className="text-red-700">not connected</span>}
          {" · "}Meta ads token: {adsReady() ? "set" : <span className="text-red-700">missing (Admin → Settings)</span>}
        </p>
      </div>

      {!camps.length && <p className="mt-4 text-sm text-ink-2">No campaigns yet.</p>}
      <div className="mt-4 space-y-4">
        {camps.map((c) => {
          const s = JSON.parse(c.spec || "{}") as Spec;
          const items = adsBy.get(c.id) || [];
          const ins = c.insights ? JSON.parse(c.insights) as { spend: number; impressions: number; reach: number; clicks: number; results: number; cpr: number | null; at: number } : null;
          const approved = approvalValid(c, items);
          const rebuild = needsBuild(c, items);
          const fix = !approved && items.length && !["drafting", "creating", "live", "ended"].includes(c.status) ? campaignProblems(c, items) : [];
          const locked = ["creating", "live"].includes(c.status);
          const H = () => <><Hidden /><input type="hidden" name="campaignId" value={c.id} /></>;
          return (
            <details key={c.id} open={!["ended"].includes(c.status)} className="rounded-[12px] bg-white p-4 ring-1 ring-line">
              <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2">
                <span className="font-semibold">{c.name} <span className="font-normal text-ink-3">· {s.objective ? OBJECTIVES[s.objective] : "…"} · {monthLabel(c.month)}</span></span>
                <span className="flex flex-wrap gap-2 text-xs">
                  <span className="rounded-full bg-ink px-2.5 py-1 font-semibold text-white">{STATUS_LABEL[c.status] || c.status}</span>
                  {approved && <span className="rounded-full bg-mint-wash px-2.5 py-1 font-semibold text-mint-deep">Client approved</span>}
                  {c.metaStatus && <span className={`rounded-full px-2.5 py-1 font-semibold ${META_CLS(c.metaStatus)}`}>Meta: {c.metaStatus}</span>}
                </span>
              </summary>
              {c.step && <p className="mt-2 text-sm text-amber-deep">{c.step}</p>}
              {c.error && <p className="mt-2 whitespace-pre-wrap rounded bg-red-50 p-2 text-sm text-red-700">{c.error}</p>}
              {c.metaIssues && <p className="mt-2 whitespace-pre-wrap rounded bg-amber-wash p-2 text-sm text-amber-deep">Meta: {c.metaIssues}</p>}
              {c.clientNote && <p className="mt-2 text-sm text-ink-2"><b>Note:</b> {c.clientNote}</p>}
              {s.why && <p className="mt-2 text-sm text-ink-2"><b>Why this campaign:</b> {s.why}</p>}
              {s.cost_usd !== undefined && <p className="tnum mt-2 text-xs text-ink-3">AI credit used for this draft: about ${s.cost_usd.toFixed(2)}</p>}
              {ins && <p className="tnum mt-2 text-sm">Spent {inr(ins.spend)} · reach {ins.reach.toLocaleString("en-IN")} · clicks {ins.clicks} · results {ins.results}{ins.cpr ? ` · ${inr(ins.cpr)} per result` : ""} <span className="text-ink-3">({fmtDateTime(new Date(ins.at))})</span></p>}

              {fix.length > 0 && (
                <div className="mt-2 rounded bg-amber-wash p-3 text-sm text-amber-deep">
                  <p className="font-semibold">Fix this before the client is asked to approve. Meta would refuse it.</p>
                  <ul className="mt-1 list-disc pl-5">{fix.map((x) => <li key={x}>{x}</li>)}</ul>
                </div>
              )}
              {NEXT[c.status] && !fix.length && <p className="mt-2 font-semibold">Next: {NEXT[c.status]}</p>}
              {s.start && s.end && <p className="tnum mt-1 text-sm">{inr(s.daily_budget_inr)} a day, {day(s.start)} to {day(s.end)}{s.locations?.length ? `, within ${s.radius_km} km of ${s.locations.join(", ")}` : ""}, ages {s.age_min} to {s.age_max}.</p>}
              {c.status !== "drafting" && (
                <details className="mt-2"><summary className="cursor-pointer text-sm font-semibold">Change the budget, dates or audience</summary>
                <form action={adminSaveCampaign} className="mt-3 grid gap-2 text-sm md:grid-cols-4"><H />
                  <label className="md:col-span-2">Name<input name="name" defaultValue={c.name} className="field w-full py-1.5" disabled={locked} /></label>
                  <label>Objective<select name="objective" defaultValue={s.objective} className="field w-full py-1.5" disabled={locked}>{Object.entries(OBJECTIVES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
                  <label>Daily budget ₹<input name="daily_budget_inr" type="number" min={100} defaultValue={s.daily_budget_inr} className="field w-full py-1.5" disabled={locked} /></label>
                  <label>Start<input name="start" type="date" defaultValue={s.start} className="field w-full py-1.5" disabled={locked} /></label>
                  <label>End<input name="end" type="date" defaultValue={s.end} className="field w-full py-1.5" disabled={locked} /></label>
                  <label className="md:col-span-2">Cities (comma separated)<input name="locations" defaultValue={(s.locations || []).join(", ")} className="field w-full py-1.5" disabled={locked} /></label>
                  <label>Radius km ({RADIUS.min} to {RADIUS.max})<input name="radius_km" type="number" min={RADIUS.min} max={RADIUS.max} defaultValue={s.radius_km} className="field w-full py-1.5" disabled={locked} /></label>
                  <label>Age from<input name="age_min" type="number" min={18} max={65} defaultValue={s.age_min} className="field w-full py-1.5" disabled={locked} /></label>
                  <label>Age to<input name="age_max" type="number" min={18} max={65} defaultValue={s.age_max} className="field w-full py-1.5" disabled={locked} /></label>
                  <label>Website (traffic ads)<input name="website" defaultValue={s.website || ""} className="field w-full py-1.5" disabled={locked} /></label>
                  {s.audience_note && <p className="text-ink-3 md:col-span-4">Audience: {s.audience_note} · {advantageAudience(s.age_min, s.age_max) ? "Advantage+ audience on" : "Advantage+ audience off, so Meta keeps to exactly these ages"}</p>}
                  {!locked && <div className="md:col-span-4"><SubmitButton className="btn btn-ghost" pending="Saving">Save plan</SubmitButton>{s.daily_budget_inr && s.start && s.end ? <span className="tnum ml-3 text-ink-3">≈ {inr(s.daily_budget_inr * (Math.round((Date.parse(s.end) - Date.parse(s.start)) / 86400e3) + 1))} total</span> : null}</div>}
                </form>
                </details>
              )}

              <div className="mt-4 grid gap-3 md:grid-cols-3">
                {items.map((a, i) => (
                  <form key={a.id} action={adminSaveAd} className="rounded-[10px] p-3 ring-1 ring-line"><H /><input type="hidden" name="adId" value={a.id} />
                    {a.kind === "video" ? <video src={mediaUrl(a.mediaPath)!} controls preload="metadata" className="aspect-[4/5] w-full rounded bg-ink object-cover" />
                      : <img src={mediaUrl(a.mediaPath)!} alt="" className="aspect-[4/5] w-full rounded object-cover" />}
                    <p className="mt-1 text-xs text-ink-3">Ad {i + 1} · {a.source === "flow" ? "made in Google Flow" : a.source === "ai" ? "made with AI" : a.source === "upload" ? "uploaded" : "from posts"}{a.metaStatus ? ` · Meta: ${a.metaStatus}` : ""}</p>
                    {a.why && <p className="mt-2 text-sm text-ink-2"><b>Why this ad:</b> {a.why}</p>}
                    {a.metaIssues && <p className="mt-1 text-xs text-red-700">{a.metaIssues}</p>}
                    <label className="mt-2 block text-xs">Primary text<textarea name="primaryText" defaultValue={a.primaryText || ""} rows={4} className="field w-full text-sm" disabled={locked} /></label>
                    <label className="block text-xs">Headline<input name="headline" defaultValue={a.headline || ""} className="field w-full py-1 text-sm" disabled={locked} /></label>
                    <label className="block text-xs">Description<input name="description" defaultValue={a.description || ""} className="field w-full py-1 text-sm" disabled={locked} /></label>
                    {!locked && <div className="mt-2 flex gap-2"><SubmitButton className="btn btn-ghost" pending="Saving">Save</SubmitButton><SubmitButton name="remove" value="1" className="btn btn-ghost" pending="Removing">Remove</SubmitButton></div>}
                  </form>
                ))}
              </div>

              {!locked && c.status !== "drafting" && (
                <div className="mt-3 flex flex-wrap items-end gap-3 text-sm">
                  <form action={adminAddContentAd} className="flex flex-wrap items-end gap-2"><H />
                    <label>Add from posts and reels<select name="contentItemId" className="field w-72 max-w-full py-1.5">{library.map((it) => { const b = JSON.parse(it.brief || "{}"); return <option key={it.id} value={it.id}>{it.type} · {String(b.topic || b.title || b.file || it.id).slice(0, 60)}</option>; })}</select></label>
                    <SubmitButton className="btn btn-ghost" pending="Adding">Add</SubmitButton>
                  </form>
                  <form action={adminUploadAds} className="flex flex-wrap items-end gap-2"><H />
                    <label>Upload images / videos<input type="file" name="files" multiple accept="image/jpeg,image/png,image/webp,video/mp4,video/quicktime" className="block w-60 max-w-full text-xs" /></label>
                    <SubmitButton className="btn btn-ghost" pending="Uploading">Upload</SubmitButton>
                  </form>
                </div>
              )}

              <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-3">
                {["draft", "changes_requested", "error", "approved", "in_meta", "paused"].includes(c.status) && !approved && (
                  <form action={adminSendCampaignToClient}><H /><SubmitButton className="btn btn-primary" pending="Sending" disabled={!items.length || fix.length > 0}>Send to client for approval</SubmitButton></form>
                )}
                {!approved && !["drafting", "creating", "live"].includes(c.status) && (
                  <form action={adminMarkClientApproved}><H /><SubmitButton className="btn btn-ghost" pending="Saving" disabled={!items.length || fix.length > 0}>Client approved (WhatsApp / phone)</SubmitButton></form>
                )}
                {(["draft", "client_review", "changes_requested", "approved", "error"].includes(c.status) || (["in_meta", "paused"].includes(c.status) && rebuild)) && (
                  <form action={adminCreateInMeta}><H /><SubmitButton className="btn btn-ghost" pending="Queued" disabled={!ready || !items.length}>{c.metaCampaignId ? "Finish creating in Meta (paused)" : "Create in Meta (paused)"}</SubmitButton></form>
                )}
                {(c.status === "in_meta" || c.status === "paused") && (
                  <form action={adminGoLive}><H /><SubmitButton className="btn btn-primary" pending="Queued" disabled={!approved || rebuild}>{!approved ? "Go live (needs client approval)" : rebuild ? "Go live (create in Meta first)" : "Go live"}</SubmitButton></form>
                )}
                {c.status === "live" && <form action={adminPauseCampaign}><H /><SubmitButton className="btn btn-ghost" pending="Pausing">Pause in Meta</SubmitButton></form>}
                {c.metaCampaignId && <form action={adminSyncCampaign}><H /><SubmitButton className="btn btn-ghost" pending="Queued">Refresh status and results</SubmitButton></form>}
                {c.metaCampaignId && adAccount && <a className="btn btn-ghost" target="_blank" rel="noopener noreferrer" href={`https://adsmanager.facebook.com/adsmanager/manage/campaigns?act=${adAccount.replace("act_", "")}&selected_campaign_ids=${c.metaCampaignId}`}>Open in Ads Manager</a>}
                {!c.metaCampaignId && !["drafting", "creating"].includes(c.status) && <form action={adminDeleteCampaign}><H /><SubmitButton className="btn btn-ghost" pending="Deleting">Delete draft</SubmitButton></form>}
              </div>
              {approved && <p className="mt-2 text-xs text-ink-3">Approved {fmtDateTime(new Date(s.client_approved_at!))} by {s.approved_by || "the client"}</p>}
            </details>
          );
        })}
      </div>
    </section>
  );
}

const JOB_LABEL: Record<string, string> = {
  generate_item: "Make post/reel", plan_month: "Plan content", prepare_asset: "Prepare video", describe_asset: "Describe photo/video", brand_profile: "Brand profile", trial_setup: "Trial setup", find_leads: "Find leads",
  campaign_draft: "Draft campaign", campaign_create: "Create campaign in Meta", campaign_live: "Campaign go live", campaign_sync: "Campaign sync",
  ready_remake: "Remake", redo_image: "Redo image", send_email: "Email", veo_test: "Test clip",
};

/** This client's waiting and running jobs, with hold / run now / cancel. */
export function QueuePanel({ customerId }: { customerId: string }) {
  const jobs = db.select().from(schema.jobs).where(and(eq(schema.jobs.customerId, customerId), inArray(schema.jobs.status, ["queued", "running"]))).orderBy(schema.jobs.runAt).limit(80).all();
  if (!jobs.length) return null;
  const items = new Map(db.select({ id: schema.contentItems.id, brief: schema.contentItems.brief, type: schema.contentItems.type }).from(schema.contentItems).where(eq(schema.contentItems.customerId, customerId)).all().map((i) => [i.id, i]));
  const held = (d: Date) => d.getTime() > Date.now() + 365 * 86400e3;
  const Hidden = () => <input type="hidden" name="customerId" value={customerId} />;
  return (
    <section className="mt-8 rounded-[14px] bg-sheet p-5 ring-1 ring-line">
      <AutoRefresh active ms={10000} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h2 className="font-bold">Job queue</h2><p className="mt-1 text-sm text-ink-2">Work waiting or running for this client. Hold stops a job until you run it; cancel drops it.</p></div>
        <form action={adminHoldAllJobs}><Hidden /><SubmitButton className="btn btn-ghost" pending="Holding">Hold all waiting jobs</SubmitButton></form>
      </div>
      <ul className="mt-3 divide-y divide-line rounded-[12px] bg-white ring-1 ring-line">
        {jobs.map((j) => {
          const p = JSON.parse(j.payload || "{}");
          const it = p.itemId ? items.get(p.itemId) : null;
          const what = it ? `${it.type} · ${String(JSON.parse(it.brief || "{}").topic || JSON.parse(it.brief || "{}").title || "").slice(0, 70)}` : "";
          return (
            <li key={j.id} className="flex flex-wrap items-center justify-between gap-2 p-3 text-sm">
              <span><b>{JOB_LABEL[j.type] || j.type}</b>{what ? ` · ${what}` : ""} <span className="text-ink-3">· {j.status === "running" ? `running${j.step ? `: ${j.step}` : ""}` : held(j.runAt) ? "on hold" : `waiting${j.attempts ? ` (try ${j.attempts + 1})` : ""}`}</span></span>
              {j.status === "queued" && (
                <span className="flex gap-2">
                  {held(j.runAt) || j.runAt > new Date() ? <form action={adminRunJobNow}><Hidden /><input type="hidden" name="jobId" value={j.id} /><SubmitButton className="btn btn-ghost" pending="…">Run now</SubmitButton></form>
                    : <form action={adminHoldJob}><Hidden /><input type="hidden" name="jobId" value={j.id} /><SubmitButton className="btn btn-ghost" pending="…">Hold</SubmitButton></form>}
                  <form action={adminCancelJob}><Hidden /><input type="hidden" name="jobId" value={j.id} /><SubmitButton className="btn btn-ghost" pending="…">Cancel</SubmitButton></form>
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
