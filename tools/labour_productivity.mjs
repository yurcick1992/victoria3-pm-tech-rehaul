// OUTPUT PER MANUFACTURING WORKER, 1830s against 1930s: what the recipes give and what played centuries give (FINDINGS F355).
//   node tools/labour_productivity.mjs [--book config/mod_config.<book>.json] [--session <dir> --setup <name> [--mod <built mod dir>]] [--game <game dir>]
// ⚠ Everything is at BASE prices (real output / real value added, the like of the economic-history series), per WORKER, not per hour.
// 1. Recipes, vanilla: each industry's first against its last main method, per level ÷ employment. Main method only.
// 2. Recipes, a book (--book): t3 ÷ t1 and t3 ÷ t0 (top tier ÷ t1 / t0 where there is no t3), goods and value added per worker, main method only.
// 3. Played runs (--session): Σ value added (va_out − va_in of the save summaries: secondaries, automation and throughput included) ÷ Σ workers,
//    first yearly summary against the last. Workers = Σ over active methods of their employment × levels × staffing ÷ levels (an estimate).
// Art academies and shipyards are left out: 16 industries. A method the files do not define is printed, never skipped in silence.
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib';
import { manufacturingList } from './testbed/ledger/lib_industries.mjs';
const arg = k => { const i = process.argv.indexOf('--' + k); return i < 0 ? null : process.argv[i + 1]; };
const GAME = arg('game') || process.env.VIC3_GAME || 'C:/Program Files (x86)/Steam/steamapps/common/Victoria 3/game';
const price = Object.fromEntries(fs.readFileSync('tools/goods_prices.tsv', 'utf8').split(/\r?\n/).filter(l => l && l[0] !== '#').map(l => l.split('\t')).map(([a, b]) => [a, +b]));
const px = g => { if (price[g] == null) throw new Error('no base price: ' + g); return price[g]; };
function blocks(dir) {
  const o = {}; if (!fs.existsSync(dir)) return o;
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.txt'))) {
    const s = fs.readFileSync(path.join(dir, f), 'utf8').replace(/^\uFEFF/, '').replace(/#.*$/gm, ''); const re = /^((?:REPLACE:|INJECT:|REPLACE_OR_CREATE:)?)([A-Za-z_][\w-]*)\s*=\s*\{/gm; let m;
    while ((m = re.exec(s))) { let d = 1, i = re.lastIndex; while (d && i < s.length) { if (s[i] === '{') d++; else if (s[i] === '}') d--; i++; } if (m[1] === 'INJECT:') console.error('INJECT block not merged: ' + m[2]); else o[m[2]] = s.slice(re.lastIndex, i - 1); re.lastIndex = i; }
  } return o;
}
const recipe = s => { let out = 0, inn = 0, emp = 0; const g = {};
  for (const m of s.matchAll(/goods_(output|input)_(\w+?)_add\s*=\s*(-?[\d.]+)/g)) { if (m[1] === 'output') { out += px(m[2]) * m[3]; g[m[2]] = (g[m[2]] || 0) + +m[3]; } else inn += px(m[2]) * m[3]; }
  for (const m of s.matchAll(/building_employment_\w+_add\s*=\s*(-?[\d.]+)/g)) emp += +m[1]; return { out, inn, emp, g }; };
const sub = (s, k) => (new RegExp(k + '\\s*=\\s*\\{([^}]*)\\}').exec(s || '') || [])[1] || '', ids = t => t.match(/pmg?_[\w-]+/g) || [];
const VB = ['food_industry', 'textile_mill', 'furniture_manufactory', 'glassworks', 'tooling_workshop', 'paper_mill', 'chemical_plant', 'explosives_factory', 'steel_mill', 'motor_industry', 'automotive_industry', 'arms_industry', 'artillery_foundry', 'munition_plant', 'synthetics_plant', 'electrics_industry'].map(x => 'building_' + x);
const PM = blocks(GAME + '/common/production_methods'), PMG = blocks(GAME + '/common/production_method_groups'), B = blocks(GAME + '/common/buildings');
const med = a => { a = a.filter(Number.isFinite).sort((x, y) => x - y); return a.length ? (a[(a.length - 1) >> 1] + a[a.length >> 1]) / 2 : NaN; }, f = (x, n = 1) => Number.isFinite(x) ? x.toFixed(n) : '–';
const span = a => { a = a.filter(Number.isFinite); return `median ${f(med(a))}, ${f(Math.min(...a))}–${f(Math.max(...a))} (${a.length} industries)`; };
console.log('VANILLA RECIPES (' + GAME + '): first → last main method, per worker at base prices');
{ const G = [], V = []; for (const k of VB) { if (!B[k]) throw new Error('vanilla building missing: ' + k);
  const ms = ids(sub(PMG[ids(sub(B[k], 'production_method_groups'))[0]], 'production_methods')); if (ms.length < 2) { console.log('  ' + k.slice(9) + ': one method'); continue; }
  const [a, z] = [ms[0], ms.at(-1)].map(m => { if (!PM[m]) throw new Error('method missing: ' + m); return recipe(PM[m]); }); const good = Object.entries(a.g).sort((x, y) => y[1] * px(y[0]) - x[1] * px(x[0]))[0][0];
  const g = z.g[good] / z.emp / (a.g[good] / a.emp), v = (z.out - z.inn) / z.emp / ((a.out - a.inn) / a.emp); G.push(g); V.push(v); console.log(`  ${k.slice(9).padEnd(22)} goods ×${f(g, 2)}  value added ×${f(v, 2)}`); }
  console.log('  goods: ' + span(G) + '\n  value added: ' + span(V)); }
