"use client";
import { startTransition, useActionState, useState } from "react";
import { adminSetAdAccount } from "./campaigns";

/** Pick from the shared accounts (options given) or type an ID. */
export function AdAccountForm({ customerId, current, options }: { customerId: string; current: string; options?: Array<{ id: string; label: string }> }) {
  const [r, act, pending] = useActionState(adminSetAdAccount, null);
  const [value, setValue] = useState(current);
  const confirming = !!r?.confirm && r.confirm.replace(/\D/g, "") === value.replace(/\D/g, "");
  return (
    // submitted by hand: with action={act} React resets the select after saving, so it would show another account than the one asked about
    <form className="mt-2" onSubmit={(e) => { e.preventDefault(); const fd = new FormData(e.currentTarget); startTransition(() => act(fd)); }}>
      <input type="hidden" name="customerId" value={customerId} />
      {confirming && <input type="hidden" name="confirm" value={r!.confirm} />}
      <div className="flex flex-wrap gap-2">
        {options ? (
          <select name="adAccountId" aria-label="Client ad account" value={value} onChange={(e) => setValue(e.target.value)} required className="field min-w-0 flex-1 py-1.5">
            <option value="" disabled>Choose the client’s ad account</option>
            {options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
          </select>
        ) : (
          <input name="adAccountId" aria-label="Client ad account ID" value={value} onChange={(e) => setValue(e.target.value)} placeholder="act_1234567890" className="field min-w-0 flex-1 py-1.5" />
        )}
        <button className="btn btn-ghost" disabled={pending}>{pending ? "Saving…" : confirming ? "Use it anyway" : "Save"}</button>
      </div>
      {r && <p className={`mt-2 text-sm ${r.ok ? "text-mint-deep" : "text-red-700"}`} role="status">{r.msg}</p>}
    </form>
  );
}
