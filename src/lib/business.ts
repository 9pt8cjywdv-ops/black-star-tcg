/**
 * The legal details the store must show (ECT Act s43). Change them here only.
 */
export const BUSINESS = {
  tradingName: "Black Star TCG",
  legalName: "Morgans Holding (Pty) Ltd",
  registrationNumber: "2025/672741/07",
  director: "Matthew Zowie Morgan",
  /** Information Officer under POPIA (by default the head of the company). */
  informationOfficer: "Matthew Zowie Morgan",
  email: "orders@blackstartcg.co.za",
  phone: "064 652 7542",
  phoneIntl: "+27646527542",
  address: ["7 Mt Oklahoma Street", "Midlands Estate", "Midstream", "Gauteng", "1692"],
  returnDays: 7,
  /** Payment gateway named in the footer and policies. */
  paymentGateway: "Yoco",
} as const;

/** Optional checkout donation. */
export const CHARITY = {
  name: "Limitless Tomorrow",
  blurb: "a registered non-profit company (NPC) that supports homes for disadvantaged children",
  minCents: 1000,
  presetsCents: [1000, 5000, 10000],
} as const;

export const ADDRESS_ONE_LINE = BUSINESS.address.join(", ");
