// Do the wage raises pull people into the labour-short states? (2026-12-06, F323 addendum; the user: a raise should "increase migration
// attraction and hopefully pull from other states")
//   node migsum.mjs <parent class extract (extract.mjs)> <parent mig extract (extract_mig.mjs)> <label>=<mig run dir> ...
//   The first leg is the control. States are classed at the parent by free labour (lib.mjs: scarce < 3%, tight 3-10%, plentiful >= 10%).
// Prints, per leg, at the latest date every leg reached:
//   · population of the scarce + tight states (and of the plentiful ones): change since the parent, and against the control;
//   · internal migration into them: the states' weekly immigration - emigration (pop_migration_statistics, this week's and last week's
//     averaged), x 100,000 people, x the weeks between saves, summed over the monthly saves since the parent (an estimate: two weeks of
//     each month observed);
//   · across states (population >= 200,000 at the parent): the state's wage against the control's (%) beside its population against the
//     control's (%): the least-squares slope (population % per wage %) and the correlation, all states and the labour-short ones.
import { readdirSync } from 'node:fs'; import { join } from 'node:path';
import { load, stateClass } from './lib.mjs';
const [pcf, pmf, ...legArgs] = process.argv.slice(2);
const sc = stateClass(load(pcf)); const par = load(pmf).s;
const mi = d => { const [y, m, dd] = d.split('.').map(Number); return y * 12 + m - 1 + (dd > 1 ? 0.5 : 0); }; const P0 = mi(load(pmf).date);
const legs = legArgs.map(a => { const [lab, dir] = a.split('='); const ms = new Map();
  for (const f of readdirSync(dir).filter(f => f.startsWith('d_'))) { const d = load(join(dir, f)); ms.set(mi(d.date) - P0, d); }
  return { lab, ms }; });
const common = [...legs[0].ms.keys()].filter(k => legs.every(l => l.ms.has(k))).sort((a, b) => a - b);
const END = common.at(-1); console.log(`parent ${load(pmf).date}; read at month ${END} (the latest every leg reached); ${legs.length} legs`);
const cls = s => sc[s] === 'scarce' || sc[s] === 'tight' ? 'short' : sc[s] === 'plentiful' ? 'plent' : null;
const sum = (d, c, f) => { let t = 0; for (const [s, a] of Object.entries(d.s)) if (cls(s) === c) t += f(a); return t; };
const parPop = { short: 0, plent: 0 }; for (const [s, a] of Object.entries(par)) { const c = cls(s); if (c) parPop[c] += a[1]; }
const ctl = legs[0];
function migIn(l, c) { // cumulative estimated net internal immigration, people
  let t = 0, prev = 0; for (const k of [...l.ms.keys()].filter(k => k <= END).sort((a, b) => a - b)) {
    const wk = (k - prev) * 52 / 12; prev = k; t += wk * 1e5 * sum(l.ms.get(k), c, a => ((a[3] - a[4]) + (a[5] - a[6])) / 2); } return t; }
function fit(xs, ys) { const n = xs.length, mx = xs.reduce((a, b) => a + b, 0) / n, my = ys.reduce((a, b) => a + b, 0) / n;
  let sxy = 0, sxx = 0, syy = 0; for (let i = 0; i < n; i++) { sxy += (xs[i] - mx) * (ys[i] - my); sxx += (xs[i] - mx) ** 2; syy += (ys[i] - my) ** 2; }
  return { n, b: sxy / sxx, r: sxy / Math.sqrt(sxx * syy) }; }
const fmt = (x, d = 0) => (x >= 0 ? '+' : '') + x.toFixed(d);
const ce = ctl.ms.get(END);
const cMig = { short: migIn(ctl, 'short'), plent: migIn(ctl, 'plent') };
console.log(`labour-short states (scarce + tight at the parent): ${Object.keys(sc).filter(s => cls(s) === 'short').length}, population ${(parPop.short / 1e6).toFixed(1)}M; plentiful ${(parPop.plent / 1e6).toFixed(1)}M`);
console.log('leg  | short: pop since parent | vs control | net internal immigration (est.) | vs control | plentiful: pop vs control | short-state wage vs control | slope pop%/wage% (r), all · short');
for (const l of legs) {
  const e = l.ms.get(END);
  const pS = sum(e, 'short', a => a[1]), pP = sum(e, 'plent', a => a[1]);
  const cS = sum(ce, 'short', a => a[1]), cP = sum(ce, 'plent', a => a[1]);
  const wS = sum(e, 'short', a => a[1] * a[2]) / pS, cwS = sum(ce, 'short', a => a[1] * a[2]) / cS;
  const mS = migIn(l, 'short');
  const xs = [], ys = [], xs2 = [], ys2 = [];
  for (const [s, a] of Object.entries(e.s)) { const c0 = ce.s[s], p0 = par[s]; if (!c0 || !p0 || p0[1] < 2e5 || !cls(s) || !(c0[2] > 0) || !(a[2] > 0)) continue;
    const x = 100 * (a[2] / c0[2] - 1), y = 100 * (a[1] / c0[1] - 1); xs.push(x); ys.push(y); if (cls(s) === 'short') { xs2.push(x); ys2.push(y); } }
  const f1 = l === ctl ? null : fit(xs, ys), f2 = l === ctl ? null : fit(xs2, ys2);
  console.log(`${l.lab.padEnd(4)} | ${fmt(100 * (pS / parPop.short - 1), 2)}% | ${l === ctl ? '—' : fmt(pS - cS) + ' (' + fmt(100 * (pS / cS - 1), 2) + '%)'} | ${fmt(mS)} | ${l === ctl ? '—' : fmt(mS - cMig.short)} | ${l === ctl ? '—' : fmt(pP - cP) + ' (' + fmt(100 * (pP / cP - 1), 2) + '%)'} | ${l === ctl ? '—' : fmt(100 * (wS / cwS - 1), 1) + '%'} | ${f1 ? `${f1.b.toFixed(3)} (${f1.r.toFixed(2)}, n ${f1.n}) · ${f2.b.toFixed(3)} (${f2.r.toFixed(2)}, n ${f2.n})` : '—'}`);
}
