import { updateTag } from "next/cache";
import { handlePayfastItn } from "@/lib/payments/payfast";

/** PayFast's Instant Transaction Notification. */
export async function POST(request: Request) {
  const raw = await request.text();
  // URLSearchParams keeps PayFast's field order, which the signature depends on.
  const pairs = [...new URLSearchParams(raw).entries()] as [string, string][];
  const sourceIp = request.headers.get("x-real-ip") ?? request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null;
  try {
    const note = await handlePayfastItn(pairs, { sourceIp });
    if (note.startsWith("paid")) updateTag("products"); // stock changed
    if (note.startsWith("rejected")) console.error(`[payfast itn] ${note}`);
    else console.log(`[payfast itn] ${note}`);
    // 200 either way: a rejected notification shouldn't be retried.
    return new Response("OK");
  } catch (e) {
    console.error("[payfast itn] failed", e);
    return new Response("Error", { status: 500 }); // PayFast retries
  }
}
