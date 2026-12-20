-- Emails sent (so each one goes out once), back-in-stock alerts, newsletter subscribers and
-- "sell to us" submissions.

create table if not exists public.email_log (
  key text primary key,
  recipient text not null,
  sent_at timestamptz not null default now()
);
alter table public.email_log enable row level security;

create table if not exists public.stock_alerts (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  email text not null,
  created_at timestamptz not null default now(),
  notified_at timestamptz,
  unique (product_id, email)
);
alter table public.stock_alerts enable row level security;

create table if not exists public.subscribers (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  unsubscribe_token uuid not null default gen_random_uuid(),
  created_at timestamptz not null default now(),
  unsubscribed_at timestamptz
);
alter table public.subscribers enable row level security;

create table if not exists public.sell_requests (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null,
  phone text not null default '',
  wants text not null default 'cash' check (wants in ('cash', 'credit', 'either')),
  cards text not null,
  photo_urls jsonb not null default '[]'::jsonb,
  status text not null default 'new' check (status in ('new', 'replied', 'bought', 'declined')),
  created_at timestamptz not null default now()
);
alter table public.sell_requests enable row level security;
-- All four tables are only reached with the service key from the server.
