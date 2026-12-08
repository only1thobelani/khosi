-- =============================================================
-- KHOSI SITE — DATABASE SETUP
-- Run this once in Supabase → SQL Editor → New query → Run.
-- Safe to run again: it only creates what's missing.
-- =============================================================

-- ---------- Who may use the Khosi area ----------
create table if not exists public.admins (
  email text primary key
);
alter table public.admins enable row level security;   -- no policies: invisible to the public

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where lower(email) = lower(auth.jwt() ->> 'email'));
$$;

-- ---------- Profile, rates and booking mode (one row) ----------
create table if not exists public.settings (
  id int primary key default 1 check (id = 1),
  data jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.settings enable row level security;
drop policy if exists "anyone reads settings" on public.settings;
create policy "anyone reads settings" on public.settings for select using (true);
drop policy if exists "admin edits settings" on public.settings;
create policy "admin edits settings" on public.settings for all using (public.is_admin()) with check (public.is_admin());

insert into public.settings (id, data) values (1, $json${
  "site": {
    "name": "Khosi",
    "tagline": "Model · Runway · Editorial · Commercial",
    "location": "Johannesburg, South Africa",
    "email": "bookings@example.com",
    "instagram": "https://instagram.com/",
    "quote": "Presence is the quiet thing you can't look away from.",
    "bio": "Khosi is a Johannesburg-based model working across runway, editorial and commercial campaigns. Known for her poise on the catwalk and her range in front of the camera, she brings calm professionalism and quiet presence to every set.",
    "stats": [
      {
        "label": "Height",
        "value": "178 cm"
      },
      {
        "label": "Bust",
        "value": "82 cm"
      },
      {
        "label": "Waist",
        "value": "61 cm"
      },
      {
        "label": "Hips",
        "value": "89 cm"
      },
      {
        "label": "Shoe",
        "value": "UK 6"
      },
      {
        "label": "Eyes",
        "value": "Brown"
      }
    ],
    "whatsapp": ""
  },
  "rates": [
    {
      "title": "Runway",
      "price": "R 4,500",
      "unit": "per show",
      "features": [
        "Fittings included (up to 2 hrs)",
        "Hair & make-up call time",
        "Single show or presentation"
      ]
    },
    {
      "title": "Editorial & Campaign",
      "price": "R 9,000",
      "unit": "full day (8 hrs)",
      "featured": true,
      "features": [
        "Half day available — R 5,500",
        "Studio or location",
        "Usage rights quoted separately"
      ]
    },
    {
      "title": "Commercial & Brand",
      "price": "R 1,500",
      "unit": "per hour (min. 2 hrs)",
      "features": [
        "Product, catalogue & e-commerce",
        "Social content shoots",
        "Event & brand appearances"
      ]
    }
  ],
  "rate_notes": [
    "Travel outside Gauteng is billed at cost, plus accommodation where required.",
    "Bookings are confirmed with a 50% deposit; the balance is due on the day.",
    "Cancellations within 48 hours are charged at 50% of the agreed fee.",
    "Image usage and buy-out terms are agreed per project."
  ],
  "booking_mode": "request"
}$json$::jsonb)
on conflict (id) do nothing;

-- ---------- Gallery ----------
create table if not exists public.gallery (
  id uuid primary key default gen_random_uuid(),
  src text not null,            -- public link to the photo
  path text,                    -- where it lives in storage
  caption text default '',
  category text default 'Editorial',
  shape text default 'square' check (shape in ('tall','wide','square')),
  sort int not null default 0,
  created_at timestamptz not null default now()
);
alter table public.gallery enable row level security;
drop policy if exists "anyone reads gallery" on public.gallery;
create policy "anyone reads gallery" on public.gallery for select using (true);
drop policy if exists "admin edits gallery" on public.gallery;
create policy "admin edits gallery" on public.gallery for all using (public.is_admin()) with check (public.is_admin());

-- ---------- Travel ----------
create table if not exists public.travel (
  id uuid primary key default gen_random_uuid(),
  city text not null,
  region text default '',
  start_date date not null,
  end_date date not null,
  note text default '',
  check (end_date >= start_date)
);
alter table public.travel enable row level security;
drop policy if exists "anyone reads travel" on public.travel;
create policy "anyone reads travel" on public.travel for select using (true);
drop policy if exists "admin edits travel" on public.travel;
create policy "admin edits travel" on public.travel for all using (public.is_admin()) with check (public.is_admin());

-- ---------- Bookings (private: contact details never public) ----------
create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  start_date date not null,
  end_date date not null,
  status text not null check (status in ('requested','hold','booked','unavailable','declined')),
  client text default '',
  type text default '',
  show_client boolean not null default false,
  contact_name text default '',
  contact_email text default '',
  contact_phone text default '',
  location text default '',
  message text default '',
  source text not null default 'admin',   -- 'admin' or 'website'
  created_at timestamptz not null default now(),
  check (end_date >= start_date)
);
create index if not exists bookings_dates on public.bookings (start_date, end_date);
alter table public.bookings enable row level security;
drop policy if exists "admin manages bookings" on public.bookings;
create policy "admin manages bookings" on public.bookings for all using (public.is_admin()) with check (public.is_admin());
-- Visitors book through the website's /api/book function, never directly.

-- What the public calendar may see: dates and status only.
-- Client names only when she ticks "show client"; requests stay anonymous.
create or replace view public.public_calendar as
  select id, start_date, end_date, status,
         case when show_client and status <> 'requested' then client else null end as client,
         case when status = 'requested' then null else type end as type,
         (show_client and status <> 'requested') as show_client
  from public.bookings
  where status <> 'declined';
grant select on public.public_calendar to anon, authenticated;

-- ---------- Photo storage ----------
insert into storage.buckets (id, name, public)
values ('gallery', 'gallery', true)
on conflict (id) do nothing;

drop policy if exists "admin uploads photos" on storage.objects;
create policy "admin uploads photos" on storage.objects for insert to authenticated
  with check (bucket_id = 'gallery' and public.is_admin());
drop policy if exists "admin changes photos" on storage.objects;
create policy "admin changes photos" on storage.objects for update to authenticated
  using (bucket_id = 'gallery' and public.is_admin());
drop policy if exists "admin deletes photos" on storage.objects;
create policy "admin deletes photos" on storage.objects for delete to authenticated
  using (bucket_id = 'gallery' and public.is_admin());

-- =============================================================
-- LAST STEP (after creating her login in Authentication → Users):
-- put her login email between the quotes and run this line.
--
--   insert into public.admins (email) values ('her-login-email@gmail.com');
-- =============================================================
