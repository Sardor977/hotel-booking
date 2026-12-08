async function readResponse(response) {
  if (response.status === 204) return null;

  const raw = await response.text();
  let body = null;
  if (raw) {
    try { body = JSON.parse(raw); }
    catch { body = { detail: raw }; }
  }

  if (!response.ok) {
    const error = new Error(body?.detail || `So‘rov bajarilmadi (${response.status}).`);
    error.status = response.status;
    error.title = body?.title;
    throw error;
  }
  return body;
}

async function request(path, options) {
  return readResponse(await fetch(path, options));
}

export const api = {
  health: () => request('/health'),
  stats: () => request('/stats'),
  availability: ({ checkIn, checkOut }, { signal } = {}) =>
    request(`/rooms/availability?checkIn=${encodeURIComponent(checkIn)}&checkOut=${encodeURIComponent(checkOut)}`, { signal }),
  reserveRaw: (booking, idempotencyKey, signal) => fetch('/reservations', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}),
    },
    body: JSON.stringify(booking),
    signal,
  }),
  reservation: id => request(`/reservations/${encodeURIComponent(id)}`),
  cancel: id => request(`/reservations/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  readResponse,
};
