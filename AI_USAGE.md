# AI usage

This file says what AI did on Nurche Learn, what it checked, and what it has **not** checked. It is written from the
working session itself and will be updated when the real-Supabase run happens.

**Status on 2026-12-17:** built and tested offline. The app has **not yet been run against a real Supabase project or
a real Resend account**, so the end-to-end script (`npm run test:e2e`) is written but has never been executed. See
["What is not verified yet"](#what-is-not-verified-yet).

## Who did what

- **Tool:** Claude Code (Anthropic's coding agent, model Claude Sonnet 5.5) working inside the project folder with
  shell, file-editing and browser tools.
- **AI:** wrote essentially all the code, SQL, tests and documentation, ran the commands, and fixed what failed.
- **The person who commissioned the work:** wrote the brief, decided how login works (emailed one-time code sent
  through Resend, instead of the email-and-password login in the original brief), and is providing the Supabase and
  Resend accounts. No line-by-line human code review has taken place in this session.

## 1. Understanding the requirements

The AI turned the brief into a build order (schema and security first, then admin, then teacher, then the completion
note, then progress, then demo data, then tests) and a list of decisions that the brief left open. The ones that
matter are written up in the README under "Assumptions". Examples: one assignment per teacher and module, "pending"
means "not completed yet", completed assignments are permanent records, modules with assignments can be archived but
not deleted.

Two places where the AI deliberately departed from the brief, and said so:

- **Login:** the brief asked for email and password; the later instruction asked for emailed one-time codes through
  Resend, so the app uses Supabase Auth email OTP with Resend as the SMTP sender. There are no passwords.
- **Brand colour:** the brief suggested blue; the Nurche website's theme colour is green (`#2F7D46`), so the app uses
  that.

## 2. Exploring Nurche's business context

The AI fetched the nurche.com **home page** (the site is a JavaScript app, so it read the text and head tags in the
HTML, not a rendered page; `/about` returned a "page not found" page, so no other pages were read). From it:

- live online classes for LKG to Grade 8, groups of at most five children, two 60-minute classes a week;
- five programs (Creative Writing, English Communication, Critical Thinking, Money & Entrepreneurship, Artificial
  Intelligence);
- an activity-based cycle: Experience, Try, Reflect, Try again, Apply; teachers who ask questions instead of giving
  answers; quiet children welcome; three skills (think independently, express confidently, participate actively);
- the theme colour `#2F7D46` and the public app icon, which the app uses as its logo.

That context shaped the tone of the interface and the ten **demo** training modules. The modules are original
examples written by the AI, are labelled "Demo content" in the app and in each module's first line, and are not
claims about Nurche's real curriculum. The two resource links in the seed data are a Nurche home-page link and a
YouTube search link, chosen so that no invented video or document is presented as real.

## 3. Architecture and database design

The AI proposed and wrote the design; the choices that carry the most weight:

- **Security lives in the database**, not the UI: Row Level Security on every table, no client write path to
  completion notes, and one `complete_assignment()` function that stores the note and marks the module completed in
  a single transaction. A trigger refuses "Completed" without a note even for privileged writes, and completed
  assignments and notes are immutable.
- **Roles come from `app_metadata`**, which only the server can set, so a self-signup can never become an admin.
- **Server actions** re-check the role and validate with Zod; pages re-check the role in their layouts; the
  service-role key is confined to a `server-only` module and used only after an admin check.
- **Progress numbers come from a database view** (`teacher_progress`), with the same formula unit-tested in
  TypeScript.
- Next.js 16's `proxy.ts` convention (the replacement for `middleware.ts`) was found by reading the documentation
  bundled in `node_modules/next/dist/docs`, as the project's `AGENTS.md` instructs, rather than relying on memory.

## 4. UI components

shadcn/ui primitives plus app components (shell with sidebar and mobile drawer, stat cards, status badges, filter
bar, progress bars, charts, module cards, resource cards, a safe Markdown renderer). The AI built a **temporary
preview page** that rendered these components with sample data and looked at it in the browser pane at desktop and
phone widths; that led to three changes (email capitalisation in the header, white form inputs inside cards, a
two-column stat grid on phones). The preview page was deleted afterwards. The real pages were **not** looked at with
real data, because that needs the database.

## 5. Backend workflows

Written by the AI: email-code sign-in (request code, verify code, session cookies), teacher create/edit/deactivate
(creating the auth user through the admin API), module save (atomic, with resource links), bulk assignment with
duplicate skipping, unassign, start module, and complete-with-note. `scripts/seed.ts` and `scripts/create-admin.ts`
create demo data and the first admin.

## 6. Debugging and testing: what actually ran

| What | Result |
|---|---|
| `npm test` (Vitest, 22 tests: completion %, 0 assigned, rounding, India-time overdue rule, note / link / form validation, the proxy's signed-out redirects and missing-variable message) | 22 passed |
| `npm run test:db` (99 checks on a throwaway PostgreSQL 18, our four migrations, a stand-in for Supabase's `auth` schema) | 99 passed after the fixes below |
| `next build`, `tsc --noEmit`, `eslint` | clean |
| Cloudflare: `opennextjs-cloudflare build`, then a fresh `npm ci` in a clean copy followed by `wrangler deploy --dry-run` (Wrangler 4.175, OpenNext 1.21.1) | passed; Worker bundle 7.9 MB, 1.6 MB gzipped |
| The built Worker run locally on Cloudflare's runtime (`npm run preview`) against a **stand-in for Supabase** (a throwaway script, not in the repo): wrong and right sign-in code, admin dashboard, "Add teacher" (a server action that calls `revalidatePath`), sign out, signed-out redirects, logo resizing, cache headers, the "not configured" message | all behaved |
| Browser pane: login page; shared components on a temporary page at desktop and 375 px; signed-out visits to `/admin` and `/teacher/training` redirect to `/login` | looked right / redirected |

Problems found and fixed along the way:

- The shadcn CLI added a stray `cn` npm package and wrong imports; replaced with `clsx` + `tailwind-merge`.
- The Next.js scaffold enabled "cache components", which broke the production build of per-user pages; turned off.
- **The database tests found a real bug:** PostgreSQL's `btrim()` strips only spaces, so a completion note made of
  newlines or tabs counted as "not empty" and completed the module. (The Zod check in the app would have blocked it;
  the database now blocks it too, through `is_blank()` / `trim_text()`, which cover the same Unicode whitespace that
  JavaScript's `trim()` removes.) A test with Unicode whitespace now guards this.
- `ON DELETE RESTRICT` raises error code `23001`, not `23503`; the app's "archive instead" message now handles both.
- A self-review of the code found and fixed: `ilike` treating `_` in an email address as a wildcard; dashboard counts
  that would have been silently capped at 1,000 rows (now exact `count` queries); "overdue" being worked out in UTC
  (in both the database view and the app) while everything else is India time (now India time throughout); server actions that threw instead of returning a friendly error
  when a session expired; invalid ids in URLs giving an error page instead of a 404; a stray `node` prop leaking
  into the DOM from the Markdown renderer; and a **silent failure** in the sign-in step, where a failed account lookup
  (wrong project URL, bad key, database down) was reported to the user as "a code is on its way" (it now reports that
  the code could not be sent, and logs the cause on the server).
- **The first Cloudflare deploy failed** (the build was fine, the upload was refused). With no Cloudflare config in the
  repo, Wrangler generated one on the build machine and named the `WORKER_SELF_REFERENCE` binding after `package.json`
  (`nurche-learn`), while the Worker in the dashboard is `nurchelearn`. The repo now carries its own `wrangler.jsonc`
  with matching names, plus `keep_vars` (without it a deploy deletes plain-text variables added in the dashboard). The
  dashboard's Build command also has to become `npx opennextjs-cloudflare build`: with the default `npm run build` no
  Worker bundle exists (reproduced locally: "The entry-point file at .open-next/worker.js was not found").

## 7. Human review and validation

Nothing has been signed off by a person yet. Suggested review before use (tick when done, and say who):

- [ ] Read the four migrations and `db-tests/rls.test.sql` (the rules are short and are the heart of the
      security model).
- [ ] Run `npm run test:db` and `npm test` locally.
- [ ] Create the Supabase project, configure Resend SMTP, run `npm run test:e2e`, then click through the demo script.
- [ ] Confirm the demo modules read acceptably as examples and are not mistaken for official content.
- [ ] Check the Resend sender domain and the email template wording.
- [ ] Deploy to Cloudflare (README → Deployment → Cloudflare Workers) and sign in on the real address.

## What is not verified yet

- Anything involving **real Supabase Auth**: the email code arriving through Resend, `verifyOtp` creating a session,
  cookie handling in server actions, deactivated users being refused.
- **The API layer**: the PostgREST query strings the app builds (embedded selects such as
  `teacher:profiles!teacher_id(...)`, `module_assignments(count)`, `upsert` with `ignoreDuplicates`) have been
  reviewed but not executed. The database behind them has been tested, the API in front of it has not.
- The server actions, and every authenticated page, running end to end with data; `npm run test:e2e` and
  `npm run seed` have not been run.
- The Docker-based local setup in the README (`supabase start`), because Docker is not installed on the machine used.
- **A real Cloudflare deployment.** The Worker was built, dry-run deployed and run locally on Cloudflare's runtime, but
  never uploaded: there was no access to the account. Not measured: CPU time per request on Cloudflare's network (the
  Free plan allows 10 ms). The stand-in used for the local run covers the Worker side only (cookies, server actions,
  the proxy); it is not evidence about Supabase itself.
- Accessibility beyond basic semantics (no screen-reader or contrast audit), other browsers, and load.
