import { requireAdmin } from "@/lib/auth";
import { DONOR_TYPES, ID_TYPES, listS18aRequests } from "@/lib/s18a";
import { getStore } from "@/lib/store";

const csv = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;

/** Issued certificates with the donor details Limitless Tomorrow needs for its IT3(d) return. */
export async function GET() {
  await requireAdmin();
  const [orders, requests] = await Promise.all([getStore().listOrders(), listS18aRequests()]);
  const byId = new Map(orders.map((o) => [o.id, o]));
  const head = ["Receipt number", "Date issued", "Donation date", "Amount (R)", "Donor name", "Nature of person", "ID type", "ID country", "ID or registration number", "Income tax number", "Address", "Phone", "Email", "Order"];
  const rows = [...requests.values()]
    .filter((r) => r.receiptNumber)
    .sort((a, b) => a.receiptNumber!.localeCompare(b.receiptNumber!))
    .map((r) => {
      const o = byId.get(r.orderId);
      return [r.receiptNumber, r.issuedAt?.slice(0, 10), o?.paidAt?.slice(0, 10), o ? (o.donationCents / 100).toFixed(2) : "", r.donorName, DONOR_TYPES[r.donorType], ID_TYPES[r.idType], r.idCountry, r.idNumber, r.taxNumber, r.address, o?.phone, o?.email, o?.orderNumber];
    });
  const body = [head, ...rows].map((row) => row.map(csv).join(",")).join("\n");
  return new Response(body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="limitless-tomorrow-s18a.csv"',
      "Cache-Control": "no-store",
    },
  });
}
