import { connection } from "next/server";
import { Suspense } from "react";
import { nextFridayCloseIso } from "@/lib/auction-rules";
import { isSupabaseConfigured } from "@/lib/config";
import { isoToSastInput } from "@/lib/sast";
import { getStore } from "@/lib/store";
import { LotForm } from "../lot-form";

export default function NewLot() {
  return (
    <div className="flex max-w-3xl flex-col gap-5">
      <h1 className="font-display text-3xl font-bold">Add lot</h1>
      <Suspense fallback={<p className="text-muted">Loading…</p>}>
        <NewLotForm />
      </Suspense>
    </div>
  );
}

async function NewLotForm() {
  await connection();
  const lots = await getStore().listLots({ includeDrafts: true });
  const now = new Date();
  return (
    <LotForm
      lot={null}
      times={null}
      allowUpload={isSupabaseConfigured}
      defaults={{
        startsAt: isoToSastInput(now.toISOString()),
        endsAt: isoToSastInput(nextFridayCloseIso(now)),
        nextLotNumber: Math.max(100, ...lots.map((l) => l.lotNumber)) + 1,
      }}
    />
  );
}
