import { randomUUID } from 'node:crypto';
import 'dotenv/config';
const base = process.env.API_BASE_URL ?? 'http://localhost:5080';
const count = 30;
const start = new Date();
start.setUTCDate(start.getUTCDate() + 300 + Math.floor(Math.random() * 900));
const results = [];
for (let index = 0; index < count; index += 1) {
  const checkInDate = new Date(start);
  checkInDate.setUTCDate(checkInDate.getUTCDate() + index * 2);
  const checkOutDate = new Date(checkInDate);
  checkOutDate.setUTCDate(checkOutDate.getUTCDate() + 1);
  const checkIn = checkInDate.toISOString().slice(0, 10);
  const checkOut = checkOutDate.toISOString().slice(0, 10);
  const response = await fetch(`${base}/reservations`, {
    method: 'POST', headers: { 'content-type': 'application/json', 'Idempotency-Key': randomUUID() },
    body: JSON.stringify({ guestName: `Guest ${index + 1}`, guestEmail: `guest${index + 1}@example.com`, room: 'R7', checkIn, checkOut }),
  });
  results.push(response.status);
}
const stats = await fetch(`${base}/stats`).then(response => response.json());
console.log(JSON.stringify({ submitted: count, created: results.filter(status => status === 201).length, otherStatuses: results.filter(status => status !== 201), stats }, null, 2));
console.log('Set HOTEL_EMAIL_SECONDS=1 and HOTEL_QUEUE_CAPACITY=10 in .env to make the bounded queue visible.');

