// World GDP, the leaders' GDP, base wage and investment pool at the leg's last summary, per arm (2026-12-06, F323).
//   node macro.mjs <label>=<session>/<run> ...      (relative to tools/testbed/sessions)
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
const S = process.env.SESSIONS || fileURLToPath(new URL('../../sessions', import.meta.url));
const LEAD = ['GBR', 'USA', 'GER', 'FRA'];
const rows = [];
for (const a of process.argv.slice(2)) {
  const [lab, rel] = a.split('=');
  const d0 = join(S, rel, 'save_summaries');
  const files = readdirSync(d0).filter(f => f.endsWith('.json.gz') && !f.includes('.partial.')).sort();   // L25: never the harvester's in-progress file
  // the summary dated 1 January of the leg's last year (the latest game date)
  let best = null;
  for (const f of files) { const d = JSON.parse(gunzipSync(readFileSync(join(d0, f)))); const dt = d.provenance?.game_date || d.provenance?.date || ''; if (process.env.AT ? dt === process.env.AT : (!best || dt > best.dt)) best = { dt, d }; }
  const d = best.d;
  const r = { lab, date: best.dt, gdp: d.world.gdp };
  for (const t of LEAD) { const c = d.countries[t]; if (c) { r[t] = c.gdp; r[t + '_w'] = c.base_wage; r[t + '_pool'] = c.investment_pool; } }
  rows.push(r);
}
const c = rows[0];
for (const r of rows) console.log(`${r.lab.padEnd(4)} ${r.date}  world GDP ${(r.gdp / 1e6).toFixed(0)}M (${(100 * (r.gdp / c.gdp - 1)).toFixed(2)}%)  ` +
  LEAD.map(t => `${t} ${(100 * (r[t] / c[t] - 1)).toFixed(1)}% wage ${(100 * (r[t + '_w'] / c[t + '_w'] - 1)).toFixed(1)}%`).join(' · '));
