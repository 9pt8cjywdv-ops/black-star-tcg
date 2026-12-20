import Link from "next/link";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getNewsById, NEWS_CATEGORIES } from "@/lib/news";
import { isoToSastInput } from "@/lib/sast";
import { deleteNewsAction } from "../actions";
import { NewsForm } from "../news-form";

export default function EditArticle({ params }: { params: Promise<{ id: string }> }) {
  return (
    <div className="flex max-w-4xl flex-col gap-5">
      <Suspense fallback={<p className="text-muted">Loading…</p>}>
        <Body params={params} />
      </Suspense>
    </div>
  );
}

async function Body({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  const post = await getNewsById(id);
  if (!post) notFound();
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-3xl font-bold">Edit article</h1>
        <Link href={`/news/${post.slug}`} className="btn-ghost">View on site</Link>
      </div>
      <NewsForm post={post} publishedAt={isoToSastInput(post.publishedAt)} categories={{ ...NEWS_CATEGORIES }} />
      <form action={deleteNewsAction.bind(null, post.id)}>
        <button type="submit" className="text-sm font-semibold text-danger underline">Delete this article</button>
      </form>
    </>
  );
}
