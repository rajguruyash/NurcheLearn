# Nurche Learn: demo script (about 4 minutes)

Before recording: run `npm run seed` (with `SEED_EMAIL_BASE` set so teacher inboxes work), start the app, open two
browser profiles or a normal and a private window (one for admin, one for the teacher), and keep both inboxes open.

## 1. Introduction (0:00 to 0:25)

> "Nurche teaches children through small live classes where the teacher guides instead of lecturing. That only works
> if teachers are trained well first. Nurche Learn is where that training is managed: admins assign modules, teachers
> study them, and a teacher cannot finish a module without writing a short note about what they took from it."

Show the login page. Enter the admin email, click **Email me a code**, open the inbox (sent through Resend), type the
code. Point out: no passwords, accounts are created by admins only.

## 2. Admin dashboard (0:25 to 1:00)

- Stat cards: teachers, modules, assignments, completed, pending, overall completion. "All of this is calculated from
  the database, nothing is hard-coded."
- Progress chart per teacher, the donut, **Teachers with pending training**, recently created modules.
- Mention the five demo teachers: one finished everything, some partly, one with nothing completed, one with nothing
  assigned (0 %, no error).

## 3. Create a training module (1:00 to 1:40)

**Training modules → New module.**
- Title: `Handling a Noisy Class (demo)`; one-line description; a few lines of content using `## Heading` and `- bullets`.
- Add two resource links: a video (type Video) and a Drive document (type Document).
- Try a bad link (`not-a-link`) and show the validation message, then fix it. **Create module**.
- Open the module to show the readable layout and the resource cards.

## 4. Assign it (1:40 to 2:05)

**Assignments.** Tick the teacher (for example Kabir Shah) and the new module, optional due date, **Assign**.
Assign the same pair again to show "already assigned, skipped": duplicates are prevented by the database itself.

## 5. Teacher completes it (2:05 to 3:00)

Switch to the teacher window. Sign in with the teacher's emailed code.
- Dashboard shows the new module as Pending. Open **My training**, use the status filter.
- Open the module: it moves to **In progress**. Read the content, show the resource links.
- Click **Mark as completed**. Press **Submit** with the box empty, then with only spaces: blocked, with a message.
- Write a real note and submit. Status becomes **Completed**; the teacher can still read their own note.
- Refresh the page to show it persisted.

## 6. Admin reviews (3:00 to 3:40)

Back in the admin window.
- **Teacher progress**: the teacher's Completed and Pending counts and the completion % have changed.
- Open the teacher: profile, stats, list of modules with dates, and the **completion note** under the module.
- Open the assignment itself to show the full note with its timestamp.
- Quick security point: in the teacher window try `/admin`, which redirects back to the teacher dashboard.

## 7. How AI was used (3:40 to 4:10)

> "I used Claude Code as a pair programmer: it read nurche.com to understand the audience and tone, helped design the
> database and security rules, wrote most of the code, and wrote the test scripts. I reviewed the rules, ran the
> tests against a real Supabase project, and fixed what they found. The details, including what was and was not
> verified, are in AI_USAGE.md."
