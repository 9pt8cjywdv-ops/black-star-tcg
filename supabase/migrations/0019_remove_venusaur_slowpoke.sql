-- Owner is keeping the Venusaur EX 141 and Slowpoke 079/165. Hide a listing an order already references, otherwise delete it.
update public.products p set is_active = false, stock = 0
where p.slug in ('venusaur-ex-141-full-art-xy-heavily-played', 'slowpoke-079-165-master-ball-jp')
  and exists (select 1 from public.order_items oi where oi.product_id = p.id);

delete from public.products p
where p.slug in ('venusaur-ex-141-full-art-xy-heavily-played', 'slowpoke-079-165-master-ball-jp')
  and not exists (select 1 from public.order_items oi where oi.product_id = p.id);
