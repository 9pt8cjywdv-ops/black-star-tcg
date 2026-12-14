import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { buildLotView } from "@/lib/lot-view";
import { getStore } from "@/lib/store";

/** Live state of one lot, polled by the lot page. Never cached. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const [lot, user] = await Promise.all([getStore().getLot(id), getCurrentUser()]);
  if (!lot || lot.status === "draft" || lot.status === "cancelled") {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const view = await buildLotView(lot, user?.id ?? null);
  return NextResponse.json(view, { headers: { "Cache-Control": "no-store" } });
}
