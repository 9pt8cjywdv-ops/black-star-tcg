import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { unsubscribe } from "@/lib/signups";

export const metadata: Metadata = { title: "Unsubscribe", robots: { index: false } };

export default function Unsubscribe({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  return (
    <div className="container-bst max-w-xl pt-12 pb-16">
      <Suspense fallback={<p className="text-muted">One moment…</p>}>
        <Result searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Result({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  await connection();
  const { t } = await searchParams;
  const ok = t ? await unsubscribe(t).catch(() => false) : false;
  return (
    <div className="card p-6">
      <h1 className="font-display text-3xl font-bold">{ok ? "You're unsubscribed" : "Link not recognised"}</h1>
      <p className="mt-3 text-soft">
        {ok ? "You won't get the weekly news email any more. Order emails still arrive as normal." : "This unsubscribe link didn't work. Reply to any of our emails and we'll take you off the list."}
      </p>
    </div>
  );
}
