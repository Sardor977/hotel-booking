import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from './App.jsx';

const stats = {
  searches: 0, databaseQueries: 0, cacheHits: 0, cacheMisses: 0,
  notificationsQueued: 0, notificationsInFlight: 0, notificationsAccepted: 0,
  notificationsRejected: 0, notificationsCompleted: 0, notificationsFailed: 0,
};

function jsonResponse(body, status = 200) {
  return {
    status,
    ok: status >= 200 && status < 300,
    text: async () => JSON.stringify(body),
  };
}

function setupFetch() {
  const fetchMock = vi.fn(async (input, options = {}) => {
    const url = String(input);
    if (url === '/health') return jsonResponse({ status: 'ok' });
    if (url === '/stats') return jsonResponse(stats);
    if (url.startsWith('/rooms/availability')) return jsonResponse({ rooms: [{ room: 'R7', type: 'standard' }, { room: 'R8', type: 'deluxe' }] });
    if (url === '/reservations' && options.method === 'POST') return jsonResponse({ id: 'R101', status: 'Confirmed' }, 201);
    if (url === '/reservations/R101' && options.method === 'DELETE') return { status: 204, ok: true, text: async () => '' };
    if (url === '/reservations/R101') return jsonResponse({ id: 'R101', guestName: 'Maya Guest', guestEmail: 'maya@example.com', room: 'R7', checkIn: '2027-01-12', checkOut: '2027-01-14', status: 'Confirmed' });
    return jsonResponse({ title: 'NotFound', detail: 'Not found' }, 404);
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

beforeEach(() => setupFetch());
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe('Hotel Desk', () => {
  it('searches real availability and completes an idempotent booking flow', async () => {
    const user = userEvent.setup();
    const fetchMock = globalThis.fetch;
    const regularFetch = fetchMock.getMockImplementation();
    let bookingAttempts = 0;
    fetchMock.mockImplementation(async (input, options = {}) => {
      if (String(input) === '/reservations' && options.method === 'POST') {
        bookingAttempts += 1;
        if (bookingAttempts === 1) return jsonResponse({ title: 'TemporaryFailure', detail: 'Vaqtinchalik xato' }, 503);
      }
      return regularFetch(input, options);
    });
    render(<App />);

    await user.click(screen.getByRole('button', { name: /xonalarni qidirish/i }));
    expect(await screen.findByRole('heading', { name: 'Siz uchun mavjud xonalar' })).toBeTruthy();
    expect(screen.getByText('XONA R7')).toBeTruthy();

    await user.click(screen.getAllByRole('button', { name: /xonani tanlash/i })[0]);
    await user.type(screen.getByLabelText('Mehmonning to‘liq ismi'), 'Maya Guest');
    await user.type(screen.getByLabelText('Elektron pochta'), 'maya@example.com');
    await user.click(screen.getByRole('button', { name: /bronni tasdiqlash/i }));

    expect(await screen.findByRole('heading', { name: 'Bronni toping' })).toBeTruthy();
    expect(await screen.findByText(/Bron R101 tasdiqlandi/)).toBeTruthy();
    await waitFor(() => {
      const calls = fetchMock.mock.calls.filter(([url, options]) => String(url) === '/reservations' && options.method === 'POST');
      expect(calls).toHaveLength(2);
      expect(calls[0][1].headers['Idempotency-Key']).toBeTruthy();
      expect(calls[1][1].headers['Idempotency-Key']).toBe(calls[0][1].headers['Idempotency-Key']);
      expect(calls[1][1].body).toBe(calls[0][1].body);
      expect(JSON.parse(calls[0][1].body)).toMatchObject({ guestName: 'Maya Guest', guestEmail: 'maya@example.com', room: 'R7' });
    });
  });

  it('looks up a reservation and confirms cancellation before sending it', async () => {
    const user = userEvent.setup();
    const fetchMock = globalThis.fetch;
    render(<App />);
    await user.click(screen.getByRole('button', { name: 'Bronlar' }));
    await user.type(screen.getByLabelText('Bron raqami'), 'r101');
    await user.click(screen.getByRole('button', { name: /bronni tekshirish/i }));

    expect(await screen.findByText('Maya Guest')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Bronni bekor qilish' }));
    expect(screen.getByText('Bronni bekor qilamizmi?')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Ha, bekor qilish' }));

    expect(await screen.findByText('Bekor qilingan')).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledWith('/reservations/R101', { method: 'DELETE' });
  });
});
