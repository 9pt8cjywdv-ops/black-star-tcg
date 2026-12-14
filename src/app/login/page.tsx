import type { Metadata } from "next";
import { Suspense } from "react";
import { config, isSupabaseConfigured } from "@/lib/config";
import { demoAdminAllowed } from "@/lib/auth";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

type Search = Promise<Record<string, string | string[] | undefined>>;

export default function LoginPage({ searchParams }: { searchParams: Search }) {
  return (
    <div className="container-bst max-w-md pt-10 pb-16">
      <h1 className="mb-2 font-display text-4xl font-bold">Sign in</h1>
      <p className="mb-6 text-soft">Sign in to bid in the auction house and track your orders.</p>
      <Suspense fallback={null}>
        <NextParam searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function NextParam({ searchParams }: { searchParams: Search }) {
  const sp = await searchParams;
  const next = typeof sp.next === "string" ? sp.next : "/account";
  return (
    <>
      {/* Read at request time: depends on runtime environment variables. */}
      {!isSupabaseConfigured && (
        <p className="mb-6 rounded-xl border border-cyan-deep bg-[#11111a] p-4 text-sm text-soft">
          Demo mode: enter any email, no password needed.
          {demoAdminAllowed() && (
            <> Use <code className="text-cyan">{config.demoAdminEmails[0]}</code> to open the admin.</>
          )}
        </p>
      )}
      <LoginForm next={next} passwordless={!isSupabaseConfigured} />
    </>
  );
}
