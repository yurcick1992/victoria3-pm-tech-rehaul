// THE 1836 START STAYS VANILLA — the goal-tier-2 goal of BALANCE_FRAMEWORK §10.146 (CLAUDE.md §1.4, §3.3). Its four measures, in the order of
// what the rule protects (§10.132), each tripping on IMPORTANCE, never on sigma alone (vanilla barely varies at the start: porcelain's world
// output spreads 3% across vanilla runs, so any conversion offset is dozens of sigma). A trip also needs every arm run outside the reference's
// whole range (the "beyond about 3σ" half of "material", §10.146 item 2). SILENT unless something trips; --all prints every check.
//
//   node tools/testbed/ledger/start_fidelity.mjs --arm <label>=<group>[:<setup>] [--arm …] [--ref <group>[:<setup>]] [--all] [--json out.json]
//
//   (a) WORLD GDP at 1837, 1841, 1846: the arm's median outside ±3% / ±4% / ±5% of the reference median (the seeds spread with time).
//       ⚠ Its trips are IGNORED for now (the user, 2026-12-22, §10.170 item 3; start_rulings.json S5): printed as ignored with their size, not counted.
//   (b) NO NEW SHORTAGE IN A MAJOR MARKET, 1836–1845: per market and good, a yearly reading is in shortage when buy orders ≥ 5 units and
//       sell ÷ buy < 0.5 (the engine's GOODS_SHORTAGE_PENALTY_THRESHOLD: the price pinned at 175% and every consumer penalised). NEW = the arm's
//       runs spend a median ≥ half their readings short, the reference's median ≤ a fifth, and the reference's maximum below the arm's median;
//       a ONE-run arm: the run short in ≥ 0.8 of its readings and no reference run in more than 0.1 (vanilla's own runs are short now and then:
//       the hold-out test). Either way the good must hold ≥ 0.5% of the market's buy-order value (buy × price) in the reference (F329's trips
//       0.7–6%; the hold-out's tiny goods 0–0.3%), AND an absolute floor (the user, 2026-12-08, F331 D2): the larger of the arm's and the
//       reference's median buy-order value at BASE prices is at least £1,000 a week (a small market's share says nothing of size: Persia's
//       6.8 clippers a week, £475, were 0.74% of its market; the smallest real trip, Prussian porcelain, ~£2,800). A value, so a unit of a
//       cheap good and of a dear one compare.
//       Source: telemetry's yearly GW lines (`market_goods_wide`, 1 July; logs_live/debug.log[.gz] by the run's token) — every market the feed
//       carries: the eleven tags' and, from 2026-12-07, WIDE_FEED_EXTRA_TAGS' (China first). A run with no GW lines is listed, not counted.
//   (c) EACH GOOD'S COMBINED OUTPUT, 1837–1838: the world's output at base prices (save summaries' top_producers); trips only when the value at
//       stake |arm median − reference median| is at least 1% of the reference's world goods output value, beside the range test.
//   (d) THE 1836 MAP AND POPULATION, at 1837.1.1 (the first summary): states whose owner in EVERY arm run differs from their owner in EVERY
//       reference run, where the reference runs all agree; two such states trip an arm of two runs or more, five a one-run arm (a year of
//       history moves the odd state in a single seed: the hold-out test); world population outside ±2%. The start-conversion linter (L13) holds the map at build time.
// ⚠ Read against vanilla on the SAME game version (F329: against the wrong one, mod 1.1.3 shows four false "new" shortages that vanilla 1.15.3
//   has too). The reader warns when the session labels' game prefix (g1152, g1153 …) differs between arm and reference.
// Thresholds: Claude's proposal of 2026-12-07, calibrated on F329 — the user's to review.
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib'; import readline from 'node:readline';
import { usableRuns, reportDropped, VANILLA_REF } from './lib_runs.mjs';
import { indexRun, readSum, firstOf, med, SESSIONS as SES } from './lib_sumidx.mjs';
import { goodsTable } from './lib_goods.mjs';

