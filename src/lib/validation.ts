import { z } from "zod";

export const PROVINCES = [
  "Eastern Cape",
  "Free State",
  "Gauteng",
  "KwaZulu-Natal",
  "Limpopo",
  "Mpumalanga",
  "North West",
  "Northern Cape",
  "Western Cape",
] as const;

export const cartLinesSchema = z
  .array(z.object({ productId: z.uuid(), quantity: z.number().int().min(1).max(50) }))
  .min(1, "Your cart is empty")
  .max(50);

export const addressSchema = z.object({
  line1: z.string().trim().min(3, "Enter your street address").max(120),
  line2: z.string().trim().max(120).optional().default(""),
  suburb: z.string().trim().max(80).optional().default(""),
  city: z.string().trim().min(2, "Enter your city or town").max(80),
  province: z.enum(PROVINCES, { message: "Choose a province" }),
  postalCode: z.string().trim().regex(/^\d{4}$/, "Postal code must be 4 digits"),
});

export const DELIVERY_SERVICES = { pudo: "Pudo locker", postnet: "PostNet" } as const;
export type DeliveryService = keyof typeof DELIVERY_SERVICES;

/**
 * Delivery to a Pudo locker or PostNet branch. Stored in the order's shipping address.
 * A Pudo locker picked from the list (terminalId) needs nothing else; otherwise the branch or
 * locker name, city and province are required.
 */
export const pickupSchema = z
  .object({
    service: z.enum(["pudo", "postnet"], { message: "Choose Pudo locker or PostNet" }),
    line1: z.string().trim().max(160).optional().default(""),
    city: z.string().trim().max(80).optional().default(""),
    province: z.union([z.enum(PROVINCES), z.literal("")]).optional().default(""),
    postalCode: z.string().trim().max(4).optional().default(""),
    /** Pudo locker code (terminal id) picked from the locker list. */
    terminalId: z.string().trim().max(20).optional().default(""),
  })
  .superRefine((v, ctx) => {
    if (v.service === "pudo" && v.terminalId) return;
    if (v.line1.length < 3)
      ctx.addIssue({ code: "custom", path: ["line1"], message: "Enter your preferred Pudo locker or PostNet branch" });
    else if (v.city.length < 2) ctx.addIssue({ code: "custom", path: ["city"], message: "Enter your city or town" });
    else if (!v.province) ctx.addIssue({ code: "custom", path: ["province"], message: "Choose a province" });
  });

/** Just enough to price delivery before the form is complete. */
export const shippingTargetSchema = z.object({
  service: z.enum(["pudo", "postnet"]),
  terminalId: z.string().trim().max(20).optional().default(""),
});

export const contactSchema = z.object({
  email: z.email("Enter a valid email").max(200),
  customerName: z.string().trim().min(2, "Enter your name").max(120),
  phone: z
    .string()
    .trim()
    .regex(/^(\+27|0)[0-9 ]{9,12}$/, "Enter a South African phone number, e.g. 082 123 4567"),
});

export const deliverySchema = z.discriminatedUnion("shippingMethod", [
  z.object({ shippingMethod: z.literal("courier"), shippingAddress: pickupSchema }),
  z.object({ shippingMethod: z.literal("collection"), shippingAddress: addressSchema.nullable().optional() }),
]);

export const checkoutSchema = contactSchema.and(deliverySchema).and(z.object({ items: cartLinesSchema }));

/** First readable message from a zod error. */
export function firstIssue(error: z.ZodError): string {
  return error.issues[0]?.message ?? "Please check the form";
}
