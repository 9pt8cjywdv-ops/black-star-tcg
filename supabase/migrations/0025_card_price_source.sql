-- 'recent' = chase cards from the newest sets; 'watchlist' = all-time valuable cards.
alter table public.card_prices add column if not exists source text not null default 'recent'
  check (source in ('recent', 'watchlist'));
