# Cache experiment

## Procedure

1. Restart the API and Redis so counters/cache start fresh.
2. Run `npm run measure` before booking; record the 1,000 search average, p95 and `/stats` counts.
3. Search, book R7, search again. The new search should not list R7 after the booking advances the cache version.
4. Cancel the reservation and search again. R7 should be available again.
5. Run the same measurement again and compare actual results, not targets.

## Expected mechanism

Availability is cache-aside with a 30-second TTL. Cache keys include a version and the dates. Successful booking/cancellation increments the version. Reservation acceptance always checks PostgreSQL. The in-memory counters reset when the app process restarts.

## Results

| Run | Average | p95 | DB queries | Cache hits | Notes |
|---|---:|---:|---:|---:|---|
| Without warm cache | Record measurement | Record measurement | Record `/stats` | Record `/stats` | Not measured yet |
| With cache | Record measurement | Record measurement | Record `/stats` | Record `/stats` | Not measured yet |
