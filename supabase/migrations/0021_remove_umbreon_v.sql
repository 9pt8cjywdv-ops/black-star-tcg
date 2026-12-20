-- Owner is keeping the Umbreon V 152/132. Hide it if an order already references it, otherwise delete it.
update public.products p set is_active = false, stock = 0
where p.slug = 'umbreon-v-152-132-nine-colours-gathering-cn'
  and exists (select 1 from public.order_items oi where oi.product_id = p.id);

delete from public.products p
where p.slug = 'umbreon-v-152-132-nine-colours-gathering-cn'
  and not exists (select 1 from public.order_items oi where oi.product_id = p.id);
