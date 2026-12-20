import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Markdown } from "@/components/markdown";
import { getNewsBySlug, NEWS_CATEGORIES } from "@/lib/news";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const post = await getNewsBySlug(slug).catch(() => null);
  return post ? { title: post.title, description: post.summary } : { title: "Pokémon news" };
}

const date = (iso: string) =>
  new Date(iso).toLocaleDateString("en-ZA", { timeZone: "Africa/Johannesburg", day: "numeric", month: "long", year: "numeric" });

export default function NewsPost({ params }: { params: Promise<{ slug: string }> }) {
  return (
    <div className="container-bst max-w-3xl pt-8 pb-12">
      <Suspense fallback={<p className="text-muted">Loading…</p>}>
        <Post params={params} />
      </Suspense>
    </div>
  );
}

async function Post({ params }: { params: Promise<{ slug: string }> }) {
  await connection();
  const { slug } = await params;
  const post = await getNewsBySlug(slug);
  if (!post) notFound();
  return (
    <article className="card p-6 md:p-8">
      <nav aria-label="Breadcrumb" className="text-sm text-muted">
        <Link href="/news" className="text-gold underline">Pokémon news</Link> / {NEWS_CATEGORIES[post.category]}
      </nav>
      <h1 className="mt-3 font-display text-3xl font-bold leading-tight md:text-4xl">{post.title}</h1>
      <p className="mt-2 text-sm text-muted">{date(post.publishedAt)}</p>
      {post.summary && <p className="mt-4 text-lg text-soft">{post.summary}</p>}
      <div className="mt-6">
        <Markdown text={post.body} />
      </div>
      {post.sources.length > 0 && (
        <div className="mt-8 border-t border-line pt-4">
          <h2 className="text-sm font-semibold text-muted">Sources</h2>
          <ul className="mt-2 flex flex-col gap-1 text-sm">
            {post.sources.map((s) => (
              <li key={s.url}>
                <a href={s.url} target="_blank" rel="noopener noreferrer nofollow" className="text-gold underline">{s.title}</a>
              </li>
            ))}
          </ul>
        </div>
      )}
      <p className="mt-6 text-xs text-muted">Prices are US market prices at the time of writing and change daily. Not financial advice.</p>
    </article>
  );
}
