import { desc, eq, inArray } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireCustomer } from "@/lib/auth";
import { fmtDateTime, inr } from "@/lib/format";
import { mediaUrl } from "@/lib/storage";
import { OBJECTIVES, type Spec } from "@/lib/campaigns";
import { approvalValid, campaignFingerprint } from "@/lib/campaignApproval";
import { SubmitButton } from "@/components/SubmitButton";
import { clientCampaignDecision } from "./actions";

export const metadata = { title: "Ad campaigns" };
export const dynamic = "force-dynamic";

const CLIENT_STATUS: Record<string, string> = {
  client_review: "Waiting for your approval", changes_requested: "We’re making your changes", approved: "Approved, being set up",
  creating: "Being set up in Meta", in_meta: "Ready to go live", live: "Live", paused: "Paused", ended: "Ended", error: "Being set up",
};

export default async function CampaignsPage({ searchParams }: { searchParams: Promise<{ changed?: string }> }) {
  const { changed } = await searchParams;
  const { customer } = await requireCustomer();
  const camps = db.select().from(schema.campaigns)
    .where(eq(schema.campaigns.customerId, customer.id)).orderBy(desc(schema.campaigns.createdAt)).all()
    .filter((c) => !["drafting", "draft"].includes(c.status));
  const ads = camps.length ? db.select().from(schema.campaignAds).where(inArray(schema.campaignAds.campaignId, camps.map((c) => c.id))).all() : [];
  return (
    <main className="px-4 sm:px-8 lg:px-12 pb-20 pt-6 lg:pt-10">
      <header className="border-b border-line pb-6">
        <h1 className="font-display text-[1.85rem] sm:text-[2.3rem] leading-none tracking-[-0.03em]" style={{ fontWeight: 800 }}>Ad campaigns</h1>
        <p className="mt-3 max-w-[720px] text-ink-2">Meta ads the BrandMint team runs for you on Facebook and Instagram. Nothing runs or spends until you approve it. The ad budget is paid by you directly to Meta from your ad account.</p>
      </header>
      {changed && <p role="status" className="mt-6 rounded-[12px] bg-amber-wash p-4 text-sm text-amber-deep">This campaign was updated while you had it open, so your approval wasn’t saved. Please check the latest version below and approve it again.</p>}
      {!camps.length && <p className="mt-16 text-center text-ink-2">No campaigns yet. We’ll send you the first one to approve here.</p>}
      <div className="mt-8 space-y-6">
        {camps.map((c) => {
          const s = JSON.parse(c.spec || "{}") as Spec;
          const ins = c.insights ? JSON.parse(c.insights) as { spend: number; reach: number; clicks: number; results: number; cpr: number | null; at: number } : null;
          const days = s.start && s.end ? Math.round((Date.parse(s.end) - Date.parse(s.start)) / 86400e3) + 1 : 0;
          const mine = ads.filter((a) => a.campaignId === c.id);
          return (
            <section key={c.id} className="rounded-[14px] bg-sheet p-5 ring-1 ring-line">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold">{c.name}</h2>
                  <p className="tnum mt-1 text-sm text-ink-2">
                    Goal: {s.objective ? OBJECTIVES[s.objective] : "-"} · {inr(s.daily_budget_inr || 0)} a day{days ? ` for ${days} days (about ${inr((s.daily_budget_inr || 0) * days)} in total, paid to Meta)` : ""}
                    {s.start ? ` · ${s.start} to ${s.end}` : ""}
                  </p>
                  <p className="mt-1 text-sm text-ink-2">Who sees it: people aged {s.age_min}–{s.age_max}{s.locations?.length ? ` within ${s.radius_km} km of ${s.locations.join(", ")}` : " in India"}{s.audience_note ? `. ${s.audience_note}` : ""}</p>
                </div>
                <span className="rounded-full bg-ink px-3 py-1 text-xs font-semibold text-white">{CLIENT_STATUS[c.status] || c.status}</span>
              </div>
              {ins && <p className="tnum mt-3 text-sm">So far: spent {inr(ins.spend)} · {ins.reach.toLocaleString("en-IN")} people reached · {ins.clicks} clicks · {ins.results} results{ins.cpr ? ` (${inr(ins.cpr)} each)` : ""}</p>}
              <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {mine.map((a) => (
                  <div key={a.id} className="rounded-[12px] bg-white p-3 ring-1 ring-line">
                    {a.kind === "video" ? <video src={mediaUrl(a.mediaPath)!} controls preload="metadata" className="aspect-[4/5] w-full rounded bg-ink object-cover" />
                      : <img src={mediaUrl(a.mediaPath)!} alt="" className="aspect-[4/5] w-full rounded object-cover" />}
                    <p className="mt-2 whitespace-pre-wrap text-sm">{a.primaryText}</p>
                    <p className="mt-1 text-sm font-semibold">{a.headline}</p>
                    {a.description && <p className="text-xs text-ink-3">{a.description}</p>}
                    {a.why && <p className="mt-2 border-t border-line pt-2 text-sm text-ink-2"><b>Why this ad:</b> {a.why}</p>}
                  </div>
                ))}
              </div>
              {c.status === "client_review" && (
                <form action={clientCampaignDecision} className="mt-4 rounded-[12px] bg-white p-4 ring-1 ring-line">
                  <input type="hidden" name="campaignId" value={c.id} />
                  <input type="hidden" name="seen" value={campaignFingerprint(c, mine)} />
                  <label className="label" htmlFor={`n-${c.id}`}>Anything to change? (optional)</label>
                  <textarea id={`n-${c.id}`} name="note" rows={2} className="field w-full" placeholder="e.g. Target only Whitefield and Marathahalli, and mention free delivery" />
                  <div className="mt-3 flex flex-wrap gap-2">
                    <SubmitButton name="decision" value="approve" className="btn btn-primary" pending="Saving">Approve this campaign</SubmitButton>
                    <SubmitButton name="decision" value="changes" className="btn btn-ghost" pending="Sending">Request changes</SubmitButton>
                  </div>
                </form>
              )}
              {s.client_approved_at && approvalValid(c, mine) && <p className="mt-3 text-xs text-ink-3">Approved {fmtDateTime(new Date(s.client_approved_at))}</p>}
            </section>
          );
        })}
      </div>
    </main>
  );
}
