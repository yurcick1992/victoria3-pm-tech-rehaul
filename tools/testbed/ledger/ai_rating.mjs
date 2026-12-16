// AI-LEVER RATING — the user's four standards for AI-lever arms (2026-12-15; FINDINGS F344). Scored by ai_rating_score.mjs.
//  1 world GDP (mean of the yearly world GDP 1836-1935) + a slight hoard bonus: for every country of >= 0.5% world GDP, each year its
//    pool / GDP >= HOARD, the shortfall of its GDP per capita under the trend it had over the 10 years before the hoard began
//    (CAGR clamped 0-4%/yr), times its population, times BONUS_W. Scales with the hoard's length by construction.
//  2 army + navy power projection: army = sum battalions x (offense + defense)/2 of the unit type (game files, base stats,
//    NMilitary POWER_PROJECTION_DIVISOR: x manpower/1000, a full battalion = 1); navy = sum ships x ship_power_projection_add of the type.
//  3 infrastructure deficit: sum over states of max(0, usage - infrastructure), at 1900.1.1 + 1936.1.1.
//  4 inefficient building-level automation choice (the user, 2026-12-15): in every method group where the owner holds an automation method,
//    the levels whose chosen method falls short of the most profitable method the owner holds by more than 5% of the plain method's wage
//    bill a level, at the building's own wage and its market's prices (automating where it loses AND staying manual where automation
//    pays); share of eligible levels, mean over the market dumps 1880..1935 that exist; the weekly loss in GBP beside it.
// The methods are read from the run's kept build, mod_sched_<setup> (a batch launched with -KeepMods).
// A run missing yearly summaries (an archiver stop): the missing years' world GDP is interpolated geometrically between the nearest
// readings, every other field carries the year before, and the filled years are printed to stderr.
// usage: node tools/testbed/ledger/ai_rating.mjs <label>=<runDir>[+<contDir>@<fromYear>] ...   (runDir relative to tools/testbed/sessions)
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
const REPO = 'C:/claude-code/victoria 3 PM and tech rehaul', TOOLS = REPO + '/tools', SES = TOOLS + '/testbed/sessions';
const GAME = 'C:/Program Files (x86)/Steam/steamapps/common/Victoria 3/game';
const { parse } = await import('file:///' + TOOLS + '/lib_pdx_script.mjs');
const { wageUnits } = await import('file:///' + TOOLS + '/lib_wage_model.mjs');
const HOARD = 0.5, BONUS_W = 0.5, AUTO_YEARS = [1880, 1890, 1900, 1910, 1920, 1930, 1935];
const BASE = Object.fromEntries(readFileSync(TOOLS + '/goods_prices.tsv', 'utf8').split(/\r?\n/).filter(l => l && !l.startsWith('#')).map(l => l.split('\t')).map(([g, p]) => [g, +p]));
const word = v => v?.s?.replace(/^"|"$/g, '');
const blockOf = (st, k) => st.find(s => s.k === k)?.v?.b;
const words = b => (b || []).map(s => word(s.v)).filter(Boolean);
// ---- unit power projection (base stats; the mod does not touch these files)
const PPU = {}, PPS = {};
{ const t = readFileSync(GAME + '/common/combat_unit_types/00_land_combat_unit_types.txt', 'utf8');
  for (const blk of t.split(/^(?=combat_unit_type_)/m)) { const k = /^combat_unit_type_([a-z_]+) = \{/.exec(blk); if (!k) continue;
    const o = /unit_offense_add = (\d+)/.exec(blk), d = /unit_defense_add = (\d+)/.exec(blk); PPU[k[1]] = ((o ? +o[1] : 0) + (d ? +d[1] : 0)) / 2; }
  const s = readFileSync(GAME + '/common/ship_types/00_ship_types.txt', 'utf8');
  for (const blk of s.split(/^(?=ship_type_)/m)) { const k = /^ship_type_([a-z_]+) = \{/.exec(blk); if (!k) continue;
    const p = /ship_power_projection_add = (\d+)/.exec(blk); PPS[k[1]] = p ? +p[1] : 0; } }
// ---- methods per built mod
const modCache = {};
function methods(setup) {
  if (modCache[setup]) return modCache[setup];
  const MODDIR = REPO + '/mod_sched_' + setup;
  const readDir = rel => { const out = {}, files = new Map();
    for (const root of [GAME, MODDIR]) { const d = join(root, rel); if (existsSync(d)) for (const f of readdirSync(d).filter(f => f.endsWith('.txt'))) files.set(f, join(d, f)); }
    for (const f of [...files.keys()].sort()) for (const s of parse(readFileSync(files.get(f), 'utf8'))) if (s.k && s.v?.b) out[s.k.replace(/^(INJECT|REPLACE):/, '')] = s.v.b;
    return out; };
  const PMR = readDir('common/production_methods'), PMG = readDir('common/production_method_groups'), B = readDir('common/buildings');
  const PM = {};
  for (const [k, p] of Object.entries(PMR)) {
    const r = { key: k, emp: {}, gin: {}, gout: {}, techs: words(blockOf(p, 'unlocking_technologies')) };
    for (const sc of blockOf(p, 'building_modifiers') || []) for (const m of sc.v?.b || []) {
      const v = +word(m.v); if (!Number.isFinite(v)) continue; let x;
      if ((x = /^building_employment_([a-z_]+)_add$/.exec(m.k))) r.emp[x[1]] = (r.emp[x[1]] || 0) + v;
      else if ((x = /^goods_input_([a-z_]+)_add$/.exec(m.k))) r.gin[x[1]] = (r.gin[x[1]] || 0) + v;
      else if ((x = /^goods_output_([a-z_]+)_add$/.exec(m.k))) r.gout[x[1]] = (r.gout[x[1]] || 0) + v; }
    r.wu = wageUnits(r.emp); r.head = Object.values(r.emp).reduce((a, n) => a + n, 0);
    r.outBase = Object.entries(r.gout).reduce((a, [g, q]) => a + q * (BASE[g] || 0), 0);
    r.lsKind = r.head < 0 ? ((r.gin.transportation || 0) > 0 ? 'transport' : ['coal', 'electricity', 'oil', 'tools', 'engines'].some(g => (r.gin[g] || 0) > 0) ? 'automation' : null) : null;
    PM[k] = r; }
  const BT = {};
  const SECT = new Set(["bg_staple_crops","bg_agriculture","bg_ranching","bg_plantations","bg_rubber","bg_mining","bg_gold_fields","bg_oil_extraction","bg_light_industry","bg_heavy_industry","bg_military_industry","bg_pmr_crafts","bg_arts","bg_logging","bg_fishing","bg_whaling"]);
  for (const [bk, b] of Object.entries(B)) {
    if (!SECT.has(word(b.find(s => s.k === "building_group")?.v))) continue;
    const gs = words(blockOf(b, 'production_method_groups')).map(gk => ({ group: gk, methods: words(blockOf(PMG[gk] || [], 'production_methods')).filter(k => PM[k]) }));
    BT[bk] = gs.slice(1); }
  return (modCache[setup] = { PM, BT });
}
const MKT = ['British Market', 'American Market', 'French Market', 'German Market', 'Belgian Market', 'Dutch Market', 'Japanese Market', 'Russian Market'];
const MKT_TAG = { 'British Market': ['GBR'], 'American Market': ['USA'], 'French Market': ['FRA'], 'German Market': ['GER', 'NGF', 'PRU'], 'Belgian Market': ['BEL'], 'Dutch Market': ['NET', 'UNL'], 'Japanese Market': ['JAP'], 'Russian Market': ['RUS'] };
const median = a => { const s = a.filter(Number.isFinite).sort((x, y) => x - y); return s.length ? (s.length % 2 ? s[s.length >> 1] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : NaN; };
function readPrices(dirs) { const out = {};
  for (const dir of dirs) { const f = join(dir, 'markets.tsv'); if (!existsSync(f)) continue;
    for (const line of readFileSync(f, 'utf8').split(/\r?\n/)) { const c = line.split('\t'); if (c.length < 8) continue; const d = String(c[1]); if (!/\.1\.1$/.test(d)) continue;
      const y = +d.split('.')[0]; if (!AUTO_YEARS.includes(y) || !MKT.includes(c[2])) continue; const p = +c[7]; if (p > 0) ((out[y] ||= {})[c[2]] ||= {})[c[4]] = p; } }
  return out; }
// automation not paying, one building type of one country
function autoLoss(M, bk, b, techs, price) {
  const groups = M.BT[bk]; if (!groups || !(b.levels > 0) || !(b.staffing > 0) || !b.pms) return [0, 0, 0, 0, 0];
  const { PM } = M; const L = b.levels;
  const pl = Object.entries(b.pms).filter(([m]) => PM[m]);
  const wuLevel = pl.reduce((a, [m, n]) => a + PM[m].wu * n, 0) / L;
  const outLevel = pl.reduce((a, [m, n]) => a + PM[m].outBase * n, 0) / L;
  const tau = outLevel > 0 ? Math.min(2, Math.max(0, (+b.va_out || 0) / (outLevel * b.staffing) - 1)) : 0;
  const wagesExact = (+b.goods_sales || 0) - (+b.goods_cost || 0) - (+b.profit || 0);
  const w = wuLevel > 0 && wagesExact > 0 ? wagesExact / (b.staffing * wuLevel) : NaN; if (!Number.isFinite(w)) return [0, 0, 0, 0, 0];
  // INEFFICIENT CHOICE (the user, 2026-12-15): in every method group where the owner holds at least one automation method, each level's
  // chosen method is compared with the most profitable method the owner holds in that group (plain, automation or transport alike), at the
  // building's own wage and its market's prices: gain = wages saved - extra inputs net of output, against the group's most labour-hungry
  // plain method. A level is inefficient if its method falls short of the best by more than TOL of that plain method's wage bill a level
  // (near-ties are not choices). Counts both automating where it loses and staying manual where automation would pay.
  const TOL = 0.05;
  let bad = 0, elig = 0, loss = 0, badAuto = 0, badNone = 0;
  for (const g of groups) {
    const held = g.methods.filter(k => !PM[k].techs.length || PM[k].techs.some(t => techs.has(t)));
    if (!held.some(k => PM[k].lsKind === 'automation')) continue;
    const plain = held.filter(k => !PM[k].lsKind); if (!plain.length) continue;
    const q = PM[plain.reduce((a, k) => PM[k].wu > PM[a].wu ? k : a, plain[0])];
    const gain = k => { const p = PM[k]; let cost = 0;
      for (const gd of new Set([...Object.keys(p.gin), ...Object.keys(p.gout), ...Object.keys(q.gin), ...Object.keys(q.gout)]))
        cost += (((p.gin[gd] || 0) - (q.gin[gd] || 0)) - ((p.gout[gd] || 0) - (q.gout[gd] || 0))) * price(gd);
      return w * (q.wu - p.wu) - cost * (1 + tau); };
    const G = Object.fromEntries(held.map(k => [k, gain(k)])); const best = Math.max(...Object.values(G)); const tol = TOL * w * q.wu;
    const f = Math.min(1, b.staffing / L);
    for (const k of g.methods) { const A = +b.pms[k] || 0; if (!A) continue; elig += A;
      const gk = k in G ? G[k] : gain(k);
      if (gk < best - tol) { if (globalThis.DBG) { const bk2 = Object.keys(G).find(x => G[x] === best); const key = bk + " | " + k + " -> " + bk2; DBG[key] = (DBG[key] || 0) + A; } bad += A; loss += A * (best - gk) * f; if (PM[k].lsKind === 'automation') badAuto += A; else badNone += A; } } }
  return [bad, elig, loss, badAuto, badNone];
}
const popOf = c => Object.values(c.strata || {}).reduce((a, n) => a + n, 0);
function readRun(label, spec) {
  // spec: dir[+contDir@fromYear]
  const [main, cont] = spec.split('+'); const parts = [{ dir: join(SES, main), from: 0, to: 9999 }];
  let setup = main.split('_').pop();
  if (cont) { const [cd, fy] = cont.split('@'); parts[0].to = +fy; parts.push({ dir: join(SES, cd), from: +fy, to: 9999 }); }
  const prices = readPrices(parts.map(p => p.dir)); const M = methods(setup);
  const Y = {};   // year -> record
  for (const p of parts) { const sd = join(p.dir, 'save_summaries');
    for (const fn of readdirSync(sd).filter(x => x.endsWith('.json.gz') && !x.includes('.partial.')).sort()) {
      let j; try { j = JSON.parse(gunzipSync(readFileSync(join(sd, fn))).toString('utf8')); } catch { continue; }
      const date = String(j.provenance?.date || ''); const [y, mo, d] = date.split('.').map(Number); if (!(mo === 1 && d === 1) && !(y === 1836)) continue;
      if (y < p.from || y >= p.to || Y[y]) continue;
      const C = j.countries || {}; const rec = { gdp: 0, army: 0, navy: 0, infra: 0, infraTot: 0, ctry: {} };
      for (const [tag, c] of Object.entries(C)) { const g = +c.gdp || 0; rec.gdp += g; const mil = c.military || {};
        for (const [u, n] of Object.entries(mil.units || {})) rec.army += n * (PPU[u] ?? 0);
        for (const [s, n] of Object.entries(mil.ship_classes || {})) rec.navy += n * (PPS[s] ?? 0);
        rec.ctry[tag] = { gdp: g, pop: popOf(c), pool: +c.investment_pool || 0 }; }
      rec.unknownUnits = Object.values(C).flatMap(c => [...Object.keys(c.military?.units || {}).filter(u => !(u in PPU)), ...Object.keys(c.military?.ship_classes || {}).filter(s => !(s in PPS))]);
      for (const s of Object.values(j.states || {})) rec.infraTot += +s.infrastructure || 0;
      for (const s of Object.values(j.states || {})) rec.infra += Math.max(0, (+s.infrastructure_usage || 0) - (+s.infrastructure || 0));
      globalThis.DBG = (process.env.DBG && y === 1935) ? (globalThis.DBGALL ||= {}) : null;
      if (AUTO_YEARS.includes(y)) { const mk = prices[y] || {};
        const mid = {}; for (const [name, tags] of Object.entries(MKT_TAG)) for (const t of tags) { const c = C[t]; if (c && c.market != null && !(c.market in mid)) { mid[c.market] = name; break; } }
        const fb = {}; for (const gd of Object.keys(BASE)) fb[gd] = median(Object.values(mk).map(m => m[gd]));
        let bad = 0, run = 0, loss = 0, ba = 0, bn = 0;
        for (const c of Object.values(C)) { const mn = mid[c.market]; const price = gd => { const v = mn && mk[mn]?.[gd]; return v > 0 ? v : (Number.isFinite(fb[gd]) ? fb[gd] : BASE[gd] || 0); };
          const techs = new Set(c.technologies_held || []);
          for (const [bk, b] of Object.entries(c.buildings || {})) { const [x, r, l, xa, xn] = autoLoss(M, bk, b, techs, price); bad += x; run += r; loss += l; ba += xa; bn += xn; } }
        rec.auto = { bad, run, loss, ba, bn }; }
      Y[y] = rec; } }
  // hoard bonus
  const years = Object.keys(Y).map(Number).sort((a, b) => a - b); const bonus = {}; const spells = [];
  const tags = new Set(years.flatMap(y => Object.keys(Y[y].ctry)));
  for (const t of tags) { let onset = null, pc0 = 0, g = 0, yrs = 0, lost = 0;
    for (const y of years) { const c = Y[y].ctry[t]; const big = c && c.gdp >= 0.005 * Y[y].gdp && c.pop > 0;
      const hoard = big && c.pool / c.gdp >= HOARD;
      if (hoard && onset === null) { onset = y; pc0 = c.gdp / c.pop; const b = Y[y - 10]?.ctry[t]; const pcb = b && b.pop > 0 ? b.gdp / b.pop : NaN;
        g = Number.isFinite(pcb) && pcb > 0 ? Math.min(0.04, Math.max(0, Math.pow(pc0 / pcb, 1 / 10) - 1)) : 0; yrs = 0; lost = 0; }
      if (hoard) { yrs++; const cf = pc0 * Math.pow(1 + g, y - onset); const gap = Math.max(0, cf - c.gdp / c.pop) * c.pop; bonus[y] = (bonus[y] || 0) + BONUS_W * gap; lost += gap; }
      else if (onset !== null) { spells.push({ t, onset, yrs, g, lost }); onset = null; } }
    if (onset !== null) spells.push({ t, onset, yrs, g, lost }); }
  for (let y = years[0]; y <= 1935; y++) if (!Y[y]) { let a = y - 1; while (!Y[a]) a--; let b = y + 1; while (!Y[b] && b < 1936) b++; if (Y[b]) { Y[y] = { ...Y[a], gdp: Y[a].gdp * Math.pow(Y[b].gdp / Y[a].gdp, (y - a) / (b - a)), filled: true }; } } { const fl = Object.keys(Y).filter(y => Y[y].filled); if (fl.length) process.stderr.write(`\n${label}: ${fl.length} missing years filled (${fl[0]}-${fl.at(-1)})\n`); } const gy = Object.keys(Y).map(Number).filter(y => y <= 1935).sort((a, b) => a - b);
  const meanGdp = gy.reduce((a, y) => a + Y[y].gdp, 0) / gy.length, meanBonus = gy.reduce((a, y) => a + (bonus[y] || 0), 0) / gy.length;
  const last = Y[1936] || Y[years[years.length - 1]], at = y => Y[y] || {};
  const ay = AUTO_YEARS.filter(y => Y[y]?.auto);
  return { gpath: Object.fromEntries(gy.map(y => [y, Y[y].gdp])), label, setup, years: gy.length, first: years[0], lastY: years[years.length - 1], meanGdp, meanBonus, gdp1896: at(1896).gdp, gdp1935: at(1935).gdp, bonus1935: bonus[1935] || 0,
    army1900: at(1900).army, navy1900: at(1900).navy, army: last.army, navy: last.navy,
    infra1900: at(1900).infra, infraEnd: last.infra, infraTot1900: at(1900).infraTot, infraTotEnd: last.infraTot, autoBadAuto: ay.reduce((a, y) => a + Y[y].auto.ba, 0) / (ay.length || 1), autoBadNone: ay.reduce((a, y) => a + Y[y].auto.bn, 0) / (ay.length || 1), autoBad: ay.reduce((a, y) => a + Y[y].auto.bad, 0) / (ay.length || 1), autoRun: ay.reduce((a, y) => a + Y[y].auto.run, 0) / (ay.length || 1),
    autoLoss: ay.reduce((a, y) => a + Y[y].auto.loss, 0) / (ay.length || 1), autoYears: ay.length,
    spells: spells.filter(s => s.yrs >= 1).sort((a, b) => b.lost - a.lost).slice(0, 4), unknown: [...new Set(years.flatMap(y => Y[y].unknownUnits))] };
}
const out = [];
for (const a of process.argv.slice(2)) { const i = a.indexOf('='); const r = readRun(a.slice(0, i), a.slice(i + 1)); out.push(r); process.stderr.write('.'); }
console.log(JSON.stringify(out));
if (globalThis.DBGALL) console.error(Object.entries(DBGALL).sort((a,b)=>b[1]-a[1]).slice(0,30).map(([k,v])=>v.toFixed(0).padStart(6)+"  "+k).join("\n"));
