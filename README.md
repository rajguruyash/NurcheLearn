# Nurche Learn

Teacher training management for [Nurche](https://www.nurche.com). Admins create training modules, assign them to
teachers and follow progress. Teachers study their assigned modules and must write a **completion note** before a
module can be marked completed. Admins read those notes next to each teacher's progress.

> **Demo content.** The ten seeded modules are examples written for this tool. They are not Nurche's official
> curriculum and are labelled "Demo content" in the app.

## What it does

**Admin**
- Dashboard with live numbers (teachers, modules, assignments, completed, pending, overall %), a per-teacher progress
  chart, teachers with pending training, recently created modules and recent assignments.
- Teachers: add, edit, activate / deactivate, search and filter, and a profile with stats, assigned modules and
  completion notes.
- Training modules: create, edit, view, archive / restore, delete (only when nothing is assigned). Title, description
  and text content are required; any number of resource links (video, document, other) is optional.
- Assignments: assign several modules to several teachers in one step, optional due date, duplicates prevented,
  assignment list with status, search and filters, remove unfinished assignments.
- Teacher progress: table of Assigned / Completed / Pending / Completion %, all computed in the database, with search
  and filters. Open a teacher or an assignment to read the completion note.

**Teacher**
- Dashboard: welcome, assigned / completed / pending counts, completion %, modules still to do.
- My training: every assigned module with status filter (All, Pending, In progress, Completed).
- Module view: readable text content and resource links. Opening a module sets it to **In progress**.
- Mark as completed: a form that requires a note (empty and whitespace-only are rejected). Only after the note is
  saved does the status change to **Completed**. The teacher can re-read their note afterwards.

**Sign-in** is by **emailed one-time code**. Supabase Auth makes and checks the code; Resend delivers the email, sent by
this app through a Supabase "Send Email" hook (or by Supabase itself over Resend SMTP). **Email and password sign-in
works too**, for admins and teachers: the login page opens on the password form, with a link to the emailed code. An
admin sets (or resets) a teacher's password on the Add / Edit teacher form (optional, 8 to 72 characters); the first
admin's password is the one entered in Supabase when creating the user (README step 4, option B). Teachers cannot change
their own password yet.

## Stack

Next.js 16 (App Router) · TypeScript · Tailwind CSS 4 · shadcn/ui · Supabase (PostgreSQL, Auth, Row Level Security) ·
Resend · Zod · Lucide · Recharts · Vitest.

## Prerequisites

- Node.js 20.19+ (developed on Node 26) and npm
- A Supabase project (free tier is fine)
- A Resend account with a verified sending domain (to email real people; see "Resend" below)
- Optional: the Supabase CLI for `db push`

## Setup

### 1. Install

```bash
npm install
cp .env.example .env.local
```

### 2. Supabase project

1. Create a project at supabase.com. Copy **Project URL**, **anon / publishable key** and **service_role key**
   (Project Settings → API) into `.env.local`. The service-role key is used only on the server and has no
   `NEXT_PUBLIC_` prefix.
2. Apply the migrations in `supabase/migrations/`, in order. Either:
   ```bash
   supabase login
   supabase link --project-ref YOUR-PROJECT-REF
   supabase db push
   ```
   or paste the four `.sql` files into the Supabase **SQL Editor** one after another.
3. **Authentication → Sign In / Providers → Email**: keep the Email provider on and **turn off "Allow new users to
   sign up"**. Accounts are created by admins only. Set the email OTP length to **6**, and a short expiry (for example
   600 seconds).
4. **Authentication → Emails → Templates → Magic Link**: paste `docs/email-template-otp.html`. It must contain
   `{{ .Token }}`, which is the code the user types. (The app calls `signInWithOtp` for existing users, which uses this
   template. It matters only when Supabase sends the email itself, option B in step 3. With the Send Email hook,
   option A, the email is written in `src/lib/send-email-hook.ts` instead.)

### 3. Resend (the email sender)

Supabase Auth makes the 6-digit code, remembers it and checks it when the user types it in. Resend only delivers the
email. Two ways to connect them; use one.

