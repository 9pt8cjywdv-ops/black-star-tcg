"use client";

import { useActionState, useState } from "react";
import { GAMES, PRODUCT_TYPES, type Product } from "@/lib/catalog";
import { saveProductAction } from "../actions";

const rands = (cents: number | null | undefined) => (cents == null ? "" : String(cents / 100));
const slugify = (s: string) =>
  s.toLowerCase().normalize("NFKD").replace(/[^\w\s-]/g, "").trim().replace(/[\s_-]+/g, "-").replace(/^-|-$/g, "");

export function ProductForm({ product, allowUpload }: { product: Product | null; allowUpload: boolean }) {
  const [state, action, pending] = useActionState(saveProductAction.bind(null, product?.id ?? null), null);
  const [slug, setSlug] = useState(product?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(Boolean(product));

  return (
    <form action={action} className="card grid gap-5 p-6 md:grid-cols-2">
      <label className="label md:col-span-2">
        Name
        <input
          name="name"
          required
          defaultValue={product?.name}
          className="field"
          onChange={(e) => !slugTouched && setSlug(slugify(e.target.value))}
        />
      </label>
      <label className="label md:col-span-2">
        URL slug
        <input
          name="slug"
          required
          value={slug}
          onChange={(e) => {
            setSlugTouched(true);
            setSlug(e.target.value);
          }}
          className="field"
        />
      </label>
      <label className="label md:col-span-2">
        Description
        <textarea name="description" rows={3} defaultValue={product?.description} className="field h-auto py-2" />
      </label>
      <label className="label">
        Game
        <select name="game" defaultValue={product?.game ?? "pokemon"} className="field">
          {Object.entries(GAMES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      </label>
      <label className="label">
        Type
        <select name="type" defaultValue={product?.type ?? "booster-box"} className="field">
          {Object.entries(PRODUCT_TYPES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      </label>
      <label className="label">
        Price (Rand)
        <input name="price" required inputMode="decimal" defaultValue={rands(product?.priceCents)} className="field" />
      </label>
      <label className="label">
        Was price (optional, shows struck through)
        <input name="compareAt" inputMode="decimal" defaultValue={rands(product?.compareAtCents)} className="field" />
      </label>
      <label className="label">
        Stock (for pre-orders: how many you can take)
        <input name="stock" type="number" min={0} required defaultValue={product?.stock ?? 0} className="field" />
      </label>
      <label className="label">
        Language
        <input name="language" required defaultValue={product?.language ?? "English"} className="field" />
      </label>
      <label className="label">
        Set
        <input name="setName" defaultValue={product?.setName ?? ""} className="field" />
      </label>
      <label className="label">
        Release date (pre-orders)
        <input name="releaseDate" type="date" defaultValue={product?.releaseDate ?? ""} className="field" />
      </label>
      <label className="label">
        Stock note (shown instead of the stock count, e.g. Available January)
        <input name="stockNote" maxLength={60} defaultValue={product?.stockNote ?? ""} className="field" />
      </label>
      <label className="label">
        Image URL
        <input name="imageUrl" defaultValue={product?.imageUrl ?? ""} className="field" />
      </label>
      {allowUpload && (
        <label className="label">
          Or upload a photo (replaces the URL)
          <input name="photo" type="file" accept="image/*" className="field pt-2" />
        </label>
      )}
      <label className="label">
        Sort order (lower shows first)
        <input name="sortOrder" type="number" defaultValue={product?.sortOrder ?? 0} className="field" />
      </label>
      <div className="flex flex-wrap gap-6 md:col-span-2">
        {[
          ["isActive", "Visible in the shop", product?.isActive ?? true],
          ["isPreorder", "Pre-order", product?.isPreorder ?? false],
          ["isFeatured", "Featured on the home page", product?.isFeatured ?? false],
        ].map(([name, label, checked]) => (
          <label key={String(name)} className="flex min-h-11 items-center gap-2.5">
            <input type="checkbox" name={String(name)} defaultChecked={Boolean(checked)} className="h-5 w-5 accent-gold" />
            {String(label)}
          </label>
        ))}
      </div>
      {state?.error && <p role="alert" className="text-sm text-danger md:col-span-2">{state.error}</p>}
      <button type="submit" disabled={pending} className="btn-gold md:col-span-2">
        {pending ? "Saving…" : "Save product"}
      </button>
    </form>
  );
}
