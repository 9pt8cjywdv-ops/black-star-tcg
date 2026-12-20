import { connection } from "next/server";
import { Suspense } from "react";
import { emailConfigured } from "@/lib/email";
import { listSubscribers } from "@/lib/signups";

export default function AdminSubscribers() {
  return (
    <div className="flex flex-col gap-5">
      <h1 className="font-display text-3xl font-bold">Newsletter</h1>
      <p className="max-w-3xl text-sm text-muted">
        Everyone here gets the Monday news roundup by email, with an unsubscribe link.
        {emailConfigured() ? "" : " Emails start once the email service (Resend) is connected."}
      </p>
      <Suspense fallback={<p className="text-muted">Loading…</p>}>
        <List />
      </Suspense>
    </div>
  );
}

async function List() {
  await connection();
  const subs = await listSubscribers();
  const active = subs.filter((s) => s.active);
  if (!subs.length) return <p className="text-muted">No subscribers yet.</p>;
  return (
    <div className="flex flex-col gap-3">
      <p className="font-semibold">{active.length} subscribed{subs.length > active.length ? `, ${subs.length - active.length} unsubscribed` : ""}</p>
      <ul className="card divide-y divide-line text-sm">
        {subs.map((s) => (
          <li key={s.email} className="flex justify-between gap-3 p-3">
            <span className={s.active ? "" : "text-muted line-through"}>{s.email}</span>
            <span className="text-muted">{new Date(s.createdAt).toLocaleDateString("en-ZA")}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
