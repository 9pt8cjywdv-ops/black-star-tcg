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

  // News posts kept as files in content/news/*.json are added once each, by slug.
  // A post edited or deleted in admin afterwards is not overwritten or re-added.
  const newsDir = join(process.cwd(), "content", "news");
  let newsFiles = [];
  try {
    newsFiles = readdirSync(newsDir).filter((f) => f.endsWith(".json")).sort();
  } catch {
    newsFiles = [];
  }
  for (const file of newsFiles) {
    const marker = `news:${file}`;
    if (done.has(marker)) continue;
    const p = JSON.parse(readFileSync(join(newsDir, file), "utf8"));
    await client.query(
      `insert into public.news_posts (slug, title, summary, body, category, cover_image, sources, published_at)
       values ($1, $2, $3, $4, $5, $6, $7::jsonb, coalesce($8::timestamptz, now()))
       on conflict (slug) do nothing`,
      [p.slug, p.title, p.summary ?? "", p.body ?? "", p.category ?? "roundup", p.coverImage ?? null, JSON.stringify(p.sources ?? []), p.publishedAt ?? null],
    );
    await client.query("insert into bst_meta.migrations (name) values ($1) on conflict do nothing", [marker]);
    console.log(`[migrate] Added news post ${p.slug}`);
  }

  const { rows } = await client.query("select count(*)::int as n from public.products");
  if (rows[0].n === 0) {
    console.log("[migrate] Shop is empty; loading seed.sql");
    await client.query("begin");
    await client.query(readFileSync(join(dir, "seed.sql"), "utf8"));
    await client.query("commit");
  }
  // ADMIN_EMAILS (comma separated) are promoted to admin once they have signed up.
  const admins = (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  if (admins.length) {
    const res = await client.query(
      "update public.profiles set role = 'admin' where lower(email) = any($1) and role <> 'admin'",
      [admins],
    );
    console.log(`[migrate] Admin accounts checked (${res.rowCount} promoted).`);
  }
  console.log("[migrate] Database is up to date.");
} finally {
  await client.end();
}
