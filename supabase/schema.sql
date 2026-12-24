-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- 1. Profiles Table (Public profile info for each user)
create table public.profiles (
  id uuid references auth.users not null primary key,
  email text,
  full_name text,
  avatar_url text,
  preferences jsonb default '{}'::jsonb,
  updated_at timestamp with time zone
);

-- 2. Vehicles Table
create table public.vehicles (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  name text not null,
  type text not null, -- 'Bike', 'Car'
  make text,
  model text,
  initial_odometer numeric default 0,
  current_odometer numeric default 0, -- Denormalized for quick access
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 3. Logs Table (Fuel, Service, etc.)
create type log_type as enum ('FUEL', 'SERVICE', 'EXPENSE', 'TRIP');

create table public.logs (
  id uuid default uuid_generate_v4() primary key,
  vehicle_id uuid references public.vehicles(id) on delete cascade not null,
  date date not null default current_date,
  type log_type not null,
  odometer_reading numeric, -- only expenses can be without one
  cost numeric default 0,
  notes text,
  
  -- Fuel Specific
  liters numeric,
  price_per_liter numeric,
  is_full_tank boolean default false,
  missed_fill boolean not null default false, -- a fill-up before this one was never logged
  
  -- Service and expense specific
  service_type text, -- 'Chain Lube', 'Parking', etc.
  
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  constraint logs_odometer_needed check (type = 'EXPENSE' or odometer_reading is not null)
);

-- 4. Enable Row Level Security (RLS)
alter table public.profiles enable row level security;
alter table public.vehicles enable row level security;
alter table public.logs enable row level security;

-- 5. RLS Policies (Users can only see/edit their own data)

-- Profiles
create policy "Users can view own profile."
  on profiles for select
  using ( auth.uid() = id );

create policy "Users can insert their own profile."
  on profiles for insert
  with check ( auth.uid() = id );

create policy "Users can update own profile."
  on profiles for update
  using ( auth.uid() = id );

-- Vehicles
create policy "Users can view own vehicles."
  on vehicles for select
  using ( auth.uid() = user_id );

create policy "Users can insert own vehicles."
  on vehicles for insert
  with check ( auth.uid() = user_id );

create policy "Users can update own vehicles."
  on vehicles for update
  using ( auth.uid() = user_id );

create policy "Users can delete own vehicles."
  on vehicles for delete
  using ( auth.uid() = user_id );

-- Logs
-- We check vehicle ownership to allow log access
create policy "Users can view logs of own vehicles."
  on logs for select
  using ( exists ( select 1 from vehicles where vehicles.id = logs.vehicle_id and vehicles.user_id = auth.uid() ) );

create policy "Users can insert logs for own vehicles."
  on logs for insert
  with check ( exists ( select 1 from vehicles where vehicles.id = logs.vehicle_id and vehicles.user_id = auth.uid() ) );

create policy "Users can update logs of own vehicles."
  on logs for update
  using ( exists ( select 1 from vehicles where vehicles.id = logs.vehicle_id and vehicles.user_id = auth.uid() ) );

create policy "Users can delete logs of own vehicles."
  on logs for delete
  using ( exists ( select 1 from vehicles where vehicles.id = logs.vehicle_id and vehicles.user_id = auth.uid() ) );

-- 6. Trigger to handle new user signup automatically
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, avatar_url)
  values (new.id, new.email, new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'avatar_url');
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();
