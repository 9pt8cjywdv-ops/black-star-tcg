"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { deleteNews, NEWS_CATEGORIES, saveNews, slugify, type NewsCategory } from "@/lib/news";
import { sastInputToIso } from "@/lib/sast";
import { StoreError } from "@/lib/types";
import { firstIssue } from "@/lib/validation";

export type NewsFormState = { error?: string } | null;

const schema = z.object({
  title: z.string().trim().min(3, "Enter a title").max(200),
  slug: z.string().trim().max(80),
  category: z.enum(Object.keys(NEWS_CATEGORIES) as [NewsCategory, ...NewsCategory[]]),
  summary: z.string().trim().max(400),
  body: z.string().trim().min(1, "Write the article").max(30000),
  coverImage: z.string().trim().max(500),
  sources: z.string().max(4000),
  publishedAt: z.string().transform((v, ctx) => sastInputToIso(v) ?? (ctx.addIssue({ code: "custom", message: "Enter the publish date" }), z.NEVER)),
  isPublished: z.string().optional(),
});

export async function saveNewsAction(id: string | null, _prev: NewsFormState, form: FormData): Promise<NewsFormState> {
  await requireAdmin();
  const parsed = schema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  const d = parsed.data;
  const sources = d.sources
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => {
      const [title, url] = l.includes("|") ? l.split("|").map((x) => x.trim()) : [l, l];
      return { title: title || url, url };
    })
    .filter((s) => /^https?:\/\//.test(s.url));
  try {
    await saveNews({
      ...(id ? { id } : {}),
      title: d.title,
      slug: slugify(d.slug || d.title),
      category: d.category,
      summary: d.summary,
      body: d.body,
      coverImage: d.coverImage || null,
      sources,
      isPublished: d.isPublished === "on",
      publishedAt: d.publishedAt,
    });
  } catch (e) {
    if (e instanceof StoreError) return { error: e.message };
    throw e;
  }
  revalidatePath("/news");
  redirect("/admin/news");
}

export async function deleteNewsAction(id: string) {
  await requireAdmin();
  await deleteNews(id);
  revalidatePath("/news");
  redirect("/admin/news");
}
