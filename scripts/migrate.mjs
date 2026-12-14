// Applies supabase/migrations/*.sql to the database once each, then loads
// supabase/seed.sql if the shop has no products yet.
// Runs before `next build` on Vercel. With no database URL it does nothing,
// so local builds and demo mode are unaffected.
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import pg from "pg";

const url =
  process.env.POSTGRES_URL_NON_POOLING || process.env.DATABASE_URL || process.env.POSTGRES_URL;
if (!url) {
  console.log("[migrate] No database URL set; skipping (demo mode).");
  process.exit(0);
}

const dir = join(process.cwd(), "supabase");
const client = new pg.Client({
  connectionString: url.replace(/[?&]sslmode=[^&]*/, ""),
  ssl: process.env.PGNOSSL ? false : { rejectUnauthorized: false },
});

await client.connect();
try {
  // One build at a time.
  await client.query("select pg_advisory_lock(84112001)");
  await client.query(`
    create schema if not exists bst_meta;
    revoke all on schema bst_meta from public;
    create table if not exists bst_meta.migrations (
      name text primary key,
      applied_at timestamptz not null default now()
    );`);

  const done = new Set(
    (await client.query("select name from bst_meta.migrations")).rows.map((r) => r.name),
  );
  const files = readdirSync(join(dir, "migrations")).filter((f) => f.endsWith(".sql")).sort();

  for (const file of files) {
    if (done.has(file)) continue;
    console.log(`[migrate] Applying ${file}`);
    await client.query("begin");
    try {
      await client.query(readFileSync(join(dir, "migrations", file), "utf8"));
      await client.query("insert into bst_meta.migrations (name) values ($1)", [file]);
      await client.query("commit");
    } catch (err) {
      await client.query("rollback");
      throw new Error(`${file} failed: ${err.message}`);
    }
  }

  const { rows } = await client.query("select count(*)::int as n from public.products");
  if (rows[0].n === 0) {
    console.log("[migrate] Shop is empty; loading seed.sql");
    await client.query("begin");
    await client.query(readFileSync(join(dir, "seed.sql"), "utf8"));
    await client.query("commit");
  }
  console.log("[migrate] Database is up to date.");
} finally {
  await client.end();
}
