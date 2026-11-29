// Stream a melted Vic3 save: country tags, combat units by type, formations' active mobilisation options, buildings' type, pops'
// job satisfaction by workplace building type. Writes one JSON digest. Usage: node melt_read.mjs <melted.txt> <out.json>
import { createReadStream, writeFileSync } from 'node:fs'; import { createInterface } from 'node:readline';
const [IN, OUT] = process.argv.slice(2);
const want = new Set(['country_manager', 'new_combat_unit_manager', 'military_formation_manager', 'building_manager', 'pops']);
let sec = null, cur = null, inOpts = false;
const tags = {}, units = [], forms = [], bld = {}, pops = [];
const rl = createInterface({ input: createReadStream(IN, { encoding: 'utf8' }), crlfDelay: Infinity });
const flush = () => { if (!cur) return;
  if (sec === 'country_manager' && cur.definition) tags[cur.id] = cur.definition;
  else if (sec === 'new_combat_unit_manager' && cur.type) units.push(cur);
  else if (sec === 'military_formation_manager') forms.push(cur);
  else if (sec === 'building_manager' && cur.building) bld[cur.id] = { t: cur.building, s: cur.state, lv: +cur.levels || 0 };
  else if (sec === 'pops' && cur.workplace) pops.push(cur);
  cur = null; };
for await (const line of rl) {
  const m0 = /^([a-z_]+)=\{/.exec(line); if (m0) { flush(); sec = want.has(m0[1]) ? m0[1] : null; continue; }
  if (!sec) continue;
  const m2 = /^\t\t(\d+)=\{/.exec(line); if (m2) { flush(); cur = { id: m2[1], opts: [] }; inOpts = false; continue; }
  if (!cur) continue;
  if (/^\t\t\tactive_mobilization_options=\{/.test(line)) { inOpts = true; continue; }
  if (inOpts) { if (/^\t\t\t\}/.test(line)) { inOpts = false; continue; } for (const q of line.matchAll(/"([a-z_]+)"/g)) cur.opts.push(q[1]); continue; }
  const m3 = /^\t\t\t([a-z_]+)=("?)([^"{}]*)\2\s*$/.exec(line); if (m3) cur[m3[1]] = m3[3];
}
flush();
writeFileSync(OUT, JSON.stringify({ tags, units, forms: forms.map(f => ({ c: f.country, type: f.type, opts: f.opts })), bld, pops: pops.map(p => ({ t: p.type, wf: +p.workforce, wp: p.workplace, js: +p.job_satisfaction, w: +p.wealth })) }));
console.log(`tags ${Object.keys(tags).length}, units ${units.length}, formations ${forms.length}, buildings ${Object.keys(bld).length}, pops ${pops.length}`);
