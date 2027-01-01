#!/usr/bin/env node
// profit_button_model.mjs - THE LOCAL MODEL OF THE "PROFIT" BUTTON of the buildings list (BALANCE_FRAMEWORK 10.180.3, F385).
//
// It plays the button on a logged moment of a real campaign, outside the game, and says what the switches do to prices, to the switched
// buildings' profit and to the country's value added. Two sides, kept apart on purpose:
//   THE BUTTON'S SIDE   only what a script can read (MODDING_NOTES "Prices, orders and a building's size as a script reads them"): each
//                       state's production, consumption and price of a good, the market's buy and sell orders, market access and its
//                       price impact, a building's level, occupancy, earnings and weekly profit. The same arithmetic the emitted script
//                       does (tools/emit_method_controls.mjs), so the model tests the rule the mod ships.
//   THE TRUTH SIDE      the campaign's save: every building's real quantities, throughput and wages. A choice of methods is turned
//                       into new supply and demand per state and market and priced with the game's own formula, which the logged data
//                       confirm (--check: the prices the game shows a day after a logged press against the model's).
//
//   node tools/profit_button_model.mjs --case <folder> [--json case.json] [--check] [--trace] [--regret] [--margin 0.01] [--rows 12] [--no-cache]
//     --check   the model against the game: the price formula, the baseline, the building's size, a logged press a day later
//     --trace   the game's own press of the new button (a probe build logs every score and pick) against the model's, decision by decision,
//               the model replaying the game's order of states; --trace-debug lists the largest score differences
//     --orders N       the new button over N shuffled orders of the states (the game's order changes from call to call)
//     --debug-order    per switched building: what the button expected, the truth right after its switch, the truth at the end of the pass
//     --regret         how far a press is from the best: the single switches still worth making, before and after each rule's press
//     --bonus-check    a good's own output bonus: the save's against the files' (technologies, state traits)
//     --shortage-rows  one JSON line per staffed building: output over recipe, each input's supply over demand (the shortage cut's data)
//     --no-cut         the truth side without the shortage cut (as F385 and F386 ran it)
//
// FOUR RULES are played: the shipped button of F384 ('old': today's prices), the rule of 31 December ('new': 10.180.3, prices after
// the switch, every job filled), the rule of 2027-01-01 ('v3': 10.180.4, F387 - a good's own output bonus as the building reads it,
// and the output cut of an electricity or transportation shortage against what the state could make) and the rule of 10.180.5 ('v4',
// F388: v3 and the infrastructure rule; a press's result can be passed back in as `prev`, the one-day memory, for a second press).
// A fifth, 'v5' (10.180.6, F389): v4, no switch into a shortage, the smallest first.
// Two TEST aims, neither adopted (10.180.7, F390): 'v6', the country's GDP (the building's value added at the market's prices, no wage
// term, plus the price change on the country's other goods producers' net sales), and 'v7', v5 plus that price term. --gdp-check
// <displayed GDP> reads what the top bar counts off the save. PMR_DBG=<key part> PMR_DBG_KIND=<rule> prints one group's candidates.
// --trace picks the rule the logged press ran; case.json `second_block` names a logged second press of the same instant.
//     --totals a,b     what the country's buildings earn, off the logged dumps alone: profit, value added, wages (the profit delta of F389)
//     --why            the v3 press by cause: expected, alone, together, settled; by what the building suffers; the buildings not switched
//     --group-check <building>:<group>   each method of one group valued alone on the truth side (the railway check of F388)
//     --access-check   the logged market access against infrastructure / usage of the save
//
// A CASE is a folder with `px_log.txt` (the PMR_PX / PMR_MC lines a probe build logged, collected by tools/testbed/harvest_px_log.mjs;
// the probe build: config `ui.method_controls_probe`, tools/emit_method_controls.mjs "THE PROBE") and `case.json`:
// { save, tag, config, mod?, press_block?, labels: { prices, buildings, pressed_methods?, day_after? } } - the labels are the letters
// the probe's events logged under (prices and buildings BEFORE any press; the buildings after a press; the prices a day later). `save` is the
// campaign's plain-text save of the logged moment (gzipped or not), relative to the case folder.
//
// WHAT IT DOES NOT MODEL (first order only, by ruling): pops buying more of what got cheaper, trade answering, other countries, hiring
// and firing after the day of the switch. The shortage cut IS on the truth side since F387 (every input, one round; cutOf). The logged campaign shows the size of those: two weeks after a press the
// game's prices had moved back a third of the way (clothes -0.75 -> -0.43 of base).

import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { methodData, rd, listOf, sub } from './lib_method_controls.mjs';
import { loadText, section } from './testbed/lib_text_save.mjs';

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..');
const GAME = process.env.VIC3_GAME || 'C:/Program Files (x86)/Steam/steamapps/common/Victoria 3/game';
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const flag = k => process.argv.includes('--' + k);
const CASE = arg('case');
if (!CASE) { console.error('usage: node tools/profit_button_model.mjs --case <folder> [--check] [--margin 0.01] [--rows 12] [--no-cache]'); process.exit(1); }
const C = JSON.parse(rd(join(CASE, arg('json', 'case.json'))));   // --json <file>: another country or moment of the same log
const MOD = C.mod || `${process.env.USERPROFILE}/Documents/Paradox Interactive/Victoria 3/mod/pm_tech_rehaul`;
const D = methodData({ game: GAME, mod: MOD, cfg: JSON.parse(rd(join(REPO, C.config))), repo: REPO });
const MARGIN = +arg('margin', 0.01), ROWS = +arg('rows', 12);
const NOCUT = flag('no-cut');   // the truth side without the shortage cut (the model as F385 and F386 ran it)

// ---------------------------------------------------------------- the game's price formula (confirmed by --check)
const RANGE = 0.75;
// (a good a state neither makes nor buys reads 0 for the state's own part: North Dakota's steel in the log)
const P = (buy, sell) => { if (buy > 0 && sell > 0) return RANGE * Math.max(-1, Math.min(1, (buy - sell) / Math.min(buy, sell))); return buy > 0 ? RANGE : sell > 0 ? -RANGE : 0; };
const fixedPrice = g => /\bfixed_price\s*=\s*yes\b/.test(D.GOODS[g] || '');
const goodsOrder = Object.keys(D.GOODS);   // the save names a good by its index in the goods database

// ---------------------------------------------------------------- what the probe logged
const logLines = rd(join(CASE, 'px_log.txt')).split('\n');
function readPx(label) {
  const st = {}, sg = {}, mg = {}, order = [];
  for (const l of logLines) {
    const i = l.indexOf('PMR_PX|'); if (i < 0) continue;
    const f = l.slice(i).trim().split('|'); if (f[2] !== label) continue;
    if (f[1] === 'ST') { st[f[3]] = { access: +f[4], mapi: +f[5], inf: f[6] != null ? +f[6] : null, use: f[7] != null ? +f[7] : null }; order.push(f[3]); }
    else if (f[1] === 'SG') (sg[f[3]] ||= {})[f[4]] = { s: +f[5], b: +f[6], p: +f[7] };
    else if (f[1] === 'MG') mg[f[3]] = { B: +f[4], S: +f[5], p: +f[6] };
  }
  if (!order.length) throw new Error(`profit_button_model: the log holds no state lines under the label ${label}`);
  return { st, sg, mg, order };
}
function readBD(label) {   // the buildings as a script reads them, and their active methods
  const bd = {}, pm = {}, ob = {};
  for (const l of logLines) {
    const i = l.indexOf('PMR_PX|'); if (i < 0) continue;
    const f = l.slice(i).trim().split('|'); if (f[2] !== label) continue;
    if (f[1] === 'BD') bd[f[3] + '|' + f[4]] = { level: +f[5], occ: +f[6], earn: +f[7], profit: +f[8], thrMod: +f[9] };
    else if (f[1] === 'PM') (pm[f[3] + '|' + f[4]] ||= []).push(f[5]);
    else if (f[1] === 'OB') (ob[f[3] + '|' + f[4]] ||= {})[f[5]] = +f[6];
  }
  return { bd, pm, ob };
}

// ---------------------------------------------------------------- the campaign's save
function campaign() {
  const savePath = resolve(CASE, C.save), cache = join(CASE, `cache_campaign_${C.tag}.json`);
  if (existsSync(cache) && !flag('no-cache')) { const o = JSON.parse(rd(cache)); if (o.infra) return o; }   // (a cache of before 10.180.5 has no infrastructure: read the save again)
  const txt = loadText(savePath);
  const cm = section(txt, 'country_manager').database; const tagOf = {};
  for (const [id, c] of Object.entries(cm)) if (c && typeof c === 'object' && c.definition) tagOf[id] = c.definition;
  const myId = Object.keys(tagOf).find(id => tagOf[id] === C.tag);
  const st = section(txt, 'states').database; const stateOf = {};
  const infra = {};
  for (const [id, s] of Object.entries(st)) if (s && typeof s === 'object' && String(s.country) === myId) { stateOf[id] = s.region; infra[s.region] = [+s.infrastructure || 0, +s.infrastructure_usage || 0]; }
  const val = v => (v && typeof v === 'object' ? v.value : v) || 0;
  const buildings = [];
  for (const b of Object.values(section(txt, 'building_manager').database)) {
    if (!b || typeof b !== 'object' || !b.building || !(b.state in stateOf) || !b.levels) continue;
    const out = {}, inp = {};
    for (const [gi, v] of Object.entries(b.output_goods?.goods || {})) out[goodsOrder[gi]] = val(v);
    for (const [gi, v] of Object.entries(b.input_goods?.goods || {})) inp[goodsOrder[gi]] = val(v);
    buildings.push({ type: b.building, region: stateOf[b.state], levels: b.levels, staffing: b.staffing || 0, thr: b.throughput ?? 1, pms: b.production_methods || [],
      out, inp, sales: b.goods_sales || 0, cost: b.goods_cost || 0, profit: b.profit_after_reserves || 0 });
  }
  const techs = new Set(); const world = new Set();
  for (const t of Object.values(section(txt, 'technology').database)) { if (!t || typeof t !== 'object') continue; const a = t.acquired_technologies || []; for (const k of a) world.add(k); if (String(t.country) === myId) for (const k of a) techs.add(k); }
  const laws = []; for (const l of Object.values(section(txt, 'laws').database)) if (l && typeof l === 'object' && String(l.country) === myId && l.active === 'yes') laws.push(l.law);
  const o = { date: /game_date=([\d.]+)/.exec(txt)[1], buildings, techs: [...techs], world: [...world], laws, infra };
  writeFileSync(cache, JSON.stringify(o));
  return o;
}
const S = campaign(); const TECH = new Set(S.techs), WORLD = new Set(S.world), LAWS = new Set(S.laws);
// A STATE OF THE SAVE (a region key) IS A STATE OF THE LOG (the name the game prints: a split state is "Russian South Livonia", the
// USA's Washington is not the file's "Southern Columbia") when the two hold the same buildings at the same levels.
const loc = {};
{
  const sigL = {}, sigS = {};
  for (const l of logLines) { const i = l.indexOf('PMR_PX|BD|' + C.labels.buildings + '|'); if (i < 0) continue; const f = l.slice(i).trim().split('|'); if (+f[5] >= 1) (sigL[f[3]] ||= []).push(f[4] + ':' + Math.round(+f[5])); }
  for (const b of S.buildings) (sigS[b.region] ||= []).push(b.type + ':' + b.levels);
  // (not always to the last building: one under construction or changing hands differs, so the best overlap pairs them, one to one)
  const pairs = [];
  for (const [r, x] of Object.entries(sigS)) { const sx = new Set(x); for (const [n, y] of Object.entries(sigL)) { let c = 0; for (const k of y) if (sx.has(k)) c++; pairs.push({ r, n, j: c / (sx.size + y.length - c) }); } }
  pairs.sort((p, q) => q.j - p.j); const usedN = new Set();
  for (const q of pairs) { if (loc[q.r] || usedN.has(q.n)) continue; if (q.j < 0.6) break; loc[q.r] = q.n; usedN.add(q.n); }
  let lost = Object.keys(sigS).filter(r => !loc[r]);
  // a state the log does not show (nothing in it has a finished level the script sees) is left out, and said
  const empty = lost.filter(r => sigS[r].length <= 3); if (empty.length) { console.log(`(left out, not in the log: ${empty.join(' ')}, ${empty.reduce((n, r) => n + sigS[r].length, 0)} building(s))`); for (const r of empty) loc[r] = '?' + r; lost = lost.filter(r => !empty.includes(r)); }
  // (--totals reads a dump of any later moment and needs no match: the states that changed are left out of the model's own parts)
  if (lost.length && arg('totals')) { for (const r of lost) loc[r] = '?' + r; lost = []; }
  if (lost.length) throw new Error(`profit_button_model: ${lost.length} state(s) of the save match no state of the log by their buildings (is the log of the save's moment?): ${lost.join(' ')}`);
}

