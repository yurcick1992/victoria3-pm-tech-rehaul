// WHAT A NEW PLANT OF EACH TIER RETURNS, AND WHERE THE CONSTRUCTION POINTS GO, BY DECADE (2026-12-18) — the reading behind "cost slope C or
// cost level cost1?". Manufacturing rungs only for the tiers (lib_industries.mjs); every run of the arm is usable (lib_runs.mjs).
//   1. payback by tier = building_cost × £/point ÷ (52 × weekly profit per STAFFED level), world, ratio of sums (capital-weighted), and the same
//      weighted by the levels ADDED in the decade; the runs' mean. Loss-making country × type cells are in the sums and their share is printed.
//   2. like for like: the same country, industry and year runs both tiers (≥ MIN staffed levels each): median of payback(hi) ÷ payback(lo),
//      and the share of pairs where the higher tier pays back sooner.
//   3. construction points added by group: Σ over years and types of the world's positive net level change × cost (net of downsizing; war
//      transfers cancel at world level). ⚠ a stock reading, not the construction sector's own output.
// ⚠ A merge host is one building type at its own tier, whichever main method it runs. ⚠ £/point is flat (--per-point): the ratios do not
//   depend on it, the years do. ⚠ Static: a changed cost moves prices and therefore profit (CLAUDE.md §2.8).
// usage: node tools/testbed/ledger/tier_returns.mjs [--per-point 720] [--min 3] <session/run…[,…]>[:<setup>]
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { usableRuns } from './lib_runs.mjs'; import { indexRun, firstOf, readSum, SESSIONS, med } from './lib_sumidx.mjs';
import { manufacturingList } from './lib_industries.mjs'; import { requiredConstruction } from '../../vanilla_construction.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const av = process.argv.slice(2); const opt = (k, d) => { const i = av.indexOf(k); if (i < 0) return d; const v = av[i + 1]; av.splice(i, 2); return +v; };
const PP = opt('--per-point', 720), MIN = opt('--min', 3); const [spec, setup] = av[0].split(':');
const u = usableRuns(SESSIONS, spec, setup || ''); for (const d of u.dropped) console.log('EXCLUDED', d.run, d.reason);
const strip = f => JSON.parse(fs.readFileSync(f, 'utf8').replace(/^\uFEFF/, ''));
const DEC = [1840, 1850, 1860, 1870, 1880, 1890, 1900, 1910, 1920, 1930]; const decOf = y => Math.floor(y / 10) * 10;
const LEAD = ['GBR', 'USA', 'FRA', 'GER']; const R = [];
for (const rel of u.runs) {
  const dir = path.join(SESSIONS, rel); let cp = strip(path.join(dir, 'build_state.json')).deterministic.mod_under_test.built_from_config;
  const cfg = strip(path.isAbsolute(cp) ? cp : path.join(ROOT, cp)); const RC = { ...requiredConstruction() };
  for (const [k, v] of Object.entries(cfg.building_required_construction || {})) if (Number.isFinite(+v)) RC[k] = +v;
  for (const k of Object.keys(RC)) if (!(Number.isFinite(RC[k]) && RC[k] > 0)) delete RC[k];   // a type without a numeric cost is left out of section 3 and named
  const T = {}, dep = new Set(); const mfg = new Set(manufacturingList(cfg).list.map(i => i.id));
  for (const I of cfg.industries) { if (I.disabled) continue; for (const t of I.tiers) { if (t.method_of) continue; RC[t.key] = t.building_cost; if (mfg.has(I.id)) T[t.key] = { ind: I.id, g: t.craft ? 'craft' : 't' + t.era }; else dep.add(t.key); } }
  const grp = k => !RC[k] ? null : T[k]?.g || (dep.has(k) ? 'deposits' : /farm|ranch|plantation|vineyard/.test(k) ? 'agriculture' : /railway|port$|power_plant|dam|hydro|canal|trade_cent/.test(k) ? 'infra+power' : /logging|rubber/.test(k) ? 'logging+rubber' : RC[k] ? 'other' : null);
  const idx = indexRun(dir); const acc = {}, add = {}, pts = {}, pair = {}, lead = {}; let prev = null; const unk = {};
  for (let y = 1837; y <= 1936; y++) { const f = firstOf(idx, y); if (!f) { prev = null; continue; } const s = readSum(idx[f]); const d = decOf(y - 1); const lv = {};
    for (const [tag, c] of Object.entries(s.countries)) { const per = {};
      for (const [k, b] of Object.entries(c.buildings || {})) { lv[k] = (lv[k] || 0) + (b.levels || 0); const t = T[k]; if (!t) { const g = grp(k); if ((g === 'deposits' || g === 'agriculture') && b.staffing > 0.1) { const a = ((acc[d] ||= {})[g] ||= { cap: 0, pr: 0, loss: 0, st: 0 }); a.cap += b.staffing * RC[k]; a.pr += b.profit || 0; if ((b.profit || 0) <= 0) a.loss += b.staffing * RC[k]; } continue; } const st = b.staffing || 0, p = b.profit || 0; if (st <= 0.1) continue;
        const a = ((acc[d] ||= {})[t.g] ||= { cap: 0, pr: 0, loss: 0, st: 0 }); a.cap += st * RC[k]; a.pr += p; a.st += st; if (p <= 0) a.loss += st * RC[k];
        if (LEAD.includes(tag)) { const L = (((lead[tag] ||= {})[d] ||= {})[t.g] ||= { cap: 0, pr: 0 }); L.cap += st * RC[k]; L.pr += p; }
        ((add[k] ||= {})[y] ||= { st: 0, pr: 0 }); add[k][y].st += st; add[k][y].pr += p;
        if (st >= MIN && /^t/.test(t.g)) (per[t.ind] ||= {})[t.g] = { r: p / st / RC[k], cap: st * RC[k], pr: p }; }
      for (const o of Object.values(per)) for (const [h, l] of [['t3', 't2'], ['t3', 't1'], ['t2', 't1']]) if (o[h] != null && o[l] != null) { const q = ((pair[d] ||= {})[h + '/' + l] ||= []); q.push([o[h].r, o[l].r, o[h].cap, o[h].pr, o[l].cap, o[l].pr]); } }
    if (prev) for (const k of Object.keys(lv)) { const dl = lv[k] - (prev[k] || 0); if (dl <= 0) continue; const g = grp(k); if (!g) { unk[k] = (unk[k] || 0) + dl; continue; }
      const q = ((pts[d] ||= {})[g] ||= { p: 0, n: 0, d: 0 }); q.p += dl * RC[k]; const a = add[k]?.[y]; if (a && T[k]) { q.n += dl * RC[k]; q.d += dl * a.pr / a.st; } }
    prev = lv; }
  R.push({ rel, acc, pts, pair, lead, C: cfg._ab.cost_ratio }); const un = Object.entries(unk).sort((a, b) => b[1] - a[1]).slice(0, 6); if (un.length) console.log(rel, 'no cost, left out of section 3:', un.map(([k, n]) => k + ' ' + n).join(' · '));
}
const G = ['craft', 't0', 't1', 't2', 't3'], mean = v => { v = v.filter(Number.isFinite); return v.length ? v.reduce((a, b) => a + b) / v.length : NaN; };
const pad = (x, n = 9) => String(x).padStart(n), f1 = x => Number.isFinite(x) ? x.toFixed(1) : '—'; const yrs = (c, p) => p > 0 ? c * PP / 52 / p : NaN;
console.log(`runs: ${u.runs.join(' · ')} · £${PP}/point`);
console.log('\n1a. PAYBACK, years, of the standing staffed capital (loss-making share of it)'); const G1 = [...G, 'deposits', 'agriculture']; console.log(pad('decade'), G1.map(g => pad(g, 14)).join(''));
for (const d of DEC) console.log(pad(d), G1.map(g => pad(f1(mean(R.map(r => { const a = r.acc[d]?.[g]; return a ? yrs(a.cap, a.pr) : NaN; }))) + ' (' + (100 * mean(R.map(r => { const a = r.acc[d]?.[g]; return a ? a.loss / a.cap : NaN; }))).toFixed(0) + '%)', 14)).join(''));
console.log('\n1b. PAYBACK, years, weighted by the levels added in the decade'); console.log(pad('decade'), G.map(g => pad(g)).join(''));
for (const d of DEC) console.log(pad(d), G.map(g => pad(f1(mean(R.map(r => { const a = r.pts[d]?.[g]; return a ? yrs(a.n, a.d) : NaN; }))))).join(''));
console.log('\n2. LIKE FOR LIKE: median payback(high) ÷ payback(low), both profitable | share of pairs where the higher tier returns more per point | pairs');
for (const d of DEC) console.log(pad(d), ['t3/t2', 't3/t1', 't2/t1'].map(k => { const q = R.flatMap(r => r.pair[d]?.[k] || []); if (q.length < 10) return pad(k + ' —', 30); const ok = q.filter(([h, l]) => h > 0 && l > 0);
  return pad(`${k} ${med(ok.map(([h, l]) => l / h)).toFixed(2)} | ${(100 * q.filter(([h, l]) => h > l).length / q.length).toFixed(0)}% | ${q.length}`, 30); }).join(''));
