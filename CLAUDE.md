# dev-dashboard

Personal dashboard for tracking dev projects — low-friction idea preservation disguised as a status board.

<intent>
Objective: A personal dashboard to track dev projects — status, notes — in one place.
Outcomes:
- All active projects visible at a glance with status badges
- Can add/update projects through the UI
- Quick note capture (280 chars) on any project
- Deploys to VPS2 as Docker container behind Caddy
</intent>

<stack>
- runtime: Node.js 20+
- framework: SvelteKit (Svelte 5, runes mode)
- database: SQLite (better-sqlite3)
- styling: Tailwind CSS v4 (@tailwindcss/vite)
- adapter: @sveltejs/adapter-node
- deploy: Docker container on VPS2 behind Caddy
</stack>

<commands>
- `npm run dev` — start dev server
- `npm run build` — production build to `build/`
- `npm start` — run production build (`node build`)
- `npm run check` — TypeScript check
- `docker compose up --build` — build and run in container
</commands>

<gotchas>
- Auth token is `BEARER_TOKEN` env var. Set in `.env` for dev, in docker-compose for production.
- SQLite DB path defaults to `dev-dashboard.db` in project root. Set `DB_PATH` env var to change.
- In Docker, DB is at `/app/data/dev-dashboard.db` via bind mount (`./data:/app/data`).
- Status cycle: spark → active → parked → spark. Dead is a separate deliberate action (kill).
- `last_touched_at` only updates when a note is added, not on status changes.
- Dismiss = hard delete (CASCADE). Dead status is the "are you sure?" buffer.
</gotchas>

<references>
- `.docs/brief.yaml` — complete feature spec
- `data-platform-handoff.json` — database design, API contract, rationale
- `db/migrations/001_initial.sql` — Postgres upgrade path (archived, not active)
</references>
