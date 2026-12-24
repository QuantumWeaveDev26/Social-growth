import { ExternalLink } from "lucide-react";
import { HOOK_TYPES } from "@/lib/adHooks";
import { periodLabel } from "@/lib/format";
import type { HookCard, ResearchReport } from "@/lib/research";
import { plainReport } from "@/lib/researchPlain";

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const H2 = ({ children }: { children: React.ReactNode }) => <h2 className="text-lg font-bold">{children}</h2>;

function Score({ score }: { score: number | null }) {
  if (score === null) return <span className="rounded-full bg-paper px-2.5 py-1 text-xs font-semibold text-ink-2 ring-1 ring-line">Too new to score</span>;
  return <span className={`tnum rounded-full px-2.5 py-1 text-xs font-semibold ${score >= 60 ? "bg-mint-wash text-mint-deep" : score >= 35 ? "bg-amber-wash text-amber-deep" : "bg-paper text-ink-2 ring-1 ring-line"}`}>{score} / 100</span>;
}

function Hook({ h }: { h: HookCard }) {
  return (
    <li className="py-4 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <p className="min-w-0 max-w-[640px] flex-1 break-words font-medium">“{h.hook}”</p>
        <Score score={h.score} />
      </div>
      <p className="tnum mt-1.5 text-sm text-ink-2">
        {[h.competitor, HOOK_TYPES[h.type], h.format, h.days !== null && `${h.active ? "running" : "ran"} ${plural(h.days, "day")}`, h.versions > 1 && plural(h.versions, "version")].filter(Boolean).join(" · ")}
        {h.link && <a href={h.link} target="_blank" rel="noopener noreferrer" className="ml-2 inline-flex items-center gap-1 font-medium text-mint-deep underline">See the ad <ExternalLink className="size-3.5" aria-hidden /></a>}
      </p>
    </li>
  );
}

const Card = ({ children }: { children: React.ReactNode }) => <section className="rounded-[14px] bg-sheet p-5 ring-1 ring-line">{children}</section>;

function Part({ title, lines }: { title: string; lines: string[] }) {
  return (
    <div>
      <h3 className="font-bold">{title}</h3>
      <ul className="mt-1.5 grid gap-1.5 text-ink-2">{lines.map((l) => <li key={l}>{l}</li>)}</ul>
    </div>
  );
}

