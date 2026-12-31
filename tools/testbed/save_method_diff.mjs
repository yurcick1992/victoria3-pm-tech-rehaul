// save_method_diff.mjs - two saves of one campaign compared building by building: which production methods differ, and what the
// difference did to each building's weekly value added (goods sales - goods cost) and profit. Written for F384 (the "most profitable"
// button of the buildings list, BALANCE_FRAMEWORK 10.180), where the two saves are one campaign played on with and without a press.
//
//   node tools/testbed/save_method_diff.mjs --control <save> --pressed <save> --tag USA [--rows 30] [--mod <mod folder>]
//
// A save is a plain-text .v3 (a debug-mode game writes them as text) or a melted one (rakaly melt --format vic3 --unknown-key stringify -c).
// The two saves must hold the same buildings (ids are matched); a building on other methods in the pressed save is "switched".
// TRAPS: (1) goods_sales / goods_cost / profit in a save are the building's last weekly figures, so read the pressed save weeks after the
// press, never the instant after it. (2) The sum over ALL buildings is not GDP: construction and government buildings buy goods and sell
// none; the displayed GDP moves with the goods producers' rows. (3) A method named in several groups (pm_automation_disabled) is paired
// with its replacement by shared group; where no pair is found the switch prints "?".
import { readFileSync, readdirSync, existsSync } from 'node:fs';
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const GAME = process.env.VIC3_GAME || 'C:/Program Files (x86)/Steam/steamapps/common/Victoria 3/game';
const MOD = arg('mod', `${process.env.USERPROFILE}/Documents/Paradox Interactive/Victoria 3/mod/pm_tech_rehaul`);
const control = arg('control'), pressed = arg('pressed'), tag = arg('tag'), nrows = +arg('rows', 30);
if (!control || !pressed || !tag) { console.error('usage: node tools/testbed/save_method_diff.mjs --control <save> --pressed <save> --tag <TAG> [--rows n] [--mod <folder>]'); process.exit(1); }

export function section(txt, name) {
  const re = new RegExp(`^${name}=\\{$`, 'm');
  const m = re.exec(txt);
  if (!m) throw new Error('no section ' + name);
  let i = m.index + m[0].length, depth = 1;
  const start = i;
  // find the matching brace (quotes respected)
  let inq = false;
  for (; i < txt.length; i++) {
    const c = txt.charCodeAt(i);
    if (c === 34) inq = !inq;
    else if (!inq) { if (c === 123) depth++; else if (c === 125) { depth--; if (!depth) break; } }
  }
  return parse(txt.slice(start, i));
}

// parse "k=v k={...} v v v" into an object; repeated keys become arrays; a bare-value block becomes an array
export function parse(s) {
  let i = 0; const n = s.length;
  const ws = () => { while (i < n) { const c = s.charCodeAt(i); if (c === 32 || c === 9 || c === 10 || c === 13) i++; else break; } };
  const tok = () => {
    ws();
    if (i >= n) return null;
    const c = s[i];
    if (c === '{' || c === '}' || c === '=') { i++; return c; }
    if (c === '"') { const j = s.indexOf('"', i + 1); const t = s.slice(i + 1, j); i = j + 1; return { q: t }; }
    let j = i;
    while (j < n) { const d = s.charCodeAt(j); if (d === 32 || d === 9 || d === 10 || d === 13 || d === 61 || d === 123 || d === 125) break; j++; }
    const t = s.slice(i, j); i = j; return t;
  };
  const val = t => (typeof t === 'object' ? t.q : (t !== '' && !isNaN(+t) ? +t : t));
  function block() {
    const obj = {}; const arr = []; let isArr = false, any = false;
    for (;;) {
      const t = tok();
      if (t === null || t === '}') break;
      if (t === '{') { arr.push(block()); isArr = true; any = true; continue; }
      const save = i; const nx = tok();
      if (nx === '=') {
        const v = tok();
        const value = v === '{' ? block() : val(v);
        const k = typeof t === 'object' ? t.q : t;
        if (k in obj) { if (!Array.isArray(obj[k]) || !obj[k].__multi) { const a = [obj[k]]; a.__multi = true; obj[k] = a; } obj[k].push(value); }
        else obj[k] = value;
        any = true;
      } else { i = save; arr.push(val(t)); isArr = true; any = true; }
    }
    return isArr && !Object.keys(obj).length ? arr : obj;
  }
  return block();
}

