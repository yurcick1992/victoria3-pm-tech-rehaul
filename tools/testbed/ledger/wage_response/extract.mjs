// Per-building wage / staffing extractor for the wage-response probes (2026-12-06, F323).
import { fileURLToPath } from 'node:url';
//   node extract.mjs <save.v3 | melted.txt> <out.json.gz>
// Writes { date, countries: {id: tag}, stateCountry: {state: cid}, states: {state: [wf, free_wf]},
//   b: [[id, type, state, levels, staffing, rate, sales, cost, profit, cash, hiring_rate]],
//   bp: {building id: [wf, radical people, loyal people, wealth*wf, jobsat*wf]},
//   prot: {state: subsistence-employed wf} for the incorporated states of a country under Serfdom or Manorialism, whose law locks half
//     of the subsistence jobs (building_minimum_incorporated_subsistence_employment_add 0.5, 2026-12-09); states[s][2] = subsistence wf,
//   sp: {state: [unemployed+peasant wf, radical people]} }
// Radicals: a pop's loyalists_and_radicals x 100,000 is its net loyalists in people (negative = radicals), BACKLOG D.
import { spawn } from 'node:child_process';
import { createReadStream, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { gzipSync } from 'node:zlib';
const [src, out] = process.argv.slice(2);
const RAK = process.env.RAKALY || fileURLToPath(new URL('../../../vendor/rakaly/rakaly.exe', import.meta.url));
let input;
if (src.endsWith('.v3')) { const p = spawn(RAK, ['melt', '--format', 'vic3', '--unknown-key', 'stringify', '-c', src]); input = p.stdout; p.stderr.on('data', () => {}); }
else input = createReadStream(src);
const rl = createInterface({ input, crlfDelay: Infinity });
let depth = 0, sec = null, id = null, cur = null, date = null;
const countries = {}, stateCountry = {}, B = [], pops = [], stateInc = {}, protC = new Set();
const PROT = new Set(['law_serfdom', 'law_manorialism']);
const num = s => +s;
for await (const raw of rl) {
  const t = raw.trim();
  const opens = (t.match(/\{/g) || []).length, closes = (t.match(/\}/g) || []).length;
  if (depth === 0) { const m = /^([a-z_]+)=\{/.exec(t); if (m) sec = m[1]; }
  else if (depth === 1 && sec === 'meta_data' && t.startsWith('game_date=')) date = t.slice(10);
  else if (depth === 2 && opens && /^\d+=\{/.test(t)) {
    id = +t.split('=')[0];
    if (sec === 'building_manager') cur = { id };
    else if (sec === 'pops') cur = { id };
    else if (sec === 'states' || sec === 'country_manager' || sec === 'laws') cur = { id };
    else cur = null;
  } else if (depth === 3 && cur && !opens) {
    const i = t.indexOf('='); if (i > 0) {
      const k = t.slice(0, i), v = t.slice(i + 1);
      if (sec === 'building_manager') {
        if (k === 'building') cur.type = v.replace(/"/g, '');
        else if (['levels', 'state', 'staffing', 'salary_rate', 'goods_cost', 'goods_sales', 'profit_after_reserves', 'cash_reserves', 'hiring_rate'].includes(k)) cur[k] = num(v);
      } else if (sec === 'pops') {
        if (k === 'type') cur.type = v.replace(/"/g, '');
        else if (['workforce', 'dependents', 'location', 'workplace', 'wealth', 'loyalists_and_radicals', 'job_satisfaction'].includes(k)) cur[k] = num(v);
      } else if (sec === 'states') { if (k === 'country' && cur.c === undefined) cur.c = num(v); else if (k === 'incorporation') cur.inc = num(v); }
      else if (sec === 'laws') { if (k === 'law') cur.law = v.replace(/"/g, ''); else if (k === 'country') cur.c = num(v); else if (k === 'active') cur.active = v === 'yes'; }
      else if (sec === 'country_manager') { if (k === 'definition') cur.tag = v.replace(/"/g, ''); }
    }
  }
  depth += opens - closes;
  if (depth === 2 && closes && cur) {
    if (sec === 'building_manager' && cur.type) B.push([cur.id, cur.type, cur.state, cur.levels || 0, cur.staffing || 0, cur.salary_rate || 0, cur.goods_sales || 0, cur.goods_cost || 0, cur.profit_after_reserves || 0, cur.cash_reserves || 0, cur.hiring_rate || 0]);
    else if (sec === 'pops' && cur.type) pops.push(cur);
    else if (sec === 'states' && cur.c !== undefined) { stateCountry[cur.id] = cur.c; stateInc[cur.id] = cur.inc || 0; }
    else if (sec === 'laws' && cur.active && PROT.has(cur.law)) protC.add(cur.c);
    else if (sec === 'country_manager' && cur.tag) countries[cur.id] = cur.tag;
    cur = null;
  }
  if (depth === 0) sec = null;
}
const bType = new Map(B.map(r => [r[0], r[1]]));
const states = {}, bp = {}, sp = {};
for (const p of pops) {
  const wf = p.workforce || 0; if (!wf) continue;
  const s = p.location; const st = states[s] ??= [0, 0, 0];
  st[0] += wf;
  const wt = p.workplace !== undefined ? bType.get(p.workplace) : null;
  const free = p.type === 'peasants' || p.workplace === undefined || (wt && wt.startsWith('building_subsistence'));
  if (free) st[1] += wf;
  if (wt && wt.startsWith('building_subsistence')) st[2] += wf;
  const lr = (p.loyalists_and_radicals || 0) * 100000;
  // the value counts the pop's whole size (workforce + dependents); scale to the workforce for a share
  const size = wf + (p.dependents || 0), half = lr < 0 && -lr > size / 2 ? size : 0;
  // bp: [wf, radical people, loyal people, wealth*wf, jobsat*wf, size, people in pops > half radical]
  // sp: [free wf, radical people, size, people in pops > half radical]
  if (p.workplace !== undefined && !free) {
    const a = bp[p.workplace] ??= [0, 0, 0, 0, 0, 0, 0]; a[5] += size; a[6] += half;
    a[0] += wf; a[3] += (p.wealth || 0) * wf; a[4] += (p.job_satisfaction || 0) * wf;
    if (lr < 0) a[1] += -lr; else a[2] += lr;
  } else { const a = sp[s] ??= [0, 0, 0, 0]; a[0] += wf; a[2] += size; a[3] += half; if (lr < 0) a[1] += -lr; }
}
const prot = {};
for (const [st, v] of Object.entries(states)) if (stateInc[st] >= 1 && protC.has(stateCountry[st]) && v[2] > 0) prot[st] = v[2];
writeFileSync(out, gzipSync(JSON.stringify({ date, countries, stateCountry, states, b: B, bp, sp, prot })));
console.log(`${date}: ${B.length} buildings, ${pops.length} pops, ${Object.keys(countries).length} countries, ${protC.size} under serfdom/manorialism (${Object.keys(prot).length} incorporated states) -> ${out}`);
