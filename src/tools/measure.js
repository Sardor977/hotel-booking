import 'dotenv/config';
const base = process.env.API_BASE_URL ?? 'http://localhost:5080';
const samples = 1000;
const date = new Date();
date.setUTCDate(date.getUTCDate() + 120);
const checkIn = date.toISOString().slice(0, 10);
date.setUTCDate(date.getUTCDate() + 2);
const checkOut = date.toISOString().slice(0, 10);
const times = [];
for (let index = 0; index < samples; index += 1) {
  const start = performance.now();
  const response = await fetch(`${base}/rooms/availability?checkIn=${checkIn}&checkOut=${checkOut}`);
  if (!response.ok) throw new Error(`Search ${index + 1} returned HTTP ${response.status}`);
  await response.arrayBuffer();
  times.push(performance.now() - start);
}
times.sort((a, b) => a - b);
const average = times.reduce((sum, value) => sum + value, 0) / times.length;
const p95 = times[Math.ceil(0.95 * times.length) - 1];
const stats = await fetch(`${base}/stats`).then(response => response.json());
console.log(JSON.stringify({ searches: samples, averageMs: Number(average.toFixed(2)), p95Ms: Number(p95.toFixed(2)), stats }, null, 2));
