// R: battalions whose upkeep needs tanks / radios / oil, by country, against the country's own output of those goods (summary goods_out).
import { readFileSync, readdirSync } from 'node:fs'; import { gunzipSync } from 'node:zlib';
const D = 'C:/Users/User/AppData/Local/Temp/claude/8d67a24e417e0478/3ecec124-8d4f-4df7-b5ec-ace7bd258375/scratchpad/cfgtests/melt/';
const NEED = { mechanized_infantry: ['tanks', 'radios', 'oil'], heavy_tank: ['tanks', 'radios', 'oil'], light_tanks: ['tanks', 'radios', 'oil'], squad_infantry: ['radios'], siege_artillery: ['radios'] };
const d = JSON.parse(readFileSync(D + 'v1928.json', 'utf8'));
const sdir = 'C:/claude-code/victoria 3 PM and tech rehaul/tools/testbed/sessions/20261119_210048_g1152-vanilla8/run001_vanilla/save_summaries/';
const s = JSON.parse(gunzipSync(readFileSync(sdir + readdirSync(sdir).find(f => f.startsWith('0093_')))));
const byTag = {}; for (const c of Object.values(s.countries)) byTag[c.tag] = c;
const per = {};
for (const u of d.units) { const t = u.type.replace('combat_unit_type_', ''); const tag = d.tags[u.country] || '?'; const p = (per[tag] ??= { n: 0, need: {}, types: {} }); p.n++; p.types[t] = (p.types[t] || 0) + 1; for (const g of NEED[t] || []) p.need[g] = (p.need[g] || 0) + 1; }
const rows = Object.entries(per).filter(([, p]) => Object.keys(p.need).length).sort((a, b) => b[1].n - a[1].n);
console.log(`vanilla run 1, 1928: ${rows.length} countries field battalions that need tanks, radios or oil`);
let unsup = 0, tot = 0;
for (const [tag, p] of rows) { const c = byTag[tag]; const out = g => c?.goods_out?.[g] || 0; const inn = g => c?.goods_in?.[g] || 0;
  const miss = Object.keys(p.need).filter(g => out(g) === 0); const nb = Math.max(...Object.values(p.need)); tot += nb; if (miss.length) unsup += nb;
  if (rows.indexOf(rows.find(r => r[0] === tag)) < 25) console.log(`  ${tag.padEnd(4)} ${String(p.n).padStart(4)} battalions; needing: ${Object.entries(p.need).map(([g, n]) => `${g} ${n}`).join(', ')} | own output tanks ${out('tanks').toFixed(0)} radios ${out('radios').toFixed(0)} oil ${out('oil').toFixed(0)} | goods_in tanks ${inn('tanks').toFixed(0)} radios ${inn('radios').toFixed(0)} oil ${inn('oil').toFixed(0)}${miss.length ? '  <- produces no ' + miss.join('/') : ''}`); }
console.log(`battalions needing such goods in countries that produce none of at least one: ${unsup} of ${tot}`);
