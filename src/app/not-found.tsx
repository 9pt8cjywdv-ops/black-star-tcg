import Link from "next/link";

export default function NotFound() {
  return (
    <div className="container-bst flex flex-col items-center gap-4 py-24 text-center">
      <span className="font-display text-6xl font-bold text-gold">404</span>
      <h1 className="font-display text-3xl font-bold">That page isn&apos;t in the binder.</h1>
      <Link href="/shop" className="btn-gold">Back to the shop</Link>
    </div>
  );
}
