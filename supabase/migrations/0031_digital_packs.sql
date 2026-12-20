-- Digital pack openings: buy a pack, rip it online, win a real card from Black Star's own stock.
-- Switched off for customers until app_settings 'packs_live' = 'true'.

alter table public.orders drop constraint if exists orders_source_check;
alter table public.orders add constraint orders_source_check check (source in ('shop', 'auction', 'pack'));

create table if not exists public.pack_tiers (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  description text not null default '',
  price_cents integer not null check (price_cents >= 1000),
  buyback_pct integer not null default 85 check (buyback_pct between 0 and 100),
  is_active boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

-- The cards a tier can give. A card's chance = its weight / total weight of cards still in stock.
create table if not exists public.pack_pool (
  tier_id uuid not null references public.pack_tiers(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  weight integer not null default 1 check (weight between 1 and 100000),
  primary key (tier_id, product_id)
);

alter table public.order_items add column if not exists pack_tier_id uuid references public.pack_tiers(id);

create table if not exists public.pack_openings (
  id uuid primary key default gen_random_uuid(),
  tier_id uuid not null references public.pack_tiers(id),
  user_id uuid not null references auth.users(id),
  order_id uuid not null references public.orders(id),
  status text not null default 'unopened'
    check (status in ('unopened', 'opened', 'claimed', 'buyback_requested', 'bought_back', 'refunded')),
  product_id uuid references public.products(id),
  card_name text,
  card_image text,
  value_cents integer,
  buyback_cents integer,
  claim_order_id uuid references public.orders(id),
  roll bigint,
  created_at timestamptz not null default now(),
  opened_at timestamptz
);
create index if not exists pack_openings_user_idx on public.pack_openings (user_id, created_at desc);

alter table public.pack_tiers enable row level security;
alter table public.pack_pool enable row level security;
alter table public.pack_openings enable row level security;
create policy "active tiers are public" on public.pack_tiers for select using (is_active or public.is_admin());
create policy "pools are public" on public.pack_pool for select using (true);
create policy "own openings readable" on public.pack_openings for select using (user_id = auth.uid() or public.is_admin());

-- When a pack order is paid, give the buyer one unopened pack per pack bought.
create or replace function public.orders_pack_openings() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_item record;
begin
  if new.source = 'pack' and old.status = 'pending_payment' and new.status = 'paid' and new.user_id is not null then
    for v_item in select pack_tier_id, quantity from order_items where order_id = new.id and pack_tier_id is not null loop
      insert into pack_openings (tier_id, user_id, order_id)
      select v_item.pack_tier_id, new.user_id, new.id from generate_series(1, v_item.quantity);
    end loop;
    -- A paid shipping order for a won card: mark the card as on its way.
    update pack_openings set status = 'claimed' where claim_order_id = new.id;
  end if;
  return new;
end $$;
drop trigger if exists orders_pack_openings on public.orders;
create trigger orders_pack_openings after update of status on public.orders
  for each row execute function public.orders_pack_openings();

-- Packs that can still be sold: cards in stock across the pool, minus packs bought but not yet opened.
create or replace function public.pack_tier_capacity(p_tier_id uuid) returns integer
language sql stable security definer set search_path = public as $$
  select greatest(0,
    coalesce((select sum(greatest(p.stock, 0)) from pack_pool pp join products p on p.id = pp.product_id
              where pp.tier_id = p_tier_id and p.is_active), 0)
    - (select count(*) from pack_openings where tier_id = p_tier_id and status = 'unopened')
    - coalesce((select sum(oi.quantity) from order_items oi join orders o on o.id = oi.order_id
                where oi.pack_tier_id = p_tier_id and o.status = 'pending_payment'
                  and o.created_at > now() - interval '30 minutes'), 0)
  )::integer;
$$;

-- Rips a pack. p_roll is a random number from the server (0 to 999,999,999).
create or replace function public.open_pack(p_opening_id uuid, p_user_id uuid, p_roll bigint)
returns public.pack_openings
language plpgsql security definer set search_path = public as $$
declare
  v pack_openings%rowtype;
  v_total bigint;
  v_target bigint;
  v_pick record;
begin
  select * into v from pack_openings where id = p_opening_id for update;
  if not found or v.user_id <> p_user_id then raise exception 'Pack not found' using errcode = 'P0002'; end if;
  if v.status <> 'unopened' then return v; end if;

  select coalesce(sum(pp.weight), 0) into v_total
  from pack_pool pp join products p on p.id = pp.product_id
  where pp.tier_id = v.tier_id and p.is_active and p.stock > 0;
  if v_total = 0 then raise exception 'This pack has no cards left. We''ll refund you.' using errcode = 'P0001'; end if;

  v_target := p_roll % v_total;
  for v_pick in
    select p.id, p.name, p.image_url, p.price_cents, pp.weight,
           sum(pp.weight) over (order by p.id) as running
    from pack_pool pp join products p on p.id = pp.product_id
    where pp.tier_id = v.tier_id and p.is_active and p.stock > 0
    order by p.id
  loop
    exit when v_target < v_pick.running;
  end loop;

  update products set stock = stock - 1 where id = v_pick.id and stock > 0;
  if not found then raise exception 'Please try again' using errcode = 'P0001'; end if;

  update pack_openings set status = 'opened', product_id = v_pick.id, card_name = v_pick.name,
    card_image = v_pick.image_url, value_cents = v_pick.price_cents,
    buyback_cents = (v_pick.price_cents * (select buyback_pct from pack_tiers where id = v.tier_id)) / 100,
    roll = p_roll, opened_at = now()
  where id = p_opening_id returning * into v;
  return v;
end $$;

revoke execute on function public.open_pack(uuid, uuid, bigint) from public, anon, authenticated;
revoke execute on function public.pack_tier_capacity(uuid) from public, anon, authenticated;
