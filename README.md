# Crystal People (Lite)

A monthly performance check-in tool for a team of 20 employees. Managers score three
dimensions (output quality, attendance, teamwork) with a comment; employees see their own
timeline, scores and trend. An optional AI feedback coach (Google Gemini) reviews the
comment for vague, biased, harsh or score-inconsistent wording.

**Stack:** Next.js 14 (App Router) · TypeScript · Tailwind CSS · Supabase (PostgREST) ·
AI feedback coach via Google Gemini **or** OpenRouter · Vercel-ready

---

## 1. Setup

```bash
npm install
cp .env.example .env.local   # then fill in your values
```

Fill `.env.local` (copy values from [`.env.example`](.env.example)):

| Key | Where to get it |
| --- | --- |
| `SUPABASE_URL` | Supabase project → Settings → API → Project URL |
| `SUPABASE_SECRET_KEY` | Supabase → Settings → API → `service_role` secret |
| `GEMINI_API_KEY` | Google AI Studio → API keys (free tier) — optional |
| `GEMINI_MODEL` | e.g. `gemini-2.0-flash` (default if omitted) |
| `OPENROUTER_API_KEY` | openrouter.ai → Keys — used when no Gemini key is set |
| `OPENROUTER_MODEL` | e.g. `z-ai/glm-5.3:free` (free tier, default) |
| `SESSION_SECRET` | Any long random string, e.g. `openssl rand -hex 32` |

AI provider order: **Gemini** if `GEMINI_API_KEY` is set, otherwise **OpenRouter**.
Neither is required — without a key the coach shows a friendly notice and review
submission still works.

The `reviews` table must already exist. If it does not, create it with the direct
Postgres connection (needs `SUPABASE_DB_PASSWORD` in `.env.local` — the database password
from Supabase → Settings → Database):

```bash
npm run db:create-table   # creates the table, enables RLS, grants service_role
```

Or run this once in the SQL Editor:

```sql
create table if not exists reviews (
  id            text primary key default gen_random_uuid()::text,
  employee_id   text not null,
  month         text not null,                -- 'YYYY-MM'
  output_quality int not null check (output_quality between 1 and 5),
  attendance    int not null check (attendance between 1 and 5),
  teamwork      int not null check (teamwork between 1 and 5),
  comment       text not null,
  created_at    timestamptz not null default now(),
  unique (employee_id, month)
);
alter table reviews enable row level security;
grant select, insert, update, delete on public.reviews to service_role;
```

Then run and seed:

```bash
npm run dev        # http://localhost:3000
npm run seed       # 3 months of sample reviews (re-runnable)
```

## 2. Demo logins

Every account uses the password **`demo1234`**.

| Role | Email | Lands on |
| --- | --- | --- |
| Manager | `vikram.shetty@crystal.in` | `/manager` — team list, search, review form |
| Employee | `priya.nair@crystal.in` | `/employee` — own timeline + trend |
| Employee | `aarav.sharma@crystal.in` | `/employee` |
| Employee | `tanvi.malhotra@crystal.in` | `/employee` (no reviews yet → empty state) |

All 21 accounts: `src/lib/users.ts` (1 manager + 20 employees, Indian names).
Employee ids are `EMP-01` … `EMP-20`, manager id is `MGR-01`.

## 3. Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Dev server |
| `npm run build` | Production build (type-check + lint) |
| `npm run start` | Serve the production build |
| `npm run lint` | ESLint |
| `npm run db:create-table` | One-time: create the `reviews` table (direct Postgres) |
| `npm run seed` | Upsert sample reviews for the last 3 months (idempotent) |
| `npm run test:e2e` | Full browser E2E — 59 checks (Chrome, needs the app running) |

## 4. Features

- **Hardcoded directory + signed sessions** — email/password validated on the server;
  session is an HMAC-signed `httpOnly`, `SameSite=Lax` cookie (7-day expiry).
- **Role protection** — `src/middleware.ts` gates every page and API route, and each page /
  route handler re-checks the role server-side. Employees can only read their own reviews
  (`/api/me/reviews` always uses the session's id, never a query parameter).
- **Manager dashboard** — month picker, employee list with live search, Reviewed/Pending
  status, create/edit review form with 1–5 scores, comment validation, loading/success/error
  states.
- **Employee dashboard** — newest-first timeline, per-dimension score pills, SVG trend chart
  of monthly averages, latest average score, friendly empty state.
- **AI feedback coach** — "Check my feedback" sends only the three scores and the comment to
  the AI (Gemini or OpenRouter — no names, ids or months). Returns `{ issues[],
  improved_comment }`; the manager can apply or ignore the rewrite. Scores are never changed
  by the AI. If the AI fails or no key is set, the form still submits normally.
- **Responsive** — mobile-first, works from 360 px, accessible labels, focus rings and
  WCAG-friendly navy/orange contrast.

## 5. Testing

```bash
npm run build && npm run lint   # types + lint
npm run test:e2e                # real-browser end-to-end suite (app must be running)
```

`scripts/e2e.mjs` drives Chrome through every flow: login (right/wrong password), route
protection, cookie flags, search, month switching, form validation, score radios, AI coach
(+ "Use this comment"), create/edit review, status badges, employee timeline, empty state,
360 px mobile layout, and API-level role/validation checks.

## 6. Deploy (Vercel)

1. Push the repo to GitHub and import it in Vercel.
2. Add the environment variables from `.env.example` (Production + Preview) — the two AI keys
   are optional, the rest are required.
3. Deploy — no build-time env is required; everything is read at runtime on the server.
4. Run `npm run seed` once from your machine against the production Supabase keys.

## 7. Docs

- [`TECHNICAL.md`](TECHNICAL.md) — architecture, API surface, security model (one page).