// per-level flows, heads and wage-weighted heads of a set of methods
function recipe(methods) {
  const o = {}, i = {}; let heads = 0, wh = 0;
  for (const m of methods) { const p = D.pm(m);
    for (const [g, q] of Object.entries(p.gout)) o[g] = (o[g] || 0) + q;
    for (const [g, q] of Object.entries(p.burn)) o[g] = (o[g] || 0) - q;
    for (const [g, q] of Object.entries(p.gin)) i[g] = (i[g] || 0) + q;
    for (const [pt, n] of Object.entries(p.emp)) { heads += n; wh += n * D.wageWeight(pt); } }
  return { o, i, heads, wh };
}
const B = [];
for (const b of S.buildings) {
  if (!D.BLD[b.type] || String(loc[b.region]).startsWith('?')) continue;
  const state = loc[b.region]; const r = recipe(b.pms); const sc = b.thr * b.staffing;
  // what the save holds over recipe x staffing x throughput: output multipliers the recipe does not show (logging 0.8, railways 1.05)
  const calO = {}, calI = {}; let so = 0, sp = 0;
  for (const [g, q] of Object.entries(r.o)) if (q > 0 && b.out[g] > 0) { calO[g] = b.out[g] / (q * sc); so += b.out[g]; sp += q * sc; }
  for (const [g, q] of Object.entries(r.i)) if (q > 0 && b.inp[g] > 0) calI[g] = b.inp[g] / (q * sc);
  const gm = {}; for (const g of D.allGroups(b.type)) for (const k of g.pms) gm[k] = g.g;
  // the same without each good's own output bonus as the files give it: what a good the building does not make today would get
  let sb = 0; for (const [g, q] of Object.entries(r.o)) if (q > 0 && b.out[g] > 0) sb += b.out[g] / (1 + D.fileBonus(g, b.region, TECH));
  B.push({ ...b, key: state + '|' + b.type, state, sc, calO, calI, calAvg: sp > 0 ? so / sp : 1, calBase: sp > 0 ? sb / sp : 1, r, gm, wages: b.sales - b.cost - b.profit });
}
const byKey = new Map(B.map(b => [b.key, b]));
const REG_OF = Object.fromEntries(Object.entries(loc).map(([r, n]) => [n, r]));

// ---------------------------------------------------------------- THE TRUTH SIDE
// a building's weekly flows under a set of methods. The staff stays: a method with fewer jobs fills a building that was short of hands;
// one with more jobs starts under-staffed (instant: the day after, checked on 172 logged buildings) and is taken to fill up to the
// building's present occupancy (steady). full: every job of the methods filled, the end state the button's rule assumes (the user,
// 2026-12-31: "assuming full employment", no labour shortage counted).
function flows(b, methods, instant, full) {
  const r = recipe(methods); const occ0 = b.staffing / b.levels;
  const shrink = Math.min(1, occ0 * b.r.heads / (r.heads || 1));
  const occ1 = full ? 1 : r.heads < b.r.heads ? shrink : (instant ? shrink : occ0);
  const f = occ0 > 0 ? occ1 / occ0 : 1; const out = {}, inp = {};
  for (const [g, q] of Object.entries(r.o)) out[g] = q * b.sc * f * (b.calO[g] ?? (q > 0 ? b.calBase * (1 + D.fileBonus(g, b.region, TECH)) : 1));
  for (const [g, q] of Object.entries(r.i)) inp[g] = q * b.sc * f * (b.calI[g] ?? 1);
  return { out, inp, wages: b.r.wh > 0 ? b.wages * (r.wh * occ1) / (b.r.wh * occ0 || 1) : b.wages, r };
}
// THE OUTPUT CUT OF AN INPUT SHORTAGE (F386 and its fit on 198 buildings with one short input, 2027-01-01): where the supply of an
// input is under half its demand, output falls by the input's share of the building's input value (base prices) x (1 - supply / half
// the demand), summed over the short inputs, at least 5% and at most 50%; by 75% where an input has no supply at all. Inputs are bought
// in full. ratio(g) -> [supply, demand] of the good where the building buys it (the market; the state for a local good).
function cutOf(inputs, ratio) {
  let iv = 0, shv = 0, zero = false;
  for (const [g, q] of Object.entries(inputs)) { if (!(q > 0)) continue; const v = q * D.price(g); iv += v; const [sup, dem] = ratio(g);
    if (sup <= 0) zero = true; else if (dem > 0 && sup * 2 < dem) shv += (1 - 2 * sup / dem) * v; }
  return zero ? 0.75 : shv > 0 && iv > 0 ? Math.max(0.05, Math.min(0.5, shv / iv)) : 0;
}
const withSwitch = (b, methods) => { const now = [...b.pms]; for (const m of methods) { const g = b.gm[m]; const i = now.findIndex(x => b.gm[x] === g); if (i >= 0) now[i] = m; } return now; };
// a choice (key -> methods) into supply and demand deltas, prices and each building's weekly sales, cost, wages
// fullKeys: the buildings taken with every job filled, whatever their methods (so that a choice is compared with the same buildings
// fully staffed on their old methods)
function evaluate(px, choice, instant, fullKeys) {
  const dS = {}, dB = {}, mS = {}, mB = {}; const F = new Map(), CUTS = new Map();
  for (const b of B) {
    const full = !!fullKeys && fullKeys.has(b.key);
    const now = choice.get(b.key) || b.pms; const f1 = flows(b, now, instant, full); F.set(b.key, f1);
    if (now === b.pms && !full) continue; const f0 = flows(b, b.pms, false);
    for (const g of new Set([...Object.keys(f0.out), ...Object.keys(f1.out)])) { const d = (f1.out[g] || 0) - (f0.out[g] || 0); (dS[b.state] ||= {})[g] = (dS[b.state][g] || 0) + d; mS[g] = (mS[g] || 0) + d; }
    for (const g of new Set([...Object.keys(f0.inp), ...Object.keys(f1.inp)])) { const d = (f1.inp[g] || 0) - (f0.inp[g] || 0); (dB[b.state] ||= {})[g] = (dB[b.state][g] || 0) + d; mB[g] = (mB[g] || 0) + d; }
  }
  // the shortage cut after the choice over the cut the save's figures already carry: supply and demand where each building buys,
  // before and after (one round: the cut's own effect on supply is not fed back into the ratios)
  if (!NOCUT) {
    const before = (st, g) => { if (D.isLocal(g)) { const x = px.sg[st]?.[g] || { s: 0, b: 0 }; return [x.s, x.b]; } const m = px.mg[g] || { S: 0, B: 0 }; return [m.S, m.B]; };
    const after = (st, g) => { const [s0, b0] = before(st, g); return D.isLocal(g) ? [s0 + (dS[st]?.[g] || 0), b0 + (dB[st]?.[g] || 0)] : [s0 + (mS[g] || 0), b0 + (mB[g] || 0)]; };
    for (const b of B) { const f1 = F.get(b.key); const c0 = cutOf(b.r.i, g => before(b.state, g)), c1 = cutOf(f1.r.i, g => after(b.state, g));
      if (c0 || c1) CUTS.set(b.key, [c0, c1, cutOf(Object.fromEntries(Object.entries(f1.r.i).filter(([g]) => !D.isLocal(g))), g => after(b.state, g))]);
      if (c0 === c1) continue; const k = (1 - c1) / (1 - c0);
      for (const g of Object.keys(f1.out)) { if (!(f1.out[g] > 0)) continue; const d = f1.out[g] * (k - 1); f1.out[g] += d; (dS[b.state] ||= {})[g] = (dS[b.state][g] || 0) + d; mS[g] = (mS[g] || 0) + d; } }
  }
  // a state's market access after the choice: min(1, infrastructure / its usage), exact in the logs (--access-check); a method's
  // infrastructure is taken per staffed level
  const dInf = {}; for (const b of B) { const now = choice.get(b.key); if (!now) continue; let d = 0; for (const m of now) d += D.pm(m).infra; for (const m of b.pms) d -= D.pm(m).infra; if (d) dInf[b.state] = (dInf[b.state] || 0) + d * b.staffing; }
  const access = st => { if (!dInf[st]) return px.st[st].access; const [inf, use] = S.infra[REG_OF[st]] || [0, 0]; return use > 0 ? Math.min(1, Math.max(0, (inf + dInf[st]) / use)) : px.st[st].access; };
  const price = (st, g) => {   // price / base - 1
    if (fixedPrice(g)) return 0;
    const x = px.sg[st]?.[g] || { s: 0, b: 0 }; const own = P(x.b + (dB[st]?.[g] || 0), x.s + (dS[st]?.[g] || 0));
    if (D.isLocal(g)) return own;
    const m = px.mg[g]; const k = access(st) * px.st[st].mapi;
    return k * (m ? P(m.B + (mB[g] || 0), m.S + (mS[g] || 0)) : 0) + (1 - k) * own;
  };
  const rows = [];
  for (const b of B) {
    const f = F.get(b.key); let sales = 0, cost = 0;
    for (const [g, q] of Object.entries(f.out)) sales += q * D.price(g) * (1 + price(b.state, g));
    for (const [g, q] of Object.entries(f.inp)) cost += q * D.price(g) * (1 + price(b.state, g));
    let gdp = 0; if (D.makesGoods(b.type)) { const pm = g => fixedPrice(g) ? 0 : D.isLocal(g) ? price(b.state, g) : (px.mg[g] ? P(px.mg[g].B + (mB[g] || 0), px.mg[g].S + (mS[g] || 0)) : 0);
      for (const [g, q] of Object.entries(f.out)) gdp += q * D.price(g) * (1 + pm(g)); for (const [g, q] of Object.entries(f.inp)) gdp -= q * D.price(g) * (1 + pm(g)); }
    rows.push({ b, sales, cost, wages: f.wages, va: sales - cost, profit: sales - cost - f.wages, gdp });
  }
  return { rows, price, dS, dB, mS, mB, cuts: CUTS };
}

