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
- **Ads:** Admin → Settings "Meta ads token" = a system user in the Vision Impact portfolio with ads_management,
  ads_read, pages_manage_ads, business_management, assigned to client ad accounts and Pages via partner access.
- Guide written earlier (Claude Docs, owner's account): https://claude.ai/artifact/Ag1z8JoBacm5tGQGZJMaWT
