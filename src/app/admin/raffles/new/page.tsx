import { connection } from "next/server";
import { Suspense } from "react";
import { isoToSastInput } from "@/lib/sast";
import { getStore } from "@/lib/store";
import { RaffleForm } from "../raffle-form";

export default function NewRaffle() {
  return (
    <div className="flex max-w-3xl flex-col gap-5">
      <h1 className="font-display text-3xl font-bold">Add raffle</h1>
      <Suspense fallback={<p className="text-muted">Loading…</p>}>
        <Form />
      </Suspense>
    </div>
  );
}

/** Default: open now, close next Sunday 20:00 SAST. */
function nextSunday20(now: Date): string {
  const sast = new Date(now.getTime() + 2 * 3600_000);
  const days = (7 - sast.getUTCDay()) % 7 || 7;
  const d = new Date(Date.UTC(sast.getUTCFullYear(), sast.getUTCMonth(), sast.getUTCDate() + days, 18, 0));
  return d.toISOString();
}

async function Form() {
  await connection();
  const now = new Date();
  const products = (await getStore().listProducts({})).filter((p) => p.isActive);
  return (
    <RaffleForm
      raffle={null}
      products={products.map((p) => ({ id: p.id, name: p.name }))}
      times={{ startsAt: isoToSastInput(now.toISOString()), endsAt: isoToSastInput(nextSunday20(now)) }}
    />
  );
}
