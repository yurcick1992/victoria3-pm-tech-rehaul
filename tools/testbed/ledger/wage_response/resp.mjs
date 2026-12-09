// Wage response by building: does a building that would gain from a raise raise its wage, and does it then get workers?
//   node resp.mjs --parent <parent.json.gz> <label>=<ext run dir> ...      (the first label is the control)
// Population: private producing buildings at the parent (levels >= 1), classed by state free labour and by the user's rule
// (empty / staffed) x (VA / wages - 1 - 0.10) > 0.10 ("pays"). Joined by building id at +6 / +12 / +24 months.
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { load, isPrivate, row, stateClass, med, pct } from './lib.mjs';
const args = process.argv.slice(2);
const parent = load(args[args.indexOf('--parent') + 1]);
const legs = args.filter(a => a.includes('=')).map(a => a.split('='));
const mi = d => { const [y, m] = d.split('.').map(Number); return y * 12 + m - 1; };
const P0 = mi(parent.date);
const sc = stateClass(parent);
const base = new Map();
for (const r of parent.b) { const x = row(r); if (isPrivate(x.type, x.sales) && x.levels >= 1 && x.rate > 0) base.set(x.id, x); }
const band = f => f < 0.5 ? 'f<.50' : f < 0.8 ? '.50-.80' : f < 0.95 ? '.80-.95' : 'full';
const tagOfState = s => parent.countries[parent.stateCountry[s]];
const OFFS = (process.env.OFFS || "6,12,24").split(",").map(Number);
function series(dir) {
  const m = new Map();
  for (const f of readdirSync(dir).filter(f => f.startsWith('d_'))) { const d = f.slice(2, -8); m.set(mi(d) - P0, join(dir, f)); }
  return m;
}
const legData = legs.map(([lab, dir]) => ({ lab, ser: series(dir) }));
const cache = new Map();
const at = (leg, k) => { const f = leg.ser.get(k); if (!f) return null; if (!cache.has(f)) { const d = load(f); cache.set(f, { d, b: new Map(d.b.map(r => [r[0], row(r)])) }); } return cache.get(f); };

console.log(`parent ${parent.date}: ${base.size} private producing buildings; legs: ${legData.map(l => l.lab + '[' + [...l.ser.keys()].sort((a, b) => a - b).join(',') + ']').join(' ')}`);

// 1. the target groups at +12 and +24
const groups = {
  'T  pays, .50-.95, margin>=.10, scarce/tight': x => x.pays && x.f >= 0.5 && x.f < 0.95 && x.margin >= 0.10 && ['scarce', 'tight'].includes(sc[x.state]),
  'T2 pays, .50-.95, margin>=.10, plentiful':   x => x.pays && x.f >= 0.5 && x.f < 0.95 && x.margin >= 0.10 && sc[x.state] === 'plentiful',
  'L  pays, f<.50, scarce/tight':               x => x.pays && x.f < 0.5 && ['scarce', 'tight'].includes(sc[x.state]),
  'N  under, raise does NOT pay, scarce/tight': x => !x.pays && x.f < 0.95 && ['scarce', 'tight'].includes(sc[x.state]),
  'F  full (>=.95), scarce/tight':              x => x.f >= 0.95 && ['scarce', 'tight'].includes(sc[x.state]),
  'F2 full (>=.95), plentiful':                 x => x.f >= 0.95 && sc[x.state] === 'plentiful',
};
for (const off of OFFS) {
  console.log(`\n== +${off} months: per group, rate up >=5% / down >=5%, median rate ratio, staffing gained (levels, sum), mean fraction change, gone`);
  for (const [g, fn] of Object.entries(groups)) {
    const ids = [...base.values()].filter(fn);
    const lv0 = ids.reduce((s, x) => s + x.staffing, 0);
    console.log(`  ${g}: n ${ids.length}, staffed levels ${lv0.toFixed(0)}`);
    for (const leg of legData) {
      const s = at(leg, off); if (!s) { console.log(`    ${leg.lab.padEnd(4)} (no save)`); continue; }
      let up = 0, dn = 0, gone = 0, dSt = 0, dF = 0, n = 0; const rr = [];
      let upGain = 0, upN = 0, flatGain = 0, flatN = 0;
      for (const x of ids) { const y = s.b.get(x.id); if (!y) { gone++; dSt -= x.staffing; continue; }
        const q = y.rate / x.rate; rr.push(q); n++; if (q >= 1.05) up++; else if (q <= 0.95) dn++;
        const g = y.staffing - x.staffing; dSt += g; dF += (y.levels ? y.staffing / y.levels : 0) - x.f;
        if (q >= 1.05) { upGain += g; upN++; } else { flatGain += g; flatN++; } }
      console.log(`    ${leg.lab.padEnd(4)} up ${pct(up, n).padStart(6)} down ${pct(dn, n).padStart(6)}  rate x${med(rr).toFixed(3)}  staffing ${dSt >= 0 ? '+' : ''}${dSt.toFixed(1)} lv  dF ${(100 * dF / Math.max(n, 1)).toFixed(1)} pts  gone ${gone}  | raised: +${(upGain / Math.max(upN, 1)).toFixed(2)} lv each (${upN}), others ${(flatGain / Math.max(flatN, 1)).toFixed(2)} (${flatN})`);
    }
  }
}

