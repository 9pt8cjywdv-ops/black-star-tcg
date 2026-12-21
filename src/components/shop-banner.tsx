"use client";

import { SHOP_OPENS_TEXT } from "@/lib/opening";
import { useShopOpen } from "@/lib/use-shop-open";

export function ShopBanner({ openText }: { openText: string }) {
  const open = useShopOpen();
  return <>{open ? openText : `We open on Monday ${SHOP_OPENS_TEXT}. Browse now and start shopping from the 11th.`}</>;
}
