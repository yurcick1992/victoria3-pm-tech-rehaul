// THE AI BASE VALUE OF UNTIERED AND DEPOSIT BUILDINGS (config `raw_ai_values`: building key -> { value, vanilla }; BALANCE_FRAMEWORK §10.169,
// ruled 2026-12-20, first book 1.2.d15). Plantations, logging, rubber, fishing, oil and the first-rung mines carry vanilla's AI value, written in
// three forms: absent (the engine's NAI PRODUCTION_BUILDING_BASE_VALUE, 1000), a number, or a block { value = N if = { … add } }. Each is edited
// in the BUILD'S OWN file: absent -> one line inserted after the header; number -> replaced; block -> its base `value` replaced, the
// journal-entry adds kept. `vanilla` is what the book was ruled against: any other number throws (a patch moved it, or another emitter wrote it).
// THROWS on a key that no file or more than one file defines, and on an external AI file that touches the same building.
// ⚠ Not `building_ai_value` (build.ps1's older scalar map, which leaves a block untouched with a note).
//   node tools/emit_raw_ai_values.mjs <modDir> <config.json>       build.ps1, after the external AI's stage post. Absent -> nothing.
import fs from 'node:fs'; import path from 'node:path';
const [MOD, CFG] = process.argv.slice(2);
const die = m => { console.error('emit_raw_ai_values: ' + m); process.exit(1); };
if (!MOD || !CFG) die('usage: node tools/emit_raw_ai_values.mjs <modDir> <config.json>');
const want = JSON.parse(fs.readFileSync(CFG, 'utf8').replace(/^\uFEFF/, '')).raw_ai_values;
if (!want || !Object.keys(want).length) { console.log('raw AI values: none'); process.exit(0); }
const dir = path.join(MOD, 'common/buildings'), files = new Map();
for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.txt'))) files.set(f, fs.readFileSync(path.join(dir, f), 'utf8').replace(/^\uFEFF/, ''));
const touched = new Set(), report = [];
for (const [key, w] of Object.entries(want)) {
  if (!(Number.isInteger(w.value) && w.value > 0) || !Number.isInteger(w.vanilla)) die(`${key}: needs integers value > 0 and vanilla`);
  const hit = [];
  for (const [f, t] of files) for (const m of t.matchAll(new RegExp(`^((?:[A-Z_]+:)?)${key}[ \\t]*=[ \\t]*\\{[^\\n]*\\n`, 'gm'))) hit.push({ f, op: m[1], a: m.index, h: m.index + m[0].length });
  if (hit.length !== 1) die(`${key}: defined ${hit.length} times in the build's common/buildings (${hit.map(x => x.op + x.f).join(', ') || 'nowhere'})`);
  const { f, op, a, h } = hit[0];
  if (op) die(`${key}: ${f} carries it as ${op} - rule how to merge`);
  const t = files.get(f);
  let d = 0, e = -1;
  for (let i = a, c = false; i < t.length; i++) {
    const ch = t[i];
    if (ch === '#') c = true; else if (ch === '\n') c = false;
    if (c) continue;
    if (ch === '{') d++; else if (ch === '}' && --d === 0) { e = i; break; }
  }
  if (e < 0) die(`${key}: its block does not close in ${f}`);
  let b = t.slice(h, e);
  const NL = /\r\n/.test(t) ? '\r\n' : '\n';
  const all = b.match(/^\s*ai_value\s*=/gm) || [], tops = [...b.matchAll(/^[ \t]*ai_value[ \t]*=[ \t]*(\{|-?\d+)/gm)];
  if (all.length > 1 || tops.length !== all.length) die(`${key}: an ai_value in a form this emitter does not know (${f})`);
  const note = `# pm_tech_rehaul: vanilla ${w.vanilla} (BALANCE_FRAMEWORK 10.169)`;
  let form;
  if (!tops.length) {
    if (w.vanilla !== 1000) die(`${key}: no ai_value, so the engine's 1000, not the ruled ${w.vanilla}`);
    b = `\tai_value = ${w.value}\t${note}${NL}` + b; form = 'inserted';
  } else if (tops[0][1] !== '{') {
    if (+tops[0][1] !== w.vanilla) die(`${key}: ai_value ${tops[0][1]}, not the ruled ${w.vanilla}`);
    b = b.replace(/^([ \t]*)ai_value[ \t]*=[ \t]*-?\d+[^\r\n]*/m, `$1ai_value = ${w.value}\t${note}`); form = 'number';
  } else {
    const at = tops[0].index + tops[0][0].length, m = /^(\s*)value[ \t]*=[ \t]*(-?\d+)[^\r\n]*/.exec(b.slice(at));
    if (!m) die(`${key}: its ai_value block does not open with value = N`);
    if (+m[2] !== w.vanilla) die(`${key}: base ${m[2]}, not the ruled ${w.vanilla}`);
    b = b.slice(0, at) + `${m[1]}value = ${w.value}\t${note}` + b.slice(at + m[0].length); form = 'block, adds kept';
  }
  files.set(f, t.slice(0, h) + b + t.slice(e)); touched.add(f);
  report.push(`  ${f}: ${key} ${w.vanilla} -> ${w.value} (${form})`);
}
for (const f of touched) fs.writeFileSync(path.join(dir, f), '\uFEFF' + files.get(f));
console.log(`raw AI values: ${report.length} building(s)\n` + report.join('\n'));