function load(path) {
  const txt = readFileSync(path, 'latin1');
  if (!/^SAV/.test(txt) && !/game_date=/.test(txt.slice(0, 5000))) throw new Error(path + ': not a text save');
  if (!/^building_manager=\{$/m.test(txt)) throw new Error(path + ': a binary save - melt it with rakaly first');
  const date = /game_date=([\d.]+)/.exec(txt)[1];
  const tagOf = {};
  for (const [id, c] of Object.entries(section(txt, 'country_manager').database)) if (c && typeof c === 'object' && c.definition) tagOf[id] = c.definition;
  const stateTag = {};
  for (const [id, s] of Object.entries(section(txt, 'states').database)) if (s && typeof s === 'object') stateTag[id] = tagOf[s.country];
  const buildings = [];
  for (const [id, b] of Object.entries(section(txt, 'building_manager').database)) if (b && typeof b === 'object' && b.building)
    buildings.push({ id, type: b.building, tag: stateTag[b.state], levels: b.levels || 0, va: (b.goods_sales || 0) - (b.goods_cost || 0), profit: b.profit_after_reserves || 0, pms: b.production_methods || [] });
  return { date, buildings };
}
// method -> its groups, the mod's files over vanilla's
const groupOf = {};
for (const d of [GAME + '/common/production_method_groups', MOD + '/common/production_method_groups']) if (existsSync(d)) for (const f of readdirSync(d)) {
  const t = parse(readFileSync(d + '/' + f, 'utf8').replace(/^\uFEFF/, '').replace(/#.*$/gm, ''));
  for (const [g, o] of Object.entries(t)) for (const p of [].concat(o?.production_methods || [])) (groupOf[p] ||= new Set()).add(g);
}
const A = load(control), B = load(pressed);
const bm = new Map(B.buildings.map(x => [x.id, x]));
const f = x => (x >= 0 ? '' : '-') + Math.round(Math.abs(x)).toLocaleString('en-US');
const tot = { n: 0, va0: 0, va1: 0, p0: 0, p1: 0 }, swd = { n: 0, va0: 0, va1: 0, p0: 0, p1: 0 };
const add = (t, x, y) => { t.n++; t.va0 += x.va; t.va1 += y.va; t.p0 += x.profit; t.p1 += y.profit; };
const sw = new Map(), ty = new Map();
for (const x of A.buildings) {
  if (x.tag !== tag) continue;
  const y = bm.get(x.id); if (!y) continue;
  add(tot, x, y);
  const off = x.pms.filter(m => !y.pms.includes(m)), on = y.pms.filter(m => !x.pms.includes(m));
  const diffs = off.map(m => { const g = groupOf[m] || new Set(); return m + ' -> ' + (on.find(o => [...(groupOf[o] || [])].some(q => g.has(q))) ?? '?'); });
  const t = ty.get(x.type) || { n: 0, ch: 0, va0: 0, va1: 0, p0: 0, p1: 0 }; add(t, x, y); if (diffs.length) t.ch++; ty.set(x.type, t);
  if (!diffs.length) continue;
  add(swd, x, y);
  const key = diffs.sort().join('  +  ');
  const s = sw.get(key) || { n: 0, lv: 0, va0: 0, va1: 0, p0: 0, p1: 0, types: new Set() }; add(s, x, y); s.lv += x.levels; s.types.add(x.type.replace('building_', '')); sw.set(key, s);
}
const line = (l, t) => console.log(`${l.padEnd(20)} value added a week ${f(t.va0)} -> ${f(t.va1)} (${f(t.va1 - t.va0)})   profit a week ${f(t.p0)} -> ${f(t.p1)} (${f(t.p1 - t.p0)})`);
console.log(`${tag}: control ${A.date} against pressed ${B.date}; ${tot.n} buildings in both, ${swd.n} on other methods`);
line('all buildings', tot); line('switched buildings', swd);
line('the others', { va0: tot.va0 - swd.va0, va1: tot.va1 - swd.va1, p0: tot.p0 - swd.p0, p1: tot.p1 - swd.p1 });
const row = (k, s) => console.log(`${f(s.p1 - s.p0).padStart(10)} | ${f(s.p0).padStart(10)} | ${f(s.va1 - s.va0).padStart(10)} | ${f(s.va0).padStart(10)} | ${String(s.n).padStart(4)} | ${k}${s.types ? ' | ' + [...s.types].slice(0, 3).join(',') : ''}`);
const rows = [...sw].sort((p, q) => (p[1].p1 - p[1].p0) - (q[1].p1 - q[1].p0));
console.log('\nBY SWITCH, the largest loss of profit first\n d(profit) | profit ctl |      d(VA) |     VA ctl | bldg | switch | where');
for (const [k, s] of rows.slice(0, nrows)) row(k, s);
console.log(' ... the largest gains of profit');
for (const [k, s] of rows.slice(-10).reverse()) row(k, s);
console.log('\nBY BUILDING TYPE, the largest loss of value added first\n d(profit) | profit ctl |      d(VA) |     VA ctl | bldg | type (switched / all)');
const types = [...ty].sort((p, q) => (p[1].va1 - p[1].va0) - (q[1].va1 - q[1].va0));
for (const [k, t] of types.slice(0, nrows)) row(`${k.replace('building_', '')} (${t.ch}/${t.n})`, t);
console.log(' ... the largest gains of value added');
for (const [k, t] of types.slice(-8).reverse()) row(`${k.replace('building_', '')} (${t.ch}/${t.n})`, t);
