-- Missed fill-ups, other expenses, date reminders and phone notifications.
-- Run this once in the Supabase SQL editor BEFORE using the version of Octane that needs it.
-- It only adds to what is there: existing entries stay as they are. Running it twice is harmless.

-- Fuel: "I missed logging a fill-up before this"
alter table public.logs add column if not exists missed_fill boolean not null default false;