const args = process.argv.slice(2);
const all = n => args.flatMap((a, i) => a === n && args[i + 1] ? [args[i + 1]] : []);
const argOf = (n, d) => { const i = args.indexOf(n); return i >= 0 && args[i + 1] ? args[i + 1] : d; };
const SHOW_ALL = args.includes('--all');
const T = { gdp: { 1837: 0.03, 1841: 0.04, 1846: 0.05 }, buyMin: 5, shortRatio: 0.5, armShare: 0.5, refShare: 0.2, marketWeight: 0.005, buyValueMin: 1000,
            one: { armShare: 0.8, refMax: 0.1 }, valueShare: 0.01, pop: 0.02, mapStates: { one: 5, more: 2 } };
const G = goodsTable();

async function gwEarly(runDir) {                               // { "market|good": [[year, buy, sell], …] } for 1836–1845, or null
  const sd = path.join(runDir, 'save_summaries');
  const first = fs.readdirSync(sd).filter(f => f.endsWith('.json.gz') && !f.includes('.partial.')).sort()[0]; if (!first) return null;
  const tok = readSum(path.join(sd, first)).provenance.token; if (!tok) return null;
  let f = path.join(runDir, 'logs_live/debug.log'), stream;
  if (fs.existsSync(f)) stream = fs.createReadStream(f);
  else if (fs.existsSync(f + '.gz')) stream = fs.createReadStream(f + '.gz').pipe(zlib.createGunzip());
  else return null;
  const rl = readline.createInterface({ input: stream, crlfDelay: Infinity });
  const m = {}, seen = new Set(), pre = `V3TB|${tok}|GW|`;
  for await (const line of rl) {
    const i = line.indexOf(pre); if (i < 0) continue;
    const p = line.slice(i).split('|'); const y = +p[3].split('.')[0];
    if (y > 1845) break;
    const k = p[4] + '|' + p[5], key = k + '|' + p[3]; if (seen.has(key)) continue;   // mirror re-copies (L28)
    seen.add(key); (m[k] ??= []).push([y, +p[6], +p[7], +p[8]]);
  }
  rl.close(); stream.destroy();
  return Object.keys(m).length ? m : null;
}
async function profile(rel) {
  const runDir = path.join(SES, rel), idx = indexRun(runDir), p = { run: rel, gdp: {}, out: {}, owners: null, pop: null };
  for (const y of [1837, 1838, 1841, 1846]) {
    const d = firstOf(idx, y); if (!d) continue; const s = readSum(idx[d]);
    p.gdp[y] = Object.entries(s.countries).reduce((a, [, c]) => a + (c.gdp || 0), 0);
    if (y <= 1838) { p.out[y] = {}; for (const [g, v] of Object.entries(s.top_producers || {})) if (G[g]?.cost) p.out[y][g] = v.world * G[g].cost; }
    if (y === 1837) { p.pop = s.world.population; p.owners = Object.fromEntries(Object.values(s.states || {}).map(st => [st.region, st.country])); }
  }
  const gw = await gwEarly(runDir);
  p.short = gw && Object.fromEntries(Object.entries(gw).map(([k, rows]) => {
    const ok = rows.filter(r => r[1] >= T.buyMin); return [k, ok.length ? ok.filter(r => r[2] / r[1] < T.shortRatio).length / ok.length : 0];
  }));
  // each market-good's share of its market's buy-order value (buy × price), the median over the readings — (b)'s materiality
  if (gw) { const mk = {}; for (const [k, rows] of Object.entries(gw)) { const mkt = k.split('|')[0]; for (const r of rows) (mk[mkt] ??= {})[r[0]] = (mk[mkt][r[0]] || 0) + r[1] * r[3]; }
    p.buyVal = Object.fromEntries(Object.entries(gw).map(([k, rows]) => [k, med(rows.map(r => r[1] * (G[k.split('|')[1]]?.cost || 0)))]));
    p.weight = Object.fromEntries(Object.entries(gw).map(([k, rows]) => { const mkt = k.split('|')[0]; return [k, med(rows.map(r => mk[mkt][r[0]] ? r[1] * r[3] / mk[mkt][r[0]] : 0))]; })); }
  return p;
}
const group = spec => { const [g, setup = ''] = spec.split(':'); const r = usableRuns(SES, g, setup); reportDropped(r.dropped); return r.runs; };
const gameOf = runs => [...new Set(runs.map(r => (/_g(\d{4})[-_]/.exec(r) || [])[1] || '?'))];
const fmt = v => Math.abs(v) >= 1e6 ? (v / 1e6).toFixed(1) + 'M' : Math.abs(v) >= 1e3 ? (v / 1e3).toFixed(1) + 'k' : v.toFixed(2);

