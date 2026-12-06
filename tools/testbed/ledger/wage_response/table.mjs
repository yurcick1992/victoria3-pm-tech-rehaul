// One row per arm, both saves: the target group's response at +OFF months, precision, wages, back-and-forth, radicals (2026-12-06, F323).
//   OFF=24 node table.mjs --p1906 <parent> --p1916 <parent> <arm>=<ext dir 1906>,<ext dir 1916> ...   (the first arm is the control)
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { load, isPrivate, row, stateClass, med } from './lib.mjs';
const args = process.argv.slice(2);
const opt = k => args[args.indexOf(k) + 1];
const parents = [load(opt('--p1906')), load(opt('--p1916'))];
const OFF = +(process.env.OFF || 24);
const arms = args.filter(a => a.includes('=') && !a.startsWith('--')).map(a => { const [k, v] = a.split('='); return [k, v.split(',')]; });
const mi = d => { const [y, m] = d.split('.').map(Number); return y * 12 + m - 1; };
const fileAt = (dir, P0, k) => { for (const f of readdirSync(dir).filter(f => f.startsWith('d_'))) if (mi(f.slice(2, -8)) - P0 === k) return join(dir, f); return null; };
const SC = ['scarce', 'tight'];
const res = {};
for (const [si, parent] of parents.entries()) {
  const P0 = mi(parent.date), sc = stateClass(parent);
  const base = [...parent.b].map(row).filter(x => isPrivate(x.type, x.sales) && x.levels >= 1 && x.rate > 0);
  const T = base.filter(x => x.pays && x.f >= 0.5 && x.f < 0.95 && x.margin >= 0.10 && SC.includes(sc[x.state]));
  const Tst = T.reduce((s, x) => s + x.staffing, 0);
  for (const [arm, dirs] of arms) {
    const dir = dirs[si]; if (!dir) continue;
    const f = fileAt(dir, P0, OFF); if (!f) { (res[arm] ??= [])[si] = null; continue; }
    const d = load(f); const B = new Map(d.b.map(r => { const y = row(r); return [y.id, y]; }));
    let up = 0, gain = 0; for (const x of T) { const y = B.get(x.id); if (!y) { gain -= x.staffing; continue; } if (y.rate / x.rate >= 1.05) up++; gain += y.staffing - x.staffing; }
    let raised = 0, good = 0, full = 0; for (const x of base) { if (!SC.includes(sc[x.state])) continue; const y = B.get(x.id); if (!y || y.rate / x.rate < 1.05) continue; raised++; if (x.f >= 0.95) full++; else if (x.pays) good++; }
    let ws = 0, wl = 0, st = 0; for (const y of B.values()) { if (!isPrivate(y.type, y.sales) || sc[y.state] !== 'scarce') continue; ws += y.rate * y.staffing; wl += y.staffing; }
    st = wl;
    // back-and-forth: monthly saves 1..12
    let n3 = 0, nb = 0;
    const ms = []; for (let k = 1; k <= 12; k++) { const g = fileAt(dir, P0, k); if (g) ms.push(new Map(load(g).b.map(r => [r[0], r[5]]))); }
    if (ms.length >= 10) for (const x of base) { if (x.margin >= 0.10) continue; const r = [x.rate, ...ms.map(m => m.get(x.id))]; if (r.some(v => !v)) continue; let last = 0, rev = 0; for (let k = 1; k < r.length; k++) { const q = r[k] / r[k - 1] - 1; const s = q > 0.005 ? 1 : q < -0.005 ? -1 : 0; if (s && last && s !== last) rev++; if (s) last = s; } nb++; if (rev >= 3) n3++; }
    let rad = 0, size = 0, half = 0; for (const v of Object.values(d.bp)) { rad += v[1]; size += v[5]; half += v[6]; } for (const v of Object.values(d.sp)) { rad += v[1]; size += v[2]; half += v[3]; }
    (res[arm] ??= [])[si] = { n: T.length, Tst, up: up / T.length, gain, prec: good / raised, full: full / raised, raised, wage: ws / wl, st, bf: nb ? n3 / nb : NaN, rad: rad / size, half: half / size };
  }
}
const c = res[arms[0][0]];
const f1 = v => (v * 100).toFixed(0) + '%';
console.log(`+${OFF} months; T = understaffed 50-95% where a 10% raise pays, margin >= .10, scarce/tight states (1906: n ${c[0]?.n}, ${c[0]?.Tst.toFixed(0)} staffed levels; 1916: n ${c[1]?.n}, ${c[1]?.Tst.toFixed(0)})`);
console.log('arm   T raised (06/16)   T staffing gained, levels (06/16)  vs control   raisers: pays/full (06/16)   scarce wage vs c (06/16)  scarce staffed vs c  back-and-forth <.10 (06/16)  in >half-radical pops (06/16)');
for (const [arm] of arms) { const r = res[arm]; const s = i => r[i] ? r[i] : null;
  const g = i => s(i) ? s(i).gain.toFixed(0) : '-'; const dg = i => s(i) && c[i] ? (s(i).gain - c[i].gain >= 0 ? '+' : '') + (s(i).gain - c[i].gain).toFixed(0) : '-';
  const w = i => s(i) && c[i] ? ((s(i).wage / c[i].wage - 1) * 100).toFixed(1) + '%' : '-';
  const stf = i => s(i) && c[i] ? (s(i).st - c[i].st >= 0 ? '+' : '') + (s(i).st - c[i].st).toFixed(0) : '-';
  console.log(`${arm.padEnd(5)} ${s(0) ? f1(s(0).up) : '-'} / ${s(1) ? f1(s(1).up) : '-'}`.padEnd(25) + `${g(0)} / ${g(1)}`.padEnd(14) + `${dg(0)} / ${dg(1)}`.padEnd(22) + `${s(0) ? f1(s(0).prec) + '/' + f1(s(0).full) : '-'} · ${s(1) ? f1(s(1).prec) + '/' + f1(s(1).full) : '-'}`.padEnd(30) + `${w(0)} / ${w(1)}`.padEnd(26) + `${stf(0)} / ${stf(1)}`.padEnd(21) + `${s(0) ? f1(s(0).bf) : '-'} / ${s(1) ? f1(s(1).bf) : '-'}`.padEnd(29) + `${s(0) ? (100 * s(0).half).toFixed(1) : '-'}% / ${s(1) ? (100 * s(1).half).toFixed(1) : '-'}%`);
}
