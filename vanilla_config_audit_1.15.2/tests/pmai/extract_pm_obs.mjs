// For each building in a melted Victoria 3 save and each of its production-method groups with 2+ methods
// available, record every available method's features so that candidate AI scoring rules can be tested
// offline against the method actually active.
//   node extract_pm_obs.mjs <melted.txt> <summary.json.gz> <game dir> <out.jsonl>
import { createReadStream, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { join } from 'node:path';
import zlib from 'node:zlib';
const ROOT = 'C:/claude-code/victoria 3 PM and tech rehaul';
const P = await import('file:///' + encodeURI(ROOT + '/tools/lib_pdx_script.mjs'));
const [SRC, SUM, GAME, OUT] = process.argv.slice(2);
const strip = s => s.replace(/^\uFEFF/, '');
const readDir = d => readdirSync(join(GAME, d)).filter(x => x.endsWith('.txt')).sort().map(f => P.parse(strip(readFileSync(join(GAME, d, f), 'utf8'))));
const words = v => (v?.b || []).map(x => x.v?.s ?? x.k).filter(Boolean).map(s => s.replace(/"/g, ''));
const get = (b, k) => (b || []).filter(x => x.k === k).map(x => x.v);

// goods: index order + base price
const GOODS = [], BASE = {};
for (const f of readdirSync(join(GAME, 'common/goods')).filter(x => x.endsWith('.txt')).sort())
  for (const st of P.parse(strip(readFileSync(join(GAME, 'common/goods', f), 'utf8')))) if (st.k && st.v?.b) { GOODS.push(st.k); BASE[st.k] = +(get(st.v.b, 'cost')[0]?.s || 0); }
// wage weights
const WW = {};
for (const file of readDir('common/pop_types')) for (const st of file) if (st.k && st.v?.b) WW[st.k] = +(get(st.v.b, 'wage_weight')[0]?.s ?? 1);
// production methods
const PM = {};
for (const file of readDir('common/production_methods')) for (const st of file) {
  if (!st.k || !st.v?.b) continue; const b = st.v.b;
  const pm = { gin: {}, gout: {}, emp: {}, mult: false, tech: [], gtech: [], laws: [], nolaws: [], pms: [], nopms: [], req: [], odd: false, override: false };
  for (const bm of get(b, 'building_modifiers')) for (const sc of bm.b || []) for (const m of sc.v?.b || []) {
    const k = m.k || ''; const v = +(m.v?.s || 0);
    let r;
    if ((r = /^goods_(input|output)_([a-z_]+)_add$/.exec(k))) { const t = r[1] === 'input' ? pm.gin : pm.gout; t[r[2]] = (t[r[2]] || 0) + v; }
    else if ((r = /^building_employment_([a-z_]+)_add$/.exec(k))) pm.emp[r[1]] = (pm.emp[r[1]] || 0) + v;
    else if (/^goods_(input|output)_.*_mult$/.test(k) || /throughput/.test(k)) pm.mult = true;
  }
  pm.tech = get(b, 'unlocking_technologies').flatMap(words);
  pm.gtech = get(b, 'unlocking_global_technologies').flatMap(words);
  pm.laws = get(b, 'unlocking_laws').flatMap(words);
  pm.nolaws = get(b, 'disallowing_laws').flatMap(words);
  pm.pms = get(b, 'unlocking_production_methods').flatMap(words);
  pm.nopms = get(b, 'disallowing_production_methods').flatMap(words);
  pm.req = get(b, 'required_input_goods').map(v => v.s).filter(Boolean);
  for (const k of ['unlocking_principles', 'unlocking_identity', 'unlocking_religions', 'disallowing_religions', 'unlocking_company_categories']) if (get(b, k).length) pm.odd = true;
  for (const g of get(b, 'unlocking_geographic_regions')) if ((g.b || []).length) pm.odd = true;
  if (get(b, 'scoring_override').length) pm.override = true;
  PM[st.k] = pm;
}
const GROUP = {};
for (const file of readDir('common/production_method_groups')) for (const st of file) if (st.k && st.v?.b) GROUP[st.k] = { pms: get(st.v.b, 'production_methods').flatMap(words), sel: get(st.v.b, 'ai_selection')[0]?.s || 'most_profitable' };
const BLD = {};
for (const file of readDir('common/buildings')) for (const st of file) if (st.k && st.v?.b) BLD[st.k] = get(st.v.b, 'production_method_groups').flatMap(words);

// summary: techs and laws by country id
const S = JSON.parse(zlib.gunzipSync(readFileSync(SUM)));
const CT = new Map(); const GT = new Set();
for (const [tag, c] of Object.entries(S.countries)) { const techs = new Set(c.technologies_held || []); for (const t of techs) GT.add(t); CT.set(+c.id, { tag, techs, laws: new Set(c.laws || []) }); }

// stream the melt
const stateCountry = new Map();
const B = [];
let section = '', depth = 0, curId = null, cur = null, stack = [], curGood = null, inPM = false;
const rl = createInterface({ input: createReadStream(SRC, { encoding: 'utf8' }), crlfDelay: Infinity });
for await (const line of rl) {
  const t = line.trim();
  if (section === '') {
    if (t === 'states={') { section = 'states'; depth = 1; }
    else if (t === 'building_manager={') { section = 'buildings'; depth = 1; }
    continue;
  }
  const opens = (t.match(/\{/g) || []).length, closes = (t.match(/\}/g) || []).length;
  if (section === 'states') {
    const sm = /^(\d+)=\{$/.exec(t);
    if (sm && depth === 2) curId = +sm[1];
    else if (curId !== null && depth === 3) { const cm = /^country=(\d+)$/.exec(t); if (cm) stateCountry.set(curId, +cm[1]); }
    depth += opens - closes; if (depth <= 0) { section = ''; curId = null; }
    continue;
  }
  // buildings: depth 1 = building_manager, 2 = database, 3 = a building record
  if (depth === 2) { const sm = /^(\d+)=\{$/.exec(t); if (sm) { cur = { id: +sm[1], gin: {}, gout: {}, pms: [] }; B.push(cur); stack = []; } }
  else if (depth >= 3 && cur) {
    if (inPM) { if (t === '}') inPM = false; else for (const m of t.matchAll(/"([a-z0-9_]+)"/g)) cur.pms.push(m[1]); }
    else if (depth === 3) {
      let m;
      if ((m = /^building="([a-z_0-9]+)"$/.exec(t))) cur.type = m[1];
      else if ((m = /^(levels|state|staffing|throughput|salary_rate|goods_sales|goods_cost|profit_after_reserves)=([\-\d.]+)$/.exec(t))) cur[m[1]] = +m[2];
      else if (t === 'production_methods={') inPM = true;
    }
    if (!inPM) {
      const bo = /^([a-z_0-9]+)=\{$/.exec(t);
      if (bo) stack[depth] = bo[1];
      const vm = /^value=([\-\d.e]+)$/.exec(t);
      if (vm && stack[3] && (stack[3] === 'input_goods' || stack[3] === 'output_goods') && stack[4] === 'goods' && depth === 6) {
        const g = GOODS[+stack[5]]; (stack[3] === 'input_goods' ? cur.gin : cur.gout)[g] = +vm[1];
      }
    }
  }
  if (!inPM || t === 'production_methods={') depth += opens - closes;
  if (depth <= 0) { section = ''; break; }
}

// prices per state, from single-output and single-input buildings
const obsP = new Map(); const add = (k, v) => { if (!(v > 0) || !isFinite(v)) return; let a = obsP.get(k); if (!a) obsP.set(k, a = []); a.push(v); };
for (const b of B) {
  const c = stateCountry.get(b.state); const outs = Object.entries(b.gout).filter(([, q]) => q > 1e-6), ins = Object.entries(b.gin).filter(([, q]) => q > 1e-6);
  if (outs.length === 1 && b.goods_sales > 0) { const [g, q] = outs[0]; const p = b.goods_sales / q; add('s' + b.state + '|' + g, p); add('c' + c + '|' + g, p); add('w|' + g, p); }
  if (ins.length === 1 && b.goods_cost > 0) { const [g, q] = ins[0]; const p = b.goods_cost / q; add('s' + b.state + '|' + g, p); add('c' + c + '|' + g, p); add('w|' + g, p); }
}
const med = a => { const s = [...a].sort((x, y) => x - y); const n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };
const PC = new Map(); const price = (st, c, g) => {
  for (const [k, lvl] of [['s' + st + '|' + g, 's'], ['c' + c + '|' + g, 'c'], ['w|' + g, 'w']]) {
    if (PC.has(k)) { const v = PC.get(k); if (v) return v; continue; }
    const a = obsP.get(k); const v = a && a.length ? [med(a), lvl] : null; PC.set(k, v); if (v) return v;
  }
  return [BASE[g] || 0, 'b'];
};

// availability
const avail = (pmk, cty, curSet, st, c) => {
  const pm = PM[pmk]; if (!pm) return false; if (curSet.has(pmk)) return true;
  if (pm.odd || pm.override) return false;
  if (!pm.tech.every(t => cty.techs.has(t))) return false;
  if (!pm.gtech.every(t => GT.has(t))) return false;
  if (pm.laws.length && !pm.laws.some(l => cty.laws.has(l))) return false;
  if (pm.nolaws.some(l => cty.laws.has(l))) return false;
  if (pm.pms.length && !pm.pms.some(p => curSet.has(p))) return false;
  if (pm.nopms.some(p => curSet.has(p))) return false;
  for (const g of pm.req) { const [, lvl] = price(st, c, g); if (lvl !== 's') return false; }
  return true;
};

const out = []; let nB = 0, skipped = { noCountry: 0, curUnavail: 0, override: 0, mult: 0 };
for (const b of B) {
  const groups = BLD[b.type]; if (!groups || !b.levels || !b.pms.length) continue;
  const c = stateCountry.get(b.state); const cty = CT.get(c); if (!cty) { skipped.noCountry++; continue; }
  nB++;
  const curSet = new Set(b.pms); const tau = b.throughput || 1;
  const wageU = s => Object.entries(s.emp).reduce((a, [p, n]) => a + n * (WW[p] ?? 1), 0);
  for (const gk of groups) {
    const G = GROUP[gk]; if (!G || G.pms.length < 2 || /ownership/.test(gk)) continue;
    const curPm = G.pms.find(p => curSet.has(p)); if (!curPm) continue;
    if (G.pms.some(p => PM[p]?.override)) { skipped.override++; continue; }
    const av = G.pms.filter(p => avail(p, cty, curSet, b.state, c));
    if (!av.includes(curPm)) { skipped.curUnavail++; continue; }
    if (av.length < 2) continue;
    const others = b.pms.filter(p => p !== curPm && PM[p]);
    const opts = av.map(p => {
      const set = [p, ...others].map(x => PM[x]);
      const gin = {}, gout = {}, emp = {};
      for (const s of set) { for (const [g, q] of Object.entries(s.gin)) gin[g] = (gin[g] || 0) + q; for (const [g, q] of Object.entries(s.gout)) gout[g] = (gout[g] || 0) + q; for (const [k, n] of Object.entries(s.emp)) emp[k] = (emp[k] || 0) + n; }
      let vin = 0, vout = 0, bout = 0, bin = 0, plv = {};
      for (const [g, q] of Object.entries(gout)) { const [p, l] = price(b.state, c, g); vout += q * tau * p; bout += q * tau * (BASE[g] || 0); plv[l] = (plv[l] || 0) + 1; }
      for (const [g, q] of Object.entries(gin)) { const [p, l] = price(b.state, c, g); vin += q * tau * p; bin += q * tau * (BASE[g] || 0); plv[l] = (plv[l] || 0) + 1; }
      const E = Object.values(emp).reduce((a, n) => a + n, 0);
      const W = Object.entries(emp).reduce((a, [k, n]) => a + n * (WW[k] ?? 1), 0) * (b.salary_rate || 0) / 1e4;
      const own = PM[p];
      return { pm: p, cur: p === curPm ? 1 : 0, ord: G.pms.indexOf(p), vout: +vout.toFixed(1), vin: +vin.toFixed(1), bout: +bout.toFixed(1), bin: +bin.toFixed(1), E, W: +W.toFixed(1), mult: own.mult ? 1 : 0, plv };
    });
    out.push(JSON.stringify({ id: b.id, as: b.goods_sales, ac: b.goods_cost, ap: b.profit_after_reserves, astf: b.staffing, tau: b.throughput, sal: b.salary_rate, gin: b.gin, gout: b.gout, b: b.type, g: gk, sel: G.sel, tag: cty.tag, st: b.state, lv: b.levels, sf: +(b.staffing / b.levels).toFixed(3), o: opts }));
  }
}
writeFileSync(OUT, out.join('\n') + '\n');
console.error(`${SRC.split(/[\\/]/).pop()}: buildings ${B.length}, scored ${nB}, observations ${out.length}, skipped ${JSON.stringify(skipped)}, price keys ${obsP.size}`);
