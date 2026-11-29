"use strict";
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/server.ts
var server_exports = {};
__export(server_exports, {
  default: () => server_default
});
module.exports = __toCommonJS(server_exports);

// src/app.ts
var import_express4 = __toESM(require("express"));

// src/config/db.ts
var import_pg = require("pg");

// src/config/env.ts
var import_config = require("dotenv/config");
function required(name) {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}
var env = {
  DATABASE_URL: required("DATABASE_URL"),
  JWT_SECRET: required("JWT_SECRET"),
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || "7d",
  PORT: Number(process.env.PORT) || 5e3
};

// src/config/schema.ts
var SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS users (
  id          SERIAL PRIMARY KEY,
  name        VARCHAR(255) NOT NULL CHECK (char_length(btrim(name)) > 0),
  email       VARCHAR(255) NOT NULL UNIQUE,
  password    VARCHAR(255) NOT NULL,
  role        VARCHAR(20)  NOT NULL DEFAULT 'attendee' CHECK (role IN ('attendee', 'organizer')),
  created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS events (
  id               SERIAL PRIMARY KEY,
  title            VARCHAR(255)  NOT NULL CHECK (char_length(btrim(title)) > 0),
  description      TEXT          NOT NULL CHECK (char_length(btrim(description)) > 0),
  category         VARCHAR(100)  NOT NULL CHECK (char_length(btrim(category)) > 0),
  date             TIMESTAMPTZ   NOT NULL,
  location         VARCHAR(255)  NOT NULL CHECK (char_length(btrim(location)) > 0),
  total_seats      INTEGER       NOT NULL CHECK (total_seats > 0),
  available_seats  INTEGER       NOT NULL CHECK (available_seats >= 0),
  price            NUMERIC(10,2) NOT NULL CHECK (price >= 0),
  organizer_id     INTEGER       NOT NULL REFERENCES users(id),
  created_at       TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  CONSTRAINT events_seats_range CHECK (available_seats <= total_seats)
);

CREATE TABLE IF NOT EXISTS bookings (
  id              SERIAL PRIMARY KEY,
  event_id        INTEGER       NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  attendee_id     INTEGER       NOT NULL REFERENCES users(id),
  tickets_booked  INTEGER       NOT NULL CHECK (tickets_booked > 0),
  total_price     NUMERIC(12,2) NOT NULL CHECK (total_price >= 0),
  status          VARCHAR(20)   NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'cancelled')),
  created_at      TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_events_organizer ON events(organizer_id);
