# Requirements: hotel booking app, version 1

## R1 · Search
A guest or receptionist can list rooms free for a stay.
Check: an empty hotel searched for 12–14 November returns R7 and R8.

## R2 · Book
A guest or receptionist can book a free room and receives a reservation ID.
Check: Maya books R7 for 12–14 November and receives Accepted R101.

## R3 · No clash
A room never has two Confirmed reservations for the same night. Check-out must be after check-in.
Check: Omar requests R7 for 13–15 November and receives Unavailable; a 15–15 stay is InvalidDates.

## R4 · Cancel
A reservation can be cancelled and no longer blocks the room.
Check: cancelling Maya's R101 makes R7 available for 12–14 November again.

## R5 · View
A reservation can be looked up by its ID.
Check: R101 shows Maya, R7, 12–14 November and its current status.

## R6 · Notification failure
A notification queue/provider failure does not undo a committed booking and is counted.
Check: the booking remains Confirmed while notification failure/rejection increases its metric.

## R7 · Safe retry
Repeating the same booking with the same idempotency key returns the original status and body, and creates only one reservation. Reusing the key for different booking data returns 422.
