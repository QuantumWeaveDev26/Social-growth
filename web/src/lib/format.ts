export const inr = (n: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(n);
export const TZ = "Asia/Kolkata";
export const fmtDay = (d: Date) => new Intl.DateTimeFormat("en-IN", { timeZone: TZ, weekday: "short", day: "numeric", month: "short" }).format(d);
export const fmtTime = (d: Date) => new Intl.DateTimeFormat("en-IN", { timeZone: TZ, hour: "numeric", minute: "2-digit" }).format(d);
export const fmtDateTime = (d: Date) => `${fmtDay(d)}, ${fmtTime(d)}`;
export const monthLabel = (m: string) => {
  const [y, mo] = m.split("-").map(Number);
  return new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric" }).format(new Date(y, mo - 1, 1));
};
export const currentMonth = () => {
  const d = new Date(Date.now() + 5.5 * 3600e3);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
};
export const nextMonth = (m: string) => {
  const [y, mo] = m.split("-").map(Number);
  return mo === 12 ? `${y + 1}-01` : `${y}-${String(mo + 1).padStart(2, "0")}`;
};
export const istDayKey = (d: Date) => new Date(d.getTime() + 5.5 * 3600e3).toISOString().slice(0, 10);

export type ItemStatus = "planned" | "generating" | "awaiting_approval" | "changes_requested" | "approved" | "scheduled" | "published" | "failed";
export const STATUS: Record<ItemStatus, { label: string; cls: string }> = {
  planned: { label: "Queued", cls: "bg-[#eef1ef] text-ink-2" },
  generating: { label: "Being made", cls: "bg-[#eef1ef] text-ink-2" },
  awaiting_approval: { label: "Needs your OK", cls: "bg-ink text-white" },
  changes_requested: { label: "Redoing", cls: "bg-amber-wash text-amber-deep" },
  approved: { label: "Approved", cls: "bg-mint-wash text-mint-deep" },
  scheduled: { label: "Scheduled", cls: "bg-mint-wash text-mint-deep" },
  published: { label: "Posted", cls: "bg-mint text-white" },
  failed: { label: "Needs attention", cls: "bg-red-wash text-red" },
};

// ---------------------------------------------------------------- planning periods
// A content plan covers a calendar month ("2026-12") or an ISO week ("2026-W52", Monday to Sunday, IST).
export const isWeek = (k: string) => /^\d{4}-W\d{2}$/.test(k);
const istNow = () => new Date(Date.now() + 5.5 * 3600e3);
/** ISO week key of a date given as IST wall-clock in UTC fields. */
function isoWeekOf(d: Date) {
  const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const day = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - day); // Thursday decides the year
  const y = t.getUTCFullYear();
  const w = Math.ceil(((t.getTime() - Date.UTC(y, 0, 1)) / 86400e3 + 1) / 7);
  return `${y}-W${String(w).padStart(2, "0")}`;
}
export const currentWeek = () => isoWeekOf(istNow());
/** Monday of an ISO week, as a UTC date whose Y-M-D fields are the IST calendar day. */
export function weekMonday(k: string) {
  const [y, w] = k.split("-W").map(Number);
  const jan4 = new Date(Date.UTC(y, 0, 4));
  const mon = new Date(jan4.getTime() - ((jan4.getUTCDay() || 7) - 1) * 86400e3);
  return new Date(mon.getTime() + (w - 1) * 7 * 86400e3);
}
export const nextWeek = (k: string) => isoWeekOf(new Date(weekMonday(k).getTime() + 7 * 86400e3));
/** Week number since 1970 (for spreading a monthly quota evenly over weeks). */
export const weekIndex = (k: string) => Math.round(weekMonday(k).getTime() / (7 * 86400e3));
const dm = (d: Date) => new Intl.DateTimeFormat("en-IN", { timeZone: "UTC", day: "numeric", month: "short" }).format(d);
/** "December 2026" or "Week of 21 Dec". */
export const periodLabel = (k: string) => (isWeek(k) ? `Week of ${dm(weekMonday(k))}` : monthLabel(k));
/** Short tab label: "Dec" or "21 Dec". */
export const periodShort = (k: string) => (isWeek(k) ? dm(weekMonday(k)) : monthLabel(k).split(" ")[0].slice(0, 3));
/** "week" (default) or "month", from PLAN_PERIOD. */
export const planPeriodMode = (): "week" | "month" => (process.env.PLAN_PERIOD === "month" ? "month" : "week");
/** The period new content is planned for right now: the current week until Thursday, then next week (months: as before). */
export function firstPlanPeriod() {
  if (planPeriodMode() === "month") {
    const now = istNow();
    const days = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0)).getUTCDate();
    return days - now.getUTCDate() >= 20 ? currentMonth() : nextMonth(currentMonth());
  }
  const dow = istNow().getUTCDay() || 7; // 1 = Monday
  return dow <= 4 ? currentWeek() : nextWeek(currentWeek());
}
export const nextPeriod = (k: string) => (isWeek(k) ? nextWeek(k) : nextMonth(k));