CREATE INDEX IF NOT EXISTS idx_events_created_at ON events(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_bookings_attendee ON bookings(attendee_id);
CREATE INDEX IF NOT EXISTS idx_bookings_event ON bookings(event_id);
`;

// src/config/db.ts
var needsSsl = /sslmode=require|neon\.tech|supabase\.co|aivencloud\.com/.test(env.DATABASE_URL);
var pool = new import_pg.Pool({
  connectionString: env.DATABASE_URL,
  ssl: needsSsl ? { rejectUnauthorized: false } : void 0,
  max: 10
});
var schemaReady = null;
function ensureSchema() {
  if (!schemaReady) {
    schemaReady = pool.query(SCHEMA_SQL).then(() => void 0);
    schemaReady.catch(() => {
      schemaReady = null;
    });
  }
  return schemaReady;
}

// src/middleware/error.middleware.ts
var import_zod = require("zod");

// src/utils/AppError.ts
var AppError = class extends Error {
  constructor(statusCode, message, errors) {
    super(message);
    this.statusCode = statusCode;
    this.errors = errors;
    this.name = "AppError";
    Error.captureStackTrace?.(this, this.constructor);
  }
  statusCode;
  errors;
};

// src/utils/validation.ts
function toFieldErrors(error) {
  return error.issues.map((issue) => ({
    field: issue.path.join(".") || "body",
    message: issue.message
  }));
}
function parse(schema, input) {
  const result = schema.safeParse(input);
  if (!result.success) {
    throw new AppError(400, "Validation Error", toFieldErrors(result.error));
  }
  return result.data;
}
function parseId(raw, field = "id") {
  const value = typeof raw === "string" && /^\d+$/.test(raw) ? Number(raw) : NaN;
  if (!Number.isSafeInteger(value) || value < 1 || value > 2147483647) {
    throw new AppError(400, "Validation Error", [{ field, message: "Must be a valid positive integer" }]);
  }
  return value;
}

// src/middleware/error.middleware.ts
var notFoundHandler = (req, res) => {
  res.status(404).json({ success: false, message: `Route not found: ${req.method} ${req.path}` });
};
var errorHandler = (err, _req, res, _next) => {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      success: false,
      message: err.message,
      ...err.errors ? { errors: err.errors } : {}
    });
    return;
  }
  if (err instanceof import_zod.ZodError) {
    res.status(400).json({ success: false, message: "Validation Error", errors: toFieldErrors(err) });
    return;
  }
  const status = err?.status ?? err?.statusCode;
  if (typeof status === "number" && status >= 400 && status < 500) {
    const isJson = err.type === "entity.parse.failed";
    res.status(400).json({ success: false, message: isJson ? "Malformed JSON in request body" : "Bad request" });
    return;
  }
  console.error("Unhandled error:", err);
  res.status(500).json({ success: false, message: "Internal server error" });
};

// src/modules/auth/auth.route.ts
var import_express = require("express");

// src/utils/response.ts
function sendSuccess(res, statusCode, message, data) {
  res.status(statusCode).json({ success: true, message, data });
}

// src/modules/auth/auth.schema.ts
var import_zod2 = require("zod");
var email = import_zod2.z.string({ error: "Email is required" }).trim().toLowerCase().max(255).pipe(import_zod2.z.email({ error: "Must be a valid email address" }));
var signupSchema = import_zod2.z.object({
  name: import_zod2.z.string({ error: "Name is required" }).trim().min(1, "Name is required").max(255),
  email,
  password: import_zod2.z.string({ error: "Password is required" }).min(6, "Password must be at least 6 characters").max(72),
  role: import_zod2.z.enum(["attendee", "organizer"], { error: "Role must be 'attendee' or 'organizer'" }).optional()
});
var loginSchema = import_zod2.z.object({
  email,
  password: import_zod2.z.string({ error: "Password is required" }).min(1, "Password is required")
});

// src/modules/auth/auth.service.ts
var import_bcrypt = __toESM(require("bcrypt"));
var import_jsonwebtoken = __toESM(require("jsonwebtoken"));

// src/modules/auth/auth.repository.ts
async function createUser(name, email2, passwordHash, role) {
  const { rows } = await pool.query(
    `INSERT INTO users (name, email, password, role)
     VALUES ($1, $2, $3, $4)
     RETURNING id, name, email, role, created_at, updated_at`,
    [name, email2, passwordHash, role]
  );
  return rows[0];
}
async function findByEmail(email2) {
  const { rows } = await pool.query(
    `SELECT id, name, email, password, role, created_at, updated_at FROM users WHERE email = $1`,
    [email2]
  );
  return rows[0];
}

// src/modules/auth/auth.service.ts
var SALT_ROUNDS = 10;
var DUMMY_HASH = import_bcrypt.default.hashSync("dummy-password-for-timing", SALT_ROUNDS);
async function signup(input) {
  const existing = await findByEmail(input.email);
  if (existing) throw new AppError(409, "Email already registered");
  const hash = await import_bcrypt.default.hash(input.password, SALT_ROUNDS);
  try {
    return await createUser(input.name, input.email, hash, input.role ?? "attendee");
  } catch (err) {
    if (err.code === "23505") throw new AppError(409, "Email already registered");
    throw err;
  }
}
async function login(input) {
  const user = await findByEmail(input.email);
  const valid = await import_bcrypt.default.compare(input.password, user?.password ?? DUMMY_HASH);
  if (!user || !valid) throw new AppError(401, "Invalid email or password");
  const options = { expiresIn: env.JWT_EXPIRES_IN };
  const token = import_jsonwebtoken.default.sign({ id: user.id, role: user.role }, env.JWT_SECRET, options);
  return { token, user: { id: user.id, name: user.name, email: user.email, role: user.role } };
}

// src/modules/auth/auth.controller.ts
async function signup2(req, res) {
  const input = parse(signupSchema, req.body ?? {});
  const user = await signup(input);
  sendSuccess(res, 201, "User registered successfully", user);
}
async function login2(req, res) {
  const input = parse(loginSchema, req.body ?? {});
  const data = await login(input);
  sendSuccess(res, 200, "Login successful", data);
}

// src/modules/auth/auth.route.ts
var router = (0, import_express.Router)();
router.post("/signup", signup2);
router.post("/login", login2);
var auth_route_default = router;

// src/modules/booking/booking.route.ts
var import_express2 = require("express");

// src/middleware/auth.middleware.ts
var import_jsonwebtoken2 = __toESM(require("jsonwebtoken"));
function extractToken(header) {
  if (!header) return null;
  const trimmed = header.trim();
  if (!trimmed) return null;
  const match = /^Bearer\s+(.+)$/i.exec(trimmed);
  const token = (match ? match[1] : trimmed)?.trim();
  if (!token || /\s/.test(token)) return null;
  return token;
}
function authenticate(req, _res, next) {
  const token = extractToken(req.headers.authorization);
  if (!token) throw new AppError(401, "Authentication required: missing or malformed token");
  let decoded;
  try {
    decoded = import_jsonwebtoken2.default.verify(token, env.JWT_SECRET, { algorithms: ["HS256"] });
  } catch {
    throw new AppError(401, "Invalid or expired token");
  }
  if (typeof decoded === "string" || typeof decoded.id !== "number" || decoded.role !== "attendee" && decoded.role !== "organizer") {
    throw new AppError(401, "Invalid or expired token");
  }
  req.user = { id: decoded.id, role: decoded.role };
  next();
}
function authorize(...roles) {
  return (req, _res, next) => {
    if (!req.user) throw new AppError(401, "Authentication required");
    if (!roles.includes(req.user.role)) {
      throw new AppError(403, "You do not have permission to perform this action");
    }
    next();
  };
}

// src/modules/booking/booking.schema.ts
var import_zod3 = require("zod");
var createBookingSchema = import_zod3.z.object({
  event_id: import_zod3.z.number({ error: "event_id must be a number" }).int("event_id must be an integer").min(1, "event_id must be a positive integer").max(2147483647, "event_id is too large"),
  tickets_booked: import_zod3.z.number({ error: "tickets_booked must be a number" }).int("tickets_booked must be an integer").min(1, "Must be at least 1").max(1e5, "tickets_booked is too large")
});

// src/utils/transaction.ts
async function withTransaction(fn) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (err) {
    await client.query("ROLLBACK").catch(() => void 0);
    throw err;
  } finally {
    client.release();
  }
}

// src/modules/event/event.repository.ts
var COLUMNS = `id, title, description, category, date, location, total_seats, available_seats,
  price, organizer_id, created_at, updated_at`;
async function create(organizerId, input) {
  const { rows } = await pool.query(
    `INSERT INTO events (title, description, category, date, location, total_seats, available_seats, price, organizer_id)
     VALUES ($1, $2, $3, $4, $5, $6, $6, $7, $8)
     RETURNING ${COLUMNS}`,
    [input.title, input.description, input.category, input.date, input.location, input.total_seats, input.price, organizerId]
  );
  return rows[0];
}
function escapeLike(value) {
  return value.replace(/[\\%_]/g, "\\$&");
}
async function findAll(search) {
  if (search) {
    const pattern = `%${escapeLike(search)}%`;
    const { rows: rows2 } = await pool.query(
      `SELECT ${COLUMNS} FROM events
       WHERE title ILIKE $1 ESCAPE '\\' OR description ILIKE $1 ESCAPE '\\'
       ORDER BY created_at DESC, id DESC`,
      [pattern]
    );
    return rows2;
  }
  const { rows } = await pool.query(`SELECT ${COLUMNS} FROM events ORDER BY created_at DESC, id DESC`);
  return rows;
}
async function findByIdWithOrganizer(id) {
  const { rows } = await pool.query(
    `SELECT e.id, e.title, e.description, e.category, e.date, e.location, e.total_seats, e.available_seats,
            e.price, e.organizer_id, e.created_at, e.updated_at,
            u.id AS org_id, u.name AS org_name, u.email AS org_email
     FROM events e
     JOIN users u ON u.id = e.organizer_id
     WHERE e.id = $1`,
    [id]
  );
  const r = rows[0];
  if (!r) return void 0;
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
    updated_at: r.updated_at
  };
}
async function findById(id) {
  const { rows } = await pool.query(`SELECT ${COLUMNS} FROM events WHERE id = $1`, [id]);
  return rows[0];
}
async function findByIdForUpdate(client, id) {
  const { rows } = await client.query(`SELECT ${COLUMNS} FROM events WHERE id = $1 FOR UPDATE`, [id]);
  return rows[0];
}
async function sumConfirmedTickets(client, eventId) {
  const { rows } = await client.query(
    `SELECT COALESCE(SUM(tickets_booked), 0) AS sold FROM bookings WHERE event_id = $1 AND status = 'confirmed'`,
    [eventId]
  );
  return Number(rows[0].sold);
}
var UPDATABLE = ["title", "description", "category", "date", "location", "total_seats", "price"];
async function update(client, id, input, newAvailableSeats) {
  const sets = [];
  const values = [];
  for (const key of UPDATABLE) {
    const value = input[key];
    if (value !== void 0) {
      values.push(value);
      sets.push(`${key} = $${values.length}`);
    }
  }
  if (newAvailableSeats !== void 0) {
    values.push(newAvailableSeats);
    sets.push(`available_seats = $${values.length}`);
  }
  sets.push("updated_at = NOW()");
  values.push(id);
  const { rows } = await client.query(
    `UPDATE events SET ${sets.join(", ")} WHERE id = $${values.length} RETURNING ${COLUMNS}`,
    values
  );
  return rows[0];
}
async function countConfirmedBookings(client, eventId) {
  const { rows } = await client.query(
    `SELECT COUNT(*) AS count FROM bookings WHERE event_id = $1 AND status = 'confirmed'`,
    [eventId]
  );
  return Number(rows[0].count);
}
async function remove(client, id) {
  await client.query(`DELETE FROM events WHERE id = $1`, [id]);
}

// src/modules/booking/booking.repository.ts
var COLUMNS2 = `id, event_id, attendee_id, tickets_booked, total_price, status, created_at, updated_at`;
async function create2(client, eventId, attendeeId, tickets, eventPrice) {
  const { rows } = await client.query(
    `INSERT INTO bookings (event_id, attendee_id, tickets_booked, total_price, status)
     VALUES ($1, $2, $3::integer, ROUND($3::integer * $4::numeric, 2), 'confirmed')
     RETURNING ${COLUMNS2}`,
    [eventId, attendeeId, tickets, eventPrice]
  );
  return rows[0];
}
async function decrementSeats(client, eventId, tickets) {
  await client.query(`UPDATE events SET available_seats = available_seats - $1, updated_at = NOW() WHERE id = $2`, [
    tickets,
    eventId
  ]);
}
async function incrementSeats(client, eventId, tickets) {
  await client.query(`UPDATE events SET available_seats = available_seats + $1, updated_at = NOW() WHERE id = $2`, [
    tickets,
    eventId
  ]);
}
async function findByAttendee(attendeeId) {
  const { rows } = await pool.query(
    `SELECT b.id, b.tickets_booked, b.total_price, b.status, b.created_at,
            e.id AS e_id, e.title AS e_title, e.date AS e_date, e.location AS e_location
     FROM bookings b
     JOIN events e ON e.id = b.event_id
     WHERE b.attendee_id = $1
     ORDER BY b.created_at DESC, b.id DESC`,
    [attendeeId]
  );
  return rows.map((r) => ({
    id: r.id,
    event: { id: r.e_id, title: r.e_title, date: r.e_date, location: r.e_location },
    tickets_booked: r.tickets_booked,
    total_price: r.total_price,
    status: r.status,
    created_at: r.created_at
  }));
}
async function findById2(id) {
  const { rows } = await pool.query(`SELECT ${COLUMNS2} FROM bookings WHERE id = $1`, [id]);
  return rows[0];
}
async function findByIdForUpdate2(client, id) {
  const { rows } = await client.query(`SELECT ${COLUMNS2} FROM bookings WHERE id = $1 FOR UPDATE`, [id]);
  return rows[0];
}
async function markCancelled(client, id) {
  const { rows } = await client.query(
    `UPDATE bookings SET status = 'cancelled', updated_at = NOW() WHERE id = $1 RETURNING ${COLUMNS2}`,
    [id]
  );
  return rows[0];
}

// src/modules/booking/booking.service.ts
function bookTickets(userId, input) {
  return withTransaction(async (client) => {
    const event = await findByIdForUpdate(client, input.event_id);
    if (!event) throw new AppError(404, "Event not found");
    if (event.organizer_id === userId) {
      throw new AppError(403, "Organizers cannot book tickets for their own events");
    }
    if (event.date.getTime() <= Date.now()) {
      throw new AppError(400, "Cannot book tickets for an event that has already passed");
    }
    if (event.available_seats < input.tickets_booked) {
      throw new AppError(400, "Insufficient available seats for this event");
    }
    const booking = await create2(client, event.id, userId, input.tickets_booked, event.price);
    await decrementSeats(client, event.id, input.tickets_booked);
    return booking;
  });
}
function listUserBookings(userId) {
  return findByAttendee(userId);
}
async function cancelBooking(bookingId, userId) {
  const preview = await findById2(bookingId);
  if (!preview) throw new AppError(404, "Booking not found");
  if (preview.attendee_id !== userId) throw new AppError(403, "You can only cancel your own bookings");
  return withTransaction(async (client) => {
    const event = await findByIdForUpdate(client, preview.event_id);
    const booking = await findByIdForUpdate2(client, bookingId);
    if (!event || !booking) throw new AppError(404, "Booking not found");
    if (booking.status === "cancelled") throw new AppError(409, "Booking is already cancelled");
    if (event.date.getTime() <= Date.now()) {
      throw new AppError(400, "Cannot cancel a booking after the event has started");
    }
    const cancelled = await markCancelled(client, bookingId);
    await incrementSeats(client, event.id, booking.tickets_booked);
    return cancelled;
  });
}

// src/modules/booking/booking.controller.ts
async function create3(req, res) {
  const input = parse(createBookingSchema, req.body ?? {});
  const booking = await bookTickets(req.user.id, input);
  sendSuccess(res, 201, "Tickets booked successfully", booking);
}
async function list(req, res) {
  const bookings = await listUserBookings(req.user.id);
  sendSuccess(res, 200, "Bookings retrieved successfully", bookings);
}
async function cancel(req, res) {
  const booking = await cancelBooking(parseId(req.params.id), req.user.id);
  sendSuccess(res, 200, "Booking cancelled successfully", booking);
}

// src/modules/booking/booking.route.ts
var router2 = (0, import_express2.Router)();
router2.use(authenticate, authorize("attendee", "organizer"));
router2.post("/", create3);
router2.get("/", list);
router2.patch("/:id/cancel", cancel);
var booking_route_default = router2;

// src/modules/event/event.route.ts
var import_express3 = require("express");

// src/modules/event/event.schema.ts
var import_zod4 = require("zod");
var text = (label, max) => import_zod4.z.string({ error: `${label} is required` }).trim().min(1, `${label} is required`).max(max);
var dateField = import_zod4.z.string({ error: "Date is required" }).trim().min(1, "Date is required").refine((v) => !Number.isNaN(Date.parse(v)), "Must be a valid date/time (ISO 8601)");
var totalSeats = import_zod4.z.number({ error: "total_seats must be a number" }).int("total_seats must be an integer").min(1, "total_seats must be greater than 0").max(1e6, "total_seats is too large");
var price = import_zod4.z.number({ error: "price must be a number" }).min(0, "price must be 0 or greater").max(99999999, "price is too large");
var createEventSchema = import_zod4.z.object({
  title: text("Title", 255),
  description: text("Description", 1e4),
  category: text("Category", 100),
  date: dateField,
  location: text("Location", 255),
  total_seats: totalSeats,
  price
});
var updateEventSchema = import_zod4.z.object({
  title: text("Title", 255).optional(),
  description: text("Description", 1e4).optional(),
  category: text("Category", 100).optional(),
  date: dateField.optional(),
  location: text("Location", 255).optional(),
  total_seats: totalSeats.optional(),
  price: price.optional()
}).refine((v) => Object.values(v).some((x) => x !== void 0), {
  message: "At least one field must be provided",
  path: ["body"]
});
var searchQuerySchema = import_zod4.z.object({
  search: import_zod4.z.string().trim().optional()
});

// src/modules/event/event.service.ts
function createEvent(organizerId, input) {
  return create(organizerId, input);
}
function listEvents(search) {
  return findAll(search || void 0);
}
async function getEvent(id) {
  const event = await findByIdWithOrganizer(id);
  if (!event) throw new AppError(404, "Event not found");
  return event;
}
async function assertOwnedBy(id, userId) {
  const event = await findById(id);
  if (!event) throw new AppError(404, "Event not found");
  if (event.organizer_id !== userId) throw new AppError(403, "You can only modify your own events");
  return event;
}
function updateEvent(id, userId, input) {
  return withTransaction(async (client) => {
    const event = await findByIdForUpdate(client, id);
    if (!event) throw new AppError(404, "Event not found");
    if (event.organizer_id !== userId) throw new AppError(403, "You can only modify your own events");
    let newAvailable;
    if (input.total_seats !== void 0) {
      const sold = await sumConfirmedTickets(client, id);
      newAvailable = input.total_seats - sold;
      if (newAvailable < 0) {
        throw new AppError(400, `total_seats cannot be lower than the ${sold} tickets already sold`);
      }
    }
    return update(client, id, input, newAvailable);
  });
}
function deleteEvent(id, userId) {
  return withTransaction(async (client) => {
    const event = await findByIdForUpdate(client, id);
    if (!event) throw new AppError(404, "Event not found");
    if (event.organizer_id !== userId) throw new AppError(403, "You can only delete your own events");
    const confirmed = await countConfirmedBookings(client, id);
    if (confirmed > 0) throw new AppError(400, "Cannot delete an event that has confirmed bookings");
    await remove(client, id);
  });
}

// src/modules/event/event.controller.ts
async function create4(req, res) {
  const input = parse(createEventSchema, req.body ?? {});
  const event = await createEvent(req.user.id, input);
  sendSuccess(res, 201, "Event created successfully", event);
}
async function list2(req, res) {
  const { search } = parse(searchQuerySchema, req.query);
  const events = await listEvents(search);
  sendSuccess(res, 200, "Events retrieved successfully", events);
}
async function getOne(req, res) {
  const event = await getEvent(parseId(req.params.id));
  sendSuccess(res, 200, "Event retrieved successfully", event);
}
async function update2(req, res) {
  const id = parseId(req.params.id);
  await assertOwnedBy(id, req.user.id);
  const input = parse(updateEventSchema, req.body ?? {});
  const event = await updateEvent(id, req.user.id, input);
  sendSuccess(res, 200, "Event updated successfully", event);
}
async function remove2(req, res) {
  const id = parseId(req.params.id);
  await deleteEvent(id, req.user.id);
  sendSuccess(res, 200, "Event deleted successfully", null);
}

// src/modules/event/event.route.ts
var router3 = (0, import_express3.Router)();
router3.get("/", list2);
router3.get("/:id", getOne);
router3.post("/", authenticate, authorize("organizer"), create4);
router3.patch("/:id", authenticate, authorize("organizer"), update2);
router3.delete("/:id", authenticate, authorize("organizer"), remove2);
var event_route_default = router3;

// src/app.ts
var app = (0, import_express4.default)();
app.disable("x-powered-by");
app.use(import_express4.default.json());
app.get("/", (_req, res) => {
  res.json({ success: true, message: "EventHive API is running", data: null });
});
app.use("/api", async (_req, _res, next) => {
  await ensureSchema();
  next();
});
app.use("/api/v1/auth", auth_route_default);
app.use("/api/v1/events", event_route_default);
app.use("/api/v1/bookings", booking_route_default);
app.use(notFoundHandler);
app.use(errorHandler);
var app_default = app;

// src/server.ts
if (!process.env.VERCEL) {
  app_default.listen(env.PORT, (error) => {
    if (error) {
      console.error("Failed to start server:", error);
      process.exit(1);
    }
    console.log(`EventHive API listening on port ${env.PORT}`);
  });
}
var server_default = app_default;
