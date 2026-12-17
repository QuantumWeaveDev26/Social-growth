# Timeline (Oct → Dec 2026)

Commit hashes refer to `main`. Dates are IST.

## Before Oct 2026: the idea
- Started as a personal content system for Naveen's own pages (AI Full Stack Lab): a 100-day content plan from a ChatGPT
  project ("100 Post AI Marketing Content System"), the first 100 posts already published, n8n + ElevenLabs for voice.
- Goal grew into a SaaS: customers buy a plan, connect Facebook/Instagram, give business details, get auto-generated
  posts and reels, approve or reject each (reject = regenerate), approved items get scheduled. Branded **BrandMint AI**.

## 31 Oct: go-live prep
- Facebook native scheduling (scheduled Page posts with attached photo), client Schedule page (calendar + list).
- Plans matched the website at the time (Stay Active / Reach More Customers); Admin rebuilt (Overview, Clients, Live
  activity, Failed jobs); Terms + refund pages.

## 3–5 Nov: domain, Meta, payments, knowledge
- `app.brandmintai.io` live; old sslip address redirects. Email via n8n SMTP credential "BrandMint SMTP".
- Meta business verified, app published, App Review submitted for 6 permissions (reviewer login reviewer@brandmintai.io,
  sample client "Chai Corner"). Per-client "Allow AI while paused" switch.
- Razorpay monthly auto-pay + paid remakes built (`2134cc2`) — later switched off (14 Dec).
- Knowledge bank (Admin → Knowledge, stored in DB, never in git); richer signup (industry, contact routes, style, 10
  languages); business details page; remake notes remembered.
- Responsive layout; 60 MB upload limit; LinkedIn Lab (separate test tool) + Creator Study (learn patterns from a
  creator's posts into a LinkedIn playbook).
- New plans (`7e33c28`): Starter ₹9,750 / Growth ₹15,870 / Premium ₹24,950 (GST incl.) with images, 30 s videos and
  1/2/3 Meta campaigns; 4:5 ad images.

## 11–12 Nov: Google-only AI phase (later reversed)
- Gemini writer, Gemini/Imagen images, Veo 3.1 reels, video-edit tools. All Google Cloud code was **removed on 3 Dec**.

## 20–21 Nov: managed clients
- Business Manager connect via system user (no Facebook Login / App Review needed for agency clients).
- Ready-made content: upload/zip, carousels, AI captions + Meta ad copy, auto-plan over N days, client logins,
  admin remakes, approval flow. Clients served this way: ATB Tennis Academy (Yelahanka, Bengaluru), BriskFit (fitness).

## 30 Nov: 14-day free trial + lead finder
- Trial for prospects the CEO meets: 14 AI image posts + first 3–4 qualified leads. Lead finder is **OpenAI only**.

## 3 Dec: Flow instead of Google Cloud
- Images + videos through Google Flow via the team's Flow Automator server (repo `QuantumWeaveDev26/flow-automator`);
  writing via OpenAI through the n8n gateway; Admin → Settings for Flow/OpenAI keys (encrypted).
- Knowledge sections `creative` (QW creative intelligence) and `ads` (Meta Growth).

## 9 Dec: reels hardening + Meta ad campaigns
- Reels: one scene image at a time, voiceover length check, gpt-image-1 fallback.
- Meta ad campaigns end to end (`e2176e9`): AI draft → client approval → created paused in the client's ad account →
  go live → daily sync. Meta ads token in Settings. Per-client job queue.
- Meta: a team member (Vishak) was added to the Vision Impact business portfolio and made Administrator of the
  BrandMint AI app, so the app and client assets can be managed from one place. See 03-meta-setup.md.
- Content jobs for "custom teamwear" (January) were put on hold by the owner; a Flow reel test was also pending.

## 10–14 Dec: Meta App Review approved; marketing videos
- App Review for posting permissions **approved**, so customers can connect their own Pages.
- A batch of marketing videos was made in Remotion for BrandMint / Quantum Weave AI (see 06-marketing-videos.md).

## 14 Dec: payments off, admin lockout
- Owner hit "Authentication failed" on "Set up auto-pay and continue" (server had Razorpay **test** keys) and asked to
  remove Razorpay and make plans free. Change `3b616be`: payments off unless `PAYMENTS_ENABLED=1`; all "demo" wording
  removed. Deployed via `vps_docker_create` (full env passed back unchanged).
- Owner was locked out of `/login` (rate limit); app restarted to clear it. Admin credentials = server env.

## 17 Dec: handoff
- Everything pushed; these notes + `marketing-videos/` + `web/.env.example` added so work continues in Claude Code.
