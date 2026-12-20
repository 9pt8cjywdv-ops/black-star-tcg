"use client";

import { useActionState } from "react";
import type { NewsPost } from "@/lib/news";
import { saveNewsAction } from "./actions";

type Props = { post: NewsPost | null; publishedAt: string; categories: Record<string, string> };

export function NewsForm({ post, publishedAt, categories }: Props) {
  const [state, action, pending] = useActionState(saveNewsAction.bind(null, post?.id ?? null), null);
  return (
    <form action={action} className="card grid gap-5 p-6 md:grid-cols-2">
      <label className="label md:col-span-2">
        Title
        <input name="title" required defaultValue={post?.title} className="field" />
      </label>
      <label className="label">
        Category
        <select name="category" defaultValue={post?.category ?? "roundup"} className="field">
          {Object.entries(categories).map(([k, v]) => (
            <option key={k} value={k}>{v}</option>
          ))}
        </select>
      </label>
      <label className="label">
        Web address (optional, made from the title)
        <input name="slug" defaultValue={post?.slug} placeholder="e.g. flowing-fists-what-to-buy" className="field" />
      </label>
      <label className="label md:col-span-2">
        Summary (shown on the news page)
        <textarea name="summary" rows={2} defaultValue={post?.summary} className="field h-auto py-2" />
      </label>
      <label className="label md:col-span-2">
        Article
        <span className="text-xs font-normal text-muted">
          Blank line between paragraphs. ## Heading, ### Smaller heading, - list item, **bold**, [link text](https://...)
        </span>
        <textarea name="body" rows={18} required defaultValue={post?.body} className="field h-auto py-2 font-mono text-sm" />
      </label>
      <label className="label md:col-span-2">
        Sources (one per line: Title | https://...)
        <textarea
          name="sources"
          rows={3}
          defaultValue={post?.sources.map((s) => `${s.title} | ${s.url}`).join("\n")}
          className="field h-auto py-2 text-sm"
        />
      </label>
      <label className="label">
        Publish date (SAST)
        <input name="publishedAt" type="datetime-local" required defaultValue={publishedAt} className="field" />
      </label>
      <label className="label">
        Cover image URL (optional)
        <input name="coverImage" defaultValue={post?.coverImage ?? ""} className="field" />
      </label>
      <label className="flex items-center gap-3 md:col-span-2">
        <input type="checkbox" name="isPublished" defaultChecked={post?.isPublished ?? true} className="size-5 accent-gold" />
        Published (visible on the site)
      </label>
      {state?.error && <p role="alert" className="text-sm text-danger md:col-span-2">{state.error}</p>}
      <button type="submit" disabled={pending} className="btn-gold md:col-span-2">{pending ? "Saving…" : "Save article"}</button>
    </form>
  );
}