**A. The app sends the email with the Resend SDK (Supabase "Send Email" hook).** This is what the code is built for.
When someone asks for a code, Supabase calls `POST /api/auth/send-email` on your site, signed with a secret. The app
checks the signature and emails the code with the Resend SDK (`src/app/api/auth/send-email/route.ts`). The Resend key
lives in the app's environment, not in Supabase, and the email text is in `src/lib/send-email-hook.ts`.

1. In Resend: add and verify a domain you own, then create an API key (the "Sending access" kind is enough).
2. Deploy the app first: the hook needs a public address.
3. In Supabase: **Authentication → Hooks → Add hook → Send Email**, type **HTTPS**, URL
   `https://YOUR-SITE/api/auth/send-email`. Click **Generate secret** and copy it (it looks like `v1,whsec_…`) before
   you save.
4. In your hosting dashboard add `RESEND_API_KEY` and `SEND_EMAIL_HOOK_SECRET` (both as Secrets) and `AUTH_EMAIL_FROM`
   (`Nurche Learn <login@yourdomain.com>`, an address on the verified domain). Then save the hook in Supabase.
5. Ask for a code on `/login`. If it fails, read the Worker or function logs: the route says why Resend refused the
   message (for example an unverified domain) and never logs the code, the address or the keys.

With the hook on, Supabase does not use its own email templates or SMTP settings for these emails, and nobody can sign
in if the hook is misconfigured. Switch it off (Authentication → Hooks) to fall back to option B.

**B. Supabase sends it through Resend SMTP** (no hook, no extra variables).

1. In Resend, add and verify a domain you own, and create an API key.
2. In Supabase: **Authentication → Emails → SMTP Settings** → enable custom SMTP:
   - Host `smtp.resend.com`, port `465`
   - Username `resend`, password = your Resend API key
   - Sender email = an address on the verified domain (for example `login@yourdomain.com`), name `Nurche Learn`
3. Supabase limits auth emails per hour on custom SMTP; raise it under **Authentication → Rate Limits** if needed.

With either option, until a domain is verified Resend only delivers to the address of your own Resend account (using its
`onboarding@resend.dev` sender, which is also the default for `AUTH_EMAIL_FROM`). That is enough to test with a single
inbox: make that address the first admin.

If you set up neither option, Supabase's built-in sender only mails addresses that belong to your own Supabase
organization, at a very low hourly limit. That is enough to sign in once as the first admin (use the email you log in to
Supabase with), but not to onboard teachers. It also needs the Magic Link template from step 2.4, or the email carries a
link and no code.

### 4. Create the first admin

Sign-in is by emailed code and accounts are created by admins only, so the very first admin has to be created outside the
app. Pick one way.

**A. With the script** (needs the three variables in a local `.env.local`):

```bash
npm run create-admin -- you@yourdomain.com "Your Name"
```

**B. Without any keys on your machine** (everything in the Supabase dashboard):

