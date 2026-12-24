# BrandMint AI — handoff (updated 17 Dec 2026)

Read this first if you are a new Claude / Claude Code session picking up this project, then the detailed notes in
[`docs/handoff/`](docs/handoff/README.md). **This repo is public: no secrets in it, ever.** Real keys and passwords are in
the Hostinger Docker project environment (hPanel → VPS → Docker Manager → `brandmint` → Environment) and in the
owner's private `HANDOFF-SECRETS.txt`.

| Doc | What's in it |
|---|---|
| [docs/handoff/01-timeline.md](docs/handoff/01-timeline.md) | Everything that happened, Oct → Dec 2026, in order |
| [docs/handoff/02-infrastructure-and-deploy.md](docs/handoff/02-infrastructure-and-deploy.md) | VPS, Docker, env var names, n8n gateway, exact deploy steps, gotchas |
| [docs/handoff/03-meta-setup.md](docs/handoff/03-meta-setup.md) | Meta app, portfolios, App Review, partner access, system users, ads token |
| [docs/handoff/04-decisions-and-rules.md](docs/handoff/04-decisions-and-rules.md) | Owner decisions, hard rules, content standard, how Naveen likes to work |
| [docs/handoff/05-open-items.md](docs/handoff/05-open-items.md) | What's pending / next, in priority order |
| [docs/handoff/06-marketing-videos.md](docs/handoff/06-marketing-videos.md) | The Remotion ad videos made for BrandMint / Quantum Weave AI (`marketing-videos/`) |

## What this is

A SaaS for Indian small businesses: the customer picks a monthly plan, describes the business, connects Facebook +
Instagram, and BrandMint AI writes a brand profile, plans the month, makes every post and reel, waits for approval, then
publishes on schedule. It is also the team's internal tool for **managed clients** (agency work: ready-made content,
partner-access Pages), **14-day free trials with a lead finder**, and **Meta ad campaign setup**.

- Live app: https://app.brandmintai.io — admin at `/admin` (login: `ADMIN_EMAIL` / `ADMIN_PASSWORD` from the server env)
- Old address https://brandmint.76.13.217.50.sslip.io redirects there (env `LEGACY_HOST`)
- Repo: https://github.com/QuantumWeaveDev26/Social-growth, branch `main` (GitHub now reports it as `social-growth`)
- Marketing site brandmintai.io (separate repo `teamquantumweaveai-design/BrandMintAi`, other Hostinger account) — not wired to the app

## Layout

```
web/                 Next.js 15 (App Router, TS, Tailwind 4) app + background worker
  src/db/schema.ts   Drizzle schema (SQLite via better-sqlite3)
  src/db/index.ts    DB singleton + ADDITIVE migrate()  <- every schema change goes here
  src/lib/engine.ts  brand profile, month plan, post/reel generation, publishing, connection sync
  src/lib/meta.ts, metaConnect.ts   Facebook Login for Business, Instagram Login, Graph publishing, partner-access connect
  src/lib/metaAds.ts, campaigns.ts  Meta ad campaigns (Marketing API)
  src/lib/ai.ts      text + image + TTS through the n8n gateway (AI_GATEWAY_URL)
  src/lib/flow.ts    Google Flow images/videos via Flow Automator
  src/lib/leads.ts   lead finder (OpenAI Responses + web_search)
  src/lib/trial.ts   14-day free trial
  src/lib/ready*.ts, zipImport.ts   ready-made content for managed clients (zip upload, AI captions, remakes)
  src/lib/knowledge.ts  knowledge bank (Admin → Knowledge, stored in DB kv `kb:*`)
  src/lib/secrets.ts keys entered in Admin → Settings, AES-GCM encrypted in kv `secret:*`
  src/lib/razorpay.ts payments — OFF unless PAYMENTS_ENABLED=1 (see below)
  src/lib/cycle.ts   daily tasks (backup, billing, plan next month, approvals digest, trials, campaigns)
  src/playbooks/saas/ prompts: brand_profile, month_plan, post, reel, editor
  scripts/worker.ts  job runner + publisher + daily tasks;  scripts/seed.ts  plans + admin user
video/               Remotion project used by the app to render reels (composition ReelShort)
marketing-videos/    Remotion ad videos made for BrandMint / Quantum Weave AI marketing (not used by the app)
linkedin-lab/        standalone LinkedIn posting test tool
docs/                landing-page integration prompt, knowledge extraction prompts, handoff/
Dockerfile, docker-compose.yml, docker/entrypoint.sh   production image (web + worker)
```

## Current state (17 Dec 2026)

