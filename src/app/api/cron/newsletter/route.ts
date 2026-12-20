import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { config } from "@/lib/config";
import { button, emailConfigured, esc, layout, p, sendEmail, site, unsubscribeLink } from "@/lib/email";
import { listNews } from "@/lib/news";
import { listSubscribers } from "@/lib/signups";

export const maxDuration = 60;

function authorised(req: Request): boolean {
  if (!config.cronSecret) return false;
  const given = Buffer.from(req.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${config.cronSecret}`);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/** Monday: emails the newest weekly roundup to subscribers, once each (see vercel.json). */
export async function GET(req: Request) {
  if (!authorised(req)) return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
  if (!emailConfigured()) return NextResponse.json({ skipped: "no RESEND_API_KEY" });
  const posts = await listNews({ limit: 10 });
  const post = posts.find((x) => x.category === "roundup" && Date.now() - new Date(x.publishedAt).getTime() < 7 * 864e5);
  if (!post) return NextResponse.json({ skipped: "no roundup this week" });
  const others = posts.filter((x) => x.id !== post.id).slice(0, 3);
  const subs = (await listSubscribers()).filter((s) => s.active);
  let sent = 0;
  for (const s of subs) {
    const html = layout(post.title, [
      p(esc(post.summary)),
      button(site(`/news/${post.slug}`), "Read this week's roundup"),
      others.length ? p(`<strong>Also on the site:</strong><br>${others.map((o) => `<a href="${site(`/news/${o.slug}`)}">${esc(o.title)}</a>`).join("<br>")}`) : "",
      p(`<a href="${site("/shop")}">Shop new stock</a> · <a href="${site("/raffle")}">This month's raffle</a>`),
      `<p style="font-size:12px;color:#6b6b7b">You signed up for Black Star TCG news. <a href="${unsubscribeLink(s.token)}" style="color:#6b6b7b">Unsubscribe</a></p>`,
    ].join(""));
    if (await sendEmail({ key: `newsletter:${post.slug}:${s.email}`, to: s.email, subject: post.title, html })) sent++;
  }
  return NextResponse.json({ post: post.slug, sent }, { headers: { "Cache-Control": "no-store" } });
}