// 1b. precision: of the buildings in scarce / tight states that raised >= 5% by +12, which share were understaffed where a raise pays
console.log(`\n== precision at +12 months, scarce/tight states: buildings that raised >= 5%, by what they were at the parent`);
for (const leg of legData) {
  const s = at(leg, 12); if (!s) continue; const k = { pays_under: 0, under_nopay: 0, full: 0 }; let n = 0;
  for (const x of base.values()) { if (!['scarce', 'tight'].includes(sc[x.state])) continue; const y = s.b.get(x.id); if (!y || y.rate / x.rate < 1.05) continue; n++;
    if (x.f >= 0.95) k.full++; else if (x.pays) k.pays_under++; else k.under_nopay++; }
  console.log(`  ${leg.lab.padEnd(4)} raised ${n}: understaffed where a raise pays ${pct(k.pays_under, n)} · understaffed, does not pay ${pct(k.under_nopay, n)} · full ${pct(k.full, n)}`);
}

// 1c. the user's rule (2026-12-09): (1) a building short of labour in a state with no free labour left raises its wage; (2) unless the
// raise makes it unprofitable. Rule 1 = the share of understaffed buildings (f < .95) that raised >= 5%, by the state's class at the
// parent (plentiful should stay near the control); rule 2 = of the buildings that raised >= 5%, the share with profit < 0 at that save,
// beside the same share among the understaffed that did not raise.
for (const off of OFFS) {
  console.log(`\n== the user's rule at +${off} months: understaffed (f<.95) that raised >=5% by state class · of raisers, share now loss-making (non-raisers beside)`);
  for (const leg of legData) {
    const s = at(leg, off); if (!s) continue;
    const C = {}; let rN = 0, rL = 0, nN = 0, nL = 0;
    for (const x of base.values()) { if (x.f >= 0.95) continue; const c = sc[x.state] || 'none'; const y = s.b.get(x.id); if (!y) continue;
      const a = C[c] ??= [0, 0]; a[0]++; const up = y.rate / x.rate >= 1.05; if (up) a[1]++;
      if (up) { rN++; if (y.profit < 0) rL++; } else { nN++; if (y.profit < 0) nL++; } }
    console.log(`  ${leg.lab.padEnd(6)} ` + ['scarce', 'tight', 'plentiful'].map(c => { const a = C[c] || [0, 0]; return `${c} ${pct(a[1], a[0])} of ${a[0]}`; }).join(' · ')
      + `  | raisers loss-making ${pct(rL, rN)} of ${rN} · non-raisers ${pct(nL, nN)} of ${nN}`);
  }
}

