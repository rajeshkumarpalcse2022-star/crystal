# Technical notes — Crystal People (Lite)

One-page reference for the architecture, data flow and security model.

## 1. Architecture

```
Browser (RSC + client components)
   │  fetch / cookie
   ▼
src/middleware.ts ────────────── signature check + role gate for every route
   ▼
App Router pages (server) ────── require role again, render AppShell
API route handlers ───────────── require role again, validate, call data layer
   │
   ├── src/lib/reviews.ts ──► Supabase PostgREST  (table: reviews)
   └── src/lib/gemini.ts  ──► Google Gemini API  or  OpenRouter chat completions
```

- **Framework:** Next.js 14 App Router, TypeScript strict, Tailwind CSS.
- **No Supabase client SDK** — `src/lib/supabase.ts` is a ~40-line `fetch` wrapper over the
  PostgREST API using `SUPABASE_SECRET_KEY`. One less dependency, identical behaviour, and
  the secret never leaves the server.
- **Pages are dynamic** (`export const dynamic = "force-dynamic"`) so nothing is cached
  across users; middleware runs on every request.

## 2. Authentication & sessions

- Directory is hardcoded in `src/lib/users.ts`: 1 manager (`MGR-01`) + 20 employees
  (`EMP-01`…`EMP-20`), shared demo password. Not a production IdP — swap `findUserByLogin`
  for a real provider to upgrade.
- `POST /api/auth/login` validates on the server (constant-time compare + 400 ms delay on
  failure) and sets `cp_session`:
  `base64url(payload) . base64url(HMAC-SHA256(payload, SESSION_SECRET))`
  with `httpOnly`, `SameSite=Lax`, `Secure` in production, 7-day `maxAge`.
- Payload = `{ sub, role, exp }`. Verification uses Web Crypto so the same code runs in
  middleware (Edge) and route handlers (Node). Constant-time signature compare, expiry
  checked, user re-resolved from the hardcoded directory (a stale/forged role cannot stick).
- `POST /api/auth/logout` clears the cookie.

## 3. Route protection (defence in depth)

| Layer | What it does |
| --- | --- |
| `src/middleware.ts` | Verifies signature; 401 JSON for APIs, redirect to `/login` for pages; redirects cross-role access (`/employee` → manager, `/manager` → employee); `/login` bounces signed-in users to their home |
| Pages (`/manager`, `/employee`) | `getUser()` + explicit role check before render |
| API handlers | `requireRole("manager" \| "employee")` → 403 otherwise |

Employee reads are scoped by construction: `/api/me/reviews` uses `session.sub` only and
ignores any client-supplied id.

## 4. Data model

Table `reviews(id, employee_id, month 'YYYY-MM', output_quality, attendance, teamwork,
comment, created_at)` with `unique(employee_id, month)`.

- Save = `POST /reviews?on_conflict=employee_id,month` with
  `Prefer: resolution=merge-duplicates, return=representation` → create **and** edit share
  one endpoint (`POST` or `PUT` `/api/reviews`).
- Reads: all rows for a month (manager), one employee's rows ordered `month.desc`
  (employee timeline).
- Table bootstrap: `npm run db:create-table` connects to `db.<ref>.supabase.co:5432` with
  `SUPABASE_DB_PASSWORD` (setup-only secret, safe to delete from `.env.local` afterwards),
  runs the DDL, enables RLS and grants `service_role`. RLS stays on with no policies — only
  the server-side service key can touch the data.
- Validation (`src/lib/validation.ts`): month regex `^\d{4}-(0[1-9]|1[0-2])$`, integer scores
  1–5, comment 5–1000 chars after trim; employee id must exist in the directory.

## 5. API surface

| Method | Path | Role | Purpose |
| --- | --- | --- | --- |
| POST | `/api/auth/login` | public | validate credentials, set cookie |
| POST | `/api/auth/logout` | any | clear cookie |
| GET | `/api/manager/employees?month=YYYY-MM` | manager | employees + review for month + counts |
| POST/PUT | `/api/reviews` | manager | create / update a review (upsert) |
| GET | `/api/me/reviews` | employee | own reviews, newest first |
| POST | `/api/ai/coach` | manager | Gemini feedback check |

Errors are `{ error: string }` with 400/401/403/404/502/503; the UI maps them to inline
banners.

## 6. AI feedback coach

- `src/lib/gemini.ts` exposes one entry point, `coachFeedback()`, with two providers:
  **Google Gemini** (`GEMINI_API_KEY`, `responseMimeType: application/json` +
  `responseSchema`) when configured, otherwise **OpenRouter**
  (`OPENROUTER_API_KEY`, `POST /api/v1/chat/completions`, default model
  `z-ai/glm-5.3:free`). Placeholder values from `.env.example` are treated as unset.
- Shared prompt rules: analyse the **comment only**; categories
  `vague | biased | harsh | inconsistent`; never alter scores, never invent facts, never ask
  for names. Only `{scores, comment}` are sent — no employee id, name, month or email.
- Response contract: `{ issues: [{type, severity, message}], improved_comment }`. Parsing is
  defensive (code fences stripped, first-`{`-to-last-`}` fallback, severity/type normalised,
  max 8 issues).
- Timeouts: 20 s (Gemini) / 25 s (OpenRouter). Failure → `503 { error }` → the form shows an
  amber notice and **submission is unaffected** (submit is a separate request to
  `/api/reviews`).
- The suggestion is client-side only until the manager presses *Use this comment* and then
  *Submit/Update* — nothing is persisted by the AI call.

## 7. UI

- Navy (`navy-900` #0f2543) + orange (`brand-500` #f97316) on `surface` #f5f7fb; card
  surfaces, 12-column responsive grids, mobile nav bar below 640 px, works from 360 px.
- Accessibility: every input has a `<label>`, score groups use `radiogroup`/native radios
  (screen-reader friendly), `role="alert"` for errors, `role="status"` for confirmations,
  visible focus rings, chart exposed via `role="img"` + text summary.
- Trend chart is a hand-rolled SVG (no chart library): monthly average of the three scores.

## 8. Security checklist

- Secrets only in `.env.local` (git-ignored; `.env.example` committed without values) and
  read via `process.env` in server code only — no `NEXT_PUBLIC_*` secrets.
- Cookie `httpOnly` (JS cannot read it) + `SameSite=Lax` (CSRF-resistant for state changes)
  + `Secure` in production + HMAC signature (tamper-proof) + expiry.
- Server-side validation on every write; role checks duplicated in middleware, pages and
  handlers; employee queries scoped to the session id.
- AI never receives identifiers; AI failure degrades gracefully.

## 9. Known trade-offs

- Hardcoded users and a shared password are demo conveniences — replace with a real IdP for
  production.
- `service_role` key bypasses RLS: acceptable for this server-only design, but if a browser
  client is ever added, switch to the anon key + RLS policies.
- One review per employee per month (DB constraint) — history grows by 20 rows/month.
