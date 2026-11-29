import type { PoolClient } from "pg";
import { pool } from "../../config/db.js";

export interface BookingRow {
  id: number;
  event_id: number;
  attendee_id: number;
  tickets_booked: number;
  total_price: string;
  status: "confirmed" | "cancelled";
  created_at: Date;
  updated_at: Date;
}

export interface BookingListItem {
  id: number;
  event: { id: number; title: string; date: Date; location: string };
  tickets_booked: number;
  total_price: string;
  status: "confirmed" | "cancelled";
  created_at: Date;
}

const COLUMNS = `id, event_id, attendee_id, tickets_booked, total_price, status, created_at, updated_at`;

export async function create(
  client: PoolClient,
  eventId: number,
  attendeeId: number,
  tickets: number,
  eventPrice: string,
): Promise<BookingRow> {
  // total_price = tickets_booked * event.price, computed in SQL on NUMERIC to avoid float errors
  const { rows } = await client.query<BookingRow>(
    `INSERT INTO bookings (event_id, attendee_id, tickets_booked, total_price, status)
     VALUES ($1, $2, $3::integer, ROUND($3::integer * $4::numeric, 2), 'confirmed')
     RETURNING ${COLUMNS}`,
    [eventId, attendeeId, tickets, eventPrice],
  );
  return rows[0]!;
}

export async function decrementSeats(client: PoolClient, eventId: number, tickets: number): Promise<void> {
  await client.query(`UPDATE events SET available_seats = available_seats - $1, updated_at = NOW() WHERE id = $2`, [
    tickets,
    eventId,
  ]);
}

export async function incrementSeats(client: PoolClient, eventId: number, tickets: number): Promise<void> {
  await client.query(`UPDATE events SET available_seats = available_seats + $1, updated_at = NOW() WHERE id = $2`, [
    tickets,
    eventId,
  ]);
}

export async function findByAttendee(attendeeId: number): Promise<BookingListItem[]> {
  const { rows } = await pool.query(
    `SELECT b.id, b.tickets_booked, b.total_price, b.status, b.created_at,
            e.id AS e_id, e.title AS e_title, e.date AS e_date, e.location AS e_location
     FROM bookings b
     JOIN events e ON e.id = b.event_id
     WHERE b.attendee_id = $1
     ORDER BY b.created_at DESC, b.id DESC`,
    [attendeeId],
  );
  return rows.map((r) => ({
    id: r.id,
    event: { id: r.e_id, title: r.e_title, date: r.e_date, location: r.e_location },
    tickets_booked: r.tickets_booked,
    total_price: r.total_price,
    status: r.status,
    created_at: r.created_at,
  }));
}

export async function findById(id: number): Promise<BookingRow | undefined> {
  const { rows } = await pool.query<BookingRow>(`SELECT ${COLUMNS} FROM bookings WHERE id = $1`, [id]);
  return rows[0];
}

export async function findByIdForUpdate(client: PoolClient, id: number): Promise<BookingRow | undefined> {
  const { rows } = await client.query<BookingRow>(`SELECT ${COLUMNS} FROM bookings WHERE id = $1 FOR UPDATE`, [id]);
  return rows[0];
}

export async function markCancelled(client: PoolClient, id: number): Promise<BookingRow> {
  const { rows } = await client.query<BookingRow>(
    `UPDATE bookings SET status = 'cancelled', updated_at = NOW() WHERE id = $1 RETURNING ${COLUMNS}`,
    [id],
  );
  return rows[0]!;
}
