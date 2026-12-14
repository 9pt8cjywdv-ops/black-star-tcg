import { notFound } from "next/navigation";
import { Suspense } from "react";
import { isSupabaseConfigured } from "@/lib/config";
import { isoToSastInput } from "@/lib/sast";
import { getStore } from "@/lib/store";
import { LotForm } from "../lot-form";

export default function EditLot({ params }: { params: Promise<{ id: string }> }) {
  return (
    <div className="flex max-w-3xl flex-col gap-5">
      <h1 className="font-display text-3xl font-bold">Edit lot</h1>
      <Suspense fallback={<p className="text-muted">Loading…</p>}>
        <Editor params={params} />
      </Suspense>
    </div>
  );
}

async function Editor({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const lot = (await getStore().listLots({ includeDrafts: true })).find((l) => l.id === id);
  if (!lot) notFound();
  return (
    <LotForm
      lot={lot}
      allowUpload={isSupabaseConfigured}
      times={{ startsAt: isoToSastInput(lot.startsAt), endsAt: isoToSastInput(lot.endsAt) }}
      defaults={{ startsAt: "", endsAt: "", nextLotNumber: lot.lotNumber }}
    />
  );
}
