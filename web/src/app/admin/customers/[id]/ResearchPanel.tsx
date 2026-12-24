import { eq } from "drizzle-orm";
import { ExternalLink } from "lucide-react";
import { db, schema } from "@/db";
import { AutoRefresh } from "@/components/AutoRefresh";
import { SubmitButton } from "@/components/SubmitButton";
import { ResearchView } from "@/components/ResearchView";
import { fmtDateTime } from "@/lib/format";
import { clientResearch, nicheClients, parseKeywords, rivalCheck, suggestNiche, type RivalRow } from "@/lib/research";
import { nextCollection, researchRun, searchesLeft, weeklySearches } from "@/lib/researchRun";
import { adminAddCompetitor, adminCheckRivals, adminClearPageTypes, adminCollectNow, adminSetCompetitor, adminPickNiche, adminSaveNiche, adminToggleCollect } from "./research";

const n = (k: number, one: string, many = `${one}s`) => `${k} ${k === 1 ? one : many}`;
const searches = (k: number) => n(k, "search", "searches");

/** One thing to do now. Everything else in the box is reading or settings. */
function Step({ title, children, tone = "mint" }: { title: string; children?: React.ReactNode; tone?: "mint" | "plain" }) {
  return (
    <div className={`mt-4 rounded-[12px] p-4 ${tone === "mint" ? "bg-mint-wash" : "bg-paper ring-1 ring-line"}`}>
      <p className="font-bold">{title}</p>
      {children}
    </div>
  );
}

/** Businesses with a tick each, saved together. The first ones show; the others are ticked too, behind a fold. */
function TickList({ rows }: { rows: RivalRow[] }) {
  const Row = (x: RivalRow) => (
    <li key={x.id} className="flex items-start gap-3 py-2.5">
      <input type="hidden" name="shown" value={x.id} />
      <input type="checkbox" id={`rival-${x.id}`} name="ticked" value={x.id} defaultChecked className="mt-1 size-4 shrink-0 accent-[var(--color-mint)]" />
      <div className="min-w-0 flex-1 text-sm">
        <label htmlFor={`rival-${x.id}`} className="font-semibold">{x.name}</label>
        {x.link && <a href={x.link} target="_blank" rel="noopener noreferrer" className="ml-2 inline-flex items-center gap-1 text-mint-deep underline">See an ad <ExternalLink className="size-3.5" aria-hidden /></a>}
        {x.says && <p className="break-words text-ink-2">“{x.says}”</p>}
      </div>
    </li>
  );
  const first = rows.length > 8 ? rows.slice(0, 6) : rows, more = rows.slice(first.length);
  return (
    <>
      <ul className="mt-3 divide-y divide-line rounded-[10px] bg-sheet px-4">{first.map(Row)}</ul>
      {more.length > 0 && (
        <details className="mt-2">
          <summary className="cursor-pointer text-sm font-semibold">Show {more.length} more, also ticked</summary>
          <ul className="mt-2 divide-y divide-line rounded-[10px] bg-sheet px-4">{more.map(Row)}</ul>
        </details>
      )}
    </>
  );
}

