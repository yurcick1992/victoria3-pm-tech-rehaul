// THE RECIPE-PROBE CHECK (lib_same_book.ps1, Assert-SameBookContinuation -RecipeProbe; BALANCE_FRAMEWORK 10.118.2, landmine L54):
// a recipe probe continues a book's save one stretch under ANOTHER book that differs from the parent's only in recipe overrides.
// What may differ:
//   - the top-level keys pm_goods and pm_employment (the recipe overrides of non-tiered methods), in any way - listed by method;
//   - pm_wage_target (10.118.5) and power_lines_tools_in (10.118.7: which industries' power lines cost tools instead of engines - the
//     input good of existing methods, nothing else);
//   - a provenance record (a top-level key starting with "_") the build READS (READ_BY_BUILD: grep the emitters, linters and
//     build.ps1 for cfg._*) only where both sides hold a STRING (labels, commands): a number, a key added or removed, or a type
//     change there fails; any other "_" record (the generator's provenance, which nothing emits) may differ freely - listed;
//   - in the tree twin only the key "generated" (the generator's timestamp).
// Anything else fails. Prints one JSON object: { ok, problems: [...], notes: [...] }.
//   node tools/testbed/recipe_probe_diff.mjs <parent book> <run book> <parent tree twin> <run tree twin>
import { readFileSync } from 'node:fs';
// --ai (a recipe-and-AI probe, BALANCE_FRAMEWORK 10.118.3): ai_defines and pm_ai_value may differ too, each difference listed.
const AI = process.argv.includes('--ai');
const [pb, rb, pt, rt] = process.argv.slice(2).filter(a => a !== '--ai');
const read = f => JSON.parse(readFileSync(f, 'utf8').replace(/^﻿/, ''));
const problems = [], notes = [];
const RECIPE = ['pm_goods', 'pm_employment', 'pm_wage_target', 'power_lines_tools_in', ...(AI ? ['ai_defines', 'pm_ai_value', 'pm_ai_value_groups'] : [])];   // pm_ai_value_groups: emit_pm_group_ai_value.mjs (2026-12-02)
const READ_BY_BUILD = ['_ab', '_artisan', '_debug_version', '_deposits', '_merge', '_method_variants'];
const leafDiffs = (a, b, path, out) => {
  if (typeof a === 'string' && typeof b === 'string') { if (a !== b) out.push({ path, string: true }); return; }
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) {
    if (JSON.stringify(a) !== JSON.stringify(b)) out.push({ path, string: false }); return; }
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    if (!(k in a) || !(k in b)) { out.push({ path: path + '.' + k, string: false }); continue; }
    leafDiffs(a[k], b[k], path + '.' + k, out); }
};
try {
  const A = read(pb), B = read(rb);
  for (const k of new Set([...Object.keys(A), ...Object.keys(B)])) {
    if (JSON.stringify(A[k]) === JSON.stringify(B[k])) continue;
    if (k === 'power_lines_tools_in') { notes.push(`${k}: ${JSON.stringify(A[k] || [])} -> ${JSON.stringify(B[k] || [])}`); continue; }
    if (RECIPE.includes(k)) {
      const a = A[k] || {}, b = B[k] || {};
      const ms = [...new Set([...Object.keys(a), ...Object.keys(b)])].filter(m => JSON.stringify(a[m]) !== JSON.stringify(b[m]));
      notes.push(`${k}: ${ms.length} method(s) differ - ${ms.join(', ')}`); continue; }
    if (k.startsWith('_') && !READ_BY_BUILD.includes(k)) { notes.push(`record ${k} differs (provenance only, not read by the build)`); continue; }
    if (k.startsWith('_') && k in A && k in B) {
      const d = []; leafDiffs(A[k], B[k], k, d);
      const bad = d.filter(x => !x.string);
      if (bad.length) problems.push(`BOOK: the record ${k} differs beyond its text at ${bad.slice(0, 5).map(x => x.path).join(', ')}`);
      continue; }
    problems.push(`BOOK: the key ${k} differs (${!(k in A) ? 'added' : !(k in B) ? 'removed' : 'changed'}) - a recipe probe may change only ${RECIPE.join(' and ')}`);
  }
  if (!notes.length) notes.push('no recipe difference: this leg is the matched control on the parent\'s own book');
  const T = read(pt), U = read(rt);
  for (const k of new Set([...Object.keys(T), ...Object.keys(U)])) {
    if (k === 'generated' || JSON.stringify(T[k]) === JSON.stringify(U[k])) continue;
    problems.push(`TREE TWIN: the key ${k} differs - a recipe probe plays the parent's technology tree`);
  }
} catch (e) { problems.push('RECIPE PROBE: cannot compare the books - ' + e.message); }
console.log(JSON.stringify({ ok: !problems.length, problems, notes }));