const refSpec = argOf('--ref', VANILLA_REF), refRuns = group(refSpec), ref = await Promise.all(refRuns.map(profile));
console.log(`reference: ${refRuns.length} run(s) of ${refSpec}`);
const RULINGS = JSON.parse(fs.readFileSync(new URL('./start_rulings.json', import.meta.url), 'utf8')).rulings;
const json = {};
for (const spec of all('--arm')) {
  const [label, g] = spec.includes('=') ? spec.split(/=(.*)/s) : [spec, spec];
  const runs = group(g), arm = await Promise.all(runs.map(profile)), rows = [];
  const ga = gameOf(runs), gr = gameOf(refRuns);
  if (ga.join() !== gr.join()) console.log(`⚠ ${label}: the arm's game prefix ${ga.join('/')} differs from the reference's ${gr.join('/')} — this goal is read on the SAME game version (F329)`);
  const sepLo = (a, r) => Math.max(...a) < Math.min(...r), sepHi = (a, r) => Math.min(...a) > Math.max(...r);
  // (a)
  for (const y of [1837, 1841, 1846]) {
    const a = arm.map(p => p.gdp[y]).filter(Number.isFinite), r = ref.map(p => p.gdp[y]).filter(Number.isFinite); if (!a.length || !r.length) continue;
    const q = med(a) / med(r) - 1, bad = (q < -T.gdp[y] && sepLo(a, r)) || (q > T.gdp[y] && sepHi(a, r));
    rows.push({ m: '(a) world GDP', item: String(y), key: String(y), v: q, bad, txt: `£${fmt(med(a))} against £${fmt(med(r))} (${q >= 0 ? '+' : ''}${(100 * q).toFixed(1)}%, band ±${100 * T.gdp[y]}%; vanilla £${fmt(Math.min(...r))}–${fmt(Math.max(...r))})` });
  }
  // (b)
  const aS = arm.filter(p => p.short), rS = ref.filter(p => p.short);
  const noGw = [...arm, ...ref].filter(p => !p.short).map(p => p.run);
  if (aS.length && rS.length) {
    for (const k of new Set(aS.flatMap(p => Object.keys(p.short)))) {
      const a = aS.map(p => p.short[k] ?? 0), r = rS.map(p => p.short[k] ?? 0), am = med(a);
      const inRef = rS.some(p => k in p.short);
      const w = med(rS.map(p => p.weight?.[k] ?? 0));
      const bv = Math.max(med(aS.map(p => p.buyVal?.[k] ?? 0)), med(rS.map(p => p.buyVal?.[k] ?? 0)));   // the absolute floor, base-priced £ a week
      const bad = inRef && w >= T.marketWeight && bv >= T.buyValueMin && (aS.length >= 2
        ? am >= T.armShare && med(r) <= T.refShare && Math.max(...r) < am
        : am >= T.one.armShare && Math.max(...r) <= T.one.refMax);           // a one-run arm: vanilla (nearly) never short, the run (nearly) always
      if (bad || (SHOW_ALL && am >= T.armShare)) rows.push({ m: '(b) new shortage, 1836–1845', item: k.replace('|', ' — '), key: k, v: am, bad,
        txt: inRef ? `short in ${a.map(x => x.toFixed(1)).join(' ')} of the readings, against vanilla ${r.map(x => x.toFixed(1)).join(' ')}; ${(100 * med(rS.map(p => p.weight?.[k] ?? 0))).toFixed(2)}% of the market's buy-order value in vanilla; buy orders £${Math.round(bv)} a week at base prices` : 'a market the reference\'s feed does not carry (not judged)' });
    }
  }
  // (c)
  for (const y of [1837, 1838]) {
    const tot = med(ref.map(p => Object.values(p.out[y] ?? {}).reduce((s, x) => s + x, 0)));
    for (const g of new Set(ref.flatMap(p => Object.keys(p.out[y] ?? {})))) {
      const a = arm.map(p => p.out[y]?.[g] ?? 0), r = ref.map(p => p.out[y]?.[g] ?? 0), stake = Math.abs(med(a) - med(r));
      const bad = stake >= T.valueShare * tot && (sepLo(a, r) || sepHi(a, r));
      if (bad || (SHOW_ALL && stake >= 0.002 * tot)) rows.push({ m: '(c) a good\'s output', item: `${g} ${y}`, bad,
        txt: `£${fmt(med(a))} against £${fmt(med(r))} a week (at stake ${(100 * stake / tot).toFixed(2)}% of world goods value; line ${100 * T.valueShare}%)` });
    }
  }
  // (d)
  const regions = new Set(ref.flatMap(p => Object.keys(p.owners ?? {})));
  const moved = [...regions].filter(st => { const ao = new Set(arm.map(p => p.owners?.[st])), ro = new Set(ref.map(p => p.owners?.[st])); return ro.size === 1 && [...ao].every(o => !ro.has(o)); });
  rows.push({ m: '(d) the 1836 map', item: 'states owned otherwise in every run', bad: moved.length >= (arm.length >= 2 ? T.mapStates.more : T.mapStates.one), txt: moved.length ? moved.slice(0, 20).join(', ') + (moved.length > 20 ? ` … (${moved.length})` : '') : 'none' });
  { const a = arm.map(p => p.pop).filter(Number.isFinite), r = ref.map(p => p.pop).filter(Number.isFinite);
    if (a.length && r.length) { const q = med(a) / med(r) - 1; rows.push({ m: '(d) world population, 1837', item: '', bad: (q < -T.pop && sepLo(a, r)) || (q > T.pop && sepHi(a, r)), txt: `${fmt(med(a))} against ${fmt(med(r))} (${(100 * q).toFixed(1)}%)` }); } }
  // the user's rulings (start_rulings.json, §10.146): a trip at or under its recorded size is printed as ruled, not counted; over it, it trips again
  const ruled = [];
  for (const r of rows) {
    // kind 'ignored' with no item: every trip of the measure, whatever its size, until the user lifts it
    const I = r.bad && RULINGS.find(q => q.kind === 'ignored' && r.m.startsWith(q.measure) && (q.item == null || q.item === r.key));
    if (I) { r.bad = false; ruled.push(`ignored for now (${I.id}): ${r.m} — ${r.item}: ${r.txt}`); continue; }
    const R = r.bad && RULINGS.find(q => r.m.startsWith(q.measure) && q.item === r.key); if (!R) continue;
    if (r.v <= R.limit + 1e-9) { r.bad = false; ruled.push(`${R.kind} (${R.id}): ${r.m} — ${r.item} at ${r.v.toFixed(3)}, recorded size ${R.limit}`); }
    else r.txt += ` — OVER ITS RULED SIZE (${R.id}, ${R.kind} at ${R.limit})`; }
  const bad = rows.filter(r => r.bad);
  console.log(`\n=== ${label} (n = ${runs.length}): the 1836 start — ${bad.length ? bad.length + ' TRIP(S)' : 'no trip'}${noGw.length ? ` · (b) not read for ${noGw.length} run(s) without GW lines: ${noGw.join(' ')}` : ''}`);
  for (const r of SHOW_ALL ? rows : bad) console.log(`${r.bad ? '✖' : ' '} ${r.m}${r.item ? ' — ' + r.item : ''}: ${r.txt}`);
  for (const x of ruled) console.log('  ' + x);
  json[label] = bad;
}
if (argOf('--json', null)) fs.writeFileSync(argOf('--json'), JSON.stringify(json, null, 1));
