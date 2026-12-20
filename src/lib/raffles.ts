import "server-only";
import { randomInt } from "node:crypto";
import { isSupabaseConfigured } from "./config";
import { createServiceClient } from "./supabase/server";
import { StoreError } from "./types";

/** One raffle entry for every R250 of products in a paid order (shipping not counted). */
export const RAND_PER_ENTRY = 250;
export const CENTS_PER_ENTRY = RAND_PER_ENTRY * 100;
export const ticketsFor = (subtotalCents: number) => Math.max(0, Math.floor(subtotalCents / CENTS_PER_ENTRY));

export type RaffleStatus = "scheduled" | "drawn" | "cancelled";

export type Raffle = {
  id: string;
  title: string;
  description: string;
  imageUrl: string | null;
  prizeValueCents: number;
  startsAt: string;
  endsAt: string;
  status: RaffleStatus;
  totalTickets: number;
  entrants: number;
  winnerTicket: number | null;
  drawnAt: string | null;
  /** Public: first name and surname initial only. */
  winnerDisplay: string | null;
};

export type RaffleEntry = {
  id: string;
  email: string;
  customerName: string;
  orderNumber: string | null;
  tickets: number;
  spendCents: number;
  createdAt: string;
  /** Ticket numbers this entry holds, e.g. 1–3. */
  firstTicket: number;
  lastTicket: number;
};

export type RaffleInput = {
  id?: string;
  title: string;
  description: string;
  imageUrl: string | null;
  prizeValueCents: number;
  startsAt: string;
  endsAt: string;
  status: "scheduled" | "cancelled";
};

/* eslint-disable @typescript-eslint/no-explicit-any -- rows come back untyped from PostgREST */

function db() {
  if (!isSupabaseConfigured) throw new StoreError("Raffles need the live database");
  return createServiceClient();
}

/** "Thabo Mokoena" -> "Thabo M." */
export function publicName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "A lucky customer";
  return parts.length > 1 ? `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.` : parts[0];
}

export function rafflePhase(r: Pick<Raffle, "status" | "startsAt" | "endsAt">, now = Date.now()) {
  if (r.status === "drawn") return "drawn" as const;
  if (r.status === "cancelled") return "cancelled" as const;
  if (now < Date.parse(r.startsAt)) return "upcoming" as const;
  if (now < Date.parse(r.endsAt)) return "open" as const;
  return "closed" as const;
}

async function withTotals(rows: any[]): Promise<Raffle[]> {
  if (!rows.length) return [];
  const client = db();
  const { data: entries, error } = await client
    .from("raffle_entries")
    .select("id, raffle_id, tickets, customer_name")
    .in("raffle_id", rows.map((r) => r.id));
  if (error) throw new Error(error.message);
  return rows.map((r) => {
    const mine = (entries ?? []).filter((e: any) => e.raffle_id === r.id);
    const winner = mine.find((e: any) => e.id === r.winner_entry_id);
    return {
      id: r.id,
      title: r.title,
      description: r.description,
      imageUrl: r.image_url,
      prizeValueCents: r.prize_value_cents,
      startsAt: r.starts_at,
      endsAt: r.ends_at,
      status: r.status,
      totalTickets: r.total_tickets ?? mine.reduce((s: number, e: any) => s + e.tickets, 0),
      entrants: mine.length,
      winnerTicket: r.winner_ticket,
      drawnAt: r.drawn_at,
      winnerDisplay: winner ? publicName(winner.customer_name) : null,
    };
  });
}

export async function listRaffles(opts: { includeCancelled?: boolean } = {}): Promise<Raffle[]> {
  if (!isSupabaseConfigured) return [];
  let q = db().from("raffles").select("*").order("starts_at", { ascending: false });
  if (!opts.includeCancelled) q = q.neq("status", "cancelled");
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return withTotals(data ?? []);
}

