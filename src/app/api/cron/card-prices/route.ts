import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { config } from "@/lib/config";
import { refreshCardPrices } from "@/lib/news";

export const maxDuration = 60;

function authorised(req: Request): boolean {
  if (!config.cronSecret) return false;
  const given = Buffer.from(req.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${config.cronSecret}`);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/** Daily refresh of the news page's card price board (see vercel.json). */
export async function GET(req: Request) {
  if (!authorised(req)) return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
  const result = await refreshCardPrices();
  return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
}
