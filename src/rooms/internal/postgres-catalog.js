export class PostgresRoomCatalog {
  constructor(pool, stats) { this.pool = pool; this.stats = stats; }

  async findAvailable({ checkIn, checkOut }) {
    this.stats.increment('databaseQueries');
    const result = await this.pool.query(
      `SELECT r.room_number AS room, r.room_type AS type
         FROM rooms r
        WHERE NOT EXISTS (
          SELECT 1 FROM reservations b
           WHERE b.room = r.room_number AND b.status = 'Confirmed'
             AND daterange(b.check_in, b.check_out, '[)') && daterange($1::date, $2::date, '[)')
        ) ORDER BY r.room_number`,
      [checkIn, checkOut],
    );
    return result.rows;
  }

  async exists(room) {
    this.stats.increment('databaseQueries');
    const result = await this.pool.query('SELECT 1 FROM rooms WHERE room_number = $1', [room]);
    return result.rowCount > 0;
  }
}