/** The research report, shown to the client (Market research) and to the team (client page in Admin). */
export function ResearchView({ r }: { r: ResearchReport }) {
  const p = plainReport(r);
  return (
    <div className="grid grid-cols-1 gap-5">
      <section className="tnum rounded-[14px] bg-sheet p-5 ring-1 ring-line">
        <H2>In short</H2>
        <p className="mt-1 text-sm text-ink-2">
          From {plural(r.running, "running ad")} by {plural(r.competitors.filter((c) => c.meta + c.google > 0).length, "similar business", "similar businesses")}{r.lastWeek ? `, ${periodLabel(r.lastWeek).replace(/^Week/, "week")}` : ""}.
          {p.few !== null && " That is only a few, so treat this as a first look."}
        </p>
        <div className="mt-4 grid gap-5 md:grid-cols-2">
          <Part title="What competitors do" lines={p.doing} />
          <Part title="What seems to work" lines={p.works} />
        </div>
        {p.tips.length > 0 && (
          <div className="mt-5 rounded-[12px] bg-mint-wash px-4 py-3">
            <h3 className="font-bold text-mint-deep">Try this next</h3>
            <ol className="mt-1.5 grid list-decimal gap-1.5 pl-5">{p.tips.map((t) => <li key={t}>{t}</li>)}</ol>
          </div>
        )}
        {p.examples.length > 0 && (
          <div className="mt-5">
            <h3 className="font-bold">Ads to learn from</h3>
            <p className="mt-1 text-sm text-ink-2">Use the idea, not their words.</p>
            <ul className="mt-3 divide-y divide-line">{p.examples.map((h, i) => <Hook key={i} h={h} />)}</ul>
            <p className="mt-3 text-sm text-ink-2">The score is our estimate. It is higher when an ad has run longer, has more versions, and opens like other competitors’ ads. Nobody outside can see their sales.</p>
          </div>
        )}
      </section>

      <details>
        <summary className="cursor-pointer font-semibold">See all the details</summary>
        <div className="mt-4 grid grid-cols-1 gap-5">
      <Card>
        <H2>How the ads open</H2>
        <p className="mt-1 text-sm text-ink-2">A hook is the first line of an ad, the part that makes people stop.</p>
        <div className="mt-3 overflow-x-auto">
          <table className="tnum w-full min-w-[460px] text-left text-sm">
            <thead className="text-ink-3"><tr><th className="py-2 pr-4 font-medium">First line</th><th className="py-2 pr-4 font-medium">Average score</th><th className="py-2 pr-4 font-medium">Competitors</th><th className="py-2 font-medium">Ads</th></tr></thead>
            <tbody className="divide-y divide-line">
              {r.types.map((t) => <tr key={t.type}><td className="py-2.5 pr-4 font-medium">{t.label}</td><td className="py-2.5 pr-4"><Score score={t.score} /></td><td className="py-2.5 pr-4">{t.competitors}</td><td className="py-2.5">{t.ads}</td></tr>)}
            </tbody>
          </table>
        </div>
      </Card>

      <Card>
        <H2>What seems to be working</H2>
        {r.working.length ? <ul className="mt-4 divide-y divide-line">{r.working.slice(0, 10).map((h, i) => <Hook key={i} h={h} />)}</ul>
          : <p className="mt-2 text-sm text-ink-2">No hook scores 60 or more yet. The strongest ones so far are listed under All hooks.</p>}
      </Card>

      <Card>
        <H2>What seems not to be working</H2>
        <p className="mt-1 text-sm text-ink-2">Ads that stopped within two weeks. This is a weak sign: a budget or a festival may simply have ended.</p>
        {!r.stoppedReady ? <p className="mt-3 text-sm text-ink-2">We need three weekly checks to see this. {plural(r.weeks.length, "check")} done so far.</p>
          : r.stopped.length ? <ul className="mt-4 divide-y divide-line">{r.stopped.slice(0, 8).map((h, i) => <Hook key={i} h={h} />)}</ul>
          : <p className="mt-3 text-sm text-ink-2">No ad has stopped early so far.</p>}
      </Card>

      <Card>
        <H2>Offers running now</H2>
        {r.offers.length ? (
          <ul className="mt-3 divide-y divide-line">
            {r.offers.slice(0, 15).map((h, i) => <li key={i} className="py-3 first:pt-0 last:pb-0"><p className="break-words">{h.offer}</p><p className="mt-0.5 text-sm text-ink-2">{h.competitor}</p></li>)}
          </ul>
        ) : <p className="mt-2 text-sm text-ink-2">No price or discount is written in these ads.</p>}
      </Card>

      <Card>
        <H2>Competitors</H2>
        <div className="mt-3 overflow-x-auto">
          <table className="tnum w-full min-w-[520px] text-left text-sm">
            <thead className="text-ink-3"><tr><th className="py-2 pr-4 font-medium">Business</th><th className="py-2 pr-4 font-medium">Facebook and Instagram ads</th><th className="py-2 pr-4 font-medium">Google ads</th><th className="py-2 font-medium">Longest running</th></tr></thead>
            <tbody className="divide-y divide-line">
              {r.competitors.filter((c) => c.meta + c.google > 0).slice(0, 20).map((c) => <tr key={c.id}><td className="py-2.5 pr-4 font-medium">{c.name}</td><td className="py-2.5 pr-4">{c.meta}</td><td className="py-2.5 pr-4">{c.google}{c.moreGoogle ? "+" : ""}</td><td className="py-2.5">{c.longest ? plural(c.longest, "day") : "—"}</td></tr>)}
            </tbody>
          </table>
        </div>
      </Card>

      {r.hooks.length > 0 && (
        <details className="rounded-[14px] bg-sheet p-5 ring-1 ring-line">
          <summary className="cursor-pointer text-lg font-bold">All hooks ({r.hooks.length})</summary>
          <ul className="mt-4 divide-y divide-line">{r.hooks.slice(0, 60).map((h, i) => <Hook key={i} h={h} />)}</ul>
          {r.hooks.length > 60 && <p className="mt-3 text-sm text-ink-3">Showing the 60 strongest.</p>}
        </details>
      )}
        </div>
      </details>
    </div>
  );
}
