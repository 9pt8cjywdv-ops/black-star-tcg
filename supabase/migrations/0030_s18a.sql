-- Section 18A tax certificate requests for checkout donations to Limitless Tomorrow.
-- Holds ID numbers, so only the server (service key) can read it: RLS on, no policies.
create sequence if not exists public.s18a_receipt_seq start 1;

create table if not exists public.s18a_requests (
  order_id uuid primary key references public.orders(id) on delete cascade,
  donor_type text not null check (donor_type in ('individual', 'company', 'trust')),
  donor_name text not null,
  id_type text not null check (id_type in ('sa_id', 'passport', 'registration')),
  id_country text not null default 'South Africa',
  id_number text not null,
  tax_number text not null default '',
  address text not null,
  receipt_number text unique,
  issued_at timestamptz,
  emailed_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.s18a_requests enable row level security;

-- Gives a request its receipt number once (LT18A-000001, LT18A-000002, …).
create or replace function public.issue_s18a_receipt(p_order_id uuid)
returns text language plpgsql security definer set search_path = public as $$
declare v text;
begin
  select receipt_number into v from s18a_requests where order_id = p_order_id for update;
  if not found then raise exception 'No certificate request for this order'; end if;
  if v is null then
    v := 'LT18A-' || lpad(nextval('s18a_receipt_seq')::text, 6, '0');
    update s18a_requests set receipt_number = v, issued_at = now() where order_id = p_order_id;
  end if;
  return v;
end $$;
revoke execute on function public.issue_s18a_receipt(uuid) from public, anon, authenticated;
