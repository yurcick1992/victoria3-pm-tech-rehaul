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
//   node tools/profit_button_model.mjs --case <folder> [--json case.json] [--check] [--trace] [--margin 0.01] [--rows 12] [--no-cache]
//     --check   the model against the game: the price formula, the baseline, the building's size, a logged press a day later
//     --trace   the game's own press of the new button (a probe build logs every score and pick) against the model's, decision by decision,
//               the model replaying the game's order of states; --trace-debug lists the largest score differences
//     --orders N       the new button over N shuffled orders of the states (the game's order changes from call to call)
//     --debug-order    per switched building: what the button expected, the truth right after its switch, the truth at the end of the pass
//
// A CASE is a folder with `px_log.txt` (the PMR_PX / PMR_MC lines a probe build logged, collected by tools/testbed/harvest_px_log.mjs;
// the probe build: config `ui.method_controls_probe`, tools/emit_method_controls.mjs "THE PROBE") and `case.json`:
// { save, tag, config, mod?, press_block?, labels: { prices, buildings, pressed_methods?, day_after? } } - the labels are the letters
// the probe's events logged under (prices and buildings BEFORE any press; the buildings after a press; the prices a day later). `save` is the
// campaign's plain-text save of the logged moment (gzipped or not), relative to the case folder.
//
// WHAT IT DOES NOT MODEL (first order only, by ruling): pops buying more of what got cheaper, trade answering, other countries, hiring
// and firing after the day of the switch, shortage penalties. The logged campaign shows the size of those: two weeks after a press the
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
    if (f[1] === 'ST') { st[f[3]] = { access: +f[4], mapi: +f[5] }; order.push(f[3]); }
    else if (f[1] === 'SG') (sg[f[3]] ||= {})[f[4]] = { s: +f[5], b: +f[6], p: +f[7] };
    else if (f[1] === 'MG') mg[f[3]] = { B: +f[4], S: +f[5], p: +f[6] };
  }
  if (!order.length) throw new Error(`profit_button_model: the log holds no state lines under the label ${label}`);
  return { st, sg, mg, order };
}
function readBD(label) {   // the buildings as a script reads them, and their active methods
  const bd = {}, pm = {};
  for (const l of logLines) {
    const i = l.indexOf('PMR_PX|'); if (i < 0) continue;
    const f = l.slice(i).trim().split('|'); if (f[2] !== label) continue;
    if (f[1] === 'BD') bd[f[3] + '|' + f[4]] = { level: +f[5], occ: +f[6], earn: +f[7], profit: +f[8], thrMod: +f[9] };
    else if (f[1] === 'PM') (pm[f[3] + '|' + f[4]] ||= []).push(f[5]);
  }
  return { bd, pm };
}

