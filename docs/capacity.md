# Capacity assumptions

- Initial room catalog: R7 and R8.
- Search target from the lesson: 200 users within one minute; p95 ≤ 1 second.
- Search uses one Redis cache key per date range, versioned and kept for 30 seconds.
- PostgreSQL pool is capped at 10 connections in this local teaching app.
- Notification queue default capacity is 10 waiting messages and one worker; set `HOTEL_EMAIL_SECONDS=1` to simulate a slow sender.
- Run `npm run measure` to record average/p95 latency and the current request/database/cache counters. Record actual output separately; do not treat a target or prediction as a measurement.
