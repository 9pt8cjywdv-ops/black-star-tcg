import { isSupabaseConfigured } from "@/lib/config";
import { ProductForm } from "../product-form";

export default function NewProduct() {
  return (
    <div className="flex max-w-3xl flex-col gap-5">
      <h1 className="font-display text-3xl font-bold">Add product</h1>
      <ProductForm product={null} allowUpload={isSupabaseConfigured} />
    </div>
  );
}
