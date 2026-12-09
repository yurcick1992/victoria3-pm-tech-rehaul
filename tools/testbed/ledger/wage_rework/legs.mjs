// THE WAGE-REWORK PROBE LEGS (2026-12-09; the user: "plan the wage rework … We need to understand whether we can achieve principal aims").
// Reads continuation legs played from one parent save under different defines or books, each against the matched control leg `c` on the same
// save and the null arms (which change nothing about wages) as the chaos yardstick. Engine probes, never economy data: the legs are read here
// directly, by folder, because the economy readers drop probe runs (L54).
//
// Per leg, at its LAST yearly summary (and the parent's summary at the start date, for the change):
//   · world GDP (Σ displayed GDP); U* of the world, Britain, the USA, Germany (GER, else NGF, else PRU), France; the shortlist's pool ÷ GDP and
//     its hoard above half its GDP (CLAUDE.md §3.2);
//   · manufacturing workers by tier (CLAUDE.md §3.2's T0–T3, the book's manufacturing list, merged rungs split by `pms`), world and shortlist;
//   · OLD IN MARKET: workers on a rung two or more tiers below the best rung staffed (≥ 1 staffed level) in the same industry in the same
//     MARKET (any owner) — the in-market backward-industry idea of §10.121 on one date, not its decade test; and BEHIND: one tier or more below;
//   · the base wage (£ a week per 1,000 employees) of Britain, the USA and Germany;
//   · the industry-output price index at the leg's last market dump (lib_prices.mjs's rules: price ÷ base where both sides trade, the
//     geometric mean over the industry goods in each of the eight instrumented markets, the median over the markets).
//   node tools/testbed/ledger/wage_rework/legs.mjs [--config <book>] --parent <runDir>@<YYYY> --leg <label>=<runDir> [--leg …] [--at <YYYY>] [--json out]
//   --at reads every leg at <YYYY>.1.1 (no price index then: the market dumps are not yearly).
//   a runDir is a path under tools/testbed/sessions (<session>/<runNNN_setup>) or absolute.
import { readdirSync, readFileSync, existsSync, writeFileSync } from 'node:fs';
import { join, dirname, isAbsolute } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { manufacturing } from '../lib_industries.mjs';
import { POOL, MEMBER_FAMILY, seriesOf } from '../lib_markets.mjs';
import { CLASSES, SERIES, BASE } from '../lib_prices.mjs';
const here = dirname(fileURLToPath(import.meta.url));
const REPO = join(here, '..', '..', '..', '..'), SES = join(here, '..', '..', 'sessions');
const args = process.argv.slice(2);
const opt = k => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const LEGS = args.flatMap((a, i) => a === '--leg' ? [args[i + 1]] : []).map(s => { const i = s.indexOf('='); return [s.slice(0, i), s.slice(i + 1)]; });
const PARENT = opt('--parent'); const JSON_OUT = opt('--json');
const AT = opt('--at');   // read every leg at <YYYY>.1.1 instead of at its last summary (a leg that lost its last autosave)
if (!LEGS.length || !PARENT) { console.error('usage: --parent <runDir>@<year> --leg <label>=<runDir> [...] [--config <book>] [--json out]'); process.exit(1); }
const runPath = p => isAbsolute(p) ? p : join(SES, p);
const cfg = JSON.parse(readFileSync(join(REPO, opt('--config') || 'config/mod_config.1.2.d6.json'), 'utf8'));
const TIER = {};
const { kept } = manufacturing(cfg);
for (const [id, ind] of kept) for (const t of ind.tiers || []) TIER[t.key] = { ind: id, era: t.era, pm: t.pm_key, emp: Object.values(t.employment || {}).reduce((a, b) => a + b, 0) * (t.workforce_mult || 1) };
for (const [, ind] of kept) for (const t of ind.tiers || []) if (t.method_of && TIER[t.method_of]) (TIER[t.method_of].methods ||= [{ pm: TIER[t.method_of].pm, era: TIER[t.method_of].era, emp: TIER[t.method_of].emp }]).push({ pm: t.pm_key, era: t.era, emp: TIER[t.key].emp });

const loadSummaries = dir => readdirSync(join(dir, 'save_summaries')).filter(f => f.endsWith('.json.gz') && !f.includes('.partial.')).sort()
  .map(f => join(dir, 'save_summaries', f));
