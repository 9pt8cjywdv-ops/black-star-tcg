-- Round every shop price up to the next R100, then set the two 151 prices by hand.
update public.products
  set price_cents = ceil(price_cents / 10000.0)::integer * 10000
  where price_cents % 10000 <> 0;

update public.products set price_cents = 1500000 where slug = '151-ultra-premium-collection';
update public.products set price_cents = 1000000 where slug = '151-etb';