const bookPath = arg('book'), book = bookPath && JSON.parse(fs.readFileSync(bookPath, 'utf8'));
const inds = book ? manufacturingList(book).list.filter(i => i.id !== 'art_academy') : [];
if (book) { console.log(`\nBOOK ${book._debug_version || bookPath} (A ${book._ab.A}, B ${book._ab.B}): per worker at base prices, main method; VA = value added, £ a worker a year`);
  const S = { g31: [], v31: [], g30: [], v30: [] };
  for (const i of inds) { const at = e => { const t = i.tiers.find(t => t.era === e); if (!t) return null; const n = Object.values(t.employment).reduce((a, b) => a + b, 0) * (t.workforce_mult || 1); const og = t.output_good || i.output_good;
      return { g: t.output_qty / n, v: (t.output_qty * px(og) - Object.entries(t.inputs).reduce((a, [k, q]) => a + q * px(k), 0)) / n, c: t.craft }; };
    const [t0, t1, , t3] = [0, 1, 2, 3].map(at); const r = (a, b, k) => a && b ? a[k] / b[k] : NaN; S.g31.push(r(t3, t1, 'g')); S.v31.push(r(t3, t1, 'v')); S.g30.push(r(t3, t0, 'g')); S.v30.push(r(t3, t0, 'v'));
    console.log(`  ${i.id.padEnd(12)} VA t0–t3 ${[0, 1, 2, 3].map(e => f(at(e)?.v * 52)).join(' / ').padEnd(28)} t3÷t1 goods ×${f(S.g31.at(-1))} VA ×${f(S.v31.at(-1))}   t3÷t0${t0?.c ? ' (craft)' : '        '} goods ×${f(S.g30.at(-1))} VA ×${f(S.v30.at(-1))}`); }
  console.log('  t3÷t1 goods: ' + span(S.g31) + '\n  t3÷t1 VA:    ' + span(S.v31) + '\n  t3÷t0 goods: ' + span(S.g30) + '\n  t3÷t0 VA:    ' + span(S.v30)); }
const sess = arg('session'); if (sess) { const setup = arg('setup'); if (!setup) throw new Error('--setup <name>'); const modDir = arg('mod'); if (modDir) Object.assign(PM, blocks(modDir + '/common/production_methods'));
  const types = new Set([...VB, ...inds.flatMap(i => i.tiers.filter(t => !t.method_of).map(t => t.key))]), cache = {}, unknown = new Set();
  const emp = p => { if (!PM[p]) { unknown.add(p); return 0; } return (cache[p] ??= recipe(PM[p])).emp; };
  const read = file => { const j = JSON.parse(zlib.gunzipSync(fs.readFileSync(file))), a = {}; for (const c of Object.values(j.countries)) for (const [k, b] of Object.entries(c.buildings || {})) { if (!types.has(k) || !b.levels) continue;
      const n = Object.entries(b.pms || {}).reduce((s, [p, l]) => s + emp(p) * l, 0) * b.staffing / b.levels; for (const t of ['WORLD', c.tag]) { const x = a[t] ??= [0, 0, 0]; x[0] += n; x[1] += b.va_out; x[2] += b.va_out - b.va_in; } } return { d: j.provenance?.date || JSON.stringify(j.provenance).match(/1[89]\d\d\.\d+\.\d+/)?.[0], a }; };
  const R = []; for (const r of fs.readdirSync(sess).filter(d => /^run\d+_/.test(d) && d.replace(/^run\d+_/, '') === setup).sort()) { const D = path.join(sess, r, 'save_summaries'); const fl = fs.existsSync(D) ? fs.readdirSync(D).filter(x => x.endsWith('.json.gz')).sort() : []; if (!fl.length) { console.log('  no summaries: ' + r); continue; }
    const o = [read(path.join(D, fl[0])), read(path.join(D, fl.at(-1)))]; if (!/^1936/.test(o[1].d) || !/^183[67]/.test(o[0].d)) { console.log(`  left out, spans ${o[0].d} → ${o[1].d}: ${r}`); continue; } R.push(o); console.log(`  ${r}: ${o[0].d} → ${o[1].d}`); }
  console.log(`PLAYED ${path.basename(sess)} (${setup}, n = ${R.length}), median of runs`); if (unknown.size) console.log('  ⚠ methods without a definition, counted as 0 workers: ' + [...unknown].join(', '));
  for (const t of ['WORLD', 'GBR', 'USA', 'FRA']) { const q = (o, e, i) => { const a = o[e].a[t]; return a ? a[i] / a[0] : NaN; }, m = R.map(o => q(o, 1, 2) / q(o, 0, 2));
    console.log(`  ${t.padEnd(6)} value added £${f(med(R.map(o => q(o, 0, 2) * 52)))} → £${f(med(R.map(o => q(o, 1, 2) * 52)))} a worker a year, ×${f(med(m), 2)} (${f(Math.min(...m), 2)}–${f(Math.max(...m), 2)}); gross output ×${f(med(R.map(o => q(o, 1, 1) / q(o, 0, 1))), 2)}; workers ${f(med(R.map(o => o[0].a[t]?.[0] / 1e6)), 2)}M → ${f(med(R.map(o => o[1].a[t]?.[0] / 1e6)), 2)}M`); } }
