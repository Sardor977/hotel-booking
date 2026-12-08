import { createHash } from 'node:crypto';
import { BookingConflictError, IdempotencyKeyReuseError, ReservationNotFoundError } from './domain-errors.js';

export class BookingService {
  constructor({ reservationStore, roomCatalog, notificationSender }) {
    this.reservationStore = reservationStore;
    this.roomCatalog = roomCatalog;
    this.notificationSender = notificationSender;
  }

  async reserve(booking, idempotencyKey) {
    if (!await this.roomCatalog.exists(booking.room)) throw new ReservationNotFoundError('Room not found.');
    if (idempotencyKey === undefined || idempotencyKey === null) {
      const result = await this.reservationStore.reserve(booking);
      if (result.kind === 'created') {
        try { await this.notificationSender.sendConfirmation(result.reservation); }
        catch (error) { console.error('Confirmation could not be queued:', error); }
      }
      return result;
    }
    const requestHash = createHash('sha256').update(JSON.stringify(booking)).digest('hex');
    const result = await this.reservationStore.reserveIdempotently(booking, idempotencyKey, requestHash);
    if (result.kind === 'created') {
      try { await this.notificationSender.sendConfirmation(result.reservation); }
      catch (error) { console.error('Confirmation could not be queued:', error); }
    }
    return result;
  }

  async findById(id) {
    const reservation = await this.reservationStore.findById(id);
    if (!reservation) throw new ReservationNotFoundError();
    return reservation;
  }

  async cancel(id) { return this.reservationStore.cancel(id); }
}

export { BookingConflictError, IdempotencyKeyReuseError, ReservationNotFoundError };