// ---------------------------------------------------------------- THE BUTTON'S SIDE
const CUT_GOODS = ['electricity', 'transportation'].filter(g => D.GOODS[g]);
const flowOf = m => recipe([m]);
// which methods the country can use (the script asks can_activate_production_method; here: its technologies, the world's, its laws and
// the method the group's method is tied to)
function available(b, m, now) {
  const raw = D.PMB[m];
  if (!listOf(raw, 'unlocking_technologies').every(t => TECH.has(t))) return false;
  if (!listOf(raw, 'unlocking_global_technologies').every(t => WORLD.has(t))) return false;
  const ul = listOf(raw, 'unlocking_laws'); if (ul.length && !ul.some(l => LAWS.has(l))) return false;
  if (listOf(raw, 'disallowing_laws').some(l => LAWS.has(l))) return false;
  const up = listOf(raw, 'unlocking_production_methods'); if (up.length && !up.some(x => now.includes(x))) return false;
  // (an EMPTY list gates nothing: vanilla's dry-process coffee carries `unlocking_geographic_regions = { }` and the game lets every country use it)
  if (/unlocking_(principles|religions|identity|company_categories|geographic_regions)/.test(raw.replace(/unlocking_\w+\s*=\s*\{\s*\}/g, ''))) return now.includes(m);
  return true;
}
// stateOrder(line id) -> the states in the order the pass visits them (the game's every_scope_state order changes from call to call)
// prev: what an earlier press of the same game day left (10.180.5: the one-day memory) - its result, passed back in
function button(px, bdLog, kind, stateOrder = null, prev = null) {
  const scriptPrice = (st, g) => px.sg[st]?.[g] ? px.sg[st][g].p : 0;   // the old script: base price where sg:<good> does not exist
  // the choices remembered: supply and demand added so far, by state and in the market (an earlier press of the day included)
  const cl = o => JSON.parse(JSON.stringify(o || {}));
  const DS = cl(prev?.mem.DS), DB = cl(prev?.mem.DB), MS = cl(prev?.mem.MS), MB = cl(prev?.mem.MB), DINF = cl(prev?.mem.DINF);
  const thrMem = new Map(prev?.mem.thrMem), wMem = new Map(prev?.mem.wMem);
  const priceAfter = (st, g, ds, db) => {
    if (fixedPrice(g)) return 0;
    const x = px.sg[st]?.[g] || { s: 0, b: 0 }; const own = P(x.b + (DB[st]?.[g] || 0) + db, x.s + (DS[st]?.[g] || 0) + ds);
    if (D.isLocal(g)) return own;
    const m = px.mg[g] || { B: 0, S: 0 }; const k = px.st[st].access * px.st[st].mapi;
    return k * P(m.B + (MB[g] || 0) + db, m.S + (MS[g] || 0) + ds) + (1 - k) * own;
  };
  const choice = new Map(prev?.choice); const log = [], trace = [];
  // THE RULE OF 2027-01-01 (kind 'v3'; the user's ruling after F386), the emitted script's arithmetic:
  //   a good's own output bonus, as the building reads it (the probe's OB lines; the files' bonus where an older log has none)
  //   the output cut of an electricity or transportation shortage, the state's supply taken as the larger of its own after the switch
  //   and what its producers of the good would make on the best method each can use (pot)
  // v4 (10.180.5): v3 and the infrastructure rule. v5 (10.180.6): v4, NO SWITCH INTO A SHORTAGE (a good the switch buys more of, or makes
  // less of, must keep its demand within twice its supply after it: the market's orders for a traded good, the state's own for a local one),
  // and THE SMALLEST FIRST: the lines by the country's workers in them, in a line the states by the line's workers there.
  // v6 (10.180.7): v5 with ANOTHER AIM - the country's GDP, not the building's profit. The displayed GDP is the value added of the
  // buildings that make goods at the MARKET's prices (a local good at its state's; --gdp-check: 0.97-0.99 of the top bar in four
  // countries). A candidate is worth the building's value added at those prices after the switch, every job filled (no wage term), PLUS
  // what the switch's price change does to the country's other buildings: the change of each moved good's price x the net amount of
  // it the country's other goods producers sell (N: their output less their purchases, counted once from the buildings as they stand).
  // v7 (a test variant too, the 'country' aim): v5 - the building's profit at the prices after the switch - plus the same price-change term.
  const V6 = kind === 'v6', V7 = kind === 'v7', NETV = V6 || V7, V5 = kind === 'v5' || V6 || V7, V4 = kind === 'v4' || V5, V3 = kind === 'v3' || V4;
  const priceG = (st, g, ds, db) => { if (fixedPrice(g)) return 0;
    if (D.isLocal(g)) { const y = px.sg[st]?.[g] || { s: 0, b: 0 }; return P(y.b + (DB[st]?.[g] || 0) + db, y.s + (DS[st]?.[g] || 0) + ds); }
    const m = px.mg[g] || { B: 0, S: 0 }; return P(m.B + (MB[g] || 0) + db, m.S + (MS[g] || 0) + ds); };
  const NET = {}, NETS = {};   // the country's goods producers' net sales of a traded good; a state's, of a local good
  // would the switch with the deltas d ({ good: [supply added, demand added] }) leave a good short: actual figures, what the day's presses added included
  const shortAfter = (st, d) => { for (const [gd, [ds, db]] of Object.entries(d)) { if (!(db > 0 || ds < 0) || fixedPrice(gd)) continue; let sup, dem;
      if (D.isLocal(gd)) { const y = px.sg[st]?.[gd] || { s: 0, b: 0 }; sup = y.s + (DS[st]?.[gd] || 0) + ds; dem = y.b + (DB[st]?.[gd] || 0) + db; }
      else { const y = px.mg[gd] || { S: 0, B: 0 }; sup = y.S + (MS[gd] || 0) + ds; dem = y.B + (MB[gd] || 0) + db; }
      if (sup * 2 < dem) return true; } return false; };
  // a building's workers as the script can count them cheaply: level x occupancy x the heads of one level on each group's first method
  const headsNom = type => D.allGroups(type).reduce((t, g) => t + D.pm(g.pms[0]).head, 0);
  const workers = b => { const x = bdLog.bd[b.key]; return x ? x.level * x.occ * headsNom(b.type) : 0; };
  const regOf = Object.fromEntries(Object.entries(loc).map(([r, n]) => [n, r]));
  // a state's infrastructure short of its usage, as the script reads it (the probe's ST line; the save for an older log), less what this day's presses have added
  const deficit = st => { const v = px.st[st]; const [inf, use] = v && v.inf != null ? [v.inf, v.use] : (S.infra[regOf[st]] || [0, 0]); return use - inf - (DINF[st] || 0); };
  const obOf = (b, g) => !V3 || !D.multGoods.includes(g) ? 1 : Math.max(0, 1 + (bdLog.ob[b.key]?.[g] ?? D.fileBonus(g, b.region, TECH)));
  const pot = {};
  if (V3) for (const b of B) { const x = bdLog.bd[b.key]; if (!x) continue;
    for (const g of CUT_GOODS) { let per = 0;
      for (const grp of D.allGroups(b.type)) { let best = 0; for (const m of grp.pms) { const q = flowOf(m).o[g] || 0; if (q > best && (b.pms.includes(m) || available(b, m, b.pms))) best = q; } per += best; }
      if (per > 0) (pot[b.state] ||= {})[g] = (pot[b.state][g] || 0) + per * x.level * (1 + x.thrMod) * obOf(b, g); } }
  // the cut of a building with the per-level flows r (rc: as it stands), sizes sc1 and sc0; today: yesterday's figures alone
  const cutFor = (b, st, r, rc, sc1, sc0, today) => {
    let shv = 0, zero = false;
    for (const g of CUT_GOODS) { const r1 = r.i[g] || 0; if (!(r1 > 0)) continue;
      const x = px.sg[st]?.[g] || { s: 0, b: 0 };
      let sup = x.s + ((r.o[g] || 0) * sc1 - (rc.o[g] || 0) * sc0) * obOf(b, g), dem = x.b + r1 * sc1 - (rc.i[g] || 0) * sc0;
      if (!today) { sup += DS[st]?.[g] || 0; dem += DB[st]?.[g] || 0; sup = Math.max(sup, pot[st]?.[g] || 0); }
      if (sup <= 0) zero = true; else if (dem > 0 && sup * 2 < dem) shv += (1 - 2 * sup / dem) * r1 * D.price(g); }
    let iv = 0; for (const [g, q] of Object.entries(r.i)) iv += q * D.price(g);
    return zero ? 0.25 : shv > 0 && iv > 0 ? 1 - Math.max(0.05, Math.min(0.5, shv / iv)) : 1;
  };
  // the wage per unit of wage weight, pounds a year: the building's own, else its line's in the state, else in the country
  const w1 = new Map();
  for (const b of B) { const x = bdLog.bd[b.key]; if (!x) continue; let w = 0;
    if (x.occ >= 0.2 && x.level >= 1 && b.r.wh > 0) w = Math.max(0, (x.earn * b.r.heads - 52 * x.profit / x.occ / x.level) / b.r.wh);
    w1.set(b.key, wMem.has(b.key) ? wMem.get(b.key) : w); }   // (a building switched earlier today keeps the wage it was switched at)
  // a building's size as the script reads it under the methods `now`: today's output cut, and the throughput off its earnings
  const sizeEst = (b, now) => { const x = bdLog.bd[b.key], st = b.state; const r0 = recipe(now); let va = 0, gross = 0;
    const cuts = V3 && CUT_GOODS.some(g => D.allGroups(b.type).some(y => y.pms.some(m => (flowOf(m).i[g] || 0) > 0)));
    const fa = cuts ? cutFor(b, st, r0, r0, x.level, x.level, true) : 1;
    for (const [g, q] of Object.entries(r0.o)) { va += q * obOf(b, g) * fa * D.price(g) * (1 + scriptPrice(st, g)); gross += q * D.price(g); }
    for (const [g, q] of Object.entries(r0.i)) { va -= q * D.price(g) * (1 + scriptPrice(st, g)); gross += q * D.price(g); }
    let thr = 1 + x.thrMod;
    if (x.earn > 0 && va > 0 && va > 0.05 * gross && r0.heads > 0) thr = Math.max(0.5, Math.min(4, x.earn * r0.heads / 52 / va));
    if (thrMem.has(b.key)) thr = thrMem.get(b.key);   // (switched earlier today: yesterday's earnings no longer fit its methods)
    return { r0, cuts, fa, thr }; };
  if (NETV) for (const b of B) { const x = bdLog.bd[b.key]; if (!x || !D.makesGoods(b.type)) continue;
    const { r0, fa, thr } = sizeEst(b, choice.get(b.key) || b.pms); const sz = x.level * x.occ * thr;
    for (const g of new Set([...Object.keys(r0.o), ...Object.keys(r0.i)])) { const net = ((r0.o[g] || 0) * obOf(b, g) * fa - (r0.i[g] || 0)) * sz;
      if (D.isLocal(g)) (NETS[b.state] ||= {})[g] = (NETS[b.state][g] || 0) + net; else NET[g] = (NET[g] || 0) + net; } }
  const mean = a => a.length ? a.reduce((p, q) => p + q, 0) / a.length : 0;
  const lineSize = l => B.filter(b => l.b.includes(b.type)).reduce((t, b) => t + workers(b), 0);
  const linesInOrder = V5 ? D.lines.map((l, i) => ({ l, i, w: lineSize(l) })).sort((a, b) => a.w - b.w || a.i - b.i).map(x => x.l) : D.lines;
  const statesOf = l => { if (stateOrder) return stateOrder(l.id); if (!V5) return px.order;
    const w = st => B.filter(b => b.state === st && l.b.includes(b.type)).reduce((t, b) => t + workers(b), 0);
    return px.order.map((st, i) => ({ st, i, w: w(st) })).sort((a, b) => a.w - b.w || a.i - b.i).map(x => x.st); };
  const lineOrder = [];
  for (const l of linesInOrder) {
    if (l.locked0) continue;   // the buttons above the list leave a locked line alone
    lineOrder.push(l.id);
    const mine = B.filter(b => l.b.includes(b.type) && bdLog.bd[b.key]);
    const wc = mean(mine.map(b => w1.get(b.key)).filter(w => w > 0));
    for (const st of statesOf(l)) for (const type of l.b) {
      const b = byKey.get(st + '|' + type); if (!b || !bdLog.bd[b.key]) continue;
      const groups = D.makesGoods(type) ? D.G.get(type).filter(g => g.pure || (V4 && g.infra)) : []; if (!groups.length) continue;
      const x = bdLog.bd[b.key];
      const wst = mean(mine.filter(o => o.state === st).map(o => w1.get(o.key)).filter(w => w > 0)) || wc;
      const w = w1.get(b.key) > 0 ? w1.get(b.key) : wst;
      let now = [...(choice.get(b.key) || b.pms)];
      // the building's size as the script takes it: level x occupancy x throughput, the throughput from its earnings
      const { r0, cuts, thr } = sizeEst(b, now);
      b.thrE = thr;
      // THE STAFF (the user, 2026-12-31): every method, the active one too, is valued with all its jobs filled, at today's wage;
      // neither a labour shortage nor a change of wages is counted
      const occ = 1;
      let f0 = cuts ? cutFor(b, st, r0, r0, x.level * occ * thr, x.level * occ * thr, false) : 1;
      for (const g of groups) {
        const cur = now.find(m => b.gm[m] === g.g); if (!cur) continue;
        if (g.infra) {
          // THE INFRASTRUCTURE RULE (the user, 2027-01-01; 10.180.5): where the state uses more infrastructure than it has, a method of
          // the group that adds more of it is taken, whatever it earns, unless a good it buys more of would be short after the switch
          // (under half its demand: the market for a traded good, the state - or what the state could make - for a local one). The
          // method with the most infrastructure that passes; otherwise the group is left alone.
          const def = deficit(st), rc = recipe(now), sc0 = x.level * occ * thr, i0 = D.pm(cur).infra; let pick = null;
          if (def > 0) for (const m of g.pms) { if (m === cur || !available(b, m, now) || !(D.pm(m).infra > (pick ? D.pm(pick.m).infra : i0))) continue;
            const r = recipe(now.map(k => (k === cur ? m : k))); const f1 = cuts ? cutFor(b, st, r, rc, sc0, sc0, false) : 1; const d = {}; let short = false;
            for (const gd of new Set([...Object.keys(rc.o), ...Object.keys(rc.i), ...Object.keys(r.o), ...Object.keys(r.i)])) { const ob = obOf(b, gd);
              const ds = ((r.o[gd] || 0) * f1 - (rc.o[gd] || 0) * f0) * sc0 * ob, db = ((r.i[gd] || 0) - (rc.i[gd] || 0)) * sc0; d[gd] = [ds, db];
              if (V5 || !(db > 0) || fixedPrice(gd)) continue;
              let sup, dem; if (D.isLocal(gd)) { const y = px.sg[st]?.[gd] || { s: 0, b: 0 }; sup = Math.max(y.s + (DS[st]?.[gd] || 0) + ds, pot[st]?.[gd] || 0); dem = y.b + (DB[st]?.[gd] || 0) + db; }
              else { const y = px.mg[gd] || { S: 0, B: 0 }; sup = y.S + (MS[gd] || 0) + ds; dem = y.B + (MB[gd] || 0) + db; }
              if (sup * 2 < dem) short = true; }
            if (V5) short = shortAfter(st, d);
            if (!short) pick = { m, d, f1 }; }
          trace.push({ key: b.key, group: g.g, infra: true, cut: {}, scores: {}, pick: pick ? g.pms.indexOf(pick.m) : -1, gain: pick ? D.pm(pick.m).infra - i0 : 0, need: def, thr, w, did: !!pick });
          if (pick) { log.push({ key: b.key, group: g.g, from: cur, to: pick.m, gain: 0, infra: true });
            DINF[st] = (DINF[st] || 0) + (D.pm(pick.m).infra - i0) * x.level; now = now.map(k => (k === cur ? pick.m : k)); f0 = pick.f1; thrMem.set(b.key, thr); wMem.set(b.key, w);
            if (NETV) for (const [gd, [ds, db]] of Object.entries(pick.d)) { if (D.isLocal(gd)) (NETS[st] ||= {})[gd] = (NETS[st][gd] || 0) + ds - db; else NET[gd] = (NET[gd] || 0) + ds - db; }
            for (const [gd, [ds, db]] of Object.entries(pick.d)) { (DS[st] ||= {})[gd] = (DS[st][gd] || 0) + ds; (DB[st] ||= {})[gd] = (DB[st][gd] || 0) + db; MS[gd] = (MS[gd] || 0) + ds; MB[gd] = (MB[gd] || 0) + db; } }
          continue;
        }
        const cands = g.pms.filter(m => m === cur || available(b, m, now));
        const rc = recipe(now);
        const score = m => {
          const meth = now.map(k => (k === cur ? m : k)); const r = recipe(meth);
          if (kind === 'old') {   // the group's own goods at today's prices, less its wages
            const p = D.pm(m); let s = 0;
            for (const [gd, q] of Object.entries(p.gout)) s += q * D.price(gd) * (1 + scriptPrice(st, gd));
            for (const [gd, q] of Object.entries(p.gin)) s -= q * D.price(gd) * (1 + scriptPrice(st, gd));
            for (const [gd, q] of Object.entries(p.burn)) s -= q * D.price(gd) * (1 + scriptPrice(st, gd));
            let wh = 0; for (const [pt, n] of Object.entries(p.emp)) wh += n * D.wageWeight(pt);
            return { s: s - w * wh / 52 + (m === cur ? 0.01 : 0), d: null };
          }
          // the whole building at the prices after the switch: its occupancy, every good it makes or buys, its wage bill
          const occM = 1;
          const sc0 = x.level * occ * thr, sc1 = x.level * occM * thr; let s = 0; const d = {};
          const f1 = cuts ? cutFor(b, st, r, rc, sc1, sc0, false) : 1;
          for (const gd of new Set([...Object.keys(rc.o), ...Object.keys(rc.i), ...Object.keys(r.o), ...Object.keys(r.i)])) {
            const ob = obOf(b, gd);
            const ds = ((r.o[gd] || 0) * f1 * sc1 - (rc.o[gd] || 0) * f0 * sc0) * ob, db = (r.i[gd] || 0) * sc1 - (rc.i[gd] || 0) * sc0;
            d[gd] = [ds, db];
            if (V6) {   // the GDP aim: the building's value added at the market's price after, and the price change on the country's other net sales
              const pA = priceG(st, gd, ds, db); s += D.price(gd) * (1 + pA) * ((r.o[gd] || 0) * ob * f1 - (r.i[gd] || 0)) * sc1;
              if (ds !== 0 || db !== 0) { const own = ((rc.o[gd] || 0) * ob * f0 - (rc.i[gd] || 0)) * sc0; const others = ((D.isLocal(gd) ? NETS[st]?.[gd] : NET[gd]) || 0) - own;
                s += D.price(gd) * (pA - priceG(st, gd, 0, 0)) * others; }
              continue; }
            s += D.price(gd) * (1 + priceAfter(st, gd, ds, db)) * ((r.o[gd] || 0) * ob * f1 - (r.i[gd] || 0)) * sc1;
            if (V7 && (ds !== 0 || db !== 0) && !fixedPrice(gd)) { const own = ((rc.o[gd] || 0) * ob * f0 - (rc.i[gd] || 0)) * sc0; const others = ((D.isLocal(gd) ? NETS[st]?.[gd] : NET[gd]) || 0) - own;
              s += D.price(gd) * (priceG(st, gd, ds, db) - priceG(st, gd, 0, 0)) * others; }
          }
          return { s: V6 ? s : s - w * r.wh / 52 * x.level * occM, d, occM, f1 };
        };
        let best = null, bestM = null; const sc = {};
        for (const m of cands) { const v = score(m); sc[m] = v; if (V5 && m !== cur && v.d && shortAfter(st, v.d)) { v.short = true; continue; } if (!best || v.s > best.s) { best = v; bestM = m; } }
        if (process.env.PMR_DBG && kind === process.env.PMR_DBG_KIND && (b.key + '|' + g.g).includes(process.env.PMR_DBG)) console.error('DBG', b.key, g.g, 'cur', cur, JSON.stringify(Object.fromEntries(Object.entries(sc).map(([m, v]) => [m, { s: Math.round(v.s), short: !!v.short, d: v.d }]))));
        // really tiny gains are refused: under MARGIN of what the building earns a week (new button only)
        const gain = best.s - sc[cur].s, need = Math.max(1, MARGIN * Math.abs(V6 ? sc[cur].s : x.profit));
        trace.push({ key: b.key, group: g.g, refused: Object.values(sc).filter(v => v.short).length, cut: Object.fromEntries(Object.entries(sc).map(([m, v]) => [m, v.f1 ?? 1])), scores: Object.fromEntries(Object.entries(sc).map(([m, v]) => [m, v.s])), pick: g.pms.indexOf(bestM), gain, need, thr, w, did: kind !== 'old' && bestM !== cur && !(gain <= need) });
        if (kind !== 'old' && bestM !== cur && !(gain > need)) { bestM = cur; best = sc[cur]; }
        if (bestM !== cur) {
          log.push({ key: b.key, group: g.g, from: cur, to: bestM, gain: best.s - sc[cur].s });
          now = now.map(k => (k === cur ? bestM : k)); if (best.f1 != null) f0 = best.f1; thrMem.set(b.key, thr); wMem.set(b.key, w);
          // the game itself then drops a method of another group that is tied to the method just left (a mandated automation), for the
          // first one the building may use; the script does not count that method's goods (met under the GDP aim only: F390)
          for (const gg of D.allGroups(b.type)) { const k = now.find(z => gg.pms.includes(z)); if (!k || gg === g) continue; const up = listOf(D.PMB[k], 'unlocking_production_methods');
            if (up.length && !up.some(z => now.includes(z))) { const alt = gg.pms.find(z => available(b, z, now)); if (alt) now = now.map(z => (z === k ? alt : z)); } }
          if (NETV && best.d) for (const [gd, [ds, db]] of Object.entries(best.d)) { if (D.isLocal(gd)) (NETS[st] ||= {})[gd] = (NETS[st][gd] || 0) + ds - db; else NET[gd] = (NET[gd] || 0) + ds - db; }
          if (best.d) { for (const [gd, [ds, db]] of Object.entries(best.d)) { (DS[st] ||= {})[gd] = (DS[st][gd] || 0) + ds; (DB[st] ||= {})[gd] = (DB[st][gd] || 0) + db; MS[gd] = (MS[gd] || 0) + ds; MB[gd] = (MB[gd] || 0) + db; } }
        }
      }
      if (now.join() !== b.pms.join()) choice.set(b.key, now); else choice.delete(b.key);
    }
  }
  return { choice, log, trace, pot, lineOrder, mem: { DS, DB, MS, MB, DINF, thrMem, wMem } };
}

