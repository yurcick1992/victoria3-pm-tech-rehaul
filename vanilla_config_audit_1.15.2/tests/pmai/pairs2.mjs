// Pooled paired reading of defines-probe continuations over several sessions: for each save, each arm's legs against the c_van leg of
// the same save and year. Where an arm's active method differs (same building id), both are judged on the c_van leg's options:
// per level after wages; per worker in labour-short states (<10% free labour). Segments: all, vanilla / mod, labour-short / not, each save.
//   node pairs2.mjs <session>:<label> [<session>:<label> ...] [--max-year-offset N]
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
const ROOT = 'C:/claude-code/victoria 3 PM and tech rehaul';
const L = await import('file:///' + encodeURI(ROOT + '/tools/testbed/ledger/lib_sumidx.mjs'));
const PAIRS = process.argv.slice(2).filter(a => a.includes(':'));
const mo = process.argv.indexOf('--max-year-offset'); const MAXOFF = mo > 0 ? +process.argv[mo + 1] : 99;
const legs = [];
for (const sl of PAIRS) {
  const [SESS, LABEL] = sl.split(':'); const sd = join(L.SESSIONS, SESS); const sched = JSON.parse(readFileSync(join(sd, 'schedule.json'), 'utf8'));
  for (const rd of readdirSync(sd).filter(x => /^run\d+_/.test(x)).sort()) {
    const i = +/^run(\d+)_/.exec(rd)[1]; const r = sched.runs[i - 1]; if (!r) continue;
    legs.push({ rd, sd, LABEL, setup: rd.replace(/^run\d+_/, ''), save: r._save || ('S' + (r.continue_save || '').split('__')[2]), start: +String(r.continue_save || '').split('__')[2]?.slice(0, 4) });
  }
}
const pt = o => o.vout - o.vin - o.W, ppw = o => o.E > 0 ? pt(o) / o.E : pt(o);
const cache = new Map();
const load = (l, y) => { const f = `obs_${l.LABEL}_${l.rd}_${y}.jsonl`; if (!existsSync(f)) return null; if (cache.has(f)) return cache.get(f); const M = new Map();
  for (const line of readFileSync(f, 'utf8').split('\n')) { if (!line) continue; const x = JSON.parse(line); M.set(x.id + '|' + x.g, x); } cache.set(f, M); return M; };
const labC = new Map();
const lab = (l, y) => { const k = l.sd + l.rd + y; if (labC.has(k)) return labC.get(k); const idx = L.indexRun(join(l.sd, l.rd)); const p = idx[`${y}.1.1`]; const m = {};
  if (p) { const s = L.readSum(p); for (const [t, c] of Object.entries(s.countries)) { const w = Object.values(c.workforce_by_profession || {}).reduce((a, b) => a + b, 0); if (w) m[t] = ((c.workforce_by_profession?.peasants || 0) + (+c.pop_statistics?.population_unemployed_workforce || 0)) / w; } }
  labC.set(k, m); return m; };
