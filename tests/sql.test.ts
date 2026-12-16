// Runs supabase/migrations/0001_init.sql in an embedded Postgres (PGlite) with a stand-in for
// Supabase's auth schema and roles, then exercises the functions and row level security.
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";

const SUPABASE_STUB = `
create schema auth;
create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb not null default '{}');
create function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;
create role anon nologin;
create role authenticated nologin;
grant usage on schema public, auth to anon, authenticated;
grant execute on function auth.uid() to anon, authenticated;
alter default privileges in schema public grant all on tables to anon, authenticated;
alter default privileges in schema public grant all on sequences to anon, authenticated;
`;

const U1 = "11111111-1111-4111-8111-111111111111";
const U2 = "22222222-2222-4222-8222-222222222222";
const ADMIN = "33333333-3333-4333-8333-333333333333";

let db: PGlite;

async function as<T>(user: string | null, role: "authenticated" | "anon", fn: () => Promise<T>): Promise<T> {
  await db.exec(`set role ${role}`);
  await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [user ?? ""]);
  try {
    return await fn();
  } finally {
    await db.exec("reset role");
    await db.query(`select set_config('request.jwt.claim.sub', '', false)`);
  }
}

async function one<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T> {
  return (await db.query<T>(sql, params)).rows[0];
}

beforeAll(async () => {
  db = new PGlite();
  await db.exec(SUPABASE_STUB);
  await db.exec(readFileSync("supabase/migrations/0001_init.sql", "utf8"));
  await db.exec(readFileSync("supabase/migrations/0003_payments.sql", "utf8"));
  await db.query(
    `insert into auth.users (id, email, raw_user_meta_data) values
     ($1, 'sipho@example.com', '{"full_name":"Sipho"}'), ($2, 'ayesha@example.com', '{"full_name":"Ayesha"}'), ($3, 'owner@example.com', '{}')`,
    [U1, U2, ADMIN],
  );
  await db.query(`update public.profiles set role = 'admin' where id = $1`, [ADMIN]);
  await db.exec(`
    insert into public.products (slug, name, game, type, price_cents, stock, is_active) values
      ('box', 'Flowing Fists Booster Box', 'pokemon', 'booster-box', 399900, 3, true),
      ('pack', 'Chaos Rising Booster Pack', 'pokemon', 'booster-pack', 9900, 50, true),
      ('hidden', 'Hidden Product', 'pokemon', 'single', 100, 5, false);
    insert into public.auctions (lot_number, title, starting_bid_cents, starts_at, ends_at, status) values
      (101, 'Charizard PSA 10', 100000, now() - interval '1 hour', now() + interval '1 hour', 'published'),
      (102, 'Draft lot', 5000, now() - interval '1 hour', now() + interval '1 hour', 'draft');
  `);
});

describe("profiles", () => {
  it("are created for new users, with the signup name", async () => {
    const p = await one<{ full_name: string; role: string }>(`select full_name, role from public.profiles where id = $1`, [U1]);
    expect(p).toEqual({ full_name: "Sipho", role: "customer" });
  });
  it("can't be promoted to admin by the user", async () => {
    await expect(as(U1, "authenticated", () => db.query(`update public.profiles set role = 'admin' where id = $1`, [U1]))).rejects.toThrow(/permission denied/);
    await as(U1, "authenticated", () => db.query(`update public.profiles set phone = '0821234567' where id = $1`, [U1]));
    expect((await one<{ phone: string }>(`select phone from public.profiles where id = $1`, [U1])).phone).toBe("0821234567");
  });
});

describe("catalogue security", () => {
  it("hides inactive products from shoppers but not admins", async () => {
    const shopper = await as(null, "anon", () => db.query(`select slug from public.products order by slug`));
    expect(shopper.rows.map((r: any) => r.slug)).toEqual(["box", "pack"]);
    const admin = await as(ADMIN, "authenticated", () => db.query(`select slug from public.products`));
    expect(admin.rows).toHaveLength(3);
  });
  it("stops shoppers editing prices", async () => {
    await as(U1, "authenticated", () => db.query(`update public.products set price_cents = 1 where slug = 'box'`));
    expect((await one<{ price_cents: number }>(`select price_cents from public.products where slug = 'box'`)).price_cents).toBe(399900);
  });
  it("hides draft lots from the public", async () => {
    const r = await as(null, "anon", () => db.query(`select lot_number from public.auctions`));
    expect(r.rows.map((x: any) => x.lot_number)).toEqual([101]);
  });
});

