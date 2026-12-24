import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { AdsError, adsReady } from "@/lib/metaAds";
import { ACCOUNT_STATUS, agencyBusinessId, findAdAccounts, type AccountMatch } from "@/lib/adAccounts";
import { AdAccountForm } from "./AdAccountForm";

const label = (a: AccountMatch) => [
  a.name, a.id, a.currency, a.account_status === 1 ? null : ACCOUNT_STATUS[a.account_status] || `status ${a.account_status}`,
  a.usedBy ? `used by ${a.usedBy}` : a.why,
].filter(Boolean).join(" · ");

/** The client's ad account: found among the accounts shared with us, or the steps to get it shared. */
export async function AdAccountBox({ customerId }: { customerId: string }) {
  const c = db.select().from(schema.customers).where(eq(schema.customers.id, customerId)).get();
  const conn = db.select().from(schema.metaConnections).where(eq(schema.metaConnections.customerId, customerId)).get();
  const d = JSON.parse(c?.details || "{}") as { ad_account_id?: string; ad_account_by?: string };
  const current = d.ad_account_id || null;
  const canLook = adsReady() && !!conn?.pageId && conn.mode === "live";

  let accounts: AccountMatch[] = [], err = "", noAdsPermission = false;
  if (canLook) try { accounts = await findAdAccounts(customerId); } catch (e) {
    err = e instanceof Error ? e.message : String(e);
    noAdsPermission = e instanceof AdsError && e.code === 200;
  }

  const now = accounts.find((a) => a.id === current);
  const suggested = accounts.filter((a) => a.level !== "none");
  const looked = canLook && !err;
  // preselect only when there is one suggestion; otherwise a person has to choose
  const preselect = current && now ? current : suggested.length === 1 ? suggested[0].id : "";

  return (
    <div>
      <p className="font-semibold">Client ad account</p>
      {current ? (
        <p className="mt-1 text-ink-2">
          Using <b>{now ? label(now) : current}</b>{d.ad_account_by === "auto" ? " (found automatically)" : ""}.
          {looked && !now && <span className="text-red-700"> Not shared with BrandMint any more, or never was, so campaigns can’t be created in it.</span>}
        </p>
      ) : looked && (
        <p className="mt-1 text-ink-2">
          {suggested.length ? `Found ${suggested.length === 1 ? "one account" : `${suggested.length} accounts`} that may be this client’s. Check it and save.`
            : "The Page is connected, but this client’s ad account isn’t shared with BrandMint yet."}
        </p>
      )}
      {!conn?.pageId && <p className="mt-1 text-ink-2">Connect the client’s Facebook Page first, then the ad account is looked up here.</p>}
      {err && <p className="mt-1 text-red-700">{noAdsPermission ? "The Meta token has no ads permission, so ad accounts can’t be looked up. Add a Meta ads token in Admin → Settings." : `Couldn’t look up ad accounts: ${err}`}</p>}

      {accounts.length > 0 && (
        <AdAccountForm key={`pick-${current}`} customerId={customerId} current={preselect}
          options={accounts.map((a) => ({ id: a.id, label: label(a) }))} />
      )}

      {looked && !now && !suggested.length && (
        <div className="mt-3 rounded-[10px] bg-paper p-3 text-ink-2">
          <p className="font-semibold text-ink">What the client has to do</p>
          <ol className="mt-1 list-decimal space-y-1 pl-5">
            <li>Open <b>business.facebook.com/settings</b> and go to <b>Partners</b>.</li>
            <li>Choose <b>Add</b>, then give a partner access to their assets.</li>
            <li>Enter BrandMint’s business ID: <b className="tnum select-all">{agencyBusinessId()}</b></li>
            <li>Select their <b>ad account</b> (allow managing campaigns) and their <b>Facebook Page</b> (allow ads), then save.</li>
          </ol>
          <p className="mt-2">Then assign the ad account to our system user in Business settings. It shows up here within a few minutes.</p>
        </div>
      )}

      <details className="mt-3">
        <summary className="cursor-pointer text-ink-2">Enter an ad account ID by hand</summary>
        <AdAccountForm key={`type-${current}`} customerId={customerId} current={current || ""} />
      </details>
    </div>
  );
}
