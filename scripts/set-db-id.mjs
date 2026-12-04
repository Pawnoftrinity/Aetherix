// Looks up the D1 database ID by name and writes it into wrangler.jsonc (CI only).
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const NAME = 'aetherix-db';
const PLACEHOLDER = '00000000-0000-0000-0000-000000000000';

const out = execFileSync('npx', ['wrangler', 'd1', 'list', '--json'], { encoding: 'utf8' });
const db = JSON.parse(out).find((d) => d.name === NAME);
if (!db) throw new Error(`D1 database "${NAME}" was not found in this Cloudflare account.`);

const config = readFileSync('wrangler.jsonc', 'utf8');
if (!config.includes(PLACEHOLDER)) throw new Error('Placeholder database_id not found in wrangler.jsonc.');
writeFileSync('wrangler.jsonc', config.replace(PLACEHOLDER, db.uuid));
console.log(`Using D1 database "${NAME}".`);
