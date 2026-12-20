import "server-only";

function intFromEnv(name: string, fallback: number): number {
  const raw = process.env[name];
  if (raw === undefined || raw === "") return fallback;
  const value = Number.parseInt(raw, 10);
  if (!Number.isFinite(value) || value < 0) {
    throw new Error(`${name} must be a non-negative whole number of cents`);
  }
  return value;
}

export const config = {
  siteName: "Black Star TCG",
  siteUrl: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",

  /** Orders at or above this subtotal ship free (cents). */
  freeShippingThresholdCents: intFromEnv("FREE_SHIPPING_THRESHOLD_CENTS", 200_000),
  /** Flat courier / collection fee below the threshold (cents). Set this to your real rate. */
  flatShippingCents: intFromEnv("SHIPPING_FLAT_FEE_CENTS", 12_000),

  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
  // Vercel's Supabase integration may name these PUBLISHABLE / SECRET.
  supabaseAnonKey:
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || "",
  supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY || "",

  paymentProvider: (["yoco", "payfast"].includes(process.env.PAYMENT_PROVIDER ?? "")
    ? process.env.PAYMENT_PROVIDER
    : "mock") as "mock" | "yoco" | "payfast",
  /** PayFast merchant details (Settings → Integration in the PayFast dashboard). */
  payfastMerchantId: process.env.PAYFAST_MERCHANT_ID ?? "",
  payfastMerchantKey: process.env.PAYFAST_MERCHANT_KEY ?? "",
  /** PayFast "salt passphrase". Server only. */
  payfastPassphrase: process.env.PAYFAST_PASSPHRASE ?? "",
  /** true → sandbox.payfast.co.za (test payments, no real money). */
  payfastSandbox: process.env.PAYFAST_SANDBOX === "true",
  /** Yoco secret key (sk_test_… or sk_live_…). Server only. */
  yocoSecretKey: (process.env.YOCO_SECRET_KEY ?? "").trim(),
  /** Optional: Yoco webhook secret. Usually saved by the admin "Connect Yoco webhook" button instead. */
  yocoWebhookSecret: process.env.YOCO_WEBHOOK_SECRET ?? "",
  allowMockPayments:
    process.env.NODE_ENV !== "production" || process.env.ALLOW_MOCK_PAYMENTS === "true",

  /** Emails that get admin access in demo mode (comma separated). */
  demoAdminEmails: (process.env.DEMO_ADMIN_EMAILS ?? "admin@blackstartcg.test")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean),

  cronSecret: process.env.CRON_SECRET ?? "",
};

/** True when Supabase keys are present. Without them the site runs on built-in demo data. */
export const isSupabaseConfigured = Boolean(
  config.supabaseUrl && config.supabaseAnonKey && config.supabaseServiceRoleKey,
);