// ---------------------------------------------------------------- the campaign's save
function campaign() {
  const savePath = resolve(CASE, C.save), cache = join(CASE, `cache_campaign_${C.tag}.json`);
  if (existsSync(cache) && !flag('no-cache')) return JSON.parse(rd(cache));
  const txt = loadText(savePath);
  const cm = section(txt, 'country_manager').database; const tagOf = {};
  for (const [id, c] of Object.entries(cm)) if (c && typeof c === 'object' && c.definition) tagOf[id] = c.definition;
  const myId = Object.keys(tagOf).find(id => tagOf[id] === C.tag);
  const st = section(txt, 'states').database; const stateOf = {};
  for (const [id, s] of Object.entries(st)) if (s && typeof s === 'object' && String(s.country) === myId) stateOf[id] = s.region;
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
  const o = { date: /game_date=([\d.]+)/.exec(txt)[1], buildings, techs: [...techs], world: [...world], laws };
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
  B.push({ ...b, key: state + '|' + b.type, state, sc, calO, calI, calAvg: sp > 0 ? so / sp : 1, r, gm, wages: b.sales - b.cost - b.profit });
}
const byKey = new Map(B.map(b => [b.key, b]));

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
  for (const [g, q] of Object.entries(r.o)) out[g] = q * b.sc * f * (b.calO[g] ?? (q > 0 ? b.calAvg : 1));
  for (const [g, q] of Object.entries(r.i)) inp[g] = q * b.sc * f * (b.calI[g] ?? 1);
  return { out, inp, wages: b.r.wh > 0 ? b.wages * (r.wh * occ1) / (b.r.wh * occ0 || 1) : b.wages };
}
const withSwitch = (b, methods) => { const now = [...b.pms]; for (const m of methods) { const g = b.gm[m]; const i = now.findIndex(x => b.gm[x] === g); if (i >= 0) now[i] = m; } return now; };
// a choice (key -> methods) into supply and demand deltas, prices and each building's weekly sales, cost, wages
// fullKeys: the buildings taken with every job filled, whatever their methods (so that a choice is compared with the same buildings
// fully staffed on their old methods)
function evaluate(px, choice, instant, fullKeys) {
  const dS = {}, dB = {}, mS = {}, mB = {}; const F = new Map();
  for (const b of B) {
    const full = !!fullKeys && fullKeys.has(b.key);
    const now = choice.get(b.key) || b.pms; const f1 = flows(b, now, instant, full); F.set(b.key, f1);
    if (now === b.pms && !full) continue; const f0 = flows(b, b.pms, false);
    for (const g of new Set([...Object.keys(f0.out), ...Object.keys(f1.out)])) { const d = (f1.out[g] || 0) - (f0.out[g] || 0); (dS[b.state] ||= {})[g] = (dS[b.state][g] || 0) + d; mS[g] = (mS[g] || 0) + d; }
    for (const g of new Set([...Object.keys(f0.inp), ...Object.keys(f1.inp)])) { const d = (f1.inp[g] || 0) - (f0.inp[g] || 0); (dB[b.state] ||= {})[g] = (dB[b.state][g] || 0) + d; mB[g] = (mB[g] || 0) + d; }
  }
  const price = (st, g) => {   // price / base - 1
    if (fixedPrice(g)) return 0;
    const x = px.sg[st]?.[g] || { s: 0, b: 0 }; const own = P(x.b + (dB[st]?.[g] || 0), x.s + (dS[st]?.[g] || 0));
    if (D.isLocal(g)) return own;
    const m = px.mg[g]; const k = px.st[st].access * px.st[st].mapi;
    return k * (m ? P(m.B + (mB[g] || 0), m.S + (mS[g] || 0)) : 0) + (1 - k) * own;
  };
  const rows = [];
  for (const b of B) {
    const f = F.get(b.key); let sales = 0, cost = 0;
    for (const [g, q] of Object.entries(f.out)) sales += q * D.price(g) * (1 + price(b.state, g));
    for (const [g, q] of Object.entries(f.inp)) cost += q * D.price(g) * (1 + price(b.state, g));
    rows.push({ b, sales, cost, wages: f.wages, va: sales - cost, profit: sales - cost - f.wages });
  }
  return { rows, price, dS, dB, mS, mB };
}

