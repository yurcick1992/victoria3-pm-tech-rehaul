// Full buildings that raise: still full the month before (an immediate raise) or after losing workers (a chain reaction)? (2026-12-06, F323 addendum)
//   node fullraise.mjs <parent.json.gz> <label>=<ext run dir> ...   (monthly extracts, months 1-12; scarce and tight states at the parent)
import { readdirSync } from 'node:fs'; import { join } from 'node:path';
import { load, isPrivate, row, stateClass, med } from './lib.mjs';
const [pf, ...legs] = process.argv.slice(2); const parent = load(pf); const sc = stateClass(parent);
const mi = d => { const [y, m] = d.split('.').map(Number); return y * 12 + m - 1; }; const P0 = mi(parent.date);
const base = new Map(); for (const r of parent.b) { const x = row(r); if (isPrivate(x.type, x.sales) && x.levels >= 1 && x.rate > 0 && ['scarce','tight'].includes(sc[x.state])) base.set(x.id, x); }
for (const a of legs) { const [lab, dir] = a.split('=');
  const ms = []; for (const f of readdirSync(dir).filter(f => f.startsWith('d_'))) { const k = mi(f.slice(2, -8)) - P0; if (k >= 1 && k <= 12) ms[k] = new Map(load(join(dir, f)).b.map(r => { const y = row(r); return [y.id, y]; })); }
  const M0 = new Map([...base].map(([i, x]) => [i, x]));
  // per building: first month whose rate is >= 1% above the month before; classify by the fraction and margin the month before
  const C = { full: { n: 0, raise: 0, m1: 0, stillFull: 0, mid: 0, below80: 0, firstM: [], stateShare: [] }, under: { n: 0, raise: 0, m1: 0, firstM: [] } };
  // state share of buildings that had raised by month k (rate >= 2% above parent)
  const raisedBy = (k, st) => { let n = 0, r = 0; for (const x of base.values()) { if (x.state !== st) continue; const y = ms[k]?.get(x.id); if (!y) continue; n++; if (y.rate >= 1.02 * x.rate) r++; } return n ? r / n : 0; };
  const shareCache = new Map();
  for (const x of base.values()) {
    const g = x.f >= 0.95 ? 'full' : 'under'; const c = C[g]; c.n++;
    let prev = x, k0 = 0;
    for (let k = 1; k <= 12; k++) { const y = ms[k]?.get(x.id); if (!y) break; if (y.rate >= 1.01 * prev.rate) { k0 = k; break; } prev = y; }
    if (!k0) continue; c.raise++; c.firstM.push(k0); if (k0 === 1) c.m1++;
    if (g === 'full') { const pf = prev.f; if (pf >= 0.95) c.stillFull++; else if (pf >= 0.8) c.mid++; else c.below80++;
      if (k0 > 1) { const key = (k0 - 1) + ':' + x.state; if (!shareCache.has(key)) shareCache.set(key, raisedBy(k0 - 1, x.state)); c.stateShare.push(shareCache.get(key)); } }
  }
  const f = C.full, u = C.under;
  console.log(`${lab.padEnd(4)} full@parent ${f.n}: raised >=1% in yr1 ${f.raise} (${(100*f.raise/f.n).toFixed(0)}%), in month 1 ${f.m1}, median first month ${med(f.firstM)}; the month before the raise: still >=.95 ${f.stillFull}, .80-.95 ${f.mid}, <.80 ${f.below80}; median share of its state's buildings already raised ${(100*med(f.stateShare)).toFixed(0)}%`
    + `\n     under@parent ${u.n}: raised ${u.raise} (${(100*u.raise/u.n).toFixed(0)}%), month 1 ${u.m1}, median first month ${med(u.firstM)}`);
}
