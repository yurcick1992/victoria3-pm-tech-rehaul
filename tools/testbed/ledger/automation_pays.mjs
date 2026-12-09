// AUTOMATION UNDER LABOUR SHORTAGE — the standing check of BALANCE_FRAMEWORK §10.140 and the two adoption shares of CLAUDE.md §3.3
// (built 2026-12-09; the user: "Yes, build it"). Reads a batch's ordinary yearly save summaries (per country, per building type: levels,
// staffing, goods_sales / goods_cost / profit, salary_w, `pms`) and each run's markets.tsv; no kept saves needed. For the per-state reading
// on kept saves see automation_by_state.mjs (F321, F323).
//
// THE DEFINITIONS (CLAUDE.md §3.3, the user 2026-12-02; the same as automation_by_state.mjs):
//   · a LABOUR-SAVING method = a method outside a building's main group whose own employment sums below zero; TRANSPORT when it takes
//     transportation, AUTOMATION when it takes coal, electricity, oil, tools or engines (and no transportation);
//   · ELIGIBLE = the owner holds the technology of at least one such method of the kind in the group (a method with no technology is held);
//   · its GAIN per level per week against the group's most labour-hungry plain (not labour-saving) method the owner holds:
//       full building:  wages saved − added inputs (net of output change) × (1 + τ)
//       with the staffing gain (an understaffed building, staffing fraction f < 1): the same workers fill f · H ÷ H' of a level (capped at 1),
//       so gain = f'·(VA − Δinputs·(1+τ) − w·WU') − f·(VA − w·WU), VA the market value added of a fully staffed level ((goods_sales −
//       goods_cost) ÷ staffing), w the wage per wage unit, WU / WU' the wage units, H / H' the heads of a level under each method;
//     wages per wage unit are EXACT: (goods_sales − goods_cost − profit) ÷ (staffing × the building's mean wage units per level), §2.10;
//     τ (throughput) = base-priced output ÷ the active methods' base output at that staffing − 1, held to 0–2;
//   · ρ = added inputs ÷ wages saved = the wage multiple at which the method breaks even, input prices held (F323 addendum): pays ρ < 0.8,
//     marginal 0.8–1.2, loses > 1.2. A group's BEST method is its lowest ρ.
//   · prices: the owner's market at the dump (the eight instrumented markets of markets.tsv), the eight's median for every other country.
// SECTORS (by building group): farms (staple crops, agriculture, ranching), plantations (plantations, rubber), mining (mining, gold, oil),
// manufacturing (light, heavy, military industry, crafts, arts), logging, fishing (fishing, whaling). Everything else is left out.
//
//   node tools/testbed/ledger/automation_pays.mjs --arm <label>=<group> [--arm …] [--mod <built mod dir> | --mod vanilla] [--runs]
//        [--years 1880,1900,…] [--json <out.json>] [--raw]
//   --raw: each group is a comma list of <session>/<runNNN_setup> folders read as they are, probe legs included (a probe leg is
//          never economy data: read it only against its matched control leg from the same save)
//   <group> = a session, a comma list, or <session>/runNNN_<setup> folders, optionally :<setup> (lib_runs.usableRunsPooled).
//   --mod: the build whose methods the arm ran (default mod/, the canon's build); `vanilla` reads the game's files alone.
import { readdirSync, readFileSync, existsSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { usableRunsPooled } from './lib_runs.mjs';
import { MEMBER, MEMBER_FAMILY, POOL } from './lib_markets.mjs';
const here = dirname(fileURLToPath(import.meta.url));
const TOOLS = join(here, '..', '..'), REPO = join(TOOLS, '..'), SES = join(here, '..', 'sessions');
const { parse } = await import('file:///' + join(TOOLS, 'lib_pdx_script.mjs').replace(/\\/g, '/'));
const { wageUnits } = await import('file:///' + join(TOOLS, 'lib_wage_model.mjs').replace(/\\/g, '/'));
const GAME = process.env.VIC3_GAME || 'C:/Program Files (x86)/Steam/steamapps/common/Victoria 3/game';
const args = process.argv.slice(2);
const opt = k => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const ARMS = args.flatMap((a, i) => a === '--arm' ? [args[i + 1]] : []).map(s => { const i = s.indexOf('='); return [s.slice(0, i), s.slice(i + 1)]; });
if (!ARMS.length) { console.error('usage: --arm <label>=<group> [--arm …] [--mod <dir>|vanilla] [--runs] [--years …] [--json out]'); process.exit(1); }
const MODOPT = opt('--mod') || 'mod';
const MODDIR = MODOPT === 'vanilla' ? null : (existsSync(MODOPT) ? MODOPT : join(REPO, MODOPT));
const YEARS = (opt('--years') || '1870,1880,1890,1900,1910,1920,1930,1935').split(',').map(Number);
const PER_RUN = args.includes('--runs'), JSON_OUT = opt('--json');
const RAW = args.includes('--raw');   // probe legs: never economy data, read only beside their matched control
const BASE = Object.fromEntries(readFileSync(join(TOOLS, 'goods_prices.tsv'), 'utf8').split(/\r?\n/).filter(l => l && !l.startsWith('#')).map(l => l.split('\t')).map(([g, p]) => [g, +p]));
const word = v => v?.s?.replace(/^"|"$/g, '');
const blockOf = (st, k) => st.find(s => s.k === k)?.v?.b;
const words = b => (b || []).map(s => word(s.v)).filter(Boolean);
function readDir(rel) {   // a mod file replaces vanilla's file of the same name
  const out = {}, files = new Map();
  for (const root of [GAME, MODDIR].filter(Boolean)) { const d = join(root, rel); if (existsSync(d)) for (const f of readdirSync(d).filter(f => f.endsWith('.txt'))) files.set(f, join(d, f)); }
  for (const f of [...files.keys()].sort()) for (const s of parse(readFileSync(files.get(f), 'utf8'))) if (s.k && s.v?.b) out[s.k.replace(/^(INJECT|REPLACE):/, '')] = s.v.b;
  return out;
}
const PMR = readDir('common/production_methods'), PMG = readDir('common/production_method_groups'), B = readDir('common/buildings');
const PM = {};
for (const [k, p] of Object.entries(PMR)) {
  const r = { key: k, emp: {}, gin: {}, gout: {}, techs: words(blockOf(p, 'unlocking_technologies')) };
  for (const sc of blockOf(p, 'building_modifiers') || []) for (const m of sc.v?.b || []) {
    const v = +word(m.v); if (!Number.isFinite(v)) continue; let x;
    if ((x = /^building_employment_([a-z_]+)_add$/.exec(m.k))) r.emp[x[1]] = (r.emp[x[1]] || 0) + v;
    else if ((x = /^goods_input_([a-z_]+)_add$/.exec(m.k))) r.gin[x[1]] = (r.gin[x[1]] || 0) + v;
    else if ((x = /^goods_output_([a-z_]+)_add$/.exec(m.k))) r.gout[x[1]] = (r.gout[x[1]] || 0) + v;
  }
  r.wu = wageUnits(r.emp); r.head = Object.values(r.emp).reduce((a, n) => a + n, 0);
  r.outBase = Object.entries(r.gout).reduce((a, [g, q]) => a + q * (BASE[g] || 0), 0);
  r.lsKind = r.head < 0 ? ((r.gin.transportation || 0) > 0 ? 'transport' : ['coal', 'electricity', 'oil', 'tools', 'engines'].some(g => (r.gin[g] || 0) > 0) ? 'automation' : null) : null;
  PM[k] = r;
}
const SECTOR_OF_GROUP = { bg_staple_crops: 'farms', bg_agriculture: 'farms', bg_ranching: 'farms', bg_plantations: 'plantations', bg_rubber: 'plantations',
  bg_mining: 'mining', bg_gold_fields: 'mining', bg_oil_extraction: 'mining', bg_light_industry: 'manufacturing', bg_heavy_industry: 'manufacturing',
  bg_military_industry: 'manufacturing', bg_pmr_crafts: 'manufacturing', bg_arts: 'manufacturing', bg_logging: 'logging', bg_fishing: 'fishing', bg_whaling: 'fishing' };
const SECTORS = ['farms', 'plantations', 'mining', 'manufacturing', 'logging', 'fishing'];
const BT = {};   // building type -> { sector, main group's methods, the other groups }
for (const [bk, b] of Object.entries(B)) {
  const g = word(b.find(s => s.k === 'building_group')?.v); const sector = SECTOR_OF_GROUP[g]; if (!sector) continue;
  const gs = words(blockOf(b, 'production_method_groups')).map(gk => ({ group: gk, methods: words(blockOf(PMG[gk] || [], 'production_methods')).filter(k => PM[k]) }));
  BT[bk] = { sector, groups: gs.slice(1) };
}
const MKT_TAG = { 'British Market': ['GBR'], 'American Market': ['USA'], 'French Market': ['FRA'], 'German Market': ['GER', 'NGF', 'PRU'], 'Belgian Market': ['BEL'], 'Dutch Market': ['NET', 'UNL'], 'Japanese Market': ['JAP'], 'Russian Market': ['RUS'] };
const TRACKED = [...MEMBER, 'RUS', 'JAP'];
const median = a => { const s = a.filter(Number.isFinite).sort((x, y) => x - y); return s.length ? (s.length % 2 ? s[s.length >> 1] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : NaN; };
const wmedian = pairs => { const s = pairs.filter(([v, w]) => Number.isFinite(v) && w > 0).sort((a, b) => a[0] - b[0]); const T = s.reduce((a, [, w]) => a + w, 0); let c = 0; for (const [v, w] of s) { c += w; if (c >= T / 2) return v; } return NaN; };

function readPrices(runDir) {   // year -> market name -> good -> price
  const f = join(runDir, 'markets.tsv'); const out = {}; if (!existsSync(f)) return out;
  for (const line of readFileSync(f, 'utf8').split(/\r?\n/)) {
    const c = line.split('\t'); if (c.length < 8) continue; const d = String(c[1]); if (!/\.1\.1$/.test(d)) continue; const y = +d.split('.')[0];
    if (!YEARS.includes(y) || !MKT_TAG[c[2]]) continue; const p = +c[7]; if (p > 0) ((out[y] ||= {})[c[2]] ||= {})[c[4]] = p;
  }
  return out;
}
const ustarOf = c => { const p = c.pop_statistics || {}; const sal = +p.population_salaried_workforce || 0, un = +p.population_unemployed_workforce || 0, pe = (+p.population_subsisting_workforce || 0) * 1e5;
  return (sal + un + pe) > 0 ? (un + pe) / (sal + un + pe) : NaN; };

// one building type of one country -> per group and kind: { L eligible levels, A levels running a method of the kind, best ρ, gains }
function analyseType(bk, b, techs, price) {
  const bt = BT[bk]; if (!bt || !(b.levels > 0) || !(b.staffing > 0)) return [];
  const L = b.levels, f = Math.min(1, b.staffing / L);
  const pmsPerLevel = Object.entries(b.pms || {}).filter(([m]) => PM[m]);
  const wuLevel = pmsPerLevel.reduce((a, [m, n]) => a + PM[m].wu * n, 0) / L;
  const headLevel = pmsPerLevel.reduce((a, [m, n]) => a + PM[m].head * n, 0) / L;
  const outLevel = pmsPerLevel.reduce((a, [m, n]) => a + PM[m].outBase * n, 0) / L;
  const tau = outLevel > 0 ? Math.min(2, Math.max(0, (+b.va_out || 0) / (outLevel * b.staffing) - 1)) : 0;
  const wagesExact = (+b.goods_sales || 0) - (+b.goods_cost || 0) - (+b.profit || 0);
  const w = wuLevel > 0 && wagesExact > 0 ? wagesExact / (b.staffing * wuLevel) : NaN;           // £ per wage unit per week
  const VA = ((+b.goods_sales || 0) - (+b.goods_cost || 0)) / b.staffing;                        // market value added of a full level
  const rows = [];
  for (const g of bt.groups) {
    const held = g.methods.filter(k => !PM[k].techs.length || PM[k].techs.some(t => techs.has(t)));
    const plain = held.filter(k => !PM[k].lsKind); if (!plain.length) continue;
    const base = plain.reduce((a, k) => PM[k].wu > PM[a].wu ? k : a, plain[0]); const q = PM[base];
    for (const kind of ['automation', 'transport']) {
      const ms = held.filter(k => PM[k].lsKind === kind); if (!ms.length) continue;
      const ev = ms.map(k => { const p = PM[k]; let cost = 0;
        for (const gd of new Set([...Object.keys(p.gin), ...Object.keys(p.gout), ...Object.keys(q.gin), ...Object.keys(q.gout)]))
          cost += (((p.gin[gd] || 0) - (q.gin[gd] || 0)) - ((p.gout[gd] || 0) - (q.gout[gd] || 0))) * price(gd);
        cost *= 1 + tau; const dWU = q.wu - p.wu; const saved = w * dWU; const rho = saved > 0 ? cost / saved : Infinity;
        const H = Math.max(1, headLevel), H2 = Math.max(1, headLevel - (q.head - p.head)); const f2 = Math.min(1, f * H / H2);
        const gainShort = f2 * (VA - cost - w * (wuLevel - dWU)) - f * (VA - w * wuLevel);
        return { k, rho, gain: saved - cost, gainShort }; });
      const best = ev.reduce((a, m) => m.rho < a.rho ? m : a, ev[0]);
      const bestShort = ev.reduce((a, m) => m.gainShort > a.gainShort ? m : a, ev[0]);
      const A = ms.reduce((a, k) => a + (+b.pms[k] || 0), 0);
      const onPaying = ms.reduce((a, k) => a + ((ev.find(e => e.k === k).rho < 0.8) ? (+b.pms[k] || 0) : 0), 0);
      rows.push({ bk, sector: bt.sector, kind, L, A, onPaying, f, rho: best.rho, gainShort: bestShort.gainShort, w, tau });
    }
  }
  return rows;
}

function readRun(rel) {
  const dir = join(SES, rel); const prices = readPrices(dir); const out = {};
  const sd = join(dir, 'save_summaries'); const seen = new Set();
  for (const fn of readdirSync(sd).filter(x => x.endsWith('.json.gz') && !x.includes('.partial.')).sort()) {
    let j; try { j = JSON.parse(gunzipSync(readFileSync(join(sd, fn))).toString('utf8')); } catch { continue; }
    const date = String(j.provenance?.date || ''); const y = +date.split('.')[0]; if (!YEARS.includes(y) || seen.has(y)) continue; seen.add(y);
    const C = j.countries || {}; const mk = prices[y] || {};
    const mid = {}; for (const [name, tags] of Object.entries(MKT_TAG)) for (const t of tags) { const c = C[t]; if (c && c.market != null && !(c.market in mid)) { mid[c.market] = name; break; } }
    const fb = {}; for (const g of Object.keys(BASE)) fb[g] = median(Object.values(mk).map(m => m[g]));
    const priceFor = mn => g => { const v = mn && mk[mn]?.[g]; return v > 0 ? v : (Number.isFinite(fb[g]) ? fb[g] : BASE[g] || 0); };
    const rec = { date, world: [], pool: [], tracked: {} };
    const famTag = m => (MEMBER_FAMILY[m] || [m]).find(x => C[x]);
    const trackedTag = Object.fromEntries(TRACKED.map(m => [m, famTag(m)]));
    for (const [tag, c] of Object.entries(C)) {
      const techs = new Set(c.technologies_held || []); const price = priceFor(mid[c.market]);
      const rows = Object.entries(c.buildings || {}).flatMap(([bk, b]) => analyseType(bk, b, techs, price));
      rec.world.push(...rows); if (POOL.includes(tag)) rec.pool.push(...rows);
      for (const [m, t] of Object.entries(trackedTag)) if (t === tag) rec.tracked[m] = { tag, U: ustarOf(c), wage: (+c.base_wage || NaN) / 1e4, priced: !!mid[c.market], rows };
    }
    out[y] = rec;
  }
  return out;
}

// ---- aggregate
const share = (rows, pred = () => true) => { let L = 0, A = 0; for (const r of rows) if (pred(r)) { L += r.L; A += r.A; } return L > 0 ? A / L : NaN; };
function checkStats(rows) {   // the §10.140 reading on one country's automation rows (manufacturing and all)
  const r = rows.filter(x => x.kind === 'automation'); const L = r.reduce((a, x) => a + x.L, 0); if (!(L > 0)) return null;
  const sum = (p) => r.reduce((a, x) => a + (p(x) ? x.L : 0), 0);
  const pay = sum(x => x.rho < 0.8), marg = sum(x => x.rho >= 0.8 && x.rho <= 1.2), payS = sum(x => x.gainShort > 0);
  const run = r.reduce((a, x) => a + x.A, 0), runPay = r.reduce((a, x) => a + (x.rho < 0.8 ? x.A : 0), 0), runLose = r.reduce((a, x) => a + (x.rho > 1.2 ? x.A : 0), 0);
  const lose = sum(x => x.rho > 1.2);
  return { L, rho: wmedian(r.map(x => [x.rho, x.L])), pay: pay / L, marg: marg / L, payS: payS / L, run: run / L, runIfPay: pay > 0 ? runPay / pay : NaN, runIfLose: lose > 0 ? runLose / lose : NaN,
    wageUnit: wmedian(r.map(x => [x.w, x.L])), staffed: r.reduce((a, x) => a + x.f * x.L, 0) / L };
}
const pc = v => Number.isFinite(v) ? (100 * v).toFixed(0) + '%' : '–';
const f2 = v => Number.isFinite(v) ? v.toFixed(2) : '–';
const k0 = n => !Number.isFinite(n) ? '–' : Math.abs(n) >= 1e3 ? (n / 1e3).toFixed(1) + 'k' : Math.round(n) + '';
const JOUT = {};
for (const [label, group] of ARMS) {
  // --raw: the group is a comma list of <session>/<runNNN_setup> folders read as they are (probe legs, which usableRunsPooled drops by design, L54)
  const [g, setup] = group.split(':'); const { runs, dropped } = RAW ? { runs: g.split(','), dropped: [] } : usableRunsPooled(SES, g, setup || '');
  console.log(`\n==================== ${label}: ${runs.length} ${RAW ? "raw run folder(s), probes included" : "usable run(s)"}${dropped.length ? `, ${dropped.length} dropped (${dropped.map(d => d.run + ': ' + d.reason).join('; ')})` : ''}; methods from ${MODDIR || 'vanilla'}`);
  const R = runs.map(rel => ({ rel, y: readRun(rel) }));
  const across = (fn) => YEARS.map(y => median(R.map(r => r.y[y] ? fn(r.y[y]) : NaN)));
  // A · the adoption shares (CLAUDE.md §3.3): share of eligible levels running a method of the kind, world and shortlist, by sector
  for (const kind of ['automation', 'transport']) {
    console.log(`\n## ${kind}: share of eligible levels running ${kind === 'automation' ? 'an' : 'a'} ${kind} method (median of the runs), by sector`);
    console.log('scope      sector          ' + YEARS.map(y => String(y).padStart(6)).join('') + '   eligible levels at ' + YEARS[YEARS.length - 1]);
    for (const scope of ['world', 'pool']) for (const sec of [...SECTORS, 'all']) {
      const pred = r => r.kind === kind && (sec === 'all' || r.sector === sec);
      const v = across(rec => share(rec[scope], pred)); const lv = median(R.map(r => { const rec = r.y[YEARS[YEARS.length - 1]]; return rec ? rec[scope].filter(pred).reduce((a, x) => a + x.L, 0) : NaN; }));
      if (!(lv > 0) && v.every(x => !Number.isFinite(x))) continue;
      console.log(`${(scope === 'pool' ? 'shortlist' : 'world').padEnd(10)} ${sec.padEnd(15)} ` + v.map(x => pc(x).padStart(6)).join('') + '   ' + k0(lv));
      (((JOUT[label] ||= {}).adoption ||= {})[kind] ||= {})[`${scope}/${sec}`] = Object.fromEntries(YEARS.map((y, i) => [y, v[i]]));
    }
  }
  // B · the §10.140 check: tracked countries, automation methods, every sector together and manufacturing alone
  for (const sec of ['all', 'manufacturing']) {
    console.log(`\n## the §10.140 check, ${sec === 'all' ? 'every sector' : 'manufacturing'}: per tracked country and year, median of the runs — U*, the base wage (£ a week per 1,000 employees), eligible automation levels,`);
    console.log('   the levels-weighted median ρ of each group\'s best method (the wage multiple to break even), the share whose best method pays (ρ < 0.8), pays with the staffing gain,');
    console.log('   the share running automation, and among levels whose best method pays / loses (ρ > 1.2) the share running one. ⚑ = U* under 5% (where almost every method should pay)');
    console.log('who  year     U*  wage£k  levels   ρ med  pays  +staff  marginal  running  run|pays  run|loses  staffed');
    for (const m of TRACKED) for (const y of YEARS) {
      const per = R.map(r => { const t = r.y[y]?.tracked[m]; if (!t) return null; const s = checkStats(t.rows.filter(x => sec === 'all' || x.sector === sec)); return s && { ...s, U: t.U, wage: t.wage, priced: t.priced }; }).filter(Boolean);
      if (!per.length) continue;
      const M = k => median(per.map(p => p[k]));
      const flag = M('U') < 0.05 ? '⚑' : ' ';
      console.log(`${m.padEnd(4)} ${y} ${flag}${pc(M('U')).padStart(4)} ${(M('wage') * 1000).toFixed(0).padStart(6)} ${k0(M('L')).padStart(6)}  ${f2(M('rho')).padStart(6)}  ${pc(M('pay')).padStart(4)}  ${pc(M('payS')).padStart(6)}  ${pc(M('marg')).padStart(8)}  ${pc(M('run')).padStart(7)}  ${pc(M('runIfPay')).padStart(8)}  ${pc(M('runIfLose')).padStart(9)}  ${pc(M('staffed')).padStart(7)}${per.some(p => !p.priced) ? '  (prices: the eight\'s median)' : ''}`);
      ((((JOUT[label] ||= {}).check ||= {})[sec] ||= {})[m] ||= {})[y] = { U: M('U'), wage: M('wage'), L: M('L'), rho: M('rho'), pay: M('pay'), payS: M('payS'), run: M('run'), runIfPay: M('runIfPay'), runIfLose: M('runIfLose'), n: per.length };
      if (PER_RUN) console.log('        runs: ' + per.map(p => `U* ${pc(p.U)} ρ ${f2(p.rho)} pays ${pc(p.pay)} run ${pc(p.run)}`).join(' · '));
    }
  }
  // C · the summary line the scorecard can carry: every tracked country-year under 5% U*, pooled over the runs
  const under = []; for (const r of R) for (const y of YEARS) for (const [m, t] of Object.entries(r.y[y]?.tracked || {})) if (t.U < 0.05) under.push(...t.rows);
  const S = checkStats(under);
  console.log(`\n## summary: tracked country-years under 5% U* (pooled over runs and years), automation: ${S ? `${k0(S.L)} eligible levels, ρ median ${f2(S.rho)}, best method pays ${pc(S.pay)} (with the staffing gain ${pc(S.payS)}), running ${pc(S.run)}; of the paying levels ${pc(S.runIfPay)} run one, of the losing ${pc(S.runIfLose)}` : 'none'}`);
  (JOUT[label] ||= {}).under5 = S;
}
if (JSON_OUT) writeFileSync(JSON_OUT, JSON.stringify(JOUT, null, 1));
