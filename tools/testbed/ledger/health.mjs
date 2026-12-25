// THE BUILD-HEALTH REGISTER (Tier 3; BALANCE_FRAMEWORK §10.145, HEALTH_REGISTER.md). Broad checks of things the mod is not about —
// the army and the navy, every good, every building type, population, money, the map, technology — read against vanilla on the current game
// version, so that a severe break (the 1.2 books' shipyards and navy, F315/F318/F325) is named in the first report that can see it. SILENT
// BY DESIGN: it prints only what is violated; `--all` prints every check's numbers (for calibration), `--holdout` plays each reference run as a
// one-run arm against the others (the false-alarm test).
//
//   node tools/testbed/ledger/health.mjs --arm <label>=<group>[:<setup>] [--arm …] [--ref <group>[:<setup>]] [--all] [--holdout]
//        [--only H03,H10] [--json <out.json>] [--no-melt]
//
// <group> = a session, a comma list of sessions, or <session>/runNNN_<setup> folders (lib_runs.usableRuns). --ref defaults to VANILLA_REF.
// Each metric has its OWN measure, reading years and violation rule (the user, 2026-12-07: "different for the metrics"); the table METRICS
// below is the code side of HEALTH_REGISTER.md — change both together.
//
// Sources: the yearly save summaries (every metric but the events); v22 summaries carry the army and the navy by type every year, and for an
// older run the 1936 reading comes from its KEPT final save, summarised once into out_health/cache (--no-melt skips that); telemetry's
// events.tsv for wars, bankruptcies, civil wars and secessions (TESTBED_METRICS §1); meta.json for resumes.
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib'; import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { usableRuns, reportDropped, VANILLA_REF } from './lib_runs.mjs';
import { indexRun, readSum, firstOf, med } from './lib_sumidx.mjs';
import { goodsTable } from './lib_goods.mjs';
import { MANUFACTURING } from './lib_industries.mjs';
import { GAME } from '../../vanilla_construction.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(HERE, '../../..');
const SES = path.join(REPO, 'tools/testbed/sessions');
const CACHE = path.join(HERE, 'out_health/cache');
const PROFILE_VERSION = 11;                                   // bump when extract() changes: cached profiles of an older version are rebuilt
const args = process.argv.slice(2);
const all = n => args.flatMap((a, i) => a === n && args[i + 1] ? [args[i + 1]] : []);
const argOf = (n, d) => { const i = args.indexOf(n); return i >= 0 && args[i + 1] ? args[i + 1] : d; };
const SHOW_ALL = args.includes('--all'), HOLDOUT = args.includes('--holdout'), NO_MELT = args.includes('--no-melt');
const ONLY = argOf('--only', null)?.split(',');
const DECADES = [1846, 1856, 1866, 1876, 1886, 1896, 1906, 1916, 1926, 1936];

// ---------------------------------------------------------------- folding: a tiered industry's rungs (and crafts, merged hosts, the 1836
// pair) are ONE industry on both sides, so a building-type check compares vanilla's building with the mod's whole ladder (CLAUDE.md §3.1).
// L55: ALL INDUSTRIES — the building-type check folds every tiered industry (deposits included) into one, and the sector split puts the
// tiered deposits under extraction (DEPOSIT below), never under manufacturing
const CANON = JSON.parse(fs.readFileSync(path.join(REPO, 'config/mod_config.json'), 'utf8'));
const FOLD = [];                                              // [prefix or exact key, industry id]
for (const ind of CANON.industries) {
  if (ind.disabled) continue;
  FOLD.push([ind.tiers[0].key, ind.id]);
  for (const a of ind.building?.aliases ?? []) FOLD.push([a, ind.id]);
}
FOLD.sort((a, b) => b[0].length - a[0].length);
const foldKey = k => { for (const [p, id] of FOLD) if (k === p || k.startsWith(p + '_')) return 'industry:' + id; return k; };
// a craft level is a tenth of a factory level's workforce (500 heads against 5,000, CLAUDE.md §5.4): counted as 0.1 of a level, so the
// industry's levels compare with vanilla's building like for like. ⚠ A craft rung takes VANILLA'S OWN KEY (building_textile_mill is the
// craft in the mod and the mill in vanilla), so the craft set is the run's own book's (provenance.built_from_config); a control run has none.
const craftSets = new Map();
const craftsOf = prov => {
  if (!prov || prov.arm_kind !== 'config') return new Set();
  const p = prov.built_from_config; if (craftSets.has(p)) return craftSets.get(p);
  let cfg = CANON; try { if (p && fs.existsSync(p)) cfg = JSON.parse(fs.readFileSync(p, 'utf8')); } catch { /* the canon's crafts stand in */ }
  // L27: a disabled industry's key is vanilla's own
  const set = new Set(cfg.industries.filter(i => !i.disabled).flatMap(i => i.tiers.filter(t => t.craft).map(t => t.key)));
  craftSets.set(p, set); return set;
};
const DEPOSIT = new Set(CANON.industries.filter(i => !i.disabled && i.deposit).map(i => i.id));
const sectorOf = k => {
  const f = foldKey(k);
  if (f.startsWith('industry:')) return DEPOSIT.has(f.slice(9)) ? 'extraction' : 'manufacturing';
  if (/farm|plantation|ranch|orchard|vineyard/.test(k)) return 'agriculture';
  if (/_mine|logging|oil_rig|rubber|fishing|whaling|gold_field/.test(k)) return 'extraction';
  if (/subsistence/.test(k)) return 'subsistence';
  if (/railway|_port$|building_port|power_plant|_dam|hydro/.test(k)) return 'infrastructure';
  if (/urban_center|trade_center|financial|manor|company_/.test(k)) return 'urban and services';
  if (/industry|mill|works|plant|factory|foundry|shipyard|manufactor|workshop|academy|refinery/.test(k)) return 'manufacturing';
  return 'other';
};