const readJ = f => JSON.parse(gunzipSync(readFileSync(f)).toString('utf8'));
const dateOf = j => String(j.provenance?.date || '');
const ustar = cs => { let s = 0, u = 0, p = 0; for (const c of cs) { const q = c.pop_statistics || {}; s += +q.population_salaried_workforce || 0; u += +q.population_unemployed_workforce || 0; p += (+q.population_subsisting_workforce || 0) * 1e5; } return (s + u + p) > 0 ? (u + p) / (s + u + p) : NaN; };
const famTag = (C, m) => (MEMBER_FAMILY[m] || [m]).find(x => C[x]);
function measure(j, SHORT) {   // SHORT: the owners counted as labour-short (fixed at the parent, so a lever that moves U* does not move the set)
  const C = j.countries || {}; const all = Object.values(C);
  const r = { date: dateOf(j), gdp: 0, poolGdp: 0, poolPool: 0, excess: 0, T: { w: [0, 0, 0, 0], s: [0, 0, 0, 0] }, old2: 0, behind: 0, manuf: 0, U: {}, wage: {} };
  const cells = [];   // [market, industry, era, workers, staffed levels, owner]
  for (const [tag, c] of Object.entries(C)) {
    r.gdp += +c.gdp || 0; const inPool = POOL.includes(tag);
    if (inPool) { r.poolGdp += +c.gdp || 0; r.poolPool += +c.investment_pool || 0; r.excess += Math.max(0, (+c.investment_pool || 0) - 0.5 * (+c.gdp || 0)); }
    for (const [k, b] of Object.entries(c.buildings || {})) { const t = TIER[k]; if (!t || !(b.staffing > 0)) continue;
      const lv = t.methods && b.pms ? t.methods.map(m => +b.pms[m.pm] || 0) : null; const tot = lv ? lv.reduce((x, z) => x + z, 0) : 0;
      const parts = tot > 0 ? t.methods.map((m, i) => ({ era: m.era, st: b.staffing * lv[i] / tot, w: b.staffing * (lv[i] / tot) * m.emp })) : [{ era: t.era, st: b.staffing, w: b.staffing * t.emp }];
      for (const p of parts) { r.T.w[p.era] += p.w; if (inPool) r.T.s[p.era] += p.w; cells.push([c.market, t.ind, p.era, p.w, p.st, tag]); } }
  }
  const best = {}; for (const [m, ind, era, , st] of cells) if (st >= 1) { const k = m + '|' + ind; best[k] = Math.max(best[k] ?? -1, era); }
  const ownU = {}; for (const [tag, c] of Object.entries(C)) ownU[tag] = ustar([c]); r.shortSet = SHORT || new Set(Object.keys(ownU).filter(t => ownU[t] < 0.10));
  r.old2Short = 0; r.manufShort = 0;   // in countries whose own U* is under 10%: where labour is short and a wage can bid for it
  for (const [m, ind, era, w, , own] of cells) { r.manuf += w; const sh = r.shortSet.has(own); if (sh) r.manufShort += w;
    const b = best[m + '|' + ind]; if (b == null) continue; if (era <= b - 2) { r.old2 += w; if (sh) r.old2Short += w; } if (era <= b - 1) r.behind += w; }
  r.U.world = ustar(all);
  for (const m of ['GBR', 'USA', 'GER', 'FRA']) { const t = famTag(C, m); r.U[m] = t ? ustar([C[t]]) : NaN; r.wage[m] = t ? (+C[t].base_wage || NaN) / 10 : NaN; }
  r.H = r.poolGdp > 0 ? r.poolPool / r.poolGdp : NaN; r.hoard = r.poolGdp > 0 ? r.excess / r.poolGdp : NaN;
  return r;
}
function industryPrice(dir) {   // at the leg's last market dump
  const f = join(dir, 'markets.tsv'); if (!existsSync(f)) return { date: '-', idx: NaN };
  const rows = readFileSync(f, 'utf8').split(/\r?\n/).map(l => l.split('\t')).filter(c => c.length >= 8 && c[0] !== 'run');
  const dates = [...new Set(rows.map(c => c[1]))]; const key = d => d.split('.').map(Number).reduce((a, x, i) => a + x * [1, 1 / 13, 1 / 400][i], 0);
  const last = dates.sort((a, b) => key(a) - key(b)).pop(); const P = {};
  for (const c of rows) { if (c[1] !== last) continue; const ser = seriesOf(c[2]); if (!SERIES.includes(ser)) continue; const g = c[4], buy = +c[5], sell = +c[6], p = +c[7];
    if (!BASE[g] || !(p > 0) || !(buy > 0.5 && sell > 0.5)) continue; (P[ser] ||= {})[g] = p / BASE[g]; }
  const gm = a => { const s = a.filter(x => Number.isFinite(x) && x > 0); return s.length ? Math.exp(s.reduce((x, y) => x + Math.log(y), 0) / s.length) : NaN; };
  const per = SERIES.map(s => gm(CLASSES.industry.goods.map(g => P[s]?.[g]))).filter(Number.isFinite).sort((a, b) => a - b);
  return { date: last, idx: per.length ? (per.length % 2 ? per[per.length >> 1] : (per[per.length / 2 - 1] + per[per.length / 2]) / 2) : NaN };
}
const [pdir, pyear] = PARENT.split('@');
const pfile = loadSummaries(runPath(pdir)).find(f => dateOf(readJ(f)).startsWith(pyear + '.1.1'));
if (!pfile) throw new Error(`parent: no summary at ${pyear}.1.1 in ${pdir}`);
const P0 = measure(readJ(pfile));   // the labour-short set: owners under 10% U* at the parent
const out = { parent: { ...P0, price: NaN } };
for (const [label, d] of LEGS) { const dir = runPath(d); const fs = loadSummaries(dir); if (!fs.length) { console.log(`${label}: no summaries in ${dir}`); continue; }
  const pick = AT ? fs.find(f => dateOf(readJ(f)).startsWith(AT + '.1.1')) : fs[fs.length - 1];
  if (!pick) { console.log(`${label}: no summary at ${AT}.1.1 in ${dir}`); continue; }
  out[label] = { ...measure(readJ(pick), P0.shortSet), ...{ price: AT ? NaN : industryPrice(dir).idx, priceDate: AT ? '-' : industryPrice(dir).date } }; }
