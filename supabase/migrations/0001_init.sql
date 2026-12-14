-- Black Star TCG — core schema
-- Money is stored in ZAR cents (integers). Times are timestamptz.
-- Prices, stock, order totals and bids are all enforced in this file, not in the browser.


-- ---------------------------------------------------------------------------
-- Profiles (one per auth user)
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  full_name text,
  phone text,
  role text not null default 'customer' check (role in ('customer', 'admin')),
  created_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, coalesce(new.email, ''), new.raw_user_meta_data ->> 'full_name')
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles where id = auth.uid() and role = 'admin'
  );
$$;

-- ---------------------------------------------------------------------------
-- Products
-- ---------------------------------------------------------------------------
create table public.products (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (length(name) between 2 and 200),
  description text not null default '',
  game text not null check (game in ('pokemon', 'one-piece', 'dragon-ball', 'sports')),
  type text not null check (type in ('booster-box', 'booster-pack', 'blister', 'etb-tin', 'single', 'graded')),
  language text not null default 'English',
  set_name text,
  image_url text,
  price_cents integer not null check (price_cents >= 0),
  compare_at_cents integer check (compare_at_cents is null or compare_at_cents > 0),
  stock integer not null default 0 check (stock >= 0),
  is_preorder boolean not null default false,
  release_date date,
  is_featured boolean not null default false,
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index products_listing_idx on public.products (is_active, game, type, sort_order);

create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger products_touch before update on public.products
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------------
-- Auctions and bids
-- ---------------------------------------------------------------------------
create table public.auctions (
  id uuid primary key default gen_random_uuid(),
  lot_number integer not null unique check (lot_number > 0),
  title text not null check (length(title) between 2 and 200),
  description text not null default '',
  image_url text,
  starting_bid_cents integer not null check (starting_bid_cents > 0),
  current_bid_cents integer,
  current_bidder_id uuid references auth.users (id),
  bid_count integer not null default 0,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  status text not null default 'draft' check (status in ('draft', 'published', 'settled', 'cancelled')),
  winner_order_id uuid,
  created_at timestamptz not null default now(),
  check (ends_at > starts_at)
);

create index auctions_status_idx on public.auctions (status, ends_at);

create table public.bids (
  id uuid primary key default gen_random_uuid(),
  auction_id uuid not null references public.auctions (id) on delete cascade,
  user_id uuid not null references auth.users (id),
  amount_cents integer not null check (amount_cents > 0),
  created_at timestamptz not null default now()
);

create index bids_auction_idx on public.bids (auction_id, created_at desc);

-- Minimum raise over the current bid, tiered by price (all values in cents).
create or replace function public.bid_increment_cents(p_current integer)
returns integer
language sql
immutable
as $$
  select case
    when p_current < 100000 then 5000        -- under R1,000: R50
    when p_current < 1000000 then 10000      -- under R10,000: R100
    when p_current < 10000000 then 100000    -- under R100,000: R1,000
    else 250000                              -- R100,000 and up: R2,500
  end;
$$;

-- Bids inside the last 2 minutes push the close out to 2 minutes from the bid.
create or replace function public.place_bid(p_auction_id uuid, p_amount_cents integer)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_auction public.auctions%rowtype;
  v_min integer;
  v_now timestamptz := clock_timestamp();
  v_snipe interval := interval '2 minutes';
begin
  if v_user is null then
    raise exception 'Please sign in to bid' using errcode = '28000';
  end if;

  select * into v_auction from public.auctions where id = p_auction_id for update;
  if not found or v_auction.status <> 'published' then
    raise exception 'This lot is not open for bidding' using errcode = 'P0001';
  end if;
  if v_now < v_auction.starts_at then
    raise exception 'Bidding has not opened yet' using errcode = 'P0001';
  end if;
  if v_now >= v_auction.ends_at then
    raise exception 'Bidding has closed on this lot' using errcode = 'P0001';
  end if;
  if v_auction.current_bidder_id = v_user then
    raise exception 'You are already the highest bidder' using errcode = 'P0001';
  end if;

  v_min := case
    when v_auction.current_bid_cents is null then v_auction.starting_bid_cents
    else v_auction.current_bid_cents + public.bid_increment_cents(v_auction.current_bid_cents)
  end;
  if p_amount_cents is null or p_amount_cents < v_min then
    raise exception 'Bid must be at least %', v_min using errcode = 'P0001';
  end if;

  insert into public.bids (auction_id, user_id, amount_cents, created_at)
  values (p_auction_id, v_user, p_amount_cents, v_now);

  update public.auctions
  set current_bid_cents = p_amount_cents,
      current_bidder_id = v_user,
      bid_count = bid_count + 1,
      ends_at = case when ends_at - v_now < v_snipe then v_now + v_snipe else ends_at end
  where id = p_auction_id
  returning * into v_auction;

  return jsonb_build_object(
    'current_bid_cents', v_auction.current_bid_cents,
    'bid_count', v_auction.bid_count,
    'ends_at', v_auction.ends_at
  );
end;
$$;

-- Public bid history with bidder names masked (e.g. "t***z").
create or replace function public.auction_bid_history(p_auction_id uuid, p_limit integer default 10)
returns table (bidder text, amount_cents integer, created_at timestamptz)
language sql
stable
security definer
set search_path = public
as $$
  select
    left(h.handle, 1) || '***' || right(h.handle, 1) as bidder,
    b.amount_cents,
    b.created_at
  from public.bids b
  join public.auctions a on a.id = b.auction_id and a.status in ('published', 'settled')
  cross join lateral (
    select coalesce(nullif(p.full_name, ''), split_part(p.email, '@', 1), 'bidder') as handle
    from public.profiles p where p.id = b.user_id
  ) h
  where b.auction_id = p_auction_id
  order by b.created_at desc
  limit least(greatest(p_limit, 1), 50);
$$;

-- ---------------------------------------------------------------------------
-- Orders
-- ---------------------------------------------------------------------------
create sequence public.order_number_seq start 1001;

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique default ('BST-' || nextval('public.order_number_seq')),
  user_id uuid references auth.users (id),
  email text not null,
  customer_name text not null default '',
  phone text not null default '',
  source text not null default 'shop' check (source in ('shop', 'auction')),
  auction_id uuid references public.auctions (id),
  shipping_method text check (shipping_method in ('courier', 'collection')),
  shipping_address jsonb,
  subtotal_cents integer not null check (subtotal_cents >= 0),
  shipping_cents integer not null default 0 check (shipping_cents >= 0),
  total_cents integer not null check (total_cents >= 0),
  status text not null default 'pending_payment'
    check (status in ('pending_payment', 'paid', 'fulfilled', 'cancelled', 'refunded')),
  fulfilment_note text,
  tracking_number text,
  payment_provider text,
  payment_reference text,
  created_at timestamptz not null default now(),
  paid_at timestamptz
);

