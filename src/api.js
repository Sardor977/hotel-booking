import express from 'express';
import { normalizeBooking, normalizeStay } from './reservations/domain.js';
import { BookingConflictError, IdempotencyKeyReuseError, ReservationNotFoundError } from './reservations/index.js';

export function idempotencyKeyError(key) {
  if (key === undefined) return null;
  if (typeof key !== 'string' || !key.trim() || key.length > 128 || /[\r\n]/.test(key)) {
    return 'Idempotency-Key, when provided, must contain 1–128 non-whitespace characters.';
  }
  return null;
}

export function createApp({ roomCatalog, bookingService, availabilityCache, stats, notificationQueue, staticDir }) {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '32kb' }));
  app.get('/health', (_req, res) => res.json({ status: 'ok' }));
  app.get('/stats', (_req, res) => res.json(stats.snapshot(notificationQueue.snapshot())));

  app.get('/rooms/availability', async (req, res, next) => {
    const stay = normalizeStay(req.query.checkIn, req.query.checkOut);
    if (!stay.ok) return res.status(400).json({ title: 'InvalidDates', detail: stay.error });
    try {
      const rooms = await availabilityCache.getOrLoad(stay.value, () => roomCatalog.findAvailable(stay.value));
      return res.status(200).json({ rooms });
    } catch (error) { return next(error); }
  });

  app.post('/reservations', async (req, res, next) => {
    const key = req.get('Idempotency-Key');
    const keyError = idempotencyKeyError(key);
    if (keyError) {
      return res.status(400).json({ title: 'InvalidIdempotencyKey', detail: keyError });
    }
    const parsed = normalizeBooking(req.body);
    if (!parsed.ok) return res.status(400).json({ title: 'InvalidBooking', detail: parsed.error });
    try {
      const result = await bookingService.reserve(parsed.value, key);
      if (result.kind === 'created' || result.kind === 'replay') {
        try { await availabilityCache.invalidate(); }
        catch (error) { console.error('Availability cache invalidation failed; entries expire by TTL:', error.message); }
      }
      return res.status(result.statusCode ?? 201).json(result.response ?? { id: result.reservation.id, status: result.reservation.status });
    } catch (error) { return next(error); }
  });

  app.get('/reservations/:id', async (req, res, next) => {
    try { return res.status(200).json(await bookingService.findById(req.params.id)); }
    catch (error) { return next(error); }
  });

  app.delete('/reservations/:id', async (req, res, next) => {
    try {
      const cancelled = await bookingService.cancel(req.params.id);
      if (!cancelled) return res.status(404).json({ title: 'NotFound', detail: 'Reservation is already cancelled.' });
      try { await availabilityCache.invalidate(); }
      catch (error) { console.error('Availability cache invalidation failed; entries expire by TTL:', error.message); }
      return res.status(204).end();
    } catch (error) { return next(error); }
  });

  if (staticDir) {
    app.use(express.static(staticDir, { index: false, fallthrough: true, maxAge: '1h' }));
    app.use((req, res, next) => {
      if (req.method === 'GET' && req.accepts('html')) {
        return res.sendFile('index.html', { root: staticDir }, error => error && next(error));
      }
      return next();
    });
  }

  app.use((_req, res) => res.status(404).json({ title: 'NotFound', detail: 'Route not found.' }));
  app.use((error, _req, res, _next) => {
    if (res.headersSent) return;
    if (error instanceof BookingConflictError) return res.status(409).json({ title: 'Unavailable', detail: error.message });
    if (error instanceof IdempotencyKeyReuseError) return res.status(422).json({ title: 'IdempotencyKeyReused', detail: error.message });
    if (error instanceof ReservationNotFoundError) return res.status(404).json({ title: 'NotFound', detail: error.message });
    if (error instanceof SyntaxError && error.status === 400 && 'body' in error) return res.status(400).json({ title: 'InvalidJson', detail: 'Request body must be valid JSON.' });
    console.error('Request failed:', error);
    return res.status(500).json({ title: 'InternalError', detail: 'The request could not be completed.' });
  });
  return app;
}

