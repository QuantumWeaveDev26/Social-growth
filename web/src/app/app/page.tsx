import Link from "next/link";
import { redirect } from "next/navigation";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { Film, AlertTriangle, CheckCheck, Loader2, PencilLine } from "lucide-react";
import { db, schema } from "@/db";
import { requireCustomer } from "@/lib/auth";
import { ApproveMark } from "@/components/ui";
import { AutoRefresh } from "@/components/AutoRefresh";
import { SubmitButton } from "@/components/SubmitButton";
import { mediaUrl } from "@/lib/storage";
import { fmtTime, isWeek, periodLabel, periodShort, planPeriodMode } from "@/lib/format";
import { approveAllReady, startNextMonth, submitRevisionRound } from "./actions";
import { pendingNotes, remakeAllowance } from "@/lib/remakes";

export const metadata = { title: "Proof sheet" };

const FILTERS = [
  { id: "all", label: "Everything" },
  { id: "review", label: "Needs your OK" },
  { id: "making", label: "Being made" },
  { id: "approved", label: "Approved" },
] as const;

const groupOf = (s: string) =>
  s === "awaiting_approval" || s === "failed" ? "review" : ["planned", "generating", "changes_requested"].includes(s) ? "making" : "approved";

export default async function ProofSheet({ searchParams }: { searchParams: Promise<{ month?: string; show?: string; approved?: string; welcome?: string; round?: string; round_error?: string }> }) {
  const { customer } = await requireCustomer();
  const sp = await searchParams;
  const hasSub = db.select({ id: schema.subscriptions.id }).from(schema.subscriptions).where(eq(schema.subscriptions.customerId, customer.id)).get();
  if (!hasSub && customer.status === "active") redirect("/app/schedule"); // managed client: their calendar is home
  const plans = db.select().from(schema.contentPlans).where(eq(schema.contentPlans.customerId, customer.id)).orderBy(asc(schema.contentPlans.month)).all();
  const planJob = db.select().from(schema.jobs)
    .where(and(eq(schema.jobs.customerId, customer.id), eq(schema.jobs.type, "plan_month"), inArray(schema.jobs.status, ["queued", "running"])))
    .orderBy(desc(schema.jobs.createdAt)).get();
  const failedPlan = db.select().from(schema.jobs)
    .where(and(eq(schema.jobs.customerId, customer.id), eq(schema.jobs.type, "plan_month"), eq(schema.jobs.status, "failed"))).orderBy(desc(schema.jobs.createdAt)).get();
  const plan = plans.find((p) => p.month === sp.month) ?? plans.at(-1);
  const span = plan ? (isWeek(plan.month) ? "week" : "month") : planPeriodMode();
  const nextSpan = planPeriodMode();

  if (!plan) {
    return (
      <main className="px-4 sm:px-8 lg:px-12 py-8 lg:py-12">
        <AutoRefresh active={!!planJob} />
        <h1 className="font-display text-[2.2rem] tracking-[-0.03em]" style={{ fontWeight: 800 }}>{planJob ? `Planning your ${span}` : "Your proof sheet is empty"}</h1>
        {planJob ? (
          <>
            <p className="mt-3 max-w-[60ch] text-ink-2">We’re choosing topics from your brand profile and spacing them across the {span}. Frames will appear here as each post is made, usually within a few minutes.</p>
            <div className="mt-10 grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">{Array.from({ length: 12 }).map((_, i) => <div key={i} className="developing aspect-[4/5] rounded-[8px]" />)}</div>
          </>
        ) : (
          <>
            <p className="mt-3 max-w-[60ch] text-ink-2">{failedPlan ? `The last plan didn’t finish: ${failedPlan.error?.slice(0, 140)}. Try again.` : `Start a ${span} and we’ll fill this sheet with posts and reels for you to approve.`}</p>
            <form action={startNextMonth} className="mt-6"><SubmitButton pending="Starting">Plan my {span}</SubmitButton></form>
          </>
        )}
      </main>
    );
  }

  const items = db.select().from(schema.contentItems).where(eq(schema.contentItems.planId, plan.id)).orderBy(asc(schema.contentItems.slotAt)).all();
  const counts = { review: 0, making: 0, approved: 0 } as Record<string, number>;
  items.forEach((i) => counts[groupOf(i.status)]++);
  const ready = items.filter((i) => i.status === "awaiting_approval" && !i.pendingNote).length;
  const show = FILTERS.some((f) => f.id === sp.show) ? sp.show! : "all";
  const visible = show === "all" ? items : items.filter((i) => groupOf(i.status) === show);
  const posts = items.filter((i) => i.type === "post").length;

  // contact-sheet strips: one per week (Mon start, IST)
  const weeks = new Map<string, typeof visible>();
  for (const it of visible) {
    const d = new Date(it.slotAt.getTime() + 5.5 * 3600e3);
    const mon = new Date(d);
    mon.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
    const key = mon.toISOString().slice(0, 10);
    weeks.set(key, [...(weeks.get(key) || []), it]);
  }
  const noted = pendingNotes(customer.id);
  const rounds = remakeAllowance(customer.id);
  const fmtWeek = (k: string) => new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(k));

  return (
    <main className="px-4 sm:px-8 lg:px-12 pb-20 pt-6 lg:pt-10">
      <AutoRefresh active={counts.making > 0} />
      <header className="flex flex-wrap items-end justify-between gap-4 border-b lg:gap-8 border-line pb-6">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-display text-[1.85rem] sm:text-[2.3rem] leading-none tracking-[-0.03em]" style={{ fontWeight: 800 }}>{periodLabel(plan.month)}</h1>
            {plans.length > 1 && (
              <nav className="flex flex-wrap gap-1 text-sm" aria-label="Plans">
                {plans.slice(-8).map((p) => (
                  <Link key={p.id} href={`/app?month=${p.month}`} className={`rounded-full px-2.5 py-1 ${p.id === plan.id ? "bg-ink text-white" : "text-ink-2 hover:bg-white"}`}>{periodShort(p.month)}</Link>
                ))}
              </nav>
            )}
          </div>
          <p className="tnum mt-3 text-ink-2">
            {posts} images and {items.length - posts} videos · <span className="font-semibold text-ink">{counts.review} to review</span> · {counts.approved} approved{counts.making ? ` · ${counts.making} being made` : ""}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {ready > 0 && (
            <form action={approveAllReady}>
              <input type="hidden" name="planId" value={plan.id} />
              <SubmitButton className="btn btn-mint" pending="Approving"><CheckCheck className="size-4" aria-hidden />Approve all {ready} ready</SubmitButton>
            </form>
          )}
          {counts.making === 0 && counts.review === 0 && (
            <form action={startNextMonth}><SubmitButton className="btn btn-ghost" pending="Starting">Plan next {nextSpan}</SubmitButton></form>
          )}
        </div>
      </header>

      {sp.round && (
        <p role="status" className="mt-6 rounded-[12px] bg-mint-wash px-5 py-4 text-[0.95rem] text-mint-deep">
          Revision round sent: {sp.round} item{sp.round === "1" ? " is" : "s are"} being remade with your notes. {rounds.left} round{rounds.left === 1 ? "" : "s"} left this month.
        </p>
      )}
      {sp.round_error && <p role="alert" className="mt-6 rounded-[12px] bg-red-wash px-5 py-4 text-[0.95rem] text-red">{sp.round_error}</p>}
      {noted.length > 0 && (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-[14px] bg-amber-wash px-5 py-4">
          <p className="text-[0.95rem] text-amber-deep">
            <span className="font-semibold">{noted.length} change{noted.length === 1 ? "" : "s"} noted.</span>{" "}
            {rounds.left > 0
              ? <>Add notes on any other items first, then send them together. This uses 1 of your {rounds.left} revision round{rounds.left === 1 ? "" : "s"} left.</>
              : <>You’ve used this month’s revision rounds. Open each item to change it for ₹199 an image or ₹399 a video, or wait until they reset.</>}
          </p>
          {rounds.left > 0 && (
            <form action={submitRevisionRound}>
              <SubmitButton className="btn btn-primary" pending="Sending"><PencilLine className="size-4" aria-hidden />Submit revision round</SubmitButton>
            </form>
          )}
        </div>
      )}

      {sp.welcome && counts.review === 0 && (
        <p className="mt-6 rounded-[12px] bg-mint-wash px-5 py-4 text-[0.95rem] text-mint-deep">
          Your {span} is being made. Each frame develops here as it’s ready. You can leave this page; we keep working.
        </p>
      )}

      <nav className="-mx-4 mt-6 flex gap-1.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0" aria-label="Filter">
        {FILTERS.map((f) => {
          const n = f.id === "all" ? items.length : counts[f.id];
          return (
            <Link key={f.id} href={`/app?month=${plan.month}&show=${f.id}`} aria-current={show === f.id ? "true" : undefined}
              className={`tnum shrink-0 whitespace-nowrap rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors ${show === f.id ? "bg-ink text-white" : "bg-sheet text-ink-2 ring-1 ring-line hover:text-ink"}`}>
              {f.label} <span className={show === f.id ? "text-rail-text" : "text-ink-3"}>{n}</span>
            </Link>
          );
        })}
      </nav>

      {visible.length === 0 ? (
        <p className="mt-16 text-center text-ink-2">Nothing here right now. {show === "review" ? "You’re all caught up." : ""}</p>
      ) : (
        <div className="mt-8 space-y-10">
          {[...weeks.entries()].map(([wk, list]) => (
            <section key={wk} aria-label={`Week of ${fmtWeek(wk)}`}>
              <h2 className="tnum mb-3 text-[0.95rem] font-semibold text-ink-2">Week of {fmtWeek(wk)}</h2>
              <ul className="grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6">
                {list.map((it) => {
                  const brief = JSON.parse(it.brief);
                  const copy = it.copy ? JSON.parse(it.copy) : null;
                  const making = ["planned", "generating", "changes_requested"].includes(it.status);
                  const approved = ["approved", "scheduled", "published"].includes(it.status);
                  const draw = sp.approved === it.id || (sp.approved === "all" && it.status === "scheduled");
                  const d = new Date(it.slotAt.getTime() + 5.5 * 3600e3);
                  return (
                    <li key={it.id}>
                      <Link href={`/app/items/${it.id}`} className="group block rounded-[10px] focus-visible:outline-offset-4">
                        <div className={`relative aspect-[4/5] overflow-hidden rounded-[8px] bg-[#e7ece9] ring-1 ring-line transition-shadow duration-300 group-hover:shadow-[var(--shadow-lift)] ${it.status === "awaiting_approval" ? "ring-2 ring-ink" : ""}`}>
                          {making || !it.thumbPath ? (
                            <div className="developing flex size-full flex-col justify-end p-3">
                              <p className="flex items-center gap-1.5 text-[0.72rem] font-semibold text-ink-3">
                                {it.status === "failed" ? <AlertTriangle className="size-3.5 text-red" aria-hidden /> : <Loader2 className="size-3.5 animate-spin" aria-hidden />}
                                {it.status === "changes_requested" ? "Redoing with your note" : it.status === "failed" ? "Needs attention" : it.status === "generating" ? "Developing" : "Queued"}
                              </p>
                            </div>
                          ) : (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={mediaUrl(it.thumbPath)!} alt={copy?.alt_text || brief.topic || ""} loading="lazy" className="size-full object-cover transition-transform duration-500 ease-[var(--ease-out-expo)] group-hover:scale-[1.03]" />
                          )}
                          {it.type === "reel" && <span className="chip absolute left-2 top-2 bg-ink/85 text-white"><Film className="size-3" aria-hidden />Reel</span>}
                          {approved && <ApproveMark draw={draw} className="absolute bottom-0.5 right-0.5 w-14 drop-shadow-[0_2px_3px_rgba(0,0,0,0.3)]" />}
                          {it.status === "awaiting_approval" && (it.pendingNote
                            ? <span className="chip absolute bottom-2 left-2 bg-amber text-white">Change noted</span>
                            : <span className="chip absolute bottom-2 left-2 bg-ink text-white">Needs your OK</span>)}
                          {it.status === "published" && <span className="chip absolute bottom-2 left-2 bg-mint text-white">Posted</span>}
                          {it.status === "failed" && it.thumbPath && <span className="chip absolute bottom-2 left-2 bg-red-wash text-red">Needs attention</span>}
                        </div>
                        <div className="mt-1.5 px-0.5">
                          <span className="tnum block text-[0.72rem] font-semibold text-ink-3">
                            {new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", timeZone: "UTC" }).format(d)} · {fmtTime(it.slotAt)}
                          </span>
                          <span className="block truncate text-[0.83rem] font-medium group-hover:text-mint-deep">{copy?.on_image_text || copy?.cover_text || brief.topic}</span>
                        </div>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}
    </main>
  );
}
