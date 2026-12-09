# BrandMint AI — handoff (31 Oct 2026)

Read this first if you are a new Claude session picking up this project. Secrets are **not** in this repo (it is public); the owner (Naveen) has them in a private file called `HANDOFF-SECRETS.txt`.

## What this is

A SaaS for Indian small businesses: the customer buys a monthly plan, describes the business, connects Facebook + Instagram, and BrandMint AI writes a brand profile, plans the month, makes every post and reel, waits for the customer's approval, then publishes on schedule.

- Live: https://app.brandmintai.io (since 3 Nov 2026; DNS A record on the owner's other Hostinger account). The old https://brandmint.76.13.217.50.sslip.io redirects there (env LEGACY_HOST).
- Admin: https://app.brandmintai.io/admin (login in the secrets file)
- Repo: https://github.com/QuantumWeaveDev26/Social-growth (branch `main`)
- Meta app setup guide (Claude Docs): https://claude.ai/artifact/Ag1z8JoBacm5tGQGZJMaWT

## Layout

```
web/     Next.js 15 (App Router, TS, Tailwind 4) app + background worker
  src/db/schema.ts        Drizzle schema (SQLite via better-sqlite3)
  src/db/index.ts         DB singleton + ADDITIVE migrate()  <- every schema change goes here
  src/lib/engine.ts       brand profile, month plan, post/reel generation, publishing, connection sync
  src/lib/meta.ts         Facebook Login for Business, Instagram Login, Graph API publishing, callbacks
  src/lib/ai.ts           all AI calls go through the n8n gateway (AI_GATEWAY_URL)
  src/lib/notify.ts       in-app notifications + email (gateway type "email" -> Gmail)
  src/lib/cycle.ts        daily tasks: backup 03:00, billing 06:00, plan next month 07:00, approvals digest 10:00 (IST)
  src/lib/billing.ts      30-day periods, payments table
  src/lib/jobs.ts         DB job queue, generation pause switch
  src/lib/activity.ts     live activity feed
  src/playbooks/saas/     prompts: brand_profile, month_plan, post, reel, editor
  scripts/worker.ts       job runner + publisher + heartbeat + daily tasks
  scripts/seed.ts         plans + admin user
video/   Remotion 4 project; composition ReelShort renders reels (4 scene images + ElevenLabs voice + captions)
Dockerfile, docker-compose.yml, docker/entrypoint.sh   production image
```

Customer pages: `/onboarding` (plan → business → brand kit → connect Meta → brand profile), `/app` proof sheet, `/app/items/[id]` review (approve / remake with note / post now), `/app/activity`, `/app/notifications`, `/app/brand`, `/app/settings` (Connections), `/app/billing`, `/app/account`. Auth: `/login`, `/signup`, `/forgot`, `/reset`. Legal: `/privacy`, `/data-deletion`.

## Infrastructure

- **Hostinger VPS** id `1871828` (srv1871828.hstgr.cloud, 76.13.217.50, Ubuntu + n8n). Other projects run there too; don't touch them.
- Docker project **`brandmint`**: services `web` (port 3000) and `worker`, volume `brandmint-data` at `/data` (SQLite `brandmint.db`, `storage/` media, `backups/` 7 nightly, `pre-start-backup.db`). Routed by the n8n Traefik container (network `n8n_default`, cert resolver `mytlschallenge`) using an sslip.io hostname.
- **Deploy:** push to `main`, then Hostinger API `vps_docker_create` with `project_name: brandmint`, `content: https://raw.githubusercontent.com/QuantumWeaveDev26/Social-growth/main/docker-compose.yml` and the **full** environment string (read the current one first with `vps_docker_get` and pass it back unchanged plus your edits). `vps_docker_update` does NOT rebuild. Build ≈ 1–5 min. Check with `vps_docker_logs`.
- **n8n** at https://n8n.srv1871828.hstgr.cloud. Workflow `R7fBOgeK8Ppb89WY` "Content Asset API" = the AI gateway (`/webhook/asset-api`, header `x-qw-key`): types `image` (OpenAI gpt-image-1.5), `tts` (ElevenLabs eleven_v4, voice Sarah `EXAVITQu4vr4xnSDxMaL`), `voices`, `chat` (OpenAI chat completions), `email` (Gmail credential "Gmail account").

