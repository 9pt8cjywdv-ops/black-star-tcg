-- Optional donation to Limitless Tomorrow NPC, added by the customer at checkout (R10 or more).
alter table public.orders add column if not exists donation_cents integer not null default 0
  check (donation_cents = 0 or donation_cents between 1000 and 10000000);
