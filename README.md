# Hotel Desk

React and JavaScript modular-monolith project for hotel room availability and reservations. PostgreSQL is the source of truth; the database prevents overlapping confirmed stays, while Redis is an optional availability cache.

## Requirements

- Node.js 22.12 or newer
- pnpm
- PostgreSQL 14 or newer, running locally, or Docker Desktop with Compose
- Redis is optional; the API falls back to PostgreSQL when Redis is unavailable

## Run with your local PostgreSQL

1. Create a database named `hotel_booking` in pgAdmin (or use a database you already created).
2. Copy `.env.example` to `.env` and set `DATABASE_URL` to your PostgreSQL username, password, host, port and database. For example: `postgres://postgres:YOUR_PASSWORD@127.0.0.1:5432/hotel_booking`.
3. From this project folder, run `pnpm install`.
4. Run `pnpm db:init` to create the tables, overlap constraint and sample rooms R7/R8.
5. Run `pnpm dev`; the React interface opens at `http://127.0.0.1:5173` and the API listens at `http://127.0.0.1:5080`.

If PostgreSQL reports that `btree_gist` cannot be installed, connect to `hotel_booking` as a PostgreSQL administrator in pgAdmin and run `CREATE EXTENSION IF NOT EXISTS btree_gist;`, then repeat `pnpm db:init`.

## Run the database and Redis with Docker instead

Use the defaults already present in `.env.example`, then run:

```powershell
pnpm install
docker compose up -d
pnpm db:init
pnpm dev
```

Do not run the Docker database and a separate local PostgreSQL server on the same port at the same time. If port 5432 is already used by your local PostgreSQL, keep that server and follow the local setup above.

## Production build

```powershell
pnpm test
pnpm build
pnpm start
```

After `pnpm build`, Express serves the compiled React application from `http://localhost:5080` alongside the API.

## API

- `GET /health`
- `GET /stats`
- `GET /rooms/availability?checkIn=2026-11-12&checkOut=2026-11-14`
- `POST /reservations` with JSON; an `Idempotency-Key` header is optional for compatibility with the P10 flow
- `GET /reservations/:id`
- `DELETE /reservations/:id`

Example request body: `{"guestName":"Maya","guestEmail":"maya@example.com","room":"R7","checkIn":"2026-11-12","checkOut":"2026-11-14"}`.

Stay dates use a half-open range: check-in is included and check-out is excluded. The React client sends a stable idempotency key for retries; the API returns the original result for the same key and body, and responds with 422 if a key is reused for a different booking. Without a key, a booking still passes through the PostgreSQL overlap constraint but has no idempotent replay guarantee.

## Project notes

- The database exclusion constraint protects the last available room even when requests arrive concurrently or bypass the UI.
- Idempotency records are cleaned up hourly after the configured retention window (`IDEMPOTENCY_RETENTION_HOURS`, 24 hours by default); reservations themselves are retained.
- Redis caches availability only; reservation correctness does not depend on Redis.
- Confirmation notifications use a bounded in-memory queue. A full queue does not undo a successful reservation, and a process crash can lose queued notifications.
- The email adapter is local and does not send real email.
