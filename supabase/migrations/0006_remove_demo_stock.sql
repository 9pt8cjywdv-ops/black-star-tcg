-- Remove the demo products and demo auction lots that came with seed.sql.
-- The Destined Rivals Booster Box is kept: it is real stock since 0004_sealed_stock.sql.
-- A demo item that already appears on an order cannot be deleted without breaking that
-- order, so it is hidden from the shop (products) or cancelled (auction lots) instead.

create temporary table demo_slugs (slug text primary key) on commit drop;
insert into demo_slugs values
  ('mega-evolution-flowing-fists-booster-box'),
  ('chaos-rising-booster-pack'),
  ('flowing-fists-3-pack-blister'),
  ('mega-forces-tin-mega-dragonite'),
  ('mega-symphonia-booster-box-japanese'),
  ('one-piece-op13-carrying-on-his-will-booster-box'),
  ('dragon-ball-fusion-world-fb09-booster-box'),
  ('dragon-ball-fusion-world-booster-pack'),
  ('topps-premier-league-2026-debut-edition-box'),
  ('origin-forme-palkia-v-alt-full-art-167-189'),
  ('psa-9-espeon-ex-sir-155-french'),
  ('dragon-ball-fb12-reach-the-god-booster-box'),
  ('one-piece-eb05-heroines-edition-vol2-booster-box'),
  ('one-piece-op18-the-dominance-of-god-booster-box');

update public.products p set is_active = false, is_featured = false, stock = 0
where p.slug in (select slug from demo_slugs)
  and exists (select 1 from public.order_items oi where oi.product_id = p.id);

delete from public.products p
where p.slug in (select slug from demo_slugs)
  and not exists (select 1 from public.order_items oi where oi.product_id = p.id);

-- Demo auction lots 101-103.
update public.auctions a set status = 'cancelled'
where a.lot_number in (101, 102, 103)
  and a.status <> 'settled'
  and exists (select 1 from public.orders o where o.auction_id = a.id);

delete from public.auctions a
where a.lot_number in (101, 102, 103)
  and not exists (select 1 from public.orders o where o.auction_id = a.id);
