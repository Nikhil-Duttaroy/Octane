# Octane part 1: new foundation

Status: not going ahead. On 2026-12-24 the owner decided to stay on Supabase and restart it by
hand when it pauses. A daily reminder check should also keep it awake. The move described
below is kept only as a reference in case that stops working. The site is hosted on Netlify,
so wherever this document says Vercel, the limits would need checking again.
Date: 2026-12-24

## Already done on Supabase (2026-12-24)

Sign out, mileage, total spent, service costs, editing and deleting any log, error handling,
theme colours, the install manifest and icons, dependency updates and the first tests. The new
layout is also done: dashboard fuel button, faster fuel form, mileage chart and bottom sheets. The
sections below describe the full move as it was proposed.

## Intent

Octane tracks fuel and maintenance for one person's vehicles. Today it depends on a
free Supabase project that pauses when idle. Part 1 moves it to a database that wakes itself
up, replaces the login with email and password, and makes the numbers trustworthy.

Decided by the owner:

- One user for now.
- Email and password login. No Google login, no magic links.
- Everything must be free.

Everything else here is a proposal until this document is approved.

## Goals

1. The app works after weeks of not being opened, with no dashboard visit to wake it.
2. Mileage and spend are correct, and tests prove it.
3. A failure looks like a failure, never like missing data.
4. No service in the stack can send a bill.

## Not in part 1

- Offline logging (part 2).
- Other expenses and date-based reminders (part 3).
- Public sign-up, password reset by email, multiple users, a native app.

This fails if existing entries are lost or changed in the move, or if a paid service or
a payment card becomes necessary.

## Approaches

| | A. Neon + Better Auth (proposed) | B. Stay on Supabase | C. MongoDB Atlas + Better Auth |
|---|---|---|---|
| When idle | Sleeps after 5 minutes, wakes on the next query | Pauses after 1 week; needs a scheduled ping to stay up | Pauses after 30 days |
| Work | Keep the tables, rewrite queries and login | Least: change the login method and add the ping | Redesign the data, rewrite queries and login |
| Main downside | Short delay on the first load after idle | Depends on the ping; the original complaint remains | Most work, no gain for relational data |

A is proposed because it removes the pausing problem and keeps the existing data shape.
B is the fallback if the migration isn't worth the effort. C would probably stay awake
with monthly use, but costs the most work.

## Free-tier budget

| Piece | Free allowance | If exceeded |
|---|---|---|
| Neon Postgres | 1 GB storage, 100 compute hours a month | Compute is suspended until next month; writes fail at the storage limit |
| Vercel Hobby | Personal, non-commercial use | The feature or project is paused |
| Better Auth, Drizzle, Zod, Vitest | Open source | Not applicable |

- Do not add a card to Neon or Vercel.
- Use the free `vercel.app` address. No custom domain.
- No email service is needed because nothing sends email.

## Login

- One page with email and password. The Google button, the magic-link form and the
  Terms and Privacy text are removed.
- Public sign-up is off. `pnpm create-user` creates the account from the terminal,
  prompting for the email and password so neither lands in shell history.
- `pnpm set-password` replaces "forgot password" and signs out all devices.
- Passwords are at least 10 characters. Sessions last 90 days and renew with use.
- A failed login always says "Wrong email or password". A database failure says the
  service can't be reached.
- Repeated failures are rate limited, with counters stored in the database because
  in-memory counters don't work reliably on serverless hosting. The form must call Better Auth's HTTP
  endpoint; calls made through `auth.api` on the server skip its rate limiter.
- Sign Out ends the session and returns to the login page.
- Every page and action checks the session itself. The proxy (formerly middleware) only
  handles the convenience redirect.

## Data

Keep `vehicles`, `logs` and `service_schedules`. Drop `profiles`. Better Auth adds its own
tables, and `vehicles.user_id` points at its user table.

- **Ownership.** All queries live in one server-only data module. Every function takes the
  signed-in user from the session and filters by it. This replaces Supabase's row rules,
  which `getVehicles`, `deleteVehicle` and the reminder actions silently rely on today.
- **Numbers.** Postgres drivers can return `numeric` columns as text, which would turn
  `total + cost` into text joining. The data module must return real numbers.
- **Odometer.** `current_odometer` is the highest of the starting reading and all log
  readings, recalculated after every add, edit or delete.
