export class BookingConflictError extends Error {
  constructor(message = 'The room is booked for at least one night of this stay.') { super(message); this.name = 'BookingConflictError'; }
}
export class ReservationNotFoundError extends Error {
  constructor(message = 'Reservation not found.') { super(message); this.name = 'ReservationNotFoundError'; }
}
export class IdempotencyKeyReuseError extends Error {
  constructor(message = 'This Idempotency-Key was already used for a different booking.') { super(message); this.name = 'IdempotencyKeyReuseError'; }
}