// ---------------------------------------------------------------- the report
const px = readPx(C.labels.prices), bdLog = readBD(C.labels.buildings);
const fmt = (x, w = 10) => (Math.round(x)).toLocaleString('en-US').padStart(w);
const stat = v => { v = [...v].sort((p, q) => p - q); return v.length ? `n ${v.length}, mean ${(v.reduce((p, q) => p + q, 0) / v.length).toFixed(3)}, median ${v[v.length >> 1].toFixed(3)}, 9 in 10 under ${v[Math.floor(v.length * 0.9)].toFixed(3)}` : 'n 0'; };
console.log(`THE PROFIT BUTTON, MODELLED - ${C.tag}, ${S.date}; ${B.length} buildings in ${px.order.length} states; mod ${MOD}`);

if (flag('check')) {
  console.log('\n== 1. THE PRICE FORMULA against the logged state prices (price / base - 1)');
  const e = [];
  for (const [st, gs] of Object.entries(px.sg)) for (const [g, v] of Object.entries(gs)) { if (fixedPrice(g) || (v.s === 0 && v.b === 0)) continue;
    const k = px.st[st].access * px.st[st].mapi; const m = px.mg[g]; const own = P(v.b, v.s);
    e.push(Math.abs(v.p - (D.isLocal(g) ? own : k * (m ? m.p : 0) + (1 - k) * own))); }
  console.log(`   |formula - game|: ${stat(e)}`);
  console.log('\n== 2. THE BASELINE: the model\'s weekly sales and costs of every building against the save\'s');
  const base = evaluate(px, new Map(), false); let ms = 0, ss = 0, mc = 0, sc = 0;
  for (const r of base.rows) { ms += r.sales; ss += r.b.sales; mc += r.cost; sc += r.b.cost; }
  console.log(`   sales: model ${fmt(ms)}  save ${fmt(ss)}  (${(ms / ss).toFixed(3)})   costs: model ${fmt(mc)}  save ${fmt(sc)}  (${(mc / sc).toFixed(3)})`);
  console.log('\n== 3. THE BUILDING\'S SIZE as the button takes it: throughput from earnings against the save\'s');
  const tr = [], tm = []; button(px, bdLog, 'new');
  for (const b of B) if (b.thrE && D.profitGroups(b.type).length) { tr.push(Math.abs(b.thrE / (b.thr * b.calAvg) - 1)); tm.push(Math.abs((1 + (bdLog.bd[b.key]?.thrMod || 0)) / (b.thr * b.calAvg) - 1)); }
  console.log(`   |estimate / save - 1|: ${stat(tr)}\n   with the building's own throughput modifier alone: ${stat(tm)}`);
  if (C.labels.pressed_methods && C.labels.day_after) {
    console.log('\n== 4. A LOGGED PRESS (the methods logged after it): the game\'s figures a day later against the model\'s (instant: the staff stays)');
    const pressed = readBD(C.labels.pressed_methods), after = readPx(C.labels.day_after); const choice = new Map(); let n = 0;
    for (const b of B) { const lg = pressed.pm[b.key]; if (!lg) continue; const now = withSwitch(b, lg); if (now.join() !== b.pms.join()) { choice.set(b.key, now); n++; } }
    const ev = evaluate(px, choice, true);
    console.log(`   ${n} buildings on other methods. The market: good, sell orders before -> model | game, buy orders before -> model | game, price model | game`);
    for (const g of Object.keys(px.mg)) { const x = px.mg[g], y = after.mg[g]; if (!y) continue; const dS = ev.mS[g] || 0, dB = ev.mB[g] || 0; if (Math.abs(dS) + Math.abs(dB) < 0.05 * (x.S + x.B + 1)) continue;
      console.log(`   ${g.padEnd(15)}${fmt(x.S, 8)} ->${fmt(x.S + dS, 8)} |${fmt(y.S, 8)}   ${fmt(x.B, 8)} ->${fmt(x.B + dB, 8)} |${fmt(y.B, 8)}   ${P(x.B + dB, x.S + dS).toFixed(3).padStart(7)} | ${y.p.toFixed(3).padStart(6)}`); }
    const eP = [], e0 = [];
    for (const [st, gs] of Object.entries(after.sg)) for (const [g, y] of Object.entries(gs)) { const x0 = px.sg[st]?.[g]; if (!x0 || fixedPrice(g)) continue; const p = ev.price(st, g); if (Math.abs(y.p - x0.p) < 0.02 && Math.abs(p - x0.p) < 0.02) continue; eP.push(Math.abs(p - y.p)); e0.push(Math.abs(x0.p - y.p)); }
    console.log(`   state prices that moved: |model - game| ${stat(eP)}\n                            |before - game| ${stat(e0)}`);
    // (a building's weekly_profit read a day after a switch is not compared: it still mixes the week before the switch)
  }
}

