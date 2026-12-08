# ADR-002: Availability cache

## Decision
Use Redis cache-aside for room availability with a 30-second TTL and a versioned key. Advance the version after every successful booking or cancellation. PostgreSQL remains authoritative; booking never reads cached availability.

## Consequences
Search can be served without repeating the same database reads. A Redis outage falls back to PostgreSQL. If invalidation fails after a write, a search result can be stale until the TTL expires, but the booking rule still holds in PostgreSQL.
