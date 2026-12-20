-- Owner is keeping Team Magma's Groudon. Hide it if an order already references it, otherwise delete it.
update public.products p set is_active = false, stock = 0
where p.slug = 'team-magmas-groudon-9-lightly-played'
  and exists (select 1 from public.order_items oi where oi.product_id = p.id);

delete from public.products p
where p.slug = 'team-magmas-groudon-9-lightly-played'
  and not exists (select 1 from public.order_items oi where oi.product_id = p.id);