// 2. economy-wide: private staffed levels, wage level, free labour, radicals — per class and leaders, at the last common offset
const last = Math.min(...legData.map(l => Math.max(...l.ser.keys())));
console.log(`\n== economy at +${last} months (private producing buildings; wage level = staffing-weighted mean salary_rate)`);
const LEAD = ['GBR', 'USA', 'GER', 'FRA', 'RUS', 'JAP'];
for (const leg of legData) {
  const s = at(leg, last); const d = s.d; const scl = stateClass(d);
  const C = {}; let W = 0, S = 0;
  for (const y of s.b.values()) { if (!isPrivate(y.type, y.sales)) continue; const c = sc[y.state] || 'none'; const a = C[c] ??= [0, 0, 0, 0]; a[0] += y.staffing; a[1] += y.rate * y.staffing; a[2] += y.levels; a[3] += y.va; }
  const ustar = {}; for (const [st, [wf, fr]] of Object.entries(d.states)) { const t = d.countries[d.stateCountry[st]]; if (!LEAD.includes(t)) continue; const a = ustar[t] ??= [0, 0]; a[0] += wf; a[1] += fr; }
  // composition: staffed levels of the parent's buildings valued at the parent's value added per staffed level (prices and recipes held)
  const comp = {}; for (const x of base.values()) { const y = s.b.get(x.id); if (!y || !(x.staffing > 0)) continue; const c = sc[x.state] || 'none'; const a = comp[c] ??= [0, 0, 0, 0]; const p = x.va / x.staffing; a[0] += y.staffing * p; a[1] += y.staffing; a[2] += x.staffing * p; a[3] += x.staffing; }
  console.log(`  ${leg.lab.padEnd(4)} composition (VA per staffed level at the parent, staffing-weighted, now vs parent): ` + ['scarce', 'tight', 'plentiful'].map(c => { const a = comp[c]; return a ? `${c} ${(a[0] / a[1]).toFixed(0)} vs ${(a[2] / a[3]).toFixed(0)} (${(100 * (a[0] / a[1] / (a[2] / a[3]) - 1)).toFixed(2)}%)` : ''; }).join(' · '));
  let rad = 0, size = 0, half = 0; for (const v of Object.values(d.bp)) { rad += v[1]; size += v[5]; half += v[6]; } for (const v of Object.values(d.sp)) { rad += v[1]; size += v[2]; half += v[3]; }
  console.log(`  ${leg.lab.padEnd(4)} ` + ['scarce', 'tight', 'plentiful'].map(c => { const a = C[c] || [0, 0, 1, 0]; return `${c} staffed ${a[0].toFixed(0)}/${a[2].toFixed(0)} wage ${(a[1] / a[0]).toFixed(0)} VA ${(a[3] / 1e3).toFixed(0)}k`; }).join(' · ')
    + `\n       free labour ` + LEAD.map(t => `${t} ${ustar[t] ? (100 * ustar[t][1] / ustar[t][0]).toFixed(1) : '-'}%`).join(' ') + `  · radicals ${(100 * rad / size).toFixed(2)}% of people, in >half-radical pops ${(100 * half / size).toFixed(2)}%`);
}

// 3. back-and-forth: monthly reversals of a building's rate in the first 12 months (|step| > 0.5%)
console.log(`\n== back-and-forth, months 1-12: buildings with >= 3 reversals of their monthly rate change (|step| > 0.5%), by margin band at the parent`);
for (const leg of legData) {
  const ms = []; for (let k = 1; k <= 12; k++) { const s = at(leg, k); if (s) ms.push(s); }
  if (ms.length < 6) { console.log(`  ${leg.lab.padEnd(4)} only ${ms.length} monthly saves`); continue; }
  const B = { '<.10': [0, 0], '.10-.20': [0, 0], '>=.20': [0, 0] }; let tot = 0, revs = 0;
  for (const x of base.values()) {
    const r = [x.rate, ...ms.map(s => s.b.get(x.id)?.rate)]; if (r.some(v => !v)) continue;
    let last = 0, rev = 0; for (let k = 1; k < r.length; k++) { const q = r[k] / r[k - 1] - 1; const sg = q > 0.005 ? 1 : q < -0.005 ? -1 : 0; if (sg && last && sg !== last) rev++; if (sg) last = sg; }
    const bnd = x.margin < 0.10 ? '<.10' : x.margin < 0.20 ? '.10-.20' : '>=.20'; B[bnd][0]++; if (rev >= 3) B[bnd][1]++; tot++; revs += rev;
  }
  console.log(`  ${leg.lab.padEnd(4)} mean reversals ${(revs / tot).toFixed(2)}; >=3: ` + Object.entries(B).map(([k, [n, h]]) => `${k} ${pct(h, n)} of ${n}`).join(' · '));
}

// 4. radicals among the workers of the target group and of the buildings they could draw from
console.log(`\n== radicals by workplace group at +${last} months (radical people / people of the group's pops; T and F as above)`);
for (const leg of legData) {
  const d = at(leg, last).d; const out = [];
  for (const [g, fn] of Object.entries(groups)) { let r = 0, z = 0, h = 0; for (const x of base.values()) if (fn(x)) { const v = d.bp[x.id]; if (v) { r += v[1]; z += v[5]; h += v[6]; } } out.push(`${g.split(' ')[0]} ${(100 * r / z).toFixed(1)}%/${(100 * h / z).toFixed(1)}%`); }
  console.log(`  ${leg.lab.padEnd(4)} ` + out.join(' · '));
}
