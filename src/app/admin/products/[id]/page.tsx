import { notFound } from "next/navigation";
import { Suspense } from "react";
import { isSupabaseConfigured } from "@/lib/config";
import { getStore } from "@/lib/store";
import { ProductForm } from "../product-form";

export default function EditProduct({ params }: { params: Promise<{ id: string }> }) {
  return (
    <div className="flex max-w-3xl flex-col gap-5">
      <h1 className="font-display text-3xl font-bold">Edit product</h1>
      <Suspense fallback={<p className="text-muted">Loading…</p>}>
        <Editor params={params} />
      </Suspense>
    </div>
  );
}

async function Editor({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const product = await getStore().getProductById(id);
  if (!product) notFound();
  return <ProductForm product={product} allowUpload={isSupabaseConfigured} />;
}
