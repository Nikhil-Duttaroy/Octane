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

-- Reminders that depend on a date, a distance or both
alter table public.service_schedules alter column interval_km drop not null;
alter table public.service_schedules add column if not exists due_date date;
alter table public.service_schedules add column if not exists interval_months integer;
alter table public.service_schedules add column if not exists notified_stage integer;
alter table public.service_schedules add column if not exists notified_on date;
alter table public.service_schedules drop constraint if exists schedules_distance_or_date;
alter table public.service_schedules add constraint schedules_distance_or_date
  check (interval_km is not null or due_date is not null);

-- The phones and browsers that asked for notifications
create table if not exists public.push_subscriptions (
  endpoint text primary key,
  user_id uuid references auth.users(id) on delete cascade not null,
  p256dh text not null,
  auth text not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.push_subscriptions enable row level security;
drop policy if exists "Users can manage own push subscriptions." on public.push_subscriptions;
create policy "Users can manage own push subscriptions."
  on public.push_subscriptions for all
  using ( auth.uid() = user_id )
  with check ( auth.uid() = user_id );
