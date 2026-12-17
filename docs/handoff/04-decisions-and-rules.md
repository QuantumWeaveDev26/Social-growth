# Decisions, rules and working style

## Owner decisions (in force)
- **No Google Cloud at all** (no Gemini / Veo / Vertex / Imagen API calls) since 30 Nov–3 Dec 2026. Images and videos go
  through Google Flow (Flow Automator, using the owner's Google AI Ultra plan); writing and leads use OpenAI.
- **Plans are free for now** (14 Dec 2026). Razorpay stays in the code but is off unless `PAYMENTS_ENABLED=1`.
  (Earlier plan: monthly auto-pay, 3 free remakes a month then ₹199 post / ₹399 reel.)
- **Deploy only with the owner's approval.** Repo public only while deploying, private afterwards.
- **Keys never in chat, git or docs.** The owner enters secrets in hPanel or Admin → Settings himself.
- Keep **AI generation paused** while testing; allow it per client from Admin.
- Clients get logins to see their calendar; **admin keeps full control of edits**; clients request changes and approve.
- Campaigns are created as **drafts/paused** and only go live after client approval, visible to admin per client.
- Lead finder: OpenAI only, quality over quantity, only published business contacts, never sends anything to a lead.
- The marketing site (brandmintai.io/meta-growth) stays separate from the app for now
  (`docs/landing-page-integration.md` when it's time).
- LinkedIn automation: build and prove it separately (LinkedIn Lab) before merging into the main app.

## Content standard (applies to everything the system writes or edits)
- Structure: **problem → solution → outcome → one CTA**.
- Prefer the owner's real photos/videos over AI where available.
- Natural **Indian English** voiceover, female voice, ElevenLabs v4 (voice Sarah `EXAVITQu4vr4xnSDxMaL`).
- Real-sounding music; no game-like sounds or fake "hit" animations.
- Lead ads end with **"click the link below"** to WhatsApp (click-to-WhatsApp with a pre-filled message), not the website.
- Hooks should speak to founder / business-owner psychology (quality leads over volume).
- Knowledge bank (Admin → Knowledge) is read before every generation; the owner extracts it from his custom GPTs
  (`docs/knowledge-extraction-prompts.md`).

## Hard technical rules
1. Never `drizzle-kit push --force` on the live DB; additive `migrate()` only.
2. Every redeploy passes the full env back (see 02-infrastructure-and-deploy.md).
3. Ask before sending emails, posting to real accounts, or messaging anyone for the owner.

## How Naveen likes to work
- Short, direct answers; ready-to-use steps with exact links; Indian context (INR, IST, GST-inclusive prices).
- Works fast; dislikes long waits without updates. Wants to see one result first, then the rest ("give 1 video first").
- Video renders: prefers running them on his own 6-core Windows laptop; prepare a ready-to-run project/script.
- Company names: BrandMint AI (product), **Quantum Weave AI** (brand used on recent marketing, "QW"); parent
  companies mentioned: Solution Wagon, IQwing EduInfotech. Calendly for demos: https://calendly.com/team-brandmint/
