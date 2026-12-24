# Open items (priority order, 17 Dec 2026)

1. **Make the GitHub repo private again** (left public after the 14 Dec deploy). Owner action: GitHub → Settings →
   Danger Zone → Change visibility.
2. **Admin access for the team.** Today there's one admin (`admin@brandmintai.io`). Build a small Admin → Settings →
   **Team** page: add/remove admin logins per person (no shared password). Built at `/admin/team` (17 Dec, PR open);
   needs review + deploy approval.
3. **Generation paused** (`GENERATION_PAUSED=1`): decide when to resume; free signups now get a full plan, which costs
   AI credit once generation is on. Consider limits for free plans before resuming.
4. **One-step client connect**: clients connect Page + Instagram + ad account once inside the app and access is granted
   automatically (instead of partner requests from `team.brandmintai`). Ad accounts already shared with us are found by the
   app (Dec 2026); the full version needs Meta's ads review, steps in 03-meta-setup.md.
5. **Meta ads**: `ads_management` App Review; real test of the campaign flow on a client ad account (Meta ads token in
   Admin → Settings).
6. **Held content jobs**: January "custom teamwear" jobs on hold; a Flow reel test pending.
7. Client work: ATB Tennis Academy (monthly content, WhatsApp lead ads), BriskFit (6 reels + 12 posts total, IG + FB).
8. Smaller: contact page needs registered address + phone; refund page is a draft; off-site backups; schedule calendar
   should open on the month of the next post; text-only edits should keep the image.
9. If payments come back: set `PAYMENTS_ENABLED=1`, **live** Razorpay keys (`rzp_live_…`), Subscriptions enabled,
   webhook `/api/razorpay/webhook` with `RAZORPAY_WEBHOOK_SECRET`.
