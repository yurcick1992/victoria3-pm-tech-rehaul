// AUTOMATION BY STATE LABOUR, AND WHETHER IT PAYS (2026-12-03; FINDINGS F321 addendum 2; the user: "count on state level — a country with a
// large U* can still have labour-scarce states"). Reads summaries written with `save_state_summary.mjs --buildings` from KEPT saves (the
// harvest's summaries hold factory levels per country only). For every industry building and every labour-saving method group:
//   · the building's class is its STATE's free labour at the --parent save: peasants + workforce with no workplace ÷ the state's whole workforce
//     (the engine's measure for NAI PRODUCTION_METHOD_EMPLOYMENT_CHANGE_NO_AVAILABLE_LABOR_MULT): scarce < 3%, tight 3-10% (the multiplier's
//     ramp), plentiful >= 10% (ABUNDANT_LABOR_FRACTION, where it no longer applies);
//   · labour-saving = the adoption metric's definition: a method outside the main group whose own employment sums below zero; "transport" when it
//     takes transportation, "automation" when it takes coal, electricity, oil, tools or engines (memory: automation-transport-adoption-metrics);
//   · per such method, its weekly gain per level against the group's most labour-hungry plain method: wages saved at the building's own salary
//     rate (per POP_SIZE_PACKAGE wage units) less the inputs added × (1 + the building's throughput) at its market's price; rho = inputs added ÷
//     wages saved: pays < 0.8 <= marginal <= 1.2 < loses;
//   · prices: the owner's market at the leg's dump (markets_all.tsv, column `setup` = the leg's label) when it is one of the eight instrumented,
//     the eight's median elsewhere; a good is SHORT in an instrumented market at price >= 1.5 × base or buy ÷ sell >= 1.25.
// Industry only: urban centres, government, manor houses, subsistence, infrastructure, military, universities, trade and financial centres,
// company buildings, monuments and canals are left out (printed).
//   node tools/testbed/ledger/automation_by_state.mjs --mod <built mod dir> --markets <markets_all.tsv> [--prices-at <date>]
//        --parent <summary.json> <label>=<summary.json> ...       (a label is also the leg's `setup` in markets_all.tsv; the parent is priced
//        at --parent-prices <label>, default the first leg)
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url));
const TOOLS = join(here, '..', '..');
const { parse } = await import('file:///' + join(TOOLS, 'lib_pdx_script.mjs').replace(/\\/g, '/'));
const { POP_SIZE_PACKAGE, wageUnits } = await import('file:///' + join(TOOLS, 'lib_wage_model.mjs').replace(/\\/g, '/'));
const GAME = process.env.VIC3_GAME || 'C:/Program Files (x86)/Steam/steamapps/common/Victoria 3/game';
const args = process.argv.slice(2);
const opt = k => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const MODDIR = opt('--mod'), MARKETS = opt('--markets'), PARENT = opt('--parent'), AT = opt('--prices-at');
const LEGS = args.filter((a, i) => !a.startsWith('--') && !args[i - 1]?.startsWith('--')).map(a => a.split('='));
if (!MODDIR || !MARKETS || !PARENT || !LEGS.length) { console.error('usage: --mod <dir> --markets <tsv> --parent <summary> <label>=<summary> ...'); process.exit(1); }
const PARENT_PRICES = opt('--parent-prices') || LEGS[0][0];
const BASE = Object.fromEntries(readFileSync(join(TOOLS, 'goods_prices.tsv'), 'utf8').split(/\r?\n/).filter(l => l && !l.startsWith('#')).map(l => l.split('\t')).map(([g, p]) => [g, +p]));
const word = v => v?.s?.replace(/^"|"$/g, '');
const blockOf = (st, k) => st.find(s => s.k === k)?.v?.b;
const words = b => (b || []).map(s => word(s.v)).filter(Boolean);
function readDir(rel) {   // a mod file replaces vanilla's file of the same name
  const out = {}, files = new Map();
  for (const root of [GAME, MODDIR]) { const d = join(root, rel); if (existsSync(d)) for (const f of readdirSync(d).filter(f => f.endsWith('.txt'))) files.set(f, join(d, f)); }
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
const NOT_INDUSTRY = /urban_center|government|manor_house|subsistence|port$|railway|barracks|naval|university|trade_center|power_plant|construction|conscription|logistics|financial|company|monument|canal/;
const GROUPS = {};
for (const [bk, b] of Object.entries(B)) GROUPS[bk] = words(blockOf(b, 'production_method_groups')).slice(1).map(gk => ({ group: gk, methods: words(blockOf(PMG[gk] || [], 'production_methods')).filter(k => PM[k]) }));
const MKT = {};
for (const l of readFileSync(MARKETS, 'utf8').split(/\r?\n/).slice(1)) { const c = l.split('\t'); if (c.length < 9 || (AT && c[2] !== AT)) continue; ((MKT[c[1]] ||= {})[c[3]] ||= {})[c[5]] = { p: +c[8], buy: +c[6], sell: +c[7], d: c[2] }; }
const MKT_TAG = { 'British Market': ['GBR'], 'American Market': ['USA'], 'French Market': ['FRA'], 'German Market': ['GER', 'NGF', 'PRU'], 'Belgian Market': ['BEL'], 'Dutch Market': ['NET', 'UNL'], 'Japanese Market': ['JAP'], 'Russian Market': ['RUS'] };
const median = a => { const s = a.filter(Number.isFinite).sort((x, y) => x - y); return s.length ? s[s.length >> 1] : NaN; };
const load = f => { const b = readFileSync(f); const j = JSON.parse(/\.gz$/i.test(f) ? gunzipSync(b) : b); if (!j.bld_rows || !j.state_wf) throw new Error(`${f}: no bld_rows / state_wf - write it with save_state_summary.mjs --buildings`); return j; };
const parent = load(PARENT);
const SFRAC = {}, SCLS = {};
for (const [s, st] of Object.entries(parent.states)) { const wf = parent.state_wf[s] || 0; if (!(wf > 0)) continue;
  const f = ((st.lab?.peas || 0) + (st.lab?.unemp || 0)) / wf; SFRAC[s] = f; SCLS[s] = f < 0.03 ? 'scarce' : f < 0.10 ? 'tight' : 'plentiful'; }
const parentPms = new Map(parent.bld_rows.map(r => [r.id, new Set(r.pms)]));
const skipped = new Map();
function analyse(priceLabel, s) {
  const mk = MKT[priceLabel] || {}; if (!Object.keys(mk).length) throw new Error(`markets: no rows for setup '${priceLabel}'${AT ? ' at ' + AT : ''}`);
  const mid = {}; for (const [name, tags] of Object.entries(MKT_TAG)) for (const t of tags) { const c = s.countries[t]; if (c && c.market != null && !(c.market in mid)) { mid[c.market] = name; break; } }
  const fb = {}; for (const g of Object.keys(BASE)) fb[g] = median(Object.values(mk).map(m => m[g]?.p));
  const price = (mn, g) => { const v = mn && mk[mn]?.[g]; return v && v.p > 0 ? v.p : (Number.isFinite(fb[g]) ? fb[g] : BASE[g] || 0); };
  const short = (mn, g) => { const v = mn && mk[mn]?.[g]; if (!v) return false; return v.p >= 1.5 * (BASE[g] || Infinity) || (v.sell > 0 ? v.buy / v.sell >= 1.25 : v.buy > 0); };
  const rows = [];
  for (const b of s.bld_rows) {
    if (!(b.levels > 0) || !GROUPS[b.type]) continue;
    if (NOT_INDUSTRY.test(b.type)) { skipped.set(b.type, (skipped.get(b.type) || 0) + 1); continue; }
    const ck = s.states[b.state]?.country; const c = ck && s.countries[ck]; if (!c) continue;
    const scls = SCLS[b.state]; if (!scls) continue;
    const mn = mid[c.market]; const techs = new Set(c.technologies_held || []); const act = new Set(b.pms);
    const vaOut = b.out.reduce((a, [g, q]) => a + q * (BASE[g] || 0), 0);
    const exp = b.pms.reduce((a, m) => a + (PM[m]?.outBase || 0), 0) * b.staffing;
    const tau = exp > 0 ? Math.min(2, Math.max(0, vaOut / exp - 1)) : 0;
    for (const g of GROUPS[b.type]) {
      const elig = g.methods.filter(k => !PM[k].techs.length || PM[k].techs.some(t => techs.has(t)));
      const plain = elig.filter(k => !PM[k].lsKind), autos = elig.filter(k => PM[k].lsKind);
      if (!plain.length || !autos.length) continue;
      const base = plain.reduce((a, k) => PM[k].wu > PM[a].wu ? k : a, plain[0]);
      const ms = autos.map(k => { const p = PM[k], q = PM[base]; let cost = 0; const shortIn = [];
        for (const gd of new Set([...Object.keys(p.gin), ...Object.keys(p.gout), ...Object.keys(q.gin), ...Object.keys(q.gout)])) {
          const d = ((p.gin[gd] || 0) - (q.gin[gd] || 0)) - ((p.gout[gd] || 0) - (q.gout[gd] || 0)); cost += d * price(mn, gd);
          if ((p.gin[gd] || 0) - (q.gin[gd] || 0) > 0 && short(mn, gd)) shortIn.push(gd); }
        cost *= 1 + tau; const saved = b.rate / POP_SIZE_PACKAGE * (q.wu - p.wu); const rho = saved > 0 ? cost / saved : Infinity;
        return { k, kind: p.lsKind, gain: saved - cost, rho, cat: rho < 0.8 ? 'pays' : rho <= 1.2 ? 'marginal' : 'loses', shortIn, on: act.has(k) }; });
      const best = ms.reduce((a, m) => m.rho < a.rho ? m : a, ms[0]);
      rows.push({ id: b.id, scls, L: b.levels, priced: !!mn, profit: b.profit, best, kind: best.kind, on: ms.find(m => m.on) || null });
    }
  }
  return rows;
}
const out = { parent: analyse(PARENT_PRICES, parent) };
for (const [l, f] of LEGS) out[l] = analyse(l, load(f));
const NAMES = Object.keys(out);
const pct = (a, b) => b > 0 ? (100 * a / b).toFixed(0) + '%' : '-';
const k0 = n => Math.abs(n) >= 1e6 ? (n / 1e6).toFixed(2) + 'M' : Math.abs(n) >= 1e3 ? (n / 1e3).toFixed(1) + 'k' : Math.round(n) + '';
const SC = ['scarce', 'tight', 'plentiful'], CAT = ['pays', 'marginal', 'loses'];
console.log(`parent ${parent.provenance?.date}: states by free labour ${SC.map(c => c + ' ' + Object.values(SCLS).filter(x => x === c).length).join(', ')}; legs ${LEGS.map(([l, f]) => l).join(', ')}; prices ${AT || 'every dump'}`);
for (const kind of ['automation', 'transport']) {
  console.log(`\n## ${kind}: share of eligible levels running a labour-saving method, by state labour x the best method's category (levels: the first leg)`);
  console.log('state      category  ' + NAMES.map(l => l.padStart(7)).join(' ') + '   levels');
  for (const s of SC) for (const c of CAT) { const v = NAMES.map(l => { let L = 0, A = 0; for (const r of out[l]) if (r.kind === kind && r.scls === s && r.best.cat === c) { L += r.L; if (r.on) A += r.L; } return [A, L]; });
    console.log(`${s.padEnd(10)} ${c.padEnd(9)} ` + v.map(([a, b]) => pct(a, b).padStart(7)).join(' ') + '   ' + k0(v[1]?.[1] ?? v[0][1])); }
}
console.log('\n## levels RUNNING a losing labour-saving method (its own rho > 1.2), the weekly profit they give up, and that as a share of those buildings\' profit');
for (const s of SC) console.log(s.padEnd(10) + NAMES.map(l => { let n = 0, g = 0; const P = new Map();
  for (const r of out[l]) { if (r.scls !== s) continue; P.set(r.id, r.profit || 0); if (r.on && r.on.cat === 'loses') { n += r.L; g += r.L * r.on.gain; } }
  const tot = [...P.values()].reduce((a, x) => a + x, 0); return ` | ${l}: ${k0(n)} · ${k0(g)} · ${(100 * g / tot).toFixed(1)}%`; }).join(''));
console.log('\n## the adopted losing levels by rho band (added inputs ÷ wages saved), plentiful states');
const bands = [[1.2, 1.5], [1.5, 2], [2, 3], [3, 5], [5, Infinity]];
for (const l of NAMES) { const v = bands.map(() => 0); for (const r of out[l]) if (r.scls === 'plentiful' && r.on && r.on.cat === 'loses') v[bands.findIndex(([a, b]) => r.on.rho >= a && r.on.rho < b)] += r.L;
  console.log(l.padEnd(8) + bands.map(([a, b], i) => `${a}-${b === Infinity ? '' : b}: ${k0(v[i]).padStart(5)}`).join('  ')); }
console.log('\n## short inputs (the eight instrumented markets): groups whose best method adds an input the market is short of, share running a method that adds one (the other groups\' share in brackets)');
for (const s of SC) console.log(s.padEnd(10) + NAMES.map(l => { let L = 0, A = 0, Lo = 0, Ao = 0; for (const r of out[l]) { if (!r.priced || r.scls !== s) continue;
  if (r.best.shortIn.length) { L += r.L; if (r.on && r.on.shortIn.length) A += r.L; } else { Lo += r.L; if (r.on) Ao += r.L; } }
  return ` | ${l}: ${pct(A, L)} of ${k0(L)} (${pct(Ao, Lo)})`; }).join(''));
console.log('\nleft out (not industry), buildings: ' + [...skipped].sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k.replace('building_', '')} ${n}`).join(', '));
// (2026-12-06, the user: "How far are we?") rho of a group's best labour-saving method is the multiple its owner's wage must reach, input prices
// held, for that method to break even: every eligible automation level by state labour, in rho bands, per leg
console.log('\n## automation: eligible levels by the best method\'s rho = the wage multiple at which it breaks even (input prices held)');
const wb = [[0, 1], [1, 1.25], [1.25, 1.5], [1.5, 2], [2, 3], [3, 5], [5, Infinity]];
for (const s of SC) for (const l of NAMES) { const v = wb.map(() => 0); let T = 0; const rr = [];
  for (const r of out[l]) if (r.kind === 'automation' && r.scls === s) { v[wb.findIndex(([a, b]) => r.best.rho >= a && r.best.rho < b)] += r.L; T += r.L; for (let i = 0; i < Math.round(r.L); i++) rr.push(r.best.rho); }
  console.log(`${s.padEnd(10)} ${l.padEnd(7)} median ${median(rr).toFixed(2)} | ` + wb.map(([a, b], i) => `${a}-${b === Infinity ? '' : b}: ${pct(v[i], T).padStart(4)}`).join('  ') + `  of ${k0(T)}`); }
