/** The shop opens for orders at midnight SAST on Monday 11 January 2027. */
export const SHOP_OPENS_AT = Date.parse("2027-01-11T00:00:00+02:00");
export const SHOP_OPENS_TEXT = "11 January";
export const SHOP_CLOSED_MESSAGE = `The shop opens on Monday ${SHOP_OPENS_TEXT}. You can browse now and start shopping from then.`;

export const shopIsOpen = (now = Date.now()) => now >= SHOP_OPENS_AT;
