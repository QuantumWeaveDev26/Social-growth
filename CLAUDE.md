# Notes for Claude Code

- Read `HANDOFF.md`, then `docs/handoff/` before changing anything.
- This repo is **public**: never commit secrets; env values live in the Hostinger Docker project `brandmint` (VPS 1871828).
- Live DB: never `drizzle-kit push --force`; add schema changes to `migrate()` in `web/src/db/index.ts`.
- Deploy only with the owner's OK, using `vps_docker_create` with the full existing environment (see docs/handoff/02).
- No Google Cloud APIs. Images/videos via Flow Automator, text + leads via OpenAI through the n8n gateway.
- Type-check before committing: `cd web && npx tsc --noEmit -p .`
- Owner (Naveen) wants short, direct answers and one result to check before the rest.
