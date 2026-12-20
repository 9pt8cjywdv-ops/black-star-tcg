-- Owner is keeping the Charizard VMAX SV107. Hide it if an order already references it, otherwise delete it.
update public.products p set is_active = false, stock = 0
where p.slug = 'charizard-vmax-sv107-shining-fates'
  and exists (select 1 from public.order_items oi where oi.product_id = p.id);

delete from public.products p
where p.slug = 'charizard-vmax-sv107-shining-fates'
  and not exists (select 1 from public.order_items oi where oi.product_id = p.id);