create index orders_user_idx on public.orders (user_id, created_at desc);
create index orders_status_idx on public.orders (status, created_at desc);

alter table public.auctions
  add constraint auctions_winner_order_fk foreign key (winner_order_id) references public.orders (id);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  product_id uuid references public.products (id),
  auction_id uuid references public.auctions (id),
  name text not null,
  image_url text,
  unit_price_cents integer not null check (unit_price_cents >= 0),
  quantity integer not null check (quantity between 1 and 50)
);

create index order_items_order_idx on public.order_items (order_id);

-- Creates a shop order. Prices come from the products table, never from the client.
-- p_items: [{"product_id": "...", "quantity": 2}, ...]
create or replace function public.create_shop_order(
  p_user_id uuid,
  p_email text,
  p_customer_name text,
  p_phone text,
  p_shipping_method text,
  p_shipping_address jsonb,
  p_items jsonb,
  p_free_shipping_threshold_cents integer,
  p_flat_shipping_cents integer
)
returns public.orders
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders%rowtype;
  v_item jsonb;
  v_product public.products%rowtype;
  v_qty integer;
  v_subtotal integer := 0;
  v_shipping integer;
begin
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Your cart is empty' using errcode = 'P0001';
  end if;
  if p_shipping_method not in ('courier', 'collection') then
    raise exception 'Choose a delivery method' using errcode = 'P0001';
  end if;

  for v_item in select * from jsonb_array_elements(p_items) loop
    v_qty := (v_item ->> 'quantity')::integer;
    select * into v_product from public.products
      where id = (v_item ->> 'product_id')::uuid and is_active;
    if not found then
      raise exception 'A product in your cart is no longer available' using errcode = 'P0001';
    end if;
    if v_qty is null or v_qty < 1 or v_qty > 50 then
      raise exception 'Invalid quantity for %', v_product.name using errcode = 'P0001';
    end if;
    if v_qty > v_product.stock then
      raise exception 'Only % left of %', v_product.stock, v_product.name using errcode = 'P0001';
    end if;
    v_subtotal := v_subtotal + v_product.price_cents * v_qty;
  end loop;

  v_shipping := case when v_subtotal >= p_free_shipping_threshold_cents then 0 else p_flat_shipping_cents end;

  insert into public.orders (
    user_id, email, customer_name, phone, source, shipping_method, shipping_address,
    subtotal_cents, shipping_cents, total_cents
  ) values (
    p_user_id, lower(trim(p_email)), trim(p_customer_name), trim(p_phone), 'shop',
    p_shipping_method, p_shipping_address, v_subtotal, v_shipping, v_subtotal + v_shipping
  ) returning * into v_order;

  insert into public.order_items (order_id, product_id, name, image_url, unit_price_cents, quantity)
  select v_order.id, p.id, p.name, p.image_url, p.price_cents, (i ->> 'quantity')::integer
  from jsonb_array_elements(p_items) i
  join public.products p on p.id = (i ->> 'product_id')::uuid;

  return v_order;
end;
$$;

-- Marks an order paid and takes the stock. Idempotent: a second call does nothing.
-- If stock ran out between checkout and payment, the order is still paid and flagged for the admin.
create or replace function public.mark_order_paid(p_order_id uuid, p_provider text, p_reference text)
returns public.orders
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders%rowtype;
  v_item record;
  v_short text := '';
