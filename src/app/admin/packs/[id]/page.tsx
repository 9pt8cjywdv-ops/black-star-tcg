import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { formatZar } from "@/lib/money";
import { expectedValue, getPool, getTier } from "@/lib/packs";
import { getStore } from "@/lib/store";
import { addPoolCardAction, removePoolCardAction } from "../actions";
import { TierForm } from "../tier-form";

const pct = (x: number) => (x ? `${(x * 100).toFixed(x < 0.1 ? 1 : 0)}%` : "—");

export default function EditPack({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<p className="text-muted">Loading…</p>}>
      <Edit params={params} />
    </Suspense>
  );
}

async function Edit({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  const tier = await getTier(id);
  if (!tier) notFound();
  const [pool, products] = await Promise.all([getPool(tier.id), getStore().listProducts({ view: "all" })]);
  const inPool = new Set(pool.map((c) => c.productId));
  // Graded slabs now; raw singles can be added the same way.
  const candidates = products.filter((p) => (p.type === "graded" || p.type === "single") && p.stock > 0 && !inPool.has(p.id));
  const ev = expectedValue(pool);
  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-display text-3xl font-bold">{tier.name} pack</h1>
      <TierForm tier={tier} />

      <section className="flex flex-col gap-3">
        <h2 className="font-display text-2xl font-bold">Cards in this pack</h2>
        <p className="text-sm text-soft">
          Each card&apos;s chance is its weight divided by the total weight of cards still in stock. Average card value:{" "}
          <strong className={ev >= tier.priceCents ? "text-danger" : "text-gold"}>{formatZar(ev)}</strong> against a pack price of {formatZar(tier.priceCents)}.
          A card in this pack is still for sale in the shop, and a card can sit in more than one pack.
        </p>
        <div className="overflow-x-auto rounded-2xl border border-line">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="bg-panel text-muted">
              <tr>{["Card", "Value", "In stock", "Weight", "Chance", ""].map((h) => <th key={h} className="p-3 font-semibold">{h}</th>)}</tr>
            </thead>
            <tbody>
              {pool.map((c) => (
                <tr key={c.productId} className="border-t border-line">
                  <td className="p-3">{c.name}</td>
                  <td className="p-3">{formatZar(c.valueCents)}</td>
                  <td className="p-3">{c.stock}</td>
                  <td className="p-3">
                    <form action={addPoolCardAction.bind(null, tier.id)} className="flex gap-2">
                      <input type="hidden" name="productId" value={c.productId} />
                      <input name="weight" type="number" min={1} defaultValue={c.weight} className="field w-24 py-1" />
                      <button type="submit" className="btn-ghost py-1 text-xs">Set</button>
                    </form>
                  </td>
                  <td className="p-3">{pct(c.chance)}</td>
                  <td className="p-3">
                    <form action={removePoolCardAction.bind(null, tier.id, c.productId)}>
                      <button type="submit" className="text-danger underline">Remove</button>
                    </form>
                  </td>
                </tr>
              ))}
              {pool.length === 0 && <tr><td colSpan={6} className="p-3 text-muted">No cards yet.</td></tr>}
            </tbody>
          </table>
        </div>
        <form action={addPoolCardAction.bind(null, tier.id)} className="card flex flex-wrap items-end gap-3 p-4">
          <label className="label min-w-0 flex-1">
            Add a card
            <select name="productId" className="field" required defaultValue="">
              <option value="" disabled>Choose a slab or single…</option>
              {candidates.map((p) => (
                <option key={p.id} value={p.id}>{p.type === "graded" ? "Slab" : "Single"} · {p.name} · {formatZar(p.priceCents)}</option>
              ))}
            </select>
          </label>
          <label className="label w-28">Weight<input name="weight" type="number" min={1} defaultValue={10} className="field" /></label>
          <button type="submit" className="btn-gold">Add</button>
        </form>
      </section>
    </div>
  );
}
