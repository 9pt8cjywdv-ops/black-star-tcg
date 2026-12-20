-- One raffle entry per R500 of products (was R250).
create or replace function public.raffle_tickets_for(p_subtotal_cents integer)
returns integer language sql immutable as $$
  select greatest(0, floor(coalesce(p_subtotal_cents, 0) / 50000.0))::integer
$$;
