"use client";
import { useActionState } from "react";
import { saveSetting, testFlow, testOpenAI, testMetaAds } from "./actions";

type R = { ok: boolean; msg: string } | null;
const Msg = ({ r }: { r: R }) => (r ? <p className={`mt-2 text-sm ${r.ok ? "text-mint-deep" : "text-red"}`} role="status">{r.msg}</p> : null);

export function SettingForm({ name, label, hint, secret, source, shown }: { name: string; label: string; hint: string; secret: boolean; source: "saved" | "server" | "none"; shown: string }) {
  const [r, act, pending] = useActionState(saveSetting, null);
  return (
    <form action={act} className="rounded-[12px] bg-white p-4 ring-1 ring-line" autoComplete="off">
      <input type="hidden" name="name" value={name} />
      <label className="label" htmlFor={`s-${name}`}>{label}</label>
      <p className="text-sm text-ink-2">
        {source === "none" ? "Not set yet." : source === "saved" ? `Saved here${shown ? ` (${shown})` : ""}.` : `Using the server setting${shown ? ` (${shown})` : ""}.`}
        {secret && " Saved values are encrypted and never shown again."}
      </p>
      <div className="mt-2 flex flex-wrap gap-2">
        <input id={`s-${name}`} name="value" type={secret ? "password" : "url"} placeholder={source === "none" ? hint : "Enter a new value to replace it"}
          autoComplete={secret ? "new-password" : "off"} spellCheck={false} className="field min-w-0 flex-1 font-mono text-sm" />
        <button className="btn btn-primary" disabled={pending}>{pending ? "Saving…" : "Save"}</button>
        {source === "saved" && <button name="clear" value="1" className="btn btn-ghost" disabled={pending}>Remove</button>}
      </div>
      <Msg r={r} />
    </form>
  );
}

export function TestButton({ what }: { what: "flow" | "openai" | "meta" }) {
  const [r, act, pending] = useActionState(async () => (what === "flow" ? testFlow() : what === "meta" ? testMetaAds() : testOpenAI()), null as R);
  return (
    <form action={act}>
      <button className="btn btn-ghost" disabled={pending}>{pending ? "Testing…" : what === "flow" ? "Test Flow connection" : what === "meta" ? "Test Meta ads token" : "Test OpenAI key"}</button>
      <Msg r={r} />
    </form>
  );
}
