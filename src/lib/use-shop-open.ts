"use client";

import { useSyncExternalStore } from "react";
import { shopIsOpen } from "./opening";

const noop = () => () => {};

/** Client hook: false on the server and in the first paint, then the real answer in the browser. */
export function useShopOpen(): boolean {
  return useSyncExternalStore(noop, () => shopIsOpen(), () => false);
}
