-- Auto Perfection Centre: database schema for Supabase (Postgres).
-- Run this once in the Supabase SQL editor (Project > SQL Editor > New query).

-- Owners / staff allowed to sign in to the owner area.
create table if not exists public.staff (
  email text primary key
);

-- Booking requests from the website.
create table if not exists public.bookings (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(name) between 2 and 80),
  phone       text not null check (char_length(phone) between 9 and 20),
  vehicle     text not null default '' check (char_length(vehicle) <= 80),
  service     text not null check (service in ('Diagnostics','Mechanical repair','Spray painting','Detailing','Not sure')),
  preferred   date,
  notes       text not null default '' check (char_length(notes) <= 1000),
  status      text not null default 'new' check (status in ('new','confirmed','done','cancelled')),
  source      text not null default 'website',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists bookings_created_idx on public.bookings (created_at desc);

-- Row Level Security: nobody reads bookings unless they are listed in staff.
alter table public.bookings enable row level security;
alter table public.staff enable row level security;

-- Staff can read every booking.
create policy "staff can read bookings"
  on public.bookings for select to authenticated
  using (exists (select 1 from public.staff s where s.email = (auth.jwt() ->> 'email')));

-- Staff can change a booking's status (no insert or delete from the browser).
create policy "staff can update bookings"
  on public.bookings for update to authenticated
  using (exists (select 1 from public.staff s where s.email = (auth.jwt() ->> 'email')))
  with check (exists (select 1 from public.staff s where s.email = (auth.jwt() ->> 'email')));

-- A signed-in user can see only their own staff row (used to check access).
create policy "staff can see own row"
  on public.staff for select to authenticated
  using (email = (auth.jwt() ->> 'email'));

-- No policies for anonymous users: the public booking form goes through /api/bookings,
-- which uses the service role key on the server (that key bypasses RLS and must stay secret).

-- Add the owner. Replace the email with the owner's real address, in lower case.
-- insert into public.staff (email) values ('owner@example.com');