describe("orders", () => {
  const items = async (qtyBox: number) => {
    const box = await one<{ id: string }>(`select id from public.products where slug = 'box'`);
    return JSON.stringify([{ product_id: box.id, quantity: qtyBox }]);
  };

  it("can't be created by shoppers directly", async () => {
    const it = await items(1);
    await expect(
      as(U1, "authenticated", () =>
        db.query(`select public.create_shop_order($1, 'a@b.co', 'A', '0821234567', 'collection', null, $2::jsonb, 200000, 12000)`, [U1, it]),
      ),
    ).rejects.toThrow(/permission denied/);
  });

  it("are priced from the database and take stock once when paid", async () => {
    const order = await one<any>(
      `select * from public.create_shop_order($1, ' Buyer@Example.com ', 'Thandi', '0821234567', 'collection', null, $2::jsonb, 200000, 12000)`,
      [U1, await items(2)],
    );
    expect(order).toMatchObject({ subtotal_cents: 799800, shipping_cents: 0, total_cents: 799800, status: "pending_payment", email: "buyer@example.com" });
    expect(order.order_number).toMatch(/^BST-\d+$/);
    await db.query(`select public.mark_order_paid($1, 'mock', 'r1')`, [order.id]);
    await db.query(`select public.mark_order_paid($1, 'mock', 'r2')`, [order.id]);
    expect((await one<{ stock: number }>(`select stock from public.products where slug = 'box'`)).stock).toBe(1);
    const paid = await one<any>(`select status, payment_reference from public.orders where id = $1`, [order.id]);
    expect(paid).toEqual({ status: "paid", payment_reference: "r1" });
  });

  it("refuse more than the stock, and charge shipping under the threshold", async () => {
    await expect(
      db.query(`select public.create_shop_order(null, 'a@b.co', 'A', '0821234567', 'collection', null, $1::jsonb, 200000, 12000)`, [await items(5)]),
    ).rejects.toThrow(/Only 1 left/);
    const pack = await one<{ id: string }>(`select id from public.products where slug = 'pack'`);
    const o = await one<any>(
      `select * from public.create_shop_order(null, 'a@b.co', 'A', '0821234567', 'courier', '{"line1":"x"}'::jsonb, $1::jsonb, 200000, 12000)`,
      [JSON.stringify([{ product_id: pack.id, quantity: 2 }])],
    );
    expect(o).toMatchObject({ subtotal_cents: 19800, shipping_cents: 12000, total_cents: 31800 });
  });

  it("are only visible to their owner and admins", async () => {
    const mine = await as(U1, "authenticated", () => db.query(`select id from public.orders`));
    const theirs = await as(U2, "authenticated", () => db.query(`select id from public.orders`));
    const admin = await as(ADMIN, "authenticated", () => db.query(`select id from public.orders`));
    expect(mine.rows).toHaveLength(1);
    expect(theirs.rows).toHaveLength(0);
    expect(admin.rows.length).toBeGreaterThanOrEqual(2);
  });
});

