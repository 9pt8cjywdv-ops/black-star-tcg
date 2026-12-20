-- A short note shown in place of the stock count, e.g. "Available January".
alter table public.products add column if not exists stock_note text
  check (stock_note is null or length(stock_note) <= 60);

update public.products set stock_note = 'Available January'
where slug in ('30th-celebration-upc-day', '30th-celebration-figure-collection-mew', '30th-celebration-figure-collection-mewtwo');
