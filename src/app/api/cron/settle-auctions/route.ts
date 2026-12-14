import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { config } from "@/lib/config";
import { settleEndedLots } from "@/lib/settle";

function authorised(req: Request): boolean {
  if (!config.cronSecret) return false;
  const given = Buffer.from(req.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${config.cronSecret}`);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/** Called on a schedule (see vercel.json). Needs `Authorization: Bearer $CRON_SECRET`. */
export async function GET(req: Request) {
  if (!authorised(req)) return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
  const result = await settleEndedLots();
  return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
}
