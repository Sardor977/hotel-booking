# P01–P11 architecture notes

## Scope

The practical project is a hotel room booking app. It searches availability, books a room, refuses overlapping stays, cancels and looks up reservations. P01 introduces the same reliability questions with a fictional ticket-booking example; P03 onward uses the hotel project.

## Style

A modular monolith: one Node.js process and one deployable app, split into Rooms, Reservations, Notifications and Payments modules. The React/Vite front end is a separate development server and becomes static files in production; Express serves those files beside the HTTP API. The API and `main.js` composition root sit outside the business modules. Public module exports are the contracts; implementation files under `internal/` are wired by `main.js`.

## Sources of truth

- PostgreSQL owns rooms, reservations and idempotency records.
- A PostgreSQL GiST exclusion constraint is the final guard against confirmed overlapping stays for one room. Stays use `[check-in, check-out)` dates.
- Redis is only a 30-second availability cache. Booking always checks PostgreSQL. Successful booking/cancellation advances a cache version.
- Email is a side effect after a booking commits. A bounded in-memory queue keeps email latency out of the booking response; process crashes can lose queued notices.

## Module responsibilities

| Module | Owns |
|---|---|
| Rooms | Room catalog and availability query |
| Reservations | Booking rules, idempotency, persistence, cancellation and lookup |
| Notifications | Confirmation message and bounded email queue |
| Payments | Reserved context; simulated only in this scope, no charge is made |

## Code map

```text
main.js                         composition root, PostgreSQL/Redis and shutdown
src/api.js                      HTTP routes, input validation and static-app fallback
src/rooms/                      room catalog and availability query
src/reservations/               booking rules, retry policy and PostgreSQL store
src/notifications/              email adapter and bounded worker queue
src/payments/                   simulated payment adapter
db/init.sql                     schema, overlap constraint and sample rooms
web/src/App.jsx                 React front-desk screens and booking flow
web/src/api.js                  browser-to-API requests
web/src/styles.css              responsive interface styling
web/vite.config.js              dev proxy and production build
src/**/*.test.js, web/src/*.test.jsx
                                domain, retry, API-contract and UI behavior tests
```

During development, Vite serves the React app on port 5173 and proxies API calls to Express on port 5080. A production build writes to `dist/`, which Express serves from the same port as its API.

## Main flows

1. Search: API validates dates → Redis cache-aside lookup → Rooms queries PostgreSQL on a miss → result cached for 30 seconds.
2. Book: API validates the body and any provided key → with a key, Reservations claims it and writes the booking plus stored response in one PostgreSQL transaction; without a key, it keeps the P10 request behavior → the DB exclusion constraint resolves races → after commit, Notifications queues confirmation.
3. Retry: the browser supplies a stable key for the complete request intent and retries transient transport failures or 5xx responses with full jitter and a deadline. Same key/body returns the original response; same key with different request hash returns 422. Omitting the key means no replay guarantee, while the exclusion constraint still prevents overlapping stays.
4. Cancel: Reservations changes Confirmed to Cancelled; API advances the availability cache version.
5. Retention: an hourly maintenance task removes idempotency records older than the configured retention window; reservation rows are retained.

## Deliberate limits

This is a classroom implementation: no login/authorization, no real payment or email provider, no transactional outbox, and no durable queue. Redis/cache failure may leave search results stale until their 30-second TTL expires, but cannot approve an overlapping booking. Operational counters are process-local and reset when the API restarts.
