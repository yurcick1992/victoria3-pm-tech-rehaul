// ⭐ IS EVERY GOODS AND EMPLOYMENT LINE OF A BUILT PRODUCTION METHOD WHERE THE ENGINE READS IT? (landmine L59, BUGS_AND_FIXES 2026-11-28)
//   node tools/lint_pm_modifier_scope.mjs <modRoot> [configPath]
// A method's `goods_input_*_add`, `goods_output_*_add` and `building_employment_*_add` act only inside its `building_modifiers`. Written into
// `state_modifiers` or `country_modifiers` they load without an error and do nothing: from m12-first to 1.2.d5 (`58eb825a`) emit_secondaries put
// the engines of 18 factory power lines into the vanilla pollution block (`state_modifiers.workforce_scaled`), and those methods charged neither
// tools nor engines. This reads every method in the BUILT mod's common/production_methods and fails on any such line outside building_modifiers.
// The config argument is accepted for preflight's Invoke-ModLint and not read.
// Exits 1 on a defect.
import { readFileSync, readdirSync, existsSync } from 'node:fs'; import { join } from 'node:path';
const [MOD] = process.argv.slice(2);
if (!MOD) { console.error('usage: lint_pm_modifier_scope.mjs <modRoot> [configPath]'); process.exit(2); }
const dir = join(MOD, 'common/production_methods');
if (!existsSync(dir)) { console.log('PM MODIFIER SCOPE: no common/production_methods in ' + MOD); process.exit(0); }
const LINE = /\b(goods_input_[a-z_]+_add|goods_output_[a-z_]+_add|building_employment_[a-z_]+_add)\b/;
const err = []; let nMethods = 0, nLines = 0;
for (const f of readdirSync(dir).filter(f => f.endsWith('.txt')).sort()) {
  const txt = readFileSync(join(dir, f), 'utf8').replace(/^﻿/, '');
  // walk braces: depth 1 = a method, depth 2 = its blocks (state_modifiers, building_modifiers, …)
  let depth = 0, method = null, block = null, lineNo = 0;
  for (const raw of txt.split(/\r?\n/)) {
    lineNo++;
    const line = raw.replace(/#.*$/, '');
    const open = /^\s*([A-Za-z0-9_\-.]+)\s*=\s*\{/.exec(line);
    if (open && depth === 0) { method = open[1]; nMethods++; }
    else if (open && depth === 1) block = open[1];
    const m = LINE.exec(line);
    if (m && depth >= 2) { nLines++; if (block !== 'building_modifiers') err.push(`${f}:${lineNo}  ${method}: ${m[1]} inside ${block} (the engine reads it only in building_modifiers)`); }
    for (const ch of line) { if (ch === '{') depth++; else if (ch === '}') { depth--; if (depth === 1) block = null; if (depth === 0) method = null; } }
  }
}
for (const e of err) console.log('ERROR ' + e);
console.log(`PM MODIFIER SCOPE: ${nMethods} methods, ${nLines} goods / employment lines, ${err.length} outside building_modifiers`);
process.exit(err.length ? 1 : 0);