const bySave = {}; for (const l of legs) (bySave[l.save] ??= []).push(l);
const A = {}; const add = (seg, arm, f) => { const a = ((A[seg] ??= {})[arm] ??= {}); f(a); };
for (const [save, ls] of Object.entries(bySave)) {
  const nyr = l => Object.keys(L.indexRun(join(l.sd, l.rd))).length; const vans = ls.filter(l => new RegExp("(^|_)(" + (process.env.CTRL || "c_van") + ")$").test(l.setup) && nyr(l) > 1); if (!vans.length) continue; const van = vans[0];
  const years = Object.keys(L.indexRun(join(van.sd, van.rd))).filter(d => /\.1\.1$/.test(d)).map(d => +d.split('.')[0]).sort((a, b) => a - b).slice(1).filter(y => y - van.start <= MAXOFF);
  for (const l of ls) {
    if (l === van || Object.keys(L.indexRun(join(l.sd, l.rd))).length < 2) continue; const arm = l.setup.replace(/^m_/, '') + (vans.includes(l) ? '(repeat)' : '');
    for (const y of years) {
      const V = load(van, y), X = load(l, y); if (!V || !X) continue; const fr = lab(van, y);
      for (const [k, xv] of V) {
        const xa = X.get(k); if (!xa) continue; const cv = xv.o.find(o => o.cur), ca = xa.o.find(o => o.cur);
        const base = ['all', /^[MC]/.test(save) ? 'mod' : 'vanilla', 'save ' + save];
        if (xv.sel === 'most_productive') { for (const s of base) add(s, arm, a => { a.mpN = (a.mpN || 0) + 1; if (cv.pm !== ca.pm) a.mpDiff = (a.mpDiff || 0) + 1; }); continue; }
        if (!xv.o.some(o => o.vout > 0 || o.vin > 0)) continue; if (process.env.EXCL && new RegExp(process.env.EXCL).test(xv.g)) continue; if (process.env.ONLY && !new RegExp(process.env.ONLY).test(xv.g)) continue;
        const short = (fr[xv.tag] ?? 0.5) < 0.1; const segs = [...base, 'all | ' + (short ? 'labour-short' : 'not short'), (/^[MC]/.test(save) ? 'mod' : 'vanilla') + ' | ' + (short ? 'labour-short' : 'not short')];
        for (const s of segs) add(s, arm, a => { a.n = (a.n || 0) + 1; });
        if (cv.pm === ca.pm) continue; const alt = xv.o.find(o => o.pm === ca.pm); if (!alt) continue;
        const rev = Math.max(cv.vout, 1) * xv.lv, dL = (pt(alt) - pt(cv)) * xv.lv, dW = (ppw(alt) - ppw(cv)) * cv.E * xv.lv;
        for (const s of segs) add(s, arm, a => { a.diff = (a.diff || 0) + 1; a.rev = (a.rev || 0) + rev; a.dL = (a.dL || 0) + dL; a.dW = (a.dW || 0) + dW;
          if (pt(alt) > pt(cv) + 0.02 * cv.vout) a.bL = (a.bL || 0) + 1; if (pt(alt) < pt(cv) - 0.02 * cv.vout) a.wL = (a.wL || 0) + 1;
          if (ppw(alt) > ppw(cv)) a.bW = (a.bW || 0) + 1; if (pt(alt) < pt(cv) - 0.2 * cv.vout) a.terr = (a.terr || 0) + 1; if (alt.E < cv.E) a.sav = (a.sav || 0) + 1; });
      }
    }
  }
}
const p = (v, n) => n ? (100 * (v || 0) / n).toFixed(1).padStart(6) : '     -';
console.log(`Pooled over ${PAIRS.join(', ')}; ${Object.keys(bySave).length} saves${MAXOFF < 99 ? `; years up to start + ${MAXOFF}` : ''}. Against c_van (same save, same year): differ = groups on another method; better/worse per level by >2% of revenue; terrible = worse by >20%; better per worker; saves labour; Δ = arm minus c_van, % of revenue (per level, per worker); most_productive groups that differ.`);
const order = s => s === 'all' ? 0 : s.startsWith('all |') ? 1 : s === 'vanilla' || s === 'mod' ? 2 : s.includes(' | ') ? 3 : 4;
for (const seg of Object.keys(A).sort((a, b) => order(a) - order(b) || a.localeCompare(b))) {
  console.log(`\n== ${seg}`); console.log('arm'.padEnd(16) + ' groups  differ  better  worse  terrible  better/worker  saves-lab  Δ/level  Δ/worker | most_productive differ');
  for (const [arm, a] of Object.entries(A[seg]).sort()) console.log(arm.padEnd(16) + String(a.n || 0).padStart(7) + p(a.diff, a.n).padStart(8) + p(a.bL, a.diff).padStart(8) + p(a.wL, a.diff).padStart(7) + p(a.terr, a.diff).padStart(10) + p(a.bW, a.diff).padStart(15) + p(a.sav, a.diff).padStart(11) + (a.rev ? (100 * a.dL / a.rev).toFixed(2) : '-').padStart(9) + (a.rev ? (100 * a.dW / a.rev).toFixed(2) : '-').padStart(10) + ' |' + p(a.mpDiff, a.mpN).padStart(10));
}
