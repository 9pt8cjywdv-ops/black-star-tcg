import "server-only";
import { z } from "zod";
import { CHARITY, s18aReady } from "./business";
import { isSupabaseConfigured } from "./config";
import { layout, p, sendEmail } from "./email";
import { formatZar } from "./money";
import { getStore } from "./store";
import { createServiceClient } from "./supabase/server";
import type { Order } from "./types";
import { StoreError } from "./types";

export const DONOR_TYPES = { individual: "Individual", company: "Company", trust: "Trust" } as const;
export const ID_TYPES = { sa_id: "South African ID", passport: "Passport", registration: "Registration number" } as const;

/** What the customer fills in at checkout when they ask for a certificate. */
export const s18aSchema = z
  .object({
    donorType: z.enum(["individual", "company", "trust"]),
    donorName: z.string().trim().min(2, "Enter the name for the tax certificate").max(150),
    idType: z.enum(["sa_id", "passport", "registration"]),
    idCountry: z.string().trim().max(60).default("South Africa"),
    idNumber: z.string().trim().min(4, "Enter the ID, passport or registration number for the tax certificate").max(40),
    taxNumber: z.string().trim().max(20).default(""),
    address: z.string().trim().min(8, "Enter the address for the tax certificate").max(300),
  })
  .superRefine((v, ctx) => {
    if (v.donorType !== "individual" && v.idType !== "registration")
      ctx.addIssue({ code: "custom", message: "Companies and trusts use their registration number", path: ["idType"] });
    if (v.idType === "sa_id" && !/^\d{13}$/.test(v.idNumber.replace(/\s/g, "")))
      ctx.addIssue({ code: "custom", message: "A South African ID number has 13 digits", path: ["idNumber"] });
    if (v.taxNumber && !/^\d{10}$/.test(v.taxNumber.replace(/\s/g, "")))
      ctx.addIssue({ code: "custom", message: "An income tax number has 10 digits (or leave it blank)", path: ["taxNumber"] });
  });
export type S18aInput = z.infer<typeof s18aSchema>;

export type S18aRequest = S18aInput & {
  orderId: string;
  receiptNumber: string | null;
  issuedAt: string | null;
  emailedAt: string | null;
};

const db = () => {
  if (!isSupabaseConfigured) throw new StoreError("This needs the live database");
  return createServiceClient();
};

/* eslint-disable @typescript-eslint/no-explicit-any */
const fromRow = (r: any): S18aRequest => ({
  orderId: r.order_id,
  donorType: r.donor_type,
  donorName: r.donor_name,
  idType: r.id_type,
  idCountry: r.id_country,
  idNumber: r.id_number,
  taxNumber: r.tax_number,
  address: r.address,
  receiptNumber: r.receipt_number,
  issuedAt: r.issued_at,
  emailedAt: r.emailed_at,
});

export async function saveS18aRequest(orderId: string, v: S18aInput) {
  const { error } = await db().from("s18a_requests").upsert({
    order_id: orderId,
    donor_type: v.donorType,
    donor_name: v.donorName,
    id_type: v.idType,
    id_country: v.idType === "passport" ? v.idCountry || "South Africa" : "South Africa",
    id_number: v.idNumber.replace(/\s/g, ""),
    tax_number: v.taxNumber.replace(/\s/g, ""),
    address: v.address,
  });
  if (error) throw new Error(error.message);
}

export async function getS18aRequest(orderId: string): Promise<S18aRequest | null> {
  const { data, error } = await db().from("s18a_requests").select("*").eq("order_id", orderId).maybeSingle();
  if (error) throw new Error(error.message);
  return data ? fromRow(data) : null;
}

export async function listS18aRequests(): Promise<Map<string, S18aRequest>> {
  if (!isSupabaseConfigured) return new Map();
  const { data, error } = await db().from("s18a_requests").select("*");
  if (error) throw new Error(error.message);
  return new Map((data ?? []).map((r) => [r.order_id as string, fromRow(r)]));
}

const longDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-ZA", { timeZone: "Africa/Johannesburg", day: "numeric", month: "long", year: "numeric" });
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** The certificate as an HTML block, used for the printable page and the email. */
export function certificateHtml(order: Order, r: S18aRequest) {
  const c = CHARITY.s18a;
  const row = (k: string, v: string) =>
    v ? `<tr><td style="padding:6px 12px 6px 0;color:#555;vertical-align:top;white-space:nowrap">${esc(k)}</td><td style="padding:6px 0">${esc(v)}</td></tr>` : "";
  const idLabel = r.idType === "passport" ? `Passport (${r.idCountry})` : ID_TYPES[r.idType];
  return `<div style="font-family:Arial,Helvetica,sans-serif;color:#111;max-width:680px;border:2px solid #111;padding:28px">
<h2 style="margin:0 0 4px;font-size:20px">Section 18A Tax Deductible Receipt</h2>
<p style="margin:0 0 18px;color:#555;font-size:13px">Issued in terms of section 18A of the Income Tax Act, 1962</p>
<table style="font-size:14px;border-collapse:collapse;margin-bottom:14px">
${row("Receipt number", r.receiptNumber ?? "")}
${row("Date issued", r.issuedAt ? longDate(r.issuedAt) : "")}
</table>
<h3 style="font-size:15px;margin:14px 0 6px">Organisation</h3>
<table style="font-size:14px;border-collapse:collapse">
${row("Name", c.registeredName)}
${row("Address", c.address)}
${row("Section 18A (PBO) reference number", c.pboNumber)}
${row("NPC registration number", c.npcRegistration)}
${row("Income tax reference number", c.taxNumber)}
</table>
<h3 style="font-size:15px;margin:14px 0 6px">Donor</h3>
<table style="font-size:14px;border-collapse:collapse">
${row("Name", r.donorName)}
${row("Nature of person", DONOR_TYPES[r.donorType])}
${row(r.donorType === "individual" ? "Identification" : "Registration number", r.donorType === "individual" ? `${idLabel}: ${r.idNumber}` : r.idNumber)}
${row("Income tax reference number", r.taxNumber)}
${row("Address", r.address)}
${row("Contact number", order.phone)}
${row("Email", order.email)}
</table>
<h3 style="font-size:15px;margin:14px 0 6px">Donation</h3>
<table style="font-size:14px;border-collapse:collapse">
${row("Amount", `${formatZar(order.donationCents)} (cash)`)}
${row("Date received", order.paidAt ? longDate(order.paidAt) : "")}
${row("Received via", `Black Star TCG, order ${order.orderNumber}`)}
</table>
<p style="font-size:13px;line-height:1.5;margin:18px 0 0">We certify that this receipt is issued for the purposes of section 18A of the Income Tax Act, 1962, and that the donation has been or will be used exclusively for the object of ${esc(c.registeredName)} in carrying on the relevant public benefit activity.</p>
${c.signatory ? `<p style="font-size:13px;margin:28px 0 0">______________________________<br>${esc(c.signatory)}, for ${esc(c.registeredName)}</p>` : ""}
</div>`;
}

/** Numbers the certificate (once) and emails it to the donor. */
export async function issueAndEmail(orderId: string): Promise<{ receiptNumber: string; emailed: boolean }> {
  if (!s18aReady()) throw new StoreError("Add Limitless Tomorrow's registered name, address and Section 18A reference number first");
  const order = await getStore().getOrder(orderId);
  if (!order || order.donationCents <= 0) throw new StoreError("Order not found");
  if (order.status !== "paid" && order.status !== "fulfilled") throw new StoreError("Only paid orders get a certificate");
  const { data, error } = await db().rpc("issue_s18a_receipt", { p_order_id: orderId });
  if (error) throw new Error(error.message);
  const r = (await getS18aRequest(orderId))!;
  const html = layout(`Your Section 18A tax certificate`, [
    p(`Thank you for donating ${formatZar(order.donationCents)} to ${CHARITY.name} with your Black Star TCG order ${order.orderNumber}. Your tax certificate is below. Keep it for your tax return.`),
    certificateHtml(order, r),
  ].join(""));
  const emailed = await sendEmail({ key: `s18a:${r.receiptNumber}`, to: order.email, subject: `Section 18A tax certificate ${r.receiptNumber}`, html });
  if (emailed) await db().from("s18a_requests").update({ emailed_at: new Date().toISOString() }).eq("order_id", orderId);
  return { receiptNumber: String(data), emailed };
}
