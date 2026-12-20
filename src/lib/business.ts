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
  /** Department of Social Development NPO number, if registered. */
  npoNumber: "",
  /**
   * Printed on Section 18A certificates. Certificates can't be issued until the registered name,
   * address and Section 18A (PBO) reference number are filled in.
   */
  s18a: {
    // From SARS's approval letter of 23 April 2026 (case 574994577).
    registeredName: "Limitless Tomorrow",
    address: "7 Mount Oklahoma Street, Midlands Estate, Centurion, 1692",
    /** SARS exemption reference number, used as the Section 18A (PBO) number. Section 18A effective 2026-04-23. */
    pboNumber: "930089239",
    /** CIPC registration number (COR14.3, registered 15 October 2025). */
    npcRegistration: "2025/809300/08",
    taxNumber: "9303808266",
    signatory: "Matthew Zowie Morgan, Director",
  },
} as const;

/** "NPC 2020/123456/08 · NPO 123-456" once the numbers are filled in, else "". */
export const charityNumbers = () =>
  [
    CHARITY.s18a.npcRegistration && `NPC ${CHARITY.s18a.npcRegistration}`,
    CHARITY.npoNumber && `NPO ${CHARITY.npoNumber}`,
    CHARITY.s18a.pboNumber && `PBO ${CHARITY.s18a.pboNumber}`,
  ]
    .filter(Boolean)
    .join(" · ");

export const s18aReady = () => Boolean(CHARITY.s18a.registeredName && CHARITY.s18a.address && CHARITY.s18a.pboNumber);

export const ADDRESS_ONE_LINE = BUSINESS.address.join(", ");
