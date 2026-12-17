"use client";
import { useActionState } from "react";
import { addTeamMember, newTeamLink, removeTeamMember, type TeamResult } from "./actions";

function Result({ r }: { r: TeamResult }) {
  if (!r) return null;
  return (
    <div className={`mt-2 text-sm ${r.ok ? "text-mint-deep" : "text-red"}`} role="status">
      {r.msg}
      {r.link && <input readOnly value={r.link} onFocus={(e) => e.currentTarget.select()} className="field mt-2 w-full font-mono text-xs text-ink" aria-label="Set-password link" />}
    </div>
  );
}

export function AddMemberForm() {
  const [r, act, pending] = useActionState(addTeamMember, null);
  return (
    <form action={act} className="grid gap-3" autoComplete="off">
      <div className="grid gap-3 sm:grid-cols-2">
        <div><label className="label" htmlFor="t-name">Name</label><input id="t-name" name="name" className="field w-full" placeholder="Their name" /></div>
        <div><label className="label" htmlFor="t-email">Email</label><input id="t-email" name="email" type="email" required className="field w-full" placeholder="name@company.com" /></div>
      </div>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="sendEmail" value="1" /> Also email them the set-password link</label>
      <div><button className="btn btn-primary" disabled={pending}>{pending ? "Adding…" : "Add to team"}</button></div>
      <Result r={r} />
    </form>
  );
}

export function MemberActions({ userId, isMe }: { userId: string; isMe: boolean }) {
  const [lr, linkAct, linkPending] = useActionState(newTeamLink, null);
  const [rr, removeAct, removePending] = useActionState(removeTeamMember, null);
  return (
    <div className="text-right">
      <div className="flex flex-wrap justify-end gap-2">
        <form action={linkAct}><input type="hidden" name="userId" value={userId} /><button className="btn btn-ghost" disabled={linkPending}>{linkPending ? "Making…" : "New password link"}</button></form>
        {!isMe && (
          <form action={removeAct} onSubmit={(e) => { if (!window.confirm("Remove this person's admin access? They are signed out right away.")) e.preventDefault(); }}>
            <input type="hidden" name="userId" value={userId} />
            <button className="btn btn-ghost text-red" disabled={removePending}>{removePending ? "Removing…" : "Remove"}</button>
          </form>
        )}
      </div>
      <div className="text-left"><Result r={lr} /><Result r={rr} /></div>
    </div>
  );
}
