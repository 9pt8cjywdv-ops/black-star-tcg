export function shippingCentsFor(
  subtotalCents: number,
  opts: { freeShippingThresholdCents: number; flatShippingCents: number },
): number {
  return subtotalCents >= opts.freeShippingThresholdCents ? 0 : opts.flatShippingCents;
}
