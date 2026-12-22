#!/usr/bin/env node
// DOES A SHORT INPUT GOOD HURT THE FARMS AND THE MINES? Fertilizer on the crop farms, explosives in the mines (2026-12-22, F366). Read-only.
// A world output below vanilla's has two parts: fewer levels, and less made per level because the methods that take the good are not run.
// Only the second is the short input's doing. Per arm and decade, world or the leaders (--pool):
//   levels     staffed levels of the crop farms / the six mines
//   on it      share of them running a method that takes the good
//   per level  the good-dependent output a level makes at base prices, from its methods (no throughput bonus on either side)
//   lost       what the levels would make MORE if every one ran the best such method its owner could (the technology held by the owner; a method
//              with no technology of its own in the mod is gated on the world's, so anyone's knowledge counts), at base prices: gross, and net of the good
//              itself; as a share of the output those buildings make and of world GDP. An UPPER bound: it asks for a cheap good everywhere.
//   as vanilla the same, had each arm vanilla's own share of levels on each method
// usage: node tools/testbed/ledger/input_shortfall.mjs --arm <label>=<session>:<setup>=<pm dir> [--arm …] [--pool] [--years 1886,1936]
//   <pm dir> = the arm's built common/production_methods (mod_d15/common/production_methods), or "vanilla". The FIRST arm is the reference mix.
import fs from 'node:fs'; import path from 'node:path';
import { usableRuns, reportDropped } from './lib_runs.mjs';
import { indexRun, readSum, firstOf, med, SESSIONS as SES } from './lib_sumidx.mjs';
import { goodsTable, GAME } from './lib_goods.mjs';
import { POOL } from './lib_markets.mjs';
const args = process.argv.slice(2), all = n => args.flatMap((a, i) => a === n && args[i + 1] ? [args[i + 1]] : []);
const YEARS = (all('--years')[0] || '1846,1856,1866,1876,1886,1896,1906,1916,1926,1936').split(',').map(Number), POOLED = args.includes('--pool');
const G = goodsTable(), VPM = path.join(GAME, 'common/production_methods');
function readPms(dir) {                                        // goods and unlocking technologies of every method in a built folder
  const out = {};
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.txt')).sort()) {
    let cur = null, depth = 0, tech = false;
    for (const raw of fs.readFileSync(path.join(dir, f), 'utf8').replace(/^\uFEFF/, '').split(/\r?\n/)) {
      const l = raw.replace(/#.*/, '');
      if (depth === 0) { const m = /^\s*(\w+)\s*=\s*\{/.exec(l); if (m) cur = out[m[1]] = { in: {}, out: {}, tech: [] }; }
      if (/unlocking_technologies/.test(l)) tech = true; else if (tech) { if (/\}/.test(l)) tech = false; else if (l.trim()) cur.tech.push(...l.trim().split(/\s+/)); }
      if (cur) for (const m of l.matchAll(/goods_(input|output)_(\w+)_add\s*=\s*(-?[\d.]+)/g)) cur[m[1] === 'input' ? 'in' : 'out'][m[2]] = +m[3];
      depth += (l.match(/\{/g) || []).length - (l.match(/\}/g) || []).length;
    }
  }
  return out;
}
const VT = readPms(VPM);
const CHAINS = [
  { name: 'crop farms, fertilizer', good: 'fertilizer', is: k => /^building_(wheat|rye|rice|maize|millet)_farm$/.test(k),
    group: k => k === 'building_rice_farm' ? ['pm_simple_farming_building_rice_farm', 'pm_soil_enriching_farming_building_rice_farm', 'pm_fertilization_building_rice_farm', 'pm_chemical_fertilizer_building_rice_farm']
                                           : ['pm_simple_farming', 'pm_soil_enriching_farming', 'pm_fertilization', 'pm_chemical_fertilizer'] },
  { name: 'mines, explosives', good: 'explosives', is: k => /^building_(coal|iron|lead|sulfur|copper|gold)_mine/.test(k),
    group: k => { const m = /^building_(\w+?)_mine/.exec(k)[1]; return [null, `pm_nitroglycerin_building_${m}_mine`, `pm_dynamite_building_${m}_mine`]; } },
];
const val = (o, skip) => Object.entries(o || {}).reduce((a, [g, q]) => a + (g === skip ? 0 : q * (G[g]?.cost || 0)), 0);
function runYear(s, PM, mix, refMix) {
  const res = {}; const C = Object.entries(s.countries).filter(([k, c]) => !k.includes('@') && !c.civil_war);
  const anyone = new Set(C.flatMap(([, c]) => c.technologies_held || [])), gdp = C.reduce((a, [, c]) => a + (c.gdp || 0), 0) / 52;
  for (const ch of CHAINS) {
    const r = { levels: 0, on: 0, made: 0, all: 0, lost: 0, net: 0, asv: 0, asvNet: 0, by: [0, 0, 0, 0] };
    for (const [tag, c] of C) {
      if (POOLED && !POOL.includes(tag)) continue; const held = new Set(c.technologies_held || []);
      for (const [k, b] of Object.entries(c.buildings || {})) {
        if (!ch.is(k) || !(b.levels > 0)) continue;
        const st = b.staffing / b.levels, grp = ch.group(k), kind = /_farm$/.test(k) ? (k === 'building_rice_farm' ? 'rice' : 'farm') : /^building_(\w+?)_mine/.exec(k)[1];
        const o = grp.map(p => p && PM[p] ? { v: val(PM[p].out), c: val(PM[p].in), q: PM[p].in[ch.good] || 0 } : { v: 0, c: 0, q: 0 });
        const can = grp.map((p, i) => i === 0 || (PM[p] && (PM[p].tech.length ? PM[p].tech.every(t => held.has(t)) : (VT[p]?.tech || []).every(t => anyone.has(t)))));
        let best = 0; o.forEach((x, i) => { if (can[i] && x.v > o[best].v) best = i; });
        const n = grp.map(p => p ? (b.pms?.[p] || 0) * st : 0); n[0] = Math.max(0, b.levels * st - n.slice(1).reduce((a, x) => a + x, 0));
        const L = b.levels * st; r.levels += L; r.all += b.va_out || 0;
        n.forEach((x, i) => { r.by[i] += x; if (o[i].q) r.on += x; r.made += x * o[i].v; r.lost += x * (o[best].v - o[i].v); r.net += x * (o[best].v - o[best].c - o[i].v + o[i].c); });
        if (mix) { const m = (mix[ch.name + kind] ??= [0, 0, 0, 0]); n.forEach((x, i) => m[i] += x); }
        const rm = refMix?.[ch.name + kind]; if (rm) { const t = rm.reduce((a, x) => a + x, 0) || 1; o.forEach((x, i) => { r.asv += L * rm[i] / t * x.v - n[i] * x.v; r.asvNet += L * rm[i] / t * (x.v - x.c) - n[i] * (x.v - x.c); }); }
      }
    }
    r.gdp = gdp; res[ch.name] = r;
  }
  return res;
}
const refMix = {}; let first = true;
const f = (x, d = 0) => Number.isFinite(x) ? x.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }) : '—';
for (const spec of all('--arm')) {
  const [label, g, dir] = spec.split('='); const [ses, setup = ''] = g.split(':'); const PM = readPms(dir === 'vanilla' ? VPM : dir);
  for (const ch of CHAINS) for (const p of ch.name.startsWith('crop') ? ch.group('building_wheat_farm').concat(ch.group('building_rice_farm')) : ch.group('building_iron_mine').slice(1)) if (!PM[p]) throw new Error(`${label}: method ${p} not in ${dir}`);
  const u = usableRuns(SES, ses, setup); reportDropped(u.dropped); const rows = {};
  for (const run of u.runs) { const idx = indexRun(path.join(SES, run)); for (const Y of YEARS) { const d = firstOf(idx, Y); if (!d) continue; const mix = first ? (refMix[Y] ??= {}) : null;
    const r = runYear(readSum(idx[d]), PM, mix, first ? null : refMix[Y]); for (const [n, x] of Object.entries(r)) ((rows[n] ??= {})[Y] ??= []).push(x); } }
  for (const ch of CHAINS) {
    console.log(`\n=== ${label} (n = ${u.runs.length}) — ${ch.name}, ${POOLED ? 'the leaders' : 'the world'} (medians; £ a week at base prices)`);
    console.log('year | staffed levels | on the good % | mix % none/1/2/3 | £ per level from the group | all their output £k | lost: gross % of output, net % of output, net % of world GDP | as vanilla: gross %, net %, net % GDP');
    for (const Y of YEARS) { const R = rows[ch.name]?.[Y]; if (!R) continue; const m = fn => med(R.map(fn));
      console.log([Y, f(m(r => r.levels)), f(m(r => 100 * r.on / r.levels), 1), [0, 1, 2, 3].map(i => f(m(r => 100 * r.by[i] / r.levels))).join('/'), f(m(r => r.made / r.levels)), f(m(r => r.all / 1000)),
        [f(m(r => 100 * r.lost / r.all), 1), f(m(r => 100 * r.net / r.all), 1), f(m(r => 100 * r.net / r.gdp), 2)].join(', '), first ? 'reference' : [f(m(r => 100 * r.asv / r.all), 1), f(m(r => 100 * r.asvNet / r.all), 1), f(m(r => 100 * r.asvNet / r.gdp), 2)].join(', ')].join(' | ')); }
  }
  first = false;
}
