-- Weekly raffle (a CPA s36 promotional competition): one entry for every R250 of products in a
-- paid order. No entry is sold; entries come with ordinary purchases at normal prices.

create table if not exists public.raffles (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 3 and 160),
  description text not null default '',
  image_url text,
  prize_value_cents integer not null default 0 check (prize_value_cents >= 0),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  status text not null default 'scheduled' check (status in ('scheduled', 'drawn', 'cancelled')),
  winner_entry_id uuid,
  winner_ticket integer,
  total_tickets integer,
  drawn_at timestamptz,
  created_at timestamptz not null default now(),
  check (ends_at > starts_at)
);

create table if not exists public.raffle_entries (
  id uuid primary key default gen_random_uuid(),
  raffle_id uuid not null references public.raffles(id) on delete cascade,
  order_id uuid references public.orders(id) on delete set null,
  user_id uuid,
  email text not null,
  customer_name text not null default '',
  tickets integer not null check (tickets > 0),
  spend_cents integer not null default 0,
  created_at timestamptz not null default now(),
  unique (raffle_id, order_id)
);

create index if not exists raffle_entries_raffle_idx on public.raffle_entries (raffle_id, created_at);
create index if not exists raffles_window_idx on public.raffles (starts_at, ends_at);

alter table public.raffles enable row level security;
alter table public.raffle_entries enable row level security;

drop policy if exists "raffles are public" on public.raffles;
create policy "raffles are public" on public.raffles
  for select using (status <> 'cancelled' or public.is_admin());
drop policy if exists "admins manage raffles" on public.raffles;
create policy "admins manage raffles" on public.raffles
  for all using (public.is_admin()) with check (public.is_admin());
drop policy if exists "own raffle entries readable" on public.raffle_entries;
create policy "own raffle entries readable" on public.raffle_entries
  for select using (user_id = auth.uid() or public.is_admin());

-- R250 per entry.
create or replace function public.raffle_tickets_for(p_subtotal_cents integer)
returns integer language sql immutable as $$
  select greatest(0, floor(coalesce(p_subtotal_cents, 0) / 25000.0))::integer
$$;

-- When an order becomes paid, add its entries to the raffle open at that moment.
-- When a paid order is cancelled or refunded before the draw, its entries are removed.
create or replace function public.raffle_entries_from_order()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_raffle uuid;
  v_tickets integer;
begin
  if new.status = 'paid' and coalesce(old.status, '') <> 'paid' and old.status = 'pending_payment' then
    v_tickets := public.raffle_tickets_for(new.subtotal_cents);
    if v_tickets > 0 then
      select id into v_raffle from public.raffles
        where status = 'scheduled' and coalesce(new.paid_at, now()) >= starts_at and coalesce(new.paid_at, now()) < ends_at
        order by starts_at desc limit 1;
      if v_raffle is not null then
        insert into public.raffle_entries (raffle_id, order_id, user_id, email, customer_name, tickets, spend_cents)
        values (v_raffle, new.id, new.user_id, new.email, new.customer_name, v_tickets, new.subtotal_cents)
        on conflict (raffle_id, order_id) do nothing;
      end if;
    end if;
  elsif new.status in ('cancelled', 'refunded') and old.status <> new.status then
    delete from public.raffle_entries e
      using public.raffles r
      where e.raffle_id = r.id and e.order_id = new.id and r.status = 'scheduled';
  end if;
  return new;
end;
$$;

drop trigger if exists orders_raffle_entries on public.orders;
create trigger orders_raffle_entries
  after update of status on public.orders
  for each row execute function public.raffle_entries_from_order();

-- Draws the winner: picks ticket number p_ticket (1..total) from the entries in the order they came in.
-- The random number is chosen by the server (crypto) and passed in so the draw can be recorded.
create or replace function public.draw_raffle(p_raffle_id uuid, p_ticket integer)
returns public.raffles
language plpgsql
security definer
set search_path = public
as $$
declare
  v_raffle public.raffles%rowtype;
  v_total integer;
  v_entry uuid;
begin
  select * into v_raffle from public.raffles where id = p_raffle_id for update;
  if not found then raise exception 'Raffle not found' using errcode = 'P0002'; end if;
  if v_raffle.status <> 'scheduled' then raise exception 'This raffle has already been drawn or cancelled'; end if;
  if now() < v_raffle.ends_at then raise exception 'Entries are still open. Draw after the closing time.'; end if;
  select coalesce(sum(tickets), 0) into v_total from public.raffle_entries where raffle_id = p_raffle_id;
  if v_total = 0 then raise exception 'There are no entries to draw from'; end if;
  if p_ticket < 1 or p_ticket > v_total then raise exception 'Ticket out of range'; end if;

  select id into v_entry from (
    select id, sum(tickets) over (order by created_at, id) as upto
    from public.raffle_entries where raffle_id = p_raffle_id
  ) t where upto >= p_ticket order by upto limit 1;

  update public.raffles
    set status = 'drawn', winner_entry_id = v_entry, winner_ticket = p_ticket,
        total_tickets = v_total, drawn_at = now()
    where id = p_raffle_id
    returning * into v_raffle;
  return v_raffle;
end;
$$;

revoke all on function public.draw_raffle(uuid, integer) from public, anon, authenticated;
