import { and, desc, eq, inArray } from "drizzle-orm";
import { ExternalLink, Mail, Phone, Globe } from "lucide-react";
import { db, schema } from "@/db";
import { requireCustomer } from "@/lib/auth";
import { fmtDateTime } from "@/lib/format";
import { trialOf } from "@/lib/trial";
import { SubmitButton } from "@/components/SubmitButton";
import { markLeadContacted } from "../actions";
import { CopyButton } from "./CopyButton";

export const metadata = { title: "Leads" };
export const dynamic = "force-dynamic";

export default async function LeadsPage() {
  const { customer } = await requireCustomer();
  const trial = trialOf(customer);
  const leads = db.select().from(schema.leads)
    .where(and(eq(schema.leads.customerId, customer.id), inArray(schema.leads.status, ["approved", "contacted"])))
    .orderBy(desc(schema.leads.createdAt)).all();
  return (
    <main className="px-4 sm:px-8 lg:px-12 pb-20 pt-6 lg:pt-10">
      <header className="border-b border-line pb-6">
        <h1 className="font-display text-[1.85rem] sm:text-[2.3rem] leading-none tracking-[-0.03em]" style={{ fontWeight: 800 }}>Your leads</h1>
        <p className="mt-3 max-w-[720px] text-ink-2">
          Businesses and people who show a real, recent sign that they may need what you sell. The BrandMint team found and checked each one. We never contact anyone for you: use the suggested message as a start, make it yours and send it.
        </p>
      </header>

      {!leads.length ? (
        <p className="mt-16 text-center text-ink-2">{trial ? "We’re researching your first leads now. You’ll get an email as each one is ready (usually within 1–2 days)." : "No leads yet."}</p>
      ) : (
        <ul className="mt-6 grid max-w-[980px] gap-4">
          {leads.map((l) => {
            const subject = encodeURIComponent(`Quick question from ${customer.businessName}`);
            const body = encodeURIComponent(l.firstMessage || "");
            return (
              <li key={l.id} className="rounded-[14px] bg-sheet p-5 ring-1 ring-line">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="text-lg font-bold">{l.name}</h2>
                    <p className="text-sm text-ink-3">{[l.kind === "person_post" ? "Public post" : l.category, l.location, `found ${fmtDateTime(l.createdAt)}`].filter(Boolean).join(" · ")}</p>
                  </div>
                  {l.status === "contacted" && <span className="rounded-full bg-ink px-2.5 py-1 text-xs font-semibold text-white">Contacted</span>}
                </div>
                <p className="mt-3"><span className="font-semibold">Why now:</span> {l.signal}</p>
                {l.sourceUrl && <a href={l.sourceUrl} target="_blank" rel="noopener noreferrer" className="mt-1 inline-flex items-center gap-1 text-sm font-medium text-mint-deep underline">See the source <ExternalLink className="size-3.5" aria-hidden /></a>}
                {l.whyFit && <p className="mt-3 whitespace-pre-wrap text-ink-2">{l.whyFit}</p>}
                {l.firstMessage && (
                  <div className="mt-4 rounded-[12px] bg-white p-4 ring-1 ring-line">
                    <p className="text-xs font-semibold uppercase tracking-wide text-ink-3">Suggested first message (draft)</p>
                    <p className="mt-2 whitespace-pre-wrap">{l.firstMessage}</p>
                  </div>
                )}
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  {l.firstMessage && <CopyButton text={l.firstMessage} />}
                  {l.email && <a href={`mailto:${l.email}?subject=${subject}&body=${body}`} className="btn btn-primary"><Mail className="size-4" aria-hidden /> Email {l.email}</a>}
                  {l.phone && <a href={`tel:${l.phone.replace(/[^\d+]/g, "")}`} className="btn btn-ghost"><Phone className="size-4" aria-hidden /> Call {l.phone}</a>}
                  {l.website && <a href={/^https?:/.test(l.website) ? l.website : `https://${l.website}`} target="_blank" rel="noopener noreferrer" className="btn btn-ghost"><Globe className="size-4" aria-hidden /> Website</a>}
                  {l.status !== "contacted" && (
                    <form action={markLeadContacted}><input type="hidden" name="leadId" value={l.id} /><SubmitButton className="btn btn-ghost" pending="Saving">I’ve contacted them</SubmitButton></form>
                  )}
                </div>
                {!l.email && !l.phone && <p className="mt-2 text-sm text-ink-3">No public business contact was published. Use the source link or their website to reach them.</p>}
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
