// Per-state population, wage and migration extractor for the wage-response probes (2026-12-06, F323 addendum: does a wage raise pull
// workers from other states?).
//   node extract_mig.mjs <save.v3 | melted.txt> <out.json.gz>
// Writes { date, countries: {id: tag}, s: {state id: [country id, population, wage, imm, emi, imm_last, emi_last, region]} }
//   population = the three strata summed (people); wage = pop_statistics.wage (the state's average wage, engine units);
//   imm / emi = pop_migration_statistics.weekly_immigration / weekly_emigration (this week's), *_last = last_week_pop_migration_statistics'
//   (engine units: x 100,000 = people, the unit of population_by_culture; checked by migsum.mjs against the population change).
import { fileURLToPath } from 'node:url';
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
let depth = 0, sec = null, cur = null, date = null, sub = null;
const countries = {}, S = {};
for await (const raw of rl) {
  const t = raw.trim();
  const opens = (t.match(/\{/g) || []).length, closes = (t.match(/\}/g) || []).length;
  if (depth === 0) { const m = /^([a-z_]+)=\{/.exec(t); sec = m ? m[1] : null; }
  else if (depth === 1 && sec === 'meta_data' && t.startsWith('game_date=')) date = t.slice(10);
  else if (sec === 'states' || sec === 'country_manager') {
    if (depth === 2 && opens && /^\d+=\{/.test(t)) cur = { id: +t.split('=')[0], pop: 0, wage: 0, imm: 0, emi: 0, iml: 0, eml: 0 };
    else if (depth === 3 && cur) {
      if (opens) { sub = t.split('=')[0]; }
      else { const i = t.indexOf('='); if (i > 0) { const k = t.slice(0, i), v = t.slice(i + 1);
        if (sec === 'states') { if (k === 'country' && cur.c === undefined) cur.c = +v; else if (k === 'region') cur.region = v.replace(/"/g, ''); }
        else if (k === 'definition') cur.tag = v.replace(/"/g, ''); } }
    } else if (depth === 4 && cur && sec === 'states' && !opens) {
      const i = t.indexOf('='); if (i > 0) { const k = t.slice(0, i), v = +t.slice(i + 1);
        if (sub === 'pop_statistics') { if (/^population_(lower|middle|upper)_strata$/.test(k)) cur.pop += v; else if (k === 'wage') cur.wage = v; }
        else if (sub === 'pop_migration_statistics') { if (k === 'weekly_immigration') cur.imm = v; else if (k === 'weekly_emigration') cur.emi = v; }
        else if (sub === 'last_week_pop_migration_statistics') { if (k === 'weekly_immigration') cur.iml = v; else if (k === 'weekly_emigration') cur.eml = v; } }
    }
  }
  depth += opens - closes;
  if (depth === 2 && closes && cur && (sec === 'states' || sec === 'country_manager')) {
    if (sec === 'states' && cur.c !== undefined) S[cur.id] = [cur.c, cur.pop, cur.wage, cur.imm, cur.emi, cur.iml, cur.eml, cur.region];
    else if (sec === 'country_manager' && cur.tag) countries[cur.id] = cur.tag;
    cur = null;
  }
  if (depth === 3 && closes) sub = null;
  if (depth === 0) sec = null;
}
writeFileSync(out, gzipSync(JSON.stringify({ date, countries, s: S })));
console.log(`${date}: ${Object.keys(S).length} states -> ${out}`);
