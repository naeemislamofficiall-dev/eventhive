import type { PoolClient } from "pg";
import { pool } from "../../config/db.js";
import type { CreateEventInput, UpdateEventInput } from "./event.schema.js";

export interface EventRow {
  id: number;
  title: string;
  description: string;
  category: string;
  date: Date;
  location: string;
  total_seats: number;
  available_seats: number;
  price: string;
  organizer_id: number;
  created_at: Date;
  updated_at: Date;
}

export interface EventWithOrganizer extends EventRow {
  organizer: { id: number; name: string; email: string };
}

const COLUMNS = `id, title, description, category, date, location, total_seats, available_seats,
  price, organizer_id, created_at, updated_at`;

export async function create(organizerId: number, input: CreateEventInput): Promise<EventRow> {
  const { rows } = await pool.query<EventRow>(
    `INSERT INTO events (title, description, category, date, location, total_seats, available_seats, price, organizer_id)
     VALUES ($1, $2, $3, $4, $5, $6, $6, $7, $8)
     RETURNING ${COLUMNS}`,
    [input.title, input.description, input.category, input.date, input.location, input.total_seats, input.price, organizerId],
  );
  return rows[0]!;
}

/** Escape LIKE wildcards so user input is matched literally. */
function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, "\\$&");
}

export async function findAll(search?: string): Promise<EventRow[]> {
  if (search) {
    const pattern = `%${escapeLike(search)}%`;
    const { rows } = await pool.query<EventRow>(
      `SELECT ${COLUMNS} FROM events
       WHERE title ILIKE $1 ESCAPE '\\' OR description ILIKE $1 ESCAPE '\\'
       ORDER BY created_at DESC, id DESC`,
      [pattern],
    );
    return rows;
  }
  const { rows } = await pool.query<EventRow>(`SELECT ${COLUMNS} FROM events ORDER BY created_at DESC, id DESC`);
  return rows;
}

export async function findByIdWithOrganizer(id: number): Promise<EventWithOrganizer | undefined> {
  const { rows } = await pool.query(
    `SELECT e.id, e.title, e.description, e.category, e.date, e.location, e.total_seats, e.available_seats,
            e.price, e.organizer_id, e.created_at, e.updated_at,
            u.id AS org_id, u.name AS org_name, u.email AS org_email
     FROM events e
     JOIN users u ON u.id = e.organizer_id
     WHERE e.id = $1`,
    [id],
  );
  const r = rows[0];
  if (!r) return undefined;
  return {
    id: r.id,
    title: r.title,
    description: r.description,
    category: r.category,
    date: r.date,
    location: r.location,
    total_seats: r.total_seats,
    available_seats: r.available_seats,
    price: r.price,
    organizer_id: r.organizer_id,
    organizer: { id: r.org_id, name: r.org_name, email: r.org_email },
    created_at: r.created_at,
    updated_at: r.updated_at,
  };
}

export async function findById(id: number): Promise<EventRow | undefined> {
  const { rows } = await pool.query<EventRow>(`SELECT ${COLUMNS} FROM events WHERE id = $1`, [id]);
  return rows[0];
}

/** Row-locking read, must be called inside a transaction. */
export async function findByIdForUpdate(client: PoolClient, id: number): Promise<EventRow | undefined> {
  const { rows } = await client.query<EventRow>(`SELECT ${COLUMNS} FROM events WHERE id = $1 FOR UPDATE`, [id]);
  return rows[0];
}

export async function sumConfirmedTickets(client: PoolClient, eventId: number): Promise<number> {
  const { rows } = await client.query<{ sold: string }>(
    `SELECT COALESCE(SUM(tickets_booked), 0) AS sold FROM bookings WHERE event_id = $1 AND status = 'confirmed'`,
    [eventId],
  );
  return Number(rows[0]!.sold);
}

const UPDATABLE = ["title", "description", "category", "date", "location", "total_seats", "price"] as const;

/** Builds the SET clause dynamically from the provided fields; every value stays parameterized. */
export async function update(
  client: PoolClient,
  id: number,
  input: UpdateEventInput,
  newAvailableSeats: number | undefined,
): Promise<EventRow> {
  const sets: string[] = [];
  const values: unknown[] = [];

  for (const key of UPDATABLE) {
    const value = input[key];
    if (value !== undefined) {
      values.push(value);
      sets.push(`${key} = $${values.length}`); // column names come from the fixed whitelist above
    }
  }
  if (newAvailableSeats !== undefined) {
    values.push(newAvailableSeats);
    sets.push(`available_seats = $${values.length}`);
  }
  sets.push("updated_at = NOW()");

  values.push(id);
  const { rows } = await client.query<EventRow>(
    `UPDATE events SET ${sets.join(", ")} WHERE id = $${values.length} RETURNING ${COLUMNS}`,
    values,
  );
  return rows[0]!;
}

export async function countConfirmedBookings(client: PoolClient, eventId: number): Promise<number> {
  const { rows } = await client.query<{ count: string }>(
    `SELECT COUNT(*) AS count FROM bookings WHERE event_id = $1 AND status = 'confirmed'`,
    [eventId],
  );
  return Number(rows[0]!.count);
}

export async function remove(client: PoolClient, id: number): Promise<void> {
  await client.query(`DELETE FROM events WHERE id = $1`, [id]); // cancelled bookings cascade
}