const k = n => Number.isFinite(n) ? (n >= 1e6 ? (n / 1e6).toFixed(2) + 'M' : (n / 1e3).toFixed(0) + 'k') : '–';
const pc = v => Number.isFinite(v) ? (100 * v).toFixed(1) + '%' : '–';
const rel = (a, b) => Number.isFinite(a) && Number.isFinite(b) && b ? ((a / b - 1) * 100).toFixed(1).replace(/^(?!-)/, '+') + '%' : '–';
const C0 = out.c;
console.log(`parent ${P0.date}; legs end: ${LEGS.map(([l]) => `${l} ${out[l]?.date}`).join(', ')}; "vs c" = the leg against the control leg c`);
console.log('leg       end        GDP     vs c  | U* world  GBR    USA    GER    FRA  | pool/GDP hoard | T0     T1     T2     T3   T3 share | old2 in-mkt  vs c   behind  vs c | wage GBR USA GER | ind.price vs c');
for (const [l, r] of Object.entries(out)) {
  const T = r.T.w, tot = T.reduce((a, b) => a + b, 0);
  console.log(`${l.padEnd(9)} ${r.date.padEnd(10)} ${('£' + (r.gdp / 1e9).toFixed(2) + 'bn').padStart(8)} ${(C0 && l !== 'c' && l !== 'parent' ? rel(r.gdp, C0.gdp) : '').padStart(6)} | ${pc(r.U.world).padStart(6)} ${pc(r.U.GBR).padStart(6)} ${pc(r.U.USA).padStart(6)} ${pc(r.U.GER).padStart(6)} ${pc(r.U.FRA).padStart(6)} | ${r.H.toFixed(2).padStart(5)} ${r.hoard.toFixed(2).padStart(5)} | ${T.map(x => k(x).padStart(6)).join(' ')} ${pc(T[3] / tot).padStart(6)} | ${k(r.old2).padStart(8)} ${(C0 && l !== 'c' && l !== 'parent' ? rel(r.old2, C0.old2) : '').padStart(7)} ${k(r.behind).padStart(7)} ${(C0 && l !== 'c' && l !== 'parent' ? rel(r.behind, C0.behind) : '').padStart(7)} | ${['GBR', 'USA', 'GER'].map(m => (Number.isFinite(r.wage[m]) ? r.wage[m].toFixed(0) : '–').padStart(4)).join(' ')} | ${Number.isFinite(r.price) ? r.price.toFixed(3) : '  –  '} ${(C0 && l !== 'c' && l !== 'parent' ? rel(r.price, C0.price) : '').padStart(6)}`);
}
console.log('\nold in market by the owner\'s own U* (under 10% = labour short): old2 there of its manufacturing workers, and elsewhere');
for (const [l, r] of Object.entries(out)) console.log(`${l.padEnd(9)} short: ${k(r.old2Short).padStart(7)} of ${k(r.manufShort).padStart(7)} (${pc(r.old2Short / r.manufShort)})   elsewhere: ${k(r.old2 - r.old2Short).padStart(7)} of ${k(r.manuf - r.manufShort).padStart(7)} (${pc((r.old2 - r.old2Short) / (r.manuf - r.manufShort))})   ${C0 && l !== 'c' && l !== 'parent' ? 'short vs c ' + rel(r.old2Short, C0.old2Short) + ', elsewhere vs c ' + rel(r.old2 - r.old2Short, C0.old2 - C0.old2Short) : ''}`);
console.log('\nshortlist manufacturing workers by tier (T0 T1 T2 T3):');
for (const [l, r] of Object.entries(out)) console.log(`${l.padEnd(9)} ${r.T.s.map(x => k(x).padStart(7)).join(' ')}   vs c: ${C0 && l !== 'c' && l !== 'parent' ? r.T.s.map((x, i) => rel(x, C0.T.s[i]).padStart(7)).join(' ') : ''}`);
if (JSON_OUT) writeFileSync(JSON_OUT, JSON.stringify(out, null, 1));
