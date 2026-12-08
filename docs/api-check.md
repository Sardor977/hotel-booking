# API check record

Run the API and these seven checks manually. Write the actual status/body you observe; do not copy expected output as evidence.

1. `GET /rooms/availability?checkIn=2031-01-12&checkOut=2031-01-14` → expected 200 and R7/R8 when free.
2. `POST /reservations` with a new `Idempotency-Key` and Maya's R7 booking → expected 201 with an ID.
3. Repeat the exact request and same key → expected same 201 body and same ID.
4. Post overlapping Omar dates with a different key → expected 409.
5. Post an invalid stay where checkOut equals checkIn → expected 400.
6. `DELETE /reservations/{id}` → expected 204.
7. Repeat delete → expected 404; then search again to see the room available.

For requests, use the sample JSON files in `docs/requests/`. The sample dates in this record should be moved into the future when reused.
