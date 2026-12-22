// Loads the Heritage Healthcare demo into Supabase (the read-only "trk" collection everyone sees).
// Run once, from the repository folder, after the database migration:
//
//   SUPABASE_URL=https://lnketpnkguznaunwiyqt.supabase.co SUPABASE_SERVICE_ROLE_KEY=... node scripts/import-seed.mjs
//
// The service role key bypasses the security rules, so keep it on your own computer:
// type it into the command, never into a file in this repository.
import { readdir, readFile } from 'node:fs/promises';

const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) { console.error('Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY first.'); process.exit(1); }
const dir = new URL('../seed/demo/', import.meta.url);
const files = (await readdir(dir)).filter(f => f.endsWith('.json'));
const rows = await Promise.all(files.map(async f => ({
  col: 'trk', id: f.slice(0, -5), okey: '00000000-0000-0000-0000-000000000000',
  data: JSON.parse(await readFile(new URL(f, dir), 'utf8')),
})));
for (let i = 0; i < rows.length; i += 100) {
  const r = await fetch(`${url}/rest/v1/docs?on_conflict=col,id,okey`, {
    method: 'POST',
    headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify(rows.slice(i, i + 100)),
  });
  if (!r.ok) { console.error(`Failed at ${i}: ${r.status} ${await r.text()}`); process.exit(1); }
  console.log(`Imported ${Math.min(i + 100, rows.length)} of ${rows.length}`);
}
console.log('Demo loaded.');
