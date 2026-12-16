"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** PayFast confirms by a server-to-server notification, usually within seconds. Re-check for 2 minutes. */
export function WaitForPayment() {
  const router = useRouter();
  useEffect(() => {
    let n = 0;
    const id = setInterval(() => {
      n += 1;
      router.refresh();
      if (n >= 40) clearInterval(id);
    }, 3000);
    return () => clearInterval(id);
  }, [router]);
  return null;
}