function outcome(name, choice) {
  const base0 = evaluate(px, new Map(), false); const row = {};
  const keys = new Set(choice.keys()); const baseFull = evaluate(px, new Map(), false, keys);
  for (const [h, instant] of [['day', true], ['steady', false], ['full', false]]) {
    const ev = h === 'full' ? evaluate(px, choice, false, keys) : evaluate(px, choice, instant); const base = h === 'full' ? baseFull : base0; let va = 0, pr = 0, vaS = 0, prS = 0, va0 = 0, pr0 = 0, vaS0 = 0, prS0 = 0; const byType = {};
    ev.rows.forEach((r, i) => { const b0 = base.rows[i]; pr += r.profit; pr0 += b0.profit; if (r.b.sales > 0) { va += r.va; va0 += b0.va; }
      if (choice.has(r.b.key)) { vaS += r.va; prS += r.profit; vaS0 += b0.va; prS0 += b0.profit; const t = (byType[D.lineOf.get(r.b.type)] ||= { n: 0, dva: 0, dpr: 0 }); t.n++; t.dva += r.va - b0.va; t.dpr += r.profit - b0.profit; } });
    const each = ev.rows.map((r, i) => ({ key: r.b.key, d: r.profit - base.rows[i].profit, p0: base.rows[i].profit })).filter(x => choice.has(x.key)).sort((a, b) => a.d - b.d);
    row[h] = { dva: va - va0, dpr: pr - pr0, dvaS: vaS - vaS0, dprS: prS - prS0, prS0, va0, byType, each };
  }
  console.log(`\n-- ${name}: ${choice.size} buildings switched`);
  console.log(`   switched buildings' weekly profit ${fmt(row.steady.prS0)} before;  a day later ${row.day.dprS >= 0 ? '+' : ''}${fmt(row.day.dprS, 0)};  settled staff ${row.steady.dprS >= 0 ? '+' : ''}${fmt(row.steady.dprS, 0)};  every job filled, before and after ${row.full.dprS >= 0 ? '+' : ''}${fmt(row.full.dprS, 0)} (on ${fmt(row.full.prS0, 0)})`);
  console.log(`   the goods producers' value added a week (what the displayed GDP follows) ${fmt(row.steady.va0)} before;  a day later ${row.day.dva >= 0 ? '+' : ''}${fmt(row.day.dva, 0)} (${(100 * row.day.dva / row.steady.va0).toFixed(1)}%);  settled staff ${row.steady.dva >= 0 ? '+' : ''}${fmt(row.steady.dva, 0)} (${(100 * row.steady.dva / row.steady.va0).toFixed(1)}%)`);
  const ea = row.steady.each; const losers = ea.filter(x => x.d < -Math.max(1, 0.01 * Math.abs(x.p0)));
  console.log(`   switched buildings that end with less profit (settled staff, by more than 1%): ${losers.length} of ${ea.length}` + (losers.length ? '; the largest: ' + losers.slice(0, 4).map(x => `${x.key.replace('building_', '')} ${fmt(x.d, 0)} of ${fmt(x.p0, 0)}`).join(', ') : ''));
  const t = Object.entries(row.steady.byType).sort((a, b) => a[1].dpr - b[1].dpr);
  console.log('   by line (settled staff): line, buildings switched, profit change, value added change');
  for (const [k, v] of [...t.slice(0, ROWS), ...(t.length > ROWS ? t.slice(-Math.min(4, t.length - ROWS)) : [])]) console.log(`     ${k.padEnd(18)}${String(v.n).padStart(4)}${fmt(v.dpr, 11)}${fmt(v.dva, 11)}`);
  return row;
}

console.log(`\n== THE BUTTON'S OUTCOME in the model (weekly pounds; "a day later": the staff stays; "settled staff": added jobs filled to the building's present occupancy; "every job filled": the switched buildings fully staffed on the old and on the new methods, the end state the button's rule assumes)`);
const old = button(px, bdLog, 'old'), neu = button(px, bdLog, 'new'), v3 = button(px, bdLog, 'v3'), v4 = button(px, bdLog, 'v4'), v5 = button(px, bdLog, 'v5'), v6 = button(px, bdLog, 'v6'), v7 = button(px, bdLog, 'v7');
if (C.labels.pressed_methods) {
  const pressed = readBD(C.labels.pressed_methods); const logged = new Map(); let same = 0, diff = 0; const ex = [];
  for (const b of B) { const lg = pressed.pm[b.key]; if (!lg) continue; const now = withSwitch(b, lg); if (now.join() !== b.pms.join()) logged.set(b.key, now);
    if (!D.profitGroups(b.type).length || D.lines.find(l => l.id === D.lineOf.get(b.type)).locked0) continue;
    const mine = old.choice.get(b.key) || b.pms; if (mine.join() === now.join()) same++; else { diff++; if (ex.length < 8) ex.push(`${b.key}: game ${now.filter(m => !mine.includes(m)).join(' ')} | model ${mine.filter(m => !now.includes(m)).join(' ')}`); } }
  console.log(`\n   the shipped button replayed in the model against the logged press: the same methods in ${same} buildings, other methods in ${diff}`);
  { let sn = 0, dn = 0; for (const b of B) { if (!pressed.pm[b.key] || !D.profitGroups(b.type).length || D.lines.find(l => l.id === D.lineOf.get(b.type)).locked0) continue; const now = withSwitch(b, pressed.pm[b.key]); const mine = neu.choice.get(b.key) || b.pms; if (mine.join() === now.join()) sn++; else dn++; }
    console.log(`   the new button played in the model (its own order of states) against the logged press: the same methods in ${sn} buildings, other methods in ${dn}`); }
  for (const e of ex) console.log('     ' + e);
  outcome('THE LOGGED PRESS (the methods the game held after it)', logged);
}
outcome('THE SHIPPED BUTTON, replayed in the model (today\'s prices)', old.choice);
outcome(`THE NEW BUTTON (prices after each switch, one pass, choices remembered; margin ${MARGIN})`, neu.choice);
outcome('THE BUTTON OF 2027-01-01 (the same, with each good\'s own output bonus and the cut of an electricity or transportation shortage)', v3.choice);
{ let same = 0, diff = 0; for (const b of B) { const a = (neu.choice.get(b.key) || b.pms).join(), c = (v3.choice.get(b.key) || b.pms).join(); if (a === c) same++; else diff++; } console.log(`\n   the two rules end on the same methods in ${same} buildings, on other methods in ${diff}`); }
outcome('THE BUTTON OF 10.180.5 (the same, and a method that adds infrastructure is taken where the state is short of it)', v4.choice);
{ const f = v4.log.filter(x => x.infra); const c = {}; for (const x of f) c[`${x.from.replace(/^pm_/, '')} -> ${x.to.replace(/^pm_/, '')}`] = (c[`${x.from.replace(/^pm_/, '')} -> ${x.to.replace(/^pm_/, '')}`] || 0) + 1;
  const defs = px.order.filter(st => { const [inf, use] = S.infra[REG_OF[st]] || [0, 0]; return inf < use; });
  console.log(`\n   states short of infrastructure: ${defs.length} of ${px.order.length}; infrastructure switches: ${f.length}` + (f.length ? ' (' + Object.entries(c).map(([k, n]) => `${k} x${n}`).join('; ') + ')' : ''));
  // a second press in the same instant, the first one remembered: what is left to switch
  const again = button(px, bdLog, 'v4', () => px.order, v4);
  { const tot = c => evaluate(px, c, false).rows.reduce((t, r) => t + r.profit, 0); const t0 = tot(new Map()), t1 = tot(v4.choice), t2 = tot(again.choice); console.log(`   every building's weekly profit together (settled staff): ${fmt(t0, 0)} before, ${t1 - t0 >= 0 ? '+' : ''}${fmt(t1 - t0, 0)} after one press, ${t2 - t0 >= 0 ? '+' : ''}${fmt(t2 - t0, 0)} after a second press the same day`); }
  console.log(`   a second press in the same instant switches ${again.log.length} group(s) more` + (again.log.length ? ': ' + again.log.slice(0, 6).map(x => `${x.key.replace('building_', '')} ${x.from.replace(/^pm_/, '')}>${x.to.replace(/^pm_/, '')}`).join('; ') : '')); }
