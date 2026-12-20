import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/auth";

export const metadata: Metadata = { title: "Admin", robots: { index: false } };

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="container-bst pt-8 pb-12">
      <div className="mb-8 flex flex-wrap items-center gap-6 border-b border-line pb-4">
        <span className="font-display text-2xl font-bold">Admin</span>
        <nav aria-label="Admin" className="flex flex-wrap gap-5 text-[15px] font-semibold text-soft">
          <Link href="/admin" className="hover:text-gold">Overview</Link>
          <Link href="/admin/products" className="hover:text-gold">Products</Link>
          <Link href="/admin/orders" className="hover:text-gold">Orders</Link>
          <Link href="/admin/auctions" className="hover:text-gold">Auctions</Link>
          <Link href="/admin/raffles" className="hover:text-gold">Raffles</Link>
          <Link href="/admin/packs" className="hover:text-gold">Packs</Link>
          <Link href="/admin/news" className="hover:text-gold">News</Link>
          <Link href="/admin/subscribers" className="hover:text-gold">Newsletter</Link>
          <Link href="/admin/sell" className="hover:text-gold">Sell requests</Link>
          <Link href="/admin/donations" className="hover:text-gold">Donations</Link>
          <Link href="/admin/payments" className="hover:text-gold">Payments</Link>
        </nav>
      </div>
      <Suspense fallback={<p className="text-muted">Loading…</p>}>
        <Gate>{children}</Gate>
      </Suspense>
    </div>
  );
}

async function Gate({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return <>{children}</>;
}
