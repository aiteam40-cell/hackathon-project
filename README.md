# RESQ — Emergency Response Coordination Platform

AI-assisted incident intake, prioritisation, duplicate detection, dispatch and volunteer coordination. Next.js (App Router) + TypeScript + Tailwind v4.

```bash
npm install
npm run dev     # http://localhost:3000  — works with zero configuration (DEMO MODE, Bengaluru)
```

## Demo mode (default)
- Data lives in a server-side store seeded from `lib/server/seed.ts` (≥15 live incidents, 70 historical, 16 resources, 16 volunteers) and persisted to `data/demo-db.json`. Seeded records are tagged **DEMO DATA**. Admin → Settings → *Reset demo data*.
- Sign in at `/login` with a role: Administrator, Dispatcher, Responder, Volunteer. Public pages: `/report`, `/track`, `/volunteer/register`.
- Responder movement on the map is **simulated**. No real emergency service is ever contacted.

## Feature map
- **Command dashboard** – live map (clusters, heatmap), 8 live metrics, critical-alerts panel, activity feed, response-time analytics.
- **AI incident intelligence** – P0–P3 severity with confidence and reasoning, duplicate detection, missing-information questions, recommended response-team types, category cross-check. Rule-based fallback; Claude when `ANTHROPIC_API_KEY` is set. **AI never dispatches, merges or reclassifies** – P0 dispatch requires an explicit, audited human confirmation (enforced on the server).
- **Smart dispatch** – ranked response units *and* skill-matched volunteers (area-level locations only), assignment confirmation, restricted-risk tasks limited to verified volunteers.
- **Incident management** – unique IDs, severity, verification status (unverified / verified / disputed), timeline, notes, search + filters (including verification and escalated).
- **Escalation** – unassigned P0 (5 min), P1 (15 min), P2 (45 min) incidents raise an alert, timeline event and audit entry. Alert only; never auto-dispatch.
- **Citizen reporting** – works offline: drafts autosave on-device, reports made offline are queued and sent automatically on reconnect. Five UI languages; the report language is stored.
- **Admin** – audit-log viewer/export, user roles, resource add/edit, settings. Staff default to the deep-navy theme; the public site is light. Toggle anywhere.

## Configuration (`.env.local`, see `.env.example`)
| Variable | Effect |
|---|---|
| `ANTHROPIC_API_KEY` | Enables Claude analysis (server-side only, structured JSON, Zod-validated). Without it a transparent rule-based engine is used. |
| `RESQ_SESSION_SECRET` | Signing secret for session cookies. Set in production. |
| `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Enables Supabase Auth sign-in and the live **Supplies** page. Run `supabase/migrations/0001–0003` then `supabase/seed_supplies.sql` in the SQL editor. Publishable key only — no secret key is used anywhere. |

## Architecture
- `app/api/**` — route handlers wrapped by `route()` (`lib/server/http.ts`): server-side auth + role checks, Zod validation, uniform errors.
- `lib/server/services.ts` — all mutations; each writes timeline + audit log and emits a realtime event.
- `app/api/stream` — Server-Sent Events; the client (`lib/client/ops.tsx`) reconnects, dedupes by version and falls back to 8s polling.
- `lib/ai/*` — rules engine, duplicate scoring, resource recommendation, Claude client. AI never mutates data; merges and dispatch need a human.
- `supabase/migrations` — PostgreSQL schema (15 tables), indexes, constraints, PostGIS, RLS and storage bucket.

**Honest scope note:** the running app reads/writes the built-in demo store. The Supabase schema/RLS are complete and ready, but a Postgres repository adapter for the services layer is not wired in yet.

## Supabase: supplies, inventory & accounts

- **Tables** (`0003_supplies.sql`): `supply_categories`, `products`, `stock_locations`, `inventory_batches` (quantity + **expiry date per batch**), `supply_orders` + `supply_order_items`; users are `profiles` (auto-created for each new Supabase Auth user by the `on_auth_user_created` trigger).
- **RLS**: any active user reads the catalogue; quantities/expiry are responder+; only dispatchers/admins change stock; orders are visible to their requester and to dispatchers; requesters can only cancel their own pending orders; nobody but an admin can change a role (trigger-enforced).
- **Dispatch** uses `dispatch_supply_order()` — atomic, first-expiry-first-out, never ships expired stock.
- **Frontend**: `/supplies` reads through the browser client *as the signed-in user* (RLS applies) and updates via Realtime. `proxy.ts` refreshes the Supabase session; `/api/auth/supabase` bridges a verified Supabase user into the RESQ session. Demo accounts keep working unchanged.
- **Make someone staff**: in the SQL editor, `update profiles set role = 'dispatcher' where email = 'person@example.com';` (run as the project owner).