outcome('THE BUTTON OF 10.180.6 (the same, no switch into a shortage, the smallest first)', v5.choice);
{ let refused = 0; for (const t of v5.trace) if (t.refused) refused += t.refused; console.log(`\n   candidates refused because a good would be short after the switch: ${refused}; groups switched ${v5.log.length} (the rule of 10.180.5: ${v4.log.length})`); }
outcome('THE GDP BUTTON (10.180.7: the same pass, no shortage, the smallest first; the aim is the country\'s value added at the market\'s prices)', v6.choice);
{ const tot = (c, k) => evaluate(px, c, false).rows.reduce((t, r) => t + r[k], 0); const day = (c, k) => evaluate(px, c, true).rows.reduce((t, r) => t + r[k], 0); const e = new Map();
  const g0 = tot(e, 'gdp'), p0 = tot(e, 'profit'); const line = (name, c) => console.log(`   ${name.padEnd(22)} GDP (market prices) a day later ${(100 * (day(c, 'gdp') / g0 - 1)).toFixed(1)}%, settled ${(100 * (tot(c, 'gdp') / g0 - 1)).toFixed(1)}%; every building's profit settled ${(100 * (tot(c, 'profit') / p0 - 1)).toFixed(1)}%; groups switched ${[...c.keys()].length ? '' : ''}`);
  console.log(`\n   THE TWO AIMS by the model's truth side (GDP ${fmt(g0 * 52 / 1e6, 0)}M a year, profit ${fmt(p0, 0)} a week, before):`); line('the profit button', v5.choice); line('the GDP button', v6.choice); line('the country button', v7.choice);
  const c6 = {}; for (const x of v6.log) c6[`${x.from.replace(/^pm_/, '')} -> ${x.to.replace(/^pm_/, '')}`] = (c6[`${x.from.replace(/^pm_/, '')} -> ${x.to.replace(/^pm_/, '')}`] || 0) + 1;
  console.log(`   the country button: ${v7.log.length} groups switched; against the profit button's ${v5.log.length}: ${[...v7.choice.keys()].filter(k => (v5.choice.get(k) || []).join() !== v7.choice.get(k).join()).length + [...v5.choice.keys()].filter(k => !v7.choice.has(k)).length} buildings end on other methods`);
  console.log(`   the GDP button's switches (${v6.log.length} groups; the profit button ${v5.log.length}): ` + Object.entries(c6).sort((a, b) => b[1] - a[1]).slice(0, 16).map(([k, n]) => `${k} x${n}`).join('; ')); }
const cnt = {}; for (const s of v3.log) cnt[`${s.from} -> ${s.to}`] = (cnt[`${s.from} -> ${s.to}`] || 0) + 1;
console.log('\n   the 2027-01-01 button\'s switches: ' + Object.entries(cnt).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} x${n}`).join('; '));

if (flag('debug-order')) {   // why a switched building ends lower: the button's own estimate, the truth right after its switch, the truth at the end
  const base = evaluate(px, new Map(), false); const p0 = new Map(base.rows.map(r => [r.b.key, r.profit]));
  const fin = evaluate(px, neu.choice, false); const pf = new Map(fin.rows.map(r => [r.b.key, r.profit]));
  const prefix = new Map(); const at = new Map(); const exp = new Map(); const sw = new Map();
  for (const s of neu.log) { const b = byKey.get(s.key); const now = withSwitch({ ...b, pms: prefix.get(s.key) || b.pms }, [s.to]); 
    const before = evaluate(px, prefix, false).rows.find(r => r.b.key === s.key).profit; prefix.set(s.key, now);
    const after = evaluate(px, prefix, false).rows.find(r => r.b.key === s.key).profit;
    at.set(s.key, (at.get(s.key) || 0) + after - before); exp.set(s.key, (exp.get(s.key) || 0) + s.gain); (sw.get(s.key) || sw.set(s.key, []).get(s.key)).push(`${s.from.replace(/^pm_/, '')}>${s.to.replace(/^pm_/, '')}`); }
  const rows = [...at.keys()].map(k => ({ k, exp: exp.get(k), at: at.get(k), fin: pf.get(k) - p0.get(k), p0: p0.get(k) })).sort((a, b) => a.fin - b.fin);
  console.log('\nbuilding: profit before | the button expected | truth right after its switches | truth at the end | switches');
  for (const r of [...rows.slice(0, 14), ...rows.slice(-5)]) console.log(`${r.k.replace('building_', '').padEnd(46)}${fmt(r.p0, 9)}${fmt(r.exp, 9)}${fmt(r.at, 9)}${fmt(r.fin, 9)}   ${sw.get(r.k).join(' ')}`);
  let se = 0, sa = 0, sf = 0; for (const r of rows) { se += r.exp; sa += r.at; sf += r.fin; } console.log(`all ${rows.length}: expected ${fmt(se)}, truth right after ${fmt(sa)}, truth at the end ${fmt(sf)}`);
}

// ---------------------------------------------------------------- the game's own press of the new button against the model's
// (a probe build logs every score and pick: PMR_MC|SCORE and PMR_MC|PICK between PMR_PX|PRESS|logged and PMR_PX|PRESSED)
if (flag('trace')) {
  const blocks = []; let cur = null;
  for (const l of logLines) { if (l.includes('PMR_PX|PRESS|logged')) { cur = { head: l.slice(l.indexOf('PMR_PX|')).trim(), score: new Map(), pick: new Map(), cut: new Map(), pot: new Map() }; blocks.push(cur); continue; }
    if (l.includes('PMR_PX|PRESSED')) { cur = null; continue; } if (!cur) continue;
    const i = l.indexOf('PMR_MC|'); if (i < 0) continue; const f = l.slice(i).trim().split('|');
    if (f[1] === 'INFRA') { cur.infra = true; if (f[2] === 'v5') cur.v5 = true; if (f[2] === 'v6') cur.v6 = true; if (f[2] === 'v7') cur.v7 = true; }
    if (f[1] === 'SCORE') { cur.score.set(`${f[2]}|${f[3]}|${f[4]}|${f[5]}`, +f[6]); if (f[7] != null) cur.cut.set(`${f[2]}|${f[3]}|${f[4]}|${f[5]}`, +f[7]); }
    else if (f[1] === 'POT') cur.pot.set(f[2], [+f[3], +f[4]]);
    else if (f[1] === 'PICK') cur.pick.set(`${f[2]}|${f[3]}|${f[4]}`, { pick: +f[5], gain: +f[6], need: +f[7], thr: +f[8], did: +f[9], w: +f[10], occ: +f[11] }); }
  const blk = blocks[+(C.press_block || 0)];
  if (!blk) throw new Error('profit_button_model: the log holds no logged press (PMR_PX|PRESS|logged)');
  // the model replays the pass in the game's own order of states, line by line
  const ord = {}; for (const k of blk.pick.keys()) { const [st, type] = k.split('|'); const a = (ord[D.lineOf.get(type)] ||= []); if (!a.includes(st)) a.push(st); }
  const RULE = blk.v7 ? 'v7' : blk.v6 ? 'v6' : blk.v5 ? 'v5' : blk.infra ? 'v4' : blk.cut.size ? 'v3' : 'new';
  const rerun = button(px, bdLog, RULE, id => [...(ord[id] || []), ...px.order.filter(st => !(ord[id] || []).includes(st))]);
  console.log(`\n== THE GAME'S PRESS against the model (${blk.head}; the rule of ${RULE === 'v7' ? 'the country aim' : RULE === 'v6' ? '10.180.7, the GDP aim' : RULE === 'v5' ? '10.180.6' : RULE === 'v4' ? '10.180.5' : RULE === 'v3' ? '2027-01-01' : '31 December'}): ${blk.pick.size} groups decided in the game, ${rerun.trace.length} in the model`);
  let same = 0, diff = 0, miss = 0; const es = [], et = []; const rows = [];
  for (const t of rerun.trace) { const k = `${t.key}|${t.group}`; const g = blk.pick.get(k); if (!g) { miss++; continue; }
    et.push(Math.abs(g.thr / t.thr - 1));
    for (const [m, v] of Object.entries(t.scores)) { const gs = blk.score.get(`${k}|${m}`); if (gs != null) es.push(Math.abs(gs - v) / Math.max(50, Math.abs(v))); }
    const gDid = g.did === 1; if (gDid === t.did && (!gDid || g.pick === t.pick)) same++; else { diff++; rows.push(`${k}: game ${gDid ? 'switched to #' + g.pick : 'stayed'} (gain ${g.gain}, needs ${g.need}, throughput ${g.thr}, wage ${g.w}) | model ${t.did ? 'switched to #' + t.pick : 'stayed'} (gain ${t.gain.toFixed(1)}, needs ${t.need.toFixed(1)}, throughput ${t.thr.toFixed(3)}, wage ${t.w.toFixed(1)})`); } }
  console.log(`   the same decision in ${same} groups, another in ${diff}; ${miss} of the model's groups not in the game's log`);
  console.log(`   throughput estimate |game / model - 1|: ${stat(et)}\n   scores |game - model| / |model|: ${stat(es)}`);
  for (const r of rows.slice(0, 20)) console.log('     ' + r);
  if (RULE === 'v5' || RULE === 'v6' || RULE === 'v7') {   // the order of the pass: the lines from the smallest, in a line the states from the smallest
    const gl = []; for (const k of blk.pick.keys()) { const id = D.lineOf.get(k.split('|')[1]); if (!gl.includes(id)) gl.push(id); }
    const ml = rerun.lineOrder.filter(id => gl.includes(id)); let same = 0; gl.forEach((id, i) => { if (ml[i] === id) same++; });
    console.log(`   the order of the lines: ${gl.length} lines with a decision in the game, ${same} at the model's place` + (same < gl.length ? `; game ${gl.slice(0, 12).join(' ')} | model ${ml.slice(0, 12).join(' ')}` : ''));
    let pairs = 0, inv = 0;   // the model's own order of states against the game's, line by line
    const hn = type => D.allGroups(type).reduce((t, g) => t + D.pm(g.pms[0]).head, 0);
    for (const [id, sts] of Object.entries(ord)) { const l = D.lines.find(x => x.id === id); const w = st => B.filter(b => b.state === st && l.b.includes(b.type)).reduce((t, b) => { const x = bdLog.bd[b.key]; return t + (x ? x.level * x.occ * hn(b.type) : 0); }, 0);
      for (let i = 1; i < sts.length; i++) { pairs++; if (w(sts[i]) < w(sts[i - 1]) - 1e-6) inv++; } }
    console.log(`   the order of the states in a line: ${pairs} neighbours in the game's order, ${inv} of them not from the smaller to the larger by the model's count of workers`);
  }
  // A SECOND LOGGED PRESS OF THE SAME INSTANT (case.json second_block): the model presses again with the first press remembered
  if (C.second_block != null) { const b2 = blocks[+C.second_block]; if (!b2) throw new Error('profit_button_model: no logged press number ' + C.second_block);
    const ord2 = {}; for (const k of b2.pick.keys()) { const [st, type] = k.split('|'); const a = (ord2[D.lineOf.get(type)] ||= []); if (!a.includes(st)) a.push(st); }
    const r2 = button(px, bdLog, RULE, id => [...(ord2[id] || []), ...px.order.filter(st => !(ord2[id] || []).includes(st))], rerun);
    let sm = 0, df = 0, ms = 0, gd = 0, md = 0; const ex = [];
    for (const t of r2.trace) { const g = b2.pick.get(`${t.key}|${t.group}`); if (!g) { ms++; continue; } const gDid = g.did === 1; if (gDid) gd++; if (t.did) md++;
      if (gDid === t.did && (!gDid || g.pick === t.pick)) sm++; else { df++; if (ex.length < 12) ex.push(`${t.key}|${t.group}: game ${gDid ? 'switched to #' + g.pick : 'stayed'} (gain ${g.gain}, needs ${g.need}, throughput ${g.thr}, wage ${g.w}) | model ${t.did ? 'switched to #' + t.pick : 'stayed'} (gain ${(+t.gain).toFixed(1)}, needs ${(+t.need).toFixed(1)}, throughput ${t.thr.toFixed(3)}, wage ${t.w.toFixed(1)})`); } }
    console.log(`   THE SECOND PRESS of the same instant (${b2.head}): the same decision in ${sm} groups, another in ${df}; ${ms} not in the game's log; switched: game ${gd}, model ${md}`); for (const e of ex) console.log('     ' + e); }
  if (RULE !== 'new') {
    const ec = []; let cutG = 0, cutM = 0; for (const t of rerun.trace) for (const [m, v] of Object.entries(t.cut)) { const g = blk.cut.get(`${t.key}|${t.group}|${m}`); if (g == null) continue; ec.push(Math.abs(g - v)); if (g < 0.999) cutG++; if (v < 0.999) cutM++; }
    console.log(`   what is left of the output after the cut |game - model|: ${stat(ec)}; candidates with a cut: game ${cutG}, model ${cutM}`);
    const ep = []; const bad = []; for (const [st, [e, t]] of blk.pot) { const m = rerun.pot[st] || {}; for (const [g, v] of [['electricity', e], ['transportation', t]]) { const mv = m[g] || 0; const d = Math.abs(v - mv) / Math.max(1, mv); ep.push(d); if (d > 0.05) bad.push(`${st} ${g}: game ${v} model ${mv.toFixed(1)}`); } }
    console.log(`   the state's potential supply |game / model - 1|: ${stat(ep)}`); for (const r of bad.slice(0, 10)) console.log('     ' + r);
    // a good's own output bonus: what the building reads against the files' (technologies, state traits)
    const eo = [], odd = []; for (const b of B) for (const [g, v] of Object.entries(bdLog.ob[b.key] || {})) { const f = D.fileBonus(g, b.region, TECH); eo.push(Math.abs(v - f)); if (Math.abs(v - f) > 0.001) odd.push(`${b.key.replace('building_', '')} ${g}: the building reads ${v}, the files give ${f}`); }
    console.log(`   a good's own output bonus, the building's reading against the files' |difference|: ${stat(eo)}; not zero in the files: ${[...B].filter(b => Object.entries(bdLog.ob[b.key] || {}).some(([g]) => D.fileBonus(g, b.region, TECH) !== 0)).length} buildings`); for (const r of odd.slice(0, 10)) console.log('     ' + r);
  }
}

