# Booking race interleaving

The application checks for a clash before inserting for a clear response, but two requests may both pass that check. The PostgreSQL exclusion constraint is the final authority.

| Step | Maya | Omar | PostgreSQL |
|---|---|---|---|
| 1 | Start booking R7 for same stay |  | No confirmed row |
| 2 | Pre-check sees no overlap | Start same booking | No confirmed row |
| 3 |  | Pre-check sees no overlap | No confirmed row |
| 4 | Insert and commit | Insert waits, then conflicts | One row only |
| 5 | 201 Created | 409 Conflict | One confirmed row |

`npm run race` sends the two requests concurrently. Expected evidence: one 201 and one 409. The exact winner can vary.
