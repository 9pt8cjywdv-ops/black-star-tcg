"use client";

import { startTransition, useActionState, type FormEvent } from "react";
import { sellAction } from "./actions";

export function SellForm() {
  const [state, action, pending] = useActionState(sellAction, null);

  // Phone photos are several MB each; shrink them to 1600px JPEGs before sending.
  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const photos = fd.getAll("photos").filter((f): f is File => f instanceof File && f.size > 0).slice(0, 6);
    fd.delete("photos");
    for (const f of photos) fd.append("photos", await shrink(f));
    startTransition(() => action(fd));
  }
  if (state?.ok) {
    return (
      <div className="card p-6">
        <h2 className="font-display text-2xl font-bold">Thanks, we&apos;ve got it</h2>
        <p className="mt-2 text-soft">We&apos;ll look at your cards and come back to you with an offer within 2 working days.</p>
      </div>
    );
  }
  return (
    <form onSubmit={onSubmit} className="card grid gap-4 p-6 md:grid-cols-2">
      <label className="flex flex-col gap-1.5">
        <span className="font-semibold">Your name</span>
        <input name="name" required className="field" autoComplete="name" />
      </label>
      <label className="flex flex-col gap-1.5">
        <span className="font-semibold">Email</span>
        <input name="email" type="email" required className="field" autoComplete="email" />
      </label>
      <label className="flex flex-col gap-1.5">
        <span className="font-semibold">Phone or WhatsApp <span className="font-normal text-muted">(optional)</span></span>
        <input name="phone" type="tel" className="field" autoComplete="tel" />
      </label>
      <label className="flex flex-col gap-1.5">
        <span className="font-semibold">You&apos;d like</span>
        <select name="wants" className="field" defaultValue="either">
          <option value="cash">Cash (EFT)</option>
          <option value="credit">Store credit</option>
          <option value="either">Either</option>
        </select>
      </label>
      <label className="flex flex-col gap-1.5 md:col-span-2">
        <span className="font-semibold">What are you selling?</span>
        <span className="text-sm text-muted">List the cards, sets or sealed items, with condition and any grades. A rough list is fine.</span>
        <textarea name="cards" required rows={6} className="field" />
      </label>
      <label className="flex flex-col gap-1.5 md:col-span-2">
        <span className="font-semibold">Photos <span className="font-normal text-muted">(optional, up to 6, 5 MB each)</span></span>
        <input name="photos" type="file" accept="image/*" multiple className="text-sm text-soft" />
      </label>
      <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
      {state?.error && <p role="alert" className="text-sm text-danger md:col-span-2">{state.error}</p>}
      <div className="md:col-span-2">
        <button type="submit" disabled={pending} className="btn-gold">{pending ? "Sending…" : "Get an offer"}</button>
      </div>
    </form>
  );
}

async function shrink(file: File): Promise<File> {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.82));
    return blob ? new File([blob], file.name.replace(/\.[^.]+$/, "") + ".jpg", { type: "image/jpeg" }) : file;
  } catch {
    return file;
  }
}
