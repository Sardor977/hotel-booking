import { randomUUID } from 'node:crypto';
import 'dotenv/config';
const base = process.env.API_BASE_URL ?? 'http://localhost:5080';
const date = new Date();
date.setUTCDate(date.getUTCDate() + 400 + Math.floor(Math.random() * 700));
const checkIn = date.toISOString().slice(0, 10);
date.setUTCDate(date.getUTCDate() + 2);
const checkOut = date.toISOString().slice(0, 10);
const stay = { checkIn, checkOut };
const maya = { guestName: 'Maya', guestEmail: 'maya@example.com', room: 'R7', ...stay };
const omar = { guestName: 'Omar', guestEmail: 'omar@example.com', room: 'R7', ...stay };
async function send(body) {
  const response = await fetch(`${base}/reservations`, {
    method: 'POST', headers: { 'content-type': 'application/json', 'Idempotency-Key': randomUUID() },
    body: JSON.stringify(body),
  });
  return { status: response.status, body: await response.json() };
}
const results = await Promise.all([send(maya), send(omar)]);
console.log(`Concurrent booking for R7 ${checkIn}–${checkOut}:`);
console.log(JSON.stringify(results, null, 2));
console.log('Expected outcome: one 201 Created and one 409 Conflict.');

