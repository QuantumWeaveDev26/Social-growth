import { desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { AutoRefresh } from "@/components/AutoRefresh";
import { SubmitButton } from "@/components/SubmitButton";
import { ResearchView } from "@/components/ResearchView";
import { fmtDateTime } from "@/lib/format";
import { clientResearch, nicheClients, parseKeywords, searchesUsed, suggestNiche } from "@/lib/research";
import { nextCollection, researchRun, searchesLeft } from "@/lib/researchRun";
import { adminAcceptPageType, adminAddCompetitor, adminCollectNow, adminSetCompetitor, adminPickNiche, adminSaveNiche, adminToggleCollect } from "./research";

/** Competitor ad research for one client: their niche, its competitors and the report the client sees. */
export function ResearchPanel({ customerId }: { customerId: string }) {
  const c = db.select().from(schema.customers).where(eq(schema.customers.id, customerId)).get();
  if (!c) return null;
  const niches = db.select().from(schema.researchNiches).all();
  const niche = niches.find((n) => n.id === c.nicheId);
  const guess = suggestNiche(c);
  const Hidden = () => <input type="hidden" name="customerId" value={customerId} />;
  const comps = niche ? db.select().from(schema.competitors).where(eq(schema.competitors.nicheId, niche.id)).all() : [];
  const r = clientResearch(c);
  const count = new Map(r?.competitors.map((x) => [x.id, x.meta + x.google]));
  const order = { review: 0, on: 1, hidden: 2 } as Record<string, number>;
  comps.sort((a, b) => order[a.status] - order[b.status] || (count.get(b.id) || 0) - (count.get(a.id) || 0));
  const review = comps.filter((x) => x.status === "review");
  const types = [...review.reduce((m, x) => (x.category ? m.set(x.category, (m.get(x.category) || 0) + 1) : m), new Map<string, number>())].sort((a, b) => b[1] - a[1]).slice(0, 8);
  const last = niche && db.select().from(schema.researchSearches).where(eq(schema.researchSearches.nicheId, niche.id)).orderBy(desc(schema.researchSearches.at)).limit(1).get();
  const failed = niche ? db.select().from(schema.researchSearches).where(eq(schema.researchSearches.nicheId, niche.id)).all().filter((s) => s.error && s.week === last?.week) : [];
  const run = niche ? researchRun(niche.id) : null;
  const due = niche ? nextCollection(niche.id).length : 0;
  const left = searchesLeft();
  const running = run?.status === "running";
  const n = (k: number, word: string) => `${k} ${word}${k === 1 ? "" : word.endsWith("ch") ? "es" : "s"}`;
  const shared = niche ? nicheClients(niche.id, customerId) : [];

  return (
    <section className="mt-8 rounded-[14px] bg-sheet p-5 ring-1 ring-line">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="font-bold">Market research</h2>
          <p className="tnum mt-1 max-w-[640px] text-sm text-ink-2">
            {niche ? <>Competitor ads for “{niche.name}”. {last ? `Last search ${fmtDateTime(last.at)}. ` : "Nothing collected yet. "}{searchesUsed()} searches used in the last 30 days, all clients.{left !== null && <> {left} left.</>}</> : "Set the client’s niche to start collecting their competitors’ ads."}
          </p>
          {shared.length > 0 && <p className="mt-1 text-sm text-ink-2">Shared with {shared.join(", ")}. Changes here affect them too.</p>}
        </div>
        {niche && (
          <div className="flex flex-wrap gap-2">
            <form action={adminCollectNow}><Hidden />
              <SubmitButton className="btn btn-primary" pending="Starting" disabled={running || !due}>{running ? "Collecting" : due ? `Collect now (${n(due, "search")})` : "Collect now"}</SubmitButton>
            </form>
            <form action={adminToggleCollect}><Hidden /><input type="hidden" name="on" value={niche.collect ? "0" : "1"} />
              <SubmitButton className="btn btn-ghost" pending="Saving">{niche.collect ? "Stop weekly collection" : "Collect every week"}</SubmitButton>
            </form>
          </div>
        )}
      </div>
      <AutoRefresh active={running} />
      {run && (
        <p role="status" className={`tnum mt-3 text-sm ${run.status === "failed" || run.status === "stopped" ? "text-red" : "text-ink-2"}`}>
          {run.status === "running" ? `Collecting now: ${n(run.total, "search")}, started ${fmtDateTime(new Date(run.at))}. This page updates by itself.`
            : run.status === "done" ? `Collection finished ${fmtDateTime(run.endedAt)}: ${n(run.total, "search")}, ${n(run.ads, "ad")} found.`
            : run.status === "failed" ? `Collection didn’t start: ${run.error}.`
            : `Collection stopped early: ${run.saved} of ${n(run.total, "search")} came back. “Collect now” picks up the rest.`}
        </p>
      )}
      {niche && !running && !due && <p className="mt-1 text-sm text-ink-2">{left === 0 ? "No searches are left on the SearchApi account." : "This week’s searches are done. More open on Monday, or when you count another competitor."}</p>}
      {failed.length > 0 && <p className="mt-3 text-sm text-red">{failed.length} search{failed.length === 1 ? "" : "es"} failed in the last run: {failed[0].error}</p>}

      <div className="mt-4 grid gap-6 border-t border-line pt-4 md:grid-cols-2">
        <form action={adminSaveNiche} className="grid content-start gap-3"><Hidden />
          <div><label className="label" htmlFor="niche-name">Niche</label><input id="niche-name" name="name" required defaultValue={niche?.name ?? guess.name} className="field w-full" placeholder="Skin clinic, Bengaluru" /></div>
          <div>
            <label className="label" htmlFor="niche-words">Search words, one per line (up to 5)</label>
            <textarea id="niche-words" name="keywords" required rows={4} defaultValue={(niche ? parseKeywords(niche.keywords) : guess.keywords).join("\n")} className="field w-full" />
          </div>
          <div><SubmitButton className="btn btn-ghost" pending="Saving">Save niche</SubmitButton></div>
        </form>
        <div className="grid content-start gap-6">
          {niches.some((n) => n.id !== niche?.id) && (
            <form action={adminPickNiche} className="flex flex-wrap items-end gap-2"><Hidden />
              <div className="min-w-0 flex-1"><label className="label" htmlFor="niche-pick">Or use another client’s niche</label>
                <select id="niche-pick" name="nicheId" defaultValue={niche?.id ?? ""} className="field w-full"><option value="">None</option>{niches.map((n) => <option key={n.id} value={n.id}>{n.name}</option>)}</select></div>
              <SubmitButton className="btn btn-ghost" pending="Saving">Use</SubmitButton>
            </form>
          )}
          {niche && (
            <form action={adminAddCompetitor} className="grid gap-2"><Hidden />
              <p className="font-semibold">Add a competitor</p>
              <input name="name" required aria-label="Business name" placeholder="Business name, as on their Facebook Page" className="field w-full" />
              <input name="website" aria-label="Website" placeholder="Website (for Google ads)" className="field w-full" />
              <input name="pageId" aria-label="Facebook Page ID" placeholder="Facebook Page ID, if known" pattern="\d{5,25}" className="field w-full" />
              <div><SubmitButton className="btn btn-ghost" pending="Adding">Add</SubmitButton></div>
            </form>
          )}
        </div>
      </div>

      {comps.length > 0 && (
        <details className="mt-5 border-t border-line pt-4" open={review.length > 0}>
          <summary className="cursor-pointer font-semibold">Competitors ({comps.filter((x) => x.status === "on").length} counted{review.length ? `, ${review.length} to check` : ""})</summary>
          <p className="mt-1 max-w-[640px] text-sm text-ink-2">Word searches also find unrelated businesses. Only the ones you count appear in the report and the scores.</p>
          {types.length > 0 && (
            <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
              <span className="text-ink-2">Always count pages of type:</span>
              {types.map(([t, n]) => <form key={t} action={adminAcceptPageType}><Hidden /><input type="hidden" name="type" value={t} /><SubmitButton className="btn btn-ghost" pending="Saving">{`${t} (${n})`}</SubmitButton></form>)}
            </div>
          )}
          <ul className="mt-3 max-h-[420px] divide-y divide-line overflow-y-auto">
            {comps.map((x) => (
              <li key={x.id} className="flex flex-wrap items-center justify-between gap-3 py-2 pr-2 text-sm">
                <span className={x.status === "hidden" ? "text-ink-3 line-through" : ""}>{[x.name, x.category, x.website, x.source === "manual" && "added by the team"].filter(Boolean).join(" · ")}</span>
                <form action={adminSetCompetitor} className="flex gap-2"><Hidden /><input type="hidden" name="competitorId" value={x.id} />
                  {x.status !== "on" && <button name="status" value="on" className="btn btn-ghost">Count</button>}
                  {x.status !== "hidden" && <button name="status" value="hidden" className="btn btn-ghost">Hide</button>}
                </form>
              </li>
            ))}
          </ul>
        </details>
      )}
      {r && r.adCount > 0 && (
        <details className="mt-5 border-t border-line pt-4">
          <summary className="cursor-pointer font-semibold">Report (what the client sees)</summary>
          <div className="mt-4"><ResearchView r={r} /></div>
        </details>
      )}
    </section>
  );
}
