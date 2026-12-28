"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

/** A saved product, kept in this browser like the cart. Prices are shown as saved; the shop re-prices at checkout. */
export type WishlistItem = {
  productId: string;
  slug: string;
  name: string;
  imageUrl: string | null;
  priceCents: number;
  /** e.g. "Pokémon · Booster box" */
  label: string;
};

type WishlistValue = {
  items: WishlistItem[];
  ready: boolean;
  count: number;
  has: (productId: string) => boolean;
  toggle: (item: WishlistItem) => boolean;
  remove: (productId: string) => void;
};

const STORAGE_KEY = "bst_wishlist_v1";
const WishlistContext = createContext<WishlistValue | null>(null);

function load(): WishlistItem[] {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "[]");
    return Array.isArray(parsed) ? parsed.filter((i) => i && typeof i.productId === "string" && typeof i.slug === "string") : [];
  } catch {
    return [];
  }
}

export function WishlistProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<WishlistItem[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    // Browser storage is only readable after mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setItems(load());
    setReady(true);
    const onStorage = (e: StorageEvent) => e.key === STORAGE_KEY && setItems(load());
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Storage full or blocked: the wishlist still works for this visit.
    }
  }, [items, ready]);

  const has = useCallback((id: string) => items.some((i) => i.productId === id), [items]);
  const toggle = useCallback(
    (item: WishlistItem) => {
      const saved = items.some((i) => i.productId === item.productId);
      setItems((list) => (saved ? list.filter((i) => i.productId !== item.productId) : [item, ...list]));
      return !saved;
    },
    [items],
  );
  const remove = useCallback((id: string) => setItems((list) => list.filter((i) => i.productId !== id)), []);

  const value = useMemo(() => ({ items, ready, count: items.length, has, toggle, remove }), [items, ready, has, toggle, remove]);
  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>;
}

export function useWishlist() {
  const ctx = useContext(WishlistContext);
  if (!ctx) throw new Error("useWishlist must be used inside WishlistProvider");
  return ctx;
}
