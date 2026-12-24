-- Profiles (including email addresses) were readable by anyone with the public API key.
-- Run this once in the Supabase SQL editor on an existing project.

drop policy if exists "Public profiles are viewable by everyone." on public.profiles;
drop policy if exists "Users can view own profile." on public.profiles;

create policy "Users can view own profile."
  on public.profiles for select
  using ( auth.uid() = id );
