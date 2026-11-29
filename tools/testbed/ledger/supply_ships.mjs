// SUPPLY SHIPS: IS A COUNTRY'S POOL ADEQUATE? A tracked reading beside the register (CLAUDE.md §3.3; the user, 2026-11-29: "Add supply
// ships being an adequate supply a tracked metric (although not adding to the loss or usual ledger yet)"). FINDINGS F315 and its addendum.
//
//   node tools/testbed/ledger/supply_ships.mjs <label>=<session>[,<session>|,<session>/runNNN_<setup>][:<setup>] [...]
//        [--tags GBR,USA,FRA,GER,RUS,JAP] [--threshold 1000] [--no-melt] [--json <out.json>]
//
// What it reads, per run:
//   • the AVAILABLE pool — a country's own `supply_ships`, the ships "retained in a pool unless currently needed" (the game's concept
//     text); assigned ships leave it, so a fleet's or army's assignment can exceed it. Beside it the ships ASSIGNED to its fleets and
//     armies, and its fleets with none assigned. "Inadequate" = an available pool under --threshold (1,000 by default: F315's "near
//     zero", a provisional line, not ruled).
//   • Source 1, every year: save summaries v21 and later carry `supply_ships` and the formations' assignments (save_state_summary.mjs).
//   • Source 2, older runs: the run's KEPT saves (`saves/*.v3`, normally the final one), melted here with tools/vendor/rakaly — so a
//     pre-v21 run gives its end state only. --no-melt skips this source (and says which runs it skipped).
//   • Always, from the summaries: the country's shipyard levels (every `*shipyard*` type) and naval logistics centre levels — supply ships
//     are built in shipyards (F315 §3).
// Germany is GER, else NGF, else PRU (the series rule of CLAUDE.md §3.5). Usable runs only (lib_runs.usableRuns, L17, L54).
// Not in the loss and not in the ledger (yet): run it beside the ledger after a batch.
import { readdirSync, readFileSync, existsSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { usableRuns, reportDropped } from './lib_runs.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const SES = join(HERE, '..', 'sessions');
const RAK = join(HERE, '..', '..', 'vendor', 'rakaly', 'rakaly.exe');
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const TAGS = opt('--tags', 'GBR,USA,FRA,GER,RUS,JAP').split(',');
const T = +opt('--threshold', '1000');
const NO_MELT = args.includes('--no-melt');
const JSON_OUT = opt('--json', null);
const ALIAS = { GER: ['GER', 'NGF', 'PRU'] };
const YEARS = [1880, 1906, 1936];
const arms = args.filter((a, i) => a.includes('=') && !args[i - 1]?.startsWith('--')).map(a => {
  const [label, rest] = a.split('='); const [ses, setup = ''] = rest.split(':');
  const dropped = []; const runs = ses.split(',').flatMap(s => { const r = usableRuns(SES, s, setup); dropped.push(...r.dropped); return r.runs; });
  return { label, runs, dropped };
});
if (!arms.length) { console.error('usage: supply_ships.mjs <label>=<session>[,...][:<setup>] [...] [--tags ...] [--threshold 1000] [--no-melt] [--json out]'); process.exit(2); }

const med = a => { const s = a.filter(Number.isFinite).sort((x, y) => x - y); if (!s.length) return NaN; const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const f0 = x => Number.isFinite(x) ? Math.round(x).toLocaleString('en-GB') : '—';
const yearOf = d => +String(d).split('.')[0];
const pick = (countries, tag) => { for (const t of ALIAS[tag] || [tag]) { const c = countries.find(x => x.tag === t && x.is_main_tag !== false && x.gdp > 0) || countries.find(x => x.tag === t && x.gdp > 0); if (c) return c; } return null; };
const levels = (c, re) => Object.entries(c?.buildings || {}).filter(([k]) => re.test(k)).reduce((s, [, v]) => s + (v.levels || 0), 0);

// ---- a melted kept save: the country pool, the formations' assignments (F315's reader, streamed) -------------------------------------
async function meltSupply(save) {
  const want = new Set(['country_manager', 'military_formation_manager']);
  let sec = null, cur = null, date = null; const C = {}, F = {};
  const flush = () => { if (!cur) return; if (sec === 'country_manager' && cur.definition) C[cur.id] = cur; else if (sec === 'military_formation_manager' && cur.country) F[cur.id] = cur; cur = null; };
  const p = spawn(RAK, ['melt', '--format', 'vic3', '--unknown-key', 'stringify', '-c', save]);
  p.stderr.resume();
  const rl = createInterface({ input: p.stdout, crlfDelay: Infinity });
  for await (const line of rl) {
    if (!date) { const d = /^date=([0-9.]+)/.exec(line); if (d) date = d[1]; }
    const m0 = /^([a-z_]+)=\{/.exec(line); if (m0) { flush(); sec = want.has(m0[1]) ? m0[1] : null; continue; }
    if (!sec) continue;
    const m2 = /^\t\t(\d+)=\{/.exec(line); if (m2) { flush(); cur = { id: m2[1] }; continue; }
    if (!cur) continue;
    const m3 = /^\t\t\t([a-z_]+)=("?)([^"{}]*)\2\s*$/.exec(line); if (m3) cur[m3[1]] = m3[3];
  }
  flush();
  const out = {};
  for (const c of Object.values(C)) {
    const fs_ = Object.values(F).filter(f => f.country === c.id); const fleets = fs_.filter(f => f.type === 'fleet');
    const sum = (a, k) => a.reduce((s, f) => s + (+f[k] || 0), 0);
    (out[c.definition] ??= []).push({ main: c.is_main_tag === 'yes', pool: +c.supply_ships || 0, level: c.supply_ship_construction_level || null,
      fleet_assigned: sum(fleets, 'supply_ships'), army_assigned: sum(fs_.filter(f => f.type === 'army'), 'supply_ships'),
      fleets: fleets.length, fleets_unsupplied: fleets.filter(f => !(+f.supply_ships)).length });
  }
  return { date, byTag: out };
}

// ---- per run ------------------------------------------------------------------------------------------------------------------------
async function readRun(rel) {
  const sd = join(SES, rel, 'save_summaries');
  const files = readdirSync(sd).filter(f => f.endsWith('.json.gz') && !f.includes('.partial.')).sort();
  const series = Object.fromEntries(TAGS.map(t => [t, []]));   // {year, pool, assigned, fleets_unsupplied}
  const at = Object.fromEntries(YEARS.map(y => [y, null]));
  let v21 = false, last = null;
  for (const f of files) {
    const j = JSON.parse(gunzipSync(readFileSync(join(sd, f)))); const y = yearOf(j.provenance?.date); const cs = Object.values(j.countries || {});
    last = { y, cs };
    if (YEARS.includes(y) && !at[y]) at[y] = cs;
    for (const t of TAGS) { const c = pick(cs, t); if (!c || c.supply_ships == null) continue; v21 = true;
      const fm = c.formations || {};
      series[t].push({ year: y, pool: c.supply_ships, assigned: (fm.supply_assigned_fleets || 0) + (fm.supply_assigned_armies || 0), fleets_unsupplied: fm.fleets_without_supply ?? null }); }
  }
  if (last && last.y >= 1936 && !at[1936]) at[1936] = last.cs;
  const yards = Object.fromEntries(TAGS.map(t => [t, Object.fromEntries(YEARS.map(y => { const c = at[y] && pick(at[y], t); return [y, c ? { shipyards: levels(c, /shipyard/), logistics: levels(c, /^building_naval_logistics_center$/) } : null]; }))]));
  let source = v21 ? 'summaries v21+' : null, end = null;
  if (v21) end = Object.fromEntries(TAGS.map(t => [t, series[t].at(-1) || null]));
  else if (!NO_MELT) {
    const sv = join(SES, rel, 'saves'); const kept = existsSync(sv) ? readdirSync(sv).filter(f => f.endsWith('.v3')).sort() : [];
    if (kept.length) {
      const m = await meltSupply(join(sv, kept.at(-1)));
      source = `melted ${kept.at(-1)} (${m.date})`;
      end = Object.fromEntries(TAGS.map(t => { for (const a of ALIAS[t] || [t]) { const rs = m.byTag[a] || []; const r = rs.find(x => x.main) || (rs.length === 1 ? rs[0] : null); /* the MAIN record (L38), as the summaries pick it */ if (r) return [t, { year: yearOf(m.date), pool: r.pool, assigned: r.fleet_assigned + r.army_assigned, fleets_unsupplied: r.fleets_unsupplied }]; } return [t, null]; }));
    }
  }
  return { rel, source, v21, series, end, yards };
}

const result = {};
for (const arm of arms) {
  const runs = []; for (const r of arm.runs) runs.push(await readRun(r));
  result[arm.label] = runs;
  console.log(`\n=== ${arm.label}  (n = ${runs.length}; available pool, inadequate = under ${f0(T)})`);
  const noSrc = runs.filter(r => !r.source);
  console.log(`    sources: ${runs.filter(r => r.v21).length} run(s) from summaries v21+ (every year), ${runs.filter(r => r.source?.startsWith('melted')).length} from a melted kept save (end state only)` + (noSrc.length ? `, ${noSrc.length} with NO supply reading (${NO_MELT ? '--no-melt' : 'no kept save'}): ${noSrc.map(r => r.rel).join(' ')}` : ''));
  console.log('    tag   end: available median · total median · runs under the line   |  run-years under the line (v21 runs)  |  shipyards 1880·1906·1936  |  naval logistics 1880·1906·1936');
  for (const t of TAGS) {
    const ends = runs.map(r => r.end?.[t]).filter(Boolean);
    const yrs = runs.filter(r => r.v21).flatMap(r => r.series[t]);
    const ym = y => med(runs.map(r => r.yards[t][y]?.shipyards)), lm = y => med(runs.map(r => r.yards[t][y]?.logistics));
    console.log(`    ${t.padEnd(5)} ${f0(med(ends.map(e => e.pool))).padStart(7)} · ${f0(med(ends.map(e => e.pool + e.assigned))).padStart(7)} · ${ends.filter(e => e.pool < T).length} of ${ends.length}`.padEnd(58)
      + `|  ${yrs.length ? `${yrs.filter(e => e.pool < T).length} of ${yrs.length}` : '—'}`.padEnd(40)
      + `|  ${YEARS.map(ym).map(f0).join(' · ')}`.padEnd(29) + `|  ${YEARS.map(lm).map(f0).join(' · ')}`);
  }
  if (TAGS.includes('GBR')) console.log(`    GBR each run, end: ${runs.map(r => f0(r.end?.GBR?.pool)).join(' · ')}`);
  reportDropped(arm.dropped);
}
if (JSON_OUT) { writeFileSync(JSON_OUT, JSON.stringify(result)); console.log(`\nwrote ${JSON_OUT}`); }
