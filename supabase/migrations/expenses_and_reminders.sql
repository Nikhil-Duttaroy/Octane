-- Missed fill-ups, other expenses, date reminders and phone notifications.
-- Run this once in the Supabase SQL editor BEFORE using the version of Octane that needs it.
-- It only adds to what is there: existing entries stay as they are. Running it twice is harmless.

-- Fuel: "I missed logging a fill-up before this"
alter table public.logs add column if not exists missed_fill boolean not null default false;

-- Expenses such as parking or insurance have no odometer reading. Everything else still needs one.
alter table public.logs alter column odometer_reading drop not null;
alter table public.logs drop constraint if exists logs_odometer_needed;
alter table public.logs add constraint logs_odometer_needed
  check (type = 'EXPENSE' or odometer_reading is not null);
