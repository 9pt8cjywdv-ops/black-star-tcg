import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { listNews, NEWS_CATEGORIES } from "@/lib/news";

const date = (iso: string) =>
  new Date(iso).toLocaleDateString("en-ZA", { timeZone: "Africa/Johannesburg", day: "numeric", month: "short", year: "numeric" });

export default function AdminNews() {
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-3xl font-bold">News</h1>
        <Link href="/admin/news/new" className="btn-gold">Write article</Link>
      </div>
      <p className="max-w-3xl text-sm text-muted">A new weekly roundup is added automatically every Monday. You can edit, unpublish or delete any article here.</p>
      <Suspense fallback={<p className="text-muted">Loading…</p>}>
        <Table />
      </Suspense>
    </div>
  );
}

async function Table() {
  await connection();
  const posts = await listNews({ includeDrafts: true, limit: 200 });
  if (!posts.length) return <p className="text-muted">No articles yet.</p>;
  return (
    <div className="overflow-x-auto rounded-2xl border border-line">
      <table className="w-full min-w-[680px] text-left text-sm">
        <thead className="bg-panel text-muted">
          <tr>{["Title", "Category", "Date", "Status"].map((h) => <th key={h} className="p-3 font-semibold">{h}</th>)}</tr>
        </thead>
        <tbody>
          {posts.map((p) => (
            <tr key={p.id} className="border-t border-line">
              <td className="p-3"><Link href={`/admin/news/${p.id}`} className="font-semibold text-gold underline">{p.title}</Link></td>
              <td className="p-3">{NEWS_CATEGORIES[p.category]}</td>
              <td className="p-3">{date(p.publishedAt)}</td>
              <td className="p-3">{p.isPublished ? "Published" : "Draft"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