/** Competitor ad research for one client: one next step, the plain report, and the settings folded away. */
export function ResearchPanel({ customerId }: { customerId: string }) {
  const c = db.select().from(schema.customers).where(eq(schema.customers.id, customerId)).get();
  if (!c) return null;
  const niches = db.select().from(schema.researchNiches).all();
  const niche = niches.find((x) => x.id === c.nicheId);
  const guess = suggestNiche(c);
  const Hidden = () => <input type="hidden" name="customerId" value={customerId} />;
  const r = clientResearch(c);
  const check = niche ? rivalCheck(c, niche) : null;
  const run = niche ? researchRun(niche.id) : null;
  const due = niche ? nextCollection(niche.id).length : 0;
  const left = searchesLeft();
  const weekly = niche ? weeklySearches(niche.id) : 0;
  const running = run?.status === "running";
  const failed = niche && run && run.failed > 0 && !running
    ? db.select().from(schema.researchSearches).where(eq(schema.researchSearches.nicheId, niche.id)).all().filter((s) => s.error && run.ids.includes(s.id)) : [];
  const shared = niche ? nicheClients(niche.id, customerId) : [];
  const types = niche ? parseKeywords(niche.pageTypes) : [];
  const leftText = left === null ? "" : ` You have ${searches(left)} left.`;
  const weeks = left !== null && weekly ? Math.floor(left / weekly) : null;

  const Collect = ({ label }: { label: string }) => (
    <form action={adminCollectNow} className="mt-3"><Hidden /><SubmitButton className="btn btn-primary" pending="Starting">{`${label} (${searches(due)})`}</SubmitButton></form>
  );
  const Weekly = ({ className }: { className: string }) => (
    <form action={adminToggleCollect}><Hidden /><input type="hidden" name="on" value={niche?.collect ? "0" : "1"} />
      <SubmitButton className={className} pending="Saving">{niche?.collect ? "Stop weekly collection" : "Collect every week"}</SubmitButton></form>
  );
  const nicheForm = (
    <form action={adminSaveNiche} className="grid content-start gap-3"><Hidden />
      <div><label className="label" htmlFor="niche-name">What the client sells, and where</label><input id="niche-name" name="name" required defaultValue={niche?.name ?? guess.name} className="field w-full" placeholder="Skin clinic, Bengaluru" /></div>
      <div>
        <label className="label" htmlFor="niche-words">Words their rivals would use in ads, one per line (up to 5)</label>
        <textarea id="niche-words" name="keywords" required rows={5} defaultValue={(niche ? parseKeywords(niche.keywords) : guess.keywords).join("\n")} className="field w-full" />
      </div>
      <div><SubmitButton className={niche ? "btn btn-ghost" : "btn btn-primary"} pending="Saving">Save</SubmitButton></div>
    </form>
  );

  let step: React.ReactNode;
  if (!niche || !check) step = <Step title="Next: say what this client sells"><p className="mb-3 mt-1 text-sm text-ink-2">We use it to find businesses like theirs that are running ads.</p>{nicheForm}</Step>;
  else if (running) step = <Step tone="plain" title={`Collecting ads now (${searches(run.total)})`}><p className="mt-1 text-sm text-ink-2">Started {fmtDateTime(new Date(run.at))}. This page updates by itself.</p></Step>;
  else if (!check.all.length && !due) step = <Step tone="plain" title={left === 0 ? "No searches are left" : "No ads found this week"}><p className="mt-1 text-sm text-ink-2">{left === 0 ? "The SearchApi account has no searches left." : "Try other words under Settings."}</p></Step>;
  else if (!check.all.length) step = <Step title="Next: find their competitors’ ads"><p className="mt-1 text-sm text-ink-2">This looks for businesses running ads with the client’s words.{leftText}</p><Collect label="Collect now" /></Step>;
  else if (check.suggested.length) step = (
    <Step title={`Next: check ${n(check.suggested.length, "likely rival")}`}>
      <p className="mt-1 text-sm text-ink-2">Their ads mention what this client sells. Untick any that aren’t real rivals, then click the button. Their ads then shape the report below.</p>
      <form action={adminCheckRivals}><Hidden /><input type="hidden" name="mode" value="add" />
        <TickList key={check.suggested.map((x) => x.id).join()} rows={check.suggested} />
        <div className="mt-3"><SubmitButton className="btn btn-primary" pending="Saving">Add the ticked ones</SubmitButton></div>
      </form>
    </Step>
  );
  else if (check.doubtful.length) step = (
    <Step title={`Next: ${n(check.doubtful.length, "business", "businesses")} you count may not be ${check.doubtful.length === 1 ? "a real rival" : "real rivals"}`}>
      <p className="mt-1 text-sm text-ink-2">Their ads don’t mention what this client sells. Untick any you want to keep, then click the button.</p>
      <form action={adminCheckRivals}><Hidden /><input type="hidden" name="mode" value="drop" />
        <TickList key={check.doubtful.map((x) => x.id).join()} rows={check.doubtful} />
        <div className="mt-3"><SubmitButton className="btn btn-primary" pending="Saving">Remove the ticked ones</SubmitButton></div>
      </form>
    </Step>
  );
  else if (due) step = <Step title="Next: get more of the rivals’ ads"><p className="mt-1 text-sm text-ink-2">So far we have only the ads that matched the client’s words. This reads the main rivals’ own ad lists too.{leftText}</p><Collect label="Collect now" /></Step>;
  else if (left === 0) step = <Step tone="plain" title="No searches are left"><p className="mt-1 text-sm text-ink-2">The report stays as it is until the SearchApi account has more searches.</p></Step>;
  else if (!niche.collect) step = (
    <Step title="Next: keep it fresh every week">
      <p className="mt-1 text-sm text-ink-2">New ads are collected every Wednesday night, about {searches(weekly)} a week.{weeks !== null && ` The ${left} left would last about ${n(weeks, "week")}.`}</p>
      <div className="mt-3"><Weekly className="btn btn-primary" /></div>
    </Step>
  );
  else step = <Step tone="plain" title="Nothing to do now"><p className="mt-1 text-sm text-ink-2">New ads are collected every Wednesday night, about {searches(weekly)} a week.{leftText}</p></Step>;

  const others = check?.all.filter((x) => !check.suggested.includes(x)) || [];
  return (
    <section className="tnum mt-8 rounded-[14px] bg-sheet p-5 ring-1 ring-line">
      <h2 className="font-bold">Market research</h2>
      <p className="mt-1 max-w-[720px] text-sm text-ink-2">
        See which ads this client’s competitors run and what seems to work, so you know what to try. New campaign drafts below use these ideas. It never changes posts or running campaigns.
      </p>
      <AutoRefresh active={running} />
      {run && (run.status === "failed" || run.status === "stopped") && (
        <p role="status" className="mt-3 text-sm text-red">
          {run.status === "failed" ? `The last collection didn’t start: ${run.error}.` : `The last collection stopped early: ${run.saved} of ${searches(run.total)} came back. “Collect now” picks up the rest.`}
        </p>
      )}
      {failed.length > 0 && <p className="mt-3 text-sm text-red">{searches(failed.length)} failed in the last collection: {failed[0].error}</p>}
      {step}

      {r && r.adCount > 0 && <div className="mt-5"><p className="mb-3 text-sm text-ink-2">The client sees this report on their Market research page.</p><ResearchView r={r} /></div>}

      {niche && check && (
        <details className="mt-5 border-t border-line pt-4">
          <summary className="cursor-pointer font-semibold">Settings and all businesses found</summary>
          <p className="mt-2 text-sm text-ink-2">
            {run?.status === "done" ? `Last collected ${fmtDateTime(run.endedAt)}, ${n(run.ads, "ad")} found.` : ""}{leftText}
            {shared.length > 0 && ` This setup is shared with ${shared.join(", ")}, so changes here affect them too.`}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {due > 0 && !running && <form action={adminCollectNow}><Hidden /><SubmitButton className="btn btn-ghost" pending="Starting">{`Collect now (${searches(due)})`}</SubmitButton></form>}
            <Weekly className="btn btn-ghost" />
          </div>
          <div className="mt-5 grid gap-6 md:grid-cols-2">
            {nicheForm}
            <div className="grid content-start gap-6">
              <form action={adminAddCompetitor} className="grid gap-2"><Hidden />
                <p className="font-semibold">Add a rival yourself</p>
                <input name="name" required aria-label="Business name" placeholder="Business name, as on their Facebook Page" className="field w-full" />
                <input name="website" aria-label="Website" placeholder="Website (for Google ads)" className="field w-full" />
                <input name="pageId" aria-label="Facebook Page ID" placeholder="Facebook Page ID, if known" pattern="\d{5,25}" className="field w-full" />
                <div><SubmitButton className="btn btn-ghost" pending="Adding">Add</SubmitButton></div>
              </form>
              {niches.some((x) => x.id !== niche.id) && (
                <form action={adminPickNiche} className="flex flex-wrap items-end gap-2"><Hidden />
                  <div className="min-w-0 flex-1"><label className="label" htmlFor="niche-pick">Or share another client’s setup</label>
                    <select id="niche-pick" name="nicheId" defaultValue={niche.id} className="field w-full"><option value="">None</option>{niches.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></div>
                  <SubmitButton className="btn btn-ghost" pending="Saving">Use</SubmitButton>
                </form>
              )}
            </div>
          </div>
          {types.length > 0 && (
            <form action={adminClearPageTypes} className="mt-5 flex flex-wrap items-center gap-3 text-sm"><Hidden />
              <span className="text-ink-2">New likely rivals with these Facebook Page types are added without asking: {types.join(", ")}.</span>
              <SubmitButton className="btn btn-ghost" pending="Saving">Ask me instead</SubmitButton>
            </form>
          )}
          {others.length > 0 && (
            <>
              <p className="mt-5 font-semibold">All businesses found</p>
              <p className="mt-1 text-sm text-ink-2">Only rivals shape the report. The others came up in the search but don’t look like rivals, so you can leave them.</p>
              <ul className="mt-2 max-h-[420px] divide-y divide-line overflow-y-auto">
                {[...others].sort((a, b) => Number(b.status === "on") - Number(a.status === "on")).map((x) => (
                  <li key={x.id} className="flex flex-wrap items-center justify-between gap-3 py-2 pr-2 text-sm">
                    <span>{x.name}<span className="text-ink-2">{x.status === "on" ? " · Rival" : " · Not used"}{x.category ? ` · ${x.category}` : ""}</span></span>
                    <form action={adminSetCompetitor}><Hidden /><input type="hidden" name="competitorId" value={x.id} />
                      <button name="status" value={x.status === "on" ? "hidden" : "on"} className="btn btn-ghost" aria-label={`${x.status === "on" ? "Remove" : "Add"} ${x.name}`}>{x.status === "on" ? "Remove" : "Add as rival"}</button>
                    </form>
                  </li>
                ))}
              </ul>
            </>
          )}
        </details>
      )}
    </section>
  );
}