## Hard rules (learned the hard way)

1. **Never run `drizzle-kit push --force` on the live database.** It emptied the users table once. The entrypoint only pushes when the DB file doesn't exist; existing DBs upgrade through `migrate()` in `src/db/index.ts` (`alter table … add column`, `create table if not exists`).
2. Every redeploy must pass the whole environment back; a missing var silently falls back to defaults.
3. AI generation costs the owner's OpenAI/ElevenLabs credit (~$0.14 per post, ~$0.9 per reel, ~$7 for a 26+4 month). Keep generation paused while testing; resume deliberately.
4. Ask before sending emails or posting to real accounts on the owner's behalf.

## Current state (31 Oct 2026, 18:45 IST)

- Deployed: latest `main` on the VPS. Env still has `GENERATION_PAUSED=1` (AI generation paused).
- Live posting works: Post now published to the AI Full Stack Lab Facebook Page + @aifullstacklab.dev.
- Facebook native scheduling: worker (`syncFacebookSchedule` in engine.ts) creates a scheduled Page post (photo uploaded unpublished + `/feed` with `attached_media`, `scheduled_publish_time`) for approved image posts 15 min–28 days ahead → visible in Business Suite → Scheduled. publish_jobs statuses: `meta_scheduled`, `fired`, `cancelled`, `schedule_failed`. Removed on pull back / remake / time change / Post now; `publishDue` checks `is_published` so nothing posts twice. Instagram + reels are worker-published at slot time.
- Client `/app/schedule`: month calendar (default) + list view. Post now shows "Posting now…" then "Posted" with links.
- Plans = website: `starter` "Stay Active" ₹3,999 (8+2), `growth` "Reach More Customers" ₹6,999 (12+4), 1 revision per item; `scale` retired by seed. ₹0 7-day free trial (website) NOT built.
- Admin rebuilt: tabs Overview / Clients (`/admin/customers`, search/filter/sort/paging, `src/lib/adminData.ts`) / Live activity / Failed jobs.
- Legal: `/terms`, `/refunds` (refund rules are a DRAFT, owner to confirm), signup consent line. Contact page still needs registered address + phone.
- Docs (Claude Docs, owner's account): Go-live checklist https://claude.ai/artifact/8hEnqT2BUmfyPScdjJQ9iP · AI cost breakdown https://claude.ai/artifact/Bd3oqXtKQ2Vih7SHFcRt7a · Onboarding fields https://claude.ai/artifact/9veWwaGsKCW7RdH3xyTrG2
- TeamSync project: "BrandMint AI – Social Media Content Automation" (stages, update, decisions, tasks 7–11).
- AI costs (list prices): image post ≈ $0.15, reel ≈ $0.86, an edit = full remake (same cost). Images at gpt-image-1.5 "high"; gpt-image-1.5 is marked deprecated by OpenAI.
- brandmintai.io DNS is NOT on this Hostinger account (owner must add records).

## Next steps (in order)

1. DONE 3 Nov: app.brandmintai.io live (APP_HOST=app.brandmintai.io, LEGACY_HOST=old sslip host). Email now via n8n SMTP credential "BrandMint SMTP" (Gmail OAuth creds expire every 7 days). Owner must update Meta app URLs to app.brandmintai.io.
2. 4 Nov: Business verified; app Published (Live); App Review SUBMITTED for the 6 permissions (pages_show_list, pages_read_engagement, pages_manage_posts, business_management, instagram_basic, instagram_content_publish). Reviewer login reviewer@brandmintai.io (client "Chai Corner"). Until approved, only app-role users can connect. Don't change reviewer account or Login settings while pending. Admin has a per-client "Allow AI while paused" switch (kv generation_allow).
3. Payments built 4 Nov: monthly AUTO-PAY via Razorpay Subscriptions (plans auto-created via API, cached in kv `rzp_plan:*`), webhook `/api/razorpay/webhook` (env RAZORPAY_WEBHOOK_SECRET), billing page set up/switch/stop auto-pay. Remakes: plan.revisions = 3 free per client per monthly cycle (src/lib/remakes.ts), then paid on the spot ₹199 post / ₹399 reel (Razorpay order; paid jobs run even when generation is paused). Needs: RAZORPAY_KEY_ID/SECRET (+ Subscriptions enabled on the account) and the webhook; until then everything runs in demo mode (no charge). Contact page with address/phone still to do.
4. Reel editing upgrade (awaiting go-ahead): AI edit-plan playbook, 4 styles, @remotion/transitions, hook/end cards, smart edits (re-render / text-only / single scene). Check Remotion licence (free ≤3 employees).
5. Small: text-only edits keep the image; schedule calendar should open on the month of the next post (not yet built); free trial; off-site backups; replace gpt-image-1.5.

## 4 Nov additions
- NO Google Cloud (owner's decision, 3 Dec 2026): veo.ts, the Gemini text/image paths and /api/studio were deleted.
- Images + videos: Google Flow via the team's Flow Automator server (repo QuantumWeaveDev26/flow-automator,
  https://flow-automator-dell.agentarjun.tech). src/lib/flow.ts calls its /mcp endpoint (flow_generate + flow_job) with FLOW_API_URL +
  FLOW_API_KEY (a member key from its Admin). Reference images (current creative, logo, product, first frame) are
  attached. Flow runs one job at a time. The address + key (and the OpenAI key for leads) are entered in
  Admin → Settings: stored AES-GCM encrypted in kv `secret:<NAME>` (src/lib/secrets.ts), overriding env vars. If Flow fails or isn't configured, post images fall back to OpenAI
  (gpt-image via the n8n gateway); IMAGE_ENGINE=openai forces OpenAI. Reels: moving clips per client (admin switch,
  kv veo_for:<id>) or for everyone with REEL_VIDEO=on.
- Writing (plans, captions, profiles, lead checks, vision captions): OpenAI through the n8n gateway (AI_TEXT_MODEL).
- Remakes: edit/new image and new video only (the Gemini-based video edit / cut / remove tools were removed).
- Voice: ElevenLabs eleven_v4 (unchanged).
- Knowledge bank: Admin → Knowledge (stored in kv `kb:*`, never in git); fed into every writing step by src/lib/knowledge.ts. Source file kept privately by the owner.
- Sign-up: industry (required), contact routes (≥1), content style, 10 languages. /app/business: products+prices, hours, links, show more/never show, up to 15 photos, completeness bar. Remake notes saved to details.feedback_notes and applied to all future content. Photos are stored and listed to the writer; using them as image/Veo reference frames is the next build.

## Managed clients: partner-access connect + ready-made content (20 Nov)
For agency clients (e.g. ATB, BriskFit) whose content is already made and whose Page + Instagram we manage
through partner access in Meta Business Suite. No Facebook Login and no App Review needed.
- Admin → Clients → "Add a managed client" (no sign-up, no plan; the generator never touches it).
- Client page → Facebook and Instagram → "Connect through Business Manager": lists every Page assigned to our
  system user (with its linked Instagram) and stores that Page's token (never expires).
  Needs `META_SYSTEM_USER_TOKEN` on the server (Business Settings → Users → System users → Generate token for
  our app with pages_show_list, pages_read_engagement, pages_manage_posts, instagram_basic,
  instagram_content_publish, business_management; expiry "Never"). Assign each client Page + IG account to the
  system user. Keep the Meta app in Live mode, or posts are only visible to app roles.
- Client page → "Ready-made content": upload images (posts) and .mp4s (reels); they are laid out on the
  posting times from a start date (file-name order), captions + time editable per item, "Save and schedule" /
  "Schedule all drafts with captions". Items use planId `ready`, status `ready_draft` → `approved`; the normal
  worker publishes them to Facebook + Instagram at their time, and image posts also go on Meta's own scheduler.
  Images are converted to JPEG on upload (Instagram's API only accepts JPEG).

## 14-day free trial + lead finder (30 Nov)
Sales tool for prospects the CEO meets: 14 AI image posts on their Facebook + Instagram, plus their first 3-4 qualified leads.
- Admin → Clients → "Start a 14-day free trial" (business, what they sell, ideal customer, leads B2B/B2C/auto, city/area,
  first post day, posting time). Creates a managed client with `details.trial`, allows AI for it while generation is
  paused, and queues jobs `trial_setup` (brand profile → 14 post ideas → one AI post a day, planId `ready`,
  pillar `Trial`) and `find_leads`. AI posts for planId `ready` finish as `ready_draft`, so the team reviews/edits/
  schedules them in Ready-made content; the normal worker posts them. Add the owner's login + connect their Page
  (partner access) on the client page as for any managed client.
- Leads (`src/lib/leads.ts`, table `leads`): OpenAI ONLY (owner's decision: no Google Cloud for this). Needs
  OPENAI_API_KEY in the server env (optional LEADS_OPENAI_MODEL, default gpt-5). Pass 1 = OpenAI Responses + web_search, pass 2 =
  dedupe + source/website ping + a strict scoring call (keep >= 60). Rules = DEFAULT_LEAD_RULES (adapted from the
  team's ChatGPT hiring-signals instructions: dated buying signals, source URLs, only PUBLISHED business contacts,
  never pad) + Admin → Knowledge → "Lead finder". Leads wait as `review`; Admin approves → client sees /app/leads
  (and gets an email). Nothing is ever sent to a lead by the system.
- Daily (09:00 IST, `trialDaily`): reminds admins 2 days before the end; at the end, future scheduled posts go back to
  drafts, the client gets a "trial ended" email + banner, admins get a follow-up notice. "Mark as converted" stops it.

## Main website (on hold)

The marketing page brandmintai.io/meta-growth (owner's other Hostinger account) still takes one-time payments and redirects to WhatsApp. It is deliberately NOT connected to the app yet. When it is, follow `docs/landing-page-integration.md`.

## Run locally

```bash
cd video && npm install
cd ../web && npm install --ignore-scripts   # Windows: native modules ship prebuilt
cp .env.example .env    # fill AUTH_SECRET, AI_GATEWAY_URL, AI_GATEWAY_KEY
npm run db:push && npm run db:seed   # fresh local DB only
npm run dev     # http://localhost:3000
npm run worker  # second terminal
```
On the owner's Windows PC the project also lives in `C:\content-auto\saas` with `run-brandmint.bat` (start) and `start-brandmint.bat` (install + start). That copy is older than this repo.

## Owner preferences

Naveen (Brandmint AI Private Limited) wants short, direct answers and ready-to-use steps with exact links; he works fast and dislikes long waits without updates. Indian context (INR, IST, GST-inclusive pricing).

## Meta ad campaigns (Dec 2026)
- Client page → "Meta ad campaigns": set the client's ad account ID, "Draft a campaign with AI" (job campaign_draft: plan + 2-3 ads; reuses posts/reels or makes 4:5 images in Flow), edit plan/ads, add ads from posts/reels or upload files.
- Flow: Draft → Send to client (client approves on /app/campaigns) or "Client approved (WhatsApp/phone)" → "Create in Meta (paused)" (job campaign_create, resumable) → "Go live" (needs client approval; job campaign_live) → daily sync of Meta status, review feedback and results (cycle task "campaigns", or "Refresh status").
- Token: Admin → Settings "Meta ads token" (system user in the Vision Impact portfolio with ads_management, ads_read, pages_manage_ads, business_management, assigned to client ad accounts/Pages via partner access); falls back to META_SYSTEM_USER_TOKEN. Test button lists reachable ad accounts.
- Objectives: whatsapp (OUTCOME_ENGAGEMENT, destination WHATSAPP, CONVERSATIONS), calls (PHONE_CALL), traffic (LINK_CLICKS), awareness (REACH). Campaign budget (CBO) daily, ad set Advantage+ audience, city targeting via adgeolocation search.
- Client page also has "Job queue": hold / run now / cancel per job, hold all.
