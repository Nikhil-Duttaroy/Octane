-- Service Reminders / Schedules Table

create table public.service_schedules (
  id uuid default uuid_generate_v4() primary key,
  vehicle_id uuid references public.vehicles(id) on delete cascade not null,
  service_type text not null, -- e.g. "Chain Lube", "Oil Change"
  interval_km numeric not null, -- e.g. 500 (km)
  last_service_date date, -- Cache last service info for easier display
  last_service_odo numeric,
  
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- RLS
alter table public.service_schedules enable row level security;

create policy "Users can view own service schedules."
  on service_schedules for select
  using ( exists ( select 1 from vehicles where vehicles.id = service_schedules.vehicle_id and vehicles.user_id = auth.uid() ) );

create policy "Users can insert own service schedules."
  on service_schedules for insert
  with check ( exists ( select 1 from vehicles where vehicles.id = service_schedules.vehicle_id and vehicles.user_id = auth.uid() ) );

create policy "Users can update own service schedules."
  on service_schedules for update
  using ( exists ( select 1 from vehicles where vehicles.id = service_schedules.vehicle_id and vehicles.user_id = auth.uid() ) );

create policy "Users can delete own service schedules."
  on service_schedules for delete
  using ( exists ( select 1 from vehicles where vehicles.id = service_schedules.vehicle_id and vehicles.user_id = auth.uid() ) );
