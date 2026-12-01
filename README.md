# 🎉 EventHive API

Event & ticket booking backend: organizers create events, attendees book tickets against a seat-count inventory.

| | |
|---|---|
| **Live URL** | [https://eventhive-eta.vercel.app](https://eventhive-eta.vercel.app) |
| **GitHub** | [https://github.com/naeemislamofficiall-dev/eventhive](https://github.com/naeemislamofficiall-dev/eventhive) |
| **Interview video** | [Watch the interview video](https://drive.google.com/file/d/1hVBM6IBMWQ7vcu3y6vuyE4smYxXCmxip/view?usp=sharing) |

## Tech stack
Node.js 22 · TypeScript (strict) · Express 5 · PostgreSQL (native `pg` Pool, raw parameterized SQL, no ORM) · bcrypt (10 rounds) · jsonwebtoken · Zod

## Architecture
Feature-based modules, layered `route → controller → service → repository`:

```
src/
├── app.ts / server.ts
├── config/        env.ts, db.ts (Pool), schema.ts (idempotent DDL)
├── middleware/    auth.middleware.ts, error.middleware.ts
├── utils/         AppError, validation helpers, transaction helper, response helper
├── types/         express.d.ts (adds req.user)
└── modules/
    ├── auth/      signup, login
    ├── event/     CRUD + search
    └── booking/   book, list, cancel
```

Key design points
- **No overselling:** booking, cancel and event update run in a transaction with `SELECT ... FOR UPDATE` on the event row.
- **DB-level integrity:** `CHECK`, `UNIQUE`, `NOT NULL`, FK constraints; `ON DELETE CASCADE` for bookings.
- **SQL injection safe:** every query is parameterized; the dynamic `SET` clause only uses a whitelist of column names; `ILIKE` wildcards in `search` are escaped.
- **Centralized errors:** `AppError` plus one 4-argument error middleware; no stack traces or raw SQL errors are exposed.
- Money is `NUMERIC(…,2)` and returned as strings (`"1500.00"`).

## Setup
```bash
git clone https://github.com/naeemislamofficiall-dev/eventhive.git
cd eventhive
npm install
cp .env.example .env     # fill in DATABASE_URL and JWT_SECRET
npm run dev              # http://localhost:5000
# production
npm run build && npm start
```
Tables are created automatically on the first `/api` request (`schema.sql` has the same DDL).

### Environment variables
```
DATABASE_URL=postgresql://user:password@host:5432/eventhive?sslmode=require
JWT_SECRET=change_this_to_a_long_random_string
JWT_EXPIRES_IN=7d
PORT=5000
```

## Deployment
Backend on Vercel, PostgreSQL on NeonDB. Set `DATABASE_URL`, `JWT_SECRET`, `JWT_EXPIRES_IN` in Vercel environment variables. Build: `npm run build` (tsup, output `dist/server.js`).

Live API base URL: [https://eventhive-eta.vercel.app/api/v1](https://eventhive-eta.vercel.app/api/v1)

## Authentication
Protected routes accept `Authorization: Bearer <token>` or `Authorization: <token>`. JWT payload: `{ id, role }`. Missing/invalid/expired token → 401, wrong role → 403.

## API reference
Base path: `/api/v1`. Success: `{ "success": true, "message": "...", "data": ... }`. Error: `{ "success": false, "message": "...", "errors": [{ "field": "...", "message": "..." }] }`.

| # | Endpoint | Access | Success | Errors |
|---|---|---|---|---|
| 1 | `POST /auth/signup` | Public | 201 | 400, 409 |
| 2 | `POST /auth/login` | Public | 200 | 400, 401 |
| 3 | `POST /events` | organizer | 201 | 400, 401, 403 |
| 4 | `GET /events?search=` | Public | 200 | - |
| 5 | `GET /events/:id` | Public | 200 | 400, 404 |
| 6 | `PATCH /events/:id` | owner organizer | 200 | 400, 401, 403, 404 |
| 7 | `DELETE /events/:id` | owner organizer | 200 | 400, 401, 403, 404 |
| 8 | `POST /bookings` | any user | 201 | 400, 401, 403, 404 |
| 9 | `GET /bookings` | any user | 200 | 401 |
| 10 | `PATCH /bookings/:id/cancel` | booking owner | 200 | 400, 401, 403, 404, 409 |

### 1. Signup `POST /auth/signup`
```json
{ "name": "Sarah Connor", "email": "sarah@eventhive.com", "password": "securePassword123", "role": "organizer" }
```
`role` is optional (default `attendee`). Returns `id, name, email, role, created_at, updated_at`.

### 2. Login `POST /auth/login`
```json
{ "email": "sarah@eventhive.com", "password": "securePassword123" }
```
Returns `data: { token, user: { id, name, email, role } }`. Same 401 message for wrong email or password.

### 3. Create event `POST /events` (organizer)
```json
{ "title": "TypeScript Advanced Architecture", "description": "Deep dive", "category": "tech",
  "date": "2026-12-10T10:00:00.000Z", "location": "Dhaka Tech Hub", "total_seats": 50, "price": 1500.00 }
```
`organizer_id` comes from the JWT. `available_seats = total_seats`.

### 4. List events `GET /events` or `GET /events?search=TypeScript`
Case-insensitive `ILIKE` on title/description, newest first. Empty result returns `200` with `[]`.

### 5. Get event `GET /events/:id`
Event fields plus `organizer: { id, name, email }`.

### 6. Update event `PATCH /events/:id` (owner)
Any of `title, description, category, date, location, total_seats, price` (at least one). If `total_seats` changes: `available_seats = new_total - confirmed tickets sold`; a negative result returns 400. Price changes affect only future bookings.

### 7. Delete event `DELETE /events/:id` (owner)
400 if the event has confirmed bookings, otherwise deleted (cancelled bookings cascade). `data: null`.

### 8. Book tickets `POST /bookings`
```json
{ "event_id": 1, "tickets_booked": 2 }
```
Checks in order: event exists (404), not own event (403), event not passed (400), enough seats (400). `total_price = price x tickets_booked`.

### 9. My bookings `GET /bookings`
Own bookings only, newest first, each with nested `event: { id, title, date, location }`.

### 10. Cancel booking `PATCH /bookings/:id/cancel`
404 not found, 403 not yours, 409 already cancelled, 400 event already started. Seats are returned to the event.

## Interview video
[Watch the interview video](https://drive.google.com/file/d/1hVBM6IBMWQ7vcu3y6vuyE4smYxXCmxip/view?usp=sharing)