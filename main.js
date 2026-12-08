import 'dotenv/config';
import { createServer } from 'node:http';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Pool } from 'pg';
import { createClient } from 'redis';
import { createApp } from './src/api.js';
import { AvailabilityCache } from './src/api-cache.js';
import { createOptionalRedisOptions } from './src/redis-options.js';
import { PostgresRoomCatalog } from './src/rooms/internal/postgres-catalog.js';
import { BookingService } from './src/reservations/index.js';
import { PostgresReservationStore } from './src/reservations/internal/postgres-store.js';
import { EmailNotificationSender } from './src/notifications/internal/email.js';
import { QueuedNotificationSender } from './src/notifications/internal/queued.js';
import { Stats } from './src/stats.js';

const stats = new Stats();
const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 10, connectionTimeoutMillis: 3000 });
pool.on('error', error => console.error('Unexpected idle PostgreSQL client error:', error));
const redis = createClient(createOptionalRedisOptions(process.env.REDIS_URL ?? 'redis://localhost:6379'));
redis.on('error', error => console.error('Redis client error:', error.message));
try { await redis.connect(); }
catch (error) { console.warn('Redis unavailable at startup; availability searches will use PostgreSQL:', error.message); }

const roomCatalog = new PostgresRoomCatalog(pool, stats);
const reservationStore = new PostgresReservationStore(pool, stats);
const notificationQueue = new QueuedNotificationSender(
  new EmailNotificationSender({ delaySeconds: Number(process.env.HOTEL_EMAIL_SECONDS ?? 0) }),
  stats,
  { capacity: Number(process.env.HOTEL_QUEUE_CAPACITY ?? 10), workers: Number(process.env.NOTIFICATION_WORKERS ?? 1) },
);
const bookingService = new BookingService({ reservationStore, roomCatalog, notificationSender: notificationQueue });
const availabilityCache = new AvailabilityCache(redis, stats, { ttlSeconds: 30 });
const idempotencyRetentionHours = Number(process.env.IDEMPOTENCY_RETENTION_HOURS ?? 24);
async function cleanupIdempotencyKeys() {
  try {
    const removed = await reservationStore.cleanupExpiredIdempotencyKeys(idempotencyRetentionHours);
    if (removed > 0) console.log(`Removed ${removed} expired idempotency key(s).`);
  } catch (error) {
    console.warn('Idempotency-key cleanup failed; it will be retried later:', error.message);
  }
}
const idempotencyCleanupTimer = setInterval(() => void cleanupIdempotencyKeys(), 60 * 60 * 1000);
idempotencyCleanupTimer.unref();
void cleanupIdempotencyKeys();
try { await availabilityCache.rotateVersion(); }
catch (error) { console.warn('Could not rotate availability cache version:', error.message); }

const staticDir = fileURLToPath(new URL('./dist/', import.meta.url));
const server = createServer(createApp({
  roomCatalog,
  bookingService,
  availabilityCache,
  stats,
  notificationQueue,
  staticDir: existsSync(staticDir) ? staticDir : undefined,
}));
const port = Number(process.env.PORT ?? 5080);
server.listen(port, () => console.log(`Hotel booking API listening at http://localhost:${port}`));

let shuttingDown = false;
async function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`${signal}: draining HTTP and notification work...`);
  clearInterval(idempotencyCleanupTimer);
  server.close(async () => {
    try { await notificationQueue.close(); } catch (error) { console.error('Notification queue shutdown failed:', error); }
    try { if (redis.isOpen) await redis.quit(); } catch (error) { console.error('Redis shutdown failed:', error); }
    try { await pool.end(); } catch (error) { console.error('PostgreSQL shutdown failed:', error); }
  });
  setTimeout(() => { console.error('Graceful shutdown deadline reached.'); process.exit(1); }, 15_000).unref();
}
process.once('SIGINT', () => void shutdown('SIGINT'));
process.once('SIGTERM', () => void shutdown('SIGTERM'));


