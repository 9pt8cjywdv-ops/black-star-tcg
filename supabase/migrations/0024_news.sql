-- Pokémon news posts and the live card price board.

create table if not exists public.news_posts (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title text not null check (char_length(title) between 3 and 200),
  summary text not null default '',
  body text not null default '',
  category text not null default 'roundup'
    check (category in ('roundup', 'trending', 'new-releases', 'top-cards', 'coming-soon')),
  cover_image text,
  sources jsonb not null default '[]'::jsonb,
  is_published boolean not null default true,
  published_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists news_posts_published_idx on public.news_posts (is_published, published_at desc);

alter table public.news_posts enable row level security;
drop policy if exists "published news is public" on public.news_posts;
create policy "published news is public" on public.news_posts
  for select using (is_published or public.is_admin());
drop policy if exists "admins manage news" on public.news_posts;
create policy "admins manage news" on public.news_posts
  for all using (public.is_admin()) with check (public.is_admin());

-- Latest prices for chase cards from recent sets (refreshed daily from TCGdex).
create table if not exists public.card_prices (
  card_id text primary key,
  name text not null,
  set_id text not null,
  set_name text not null,
  local_id text not null,
  rarity text,
  image_url text,
  usd_market numeric(12, 2),
  eur_avg7 numeric(12, 2),
  eur_avg30 numeric(12, 2),
  updated_at timestamptz not null default now()
);

alter table public.card_prices enable row level security;
drop policy if exists "card prices are public" on public.card_prices;
create policy "card prices are public" on public.card_prices for select using (true);
