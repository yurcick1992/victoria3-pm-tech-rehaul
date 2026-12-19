// techsT (technologies held, mean per country, by game era and tree) and jeT (journal-entry firings
// by stage|tree|era) — the two sections the report was leaving empty.
// ⚠ JE firings are counted as DISTINCT (stage, technology, country) triples, never raw log lines:
// landmine L23 measured raw lines overcounting 2.25x in burst ticks.
import { readFileSync, readdirSync, existsSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { join } from 'node:path';
const DIR = process.argv[2];
const SES = 'tools/testbed/sessions';
// ⚠⚠ --mod IS REQUIRED. This hardcoded canon-n7 while accepting other flags, so technologies-held and
//   JE-firing tables were canon-n7 numbers under whatever title the fill was given. Same defect as
//   fill_consts, fill_payback and fill_emp — found by census on 2026-09-01.
const MOD = (() => {
  const i = process.argv.indexOf("--mod");
  if (i > 0 && process.argv[i+1]) return process.argv[i+1].split(",").map(s => s.trim()).filter(Boolean);
  throw new Error("fill_research.mjs: --mod <sess/run[,...]> is REQUIRED (it used to default to canon-n7).");
})();
// ⚠⚠ FIXED 2026-10-26 (POLISH_1_0 Appendix 1 A3): this read the RETIRED six-rung tree (tech_tree_options.canon_n7.json) for every
//   book and the old pinned vanilla n=4 (20260813_083557). Now: --config <book> → the book's OWN tree twin
//   (config/tech_tree_options.<suffix>.json, the file emit_techs pairs with it), the arm's runs classed by each technology's `era` as the
//   mod ships it and the vanilla runs by its `vanillaEra` (technologies the mod mints are absent from vanilla); --van <sess/run,…> = the
//   vanilla runs (fill_ledger passes its $VAN), default lib_runs.VANILLA_REF's usable vanilla runs.
const argOf = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const BOOK = argOf('--config');
if (!BOOK) throw new Error('fill_research.mjs: --config <book> is REQUIRED (it names the tech tree twin the eras come from).');
const TWIN = BOOK.replace(/mod_config\.([^/\\]+)\.json$/, 'tech_tree_options.$1.json').replace(/mod_config\.json$/, 'tech_tree_options.json');
if (!existsSync(TWIN)) throw new Error(`fill_research.mjs: no tech tree twin ${TWIN} for ${BOOK}`);
const VAN = await (async () => {
  const v = argOf('--van'); if (v) return v.split(',').map(s => s.trim()).filter(Boolean);
  const { usableRuns, VANILLA_REF } = await import('./lib_runs.mjs');
  return usableRuns(SES, VANILLA_REF, 'vanilla').runs;
})();
const YEARS = [1840,1860,1880,1900,1920,1935];

// tech -> {era, tree}: TT as the mod ships it (the arm), TTV as vanilla has it (the vanilla runs)
const opt = JSON.parse(readFileSync(TWIN,'utf8')).options.find(o => o.ships) || JSON.parse(readFileSync(TWIN,'utf8')).options[0];
const TT = {}, TTV = {}; const totals = {};
for (const t of opt.techs) {
  const tree = t.category || t.tree || 'production';
  const era = t.era ?? 1;
  TT[t.id] = { era, tree };
  if (t.vanillaEra != null) TTV[t.id] = { era: t.vanillaEra, tree };
  if (era >= 1) totals[tree + '|' + era] = (totals[tree + '|' + era] || 0) + 1;
}
console.log(`tree: ${TWIN} (${opt.techs.length} technologies; ${Object.keys(TTV).length} in vanilla) · vanilla runs: ${VAN.length}`);
const med = a => { const s=[...a].sort((x,y)=>x-y); const m=s.length>>1; return s.length%2?s[m]:(s[m-1]+s[m])/2; };
function held(dirs, TT) {
  const perYear = {};
  for (const r of dirs) {
    const dir = join(SES, r, 'save_summaries'); if (!existsSync(dir)) continue;
    for (const f of readdirSync(dir).filter(x => x.endsWith('.json.gz') && !x.includes('.partial.')).sort()) {
      let j; try { j = JSON.parse(gunzipSync(readFileSync(join(dir, f)))); } catch { continue; }
      const y = +(j.provenance.date||'0').split('.')[0]; if (!YEARS.includes(y)) continue;
      const acc = {}; let n = 0;
      for (const c of Object.values(j.countries)) {
        if (!Array.isArray(c.technologies_held)) continue;
        n++;
        for (const id of c.technologies_held) { const t = TT[id]; if (!t || t.era < 1) continue; const k = t.tree + '|' + t.era; acc[k] = (acc[k]||0) + 1; }
      }
      if (!n) continue;
      const meanRow = {}; for (const [k, v] of Object.entries(acc)) meanRow[k] = v / n;
      (perYear[y] ||= []).push(meanRow);
    }
  }
  const out = {};
  for (const [y, rows] of Object.entries(perYear)) {
    const keys = new Set(); rows.forEach(r => Object.keys(r).forEach(k => keys.add(k)));
    out[y] = {}; for (const k of keys) out[y][k] = +med(rows.map(r => r[k] || 0)).toFixed(1);
  }
  return out;
}
// ---- per-tag technologies held (the selection table used to receive {} and render zeroes) -------
const TAGS = ['GBR', 'RUS', 'FRA', 'USA', 'PRU', 'TUR', 'AUS', 'SPA', 'BRZ', 'SIC', 'POR', 'NET'];
function heldTags(dirs, TT) {
  const per = {};                                     // tag -> year -> [rows across runs]
  for (const r of dirs) {
    const dir = join(SES, r, 'save_summaries'); if (!existsSync(dir)) continue;
    for (const f of readdirSync(dir).filter(x => x.endsWith('.json.gz') && !x.includes('.partial.')).sort()) {
      let j; try { j = JSON.parse(gunzipSync(readFileSync(join(dir, f)))); } catch { continue; }
      const y = +(j.provenance.date||'0').split('.')[0]; if (!YEARS.includes(y)) continue;
      for (const tag of TAGS) {
        const c = j.countries[tag]; if (!c || !Array.isArray(c.technologies_held)) continue;
        const acc = {};
        for (const id of c.technologies_held) { const t = TT[id]; if (!t || t.era < 1) continue; const k = t.tree + '|' + t.era; acc[k] = (acc[k]||0) + 1; }
        (((per[tag] ||= {})[y]) ||= []).push(acc);
      }
    }
  }
  const out = {};
  for (const [tag, ys] of Object.entries(per)) {
    out[tag] = {};
    for (const [y, rows] of Object.entries(ys)) {
      const keys = new Set(); rows.forEach(r => Object.keys(r).forEach(k => keys.add(k)));
      out[tag][y] = {}; for (const k of keys) out[tag][y][k] = +med(rows.map(r => r[k] || 0)).toFixed(1);
    }
  }
  return out;
}
// ---- jeT: distinct (stage,tech,country) triples, medianed across runs, bucketed stage|tree|era ----
function je(dirs) {
  const per = [];
  for (const r of dirs) {
    const log = join(SES, r, 'logs_live', 'debug.log'); if (!existsSync(log)) continue;
    const seen = new Set(); const acc = {};
    for (const line of readFileSync(log, 'utf8').split(/\r?\n/)) {
      const i = line.indexOf('PMR_JE|'); if (i < 0) continue;
      const parts = line.slice(i + 7).trim().split('|'); if (parts.length < 3) continue;
      const [stage, tech, country] = parts;
      const key = stage + '|' + tech + '|' + country; if (seen.has(key)) continue; seen.add(key);
      const t = TT[tech]; if (!t) continue;
      const k = stage + '|' + t.tree + '|' + t.era; acc[k] = (acc[k]||0) + 1;
    }
    per.push(acc);
  }
  const keys = new Set(); per.forEach(a => Object.keys(a).forEach(k => keys.add(k)));
  const out = {}; for (const k of keys) out[k] = Math.round(med(per.map(a => a[k] || 0)));
  return out;
}
// ---- per-tag JE firings. ⚠ PMR_JE lines carry the country's DISPLAY NAME, not its tag (the L11
// hazard), so the join is a curated alias map covering the 12 watchlist tags INCLUDING their usual
// mid-campaign renames (PRU→Germany, AUS→Austria-Hungary). A name the map does not know is DROPPED,
// never guessed — 'Italy' is deliberately absent (several tags can form it).
const NAME2TAG = {};
for (const [tag, names] of Object.entries({
  GBR: ['Great Britain', 'United Kingdom', 'British Empire', 'British Republic'],   // British Republic: 8 of 30 phase-1 runs (F107)
  RUS: ['Russia', 'Russian Empire', 'Russian Republic', 'Soviet Union'],
  FRA: ['France', 'French Empire', 'French Republic', 'French Commune'],
  USA: ['United States of America', 'United States', 'America', 'USA'],
  PRU: ['Prussia', 'Germany', 'German Empire', 'North German Federation'],
  TUR: ['Ottoman Empire', 'Turkey'],
  AUS: ['Austria', 'Austria-Hungary'],
  SPA: ['Spain'], BRZ: ['Brazil'], SIC: ['Two Sicilies', 'Kingdom of the Two Sicilies'],
  POR: ['Portugal'], NET: ['Netherlands', 'the Netherlands'],
})) for (const n of names) NAME2TAG[n] = tag;
function jeTags(dirs) {
  const per = {};                                    // tag -> [acc per run]
  for (const r of dirs) {
    const log = join(SES, r, 'logs_live', 'debug.log'); if (!existsSync(log)) continue;
    const seen = new Set(); const accs = {};
    for (const line of readFileSync(log, 'utf8').split(/\r?\n/)) {
      const i = line.indexOf('PMR_JE|'); if (i < 0) continue;
      const parts = line.slice(i + 7).trim().split('|'); if (parts.length < 3) continue;
      const [stage, tech, country] = parts;
      const tag = NAME2TAG[country.trim()]; if (!tag) continue;
      const key = stage + '|' + tech + '|' + country; if (seen.has(key)) continue; seen.add(key);
      const t = TT[tech]; if (!t) continue;
      const k = stage + '|' + t.tree + '|' + t.era;
      ((accs[tag] ||= {}))[k] = (accs[tag][k] || 0) + 1;
    }
    for (const [tag, acc] of Object.entries(accs)) (per[tag] ||= []).push(acc);
  }
  const out = {};
  for (const [tag, rows] of Object.entries(per)) {
    const keys = new Set(); rows.forEach(a => Object.keys(a).forEach(k => keys.add(k)));
    out[tag] = {}; for (const k of keys) out[tag][k] = Math.round(med(rows.map(a => a[k] || 0)));
  }
  return out;
}
const techsT = { totals, flat: { world: held(MOD, TT), tags: heldTags(MOD, TT) }, van: { world: held(VAN, TTV), tags: heldTags(VAN, TTV) } };
const jeT = { world: je(MOD), tags: jeTags(MOD) };
// 2026-12-19: a book with no `research_events` (every book since 1.2.d10, BALANCE_FRAMEWORK §10.159) has no journal entries to count. fill_assemble
//   takes the two panels off the page and fill_verify excuses exactly them. A completion in the logs of such a book is a contradiction and stops.
if (!JSON.parse(readFileSync(BOOK, 'utf8').replace(/^\uFEFF/, '')).research_events) {
  if (Object.keys(jeT.world).length) throw new Error('fill_research.mjs: the book has no research_events, yet the runs completed entry stages');
  jeT.none = 'the book has no research journal entries (§10.159)';
}
writeFileSync(join(DIR, 'research.json'), JSON.stringify({ techsT, jeT }));
console.log('totals per tree|era:', Object.keys(totals).length, 'entries');
for (const y of YEARS) if (techsT.flat.world[y]) {
  const sum = o => [1,2,3,4,5].map(e => ['production','military','society'].reduce((s,t)=>s+(o[t+'|'+e]||0),0).toFixed(1)).join(' / ');
  console.log(y, 'mod', sum(techsT.flat.world[y]), '  van', techsT.van.world[y] ? sum(techsT.van.world[y]) : '-');
}
console.log('JE (median run, distinct triples):', JSON.stringify(jeT.world).slice(0, 260));
