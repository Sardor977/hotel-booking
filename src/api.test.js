import { describe, expect, it, vi } from 'vitest';
import { idempotencyKeyError } from './api.js';
import { BookingService } from './reservations/booking.js';

const booking = {
  guestName: 'Maya Guest',
  guestEmail: 'maya@example.com',
  room: 'R7',
  checkIn: '2027-01-12',
  checkOut: '2027-01-14',
};

describe('optional Idempotency-Key contract', () => {
  it('accepts the header being omitted for the P10-compatible request path', () => {
    expect(idempotencyKeyError(undefined)).toBeNull();
  });

  it('accepts valid keys up to 128 characters', () => {
    expect(idempotencyKeyError('stable-key-01')).toBeNull();
    expect(idempotencyKeyError('k'.repeat(128))).toBeNull();
  });

  it('rejects empty, whitespace, overlong and newline-containing keys', () => {
    expect(idempotencyKeyError('')).toBeTruthy();
    expect(idempotencyKeyError('   ')).toBeTruthy();
    expect(idempotencyKeyError('k'.repeat(129))).toBeTruthy();
    expect(idempotencyKeyError('key\nvalue')).toBeTruthy();
  });

  it('uses the non-idempotent reservation store path when no key is supplied', async () => {
    const reservation = { id: 'R101', status: 'Confirmed' };
    const reservationStore = {
      reserve: vi.fn(async () => ({ kind: 'created', reservation, response: reservation, statusCode: 201 })),
      reserveIdempotently: vi.fn(),
    };
    const roomCatalog = { exists: vi.fn(async () => true) };
    const notificationSender = { sendConfirmation: vi.fn(async () => ({ accepted: true })) };
    const service = new BookingService({ reservationStore, roomCatalog, notificationSender });

    const result = await service.reserve(booking);

    expect(result.kind).toBe('created');
    expect(reservationStore.reserve).toHaveBeenCalledWith(booking);
    expect(reservationStore.reserveIdempotently).not.toHaveBeenCalled();
    expect(notificationSender.sendConfirmation).toHaveBeenCalledWith(reservation);
  });
});
