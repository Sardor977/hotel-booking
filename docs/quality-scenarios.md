# Quality scenarios

| ID | Scenario | Measure |
|---|---|---|
| S1 Performance | 200 guests search rooms for 12–14 Nov within one minute | p95 response ≤ 1 second (measure with the tool; target, not yet a result) |
| S2 Data integrity | 100 pairs book one room and same nights concurrently | Exactly one Confirmed reservation per pair; 0 double bookings |
| S3 Availability | Email sender is unavailable for 10 minutes | Every valid booking remains saved; notification failures are counted |
| S4 Security | A guest tries to read another guest's reservation | 0 unauthorized reads; authentication/authorization is outside this prototype and must be added before exposure |
| S5 Modifiability | Add SMS confirmations | BookingService/API do not change; add or wire a notification adapter |
| S6 Sustainability | Compare the same 1,000 completed searches | Measure watt-hours per 1,000 searches; this project has no energy instrumentation yet |
