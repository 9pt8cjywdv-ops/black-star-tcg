-- The shop now opens for orders on 11 January (see src/lib/opening.ts), so the blanket
-- "Available January" label from 0032 comes off. The three items that had it before keep it.
update public.products set stock_note = null
where stock_note = 'Available January'
  and slug not in ('30th-celebration-upc-day', '30th-celebration-figure-collection-mew', '30th-celebration-figure-collection-mewtwo');
