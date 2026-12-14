import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { GAMES, PRODUCT_TYPES } from "@/lib/catalog";
import { formatZar } from "@/lib/money";
import { getStore } from "@/lib/store";

export default function AdminProducts() {
  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-3xl font-bold">Products</h1>
        <Link href="/admin/products/new" className="btn-gold">Add product</Link>
      </div>
      <Suspense fallback={<p className="text-muted">Loading…</p>}>
        <ProductTable />
      </Suspense>
    </div>
  );
}

async function ProductTable() {
  await connection();
  const store = getStore();
  const [regular, pre] = await Promise.all([
    store.listProducts({ view: "all", includeInactive: true }),
    store.listProducts({ view: "preorders", includeInactive: true }),
  ]);
  const products = [...regular, ...pre];
  return (
    <div className="overflow-x-auto rounded-2xl border border-line">
      <table className="w-full min-w-[760px] text-left text-sm">
        <thead className="bg-panel text-muted">
          <tr>
            {["Product", "Game", "Type", "Price", "Stock", "Status"].map((h) => (
              <th key={h} className="p-3 font-semibold">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {products.map((p) => (
            <tr key={p.id} className="border-t border-line">
              <td className="p-3">
                <Link href={`/admin/products/${p.id}`} className="font-semibold text-gold underline">{p.name}</Link>
              </td>
              <td className="p-3">{GAMES[p.game]}</td>
              <td className="p-3">{PRODUCT_TYPES[p.type]}</td>
              <td className="p-3">{formatZar(p.priceCents)}</td>
              <td className={`p-3 ${p.stock <= 2 ? "font-semibold text-danger" : ""}`}>{p.stock}</td>
              <td className="p-3">
                {!p.isActive ? "Hidden" : p.isPreorder ? "Pre-order" : "Live"}
                {p.isFeatured ? " · Featured" : ""}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