if (flag('trace-debug')) {
  const sc = new Map(); let on = false;
  for (const l of logLines) { if (l.includes('PMR_PX|PRESS|logged')) { on = true; continue; } if (l.includes('PMR_PX|PRESSED')) on = false; if (!on) continue; const i = l.indexOf('PMR_MC|SCORE|'); if (i < 0) continue; const f = l.slice(i).trim().split('|'); sc.set(`${f[2]}|${f[3]}|${f[4]}|${f[5]}`, +f[6]); }
  const rows = [];
  for (const t of neu.trace) for (const [m, v] of Object.entries(t.scores)) { const g = sc.get(`${t.key}|${t.group}|${m}`); if (g == null) { rows.push({ k: `${t.key}|${t.group}|${m}`, g: NaN, v, e: 9 }); continue; } rows.push({ k: `${t.key}|${t.group}|${m}`, g, v, e: Math.abs(g - v) / Math.max(50, Math.abs(v)) }); }
  rows.sort((a, b) => b.e - a.e);
  console.log('\nscores, game | model (largest differences):'); for (const r of rows.slice(0, 25)) console.log(`  ${r.k.padEnd(110)} ${fmt(r.g, 10)} | ${fmt(r.v, 10)}`);
  const modelKeys = new Set(rows.map(r => r.k)); let extra = 0; const ex = []; for (const k of sc.keys()) if (!modelKeys.has(k)) { extra++; if (ex.length < 12) ex.push(k); }
  console.log(`  candidates the game scored and the model did not (the model's availability rule): ${extra}`); for (const e of ex) console.log('    ' + e);
  console.log(`  candidates the model scored and the game did not: ${rows.filter(r => isNaN(r.g)).length}`); for (const r of rows.filter(r => isNaN(r.g)).slice(0, 12)) console.log('    ' + r.k);
}

// ---------------------------------------------------------------- how much the order of the pass matters
// (the game walks a country's states in an order that changes from call to call: --orders N plays N shuffled orders)
if (arg('orders')) {
  const N = +arg('orders'); let seed = 12345; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  const base = evaluate(px, new Map(), false); const res = [];
  for (let i = 0; i < N; i++) {
    const ord = [...px.order]; for (let j = ord.length - 1; j > 0; j--) { const k = Math.floor(rnd() * (j + 1)); [ord[j], ord[k]] = [ord[k], ord[j]]; }
    const r = button(px, bdLog, 'new', () => ord); const ev = evaluate(px, r.choice, false); let dpr = 0, dva = 0, va0 = 0;
    ev.rows.forEach((x, n) => { const b0 = base.rows[n]; if (r.choice.has(x.b.key)) dpr += x.profit - b0.profit; if (x.b.sales > 0) { dva += x.va - b0.va; va0 += b0.va; } });
    res.push({ n: r.choice.size, dpr, dva: 100 * dva / va0 });
  }
  const mm = k => { const v = res.map(r => r[k]); return `${Math.min(...v).toFixed(k === 'dva' ? 2 : 0)} .. ${Math.max(...v).toFixed(k === 'dva' ? 2 : 0)}`; };
  console.log(`\n== ${N} SHUFFLED ORDERS OF THE STATES (new button, settled staff): buildings switched ${mm('n')}; switched buildings' weekly profit change ${mm('dpr')}; goods producers' value added change ${mm('dva')}%`);
}

// ---------------------------------------------------------------- HOW FAR FROM THE BEST: what single switches are still worth making
// --regret: for every building "profit" may touch, the best single switch of one group, valued the button's way on the TRUTH side (the
// building with every job filled, at today's wage, at the prices after that one switch, everything else as it stands): before any press,
// and after the new button's press. A press that leaves nothing worth switching is at the optimum of the button's own aim (each
// building's profit); the sums are upper bounds, since two switches that share a market do not both keep their gain.
function regret(choice) {
  const rows = [];
  for (const b of B) {
    const groups = D.profitGroups(b.type); if (!groups.length || !bdLog.bd[b.key]) continue;
    if (D.lines.find(l => l.id === D.lineOf.get(b.type)).locked0) continue;
    const cur = choice.get(b.key) || b.pms; const full = new Set([b.key]);
    const p0 = evaluate(px, choice, false, full).rows.find(r => r.b.key === b.key).profit; let best = 0, bestSw = null;
    for (const g of groups) { const act = cur.find(m => b.gm[m] === g.g); if (!act) continue;
      for (const m of g.pms) { if (m === act || !available(b, m, cur)) continue;
        const c2 = new Map(choice); c2.set(b.key, cur.map(k => (k === act ? m : k)));
        const p1 = evaluate(px, c2, false, full).rows.find(r => r.b.key === b.key).profit;
        if (p1 - p0 > best) { best = p1 - p0; bestSw = `${act.replace(/^pm_/, '')} -> ${m.replace(/^pm_/, '')}`; } } }
    rows.push({ key: b.key, p0, best, bestSw, need: Math.max(1, MARGIN * Math.abs(bdLog.bd[b.key].profit)) });
  }
  const open = rows.filter(r => r.best > r.need).sort((a, b) => b.best - a.best);
  return { n: rows.length, open, sum: open.reduce((s, r) => s + r.best, 0), profit: rows.reduce((s, r) => s + r.p0, 0) };
}
if (flag('regret')) {
  const r0 = regret(new Map()), r1 = regret(neu.choice), r3 = regret(v3.choice);
  const line = (name, r) => console.log(`   ${name.padEnd(34)} ${String(r.open.length).padStart(4)} of ${r.n} buildings still have a switch worth making; together ${fmt(r.sum, 9)} a week (${(100 * r.sum / Math.max(1, Math.abs(r0.profit))).toFixed(1)}% of these buildings' profit before the press, ${fmt(r0.profit, 0)})`);
  console.log(`\n== HOW FAR FROM THE BEST (${C.tag}; single switches still worth more than the margin, each valued alone, every job filled)`);
  line('before any press', r0); line('after the button of 31 December', r1); line('after the button of 2027-01-01', r3);
  console.log(`   of what was open before the press the button of 31 December leaves ${(100 * r1.sum / Math.max(1, r0.sum)).toFixed(0)}%, the button of 2027-01-01 ${(100 * r3.sum / Math.max(1, r0.sum)).toFixed(0)}%`);
  for (const r of r3.open.slice(0, ROWS)) console.log(`     ${r.key.replace('building_', '').padEnd(52)} ${fmt(r.best, 8)} on ${fmt(r.p0, 9)}   ${r.bestSw}${v3.choice.has(r.key) ? '   (switched by the press)' : ''}`);
}

// ---------------------------------------------------------------- what an input shortage does to output (exploration)
// --shortage-rows: one JSON line per staffed building that makes goods: its output over recipe x staff x throughput (the save), and for
// each input the market's and the state's supply over demand (the log). For fitting the engine's shortage penalty.
if (flag('shortage-rows')) {
  for (const b of B) { if (b.staffing / b.levels < 0.3 || !(b.calAvg > 0) || !Object.keys(b.calO).length) continue;
    const ins = Object.keys(b.r.i).filter(g => b.r.i[g] > 0).map(g => { const m = px.mg[g], x = px.sg[b.state]?.[g]; return { g, v: +(b.r.i[g] * D.price(g)).toFixed(2), local: D.isLocal(g), mr: m && m.B > 0 ? m.S / m.B : null, sr: x && x.b > 0 ? x.s / x.b : null, got: b.calI[g] ?? null }; });
    console.log('ROW ' + JSON.stringify({ tag: C.tag, key: b.key, out: +b.calAvg.toFixed(3), thrMod: bdLog.bd[b.key]?.thrMod ?? null, thr: b.thr, occ: +(b.staffing / b.levels).toFixed(3), outs: Object.fromEntries(Object.entries(b.calO).map(([g, x]) => [g, +(x / (1 + D.fileBonus(g, b.region, TECH))).toFixed(3)])), ins })); }
}

// ---------------------------------------------------------------- a good's own output bonus: the files' against the save's
// --bonus-check: for every building that makes a good with an output bonus type beside a good without one, the save's output of the
// good over the other's (both over recipe) against 1 + the bonus the files give (technologies, state traits).
if (flag('bonus-check')) {
  const rows = [];
  for (const b of B) { const ref = Object.keys(b.calO).filter(g => !D.multGoods.includes(g)); const mine = Object.keys(b.calO).filter(g => D.multGoods.includes(g));
    for (const g of mine) { const exp = 1 + D.fileBonus(g, b.region, TECH); const got = ref.length ? b.calO[g] / (ref.reduce((s, k) => s + b.calO[k], 0) / ref.length) : null;
      rows.push({ key: b.key, g, exp, got, raw: b.calO[g], occ: b.staffing / b.levels }); } }
  const paired = rows.filter(r => r.got != null && r.occ > 0.3);
  console.log(`\n== A GOOD'S OWN OUTPUT BONUS (${C.tag}): ${paired.length} building-goods beside a good without a bonus; |save / files - 1|: ${stat(paired.map(r => Math.abs(r.got / r.exp - 1)))}`);
  for (const r of paired.filter(r => Math.abs(r.got / r.exp - 1) > 0.03).slice(0, ROWS)) console.log(`   ${r.key.replace('building_', '').padEnd(48)} ${r.g.padEnd(10)} save ${r.got.toFixed(3)}  files ${r.exp.toFixed(3)}`);
  { const w = paired.filter(r => r.exp !== 1); console.log(`   of them with a bonus in the files: ${w.length}; |save / files - 1|: ${stat(w.map(r => Math.abs(r.got / r.exp - 1)))}; the bonuses: ${[...new Set(w.map(r => r.g + ' ' + r.exp.toFixed(2)))].join(', ')}`); }
  const by = {}; for (const r of rows.filter(r => r.got == null && r.occ > 0.3)) (by[r.g + ' ' + r.key.split('|')[1].replace('building_', '')] ||= []).push(r.raw / r.exp);
  console.log('   alone in its building (output over recipe x staff x throughput, over 1 + the files\' bonus): ' + Object.entries(by).map(([k, v]) => `${k} ${stat(v).replace(/, mean.*median /, ', median ').replace(/, 9 in.*/, '')}`).join('; '));
}