export async function getRaffle(id: string): Promise<Raffle | null> {
  if (!isSupabaseConfigured) return null;
  const { data, error } = await db().from("raffles").select("*").eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  return data ? (await withTotals([data]))[0] : null;
}

/** The raffle taking entries now, else the next one coming up, else the latest drawn. */
export async function featuredRaffle(): Promise<{ current: Raffle | null; past: Raffle[] }> {
  const all = await listRaffles();
  const now = Date.now();
  const open = all.find((r) => rafflePhase(r, now) === "open");
  const upcoming = [...all].reverse().find((r) => rafflePhase(r, now) === "upcoming");
  const closed = all.find((r) => rafflePhase(r, now) === "closed");
  const current = open ?? closed ?? upcoming ?? null;
  return { current, past: all.filter((r) => r.status === "drawn" && r.id !== current?.id) };
}

export async function saveRaffle(input: RaffleInput): Promise<void> {
  const client = db();
  if (input.id) {
    const existing = await getRaffle(input.id);
    if (existing?.status === "drawn") throw new StoreError("This raffle has been drawn and can't be changed");
  }
  // Only one raffle may take entries at a time.
  const { data: clash, error: clashError } = await client
    .from("raffles")
    .select("id, title")
    .eq("status", "scheduled")
    .lt("starts_at", input.endsAt)
    .gt("ends_at", input.startsAt);
  if (clashError) throw new Error(clashError.message);
  const other = (clash ?? []).find((r: any) => r.id !== input.id);
  if (input.status === "scheduled" && other) {
    throw new StoreError(`Those dates overlap "${other.title}". Only one raffle can take entries at a time.`);
  }
  const row = {
    title: input.title,
    description: input.description,
    image_url: input.imageUrl,
    prize_value_cents: input.prizeValueCents,
    starts_at: input.startsAt,
    ends_at: input.endsAt,
    status: input.status,
  };
  const { error } = input.id
    ? await client.from("raffles").update(row).eq("id", input.id)
    : await client.from("raffles").insert(row);
  if (error) {
    if (error.code === "23514") throw new StoreError("The closing time must be after the opening time");
    throw new Error(error.message);
  }
}

export async function listRaffleEntries(raffleId: string): Promise<RaffleEntry[]> {
  const { data, error } = await db()
    .from("raffle_entries")
    .select("id, email, customer_name, tickets, spend_cents, created_at, orders(order_number)")
    .eq("raffle_id", raffleId)
    .order("created_at")
    .order("id");
  if (error) throw new Error(error.message);
  let n = 0;
  return (data ?? []).map((e: any) => {
    const first = n + 1;
    n += e.tickets;
    return {
      id: e.id,
      email: e.email,
      customerName: e.customer_name,
      orderNumber: e.orders?.order_number ?? null,
      tickets: e.tickets,
      spendCents: e.spend_cents,
      createdAt: e.created_at,
      firstTicket: first,
      lastTicket: n,
    };
  });
}

/** Picks a random ticket with the server's secure random generator and records the winner. */
export async function drawRaffle(raffleId: string): Promise<{ ticket: number; total: number }> {
  const raffle = await getRaffle(raffleId);
  if (!raffle) throw new StoreError("Raffle not found");
  if (raffle.status !== "scheduled") throw new StoreError("This raffle has already been drawn or cancelled");
  if (Date.now() < Date.parse(raffle.endsAt)) throw new StoreError("Entries are still open. Draw after the closing time.");
  const entries = await listRaffleEntries(raffleId);
  const total = entries.reduce((s, e) => s + e.tickets, 0);
  if (!total) throw new StoreError("There are no entries to draw from");
  const ticket = randomInt(1, total + 1);
  const { error } = await db().rpc("draw_raffle", { p_raffle_id: raffleId, p_ticket: ticket });
  if (error) {
    if (error.code === "P0001" || error.code === "P0002") throw new StoreError(error.message);
    throw new Error(error.message);
  }
  return { ticket, total };
}
