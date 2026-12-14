"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { DEMO_COOKIE } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/config";
import { createUserClient } from "@/lib/supabase/server";
import { firstIssue } from "@/lib/validation";

function safeNext(raw: FormDataEntryValue | null): string {
  const v = typeof raw === "string" ? raw : "";
  return v.startsWith("/") && !v.startsWith("//") ? v : "/account";
}

const credentials = z.object({
  email: z.email("Enter a valid email"),
  password: z.string().min(8, "Password must be at least 8 characters").max(200),
});

export type AuthState = { error?: string; message?: string } | null;

export async function signIn(_prev: AuthState, form: FormData): Promise<AuthState> {
  const next = safeNext(form.get("next"));
  if (!isSupabaseConfigured) {
    const email = z.email().safeParse(String(form.get("email") ?? "").trim().toLowerCase());
    if (!email.success) return { error: "Enter a valid email" };
    (await cookies()).set(DEMO_COOKIE, JSON.stringify({ email: email.data, name: String(form.get("fullName") ?? "").trim().slice(0, 60) }), {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
    redirect(next);
  }
  const parsed = credentials.safeParse({ email: form.get("email"), password: form.get("password") });
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  const db = await createUserClient();
  const { error } = await db.auth.signInWithPassword(parsed.data);
  if (error) return { error: "Email or password is incorrect" };
  redirect(next);
}

export async function signUp(_prev: AuthState, form: FormData): Promise<AuthState> {
  if (!isSupabaseConfigured) return signIn(_prev, form);
  const parsed = credentials
    .extend({ fullName: z.string().trim().min(2, "Enter your name").max(120) })
    .safeParse({ email: form.get("email"), password: form.get("password"), fullName: form.get("fullName") });
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  const db = await createUserClient();
  const { data, error } = await db.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: { data: { full_name: parsed.data.fullName } },
  });
  if (error) return { error: error.message };
  if (!data.session) return { message: "Check your email to confirm your account, then sign in." };
  redirect(safeNext(form.get("next")));
}

export async function signOut() {
  if (isSupabaseConfigured) {
    const db = await createUserClient();
    await db.auth.signOut();
  } else {
    (await cookies()).delete(DEMO_COOKIE);
  }
  redirect("/");
}
