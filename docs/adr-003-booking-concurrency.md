# ADR-003: Database-enforced booking concurrency

## Decision
Enforce no overlapping Confirmed stays per room with a PostgreSQL GiST exclusion constraint over the room and half-open date range.

## Reasons
An application pre-check is vulnerable to a check-then-write race. The database constraint serializes conflicting writes and remains effective across app instances and direct store calls.

## Consequences
The API maps PostgreSQL exclusion violation `23P01` to 409 Unavailable. The PostgreSQL `btree_gist` extension is required. The in-memory P03 example cannot provide this guarantee.
