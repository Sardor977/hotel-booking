# ADR-005: Idempotent booking

## Decision
Accept an optional `Idempotency-Key` on booking requests. When present, claim the key, create the reservation, and store the original response body/status in one PostgreSQL transaction. Hash the normalized request. A duplicate key with the same hash returns the stored response; a different hash returns 422. When omitted, preserve the P10 request behavior: create the booking without an idempotent replay record while retaining the database overlap constraint. The React client always sends a key for safe retry.

## Reasons
A client timeout cannot tell whether the request was lost or only the response. The unique key and booking commit together, so a retry cannot create a second reservation.

## Consequences
Keys and response bodies require storage and retention policy; the app removes records older than 24 hours by default. This practice does not make every endpoint idempotent. The client retry helper uses exponential backoff with full jitter, a 3.2-second delay ceiling, and a 10-second deadline; it must reuse the same key and body. It retries transient transport failures and server errors, not validation or conflict responses.
