-- Put back the apostrophe in the McDonald's promo pack listing.
update public.products set
  name = 'McDonald''s 2025 Promo Pack (Japanese)',
  set_name = 'McDonald''s Promo (2025)',
  description = 'Sealed Japanese McDonald''s 2025 Pokémon promo card pack.'
where slug = 'mcdonalds-2025-promo-pack-jp';
