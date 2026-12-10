// CHEAPER AUTOMATION (config `automation_inputs`; 2026-12-10, the automation rework, ROADMAP "The 1.2 work order" item 5): every goods input
// of every automation and transport method of the built mod, multiplied. The methods are lib_automation_methods.mjs's definition, found on the
// FINAL state of the build (the minted factory lines after emit_secondaries, the owned vanilla files after build.ps1's transforms).
//
//   node tools/emit_automation_inputs.mjs <mod dir> <config>          build.ps1, after the last emitter that writes production methods
//
// `automation_inputs` = { mult: <0 < m ≤ 1>, by_type: { "<type of lib_automation_methods>": <m>, … }, _why } — by_type wins over mult; a type
// that matches no method of the build throws. A negative output (the coal a colliery's donkey engine burns) is an input and is scaled too;
// employment, pollution and technology gates are never touched, nor any method that makes more of a good (irrigation, sugar, tobacco). Quantities are rounded to 0.001. Every method found must
// live in a file the build owns, and every line counted on the parsed method must be rewritten in its text, or this throws. A book without
// the key emits nothing.
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { familyOf, isLabourSaving, LEFT_OUT, FAMILY } from './lib_automation_methods.mjs';
const { parse } = await import(pathToFileURL(join(dirname(fileURLToPath(import.meta.url)), 'lib_pdx_script.mjs')).href);
const [MOD, CFGP] = process.argv.slice(2);
const GAME = process.env.VIC3_GAME || 'C:/Program Files (x86)/Steam/steamapps/common/Victoria 3/game';
const die = m => { console.error('emit_automation_inputs: ' + m); process.exit(1); };
const unbom = s => s.replace(/^\uFEFF/, '');
const S = JSON.parse(unbom(readFileSync(CFGP, 'utf8'))).automation_inputs;
if (!S) { console.log('automation inputs: as vanilla (no automation_inputs in this book)'); process.exit(0); }
for (const k of Object.keys(S)) if (!['mult', 'by_type'].includes(k) && !k.startsWith('_')) die(`unknown key automation_inputs.${k}`);
const okM = m => typeof m === 'number' && m > 0 && m <= 1;
if (S.mult !== undefined && !okM(S.mult)) die(`mult must be a number in (0, 1], got ${S.mult}`);
const BYT = S.by_type || {}; const known = new Set(FAMILY.map(([, n]) => n));
for (const [t, m] of Object.entries(BYT)) { if (!known.has(t)) die(`by_type names "${t}", which is no automation type`); if (!okM(m)) die(`by_type["${t}"] must be a number in (0, 1], got ${m}`); }
if (S.mult === undefined && !Object.keys(BYT).length) die('automation_inputs carries neither mult nor by_type');

const word = v => v?.s?.replace(/^"|"$/g, ''); const blockOf = (st, k) => st.find(s => s.k === k)?.v?.b; const words = b => (b || []).map(s => word(s.v)).filter(Boolean);
const rd = rel => { const out = {}, files = new Map();
  for (const root of [GAME, MOD]) { const d = join(root, rel); if (existsSync(d)) for (const f of readdirSync(d).filter(f => f.endsWith('.txt'))) files.set(f, [join(d, f), root === MOD]); }
  for (const f of [...files.keys()].sort()) { const [p, own] = files.get(f); for (const s of parse(unbom(readFileSync(p, 'utf8')))) if (s.k && s.v?.b) out[s.k.replace(/^(INJECT|REPLACE):/, '')] = { b: s.v.b, file: p, own }; }
  return out; };
const PM = rd('common/production_methods'), PMG = rd('common/production_method_groups'), B = rd('common/buildings');
const want = new Map();   // method -> { mult, type, n: goods lines expected, file }
const mains = new Set();
for (const [bk, { b }] of Object.entries(B)) words(blockOf(b, 'production_method_groups')).forEach((g, i) => {
  for (const k of words(blockOf(PMG[g]?.b || [], 'production_methods'))) { const p = PM[k]; if (!p) continue; if (i === 0) { mains.add(k); continue; } if (LEFT_OUT.test(bk)) continue;
    let head = 0, n = 0; const gin = {}, burn = {}, gout = {};
    for (const sc of blockOf(p.b, 'building_modifiers') || []) for (const m of sc.v?.b || []) { const v = +word(m.v); let x;
      if (/^building_employment_.+_add$/.test(m.k)) head += v; else if ((x = /^goods_input_(.+)_add$/.exec(m.k))) { gin[x[1]] = v; n++; } else if ((x = /^goods_output_(.+)_add$/.exec(m.k)) && v < 0) { burn[x[1]] = -v; n++; } else if (x) gout[x[1]] = v; }
    if (!isLabourSaving({ k, head, gin, burn, gout })) continue;
    if (Object.values(gin).some(v => v < 0)) die(`${k} has a negative goods input — not a form this emitter knows`);
    const type = familyOf(k), mult = BYT[type] ?? S.mult; if (mult === undefined || mult === 1) continue;
    if (!p.own) die(`${k} (${bk}) is defined only in vanilla's ${p.file}, which the build does not own`);
    want.set(k, { mult, type, n, file: p.file }); } });
const clash = [...want.keys()].filter(k => mains.has(k)); if (clash.length) die(`methods that are a main method elsewhere: ${clash.join(', ')}`);
const unmatched = Object.keys(BYT).filter(t => BYT[t] !== 1 && ![...want.values()].some(w => w.type === t)); if (unmatched.length) die(`by_type names types no method of the build has: ${unmatched.join(', ')}`);
const byFile = new Map(); for (const [k, w] of want) byFile.set(w.file, [...(byFile.get(w.file) || []), [k, w]]);
const q = v => String(+v.toFixed(3));
let lines = 0;
for (const [file, ms] of byFile) { let t = readFileSync(file, 'utf8');
  for (const [k, w] of ms) {
    const at = [...t.matchAll(new RegExp(`^\\uFEFF?${k}\\s*=\\s*\\{`, 'gm'))]; if (at.length !== 1) die(`${k}: ${at.length} definitions in ${file}`);
    let i = at[0].index + at[0][0].length, d = 1; while (i < t.length && d > 0) { if (t[i] === '#') { while (i < t.length && t[i] !== '\n') i++; continue; } if (t[i] === '{') d++; else if (t[i] === '}') d--; i++; }
    let block = t.slice(at[0].index, i), n = 0;
    block = block.split('\n').map(l => { const m = /^(\s*goods_(input|output)_\w+_add\s*=\s*)(-?[0-9.]+)(.*)$/s.exec(l); if (!m || (m[2] === 'output' && +m[3] >= 0)) return l; n++;
      return `${m[1]}${q(+m[3] * w.mult)}\t# pm_tech_rehaul: ${m[3]} x ${w.mult} (automation_inputs)${l.endsWith('\r') ? '\r' : ''}`; }).join('\n');
    if (n !== w.n) die(`${k}: ${n} goods line(s) rewritten, ${w.n} parsed — a line in a form this emitter does not know`);
    t = t.slice(0, at[0].index) + block + t.slice(i); lines += n; }
  writeFileSync(file, t); }
const tally = new Map(); for (const w of want.values()) { const s = `${w.type} x ${w.mult}`; tally.set(s, (tally.get(s) || 0) + 1); }
console.log(`automation inputs: ${want.size} method(s), ${lines} goods line(s) scaled — ${[...tally].map(([s, n]) => `${s} (${n})`).join(', ')}`);