// H45/H46 (the user, 2026-12-20, §10.168): the countries UNRECOGNIZED IN 1836 (the run's first summary, subjects included) are read together, never
// tag by tag: which of them survives is chance. Chinese = the tag's defined primary cultures hold one of heritage_han or heritage_manchu
// (game files), so Qing is left out.
// The map is read by AGGREGATES (the user, 2026-12-22, §10.170): no single country is likely to exist in 1936, so none trips by its absence but, at
// most, one of the five great powers of 1836 (H42; Prussia lives on as the North German Federation or Germany). The unifications (H44) are the
// other exception (the user, the same day): not mandated, but one that forms in too few of an arm's RUNS is weird.
const POWERS_1836 = { 'Great Britain': ['GBR'], France: ['FRA'], Russia: ['RUS'], Austria: ['AUS'], 'Prussia or its successor': ['PRU', 'NGF', 'GER'] };
const CHINESE = (() => {
  const C = path.join(GAME, 'common'); const strip = x => x.replace(/^\uFEFF/, '').replace(/#.*/g, '');
  const her = {}; let cur = null;
  for (const f of fs.readdirSync(path.join(C, 'cultures')).filter(f => f.endsWith('.txt'))) for (const l of strip(fs.readFileSync(path.join(C, 'cultures', f), 'utf8')).split(/\r?\n/)) {
    let m = /^([a-z_]+)\s*=\s*\{/.exec(l); if (m) cur = m[1];
    m = /^\s+heritage\s*=\s*(\w+)/.exec(l); if (m && cur) her[cur] = m[1];
  }
  const set = new Set();
  for (const f of fs.readdirSync(path.join(C, 'country_definitions')).filter(f => f.endsWith('.txt'))) {
    const x = strip(fs.readFileSync(path.join(C, 'country_definitions', f), 'utf8'));
    for (const m of x.matchAll(/^(\w{3})\s*=\s*\{([\s\S]*?)^\}/gm)) if ([...m[2].matchAll(/cultures\s*=\s*\{([^}]*)\}/g)].some(c => c[1].trim().split(/\s+/).some(k => ['heritage_han', 'heritage_manchu'].includes(her[k])))) set.add(m[1]);
  }
  if (!set.has('CHI')) throw new Error('CHINESE: Qing (CHI) not found by its cultures - the game files changed shape');
  return set;
})();
// ---------------------------------------------------------------- one run's profile: everything every check reads, cached
const G = goodsTable();
const isMain = (key, c) => !key.includes('@') && !c.civil_war;
const popOf = c => { const p = c.pop_statistics || {}; return (p.population_lower_strata || 0) + (p.population_middle_strata || 0) + (p.population_upper_strata || 0); };
const sumArr = v => Array.isArray(v) ? v.reduce((a, x) => a + (+x || 0), 0) : (+v || 0);

// SHIP OBSOLESCENCE (H07, 2026-12-24): vanilla's own rule, read from the game's ship types. A type is very obsolete for an owner that holds the
// technology of its is_very_obsolete block (an iron frigate once its owner holds pre_dreadnought_tech). Transports (troop and supply ships) are
// not warships and are left out; a type with no is_very_obsolete block (the newest of each line) never counts.
const SHIP_TYPES = (() => {
  const f = path.join(GAME, 'common/ship_types/00_ship_types.txt'); const txt = fs.readFileSync(f, 'utf8').replace(/^\uFEFF/, '').replace(/\r/g, '');
  const o = {};
  for (const blk of txt.split(/\n(?=ship_type_[a-z_]+\s*=\s*\{)/)) {
    const m = blk.match(/^ship_type_([a-z_]+)\s*=/); if (!m) continue;
    const very = blk.match(/is_very_obsolete\s*=\s*\{\s*has_technology_researched\s*=\s*([a-z_]+)\s*\}/);
    if (/is_very_obsolete/.test(blk) && !very) throw new Error(`H07: ship_type_${m[1]}'s is_very_obsolete is not one has_technology_researched: the rule moved, read it again`);
    const cat = blk.match(/ai_ship_category\s*=\s*([a-z_]+)/);
    o[m[1]] = { very: very ? very[1] : null, transport: !!cat && cat[1] === 'ai_ship_category_transports' };
  }
  const nVery = Object.values(o).filter(t => t.very).length;
  if (Object.keys(o).length < 15 || nVery < 8) throw new Error(`H07: read ${Object.keys(o).length} ship types (${nVery} with a very-obsolete rule) from ${f}: the file's form moved`);
  return o;
})();
const UNKNOWN_SHIPS = new Set();                              // classes in a summary that the game's file lacks: printed, never silently dropped
function veryObsolete(c) {                                    // { war, very } over the country's warships, or null without v22 ship classes
  const sc = c.military?.ship_classes; if (!sc) return null; const held = new Set(c.technologies_held || []);
  let war = 0, very = 0;
  for (const [k, n] of Object.entries(sc)) { const t = SHIP_TYPES[k]; if (!t) { UNKNOWN_SHIPS.add(k); continue; } if (t.transport) continue; war += n; if (t.very && held.has(t.very)) very += n; }
  return { war, very };
}
function milOf(c) { return c.military ? { battalions: c.military.battalions, ships: c.military.ships, ship_hp: c.military.ship_hp } : null; }
function yearProfile(s, withTechs) {
  const CRAFT = craftsOf(s.provenance);
  const C = Object.entries(s.countries).filter(([k, c]) => isMain(k, c));
  const byGdp = [...C].sort((a, b) => (b[1].gdp || 0) - (a[1].gdp || 0));
  const top = n => byGdp.slice(0, n);
  const wgdp = C.reduce((a, [, c]) => a + (c.gdp || 0), 0);
  const y = { gdp: wgdp, pop: s.world.population, popobj: s.world.pop_objects_live ?? s.world.pop_objects ?? null };
  y.goods = {}; for (const [g, v] of Object.entries(s.top_producers || {})) if (G[g]?.cost) y.goods[g] = v.world * G[g].cost;   // £ a week at base
  y.bld = {}; for (const [k, b] of Object.entries(s.world.buildings || {})) { if (/^building_(regional_)?company_/.test(k)) continue; const f = foldKey(k); y.bld[f] = (y.bld[f] || 0) + (b.levels || 0) * (CRAFT.has(k) ? 0.1 : 1); }
  const sect = list => { const o = {}; for (const [, c] of list) for (const [k, b] of Object.entries(c.buildings || {})) { if (!(b.va_out > 0)) continue; const v = b.goods_sales != null ? b.goods_sales - (b.goods_cost || 0) : (b.va_out || 0) - (b.va_in || 0); if (v) o[sectorOf(k)] = (o[sectorOf(k)] || 0) + v; }
    const t = Object.values(o).reduce((a, x) => a + x, 0) || 1; for (const k in o) o[k] = 100 * o[k] / t; return o; };
  // value added at MARKET prices (goods_sales − goods_cost, summary v9+): at base prices the mod's cheap frontier output reads ~20 pp too much
  // manufacturing (the first back-test, 2026-12-07). Goods PRODUCERS only (va_out > 0), as in the displayed GDP (CLAUDE.md §5.6): administration,
  // barracks, the construction sector and universities are final demand and would read as a large negative "other"
  y.sect_world = sect(C); y.sect_top10 = sect(top(10));
  let use = 0, short = 0; for (const st of Object.values(s.states || {})) { const u = st.infrastructure_usage || 0; use += u; short += Math.max(0, u - (st.infrastructure || 0)); }
  y.infra_short = use ? 100 * short / use : null;
  y.companies = typeof s.world.companies === 'number' ? s.world.companies : Object.keys(s.world.companies || {}).length;
  let pw = 0, sol = 0, lit = 0; for (const [, c] of C) { const p = popOf(c); pw += p; sol += p * (c.avg_sol || 0); lit += p * (c.literacy || 0); }
  y.sol = pw ? sol / pw : null; y.lit = pw ? 100 * lit / pw : null;
  let debt = 0; for (const [, c] of C) if ((c.money || 0) < 0 && c.credit > 0 && -c.money >= 0.9 * c.credit) debt += c.gdp || 0;
  y.debt_share = wgdp ? 100 * debt / wgdp : null;
  let subs = 0, exp = 0; for (const [, c] of C) { subs += Object.values(c.building_budget?.subsidies || {}).reduce((a, x) => a + x, 0); exp += sumArr(c.weekly_expenses); }
  y.subs_share = exp ? 100 * subs / exp : null;
  y.countries = C.filter(([, c]) => c.country_type !== 'decentralized').length;
  const typeOf = new Map(C.map(([k, c]) => [k, c.country_type]));
  y.dec_states = Object.values(s.states || {}).filter(st => typeOf.get(st.country) === 'decentralized').length;
  y.tags = Object.fromEntries(C.filter(([, c]) => c.country_type !== 'decentralized').map(([k, c]) => [k, wgdp ? (c.gdp || 0) / wgdp : 0]));
  y.indep = Object.fromEntries(C.filter(([, c]) => c.country_type !== 'decentralized' && !c.overlord).map(([k, c]) => [k, c.gdp || 0]));
  if (withTechs) { const t = new Set(); for (const [, c] of C) for (const x of c.technologies_held || []) t.add(x); y.techs = [...t]; }
  if (s.world.military) y.mil = worldMil(s, top(5));
  y.elec_top5 = top(5).reduce((a, [, c]) => a + (c.goods_out?.electricity || 0), 0);
  let qg = 0, qp = 0; for (const [, c] of C) { qg += c.queues?.government?.speed || 0; qp += c.queues?.private?.speed || 0; }
  y.private_construction = qg + qp ? 100 * qp / (qg + qp) : null;      // the private queues' share of the world's construction speed, pp
  const sup = C.map(([, c]) => c.supply_ships).filter(v => v != null); y.supply = sup.length ? sup.reduce((a, x) => a + x, 0) : null;
  return y;
}
function worldMil(s, top5) {
  const w = s.world.military, t = { battalions: 0, ships: 0, ship_hp: 0 }; let war = 0, very = 0, seen = 0;
  for (const [, c] of top5) { const m = milOf(c); if (m) for (const k in t) t[k] += m[k]; const v = veryObsolete(c); if (v) { war += v.war; very += v.very; seen++; } }
  t.very_pct = seen && war ? 100 * very / war : null;      // H07: the top 5's warships very obsolete by their owners' own technologies, %
  return { world: { battalions: w.battalions, ships: w.ships, ship_hp: w.ship_hp }, top5: t, units: w.units, classes: w.ship_classes };
}
// USER-SANCTIONED EXCLUSIONS (health_exclusions.json, HEALTH_REGISTER.md 'Exclusions'; the user, 2026-12-08): an event episode the user has
// ruled extraordinary is counted as one ('one') or dropped ('none'). Never applied without a 'ruled' line; every application is printed.
const EXCL = (() => {
  const f = path.join(HERE, 'health_exclusions.json'); if (!fs.existsSync(f)) return [];
  const x = JSON.parse(fs.readFileSync(f, 'utf8')).exclusions || [];
  for (const e of x) {
    if (!e.ruled) throw new Error(`health_exclusions.json ${e.id}: no 'ruled' line - an exclusion is applied only when the user sanctioned it`);
    if (!['one', 'none'].includes(e.treat)) throw new Error(`health_exclusions.json ${e.id}: treat must be 'one' or 'none', got ${e.treat}`);
  }
  return x;
})();
const EXCL_USED = new Map();
// USER RULINGS ON TRIPPED ITEMS (health_item_rulings.json, HEALTH_REGISTER.md 'Rulings on items'; §10.146): an item the user ruled
// 'ignore' is not read; one ruled 'rereference' is judged against the runs the ruling names (the mod's own distribution) instead of --ref.
// Applied to --arm readings only, never to the hold-out (vanilla against vanilla); every ruling applied is printed. A ruling that matches no
// item of its metric in the reference throws (stale or mistyped).
const RULINGS = (() => {
  const f = path.join(HERE, 'health_item_rulings.json'); if (!fs.existsSync(f)) return [];
  const x = JSON.parse(fs.readFileSync(f, 'utf8')).rulings || [];
  for (const r of x) {
    if (!r.ruled) throw new Error(`health_item_rulings.json ${r.id}: no 'ruled' line - a ruling is applied only when the user made it`);
    if (!['ignore', 'rereference', 'accept'].includes(r.outcome)) throw new Error(`health_item_rulings.json ${r.id}: outcome must be 'ignore', 'rereference' or 'accept', got ${r.outcome}`);
    // 'accept' (2026-12-20): vanilla stays the reference, and the item trips again only beyond the recorded ratio (ratio metrics only)
    if (r.outcome === 'accept' && !(r.ratio > 0)) throw new Error(`health_item_rulings.json ${r.id}: an accepted item names its recorded size (ratio)`);
    if (r.outcome === 'rereference' && !r.ref) throw new Error(`health_item_rulings.json ${r.id}: a re-reference names its runs (ref)`);
  }
  return x;
})();
const RULED_USED = new Map();                                 // id → what it did
const rulingOf = (m, it) => RULINGS.find(r => r.metric === m.id && r.item === it);
const REREF = new Map();                                      // ref group → profiles (loaded once)                                  // id → { run, lines }
function events(runDir) {
  const f = path.join(runDir, 'events.tsv'); if (!fs.existsSync(f)) return null;
  const rel = path.relative(SES, runDir).replace(/\\/g, '/');
  const mine = EXCL.filter(x => x.run === rel).map(x => ({ ...x, a: Date.parse(x.from + 'T00:00:00'), b: Date.parse(x.to + 'T23:59:59'), n: 0 }));
  const e = { wars: 0, bankruptcies: 0, civilwars: 0, secessions: 0 }; const lastBank = new Map();
  for (const line of fs.readFileSync(f, 'utf8').split(/\r?\n/).slice(1)) {
    const p = line.split('\t'); const k = p[1];
    const hit = mine.find(x => x.event === k && x.country === p[2] && (d => d >= x.a && d <= x.b)(Date.parse(p[3])));
    if (hit) { hit.n++; if (hit.treat === 'none' || hit.n > 1) continue; }
    if (k === 'WARSTART') e.wars++; else if (k === 'CIVILWARWON') e.civilwars++; else if (k === 'SECESSION') e.secessions++;
    else if (k === 'BANKRUPTCY') {                            // a chain with < 13 months between neighbours is one episode (TESTBED_METRICS §1)
      const d = Date.parse(p[3]); const prev = lastBank.get(p[2]);
      if (!(prev != null && Number.isFinite(d) && d - prev < 395 * 864e5)) e.bankruptcies++;
      lastBank.set(p[2], d);
    }
  }
  for (const x of mine) {
    if (!x.n) throw new Error(`health_exclusions.json ${x.id}: matched no line of ${rel}/events.tsv - the exclusion is stale or mistyped`);
    EXCL_USED.set(x.id, { run: rel, lines: x.n, treat: x.treat, what: `${x.event} ${x.country} ${x.from}…${x.to}` });
  }
  return e;
}
// H60: the run's own error.log mirror (logs_live/error.log, never the shared ring) as CLASSES — the line without its timestamp, every quoted
// string, number and handle reduced to a token (error_classes.mjs's rule, F250), so one bug firing on many countries is one class. Kept: classes
// with ≥ 5 lines.
const errCls = l => l.replace(/^\[\d\d:\d\d:\d\d\]/, '').replace(/'[^']*'/g, "'S'").replace(/"[^"]*"/g, '"S"').replace(/\b\d+(\.\d+)*\b/g, 'N').replace(/\s+/g, ' ').trim();
function errorClasses(runDir) {
  const f = path.join(runDir, 'logs_live/error.log'); if (!fs.existsSync(f)) return null;
  const by = {}; for (const l of fs.readFileSync(f, 'utf8').split(/\r?\n/)) { if (!l.trim()) continue; const c = errCls(l); by[c] = (by[c] || 0) + 1; }
  return Object.fromEntries(Object.entries(by).filter(([, n]) => n >= 5));
}
// H63: dam_slots.mjs per session and setup (its own book's slots, v17 summaries); a run's "BREACHES: N" line. Config arms only.
function damBreaches(runs) {
  const out = {}, bySes = {};
  for (const r of runs) { const [ses, run] = r.split('/'); (bySes[ses + ':' + run.replace(/^run\d+_/, '')] ??= []).push(run); }
  for (const [spec, rr] of Object.entries(bySes)) {
    const res = spawnSync(process.execPath, [path.join(HERE, 'dam_slots.mjs'), spec], { encoding: 'utf8', maxBuffer: 1 << 26 });
    let cur = null;
    for (const line of (res.stdout || '').split(/\r?\n/)) {
      const m = /^(run\d+_\S+):/.exec(line); if (m) cur = m[1];
      const b = /^\s+BREACHES: (\d+)/.exec(line); if (b && cur && rr.includes(cur)) out[spec.split(':')[0] + '/' + cur] = +b[1];
    }
  }
  return out;
}
function keptMil(runDir) {                                     // the 1936 army and navy of a pre-v22 run, from its kept final save
  const sv = path.join(runDir, 'saves'); if (!fs.existsSync(sv)) return null;
  const kept = fs.readdirSync(sv).filter(f => f.endsWith('.v3')).sort(); if (!kept.length) return null;
  const out = path.join(CACHE, 'kept', runDir.split(path.sep).slice(-2).join('__') + '__' + kept.at(-1).replace(/\.v3$/, '') + '.json.gz');
  if (!fs.existsSync(out)) {
    if (NO_MELT) return null;
    fs.mkdirSync(path.dirname(out), { recursive: true });
    const tmp = out.replace(/\.gz$/, '');
    const r = spawnSync(process.execPath, [path.join(REPO, 'tools/testbed/save_state_summary.mjs'), path.join(sv, kept.at(-1)), '--out', tmp], { encoding: 'utf8', maxBuffer: 1 << 26 });
    if (r.status !== 0) { console.error(`WARN: summarising ${kept.at(-1)} of ${runDir} failed: ${(r.stderr || '').slice(-300)}`); return null; }
    fs.writeFileSync(out, zlib.gzipSync(fs.readFileSync(tmp))); fs.unlinkSync(tmp);
  }
  return readSum(out);
}
function profile(rel) {
  const runDir = path.join(SES, rel);
  const cf = path.join(CACHE, rel.replace(/[\\/]/g, '__') + '.json');
  const idx = indexRun(runDir); const stamp = Object.values(idx).map(f => fs.statSync(f).mtimeMs).reduce((a, x) => Math.max(a, x), 0);
  // the events are re-read on every call (cheap), so an exclusion added or removed applies without rebuilding the cached profile
  if (fs.existsSync(cf)) { const c = JSON.parse(fs.readFileSync(cf, 'utf8')); if (c.v === PROFILE_VERSION && c.stamp === stamp) { c.events = events(runDir); return c; } }
  const p = { v: PROFILE_VERSION, stamp, run: rel, years: {} };
  for (const Y of DECADES) {
    const d = firstOf(idx, Y); if (!d) continue;
    const s = readSum(idx[d]); p.summary_version ??= s.save_summary_version;
    p.years[Y] = yearProfile(s, Y === 1936);
    if (Y === 1936 && !p.years[Y].mil) {
      const k = keptMil(runDir);
      if (k && /^193[67]\./.test(k.provenance.date)) {
        const C = Object.entries(k.countries).filter(([key, c]) => isMain(key, c)).sort((a, b) => (b[1].gdp || 0) - (a[1].gdp || 0));
        p.years[Y].mil = worldMil(k, C.slice(0, 5)); p.years[Y].mil.from = 'kept ' + k.provenance.date;
        const sup = C.map(([, c]) => c.supply_ships).filter(v => v != null); if (sup.length) p.years[Y].supply = sup.reduce((a, x) => a + x, 0);
      }
    }
  }
  const first = Object.keys(idx).sort((a, b) => a.split('.').reduce((x, v) => x * 100 + +v, 0) - b.split('.').reduce((x, v) => x * 100 + +v, 0))[0];
  // the cohort needs a summary of the start: a leg that begins later has none, and H45 and H46 then read n/a
  p.unrec1836 = first && +first.split('.')[0] <= 1838 ? Object.entries(readSum(idx[first]).countries).filter(([k, c]) => isMain(k, c) && c.country_type === 'unrecognized').map(([k]) => k) : null;
  if (p.unrec1836) for (const y of Object.values(p.years)) {
    const alive = p.unrec1836.filter(k => k in y.indep && !CHINESE.has(k)); y.unrec = { n: alive.length, gdp: alive.reduce((a, k) => a + y.indep[k], 0) };
  }
  p.events = events(runDir);
  p.errors = errorClasses(runDir);
  try { p.resumes = +JSON.parse(fs.readFileSync(path.join(runDir, 'meta.json'), 'utf8')).resumes || 0; } catch { p.resumes = null; }
  fs.mkdirSync(CACHE, { recursive: true }); fs.writeFileSync(cf, JSON.stringify(p));
  return p;
}

// ---------------------------------------------------------------- the rules
// ratio  — the arm's median ÷ the reference's median outside [lo, hi]; `sep`: every arm run beyond the reference's whole range on that side;
//          `need` = how many CONSECUTIVE reading years must violate; `floor` = the reference median below which the item is immaterial
// diff   — the arm's median − the reference's, in the metric's own unit (pp), outside [lo, hi]; same `sep`, `need`
// absent — present (≥ `min`) in EVERY reference run and in at most ¼ of the arm's (with ¾ of the reference a one-run arm tripped on a quarter of
//          the items in the hold-out test: a seed's own absences); a ONE-run arm is judged only where the metric sets `n1min` and every
//          reference run holds at least that many (a single seed lacking a country or a technology that 7 of 8 vanilla runs have is noise)
// excess — an event count: the arm's median above both `f` × the reference median and the reference maximum, by at least `floor`
// zero   — must be 0 in every arm run
const M = (id, name, o) => ({ id, name, ...o });
const val = (y, f) => y == null ? null : f(y);
const METRICS = [
  // ---- the army and the navy
  // the army and the navy every decade from v22 runs on; a pre-v22 run reads 1936 alone (from its kept save), and the need is capped to it
  M('H01', 'battalions, world', { years: DECADES, get: y => val(y.mil, m => m.world.battalions), rule: 'ratio', lo: 0.5, hi: 2, sep: true, need: 2 }),
  M('H02', 'battalions, the top 5 by GDP', { years: DECADES, get: y => val(y.mil, m => m.top5.battalions), rule: 'ratio', lo: 0.5, hi: 2, sep: true, need: 2 }),
  M('H03', 'warships\' hit points, world', { years: DECADES, get: y => val(y.mil, m => m.world.ship_hp), rule: 'ratio', lo: 0.65, hi: 1.5, sep: true, need: 2 }),   // lo 0.7 → 0.65 (2026-12-08, F330 hold-out)
  M('H04', 'warships\' hit points, the top 5 by GDP', { years: DECADES, get: y => val(y.mil, m => m.top5.ship_hp), rule: 'ratio', lo: 0.6, hi: 1.7, sep: true, need: 2 }),
  // H07 (2026-12-24; the user, after 1.2.d18's first run: early ironclads beside dreadnoughts in a 1922 British fleet): H03 and H04 see a weak navy,
  // not an aged one. Britain alone, very obsolete: vanilla 3% in 1922 and 23% in 1935, 1.2.d16 67% and 65%. Over the top 5 the gap
  // shrinks (vanilla 15% in 1926, 19% in 1936; 1.2.d16 31%, 30%) and vanilla's own seeds spread 1–38%. Hold-out at +10 pp: 1 false alarm in 8
  // (run 4); 1.2.d16's six runs do not trip it, 1.2.d18's run 1 does (1916, 1926). A proposal until ruled
  M('H07', 'warships very obsolete by their owners\' own technologies, the top 5 by GDP (pp)', { years: DECADES.filter(y => y >= 1886), get: y => val(y.mil, m => m.top5.very_pct), rule: 'diff', lo: -100, hi: 10, sep: true, need: 2 }),
  M('H05','unit types and ship classes in service, world', { years: [1906, 1936], each: y => val(y.mil, m => ({ ...prefix('unit ', m.units), ...prefix('ship ', m.classes) })), rule: 'absent', min: 1, floorMed: 5, n1min: 10 }),
  M('H06', 'supply ships available, world', { years: DECADES, get: y => y.supply, rule: 'ratio', lo: 0.5, hi: 2, sep: true, need: 2 }),
  // ---- the economy's structure
  M('H10', 'world output of each good (base-priced)', { years: DECADES, each: y => y.goods, rule: 'ratio', lo: 1 / 4, hi: 4, sep: true, need: 2, share: 0.005 }),   // ⅓–3 → ¼–4 (2026-12-08, F330 hold-out)
  M('H11', 'world levels of each building type (a tiered industry as one)', { years: DECADES, each: y => y.bld, rule: 'ratio', lo: 1 / 4, hi: 4, sep: true, need: 2, floor: 50,   // ⅓–3 → ¼–4 (2026-12-08, F330 hold-out); the tight list unchanged
   
    tight: { building_shipyard: [0.5, 2], building_naval_logistics_center: [0.5, 2], building_construction_sector: [0.5, 2], building_port: [0.5, 2],
             building_railway: [0.5, 2], building_naval_administration: [0.5, 2], building_barrack: [0.5, 2], building_conscription_center: [0.5, 2],
             building_government_administration: [0.5, 2], building_university: [0.5, 2] } }),
  M('H12', 'sector shares of value added, world (pp)', { years: [1886, 1936], each: y => y.sect_world, rule: 'diff', lo: -10, hi: 10, sep: true, need: 1 }),
  M('H13', 'sector shares of value added, the top 10 by GDP (pp)', { years: [1886, 1936], each: y => y.sect_top10, rule: 'diff', lo: -12, hi: 12, sep: true, need: 1 }),
  M('H14', 'infrastructure shortfall, world (% of usage)', { years: DECADES.filter(y => y >= 1866), get: y => y.infra_short, rule: 'diff', lo: -100, hi: 10, sep: true, need: 2 }),
  // vanilla's own top-5 electricity spreads tenfold by seed (137–3,109 in 1916): only a collapse or an explosion at the end is read
  M('H16', 'electricity output, the top 5 by GDP', { years: [1936], get: y => y.elec_top5, rule: 'ratio', lo: 0.2, hi: 5, sep: true, need: 1, floor: 500 }),
  M('H17', 'private share of the world construction speed (pp)', { years: [1886, 1906, 1936], get: y => y.private_construction, rule: 'diff', lo: -20, hi: 20, sep: true, need: 2 }),   // need 1 → 2 (2026-12-08, F330 hold-out)
  M('H15', 'companies, world', { years: [1886, 1936], get: y => y.companies, rule: 'ratio', lo: 0.5, hi: 2, sep: true, need: 1 }),
  // ---- society
  M('H20', 'world population', { years: [1886, 1936], get: y => y.pop, rule: 'ratio', lo: 0.93, hi: 1.07, sep: true, need: 1 }),
  M('H21', 'standard of living, population-weighted world mean', { years: [1886, 1936], get: y => y.sol, rule: 'diff', lo: -2, hi: 2, sep: true, need: 1 }),
  M('H22', 'literacy, population-weighted world mean (pp)', { years: [1886, 1936], get: y => y.lit, rule: 'diff', lo: -8, hi: 8, sep: true, need: 2 }),   // need 1 → 2: 1886 and 1936 both (2026-12-08, F330 hold-out)
  M('H23', 'civil wars won and secessions per century', { run: p => p.events && p.events.civilwars + p.events.secessions, rule: 'excess', f: 2, floor: 10 }),
  // ---- money
  M('H30', 'bankruptcies per century (chains < 13 months as one)', { run: p => p.events?.bankruptcies, rule: 'excess', f: 2, floor: 10 }),
  M('H31', 'share of world GDP in countries at ≥ 90% of their credit limit (pp)', { years: DECADES.filter(y => y >= 1856), get: y => y.debt_share, rule: 'diff', lo: -100, hi: 10, sep: true, need: 2 }),
  M('H32', 'building subsidies, share of government expense (pp)', { years: [1886, 1906, 1936], get: y => y.subs_share, rule: 'diff', lo: -10, hi: 10, sep: true, need: 1 }),
  // ---- the map
  // aggregates only (§10.170): how many countries there are and how the world's GDP is split, never whether one of them exists
  M('H40', 'countries, total (not decentralized)', { years: [1886, 1936], get: y => y.countries, rule: 'ratio', lo: 0.8, hi: 1.25, sep: true, need: 1 }),
  M('H41', 'states of decentralized nations (colonisation pace)', { years: [1876, 1896], get: y => y.dec_states, rule: 'ratio', lo: 0.5, hi: 2, sep: true, need: 1 }),
  M('H47', 'independent countries, total', { years: [1886, 1936], get: y => Object.keys(y.indep).length, rule: 'ratio', lo: 0.6, hi: 1.6, sep: true, need: 1 }),
  M('H48', 'subjects\' share of world GDP (pp)', { years: [1886, 1936], get: y => { const t = Object.values(y.tags).reduce((a, x) => a + x, 0) * y.gdp; return t ? 100 * (1 - Object.values(y.indep).reduce((a, x) => a + x, 0) / t) : null; }, rule: 'diff', lo: -15, hi: 15, sep: true, need: 2 }),
  M('H42', 'the five great powers of 1836 still exist', { years: [1886, 1936], each: y => Object.fromEntries(Object.entries(POWERS_1836).map(([n, t]) => [n, t.some(k => k in y.tags) ? 1 : 0])), rule: 'absent', min: 1, floorMed: 1 }),
  M('H45', 'countries unrecognized in 1836 still independent (not Chinese)', { years: [1936], get: y => y.unrec?.n, rule: 'ratio', lo: 0.5, hi: 2, sep: true, need: 1 }),
  M('H46', 'their combined share of world GDP (%; not Chinese)', { years: [1886, 1936], get: y => y.unrec ? 100 * y.unrec.gdp / y.gdp : null, rule: 'ratio', lo: 1 / 3, hi: 3, sep: true, need: 2 }),   // £ → share of the world (2026-12-22); vanilla's own runs spread widely
  // the share of the arm's runs in which the country exists at any decade reading. Germany and Italy: under half is weird (the user, 2026-12-22, whatever
  // vanilla does: its eight 1.15.3 runs form them in 5 and 3); Scandinavia: much lower expectations, only never (Claude's reading). Judged from 4 runs up
  M('H44', 'unifications formed, share of the runs', { special: 'formed', minRuns: 4, items: { Germany: ['GER', 0.5], Italy: ['ITA', 0.5], Scandinavia: ['SCA', 0.1] } }),
  M('H43', 'wars started per century', { run: p => p.events?.wars, rule: 'ratio1', lo: 0.5, hi: 2, sep: true }),
  // ---- technology
  M('H50', 'technologies anyone holds by 1936', { years: [1936], each: y => y.techs ? Object.fromEntries(y.techs.map(t => [t, 1])) : null, rule: 'absent', min: 1, floorMed: 1, missingIsZero: true }),
  // ---- the run itself
  M('H60', 'error-log classes (each run own mirror)', { special: 'errors', min: 20, ratio: 10, minLines: 1000 }),
  M('H61', 'crash resumes per run', { run: p => p.resumes, rule: 'excess', f: 2, floor: 2 }),
  M('H62', 'live pop objects at the end (tick cost)', { years: [1936], get: y => y.popobj, rule: 'ratio', lo: 0, hi: 1.15, sep: true, need: 1 }),
  M('H63', 'dam slot breaches (dam_slots.mjs)', { special: 'dams' }),
];
function prefix(p, o) { return Object.fromEntries(Object.entries(o || {}).map(([k, v]) => [p + k, v])); }

const fmt = v => v == null || !Number.isFinite(v) ? '—' : Math.abs(v) >= 1e6 ? (v / 1e6).toFixed(2) + 'M' : Math.abs(v) >= 1e4 ? (v / 1e3).toFixed(0) + 'k' : Math.abs(v) >= 100 ? v.toFixed(0) : v.toFixed(2);
const fin = v => v.filter(x => x != null && Number.isFinite(x));
// one reading: is it violated, and why
function judge(m, A, R, item) {
  const a = fin(A), r = fin(R);
  if (!a.length || !r.length) return { na: true };
  const am = med(a), rm = med(r), rmin = Math.min(...r), rmax = Math.max(...r);
  const base = { am, rm, rmin, rmax, n: a.length, nr: r.length };
  if (m.rule === 'ratio' || m.rule === 'ratio1') {
    if (m.floor != null && rm < m.floor) return { ...base, immaterial: true };
    const [lo, hi] = m.tight?.[item] ?? [m.lo, m.hi];
    if (rm <= 0) return am > 0 && !(m.floor > 0) ? base : { ...base, immaterial: true };
    const q = am / rm; const low = q < lo, high = q > hi;
    const sepLo = Math.max(...a) < rmin, sepHi = Math.min(...a) > rmax;
    return { ...base, q, lo, hi, bad: (low && (!m.sep || sepLo)) || (high && (!m.sep || sepHi)) };
  }
  if (m.rule === 'diff') {
    const d = am - rm; const sepLo = Math.max(...a) < rmin, sepHi = Math.min(...a) > rmax;
    return { ...base, d, bad: (d < m.lo && (!m.sep || sepLo)) || (d > m.hi && (!m.sep || sepHi)) };
  }
  if (m.rule === 'excess') return { ...base, bad: am > Math.max(m.f * rm, rmax) && am - rm >= m.floor };
  return { na: true };
}
function evaluate(arm, ref, applyRulings = false) {
  const out = []; const seenRuled = new Set();
  const ruled = (m, it) => { if (!applyRulings) return null; const r = rulingOf(m, it); if (r) seenRuled.add(r.id); return r; };
  const refFor = (m, it) => { const r = ruled(m, it); if (r?.outcome !== 'rereference') return ref;
    if (!REREF.has(r.ref)) REREF.set(r.ref, group(r.ref).map(profile));
    RULED_USED.set(r.id, `${r.metric} ${r.item}: judged against ${r.ref} (${REREF.get(r.ref).length} runs), re-referenced`); return REREF.get(r.ref); };
  for (const m of METRICS) {
    if (ONLY && !ONLY.includes(m.id)) continue;
    if (m.special === 'errors') { out.push(...errorRows(m, arm, ref)); continue; }
    if (m.special === 'dams') { out.push(...damRows(m, arm)); continue; }
    if (m.special === 'formed') { out.push(...formedRows(m, arm, ref, ruled)); continue; }
    if (m.run) { const j = judge(m.rule === 'ratio1' ? { ...m, rule: 'ratio' } : m, arm.map(m.run), ref.map(m.run)); out.push({ m, item: null, years: { all: j }, bad: !!j.bad }); continue; }
    if (m.rule === 'absent') {
      for (const Y of m.years) {
        const ra = ref.map(p => val(p.years[Y], m.each)), aa = arm.map(p => val(p.years[Y], m.each));
        if (ra.some(x => x == null) || aa.some(x => x == null)) { out.push({ m, item: null, years: { [Y]: { na: true } }, bad: false }); continue; }
        const items = new Set(ra.flatMap(Object.keys));
        for (const it of items) {
          const rv = ra.map(o => o[it] ?? 0), av = aa.map(o => o[it] ?? 0);
          if (med(rv) < m.floorMed) continue;
          if (ruled(m, it)?.outcome === 'ignore') { RULED_USED.set(rulingOf(m, it).id, `${m.id} ${it}: ignored`); continue; }
          const rp = rv.filter(v => v >= m.min).length / rv.length, ap = av.filter(v => v >= m.min).length / av.length;
          const j = { rp, ap, rm: med(rv), am: med(av), rmin: Math.min(...rv), bad: rp === 1 && ap <= 0.25 && (av.length >= 2 || (m.n1min != null && Math.min(...rv) >= m.n1min)) };
          if (j.bad || SHOW_ALL) out.push({ m, item: it, years: { [Y]: j }, bad: j.bad });
        }
      }
      continue;
    }
    const itemsOf = Y => m.each ? [...new Set(ref.flatMap(p => Object.keys(val(p.years[Y], m.each) ?? {})))] : [null];
    const items = new Set(m.years.flatMap(itemsOf));
    for (const it of items) {
      if (ruled(m, it)?.outcome === 'ignore') { RULED_USED.set(rulingOf(m, it).id, `${m.id} ${it}: ignored`); continue; }
      const R0 = refFor(m, it);
      const years = {}; let run = 0, worst = 0;
      for (const Y of m.years) {
        const get = p => { const y = p.years[Y]; if (!y) return null; if (!m.each) return m.get(y); const o = m.each(y); return o == null ? null : (o[it] ?? 0); };
        let j = judge(m, arm.map(get), R0.map(get), it);
        if (m.share && !j.na) { const tot = med(R0.map(p => Object.values(p.years[Y]?.goods ?? {}).reduce((a, x) => a + x, 0))); if (j.rm < m.share * tot) j = { ...j, immaterial: true, bad: false }; }
        const acc = ruled(m, it); if (acc?.outcome === 'accept') {
          if (m.rule !== 'ratio') throw new Error(`health_item_rulings.json ${acc.id}: 'accept' reads ratio metrics only, ${m.id} is ${m.rule}`);
          if (j.bad && (j.q < 1 ? j.q >= acc.ratio : j.q <= acc.ratio)) { j = { ...j, bad: false }; RULED_USED.set(acc.id, `${m.id}${it ? ' ' + it : ''}: accepted to ${acc.ratio}× of vanilla (${Y}: ${j.q.toFixed(2)}×)`); }
        }
        years[Y] = j; run = j.bad ? run + 1 : 0; worst = Math.max(worst, run);
      }
      // a pre-v22 run has its army and navy at 1936 only: the need is capped at the readings that exist
      const have = Object.values(years).filter(j => !j.na && !j.immaterial).length;
      const bad = worst >= Math.max(1, Math.min(m.need ?? 1, have));
      if (bad || SHOW_ALL) out.push({ m, item: it, years, bad });
    }
  }
  if (applyRulings) for (const r of RULINGS) if (!seenRuled.has(r.id) && (!ONLY || ONLY.includes(r.metric)))
    throw new Error(`health_item_rulings.json ${r.id}: ${r.metric} ${r.item} matched no item - the ruling is stale or mistyped`);
  return out;
}
// H60: a class in EVERY arm run (≥ min lines each) and in NO reference run; or in both at ≥ ratio × the reference's median and ≥ minLines.
// Judged only on the same game version (CLAUDE.md §2.12: a class is judged against vanilla runs of the same version).
const gameOf = rel => (/_g(\d{4})[-_]/.exec(rel) || [])[1] || '?';
function errorRows(m, arm, ref) {
  const ga = new Set(arm.map(p => gameOf(p.run))), gr = new Set(ref.map(p => gameOf(p.run)));
  if ([...ga].some(g => !gr.has(g))) return SHOW_ALL ? [{ m, item: 'not judged: the game version of the arm differs from the reference', years: { run: { na: true } }, bad: false }] : [];
  const A = arm.filter(p => p.errors), R = ref.filter(p => p.errors); if (!A.length || !R.length) return [];
  // a ONE-run arm is not judged: a single seed carries classes no vanilla run has, even at thousands of lines (its own event chains — the
  // hold-out test raised 1–3 a run at ≥ 1,000 lines). The first-run smoke check walks a single run's classes by hand (CLAUDE.md §2.12).
  if (A.length < 2) return SHOW_ALL ? [{ m, item: 'not judged on a one-run arm (the smoke check reads it)', years: { run: { na: true } }, bad: false }] : [];
  const rows = [];
  for (const c of new Set(A.flatMap(p => Object.keys(p.errors)))) {
    const a = A.map(p => p.errors[c] ?? 0), r = R.map(p => p.errors[c] ?? 0);
    const onlyOurs = Math.min(...a) >= m.min && Math.max(...r) === 0;
    const higher = Math.min(...r) > 0 && med(a) >= m.ratio * med(r) && med(a) >= m.minLines;
    if (onlyOurs || higher) rows.push({ m, item: c.slice(0, 160), years: { run: { am: med(a), rm: med(r), rmin: Math.min(...r), rmax: Math.max(...r), bad: true } }, bad: true });
  }
  return rows;
}
// H63: any breach in any run of a config arm
function damRows(m, arm) {
  const cfg = arm.filter(p => !/_vanilla$|_control$/.test(p.run)); if (!cfg.length) return [];
  const b = damBreaches(cfg.map(p => p.run)); const runs = Object.entries(b);
  if (!runs.length) return SHOW_ALL ? [{ m, item: 'no dam slot reading (pre-v17 summaries or no dams)', years: { run: { na: true } }, bad: false }] : [];
  const tot = runs.reduce((a, [, n]) => a + n, 0);
  return tot || SHOW_ALL ? [{ m, item: runs.map(([r, n]) => r.split('/')[1] + ' ' + n).join(', '), years: { run: { am: tot, rm: 0, rmin: 0, rmax: 0, bad: tot > 0 } }, bad: tot > 0 }] : [];
}
// H44: in how many runs each unification formed; tripped when the share is UNDER its line. An arm under `minRuns` is printed, never judged
// An 'accept' ruling (2026-12-25, A7) names the accepted SHARE of the runs: the item trips again only under it
function formedRows(m, arm, ref, ruled) {
  const n = (ps, tag) => ps.filter(p => Object.values(p.years).some(y => tag in y.tags)).length;
  return Object.entries(m.items).map(([item, [tag, lo]]) => { const a = n(arm, tag), acc = ruled(m, item); let bad = arm.length >= m.minRuns && a / arm.length < lo;
    if (bad && acc?.outcome === 'accept' && a / arm.length >= acc.ratio) { bad = false; RULED_USED.set(acc.id, `${m.id} ${item}: accepted to ${acc.ratio * 100}% of the runs (formed in ${a} of ${arm.length})`); }
    return { m, item, years: { century: { formed: a, of: arm.length, refFormed: n(ref, tag), refOf: ref.length, lo, judged: arm.length >= m.minRuns, bad } }, bad }; }).filter(r => r.bad || SHOW_ALL);
}
function show(rows, label) {
  const bad = rows.filter(r => r.bad);
  console.log(`\n=== ${label}: ${bad.length ? bad.length + ' VIOLATION(S)' : 'no violation'} in ${METRICS.filter(m => !ONLY || ONLY.includes(m.id)).length} metrics${SHOW_ALL ? ' (every check printed)' : ''}`);
  for (const r of (SHOW_ALL ? rows : bad)) {
    const ys = Object.entries(r.years).map(([Y, j]) => {
      if (j.na) return `${Y} n/a`;
      const tag = j.bad ? '✖' : j.immaterial ? '·' : ' ';
      if ('formed' in j) return `${Y}${tag} formed in ${j.formed} of ${j.of} runs (line: ${j.lo * 100}% of them; vanilla ${j.refFormed} of ${j.refOf})${j.judged ? '' : ' — too few runs to judge'}`;
      if ('rp' in j) return `${Y}${tag} vanilla in ${(100 * j.rp).toFixed(0)}% of runs (median ${fmt(j.rm)}), this arm in ${(100 * j.ap).toFixed(0)}% (median ${fmt(j.am)})`;
      if ('q' in j) return `${Y}${tag} ${fmt(j.am)} / ${fmt(j.rm)} = ${j.q.toFixed(2)} [vanilla ${fmt(j.rmin)}–${fmt(j.rmax)}]`;
      if ('d' in j) return `${Y}${tag} ${fmt(j.am)} − ${fmt(j.rm)} = ${j.d >= 0 ? '+' : ''}${j.d.toFixed(1)} [vanilla ${fmt(j.rmin)}–${fmt(j.rmax)}]`;
      return `${Y}${tag} ${fmt(j.am)} vs ${fmt(j.rm)} [vanilla ${fmt(j.rmin)}–${fmt(j.rmax)}]`;
    });
    console.log(`${r.bad ? '✖' : ' '} ${r.m.id} ${r.m.name}${r.item ? ' — ' + r.item : ''}\n      ${ys.join('\n      ')}`);
  }
  return bad;
}

// ---------------------------------------------------------------- main
const group = spec => { const [g, setup = ''] = spec.split(':'); const r = usableRuns(SES, g, setup); reportDropped(r.dropped); return r.runs; };
const refRuns = group(argOf('--ref', VANILLA_REF)); const ref = refRuns.map(profile);
console.log(`reference: ${refRuns.length} run(s) of ${argOf('--ref', VANILLA_REF)} (summary v${[...new Set(ref.map(p => p.summary_version))].join('/')})`);
const json = {};
if (HOLDOUT) {
  const counts = {};
  ref.forEach((p, i) => { const rows = evaluate([p], ref.filter((_, j) => j !== i)); const bad = show(rows, `hold-out ${p.run}`); for (const r of bad) counts[r.m.id + (r.item ? ' ' + r.item : '')] = (counts[r.m.id + (r.item ? ' ' + r.item : '')] || 0) + 1; });
  console.log('\n=== hold-out false alarms, by check (of ' + ref.length + ' runs):'); for (const [k, n] of Object.entries(counts).sort((a, b) => b[1] - a[1])) console.log(`  ${n}  ${k}`);
  json.holdout = counts;
}
for (const spec of all('--arm')) {
  const [label, g] = spec.includes('=') ? spec.split(/=(.*)/s) : [spec, spec];
  const runs = group(g); const arm = runs.map(profile);
  const bad = show(evaluate(arm, ref, true), `${label} (n = ${runs.length})`);
  json[label] = bad.map(r => ({ id: r.m.id, name: r.m.name, item: r.item, years: r.years }));
}
if (UNKNOWN_SHIPS.size) console.log(`\nWARN H07: ship classes not in the game's ship types, left out of the share (profiles built this call only): ${[...UNKNOWN_SHIPS].join(', ')}`);
if (EXCL_USED.size) {
  console.log('\n=== user-sanctioned exclusions applied (health_exclusions.json):');
  for (const [id, u] of EXCL_USED) console.log(`  ${id}  ${u.run}: ${u.what} — ${u.lines} line(s) counted as ${u.treat === 'one' ? 'one event' : 'none'}`);
  json.exclusions = Object.fromEntries(EXCL_USED);
}
if (RULED_USED.size) {
  console.log('\n=== user rulings on items applied (health_item_rulings.json):');
  for (const [id, w] of RULED_USED) console.log(`  ${id}  ${w}`);
  json.rulings = Object.fromEntries(RULED_USED);
}
if (argOf('--json', null)) fs.writeFileSync(argOf('--json'), JSON.stringify(json, null, 1));