// ---------------------------------------------------------------- one group's methods, valued alone on the truth side
// --group-check <building>:<group>: for every such building, each method the country can use there, valued as --regret values a
// switch (that one switch alone, every job filled, the prices after it): which method earns most, and where the active one stands.
if (arg('group-check')) {
  const [type, grp] = arg('group-check').split(':'); const G0 = D.allGroups(type).find(g => g.g === grp);
  if (!G0) throw new Error(`profit_button_model: ${type} has no group ${grp}`);
  for (const b of B) { if (b.type !== type || !bdLog.bd[b.key]) continue; const act = b.pms.find(m => b.gm[m] === grp); if (!act) continue;
    const full = new Set([b.key]); const p0 = evaluate(px, new Map(), false, full).rows.find(r => r.b.key === b.key).profit; const row = {};
    for (const m of G0.pms) { if (m !== act && !available(b, m, b.pms)) continue; if (m === act) { row[m] = 0; continue; }
      const c = new Map([[b.key, b.pms.map(k => (k === act ? m : k))]]); row[m] = evaluate(px, c, false, full).rows.find(r => r.b.key === b.key).profit - p0; }
    console.log('GC ' + JSON.stringify({ tag: C.tag, key: b.key, levels: b.levels, occ: +(b.staffing / b.levels).toFixed(2), act, p0: Math.round(p0), d: Object.fromEntries(Object.entries(row).map(([m, v]) => [m, Math.round(v)])) })); }
}

// ---------------------------------------------------------------- WHERE THE PRESS GOES WRONG, by cause
// --why: for the press of the 2027-01-01 rule, every switched building's weekly profit change four ways:
//   expected   what the button counted when it switched it
//   alone      the truth with this building's switches alone, every job filled        (expected - alone: the button misjudged the switch itself)
//   together   the truth with the whole press, every job filled                        (alone - together: the other switches of the press moved its prices)
//   settled    the truth with the whole press, added jobs filled to today's occupancy  (together - settled: jobs it cannot fill)
// and what the press does to the buildings it did NOT switch (their prices move too: nobody counted that).
if (flag('why')) {
  const choice = v3.choice; const base0 = evaluate(px, new Map(), false), end = evaluate(px, choice, false);
  const idx = new Map(base0.rows.map((r, i) => [r.b.key, i])); const expBy = new Map(); for (const x of v3.log) expBy.set(x.key, (expBy.get(x.key) || 0) + x.gain);
  const T = { n: 0, exp: 0, alone: 0, together: 0, settled: 0, p0: 0 }; const by = {}; const worst = [];
  for (const k of choice.keys()) { const full = new Set([k]), i = idx.get(k); const b = byKey.get(k);
    const b0 = evaluate(px, new Map(), false, full).rows[i].profit, one = evaluate(px, new Map([[k, choice.get(k)]]), false, full);
    const alone = one.rows[i].profit - b0, together = evaluate(px, choice, false, full).rows[i].profit - b0, settled = end.rows[i].profit - base0.rows[i].profit, exp = expBy.get(k) || 0;
    const c = one.cuts.get(k) || [0, 0, 0]; const occ = b.staffing / b.levels;
    const cause = c[2] > 0 || (c[0] > 0 && c[2] === 0 && c[0] !== c[1] && false) ? 'an input short in the market' : c[0] > 0 || c[1] > 0 ? 'electricity or transportation short' : occ < 0.8 ? 'short of hands' : 'none of these';
    T.n++; T.exp += exp; T.alone += alone; T.together += together; T.settled += settled; T.p0 += base0.rows[i].profit;
    const o = (by[cause] ||= { n: 0, exp: 0, alone: 0, together: 0, settled: 0 }); o.n++; o.exp += exp; o.alone += alone; o.together += together; o.settled += settled;
    worst.push({ k, exp, alone, together, settled, cause }); }
  let others = 0, othersP0 = 0, nOth = 0; end.rows.forEach((r, i) => { if (choice.has(r.b.key)) return; others += r.profit - base0.rows[i].profit; othersP0 += base0.rows[i].profit; nOth++; });
  console.log(`\n== WHERE THE PRESS GOES WRONG (${C.tag}; the rule of 2027-01-01; weekly pounds)`);
  console.log(`WHY ${JSON.stringify({ tag: C.tag, date: S.date, n: T.n, p0: Math.round(T.p0), exp: Math.round(T.exp), alone: Math.round(T.alone), together: Math.round(T.together), settled: Math.round(T.settled), others: Math.round(others), othersP0: Math.round(othersP0), nOth, by: Object.fromEntries(Object.entries(by).map(([c, o]) => [c, { n: o.n, exp: Math.round(o.exp), alone: Math.round(o.alone), together: Math.round(o.together), settled: Math.round(o.settled) }])) })}`);
  console.log(`   ${T.n} switched buildings (profit ${fmt(T.p0, 0)} before): expected ${fmt(T.exp, 0)}, alone ${fmt(T.alone, 0)}, together ${fmt(T.together, 0)}, settled ${fmt(T.settled, 0)}; the ${nOth} buildings not switched ${fmt(others, 0)} (on ${fmt(othersP0, 0)})`);
  for (const [c, o] of Object.entries(by)) console.log(`     ${c.padEnd(36)} ${String(o.n).padStart(4)} buildings: expected ${fmt(o.exp, 9)}, alone ${fmt(o.alone, 9)}, together ${fmt(o.together, 9)}, settled ${fmt(o.settled, 9)}`);
  worst.sort((a, b) => (a.alone - a.exp) - (b.alone - b.exp)); console.log('   misjudged most (expected, alone, together, settled):');
  for (const w of worst.slice(0, ROWS)) console.log(`     ${w.k.replace('building_', '').padEnd(50)} ${fmt(w.exp, 8)}${fmt(w.alone, 9)}${fmt(w.together, 9)}${fmt(w.settled, 9)}   ${w.cause}`);
}

// ---------------------------------------------------------------- market access against infrastructure (exploration)
// --access-check: the logged market access of every state against min(1, infrastructure / its usage) of the save
if (flag('access-check')) {
  const regOf = Object.fromEntries(Object.entries(loc).map(([r, n]) => [n, r])); const e = []; let def = 0, n = 0; const ex = [];
  for (const [st, v] of Object.entries(px.st)) { const r = regOf[st]; if (!r || !S.infra[r]) continue; const [inf, use] = S.infra[r]; const a = use > 0 ? Math.min(1, inf / use) : 1; n++; if (inf < use) def++; e.push(Math.abs(a - v.access)); if (Math.abs(a - v.access) > 0.02 && ex.length < 8) ex.push(`${st}: infrastructure ${inf.toFixed(0)} of ${use.toFixed(0)} -> ${a.toFixed(3)}, the game's access ${v.access}`); }
  console.log(`\n== MARKET ACCESS (${C.tag}): ${n} states, ${def} with less infrastructure than they use; |min(1, infrastructure / usage) - the game's| ${stat(e)}`); for (const x of ex) console.log('     ' + x);
}

// ---------------------------------------------------------------- what the country's buildings earn, off a dump alone
// --totals <label[,label...]>: for each logged buildings' dump, the sums a script can read: every building's weekly profit, its value
// added (its `earnings`, pounds a year an employee over goods, x its employees / 52) and the wages between the two. The employees are
// level x occupancy x the heads of one level under the methods logged as active. For two legs of one campaign (pressed, not pressed):
// THE PROFIT DELTA, measured in the game (F389). No save is needed; the case's save is not read for it.
if (arg('totals')) {
  console.log(`\n== WHAT THE BUILDINGS EARN, off the logged dumps (${C.tag}; weekly pounds)`);
  for (const lab of arg('totals').split(',')) { const d = readBD(lab); let n = 0, emp = 0, va = 0, pr = 0, vaG = 0, prG = 0, nG = 0; const byLine = {};
    for (const [key, x] of Object.entries(d.bd)) { const type = key.split('|')[1]; if (!D.BLD[type] || !(x.level >= 1)) continue;
      const act = new Set(d.pm[key] || []); let heads = 0; for (const g of D.allGroups(type)) { const m = g.pms.length === 1 ? g.pms[0] : g.pms.find(k => act.has(k)); if (m) heads += D.pm(m).head; }
      const e = x.level * x.occ * heads, v = x.earn * e / 52; n++; emp += e; va += v; pr += x.profit;
      if (D.makesGoods(type)) { nG++; vaG += v; prG += x.profit; }
      const o = (byLine[D.lineOf.get(type)] ||= { va: 0, pr: 0, emp: 0 }); o.va += v; o.pr += x.profit; o.emp += e; }
    const date = (logLines.find(l => l.includes(`PMR_PX|BEGIN|${lab}|`)) || '').split('|').pop().trim();
    console.log(`TOTALS ${JSON.stringify({ tag: C.tag, label: lab, date, n, employees: Math.round(emp), va: Math.round(va), profit: Math.round(pr), wages: Math.round(va - pr), goodsN: nG, goodsVA: Math.round(vaG), goodsProfit: Math.round(prG), byLine: Object.fromEntries(Object.entries(byLine).map(([k, o]) => [k, [Math.round(o.va), Math.round(o.pr), Math.round(o.emp)]])) })}`);
    console.log(`   ${lab} (${date}): ${n} buildings, ${fmt(emp, 0)} employees; value added ${fmt(va, 0)} (x 52 = ${fmt(va * 52 / 1e6, 0)}M a year), profit ${fmt(pr, 0)}, wages ${fmt(va - pr, 0)}; the ${nG} that make goods: value added ${fmt(vaG, 0)}, profit ${fmt(prG, 0)}`); }
}

// ---------------------------------------------------------------- what the displayed GDP counts (exploration)
// --gdp-check <GDP on the top bar, pounds a year>: the goods producers' value added of the save, a year, four ways: at the prices the
// buildings really sold and bought at (the save), at each state's prices, at the market's prices (a local good at the state's), at base.
if (arg('gdp-check')) {
  const shown = +arg('gdp-check'); let real = 0, st = 0, mk = 0, base = 0, out = 0, inp = 0, n = 0;
  for (const b of B) { if (!D.makesGoods(b.type)) continue; n++; real += b.sales - b.cost;
    for (const [g, q] of Object.entries(b.out)) { const pb = D.price(g); const ps = px.sg[b.state]?.[g]?.p ?? 0; const pm = fixedPrice(g) ? 0 : D.isLocal(g) ? ps : (px.mg[g]?.p ?? 0); st += q * pb * (1 + ps); mk += q * pb * (1 + pm); base += q * pb; out += q * pb * (1 + pm); }
    for (const [g, q] of Object.entries(b.inp)) { const pb = D.price(g); const ps = px.sg[b.state]?.[g]?.p ?? 0; const pm = fixedPrice(g) ? 0 : D.isLocal(g) ? ps : (px.mg[g]?.p ?? 0); st -= q * pb * (1 + ps); mk -= q * pb * (1 + pm); base -= q * pb; inp += q * pb * (1 + pm); } }
  const f = x => `${(x * 52 / 1e6).toFixed(1)}M (${(x * 52 / shown).toFixed(3)} of the displayed)`;
  console.log(`\n== WHAT THE DISPLAYED GDP COUNTS (${C.tag}, ${S.date}; displayed ${(shown / 1e6).toFixed(1)}M): ${n} buildings that make goods`);
  console.log(`   value added a year: as sold and bought (the save) ${f(real)}; at the states' prices ${f(st)}; at the market's prices ${f(mk)}; at base prices ${f(base)}`);
  console.log(`   at the market's prices: output ${f(out)}, inputs ${f(inp)}`);
}