1. Authentication → Users → **Add user → Create new user**: your email, tick *Auto Confirm User*, and a long random
   password you will never use (sign-in is by code, but a weak password would still be accepted by Supabase's API).
2. SQL Editor, run once:
   ```sql
   update public.profiles set role = 'admin', full_name = 'Your Name' where email = 'you@yourdomain.com';
   ```

Then sign in at `/login`: enter the email, then the 6-digit code that arrives. Add every other teacher from inside the app.

### 5. Demo data (optional)

```bash
# SEED_ADMIN_EMAIL=you@yourdomain.com
# SEED_EMAIL_BASE=you@gmail.com   -> teachers become you+ananya@gmail.com, you+rohan@gmail.com ... all land in your inbox
npm run seed            # add --reset to wipe and recreate demo data
```

Creates 1 admin, 5 teachers, 10 demo modules and assignments in every state:

| Teacher | Story |
|---|---|
| Ananya Rao | everything assigned is completed (4/4, 100 %), with notes |
| Rohan Mehta | partly done (2 of 5) |
| Meera Iyer | 1 of 3 done, one assignment overdue |
| Kabir Shah | nothing completed yet (one in progress) |
| Sana Qureshi | brand new, nothing assigned (shows 0 %, no error) |

Without `SEED_EMAIL_BASE`, teachers get `@nurche-demo.example` addresses that cannot receive mail; you can still view
their data as admin, but to sign in as a teacher use real inboxes.

### 6. Run

```bash
npm run dev          # http://localhost:3000
npm run build && npm start
npm run preview      # the same app on the Cloudflare Workers runtime, http://localhost:8787 (see Deployment → Cloudflare)
```

## Local development without a hosted project

If you do not want to use a hosted Supabase project yet, run the whole stack locally with the Supabase CLI. This needs
**Docker** (Docker Desktop, OrbStack or Colima) and the [Supabase CLI](https://supabase.com/docs/guides/cli).

```bash
supabase start                 # Postgres, Auth, REST API and Mailpit; applies supabase/migrations
supabase status -o env         # shows API_URL, the anon/publishable key and the service-role/secret key
cp .env.example .env.local     # then paste the three values into it
npm run create-admin -- admin@example.test "Local Admin"
npm run seed                   # optional demo data (set SEED_ADMIN_EMAIL=admin@example.test first)
npm run dev
```

Locally, leave the Send Email hook off: the sign-in code email is caught by **Mailpit** at http://127.0.0.1:54324 (no
Resend needed). Open it, copy the
6-digit code, and paste it on the login page. `supabase db reset` rebuilds the database from the migrations;
`supabase stop` shuts it down. `supabase/config.toml` already turns off self-signup and uses the code email template.

## Tests

```bash
npm test             # 22 unit tests: completion %, India-time overdue rule, validation, sign-in redirects, missing-variable message
npm run test:db      # 99 database checks on a throwaway local PostgreSQL (no Docker, no Supabase needed)
npm run test:e2e     # database + auth + RLS checks against your real Supabase project
npm run typecheck && npm run lint
```

- `test:db` starts a temporary PostgreSQL server (needs `initdb`, `pg_ctl` and `psql` on your PATH, for example
  `brew install postgresql@17`), applies every migration and runs `db-tests/rls.test.sql`: signed-out access,
  teacher isolation, role escalation, the completion-note rules (empty, whitespace-only, Unicode whitespace, too long,
  someone else's assignment, double completion), duplicate prevention, deactivation, cascades and the progress maths.
  Supabase's own `auth` schema is replaced by a tiny stand-in (`db-tests/00_supabase_stub.sql`), so it checks
  *our* SQL, not Supabase Auth.
- `test:e2e` creates throwaway users and data in a real project, signs in with real one-time codes, walks the main
  workflow and the same security rules through the real API, then deletes what it created. Point `.env.local` at a
  **non-production** project.

## How the rules are enforced

Authorization does not rely on the UI.

- **Row Level Security** on every table. Teachers read only their own assignments and notes, and only modules assigned
  to them. Admins manage everything. Nobody but an admin can write modules, assignments or profiles; teachers have no
  update policy on profiles, so they cannot change their role.
- **Completion is one database transaction**: `complete_assignment()` validates the note (trimmed, 1 to 5000
  characters), checks the assignment belongs to the caller, stores the note and sets Completed, all together. A trigger
  additionally refuses any status change to Completed without a note, from any client, and completed assignments and
  notes are immutable.
- `start_assignment()` moves Pending to In progress when a teacher opens a module.
- A unique `(teacher_id, module_id)` constraint prevents duplicate assignments. Triggers refuse assigning archived
  modules or assigning to inactive teachers or admins.
- Roles come from `app_metadata`, which only the service role can set, so a self-signup can never become an admin.
- Server actions re-check the role (`assertRole`) and validate with Zod. Admin pages and layouts call `requireRole`.
  `proxy.ts` refreshes the session and redirects signed-out visitors.
- The service-role client lives in a `server-only` module and is used only after an admin check, to create or edit
  auth users.
- The login form answers identically whether or not an email is registered, and deactivated users get no code.

## Assumptions

- **Branding.** The brief suggested blue; nurche.com uses green (`#2F7D46`, theme colour in its HTML), so the app uses
  Nurche's green, with its public app icon as the logo.
- **One assignment per teacher and module, ever.** The unique constraint is on the pair; archived modules cannot be
  assigned. A completed assignment is a permanent record and is never removed or reopened.
- **"Pending" means not completed yet** (it includes "In progress"). The dashboard and the progress table use this;
  the teacher's status filter keeps Pending and In progress separate.
- **Completion % = completed / assigned × 100**, rounded, 0 % when nothing is assigned. It is computed in the
  `teacher_progress` view; the same formula is unit-tested in `src/lib/progress.ts`.
- **Deleting a module** is allowed only when it has no assignments; otherwise archive it. Archiving keeps existing
  assignments readable by the teachers who already have them.
- **Deactivating a teacher** blocks sign-in, hides their data from them and prevents new assignments; their records
  stay for the admin.
- **Training content is plain text with optional light Markdown** (headings, lists, bold, links). Raw HTML is never
  rendered.
- **Teacher emails** are changed by admins only; the auth email and the profile are updated together.
- Dates are shown in India time, and a due date becomes overdue at midnight India time (Asia/Kolkata), in the database
  view and in the app alike.
- **Scale.** Lists are not paginated. Supabase caps one API response at 1,000 rows, which is far more than one training
  team produces; the dashboard counts are asked of the database directly, so they stay exact regardless.
- **Admins** are created with `npm run create-admin` (there is no screen for adding admins); teachers are added in the app.
- **Optional extras.** Due dates and overdue flags are included. The "ready to teach" status was left out on purpose
  to keep the core workflow stable.

## Deployment

The first three variables are all the app needs to run. The other three are read only by the Send Email hook (step 3,
option A of Setup); leave them out if Supabase sends the email itself over SMTP (option B):

| Variable | Where to find it | Notes |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase → Project Settings → API → Project URL | The app only uses it on the server. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | same page, *anon* / *publishable* key | Safe by design: Row Level Security protects the data. |
| `SUPABASE_SERVICE_ROLE_KEY` | same page, *service_role* / *secret* key | **Server only.** Bypasses Row Level Security. Mark it Sensitive / Secret and never give it a `NEXT_PUBLIC_` prefix. |
| `RESEND_API_KEY` | Resend → API Keys | Hook only. **Secret.** "Sending access" is enough. |
| `SEND_EMAIL_HOOK_SECRET` | Supabase → Authentication → Hooks → Send Email → Generate secret (`v1,whsec_…`) | Hook only. **Secret.** Requests without a valid signature from this secret are refused. |
| `AUTH_EMAIL_FROM` | your own choice | Hook only. `Nurche Learn <login@yourdomain.com>`, an address on a domain verified in Resend. Defaults to Resend's test sender `onboarding@resend.dev`, which only reaches your own Resend inbox. |

If one of the first three is missing or misspelt, every page answers "Nurche Learn is not configured. Missing
environment variable(s): …" with the names to add, instead of a bare error. If a hook variable is missing, only the
sign-in email fails: the route logs which one, and the sign-in form says the code could not be sent.

### Vercel (recommended)

1. Push the repo to GitHub and import it in Vercel (the Next.js preset is detected), or run `npx vercel` in the folder.
2. Project → Settings → **Environment Variables**: add the three variables above for **Production** and **Preview**
   (a missing Preview value makes preview deployments show the "not configured" message).
3. Variables apply to *new* deployments only: after adding or changing them, redeploy (Deployments → ⋯ → Redeploy).
4. In Supabase → Authentication → URL Configuration, set the **Site URL** to your Vercel domain.
5. Once per Supabase project: apply the migrations, turn off sign-ups, and set up the sign-in email (steps 2 and 3 of
   Setup), then create the first admin (step 4, option B needs no keys).
6. Open `/login`, request a code for the admin email, and sign in. Do not run `npm run seed` in production unless you
   want the demo data there.

### Cloudflare Workers

The app runs on Cloudflare Workers through the [OpenNext for Cloudflare](https://opennext.js.org/cloudflare) adapter.
`wrangler.jsonc`, `open-next.config.ts` and `public/_headers` are in the repo, so Cloudflare's build has nothing to
guess. Wrangler needs **Node 22.19 or newer** (Cloudflare's build image has it; check `node -v` on your own machine).

**Connect the repository (Workers Builds)**

1. Workers & Pages → Create → Import a repository. The Worker must be called **`nurchelearn`**: that is the `name` in
   `wrangler.jsonc`, repeated in its `WORKER_SELF_REFERENCE` binding. If you use another name, change both places.
   (A mismatch gives "Service binding 'WORKER_SELF_REFERENCE' references Worker … which was not found".)
2. Settings → Build: set **Build command** to `npx opennextjs-cloudflare build` and keep **Deploy command**
   `npx wrangler deploy`. With the default `npm run build` no Worker bundle is created and the deploy stops with
   "The entry-point file at .open-next/worker.js was not found".
3. Settings → **Variables and secrets** (the Worker's runtime variables, not only the build ones): add the three
   Supabase variables above, and save `SUPABASE_SERVICE_ROLE_KEY` as a **Secret**. For the Send Email hook also add
   `RESEND_API_KEY` and `SEND_EMAIL_HOOK_SECRET` as Secrets and `AUTH_EMAIL_FROM` as text. `keep_vars` in
   `wrangler.jsonc` stops every deploy from deleting variables you added in the dashboard; secrets are always kept.
4. Push to `main` (or retry the build). Then finish the Supabase side as in steps 4–6 of the Vercel list above, with
   the Site URL set to your Worker's address and, for option A, the hook URL
   `https://YOUR-WORKER.workers.dev/api/auth/send-email`.

**Run it locally on the Workers runtime**

```bash
cp .env.example .dev.vars   # fill in the values; .dev.vars is git-ignored, and preview does not read .env.local
npm run preview             # builds the Worker and serves it at http://localhost:8787
```

`npm run deploy` builds and deploys from your own machine instead (after `npx wrangler login`); it is not needed when
Cloudflare builds from GitHub.

**Good to know**

- No incremental or tag cache is configured (`open-next.config.ts`): every page depends on the signed-in user and is
  rendered per request. Set a cache up (see OpenNext's caching docs) before adding static or revalidated pages.
- `src/proxy.ts` runs as OpenNext's *experimental* Node.js middleware. It was exercised on the Workers runtime
  (signed-out redirect, session refresh, the missing-variable message), but OpenNext does not officially maintain it.
- The logo is resized through the `IMAGES` binding (`next/image`). Keep the binding while `next/image` is used.
- `/api/auth/send-email` is open to the internet by design (Supabase has to reach it) and protected by the signature:
  an unsigned, wrongly signed or stale (over five minutes old) request gets a 401 and nothing is sent. Keep
  `SEND_EMAIL_HOOK_SECRET` secret, and rotate it (generate a new one in Supabase, update the variable) if it leaks.
- The Workers Free plan caps CPU time per request (10 ms). If pages fail with Cloudflare error 1102 ("Worker exceeded
  resource limits"), move the Worker to the Workers Paid plan. CPU time on Cloudflare's network has not been measured.
- `npm audit` reports 4 moderate advisories, all `terser` inside OpenNext's build tooling (source-map content leaking
  into what the build emits). Do not run `npm audit fix --force`: it would downgrade the adapter to 0.2.1.

## Project layout

```
supabase/migrations/   schema, integrity triggers, RLS + RPCs + progress view, save_module
src/proxy.ts           session refresh and signed-out redirect
src/app/api/auth/send-email/  Supabase Send Email hook: checks the signature, emails the code with Resend
src/actions/           server actions (auth, teachers, modules, assignments, completion)
src/lib/               supabase clients, auth guards, validation (Zod), queries, progress maths
src/app/admin|teacher  role areas, each guarded by its layout
src/components/        app shell, shared UI, shadcn/ui primitives
scripts/               create-admin, seed, e2e (real project), db-test (throwaway local Postgres)
db-tests/              SQL security and workflow tests, with a stand-in for Supabase's auth schema
docs/                  Supabase email template
wrangler.jsonc         Cloudflare Worker settings (name, bindings, keep_vars)
open-next.config.ts    OpenNext (Cloudflare adapter) settings
```