describe("bidding", () => {
  const lotId = async () => (await one<{ id: string }>(`select id from public.auctions where lot_number = 101`)).id;
  const bid = (user: string | null, id: string, cents: number) =>
    as(user, user ? "authenticated" : "anon", () => db.query(`select public.place_bid($1, $2)`, [id, cents]));

  it("requires sign-in and the minimum bid", async () => {
    const id = await lotId();
    await expect(bid(null, id, 100000)).rejects.toThrow(/permission denied|sign in/);
    await expect(bid(U1, id, 99999)).rejects.toThrow("Bid must be at least 100000");
  });

  it("accepts bids, blocks self-raising and enforces increments", async () => {
    const id = await lotId();
    await bid(U1, id, 100000);
    await expect(bid(U1, id, 200000)).rejects.toThrow("already the highest bidder");
    await expect(bid(U2, id, 105000)).rejects.toThrow("Bid must be at least 110000");
    await bid(U2, id, 110000);
    const lot = await one<any>(`select current_bid_cents, current_bidder_id, bid_count from public.auctions where id = $1`, [id]);
    expect(lot).toEqual({ current_bid_cents: 110000, current_bidder_id: U2, bid_count: 2 });
  });

  it("can't be faked by inserting rows or editing the lot", async () => {
    const id = await lotId();
    await expect(
      as(U1, "authenticated", () => db.query(`insert into public.bids (auction_id, user_id, amount_cents) values ($1, $2, 999999999)`, [id, U1])),
    ).rejects.toThrow(/row-level security/);
    await as(U1, "authenticated", () => db.query(`update public.auctions set current_bid_cents = 1 where id = $1`, [id]));
    expect((await one<any>(`select current_bid_cents from public.auctions where id = $1`, [id])).current_bid_cents).toBe(110000);
  });

  it("shows masked bid history to anyone", async () => {
    const id = await lotId();
    const r = await as(null, "anon", () => db.query(`select bidder, amount_cents from public.auction_bid_history($1)`, [id]));
    expect(r.rows).toEqual([
      { bidder: "A***a", amount_cents: 110000 },
      { bidder: "S***o", amount_cents: 100000 },
    ]);
  });

  it("extends the close on a late bid", async () => {
    const id = await lotId();
    await db.query(`update public.auctions set ends_at = clock_timestamp() + interval '30 seconds' where id = $1`, [id]);
    await bid(U1, id, 120000);
    const left = await one<{ s: number }>(`select extract(epoch from ends_at - clock_timestamp())::int as s from public.auctions where id = $1`, [id]);
    expect(left.s).toBeGreaterThanOrEqual(115);
  });

  it("settles into an order for the winner, once", async () => {
    const id = await lotId();
    await expect(db.query(`select public.settle_auction($1, 200000, 12000)`, [id])).rejects.toThrow(/has not closed yet/);
    await db.query(`update public.auctions set ends_at = clock_timestamp() - interval '1 second' where id = $1`, [id]);
    await expect(bid(U2, id, 500000)).rejects.toThrow("Bidding has closed");
    const s = await one<any>(`select * from public.settle_auction($1, 200000, 12000)`, [id]);
    expect(s.status).toBe("settled");
    const order = await one<any>(`select user_id, email, source, subtotal_cents, shipping_cents, total_cents from public.orders where id = $1`, [s.winner_order_id]);
    expect(order).toEqual({ user_id: U1, email: "sipho@example.com", source: "auction", subtotal_cents: 120000, shipping_cents: 12000, total_cents: 132000 });
    const again = await one<any>(`select * from public.settle_auction($1, 200000, 12000)`, [id]);
    expect(again.winner_order_id).toBe(s.winner_order_id);
  });
});

describe("seed file", () => {
  it("loads cleanly on top of the migration", async () => {
    const fresh = new PGlite();
    await fresh.exec(SUPABASE_STUB);
    await fresh.exec(readFileSync("supabase/migrations/0001_init.sql", "utf8"));
    await fresh.exec(readFileSync("supabase/seed.sql", "utf8"));
    const counts = await fresh.query<{ p: number; a: number; future: boolean }>(
      `select (select count(*)::int from public.products) p, (select count(*)::int from public.auctions) a,
              (select bool_and(ends_at > now()) from public.auctions) future`,
    );
    expect(counts.rows[0]).toEqual({ p: 15, a: 3, future: true });
  });
});

describe("payment settings", () => {
  it("app_settings can't be read by shoppers", async () => {
    await db.exec("insert into public.app_settings (key, value) values ('yoco_webhook_secret', 'whsec_x') on conflict do nothing");
    await db.exec("set role anon");
    await expect(db.query("select * from public.app_settings")).rejects.toThrow();
    await db.exec("reset role");
    await db.exec("set role authenticated");
    await expect(db.query("select * from public.app_settings")).rejects.toThrow();
    await db.exec("reset role");
  });
});
