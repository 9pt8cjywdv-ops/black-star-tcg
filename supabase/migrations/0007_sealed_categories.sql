-- New sealed categories: Ultra-Premium Collection, Premium collection, Figure box.
alter table public.products drop constraint if exists products_type_check;
alter table public.products add constraint products_type_check check (type in (
  'booster-box', 'booster-pack', 'blister', 'etb-tin', 'upc', 'premium-collection', 'figure-box', 'single', 'graded'
));

update public.products set type = 'upc' where slug in (
  '30th-celebration-upc-day', '30th-celebration-upc-night', '151-ultra-premium-collection');

update public.products set type = 'premium-collection' where slug in (
  '30th-celebration-ditto-premium-collection', 'prismatic-evolutions-super-premium-collection',
  'one-piece-premium-card-collection-best-selection-vol-4', 'fukuoka-box-pokemon-center-jp',
  '30th-celebration-greninja-ex-box', '30th-celebration-sylveon-ex-box',
  'first-partner-illustration-collection-series-1', 'first-partner-illustration-collection-series-2',
  'first-partner-illustration-collection-series-3');

update public.products set type = 'figure-box' where slug in (
  '30th-celebration-figure-collection-mew', '30th-celebration-figure-collection-mewtwo');
