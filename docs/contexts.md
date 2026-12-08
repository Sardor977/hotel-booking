# Contexts

## Rooms
Owns the room catalog and the rule for listing rooms available during a half-open stay. Public contract: room references and `findAvailable`.

## Reservations
Owns the reservation lifecycle: Confirmed, Cancelled, valid stays, no overlapping confirmed room nights, idempotent booking, and persistence. It is the only module that writes reservations.

## Notifications
Owns confirmation message delivery and its bounded queue. Delivery failure is visible in counters but does not change reservation status.

## Payments
Owns payment concepts in later work. P01–P11 does not charge guests; the current payment adapter is simulated only.

## Cross-context rules
- API depends on Rooms, Reservations and the availability cache.
- Reservations may publish a confirmation request through the Notifications contract; it does not import the email implementation.
- `main.js` wires internal database/cache/email implementations.
- PostgreSQL is the source of truth. Redis never decides whether a booking may be accepted.