// ---------------------------------------------------------------- THE BUTTON'S SIDE
// which methods the country can use (the script asks can_activate_production_method; here: its technologies, the world's, its laws and
// the method the group's method is tied to)
function available(b, m, now) {
  const raw = D.PMB[m];
  if (!listOf(raw, 'unlocking_technologies').every(t => TECH.has(t))) return false;
  if (!listOf(raw, 'unlocking_global_technologies').every(t => WORLD.has(t))) return false;
  const ul = listOf(raw, 'unlocking_laws'); if (ul.length && !ul.some(l => LAWS.has(l))) return false;
  if (listOf(raw, 'disallowing_laws').some(l => LAWS.has(l))) return false;
  const up = listOf(raw, 'unlocking_production_methods'); if (up.length && !up.some(x => now.includes(x))) return false;
  if (/unlocking_(principles|religions|identity|company_categories|geographic_regions)/.test(raw)) return now.includes(m);
  return true;
}
// stateOrder(line id) -> the states in the order the pass visits them (the game's every_scope_state order changes from call to call)
function button(px, bdLog, kind, stateOrder = () => px.order) {
  const scriptPrice = (st, g) => px.sg[st]?.[g] ? px.sg[st][g].p : 0;   // the old script: base price where sg:<good> does not exist
  const DS = {}, DB = {}, MS = {}, MB = {};   // the choices remembered: supply and demand added so far, by state and in the market
  const priceAfter = (st, g, ds, db) => {
    if (fixedPrice(g)) return 0;
    const x = px.sg[st]?.[g] || { s: 0, b: 0 }; const own = P(x.b + (DB[st]?.[g] || 0) + db, x.s + (DS[st]?.[g] || 0) + ds);
    if (D.isLocal(g)) return own;
    const m = px.mg[g] || { B: 0, S: 0 }; const k = px.st[st].access * px.st[st].mapi;
    return k * P(m.B + (MB[g] || 0) + db, m.S + (MS[g] || 0) + ds) + (1 - k) * own;
  };
  const choice = new Map(); const log = [], trace = [];
  // the wage per unit of wage weight, pounds a year: the building's own, else its line's in the state, else in the country
  const w1 = new Map();
  for (const b of B) { const x = bdLog.bd[b.key]; if (!x) continue; let w = 0;
    if (x.occ >= 0.2 && x.level >= 1 && b.r.wh > 0) w = Math.max(0, (x.earn * b.r.heads - 52 * x.profit / x.occ / x.level) / b.r.wh);
    w1.set(b.key, w); }
  const mean = a => a.length ? a.reduce((p, q) => p + q, 0) / a.length : 0;
  for (const l of D.lines) {
    if (l.locked0) continue;   // the buttons above the list leave a locked line alone
    const mine = B.filter(b => l.b.includes(b.type) && bdLog.bd[b.key]);
    const wc = mean(mine.map(b => w1.get(b.key)).filter(w => w > 0));
    for (const st of stateOrder(l.id)) for (const type of l.b) {
      const b = byKey.get(st + '|' + type); if (!b || !bdLog.bd[b.key]) continue;
      const groups = D.profitGroups(type); if (!groups.length) continue;
      const x = bdLog.bd[b.key];
      const wst = mean(mine.filter(o => o.state === st).map(o => w1.get(o.key)).filter(w => w > 0)) || wc;
      const w = w1.get(b.key) > 0 ? w1.get(b.key) : wst;
      let now = [...b.pms];
      // the building's size as the script takes it: level x occupancy x throughput, the throughput from its earnings
      const r0 = recipe(now); let va = 0, gross = 0;
      for (const [g, q] of Object.entries(r0.o)) { va += q * D.price(g) * (1 + scriptPrice(st, g)); gross += q * D.price(g); }
      for (const [g, q] of Object.entries(r0.i)) { va -= q * D.price(g) * (1 + scriptPrice(st, g)); gross += q * D.price(g); }
      let thr = 1 + x.thrMod;
      if (x.earn > 0 && va > 0 && va > 0.05 * gross && r0.heads > 0) thr = Math.max(0.5, Math.min(4, x.earn * r0.heads / 52 / va));
      b.thrE = thr;
      // THE STAFF (the user, 2026-12-31): every method, the active one too, is valued with all its jobs filled, at today's wage;
      // neither a labour shortage nor a change of wages is counted
      const occ = 1;
      for (const g of groups) {
        const cur = now.find(m => b.gm[m] === g.g); if (!cur) continue;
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
          for (const gd of new Set([...Object.keys(rc.o), ...Object.keys(rc.i), ...Object.keys(r.o), ...Object.keys(r.i)])) {
            const ds = (r.o[gd] || 0) * sc1 - (rc.o[gd] || 0) * sc0, db = (r.i[gd] || 0) * sc1 - (rc.i[gd] || 0) * sc0;
            s += D.price(gd) * (1 + priceAfter(st, gd, ds, db)) * ((r.o[gd] || 0) - (r.i[gd] || 0)) * sc1;
            d[gd] = [ds, db];
          }
          return { s: s - w * r.wh / 52 * x.level * occM, d, occM };
        };
        let best = null, bestM = null; const sc = {};
        for (const m of cands) { const v = score(m); sc[m] = v; if (!best || v.s > best.s) { best = v; bestM = m; } }
        // really tiny gains are refused: under MARGIN of what the building earns a week (new button only)
        const gain = best.s - sc[cur].s, need = Math.max(1, MARGIN * Math.abs(x.profit));
        trace.push({ key: b.key, group: g.g, scores: Object.fromEntries(Object.entries(sc).map(([m, v]) => [m, v.s])), pick: g.pms.indexOf(bestM), gain, need, thr, w, did: kind !== 'old' && bestM !== cur && !(gain <= need) });
        if (kind !== 'old' && bestM !== cur && !(gain > need)) { bestM = cur; best = sc[cur]; }
        if (bestM !== cur) {
          log.push({ key: b.key, group: g.g, from: cur, to: bestM, gain: best.s - sc[cur].s });
          now = now.map(k => (k === cur ? bestM : k));
          if (best.d) { for (const [gd, [ds, db]] of Object.entries(best.d)) { (DS[st] ||= {})[gd] = (DS[st][gd] || 0) + ds; (DB[st] ||= {})[gd] = (DB[st][gd] || 0) + db; MS[gd] = (MS[gd] || 0) + ds; MB[gd] = (MB[gd] || 0) + db; } }
        }
      }
      if (now.join() !== b.pms.join()) choice.set(b.key, now);
    }
  }
  return { choice, log, trace };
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
const old = button(px, bdLog, 'old'), neu = button(px, bdLog, 'new');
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
const cnt = {}; for (const s of neu.log) cnt[`${s.from} -> ${s.to}`] = (cnt[`${s.from} -> ${s.to}`] || 0) + 1;
console.log('\n   the new button\'s switches: ' + Object.entries(cnt).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} x${n}`).join('; '));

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
  for (const l of logLines) { if (l.includes('PMR_PX|PRESS|logged')) { cur = { head: l.slice(l.indexOf('PMR_PX|')).trim(), score: new Map(), pick: new Map() }; blocks.push(cur); continue; }
    if (l.includes('PMR_PX|PRESSED')) { cur = null; continue; } if (!cur) continue;
    const i = l.indexOf('PMR_MC|'); if (i < 0) continue; const f = l.slice(i).trim().split('|');
    if (f[1] === 'SCORE') cur.score.set(`${f[2]}|${f[3]}|${f[4]}|${f[5]}`, +f[6]);
    else if (f[1] === 'PICK') cur.pick.set(`${f[2]}|${f[3]}|${f[4]}`, { pick: +f[5], gain: +f[6], need: +f[7], thr: +f[8], did: +f[9], w: +f[10], occ: +f[11] }); }
  const blk = blocks[+(C.press_block || 0)];
  if (!blk) throw new Error('profit_button_model: the log holds no logged press (PMR_PX|PRESS|logged)');
  // the model replays the pass in the game's own order of states, line by line
  const ord = {}; for (const k of blk.pick.keys()) { const [st, type] = k.split('|'); const a = (ord[D.lineOf.get(type)] ||= []); if (!a.includes(st)) a.push(st); }
  const rerun = button(px, bdLog, 'new', id => [...(ord[id] || []), ...px.order.filter(st => !(ord[id] || []).includes(st))]);
  console.log(`\n== THE GAME'S PRESS OF THE NEW BUTTON against the model (${blk.head}): ${blk.pick.size} groups decided in the game, ${rerun.trace.length} in the model`);
  let same = 0, diff = 0, miss = 0; const es = [], et = []; const rows = [];
  for (const t of rerun.trace) { const k = `${t.key}|${t.group}`; const g = blk.pick.get(k); if (!g) { miss++; continue; }
    et.push(Math.abs(g.thr / t.thr - 1));
    for (const [m, v] of Object.entries(t.scores)) { const gs = blk.score.get(`${k}|${m}`); if (gs != null) es.push(Math.abs(gs - v) / Math.max(50, Math.abs(v))); }
    const gDid = g.did === 1; if (gDid === t.did && (!gDid || g.pick === t.pick)) same++; else { diff++; rows.push(`${k}: game ${gDid ? 'switched to #' + g.pick : 'stayed'} (gain ${g.gain}, needs ${g.need}, throughput ${g.thr}, wage ${g.w}) | model ${t.did ? 'switched to #' + t.pick : 'stayed'} (gain ${t.gain.toFixed(1)}, needs ${t.need.toFixed(1)}, throughput ${t.thr.toFixed(3)}, wage ${t.w.toFixed(1)})`); } }
  console.log(`   the same decision in ${same} groups, another in ${diff}; ${miss} of the model's groups not in the game's log`);
  console.log(`   throughput estimate |game / model - 1|: ${stat(et)}\n   scores |game - model| / |model|: ${stat(es)}`);
  for (const r of rows.slice(0, 20)) console.log('     ' + r);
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
  const r0 = regret(new Map()), r1 = regret(neu.choice), r2 = regret(old.choice);
  const line = (name, r) => console.log(`   ${name.padEnd(34)} ${String(r.open.length).padStart(4)} of ${r.n} buildings still have a switch worth making; together ${fmt(r.sum, 9)} a week (${(100 * r.sum / Math.max(1, Math.abs(r0.profit))).toFixed(1)}% of these buildings' profit before the press, ${fmt(r0.profit, 0)})`);
  console.log(`\n== HOW FAR FROM THE BEST (${C.tag}; single switches still worth more than the margin, each valued alone, every job filled)`);
  line('before any press', r0); line('after the shipped button', r2); line('after the new button', r1);
  console.log(`   the new button leaves ${(100 * r1.sum / Math.max(1, r0.sum)).toFixed(0)}% of what was open before the press`);
  for (const r of r1.open.slice(0, ROWS)) console.log(`     ${r.key.replace('building_', '').padEnd(52)} ${fmt(r.best, 8)} on ${fmt(r.p0, 9)}   ${r.bestSw}${neu.choice.has(r.key) ? '   (switched by the press)' : ''}`);
}

// ---------------------------------------------------------------- what an input shortage does to output (exploration)
// --shortage-rows: one JSON line per staffed building that makes goods: its output over recipe x staff x throughput (the save), and for
// each input the market's and the state's supply over demand (the log). For fitting the engine's shortage penalty.
if (flag('shortage-rows')) {
  for (const b of B) { if (b.staffing / b.levels < 0.3 || !(b.calAvg > 0) || !Object.keys(b.calO).length) continue;
    const ins = Object.keys(b.r.i).filter(g => b.r.i[g] > 0).map(g => { const m = px.mg[g], x = px.sg[b.state]?.[g]; return { g, local: D.isLocal(g), mr: m && m.B > 0 ? m.S / m.B : null, sr: x && x.b > 0 ? x.s / x.b : null, got: b.calI[g] ?? null }; });
    console.log('ROW ' + JSON.stringify({ tag: C.tag, key: b.key, out: +b.calAvg.toFixed(3), thrMod: bdLog.bd[b.key]?.thrMod ?? null, thr: b.thr, ins })); }
}