- **Code:** everything is pushed; `main` on GitHub = what's deployed (last app change `3b616be`, 14 Dec).
- **Deployed** on Hostinger VPS 1871828, Docker project `brandmint`, rebuilt 14 Dec 12:5x UTC. App and worker running.
- **Payments are OFF — plans are free** (owner's decision, 14 Dec). `razorpayLive()` is false unless `PAYMENTS_ENABLED=1`
  *and* both Razorpay keys are set. Signup shows "Activate plan and continue", billing renews free, remakes free.
  The server still holds Razorpay **test** keys (`rzp_test_…`), which caused "Authentication failed" before the switch.
- **AI generation is paused** (`GENERATION_PAUSED=1`). Admin can allow AI per client. Free signups get nothing generated
  until this is lifted.
- **Admin login:** `admin@brandmintai.io` + `ADMIN_PASSWORD` from the server env (only used when that admin row was first
  created). The owner was locked out on 14 Dec ("Too many attempts" = in-memory rate limit, cleared by a restart).
  Admin → Team (PR on branch `claude/project-thread-jtgtcw`, not deployed yet) adds/removes admin logins per person;
  removed admins get `role = 'removed'` and are signed out.
- **Meta:** App Review for the posting permissions was **approved** (Dec 2026). Ads (`ads_management`) review not done yet.
- **Repo visibility:** the owner keeps it public during deploys (Hostinger clones it without credentials) and private
  otherwise. It was left **public** after the 14 Dec deploy — the owner must switch it back (this environment can't).

## Hard rules

1. **Never run `drizzle-kit push --force` on the live DB** (it emptied users once). Schema changes go in `migrate()`.
2. **Every redeploy passes the full environment back** (`vps_docker_create` replaces it). `vps_docker_update` and
   `vps_docker_restart` do **not** rebuild from GitHub.
3. **Deploy only with the owner's OK.** The repo must be public while Hostinger builds; switch back to private after.
4. AI costs the owner money (Flow credits / OpenAI / ElevenLabs). Keep generation paused while testing.
5. Ask before sending emails, posting to real accounts, or messaging anyone on the owner's behalf.
6. **No Google Cloud** (no Gemini/Veo/Vertex/Imagen API calls) — owner's decision since 30 Nov / 3 Dec 2026.
7. No secrets in git, in chat, or in docs. Use names, never values.

## Run locally

```bash
cd video && npm install
cd ../web && npm install --ignore-scripts     # Windows: native modules ship prebuilt
cp .env.example .env                           # fill AUTH_SECRET, TOKEN_KEY, AI_GATEWAY_URL, AI_GATEWAY_KEY
npm run db:push && npm run db:seed             # fresh LOCAL db only
npm run dev                                    # http://localhost:3000
npm run worker                                 # second terminal
```
The owner's Windows PC has an older copy in `C:\content-auto\saas` (`run-brandmint.bat`, `start-brandmint.bat`).

## Feature notes (by area)

### Weekly plans + client photos/videos (Dec 2026)
Plans are **weekly** by default (`PLAN_PERIOD=week`; `month` restores monthly). `content_plans.month` holds `2026-W52`
for a week; a week gets its share of the monthly quota (`weeklyShare`), next week is planned from Thursday 7 AM IST.
Clients upload photos/videos at onboarding (brand kit step) and in **Photos & videos** (`/app/brand/assets`,
`/api/assets`, table `brand_assets`, 30 photos + 10 videos). Videos get a 1080x1920 clip (`prepare_asset`, no AI); an AI
vision note per file (`describe_asset`, held while generation is paused). The planner puts `asset_ids` in briefs; posts
then use the client photo instead of an AI image, reels use client photos/videos per scene. Trends for the planner can
be written to kv `trends:<period>` or `trends:latest` (for the n8n trend scan, not built yet).

### Facebook / Instagram publishing
Facebook native scheduling: approved image posts 15 min–28 days ahead become scheduled Page posts (visible in Business
Suite → Scheduled); `publish_jobs` statuses `meta_scheduled`, `fired`, `cancelled`, `schedule_failed`. Instagram and
reels are published by the worker at slot time. Client `/app/schedule` = month calendar + list.

### Managed clients (agency work)
Admin → Clients → "Add a managed client" (no plan, generator never touches it). Connect Page + IG through the Business
Manager system user (`META_SYSTEM_USER_TOKEN`; Page tokens never expire). "Ready-made content": upload images/.mp4s or a
zip (4 MB chunks; `_slideN` = carousel); AI writes captions/hashtags/alt text/Meta ad copy; auto-plan over N days;
admin remakes (image edit/new, replace file, rewrite captions); client logins with a set-password link; clients approve
or request changes. Images are converted to JPEG (Instagram API only takes JPEG).

### 14-day free trial + lead finder
Admin → Clients → "Start a 14-day free trial": managed client with `details.trial`, AI allowed while paused, jobs
`trial_setup` (brand profile → 14 ideas → one post a day as `ready_draft` for team review) and `find_leads`
(OpenAI only; leads wait in `review`; admin approves → client sees `/app/leads`). Daily 09:00 IST: reminders, end of
trial pulls future posts back to drafts. Nothing is ever sent to a lead by the system.

### Images, video, writing
Images + videos via Google Flow through Flow Automator (`FLOW_API_URL` + member key; or Admin → Settings). Falls back to
OpenAI images (`gpt-image-2.6-flare`) via the gateway. Writing via OpenAI through the gateway (`AI_TEXT_MODEL`, default
`gpt-6.1-terra`). Models, prices and replacements for retired models: `src/lib/models.ts`. Voice ElevenLabs
`eleven_v4`, voice Sarah. Knowledge bank: Admin → Knowledge (sections incl. `creative` = QW creative intelligence and
`ads` = Meta Growth), fed into every writing step. Reels: scene images one at a time, voiceover length check.

### Meta ad campaigns (Dec 2026)
Client page → "Meta ad campaigns": ad account (found among the accounts shared with us, `src/lib/adAccounts.ts`), "Draft a campaign with AI" (reuses posts/reels or makes 4:5 Flow
images), edit, send to client (`/app/campaigns`) or mark approved, "Create in Meta (paused)", "Go live" after approval,
daily status/results sync. Token: Admin → Settings "Meta ads token" (system user with `ads_management`, `ads_read`,
`pages_manage_ads`, `business_management`), falls back to `META_SYSTEM_USER_TOKEN`. An approval covers one exact
version (`src/lib/campaignApproval.ts`: plan + ad files + words); any later change drops it and blocks go-live. A changed
budget, date or audience is rebuilt as a new paused campaign in Meta, because the old one keeps its old settings.
Objectives: WhatsApp, calls, traffic, awareness. Client page also has a per-client **Job queue** (hold / run now / cancel).

### Plans (seed.ts)
Starter ₹9,750 · Growth ₹15,870 · Premium ₹24,950 (GST incl.): images + 30 s videos, 1/2/3 Meta campaigns, revision
rounds. Currently free (payments off).

- **Weekly trend scan (n8n).** Workflow "Weekly trend scan" runs Thursday 05:30 IST, reads `GET /api/trends` (header `x-qw-key` = `AI_GATEWAY_KEY`) for the week and client industries, researches trends with OpenAI web search, and posts notes back to `POST /api/trends`. The planner adds the client's industry notes plus general notes to the plan prompt (`src/lib/trends.ts`).
- **Campaign drafts from the research.** `draftCampaign` (`src/lib/campaigns.ts`) gives the AI the ways of opening an ad that similar businesses use (`src/lib/adIdeas.ts`), as our own descriptions; competitors' texts are never sent to it. Every ad is then checked with fixed rules: no six words in a row from a competitor's ad, no competitor's name, and no number, offer, deadline or guarantee that isn't in the client's details. Ads that fail get one rewrite, then are left out. Each ad stores a plain reason (`campaign_ads.why`) that the team and the client see. "Switch on automatic drafts" in the Meta ad campaigns box (kv `auto_campaign_drafts`, off by default) drafts the first campaign of every paying client with research and no campaign, daily at 08:00 IST, never while generation is paused. Sending to the client, creating in Meta and Go live stay clicks. Checks: `npx tsx scripts/test-campaign-drafts.mts`. Not built yet: fresh ads each week for a running campaign.
- **WhatsApp number in Meta ads.** Meta gets the client's number with its country code, digits only (`src/lib/whatsappNumber.ts`; a 10-digit Indian number gets 91). A campaign isn't created when the number is missing or unclear, or when an ad shows a number that isn't the client's; it never falls back to the Page's default number. If Meta says the number isn't linked, the error says what to do, using the numbers Meta shows for the Page. A retry finishes the same campaign, and the client's approval stays valid. Checks: `npx tsx scripts/test-whatsapp-number.mts`.
- **Meta's limits.** `src/lib/metaLimits.ts` checks a campaign before the client is asked to approve it: city radius 17 to 80 km, ages, dates, phone, website, ad text; cities are looked up in Meta (an unknown place stops the campaign instead of targeting all of India). Creating in Meta checks again and never changes an approved plan. Advantage+ audience is on only for ages Meta allows with it (from 18-25 up to 65); other ages are used exactly, with it off. Checks: `npx tsx scripts/test-meta-limits.mts`.
- **Weekly competitor ads (n8n).** Workflow "BrandMint weekly competitor ads" runs Wednesday 22:00 and 22:30 IST (off until the owner switches it on; Collect now needs it on too). It reads `GET /api/research` (header `x-qw-key`) for the searches due this week, runs them on SearchApi (key in the n8n credential "SearchApi") and posts each answer to `POST /api/research`. The app stores the ads and scores the hooks with fixed rules, no AI (`src/lib/research.ts`, `src/lib/adHooks.ts`). The team sets a client's niche and which businesses count in Admin → client → Market research; only niches with "Collect every week" on are searched. **Collect now** in the same box starts one niche's due searches right away: the app calls the workflow's webhook (`brandmint-competitor-ads`, next to `AI_GATEWAY_URL`, same key), and n8n reads `GET /api/research?run=<id>`. Runs and the searches left (SearchApi's own count) are tracked in `src/lib/researchRun.ts`, so nothing is searched twice in a week. Clients see `/app/research` once there are ads. The box shows one next step at a time and pre-ticks likely rivals (`src/lib/rivals.ts`: their ads must mention what the client sells); the plain summary comes from fixed rules in `src/lib/researchPlain.ts`. It never changes posts or running campaigns. Limits: `RESEARCH_MAX_SEARCHES` (25 a run), `RESEARCH_COMPETITORS_PER_NICHE` (8). An ad counts as stopped only when a competitor's full list (up to 30 ads) no longer has it.
