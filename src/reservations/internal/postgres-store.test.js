import { describe, expect, it, vi } from 'vitest';
import { BookingConflictError } from '../domain-errors.js';
import { PostgresReservationStore } from './postgres-store.js';

const booking = {
  guestName: 'Maya Guest', guestEmail: 'maya@example.com', room: 'R7',
  checkIn: '2027-01-12', checkOut: '2027-01-14',
};

function createClient({ insertError } = {}) {
  const row = {
    id: 'R101', guest_name: booking.guestName, guest_email: booking.guestEmail,
    room: booking.room, check_in: booking.checkIn, check_out: booking.checkOut,
    status: 'Confirmed', created_at: '2026-12-08T10:00:00.000Z',
  };
  const query = vi.fn(async sql => {
    if (sql.includes('INSERT INTO reservations')) {
      if (insertError) throw insertError;
      return { rows: [row], rowCount: 1 };
    }
    return { rows: [], rowCount: 0 };
  });
  return { query, release: vi.fn() };
}

describe('PostgresReservationStore', () => {
  it('creates a no-key reservation in a transaction and maps the response', async () => {
    const client = createClient();
    const pool = { connect: vi.fn(async () => client), query: vi.fn() };
    const stats = { increment: vi.fn() };
    const store = new PostgresReservationStore(pool, stats);

    const result = await store.reserve(booking);

    expect(result.kind).toBe('created');
    expect(result.response).toEqual({ id: 'R101', status: 'Confirmed' });
    expect(client.query.mock.calls.map(([sql]) => sql.trim().split(/\s+/)[0])).toEqual(['BEGIN', 'INSERT', 'COMMIT']);
    expect(client.release).toHaveBeenCalledTimes(1);
  });

  it('translates the exclusion-constraint violation into a booking conflict', async () => {
    const client = createClient({ insertError: Object.assign(new Error('overlap'), { code: '23P01' }) });
    const store = new PostgresReservationStore({ connect: async () => client }, { increment: vi.fn() });

    await expect(store.reserve(booking)).rejects.toBeInstanceOf(BookingConflictError);
    expect(client.query.mock.calls.map(([sql]) => sql.trim().split(/\s+/)[0])).toEqual(['BEGIN', 'INSERT', 'ROLLBACK']);
    expect(client.release).toHaveBeenCalledTimes(1);
  });

  it('deletes only idempotency records older than the retention window', async () => {
    const pool = { query: vi.fn(async () => ({ rowCount: 3 })) };
    const stats = { increment: vi.fn() };
    const store = new PostgresReservationStore(pool, stats);

    expect(await store.cleanupExpiredIdempotencyKeys(24)).toBe(3);
    expect(pool.query.mock.calls[0][0]).toContain('DELETE FROM idempotency_keys');
    expect(pool.query.mock.calls[0][1]).toEqual([24]);
    expect(stats.increment).toHaveBeenCalledWith('databaseQueries');
  });
});
