"use client";
import { createBrowserClient } from "@supabase/ssr";

let client: ReturnType<typeof createBrowserClient> | null = null;

/** Browser client for live auction updates. Returns null when Supabase is not configured. */
export function getBrowserSupabase(url: string | undefined, anonKey: string | undefined) {
  if (!url || !anonKey) return null;
  client ??= createBrowserClient(url, anonKey);
  return client;
}
