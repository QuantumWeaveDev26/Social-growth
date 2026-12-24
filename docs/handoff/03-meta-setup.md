# Meta setup

- **BrandMint AI Meta app**, App ID `1435755065405212`. It sits in a different business portfolio, under a different
  Facebook account, from the company account. On the account that holds the client Pages the owner was only a Tester.
- **Vision Impact** business portfolio (business id `1838532116570701`, verified). In Dec 2026 a team member (Vishak) was
  added to this portfolio and made **Administrator** of the BrandMint AI app.
- **App Review:** posting permissions (`pages_show_list`, `pages_read_engagement`, `pages_manage_posts`,
  `business_management`, `instagram_basic`, `instagram_content_publish`) — **approved** (Dec 2026). Customers can now
  connect their own Pages with Facebook Login for Business. `ads_management` review: **not done yet**.
- **Company Facebook account** `team.brandmintai` sends partner requests to clients for their Page, Instagram and ad
  account; clients approve. Goal: replace this with one "connect" step inside the app (see 05-open-items.md).
- **Managed clients** use a Business Manager **system user** token (`META_SYSTEM_USER_TOKEN`, never expires) with
  pages_show_list, pages_read_engagement, pages_manage_posts, instagram_basic, instagram_content_publish,
  business_management. Assign each client Page + IG account to the system user. Keep the app in Live mode.
- **Ads:** Admin → Settings "Meta ads token" = a system user token with ads_management, ads_read, pages_manage_ads,
  pages_show_list, pages_read_engagement and business_management. Make it in the **BrandMint AI** portfolio (business id
  `1157333117463456`), which the clients share their ad accounts with, not in Vision Impact.
  - That portfolio has a system user "BrandMint Publisher" (client Pages already assigned) and its own app "BrandMint
    Publisher" (`1796834949116721`). Meta wants the system user and the app in the same portfolio, so use that pair; the
    BrandMint AI app isn't in this portfolio. The token's app doesn't have to be the one clients log in with.
  - Working since 24 Dec 2026: the "Create & manage ads with Marketing API" use case was added to the BrandMint Publisher
    app (without it Meta didn't grant the ads permissions: "(#200) Missing Permissions"), then a new token was generated and saved.
    "Test Meta ads token" lists Custom teamwear. Don't remove the app's Instagram and Page use cases; posting uses them.
  - New client: the ad account must be shared with the portfolio, then assigned to the system user (Ad accounts → the
    account → Assign people → BrandMint Publisher → Manage campaigns). It then shows in the app without a new token.
  - Never click "Revoke tokens" there: the posting token probably belongs to the same system user.
  - Not proven yet: `pages_manage_ads` on this token, and creating a real (paused) campaign in a client's account.
- Guide written earlier (Claude Docs, owner's account): https://claude.ai/artifact/Ag1z8JoBacm5tGQGZJMaWT

## Client ad accounts (Dec 2026)

The client's own Facebook Login gives Page + Instagram access only. It has no ads permission, so the app can't read or
use their ad account through it. Campaigns use the Meta ads token, which sees an account only after the client shares it.

What the app does now (`web/src/lib/adAccounts.ts`, read only):
- Client page → Meta ad campaigns lists the accounts shared with the token, the likely ones first.
- It picks one by itself (when the Page is connected, and daily from 7 AM IST) only when the account and the Page are in
  the same business portfolio, that portfolio isn't ours and holds no other client's Page, it is the only account shared
  from there, it is active and it never advertised another Page. Everything else waits for a person to confirm.
- A person's choice, or clearing the account, is never overridden. Changing the account makes built campaigns need
  "Create in Meta" again.
- Nothing shared: the page shows the steps for the client. The business ID shown is the BrandMint AI portfolio
  (`META_BUSINESS_ID` overrides it). After sharing, the account must also be assigned to our system user.
- Offline checks: `npx tsx scripts/test-ad-accounts.mts`.

## Full version: ad account in the same connect step (not built, needs Meta's approval)

Checked in Meta's docs on 24 Dec 2026. Submitting to Meta, and asking clients for new permissions, need the owner's OK.

1. **Permissions to request:** `ads_management`, `ads_read`, `pages_manage_ads`. Managing other people's ad accounts needs
   *advanced access* to them through App Review. `business_management` and the Page permissions are approved already.
2. **For each permission, App Review wants:** a written use, a screen recording (1080p, English screens, captions) of a user
   granting it and the app using it, and at least one successful API call in the 30 days before submitting. Also reviewer
   access to the app and the data handling questions. The app must be able to do the flow before it can be recorded.
3. **Marketing API Access Tier** (new name since May 2026 for Ads Management Standard Access): the app starts on Limited,
   which Meta says is for development, not live advertisers. Full needs 500 Marketing API calls in 15 days with under 15% errors.
4. **App dashboard:** a Facebook Login for Business configuration with a system-user token, the Page, Instagram and ad
   account assets, and the permissions above. Everything asked for must be granted, so keep it as a separate
   configuration: clients who only want posting shouldn't have to give ads access.
5. **App code to build:** a "connect ads" button using that configuration, storing the client's token encrypted, and
   `metaAds.ts` using the client's token before the shared one.

Draft wording for the review form:
- `ads_management`: "BrandMint AI's team prepares Facebook and Instagram campaigns for small businesses. The business
  approves each campaign in our app. We then create it paused in the business's own ad account, and turn it on only after approval."
- `ads_read`: "We show the business the spend, reach, clicks and results of the campaigns we run for them."
- `pages_manage_ads`: "The ads are published in the name of the business's own Facebook Page, which it selects when connecting."

Sources: developers.facebook.com → Marketing API authorization; Facebook Login for Business; App Review submission guide;
developers.meta.com blog "Update to Ads Management Standard Access".
