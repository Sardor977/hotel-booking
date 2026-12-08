import { BookingConflictError, IdempotencyKeyReuseError, ReservationNotFoundError } from '../domain-errors.js';

function dateText(value) { return value instanceof Date ? value.toISOString().slice(0, 10) : value; }
function mapReservation(row) {
  if (!row) return null;
  return { id: row.id, guestName: row.guest_name, guestEmail: row.guest_email,
    room: row.room, checkIn: dateText(row.check_in), checkOut: dateText(row.check_out),
    status: row.status, createdAt: row.created_at };
}

export class PostgresReservationStore {
  constructor(pool, stats) { this.pool = pool; this.stats = stats; }

  async cleanupExpiredIdempotencyKeys(retentionHours = 24) {
    const hours = Number.isFinite(Number(retentionHours)) ? Math.max(1, Math.trunc(Number(retentionHours))) : 24;
    this.stats.increment('databaseQueries');
    const result = await this.pool.query(
      `DELETE FROM idempotency_keys
        WHERE created_at < now() - ($1::integer * interval '1 hour')`,
      [hours],
    );
    return result.rowCount;
  }

  async reserve(booking) {
    const client = await this.pool.connect();
    let transactionOpen = false;
    try {
      await client.query('BEGIN');
      transactionOpen = true;
      this.stats.increment('databaseQueries');
      const inserted = await client.query(
        `INSERT INTO reservations (id, guest_name, guest_email, room, check_in, check_out, status)
         VALUES ('R' || nextval('reservation_id_seq')::text, $1, $2, $3, $4::date, $5::date, 'Confirmed') RETURNING *`,
        [booking.guestName, booking.guestEmail, booking.room, booking.checkIn, booking.checkOut]);
      const reservation = mapReservation(inserted.rows[0]);
      await client.query('COMMIT');
      transactionOpen = false;
      return { kind: 'created', reservation, response: { id: reservation.id, status: reservation.status }, statusCode: 201 };
    } catch (error) {
      if (transactionOpen) {
        try { await client.query('ROLLBACK'); }
        catch (rollbackError) { console.error('Transaction rollback failed:', rollbackError); }
      }
      if (error.code === '23P01') throw new BookingConflictError();
      if (error.code === '23503') throw new ReservationNotFoundError('Room not found.');
      throw error;
    } finally { client.release(); }
  }

  async reserveIdempotently(booking, key, requestHash) {
    const client = await this.pool.connect();
    let transactionOpen = false;
    try {
      await client.query('BEGIN');
      transactionOpen = true;
      this.stats.increment('databaseQueries');
      const claim = await client.query(
        `INSERT INTO idempotency_keys (key, request_hash) VALUES ($1, $2)
         ON CONFLICT (key) DO NOTHING RETURNING key`, [key, requestHash]);

      if (claim.rowCount === 0) {
        this.stats.increment('databaseQueries');
        const previous = await client.query(
          `SELECT k.request_hash, k.response_status, k.response_body, b.*
             FROM idempotency_keys k LEFT JOIN reservations b ON b.id = k.reservation_id
            WHERE k.key = $1`, [key]);
        const row = previous.rows[0];
        if (!row) throw new Error('Idempotency claim disappeared; retry the request.');
        await client.query('COMMIT');
        transactionOpen = false;
        if (row.request_hash !== requestHash) throw new IdempotencyKeyReuseError();
        if (!row.id || !row.response_body) throw new Error('The original idempotent booking has no stored response.');
        return { kind: 'replay', reservation: mapReservation(row), response: row.response_body, statusCode: row.response_status };
      }

      this.stats.increment('databaseQueries');
      const overlap = await client.query(
        `SELECT 1 FROM reservations WHERE room = $1 AND status = 'Confirmed'
         AND daterange(check_in, check_out, '[)') && daterange($2::date, $3::date, '[)') LIMIT 1`,
        [booking.room, booking.checkIn, booking.checkOut]);
      if (overlap.rowCount > 0) {
        this.stats.increment('databaseQueries');
        await client.query('DELETE FROM idempotency_keys WHERE key = $1', [key]);
        await client.query('COMMIT');
        transactionOpen = false;
        throw new BookingConflictError();
      }

      this.stats.increment('databaseQueries');
      const inserted = await client.query(
        `INSERT INTO reservations (id, guest_name, guest_email, room, check_in, check_out, status)
         VALUES ('R' || nextval('reservation_id_seq')::text, $1, $2, $3, $4::date, $5::date, 'Confirmed') RETURNING *`,
        [booking.guestName, booking.guestEmail, booking.room, booking.checkIn, booking.checkOut]);
      const reservation = mapReservation(inserted.rows[0]);
      const response = { id: reservation.id, status: reservation.status };
      this.stats.increment('databaseQueries');
      await client.query(
        `UPDATE idempotency_keys SET reservation_id = $2, response_status = 201, response_body = $3::jsonb WHERE key = $1`,
        [key, reservation.id, JSON.stringify(response)]);
      await client.query('COMMIT');
      transactionOpen = false;
      return { kind: 'created', reservation, response, statusCode: 201 };
    } catch (error) {
      if (transactionOpen) {
        try { await client.query('ROLLBACK'); }
        catch (rollbackError) { console.error('Transaction rollback failed:', rollbackError); }
      }
      if (error.code === '23P01') throw new BookingConflictError();
      if (error.code === '23503') throw new ReservationNotFoundError('Room not found.');
      throw error;
    } finally { client.release(); }
  }

  async findById(id) {
    this.stats.increment('databaseQueries');
    const result = await this.pool.query('SELECT * FROM reservations WHERE id = $1', [id]);
    return mapReservation(result.rows[0]);
  }

  async cancel(id) {
    this.stats.increment('databaseQueries');
    const result = await this.pool.query(
      `UPDATE reservations SET status = 'Cancelled' WHERE id = $1 AND status = 'Confirmed' RETURNING *`, [id]);
    if (result.rowCount > 0) return mapReservation(result.rows[0]);
    this.stats.increment('databaseQueries');
    const existing = await this.pool.query('SELECT * FROM reservations WHERE id = $1', [id]);
    if (existing.rowCount === 0) throw new ReservationNotFoundError();
    return null;
  }
}
