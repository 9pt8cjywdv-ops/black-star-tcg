import "server-only";
import { createHash } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { config, isSupabaseConfigured } from "./config";
import { getStore } from "./store";
import { MemoryStore } from "./store/memory-store";
import { createServiceClient, createUserClient } from "./supabase/server";
import type { CurrentUser } from "./types";

export const DEMO_COOKIE = "bst_demo_user";

/** Stable fake user id for a demo email. */
export function demoUserId(email: string): string {
  const h = createHash("sha256").update(email.toLowerCase()).digest("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

/**
 * Demo admin is off in production unless DEMO_ALLOW_ADMIN=true, so a public demo can't be
 * taken over. Never set that on a site connected to Supabase (it has no effect there anyway).
 */
export function demoAdminAllowed(): boolean {
  return process.env.NODE_ENV !== "production" || process.env.DEMO_ALLOW_ADMIN === "true";
}

/** The signed-in visitor, or null. Reads cookies: call it inside a <Suspense> boundary. */
export async function getCurrentUser(): Promise<CurrentUser | null> {
  if (isSupabaseConfigured) {
    const db = await createUserClient();
    const { data } = await db.auth.getUser();
    if (!data.user) return null;
    const { data: profile } = await createServiceClient()
      .from("profiles")
      .select("full_name, role")
      .eq("id", data.user.id)
      .maybeSingle();
    return {
      id: data.user.id,
      email: data.user.email ?? "",
      name: profile?.full_name || (data.user.email ?? "").split("@")[0],
      isAdmin: profile?.role === "admin",
    };
  }

  const raw = (await cookies()).get(DEMO_COOKIE)?.value;
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as { email?: unknown; name?: unknown };
    if (typeof parsed.email !== "string" || !parsed.email.includes("@")) return null;
    const email = parsed.email.toLowerCase();
    const name = typeof parsed.name === "string" && parsed.name ? parsed.name : email.split("@")[0];
    const id = demoUserId(email);
    const store = getStore();
    if (store instanceof MemoryStore) store.registerUser(id, email, name);
    return { id, email, name, isAdmin: demoAdminAllowed() && config.demoAdminEmails.includes(email) };
  } catch {
    return null;
  }
}

export async function requireUser(next: string): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);
  return user;
}

export async function requireAdmin(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/admin");
  if (!user.isAdmin) redirect("/");
  return user;
}
