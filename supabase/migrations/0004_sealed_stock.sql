-- Black Star TCG sealed stock, loaded 20 Dec 2026.
-- Prices: market price x 1.2, except fixed prices set by the owner (UPC Day/Night R12,000,
-- 30th Pokemon Center ETB R7,500, Destined Rivals ETB R2,800, Prismatic Evolutions ETB R2,770).
-- Stock = quantity on hand. Existing products with the same slug are updated.

insert into public.products
  (slug, name, description, game, type, language, set_name, image_url, price_cents, compare_at_cents, stock, is_preorder, release_date, is_featured, is_active, sort_order)
values
  ('one-piece-premium-card-collection-best-selection-vol-4', 'One Piece – Premium Card Collection -Best Selection Vol. 4-', 'Factory-sealed One Piece Card Game Premium Card Collection, Best Selection Vol. 4.', 'one-piece', 'etb-tin', 'English', 'One Piece Promotion Cards', '/products/one-piece-premium-card-collection-best-selection-vol-4.webp', 442135, null, 1, false, null, false, true, 100),
  ('30th-celebration-ditto-premium-collection', '30th Celebration Ditto Premium Collection', 'Factory-sealed Pokémon 30th Celebration Ditto Premium Collection.', 'pokemon', 'etb-tin', 'English', '30th Celebration', '/products/30th-celebration-ditto-premium-collection.webp', 165239, null, 1, false, null, false, true, 101),
  ('30th-celebration-figure-collection-mew', '30th Celebration Figure Collection [Mew]', 'Factory-sealed Pokémon 30th Celebration Figure Collection with a Mew figure.', 'pokemon', 'etb-tin', 'English', '30th Celebration', '/products/30th-celebration-figure-collection-mew.webp', 110507, null, 1, false, null, false, true, 102),
  ('30th-celebration-figure-collection-mewtwo', '30th Celebration Figure Collection [Mewtwo]', 'Factory-sealed Pokémon 30th Celebration Figure Collection with a Mewtwo figure.', 'pokemon', 'etb-tin', 'English', '30th Celebration', '/products/30th-celebration-figure-collection-mewtwo.webp', 104644, null, 1, false, null, false, true, 103),
  ('30th-celebration-greninja-ex-box', '30th Celebration Greninja ex Box', 'Factory-sealed Pokémon 30th Celebration Greninja ex Box.', 'pokemon', 'etb-tin', 'English', '30th Celebration', '/products/30th-celebration-greninja-ex-box.webp', 94836, null, 1, false, null, false, true, 104),
  ('30th-celebration-pokemon-center-etb', '30th Celebration Pokémon Center Elite Trainer Box', 'Factory-sealed Pokémon Center exclusive 30th Celebration Elite Trainer Box.', 'pokemon', 'etb-tin', 'English', '30th Celebration', '/products/30th-celebration-pokemon-center-etb.webp', 750000, null, 1, false, null, false, true, 105),
  ('30th-celebration-sylveon-ex-box', '30th Celebration Sylveon ex Box', 'Factory-sealed Pokémon 30th Celebration Sylveon ex Box.', 'pokemon', 'etb-tin', 'English', '30th Celebration', '/products/30th-celebration-sylveon-ex-box.webp', 100699, null, 1, false, null, false, true, 106),
  ('30th-celebration-upc-day', '30th Celebration Ultra-Premium Collection [Day]', 'Factory-sealed Pokémon 30th Celebration Ultra-Premium Collection, Day version.', 'pokemon', 'etb-tin', 'English', '30th Celebration', '/products/30th-celebration-upc-day.webp', 1200000, null, 2, false, null, false, true, 107),
  ('30th-celebration-upc-night', '30th Celebration Ultra-Premium Collection [Night]', 'Factory-sealed Pokémon 30th Celebration Ultra-Premium Collection, Night version.', 'pokemon', 'etb-tin', 'English', '30th Celebration', '/products/30th-celebration-upc-night.webp', 1200000, null, 1, false, null, false, true, 108),
  ('destined-rivals-booster-box', 'Scarlet & Violet – Destined Rivals Booster Box', 'Factory-sealed English booster display from Scarlet & Violet – Destined Rivals.', 'pokemon', 'booster-box', 'English', 'Destined Rivals', '/products/destined-rivals-booster-box-photo.webp', 790992, null, 1, false, null, false, true, 109),
  ('destined-rivals-etb', 'Destined Rivals Elite Trainer Box', 'Factory-sealed Scarlet & Violet – Destined Rivals Elite Trainer Box.', 'pokemon', 'etb-tin', 'English', 'Destined Rivals', '/products/destined-rivals-etb.webp', 280000, null, 1, false, null, false, true, 110),
  ('first-partner-illustration-collection-series-1', 'First Partner Illustration Collection (Series 1)', 'Factory-sealed Pokémon First Partner Illustration Collection, Series 1.', 'pokemon', 'etb-tin', 'English', 'First Partner Collection 2026', '/products/first-partner-illustration-collection-series-1.webp', 109762, null, 1, false, null, false, true, 111),
  ('first-partner-illustration-collection-series-2', 'First Partner Illustration Collection (Series 2)', 'Factory-sealed Pokémon First Partner Illustration Collection, Series 2.', 'pokemon', 'etb-tin', 'English', 'First Partner Collection 2026', '/products/first-partner-illustration-collection-series-2.webp', 52877, null, 1, false, null, false, true, 112),
  ('first-partner-illustration-collection-series-3', 'First Partner Illustration Collection (Series 3)', 'Factory-sealed Pokémon First Partner Illustration Collection, Series 3.', 'pokemon', 'etb-tin', 'English', 'First Partner Collection 2026', '/products/first-partner-illustration-collection-series-3.webp', 48250, null, 1, false, null, false, true, 113),
  ('mcdonalds-2025-promo-pack-jp', 'McDonalds 2025 Promo Pack (Japanese)', 'Sealed Japanese McDonalds 2025 Pokémon promo card pack.', 'pokemon', 'booster-pack', 'Japanese', 'McDonalds Promo (2025)', '/products/mcdonalds-2025-promo-pack-jp.webp', 84262, null, 1, false, null, false, true, 114),
  ('mega-evolution-etb-mega-gardevoir', 'Mega Evolution Elite Trainer Box [Mega Gardevoir]', 'Factory-sealed Mega Evolution Elite Trainer Box, Mega Gardevoir version.', 'pokemon', 'etb-tin', 'English', 'Mega Evolution', '/products/mega-evolution-etb-mega-gardevoir.webp', 261716, null, 1, false, null, false, true, 115),
  ('fukuoka-box-pokemon-center-jp', 'Fukuoka Box (Pokémon Center) (Japanese)', 'Factory-sealed Pokémon Center Fukuoka special box from Japan.', 'pokemon', 'etb-tin', 'Japanese', 'Pokémon Center Japan', '/products/fukuoka-box-pokemon-center-jp.webp', 206670, null, 1, false, null, false, true, 116),
  ('phantasmal-flames-booster-box', 'Mega Evolution – Phantasmal Flames Booster Box', 'Factory-sealed English booster display from Mega Evolution – Phantasmal Flames.', 'pokemon', 'booster-box', 'English', 'Phantasmal Flames', '/products/phantasmal-flames-booster-box.webp', 749245, null, 1, false, null, false, true, 117),
  ('phantasmal-flames-etb', 'Phantasmal Flames Elite Trainer Box', 'Factory-sealed Mega Evolution – Phantasmal Flames Elite Trainer Box.', 'pokemon', 'etb-tin', 'English', 'Phantasmal Flames', '/products/phantasmal-flames-etb.webp', 333654, null, 1, false, null, false, true, 118),
  ('pitch-black-etb', 'Pitch Black Elite Trainer Box', 'Factory-sealed Mega Evolution – Pitch Black Elite Trainer Box.', 'pokemon', 'etb-tin', 'English', 'Pitch Black', '/products/pitch-black-etb.webp', 155580, null, 1, false, null, false, true, 119),
  ('pokemon-go-etb', 'Pokémon GO Elite Trainer Box', 'Factory-sealed Pokémon GO Elite Trainer Box.', 'pokemon', 'etb-tin', 'English', 'Pokémon GO', '/products/pokemon-go-etb.webp', 378961, null, 1, false, null, false, true, 120),
  ('prismatic-evolutions-etb', 'Prismatic Evolutions Elite Trainer Box', 'Factory-sealed Scarlet & Violet – Prismatic Evolutions Elite Trainer Box.', 'pokemon', 'etb-tin', 'English', 'Prismatic Evolutions', '/products/prismatic-evolutions-etb.webp', 277000, null, 1, false, null, false, true, 121),
  ('prismatic-evolutions-super-premium-collection', 'Prismatic Evolutions Super-Premium Collection', 'Factory-sealed Scarlet & Violet – Prismatic Evolutions Super-Premium Collection.', 'pokemon', 'etb-tin', 'English', 'Prismatic Evolutions', '/products/prismatic-evolutions-super-premium-collection.webp', 519104, null, 1, false, null, false, true, 122),
  ('surging-sparks-etb', 'Surging Sparks Elite Trainer Box', 'Factory-sealed Scarlet & Violet – Surging Sparks Elite Trainer Box.', 'pokemon', 'etb-tin', 'English', 'Surging Sparks', '/products/surging-sparks-etb.webp', 276300, null, 1, false, null, false, true, 123),
  ('151-etb', 'Scarlet & Violet 151 Elite Trainer Box', 'Factory-sealed Scarlet & Violet – 151 Elite Trainer Box.', 'pokemon', 'etb-tin', 'English', 'SV: 151', '/products/151-etb.webp', 1024458, null, 1, false, null, false, true, 124),
  ('151-ultra-premium-collection', 'Scarlet & Violet 151 Ultra-Premium Collection', 'Factory-sealed Scarlet & Violet – 151 Ultra-Premium Collection.', 'pokemon', 'etb-tin', 'English', 'SV: 151', '/products/151-ultra-premium-collection.webp', 1718203, null, 1, false, null, false, true, 125)
on conflict (slug) do update set
  name = excluded.name,
  description = excluded.description,
  game = excluded.game,
  type = excluded.type,
  language = excluded.language,
  set_name = excluded.set_name,
  image_url = excluded.image_url,
  price_cents = excluded.price_cents,
  compare_at_cents = null,
  stock = excluded.stock,
  is_preorder = false,
  release_date = null,
  is_active = true;
