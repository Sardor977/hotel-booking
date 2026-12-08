export function isIsoDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value;
}

export function normalizeStay(checkIn, checkOut) {
  if (!isIsoDate(checkIn) || !isIsoDate(checkOut) || checkOut <= checkIn) {
    return { ok: false, error: 'checkIn and checkOut must be valid ISO dates and checkOut must be after checkIn.' };
  }
  return { ok: true, value: { checkIn, checkOut } };
}

export function normalizeBooking(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return { ok: false, error: 'A JSON object is required.' };
  const guestName = typeof body.guestName === 'string' ? body.guestName.trim() : '';
  const guestEmail = typeof body.guestEmail === 'string' ? body.guestEmail.trim().toLowerCase() : '';
  const room = typeof body.room === 'string' ? body.room.trim().toUpperCase() : '';
  const stay = normalizeStay(body.checkIn, body.checkOut);
  if (!guestName || guestName.length > 120) return { ok: false, error: 'guestName is required and must be at most 120 characters.' };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(guestEmail) || guestEmail.length > 254) return { ok: false, error: 'guestEmail must be a valid email address.' };
  if (!/^R[0-9A-Z-]{1,15}$/.test(room)) return { ok: false, error: 'room must be a valid room code such as R7.' };
  if (!stay.ok) return stay;
  return { ok: true, value: { guestName, guestEmail, room, ...stay.value } };
}
