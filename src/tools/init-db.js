import 'dotenv/config';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { Pool } from 'pg';

const here = dirname(fileURLToPath(import.meta.url));
const sql = await readFile(resolve(here, '../../db/init.sql'), 'utf8');
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
try { await pool.query(sql); console.log('Database schema is ready.'); }
finally { await pool.end(); }
