-- Payments: look up orders by gateway checkout id, and keep gateway settings
-- (such as the webhook signing secret) where only the server can read them.

create index if not exists orders_payment_ref_idx
  on public.orders (payment_provider, payment_reference);

create table if not exists public.app_settings (
  key text primary key,
  value text not null,
  updated_at timestamptz not null default now()
);

-- Row level security with no policies: only the service role (server) can read or write.
alter table public.app_settings enable row level security;
revoke all on public.app_settings from public, anon, authenticated;
