# ADR-004: Bounded notification concurrency

## Decision
Send confirmation email through a bounded in-memory worker queue. Booking commits before the notification is queued. Queue saturation and send failures are counted and do not reverse the booking.

## Consequences
The request avoids waiting for the mail provider. Graceful shutdown drains accepted work. A process crash can lose queued messages; the queue is not durable. A transactional outbox is a future improvement, outside P01–P11.