begin
  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    raise exception 'Order not found' using errcode = 'P0002';
  end if;
  if v_order.status <> 'pending_payment' then
    return v_order;
  end if;

  for v_item in
    select oi.product_id, oi.quantity, oi.name from public.order_items oi
    where oi.order_id = p_order_id and oi.product_id is not null
  loop
    update public.products set stock = stock - v_item.quantity
      where id = v_item.product_id and stock >= v_item.quantity;
    if not found then
      v_short := v_short || v_item.name || '; ';
    end if;
  end loop;

  update public.orders
  set status = 'paid',
      paid_at = now(),
      payment_provider = p_provider,
      payment_reference = p_reference,
      fulfilment_note = case when v_short = '' then fulfilment_note
                             else 'STOCK SHORT: ' || v_short end
  where id = p_order_id
  returning * into v_order;

  return v_order;
end;
$$;

-- Closes an ended lot: creates the winner's order (awaiting payment) or settles it with no sale.
create or replace function public.settle_auction(
  p_auction_id uuid,
  p_free_shipping_threshold_cents integer,
  p_flat_shipping_cents integer
)
returns public.auctions
language plpgsql
security definer
set search_path = public
as $$
declare
  v_auction public.auctions%rowtype;
  v_order public.orders%rowtype;
  v_profile public.profiles%rowtype;
  v_shipping integer;
begin
  select * into v_auction from public.auctions where id = p_auction_id for update;
  if not found then
    raise exception 'Lot not found' using errcode = 'P0002';
  end if;
  if v_auction.status <> 'published' then
    return v_auction;
  end if;
  if clock_timestamp() < v_auction.ends_at then
    raise exception 'Lot % has not closed yet', v_auction.lot_number using errcode = 'P0001';
  end if;

  if v_auction.current_bidder_id is not null then
    select * into v_profile from public.profiles where id = v_auction.current_bidder_id;
    v_shipping := case when v_auction.current_bid_cents >= p_free_shipping_threshold_cents
                       then 0 else p_flat_shipping_cents end;

    insert into public.orders (
      user_id, email, customer_name, phone, source, auction_id,
      subtotal_cents, shipping_cents, total_cents
    ) values (
      v_auction.current_bidder_id, coalesce(v_profile.email, ''), coalesce(v_profile.full_name, ''),
      coalesce(v_profile.phone, ''), 'auction', v_auction.id,
      v_auction.current_bid_cents, v_shipping, v_auction.current_bid_cents + v_shipping
    ) returning * into v_order;

    insert into public.order_items (order_id, auction_id, name, image_url, unit_price_cents, quantity)
    values (v_order.id, v_auction.id, 'Lot ' || v_auction.lot_number || ' — ' || v_auction.title,
            v_auction.image_url, v_auction.current_bid_cents, 1);
  end if;

  update public.auctions
  set status = 'settled', winner_order_id = v_order.id
  where id = p_auction_id
  returning * into v_auction;

  return v_auction;
end;
$$;

-- ---------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.products enable row level security;
alter table public.auctions enable row level security;
alter table public.bids enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;

create policy "own profile readable" on public.profiles
  for select using (id = auth.uid() or public.is_admin());
revoke update on public.profiles from authenticated;
grant update (full_name, phone) on public.profiles to authenticated;
create policy "own profile editable" on public.profiles
  for update using (id = auth.uid()) with check (id = auth.uid());

create policy "active products are public" on public.products
  for select using (is_active or public.is_admin());
create policy "admins manage products" on public.products
  for all using (public.is_admin()) with check (public.is_admin());

create policy "published lots are public" on public.auctions
  for select using (status in ('published', 'settled') or public.is_admin());
create policy "admins manage lots" on public.auctions
  for all using (public.is_admin()) with check (public.is_admin());

create policy "own bids readable" on public.bids
  for select using (user_id = auth.uid() or public.is_admin());

create policy "own orders readable" on public.orders
  for select using (user_id = auth.uid() or public.is_admin());
create policy "admins update orders" on public.orders
  for update using (public.is_admin()) with check (public.is_admin());

create policy "items of visible orders" on public.order_items
  for select using (
    exists (select 1 from public.orders o where o.id = order_id and (o.user_id = auth.uid() or public.is_admin()))
  );

-- Only the server (service role) may create orders, take payment or settle lots.
revoke execute on function public.create_shop_order(uuid, text, text, text, text, jsonb, jsonb, integer, integer) from public, anon, authenticated;
revoke execute on function public.mark_order_paid(uuid, text, text) from public, anon, authenticated;
revoke execute on function public.settle_auction(uuid, integer, integer) from public, anon, authenticated;
revoke execute on function public.place_bid(uuid, integer) from public, anon;
grant execute on function public.place_bid(uuid, integer) to authenticated;
grant execute on function public.auction_bid_history(uuid, integer) to anon, authenticated;

-- Live updates for the auction house.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.auctions;
  end if;
end;
$$;
