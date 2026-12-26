// DO COUNTRIES THAT START WITH BACKWARD LAWS KEEP THEM? — three readings that do not depend on how many countries a run ends with, and that
// keep a country's own reform apart from a revolution (FINDINGS F380; a player's report, 2026-12-26). From the ordinary yearly save summaries
// (`laws`, v11 on; a country's main record, v12 on); no kept saves, no telemetry but events.tsv for the check line.
//
//   node tools/testbed/ledger/law_reform.mjs --arm <label>=<group>[:<setup>] [--arm …] [--ref <group>[:<setup>] | --no-ref]
//        [--countries TUR,BRZ,…] [--runs] [--json out.json]
//   <group> = a session, a comma list, or <session>/runNNN_<setup> folders (lib_runs). The reference is VANILLA_REF unless given.
//
// THE COHORT is every country with a government of its own (not decentralized) at a run's first summary (1837.1.1 in a century batch), followed
// by its country id through tag changes. Countries formed, released or split off later never enter, so their random number cannot move a figure.
//
// HOW A LAW CHANGED between two yearly summaries:
//   revolution  the country's record was replaced: rebels who win take over the tag with their OWN country id (and a new last_civil_war_date).
//               Also a takeover by another standing country of the same tag (Carlist Spain) and of Qing by the Heavenly Kingdom (TPG).
//   scripted    the same record changed three or more law groups within one year (an event, a journal entry, a regime change).
//   reform      the same record changed one or two groups. ⚠ A SINGLE law set by an event or imposed by another country is in here too: the
//               summaries cannot tell it apart, so `reform` is an upper bound. The pace is therefore also given on independent years alone.
//   The check line compares the id replacements with the event log's CIVILWARWON lines naming a revolt.
//
// THE THREE METRICS
//   1 FATE  per starting law: the share still on it at 1870 / 1900 / 1936, and the share that left by reform, revolution or script. A country LEAVES
//           at its first move to a law of higher `progressiveness` (the game's own score, common/laws) outside the set; a sideways or backward
//           move keeps it on the list and is counted apart (a move WITHIN the set, legacy slavery → slave trade, is no move at all here). An annexed country counts until it disappears (competing risks, Aalen–Johansen, with
//           disappearance as censoring), so still + reform + revolution + scripted = 100%. Two cohorts: independent at the start with at
//           least 1M people (the headline: 260-odd small states otherwise decide it), and all.
//   2 PACE  per law group: first reforms out of a backward law (progressiveness < 0) to one at 0 or above, per 100 country-years spent on it.
//   3 CATCH-UP  the cohort in thirds by its starting score (the mean progressiveness of its laws): the score of the survivors at the start and the
//           end, progressive and regressive reforms per 100 country-years, and the gap between the least and the most progressive third.
// Every figure is computed per run; the median over the runs is printed with the range.
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'; import { fileURLToPath } from 'node:url';
import { usableRuns, reportDropped, VANILLA_REF } from './lib_runs.mjs';
import { indexRun, readSum, firstOf, med, SESSIONS as SES } from './lib_sumidx.mjs';

const GAME = process.env.VIC3_GAME || 'C:/Program Files (x86)/Steam/steamapps/common/Victoria 3/game';
const law = (...names) => names.map(n => 'law_' + n);
const LAWS = [   // [label, group, the starting laws]
  ['serfdom, manorialism', 'land_reform', law('serfdom', 'manorialism')],
  ['traditionalism', 'economic_system', law('traditionalism')],
  ['no schools', 'education_system', law('no_schools')],
  ['autocracy', 'distribution_of_power', law('autocracy', 'bakufu', 'neo_absolutism')],
  ['any slavery', 'slavery', law('debt_slavery', 'slave_trade', 'legacy_slavery', 'colonial_slavery')],
  ['state religion', 'church_and_state', law('state_religion', 'caesaropapism', 'millet_system', 'people_of_the_book')],
  ["no women's rights", 'rights_of_women', law('no_womens_rights', 'women_in_the_fields')],
  ['child labour allowed', 'childrens_rights', law('child_labor_allowed')],
];
const PACE = ['land_reform', 'economic_system', 'education_system', 'taxation', 'army_model', 'distribution_of_power', 'citizenship', 'slavery',
  'church_and_state', 'bureaucracy', 'rights_of_women', 'childrens_rights'];