- **All or nothing.** Changes that touch two tables run in one transaction. Choose a Neon
  driver mode that supports this.
- **Dates.** Logs store a plain calendar date taken from the user's device, so an entry
  made at 1 am in India isn't saved as the previous day.
- **Region.** Put Neon and the Vercel functions both in Singapore.

### Moving the existing data

A one-off script copies vehicles, logs and schedules from Supabase to Neon and assigns
them to the new account. The owner puts the Supabase connection string in `.env.local`.

- It only reads from Supabase.
- It keeps the existing ids, so running it twice doesn't create duplicates.
- It finishes by comparing row counts, total cost and total litres on both sides, and
  exits with an error if they differ.
- The Supabase project stays untouched until the owner chooses to delete it.

### Backup

Neon's free restore window is only 6 hours. A "Download backup" button on the dashboard
saves all vehicles, logs and schedules as one JSON file. `pnpm restore` loads that file
into an empty database.

## Correct numbers

**Mileage** is measured from one full tank to the next:

    distance between two full fills / all litres added after the first, up to and
    including the second

- A partial fill shows "Partial" instead of a mileage. Its litres count towards the next
  full fill.
- The average is the distance from the first to the last full fill, divided by the litres
  added over that distance. It is not an average of averages.
- With fewer than two full fills, show "-".

Example: full at 1,000 km; 1 L partial at 1,050 km; 9 L full at 1,400 km. The result is
400 / 10 = 40.0 km/L.

The checkbox label changes from "Reset efficiency calc" to "Filled to the top".

**Total spent** covers every log and shows the fuel and service split beneath it. Marking a
service done asks for the date, odometer (prefilled) and an optional cost.

## Entering and fixing logs

- Any log can be edited or deleted, not just the latest. Deleting asks for confirmation.
  Editing includes the date and the full-tank setting.
- The odometer must fit the timeline: not below a reading from an earlier date, or above
  one from a later date. The message names the conflicting entry. Same-day entries aren't
  compared. Imported data skips this check.
- The server validates every form with Zod.
- The service interval becomes a number field with a minimum of 1 km, replacing the slider
  that starts at 0 and stops at 10,000.
- A dialog closes only after a successful save. On failure it stays open, keeps what was
  typed and shows the reason. Closing a dialog always leaves edit mode.

## Failures

- A failed query shows the existing error screen with "Try again", never an empty list or
  a redirect to login.
- Empty states appear only when the query succeeded and returned nothing.

## Theme

Set the colours the CSS comments already describe: background `#050505`, cards `#101010`,
muted surfaces `#191919`, muted text `#999999`, accent `#916CE7`. Text in the error colour
needs at least 4.5:1 contrast on cards; "overdue" text is about 2:1 today. The browser
theme colour matches the background. No layout changes in part 1.

## Housekeeping

- Remove the Supabase packages once the app no longer uses them. The import script can
  connect with a plain Postgres client.
- Use pnpm, which is what the project is installed with.
- Replace the template README with setup, account, backup and restore steps.

## Done when

- Tests cover mileage (full, partial, consecutive partials, fewer than two full fills),
  totals, the odometer rules, and add, edit and delete recalculation.
- Tests prove that a second user cannot read, edit or delete the first user's vehicles,
  logs or schedules.
- A backup restored into an empty database matches the original.
- The import comparison passes on the real data.
- In the running app: login, wrong password, sign out, each form, and a simulated database
  failure have all been checked by hand.
- Type check, lint and build pass, and `pnpm audit --prod` has no critical or high
  findings that have a fix available.

## Left to the builder

File layout, the Drizzle schema details, the Neon driver, the test database (one that needs
no account is preferred) and the exact wording of messages not quoted here.

## Later parts

2. **Feels like an app:** offline logging, and checking the install on a real phone.
3. **Features:** other expenses, then date-based reminders.

Each gets its own design.

## Sources for the free-tier figures (checked 2026-12-24)

- Neon: https://neon.com/faqs/free-plan-limits-and-quotas, https://neon.com/faqs/managed-postgres-providers-point-in-time-recovery
- Supabase: https://supabase.com/pricing
- MongoDB Atlas: https://www.mongodb.com/docs/atlas/release-notes/changelog/
- Vercel: https://vercel.com/legal/terms, https://vercel.com/docs/plans/hobby
- Better Auth rate limits: https://better-auth.com/docs/concepts/rate-limit
