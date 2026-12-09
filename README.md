<div align="center">

# 🎯 PMS Pro

This is the small part of the actual project

**Performance, goals and probation in one place, for employees, managers and HR, with an AI helper that drafts reviews from real records.**

[![CI](https://github.com/Nushra-khan/PMS_project/actions/workflows/ci.yml/badge.svg)](https://github.com/Nushra-khan/PMS_project/actions/workflows/ci.yml)
![Next.js](https://img.shields.io/badge/Next.js-14-000000?logo=nextdotjs)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-Auth%20%2B%20Postgres-3ECF8E?logo=supabase&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind-3-06B6D4?logo=tailwindcss&logoColor=white)
![Row-level security](https://img.shields.io/badge/security-RLS%20ready-8A2BE2)
![AI review helper](https://img.shields.io/badge/AI-RAG%20with%20pgvector-FF6F00)

[Features](#-features) · [Quick start](#-quick-start) · [Configuration](#-configuration) · [AI review helper](#-ai-review-helper) · [Security](#-security) · [Testing](#-testing) · [Troubleshooting](#-troubleshooting)

</div>

---
---
## ✨ Features

| | Feature | What it does |
|---|---|---|
| 🧭 | **Role-aware dashboards** | Employees, managers and Admin (HR) each get their own view of goals, reviews, probation and notifications. |
| 🎯 | **Goals with roll-up** | Draft, submit, approve, update and archive goals. Company → team → individual goals roll their weighted progress upward. |
| ⏱️ | **Approval escalations** | Goals pending approval escalate to Admin after the configured number of business days. |
| 🌱 | **Probation tracking** | Day 30 / 60 / 80 checkpoints with paired employee and manager feedback. Deadlines skip weekends and recorded leave. |
| 🤖 | **AI review drafts** | Managers get a cited first draft of a review, built from the employee's goals, updates, feedback and past reviews. Runs free on your own machine with Ollama, or on Gemini. |
| 📝 | **Review cycles** | Bi-annual and quarterly cycles are scheduled, opened and enrolled automatically, with reminders on the 5th, 15th and 22nd day and Admin escalation. Self reviews, manager reviews, discussions and final ratings. |
| 👥 | **People admin** | Admin grants roles, sets managers, teams and review tracks, and deactivates leavers. |
| 📈 | **Trends** | Six-month charts of feedback scores and flags, plus a My performance / My team switch for managers. |
| 🚩 | **Feedback flags** | Low scores, blank answers and negative language raise flags automatically. Flags with no Admin action in 7 days escalate to the secondary Admin. |
| 📊 | **Reports and CSV export** | Goals, reviews, probation, flags and audit data, scoped to what each role may see. Exports are safe from spreadsheet formula injection. |
| 🔔 | **Notifications** | In-app notices plus email through Resend or any SMTP server, delivered by an hourly worker. |
| 🧾 | **Audit trail** | Every workflow action is logged with who did it and when. |

## 🏗️ How it fits together

```mermaid
flowchart LR
  U[Browser] -->|Supabase Auth session| N[Next.js 14 App Router]
  N -->|server components and actions| D[lib/db]
  D -->|pg pool, as the signed-in user when RLS is on| P[(Supabase Postgres)]
  C[Vercel Cron, hourly] --> A[/api/cron/automation/]
  A -->|system role| P
  A --> E[Resend or SMTP]
  N -->|Draft with AI| R[lib/rag]
  R -->|rank records with pgvector| P
  R --> L[Ollama on this machine, or Gemini]
```

- **Pages and server actions** call `lib/db/*`, which talks to Postgres directly through `pg`.
- **Automation** (probation reminders, review cycles and reminders, goal and flag escalations, email delivery) runs from `/api/cron/automation`, which `vercel.json` schedules every hour.
- **AI drafts** come from `lib/rag`, which ranks the employee's records with `pgvector` embeddings and asks the model for a draft. See [AI review helper](#-ai-review-helper).
- **Errors are visible.** If the database is configured but unreachable, the app shows an error page instead of empty screens.

## 🚀 Quick start

> Prerequisites: Node.js 22 and a Supabase project (or any Postgres for local testing).

```bash
# 1. Install
npm install

# 2. Configure: copy the template, then fill in the copy
cp .env.example .env

# 3. Create the schema (every migration, in order) and load sample data
for f in supabase/migrations/*.sql; do psql "$DATABASE_URL" -f "$f"; done
psql "$DATABASE_URL" -f supabase/seed.sql

# 4. Run
npm run dev
```

Open <http://localhost:3000> and sign in or create an account.

> ⚠️ Put your real values in **`.env`**, never in `.env.example`. `.env` is git-ignored; `.env.example` is committed, so anything typed there ends up on GitHub.
>
> 💡 Use Supabase's **Session pooler** connection string for `DATABASE_URL` (Supabase → **Connect** → Method: *Session pooler*). The direct `db.<ref>.supabase.co` address needs IPv6, which most home networks don't have.
>
> No `psql`? Paste each file from `supabase/migrations/` (oldest first), then `supabase/seed.sql`, into the Supabase **SQL Editor** and run them.

### 👤 Roles

New sign-ups always start as **employee**. The sign-up form does not offer a role choice. An Admin grants `manager` or `admin` in the `user_roles` table (or through Supabase `app_metadata.role`, which users cannot edit).

## ⚙️ Configuration

| Variable | Required | Purpose |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | ✅ | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | ✅ | Supabase publishable (anon) key |
| `DATABASE_URL` | ✅ | Postgres connection string used by the server and `db:*` scripts (use the Session pooler string) |
| `APP_URL` | ✅ | Public URL of the app |
| `CRON_SECRET` | ✅ | Bearer token the scheduler sends to `/api/cron/automation` |
| `DB_ENFORCE_RLS` | | `true` runs user requests under row-level security ([see Security](#-security)) |
| `RESEND_API_KEY`, `EMAIL_FROM` | | Send email through Resend |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_SECURE`, `SMTP_FROM_EMAIL`, `SMTP_FROM_NAME` | | Send email through SMTP when Resend is not set |
| `EMAIL_BATCH_SIZE` | | Emails sent per automation run (default 25) |
| `AI_PROVIDER` | | Turns on the AI review helper: `ollama` (free, runs on this computer) or `gemini` |
| `OLLAMA_URL`, `OLLAMA_MODEL`, `OLLAMA_EMBEDDING_MODEL` | | Ollama settings (default `http://localhost:11434`, `llama3.2`, `nomic-embed-text`) |
| `GEMINI_API_KEY`, `GEMINI_MODEL`, `GEMINI_EMBEDDING_MODEL` | | Gemini settings (default `gemini-3.6-flash`, `gemini-embedding-001`) |

With no email provider configured, emails stay queued instead of failing silently. Leave `AI_PROVIDER` empty to hide the AI button.

## 🤖 AI review helper

On a cycle's page, a manager (or admin) can press **Draft with AI** on a manager review. The draft only fills the form: the manager edits it, picks the rating and submits as usual. Nothing is saved until they do.

How a draft is built (retrieval-augmented generation):

1. **Gather.** Load the employee's goals, goal updates, feedback and past reviews, as the signed-in user.
2. **Pin.** This cycle's goals and the employee's self review always go in.
3. **Retrieve.** Every other record is embedded once (768-dimension vectors in `review_context_chunks`) and ranked by similarity to the review, so the best 12 make the cut.
4. **Generate.** The model writes a 120 to 250 word draft that cites each record as `[S1]`, `[S2]` and suggests a rating. Citations to records that don't exist are dropped.
5. **Review.** The manager sees the draft, the suggested rating and the list of sources, then edits and submits.

- **Same access as the app.** Only admins and the employee's manager can draft. Records are read as the signed-in user (under RLS when `DB_ENFORCE_RLS=true`), so a draft can't include anything they couldn't already open. The embeddings table only ranks record ids; it holds no text.
- **Where the AI runs.** With `AI_PROVIDER=ollama` the models run on your own machine through [Ollama](https://ollama.com), so nothing leaves it and nothing is billed; drafts take longer on a laptop. With `AI_PROVIDER=gemini`, record text goes to Google's Gemini API; on the free tier Google may use it to improve its products, and the free tier isn't available for every Google project. Every draft is written to the audit log.

| | Ollama (recommended) | Gemini |
|---|---|---|
| Cost | Free | Free tier on some Google projects, otherwise paid |
| Where it runs | Your own machine | Google's servers |
| Data leaves the machine | No | Yes |
| Speed | Slower: up to a minute or two on a laptop | A few seconds |
| Models | `llama3.2`, `nomic-embed-text` | `gemini-3.6-flash`, `gemini-embedding-001` |

To set it up:

1. Run `supabase/migrations/202611290001_review_context_embeddings.sql` in the Supabase SQL editor (it enables `pgvector`).
2. Pick a provider in `.env`:
   - Free and local: install [Ollama](https://ollama.com/download), keep it running, run `ollama pull llama3.2` and `ollama pull nomic-embed-text`, and set `AI_PROVIDER=ollama`.
   - Google: set `AI_PROVIDER=gemini` and `GEMINI_API_KEY`.

   Embeddings from different models don't mix, so run step 3 again after switching.
3. Run `npm run rag:index` once to embed existing records. New records are embedded the first time a draft needs them.

## 🔐 Security

- **Secrets stay out of git.** `.env` files are ignored, and `.env.example` documents every variable.
- **Roles can't be self-assigned.** They come only from the database or `app_metadata`. If the database can't confirm a role, the user gets employee access.
- **Row-level security, ready to switch on.** `DATABASE_URL` connects as the database owner, which skips Postgres RLS. With `DB_ENFORCE_RLS=true`, every page read and user action runs as Supabase's `authenticated` role with the signed-in user's id, so the database enforces the same rules as the app. Automation, notifications and auto-raised flags still run as system on purpose.
- **AI drafts follow the same rules.** Only an admin or the employee's manager can draft, records are read as the signed-in user, the embeddings table holds no text and has no user write access, and each draft is audit logged.
- **Constant-time** cron secret check, and **CSV formula injection** protection on exports.

To turn RLS on:

1. Apply every file in `supabase/migrations/` to a **staging** project.
2. Set `DB_ENFORCE_RLS=true` there and check each screen as an employee, a manager and an admin.
3. Repeat in production. Setting it back to `false` restores the old behaviour without a deploy.

## 👤 Demo accounts

To try the app as each role, load the demo people and give them logins:

```bash
npm run db:seed-only        # demo people, goals, reviews and flags (once)
npm run db:demo-accounts    # create or reset their logins
npm run dev                 # then open http://localhost:3000/login
```

All demo accounts share the password `Demo@12345` (set `DEMO_PASSWORD` in `.env` to change it).

| Role | Name | Email |
| --- | --- | --- |
| Admin (HR) | Nushra Ali | nushra.hr@pms.local |
| Manager | Maya Singh | maya.singh@pms.local |
| Manager | Arjun Mehta | arjun.mehta@pms.local |
| Employee | Aanya Patel | aanya.patel@pms.local |
| Employee | Rohan Kapoor | rohan.kapoor@pms.local |
| Employee | Neha Iyer | neha.iyer@pms.local |

No terminal access to the database? Paste `supabase/seed.sql` into the Supabase SQL editor and run it, then do the same with `supabase/demo-accounts.sql`.

Only use these on a demo or staging Supabase project.

## 🧪 Testing

```bash
npm run typecheck   # TypeScript
npm run lint        # ESLint
npm test            # unit tests: CSV, working days, roll-up, review schedule, sentiment, AI prompts
```

Database tests run against a disposable Postgres. Each page read and each user action is run with RLS off and then on, and both runs must return the same result. The tests also check that the database refuses self-promotion, edits to other people's goals and spoofed audit entries, and that an AI draft never includes another employee's records. The test database needs the `pgvector` extension (CI uses the `pgvector/pgvector:pg16` image).

```bash
scripts/sql/setup-test-db.sh "postgres://postgres@localhost:5432/pms_test"
TEST_DATABASE_URL="postgres://postgres@localhost:5432/pms_test" npm run test:db
```

GitHub Actions runs all of these on every pull request.

## 🗂️ Project structure

```text
app/
  (public)/login        sign in, sign up, forgot password
  (public)/reset-password  choose a new password from an email link
  auth/callback         exchanges email link codes for a session
  (app)/dashboard       role-aware home
  (app)/goals           goals, approvals, new goal form
  (app)/probation       probation checkpoints and decisions
  (app)/reviews         review cycles and submissions
  (app)/flags           feedback flags
  (app)/reports         reports and CSV exports
  (app)/admin           people, settings, cycles, probation admin
  api/cron/automation   hourly automation worker
  api/reviews/draft     AI review draft endpoint
components/             app shell and UI building blocks
lib/
  auth/                 session and role resolution
  db/                   Postgres queries, workflows, RLS helpers
  dates/                leave-aware working-day math
  goals/                goal roll-up
  reviews/              review cycle calendar and reminder rules
  feedback/             negative-sentiment check
  email/                Resend and SMTP delivery
  rag/                  AI review helper: records, prompt, Ollama and Gemini
supabase/
  migrations/           schema, RLS policies
  seed.sql              sample data
scripts/                seed, verify and test-database helpers
tests/                  unit tests and database tests
```

## 🛣️ Roadmap

- [x] Live data for every screen
- [x] Goal approvals with business-day escalation
- [x] Leave-aware probation deadlines
- [x] Flag auto-escalation after 7 days
- [x] Company → team → individual goal roll-up
- [x] Row-level security mode with tests
- [x] Admin people screen (roles, managers, teams, active status)
- [x] Automatic review cycles with 5th / 15th / 22nd reminders and Admin escalation
- [x] Negative-sentiment flags on open-ended feedback
- [x] My performance / My team dashboard toggle and six-month trend charts
- [x] Forgot password and reset password
- [x] AI review drafts with retrieval (Ollama or Gemini)
- [ ] Weekly Admin digest
- [ ] Admin offboarding and successor hand-over
- [ ] Screenshots in this README

## 📜 Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the dev server |
| `npm run build` / `npm start` | Production build and serve |
| `npm run db:push-seed` | Apply schema and seed using `.env` |
| `npm run db:seed-only` | Load sample data into an existing schema |
| `npm run db:verify-data` | Check the expected data shape |
| `npm run db:demo-accounts` | Create or reset the demo logins |
| `npm run rag:index` | Embed existing records for the AI review helper |
| `npm run typecheck` / `npm run lint` | TypeScript and ESLint |
| `npm test` / `npm run test:db` | Unit tests / database tests |
| `npm run e2e:smoke` | Smoke test a running app |

## 🩺 Troubleshooting

| You see | Fix |
|---|---|
| `getaddrinfo ENOTFOUND db.<ref>.supabase.co` | Your network has no IPv6. Use the **Session pooler** string for `DATABASE_URL`. |
| `relation "public.review_context_chunks" does not exist` | Run `supabase/migrations/202611290001_review_context_embeddings.sql` in the Supabase SQL Editor. |
| `Could not reach Ollama ... Is the Ollama app running?` | Start Ollama (llama icon in the taskbar), then try again. |
| `Ollama doesn't have the model ...` | Run the `ollama pull ...` command shown in the message. |
| `Gemini API free tier is not available for this project` | Google limits the free tier by project. Use `AI_PROVIDER=ollama`, or enable billing. |
| `DATABASE_URL is missing from .env` | Make sure the values are in `.env` (not `.env.example`) in the project root. |
| No **Draft with AI** button | Set `AI_PROVIDER` in `.env` and restart `npm run dev`. |