console.log('\n2b. PAYBACK, years, pooled over those pairs: high / low');
for (const d of DEC) console.log(pad(d), ['t3/t2', 't3/t1', 't2/t1'].map(k => { const q = R.flatMap(r => r.pair[d]?.[k] || []); if (q.length < 10) return pad(k + ' —', 26); const S = i => q.reduce((a, b) => a + b[i], 0); return pad(`${k} ${f1(yrs(S(2), S(3)))} / ${f1(yrs(S(4), S(5)))}`, 26); }).join(''));
console.log('\n2c. PAYBACK, years, in the leaders (t1 / t2 / t3), runs\' mean');
for (const d of DEC) console.log(pad(d), LEAD.map(c => pad(c + ' ' + ['t1', 't2', 't3'].map(g => f1(mean(R.map(r => { const a = r.lead[c]?.[d]?.[g]; return a ? yrs(a.cap, a.pr) : NaN; })))).join(' / '), 26)).join(''));
const GG = [...G, 'deposits', 'agriculture', 'logging+rubber', 'infra+power', 'other'];
console.log('\n3. CONSTRUCTION POINTS ADDED (net of downsizing), % of the decade, runs\' mean; last column = thousand points'); console.log(pad('decade'), GG.map(g => pad(g, 15)).join(''), pad('total k'));
for (const d of DEC) { const tot = r => Object.values(r.pts[d] || {}).reduce((a, b) => a + b.p, 0); console.log(pad(d), GG.map(g => pad(f1(100 * mean(R.map(r => (r.pts[d]?.[g]?.p || 0) / tot(r)))), 15)).join(''), pad((mean(R.map(tot)) / 1000).toFixed(0))); }