const YEARS = [1870, 1900, 1936], BIG = 1e6, SCRIPTED = 3;

function readLaws() {   // law key -> { g: group without its prefix, p: progressiveness }
  const D = path.join(GAME, 'common/laws'), out = {};
  for (const f of fs.readdirSync(D).filter(x => x.endsWith('.txt'))) {
    let c = null;
    for (const raw of fs.readFileSync(path.join(D, f), 'utf8').replace(/^\uFEFF/, '').split(/\r?\n/)) {
      const l = raw.replace(/#.*/, ''); let m;
      if ((m = /^(law_\w+)\s*=/.exec(l))) out[c = m[1]] = { g: null, p: 0 };
      else if (c && !out[c].g && (m = /^\s*group\s*=\s*lawgroup_(\w+)/.exec(l))) out[c].g = m[1];
      else if (c && (m = /^\s*progressiveness\s*=\s*(-?\d+)/.exec(l))) out[c].p = +m[1];
    }
  }
  for (const [n, g, keys] of LAWS) for (const k of keys) if (out[k]?.g !== g) throw new Error(`law_reform: ${k} (${n}) is not a law of lawgroup_${g} in this game version`);
  return out;
}

// ---- one run (in a worker): the cohort's lineages, then the three metrics
function readRun(run, countries) {
  const P = readLaws(), p = l => P[l].p, idx = indexRun(path.join(SES, run)), unknown = new Set(), L = [];
  for (let y = 1836; y <= 1940; y++) {
    const d = firstOf(idx, y); if (!d) continue;
    const cs = Object.values(readSum(idx[d]).countries).filter(c => c.country_type !== 'decentralized').map(c => {
      const g = {}; for (const l of c.laws || []) if (P[l]) g[P[l].g] = l; else unknown.add(l);
      const s = c.strata; return { id: c.id, tag: c.tag, main: c.is_main_tag, cw: c.civil_war, lcw: c.last_civil_war_date, ov: !!c.overlord, pop: s ? s.lower + s.middle + s.upper : 0, n: (c.laws || []).length, g };
    });
    L.push({ y, cs });
  }
  if (L.length < 2) throw new Error(`${run}: fewer than two yearly summaries`);
  const gaps = L.slice(1).filter((x, i) => x.y - L[i].y > 1).length;
  const alive = c => c.n > 5 && !c.cw;   // a dead country's record can stay behind with people and no laws
  const byId = L.map(x => new Map(x.cs.map(c => [c.id, c])));
  const main = L.map(x => new Map(x.cs.filter(c => c.main && alive(c)).map(c => [c.tag, c])));

  // the check line: every tag whose main record was replaced by one with a new civil-war date, over ALL countries, against the event log
  let replaced = 0;
  for (let i = 1; i < L.length; i++) for (const [t, c] of main[i]) { const a = main[i - 1].get(t); if (a && a.id !== c.id && a.lcw !== c.lcw) replaced++; }
  let won = null; const ev = path.join(SES, run, 'events.tsv');
  if (fs.existsSync(ev)) won = fs.readFileSync(ev, 'utf8').split(/\r?\n/).map(l => l.split('\t')).filter(f => f[1] === 'CIVILWARWON' && /Revolt|Revolution/.test(f[2])).length;

  const S = L[0].cs.filter(alive).map(c0 => {
    const s = { tag: c0.tag, sub: c0.ov, pop: c0.pop, seq: [{ y: L[0].y, g: c0.g, ov: c0.ov, how: null }], gone: false }; let cur = c0;
    for (let i = 1; i < L.length; i++) {
      let n = byId[i].get(cur.id), rev = false; const m = main[i].get(cur.tag);
      if (!n || !alive(n) || (!n.main && m && m.id !== cur.id)) {
        const rebel = L[i - 1].cs.filter(r => r.cw && r.tag === cur.tag).map(r => byId[i].get(r.id)).find(r => r && alive(r) && r.main);
        const tpg = cur.tag === 'CHI' ? main[i].get('TPG') : null;
        n = rebel || (m && m.id !== cur.id ? m : null) || (tpg && tpg.pop > 0.6 * cur.pop ? tpg : null); rev = true;
      }
      if (!n) { s.gone = true; break; }
      const a = s.seq.at(-1).g, k = Object.keys(n.g).filter(g => a[g] && a[g] !== n.g[g]).length;
      s.seq.push({ y: L[i].y, g: n.g, ov: n.ov, how: rev ? 'rev' : k >= SCRIPTED ? 'scr' : 'ref' }); cur = n;
    }
    return s;
  });

  const lastY = L.at(-1).y, pct = {}, r = { run, n: S.length, gaps, unknown: [...unknown], replaced, won, lastY, fate: {}, pace: {}, countries: {} };
  const leave = (s, g, set) => s.seq.slice(1).find(q => q.g[g] && !set.has(q.g[g]) && p(q.g[g]) > p(s.seq[0].g[g]));
  const incidence = items => {   // items { y, how } — how null = censored (gone, or still on the law at the end)
    let still = 1; const o = { ref: 0, rev: 0, scr: 0 }, at = {};
    for (let y = L[0].y + 1; y <= lastY; y++) {
      const risk = items.filter(x => x.y >= y).length; if (!risk) { if (YEARS.includes(y)) at[y] = still; continue; }
      const d = { ref: 0, rev: 0, scr: 0 }; for (const x of items) if (x.y === y && x.how) d[x.how]++;
      for (const k in d) o[k] += still * d[k] / risk; still *= 1 - (d.ref + d.rev + d.scr) / risk; if (YEARS.includes(y)) at[y] = still;
    }
    return { ...o, still, at };
  };
  for (const [name, g, keys] of LAWS) {
    const set = new Set(keys), all = S.filter(s => set.has(s.seq[0].g[g])); r.fate[name] = {};
    for (const [cohort, list] of [['big', all.filter(s => !s.sub && s.pop >= BIG)], ['all', all]]) {
      let side = 0; const items = list.map(s => { const q = leave(s, g, set); if (!q && s.seq.some(x => x.g[g] && !set.has(x.g[g]))) side++; return { y: (q || s.seq.at(-1)).y, how: q ? q.how : null }; });
      r.fate[name][cohort] = { n: list.length, side, ...incidence(items) };
    }
    for (const t of countries) { const s = all.find(x => x.tag === t); if (!s) continue; const q = leave(s, g, set); (r.countries[t] ??= {})[name] = q ? (q.how === 'ref' ? '' : q.how + ' ') + q.y : s.gone ? 'gone ' + (s.seq.at(-1).y + 1) : 'STAYS'; }
  }
  for (const g of PACE) {
    let cy = 0, ex = 0, cyI = 0, exI = 0, n = 0;
    for (const s of S) {
      const l0 = s.seq[0].g[g]; if (!l0 || p(l0) >= 0) continue; n++;
      for (let i = 1; i < s.seq.length; i++) { const q = s.seq[i], ind = !s.seq[i - 1].ov; cy++; if (ind) cyI++; if (q.g[g] && p(q.g[g]) >= 0) { if (q.how === 'ref') { ex++; if (ind) exI++; } break; } }
    }
    r.pace[g] = { n, cy, ex, rate: 100 * ex / cy, rateInd: 100 * exI / cyI };
  }
  const score = g => { const v = Object.values(g).map(p); return v.reduce((a, b) => a + b, 0) / v.length; };
  const ranked = S.map(s => ({ s, x: score(s.seq[0].g) })).sort((a, b) => a.x - b.x), T = [[], [], []];
  ranked.forEach((o, i) => T[Math.floor(3 * i / ranked.length)].push(o));
  r.thirds = T.map(t => {
    let cy = 0, up = 0, dn = 0, rv = 0;
    for (const { s } of t) for (let i = 1; i < s.seq.length; i++) {
      const a = s.seq[i - 1].g, b = s.seq[i]; cy++; if (b.how === 'rev') rv++;
      else if (b.how === 'ref') for (const g in b.g) if (a[g] && a[g] !== b.g[g]) { const d = p(b.g[g]) - p(a[g]); if (d > 0) up++; else if (d < 0) dn++; }
    }
    const live = t.filter(o => !o.s.gone), mean = f => live.reduce((a, o) => a + f(o), 0) / live.length;
    return { n: t.length, alive: live.length, from: mean(o => o.x), to: mean(o => score(o.s.seq.at(-1).g)), up: 100 * up / cy, down: 100 * dn / cy, rev: 100 * rv / cy };
  });
  r.gap = { from: r.thirds[2].from - r.thirds[0].from, to: r.thirds[2].to - r.thirds[0].to };
  return r;
}

if (!isMainThread) { parentPort.on('message', run => { try { parentPort.postMessage({ ok: readRun(run, workerData.countries) }); } catch (e) { parentPort.postMessage({ run, err: e.message }); } }); }
else {
  const args = process.argv.slice(2), argOf = n => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : null; };
  const arms = args.flatMap((a, i) => a === '--arm' && args[i + 1] ? [args[i + 1]] : []).map(s => { const i = s.indexOf('='); return i < 0 ? [s, s] : [s.slice(0, i), s.slice(i + 1)]; });
  if (!arms.length) { console.error('usage: law_reform.mjs --arm <label>=<group>[:<setup>] [--arm …] [--ref <group>[:<setup>] | --no-ref] [--countries TAG,…] [--runs] [--json out]'); process.exit(1); }
  if (!args.includes('--no-ref')) arms.push(['vanilla', argOf('--ref') || VANILLA_REF + ':vanilla']);
  const countries = (argOf('--countries') || '').split(',').filter(Boolean);
  const jobs = [], byArm = arms.map(([label, spec]) => {
    const i = spec.lastIndexOf(':'), [group, setup] = i >= 0 ? [spec.slice(0, i), spec.slice(i + 1)] : [spec, ''];
    const { runs, dropped } = usableRuns(SES, group, setup); reportDropped(dropped); if (!runs.length) throw new Error(`${label}: no usable run in ${spec}`);
    jobs.push(...runs); return { label, runs };
  });
  const prefixes = new Set(jobs.map(r => /_(g\d+)/.exec(r)?.[1]).filter(Boolean));
  if (prefixes.size > 1) console.log(`⚠ game versions differ between the arms (${[...prefixes].join(', ')}): vanilla's laws and AI move with a patch`);
  const done = new Map(), queue = [...new Set(jobs)], N = Math.min(6, queue.length, Math.max(1, os.availableParallelism() - 2));
  await Promise.all(Array.from({ length: N }, () => new Promise((res, rej) => {
    const w = new Worker(fileURLToPath(import.meta.url), { workerData: { countries } });
    const next = () => { const j = queue.shift(); if (j) w.postMessage(j); else w.terminate().then(res); };
    w.on('message', m => { if (m.err) return rej(new Error(`${m.run}: ${m.err}`)); done.set(m.ok.run, m.ok); next(); }); w.on('error', rej); next();
  })));
  const pc = x => Number.isFinite(x) ? String(Math.round(100 * x)) : '—', f1 = x => Number.isFinite(x) ? x.toFixed(1) : '—', f2 = x => Number.isFinite(x) ? x.toFixed(2) : '—';
  const out = {};
  for (const { label, runs } of byArm) {
    const R = runs.map(r => done.get(r)), M = f => med(R.map(f)), span = (f, fmt) => { const v = R.map(f).filter(Number.isFinite); return v.length ? `${fmt(Math.min(...v))}–${fmt(Math.max(...v))}` : '—'; };
    out[label] = R;
    console.log(`\n=== ${label}: n = ${R.length}, ${M(r => r.n)} countries in the cohort, to ${M(r => r.lastY)}`);
    const logged = R.filter(r => r.won != null);
    console.log(`check: ${logged.reduce((a, r) => a + r.replaced, 0)} country records replaced after a civil war, ${logged.reduce((a, r) => a + r.won, 0)} rebel victories in the event log (${logged.length} runs)`);
    const gaps = R.filter(r => r.gaps); if (gaps.length) console.log(`⚠ ${gaps.length} run(s) miss yearly summaries: "scripted" (${SCRIPTED}+ groups between two summaries) is overstated there`);
    const unk = new Set(R.flatMap(r => r.unknown)); if (unk.size) console.log(`⚠ laws this game version does not define, left out: ${[...unk].join(', ')}`);
    for (const [c, title] of [['big', 'independent at the start with at least 1M people'], ['all', 'every country of the cohort']]) {
      console.log(`\n1 FATE of the starting law, % — ${title}`);
      console.log('law'.padEnd(22) + 'countries'.padStart(10) + YEARS.map(y => ('still ' + y).padStart(12)).join('') + `  (range ${YEARS.at(-1)})`.padEnd(16) + 'reform  revolution  scripted  | off the listed laws, but not to a more progressive one');
      for (const [name] of LAWS) { const k = f => r => f(r.fate[name][c]); console.log(name.padEnd(22) + String(M(k(x => x.n))).padStart(10) + YEARS.map(y => pc(M(k(x => x.at[y]))).padStart(12)).join('') + `  (${span(k(x => x.at[YEARS.at(-1)]), pc)})`.padEnd(16) + pc(M(k(x => x.ref))).padStart(6) + pc(M(k(x => x.rev))).padStart(12) + pc(M(k(x => x.scr))).padStart(10) + '  | ' + M(k(x => x.side))); }
    }
    console.log('\n2 PACE: regular reforms out of a backward law per 100 country-years on it (independent years alone)');
    for (const g of PACE) console.log(g.padEnd(24) + f2(M(r => r.pace[g].rate)).padStart(6) + `  (${span(r => r.pace[g].rate, f2)})`.padEnd(16) + f2(M(r => r.pace[g].rateInd)).padStart(6) + `   countries ${M(r => r.pace[g].n)}, reforms ${M(r => r.pace[g].ex)}, country-years ${M(r => r.pace[g].cy)}`);
    console.log('\n3 CATCH-UP: thirds of the cohort by starting score (mean progressiveness of all laws)');
    console.log('third                 alive   start     end   | per 100 country-years: progressive reforms, regressive reforms, rebel victories');
    ['least progressive', 'middle', 'most progressive'].forEach((t, i) => { const k = x => M(r => r.thirds[i][x]); console.log(t.padEnd(20) + f1(k('alive')).padStart(7) + f1(k('from')).padStart(8) + f1(k('to')).padStart(8) + '   | ' + [k('up'), k('down'), k('rev')].map(f2).join('  ')); });
    console.log(`gap, most − least progressive: ${f1(M(r => r.gap.from))} → ${f1(M(r => r.gap.to))} (${span(r => r.gap.to, f1)})`);
    for (const t of countries) for (const [name] of LAWS) { const v = R.map(r => r.countries[t]?.[name]).filter(Boolean); if (v.length) console.log(`${t} ${name}: ${v.join(' · ')}`); }
    if (args.includes('--runs')) for (const r of R) console.log(`${r.run}: ` + LAWS.map(([n]) => `${n} ${pc(r.fate[n].big.at[YEARS.at(-1)])}`).join(', ') + `; gap ${f1(r.gap.to)}`);
  }
  if (argOf('--json')) fs.writeFileSync(argOf('--json'), JSON.stringify(out, null, 1));
}
