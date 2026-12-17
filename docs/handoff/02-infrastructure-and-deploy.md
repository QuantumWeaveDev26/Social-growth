# Infrastructure and deploy

## Where things run
| Thing | Where |
|---|---|
| App (web + worker) | Hostinger **VPS id 1871828** (`srv1871828.hstgr.cloud`, 76.13.217.50, KVM 2, Ubuntu 24.04 with n8n), Docker Manager project **`brandmint`** |
| Database + media | Docker volume `brandmint-data` → `/data` (`brandmint.db` SQLite, `storage/`, `backups/` 7 nightly, `pre-start-backup.db` on every start) |
| HTTPS / routing | the n8n Traefik container (network `n8n_default`, cert resolver `mytlschallenge`), host = `APP_HOST` |
| AI gateway | n8n https://n8n.srv1871828.hstgr.cloud, workflow `R7fBOgeK8Ppb89WY` "Content Asset API", `POST /webhook/asset-api`, header `x-qw-key` = `AI_GATEWAY_KEY`. Types: `image`, `tts`, `voices`, `chat`, `email` |
| Images/videos | Flow Automator https://flow-automator-dell.agentarjun.tech (`/mcp`, tools `flow_generate` + `flow_job`) |
| DNS for brandmintai.io | the owner's **other** Hostinger account (not the one that holds the VPS) |

Other projects run on the same VPS (n8n and more): don't touch them.

The Hostinger account that owns the VPS is **not** the one that holds the brandmintai.io website. If the Hostinger
connector shows no VPS, it is signed in to the wrong account.

## Environment variables (names only)
`APP_HOST`, `LEGACY_HOST`, `AUTH_SECRET`, `TOKEN_KEY`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `AI_GATEWAY_URL`, `AI_GATEWAY_KEY`,
`AI_TEXT_MODEL`, `AI_PLAN_MODEL`, `AI_IMAGE_MODEL`, `TTS_VOICE_ID`, `TTS_MODEL`, `WORKER_CONCURRENCY`, `GENERATION_PAUSED`,
`PAYMENTS_ENABLED`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `META_APP_ID`, `META_APP_SECRET`,
`META_GRAPH_VERSION`, `META_LOGIN_CONFIG_ID`, `META_SYSTEM_USER_TOKEN`, `INSTAGRAM_APP_ID`, `INSTAGRAM_APP_SECRET`,
`FLOW_API_URL`, `FLOW_API_KEY`, `REEL_VIDEO`, `REEL_MUSIC_DIR` (optional folder of music beds for reels), `REEL_EDIT_STYLE` (optional default reel edit style, see 07), `PLAN_PERIOD` (`week` default, or `month`), `IMAGE_ENGINE`, `OPENAI_API_KEY`, `LEADS_OPENAI_MODEL`.
See `web/.env.example`. Flow and OpenAI keys can also be entered in Admin → Settings (encrypted in the DB, they win
over env). As of 14 Dec the server env has **no** `FLOW_API_KEY`/`OPENAI_API_KEY` (they're in Admin → Settings if set),
`GENERATION_PAUSED=1`, Razorpay **test** keys, and no `PAYMENTS_ENABLED`.

## Deploy (exact procedure)
1. Get the owner's OK. Push to `main`.
2. The repo must be **public** while Hostinger clones it (`build.context` is the GitHub URL). Owner flips it.
3. Hostinger API `vps_docker_get` (vm 1871828, project `brandmint`) → copy its `environment` string **unchanged**.
4. `vps_docker_create` with `project_name: brandmint`,
   `content: https://raw.githubusercontent.com/QuantumWeaveDev26/Social-growth/main/docker-compose.yml`,
   `environment:` the string from step 3 plus your edits. (This replaces the whole env: anything missing is lost.)
5. Poll `vps_actions_get` / `vps_docker_containers`; build ≈ 3–6 min. Check `vps_docker_logs`
   ("plans seeded", "Ready", "worker started").
6. Owner switches the repo back to **private** (this Claude environment is not allowed to change repo settings).

Gotchas:
- `vps_docker_update` only pulls images (no rebuild); `vps_docker_restart` just restarts. Neither ships new code.
- Never print env values in chat or docs. Reading them via `vps_docker_get` puts them in your context: don't echo.
- A restart clears the in-memory login rate limit ("Too many attempts").
- `scripts/seed.ts` creates the admin only if `ADMIN_EMAIL` doesn't exist yet; changing `ADMIN_PASSWORD` later does nothing.
- Zip uploads go in 4 MB chunks because the proxy cuts requests over ~60 s.

## Useful one-offs
- Temporary n8n workflows were used to reach ElevenLabs/OpenAI credentials without exposing keys (webhook with a random
  path → HTTP Request using the stored n8n credential), then **archived**. Credential "OpenAI account" in n8n holds an
  invalid key (looks like a non-OpenAI key); "OpenAI account 2" was not used without the owner's OK.
