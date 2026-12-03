import Link from "next/link";
import { and, eq, inArray, desc } from "drizzle-orm";
import { db, schema } from "@/db";
import { SubmitButton } from "@/components/SubmitButton";
import { AutoRefresh } from "@/components/AutoRefresh";
import { fmtDateTime } from "@/lib/format";
import { READY_PLAN } from "@/lib/ready";
import { trialOf, trialEnd, trialDaysLeft } from "@/lib/trial";
import { lastRun, leadsReady } from "@/lib/leads";
import { adminLeadDecision, adminFindLeads, adminTrialConverted } from "./trial";

const LEAD_STATUS: Record<string, string> = { review: "bg-amber-wash text-amber-deep", approved: "bg-mint-wash text-mint-deep", rejected: "bg-paper text-ink-3 ring-1 ring-line", contacted: "bg-ink text-white" };

/** Trial overview + lead review for a trial client (or any client that has leads). */
export function TrialPanel({ customerId }: { customerId: string }) {
  const c = db.select().from(schema.customers).where(eq(schema.customers.id, customerId)).get();
  const t = trialOf(c);
  const leads = db.select().from(schema.leads).where(eq(schema.leads.customerId, customerId)).orderBy(desc(schema.leads.score)).all();
  if (!t && !leads.length) return null;
  const Hidden = () => <input type="hidden" name="customerId" value={customerId} />;
  const items = db.select({ status: schema.contentItems.status }).from(schema.contentItems)
    .where(and(eq(schema.contentItems.customerId, customerId), eq(schema.contentItems.planId, READY_PLAN), eq(schema.contentItems.pillar, "Trial"))).all();
  const n = (st: string[]) => items.filter((i) => st.includes(i.status)).length;
  const busyJobs = db.select({ type: schema.jobs.type }).from(schema.jobs)
    .where(and(eq(schema.jobs.customerId, customerId), inArray(schema.jobs.status, ["queued", "running"]), inArray(schema.jobs.type, ["trial_setup", "generate_item", "find_leads", "brand_profile"]))).all();
  const searching = busyJobs.some((j) => j.type === "find_leads");
  const making = busyJobs.some((j) => j.type !== "find_leads");
  const run = lastRun(customerId);
  const review = leads.filter((l) => l.status === "review");
  const decided = leads.filter((l) => l.status !== "review");

  return (
    <section className="mt-8 rounded-[14px] bg-sheet p-5 ring-1 ring-line">
      <AutoRefresh active={searching || making} ms={8000} />
      {t && (
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-4">
          <div>
            <h2 className="font-bold">14-day free trial</h2>
            <p className="tnum mt-1 text-sm text-ink-2">
              {t.status === "converted" ? "Converted to a paid client" : t.status === "ended" ? `Ended ${t.ended_at ? fmtDateTime(new Date(t.ended_at)) : ""}` : `${trialDaysLeft(t)} days left · ends ${fmtDateTime(trialEnd(t))}`}
              {" "}· posts daily at {t.time} IST from {t.start}
            </p>
            <p className="tnum mt-1 text-sm text-ink-2">
              Posts: {items.length}/{t.posts} planned · {n(["planned", "generating"])} being made · {n(["ready_draft"])} drafts to review · {n(["awaiting_approval"])} with client · {n(["approved", "scheduled"])} scheduled · {n(["published"])} posted{n(["failed"]) ? ` · ${n(["failed"])} failed` : ""}
            </p>
            {making && <p className="mt-1 text-sm text-amber-deep">Making their posts now… drafts appear in Ready-made content below as they finish.</p>}
          </div>
          {t.status !== "converted" && (
            <form action={adminTrialConverted}><Hidden /><SubmitButton className="btn btn-ghost" pending="Saving">Mark as converted to paid</SubmitButton></form>
          )}
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h3 className="font-bold">Leads</h3>
          <p className="mt-1 text-sm text-ink-2">
            Approve a lead to show it on the client’s Leads page (they get an email). Search engine: OpenAI web search{leadsReady() ? "" : " (not set up: add the OpenAI key in Admin → Settings)"}. Rules: <Link href="/admin/knowledge" className="underline">Admin → Knowledge → Lead finder</Link>.
          </p>
          {run && <p className="tnum mt-1 text-xs text-ink-3">Last search {fmtDateTime(new Date(run.at))}: {run.found} found, {run.kept} kept after checking · ${run.costUsd.toFixed(2)}{run.note ? ` · ${run.note}` : ""}</p>}
        </div>
        <form action={adminFindLeads} className="flex items-center gap-2"><Hidden />
          <input name="count" type="number" min={1} max={8} defaultValue={t?.lead_target || 4} className="field w-20 py-1.5" aria-label="How many leads" />
          <SubmitButton className="btn btn-primary" pending="Queued" disabled={searching}>{searching ? "Searching…" : "Find leads"}</SubmitButton>
        </form>
      </div>

      {!leads.length && <p className="mt-4 text-sm text-ink-2">{searching ? "Searching the web and checking candidates (2–5 minutes)…" : "No leads yet."}</p>}

      <ul className="mt-4 space-y-3">
        {[...review, ...decided].map((l) => (
          <li key={l.id} className={`rounded-[12px] bg-white p-4 ring-1 ring-line ${l.status === "rejected" ? "opacity-60" : ""}`}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-semibold">{l.name} <span className="font-normal text-ink-3">· {l.kind === "person_post" ? "public post" : l.category || "business"}{l.location ? ` · ${l.location}` : ""}</span></p>
                <p className="mt-1 text-sm"><span className="font-medium">Signal:</span> {l.signal}</p>
                {l.sourceUrl && <a href={l.sourceUrl} target="_blank" rel="noopener noreferrer" className="break-all text-sm text-mint-deep underline">{l.sourceUrl}</a>}
                <p className="mt-2 whitespace-pre-wrap text-sm text-ink-2">{l.whyFit}</p>
                <p className="mt-2 text-sm text-ink-2">
                  {[l.website && `Website: ${l.website}`, l.phone && `Phone: ${l.phone}`, l.email && `Email: ${l.email}`, l.contactName && `Contact: ${l.contactName}`].filter(Boolean).join(" · ") || "No published contact yet"}
                </p>
              </div>
              <span className={`tnum shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${LEAD_STATUS[l.status] || ""}`}>{l.status === "review" ? "To review" : l.status} · {l.score}</span>
            </div>
            <form action={adminLeadDecision} className="mt-3"><Hidden /><input type="hidden" name="leadId" value={l.id} />
              <label className="label" htmlFor={`m-${l.id}`}>Suggested first message (the client edits and sends it)</label>
              <textarea id={`m-${l.id}`} name="firstMessage" defaultValue={l.firstMessage || ""} rows={3} className="field w-full text-sm" />
              <div className="mt-2 flex flex-wrap gap-2">
                {l.status !== "approved" && <SubmitButton name="decision" value="approve" className="btn btn-primary" pending="Saving">Approve for client</SubmitButton>}
                {l.status !== "rejected" && <SubmitButton name="decision" value="reject" className="btn btn-ghost" pending="Saving">Reject</SubmitButton>}
                <SubmitButton name="decision" value="save" className="btn btn-ghost" pending="Saving">Save message</SubmitButton>
                {l.status !== "review" && <SubmitButton name="decision" value="review" className="btn btn-ghost" pending="Saving">Back to review</SubmitButton>}
              </div>
            </form>
          </li>
        ))}
      </ul>
    </section>
  );
}
