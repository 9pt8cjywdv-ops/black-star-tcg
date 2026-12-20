import { connection } from "next/server";
import { Suspense } from "react";
import { NEWS_CATEGORIES } from "@/lib/news";
import { isoToSastInput } from "@/lib/sast";
import { NewsForm } from "../news-form";

export default function NewArticle() {
  return (
    <div className="flex max-w-4xl flex-col gap-5">
      <h1 className="font-display text-3xl font-bold">Write article</h1>
      <Suspense fallback={<p className="text-muted">Loading…</p>}>
        <Form />
      </Suspense>
    </div>
  );
}

async function Form() {
  await connection();
  return <NewsForm post={null} publishedAt={isoToSastInput(new Date().toISOString())} categories={{ ...NEWS_CATEGORIES }} />;
}
