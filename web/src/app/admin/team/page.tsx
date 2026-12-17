import { desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { AdminShell } from "../AdminShell";
import { AddMemberForm, MemberActions } from "./Forms";

export const metadata = { title: "Team" };
export const dynamic = "force-dynamic";

export default async function TeamPage() {
  const me = await requireAdmin();
  const admins = db.select().from(schema.users).where(eq(schema.users.role, "admin")).orderBy(desc(schema.users.createdAt)).all();
  return (
    <AdminShell active="team" email={me.email}>
      <h1 className="font-display text-[2.2rem] leading-none tracking-[-0.03em]" style={{ fontWeight: 800 }}>Team</h1>
      <p className="mt-3 max-w-[75ch] text-ink-2">Everyone here can sign in to this admin with their own email and password. Add a person, then share the set-password link with them. Removing someone signs them out right away.</p>

      <section className="mt-6 rounded-[14px] bg-sheet p-5 ring-1 ring-line">
        <h2 className="font-bold">Add a person</h2>
        <div className="mt-4"><AddMemberForm /></div>
      </section>

      <section className="mt-6 rounded-[14px] bg-sheet p-5 ring-1 ring-line">
        <h2 className="font-bold">Admins ({admins.length})</h2>
        <ul className="mt-4 divide-y divide-line">
          {admins.map((a) => (
            <li key={a.id} className="flex flex-wrap items-start justify-between gap-3 py-3">
              <div>
                <p className="font-medium">{a.name}{a.id === me.id && <span className="ml-2 chip bg-mint-wash text-mint-deep">You</span>}</p>
                <p className="text-sm text-ink-2">{a.email} · added {a.createdAt.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" })}</p>
              </div>
              <MemberActions userId={a.id} isMe={a.id === me.id} />
            </li>
          ))}
        </ul>
      </section>
    </AdminShell>
  );
}
