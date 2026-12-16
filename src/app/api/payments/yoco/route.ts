import { updateTag } from "next/cache";
import { handleYocoEvent, verifyYocoSignature, yocoWebhookSecret } from "@/lib/payments/yoco";

/** Yoco calls this when a payment succeeds or fails. Signed with the webhook secret. */
export async function POST(request: Request) {
  const raw = await request.text();
  const secret = await yocoWebhookSecret();
  const ok = verifyYocoSignature(
    secret,
    {
      id: request.headers.get("webhook-id"),
      timestamp: request.headers.get("webhook-timestamp"),
      signature: request.headers.get("webhook-signature"),
    },
    raw,
  );
  if (!ok) return new Response("Invalid signature", { status: 401 });

  let event: unknown;
  try {
    event = JSON.parse(raw);
  } catch {
    return new Response("Bad JSON", { status: 400 });
  }
  try {
    const note = await handleYocoEvent(event as Parameters<typeof handleYocoEvent>[0]);
    if (note.startsWith("paid")) updateTag("products"); // stock changed
    console.log(`[yoco webhook] ${note}`);
    return Response.json({ received: true });
  } catch (e) {
    console.error("[yoco webhook] failed", e);
    // 500 makes Yoco retry later.
    return new Response("Error", { status: 500 });
  }
}
