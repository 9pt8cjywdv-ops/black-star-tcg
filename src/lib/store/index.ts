import "server-only";
import { isSupabaseConfigured } from "../config";
import { MemoryStore } from "./memory-store";
import { SupabaseStore } from "./supabase-store";
import type { DataStore } from "./types";

const globalForStore = globalThis as unknown as { __bstStore?: DataStore };

/** The app's data store: Supabase when configured, otherwise the in-memory demo store. */
export function getStore(): DataStore {
  globalForStore.__bstStore ??= isSupabaseConfigured ? new SupabaseStore() : new MemoryStore();
  return globalForStore.__bstStore;
}

export type { DataStore, ShippingRules } from "./types";
