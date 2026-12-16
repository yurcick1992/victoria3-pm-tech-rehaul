// THE AI REWORK'S ENGINE (2026-12-16, the Kuromi-ish recreation, book 1.2.d9*): asserted text edits on vanilla AI script, regenerated from
// the LIVE game text at every build. The rules themselves are in tools/ai_rework_rules.mjs; tools/emit_ai_rework.mjs applies them to the
// build, and emit_ai_construction.mjs --check applies them to its reference text.
//
// An EDIT is { obj, key, find, replace, n }:
//   obj      a top-level object name (`ai_strategy_default`, `law_agrarianism`, `je_…`, an event id `namespace.N`), or null for the whole file;
//   key      optional: a key block at depth 1 inside obj (`wanted_construction_output`, `max_regressiveness` …) to scope the find to;
//   find     the text to find, written with single spaces between tokens: any run of whitespace AND `#` comments in the file matches one
//            space here, so a patch that only re-indents or re-comments does not break it (the comments inside a match are replaced too);
//   replace  the text put in its place (a string, or a function of the matched text); indentation is cosmetic;
//   n        the number of matches required in the scope (default 1). Any other count THROWS: a patch that moved the text makes the build
//            fail instead of shipping a rule that silently stopped working (a rebuild obligation, ON_GAME_UPDATE.md).
// (or a COPY edit { obj, key, copyFrom }: see applyEdit)
// A RULE is { id, group, cls, why, file, edits[], requires? } (cls: bug | simple | econ; requires: rule ids that must be on and listed before it). Its edits apply in order; a later edit sees the earlier ones.
export const die = m => { throw new Error('ai_rework: ' + m); };
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export const findRe = find => new RegExp(find.trim().split(/\s+/).map(esc).join('(?:\\s|#[^\\n]*)+'), 'g');

// a top-level block `name = {` (optionally REPLACE:/INJECT: prefixed in the source? no: vanilla text only) -> [start, end) or null
export function topBlock(t, name) {
  const re = new RegExp(`^${esc(name)}\\s*=\\s*\\{`, 'gm'); const all = [...t.matchAll(re)];
  if (all.length === 0) return null; if (all.length > 1) die(`${name}: defined ${all.length} times at the top level`);
  return [all[0].index, closeOf(t, all[0].index + all[0][0].length)];
}
// a key block `key = {` at depth 1 inside the block text b (b starts at the object's opening line) -> [start, end) relative to b, or null
export function keyBlock(b, key) {
  const open = b.indexOf('{') + 1; let i = open, d = 1, hits = [];
  while (i < b.length && d > 0) {
    const c = b[i];
    if (c === '#') { while (i < b.length && b[i] !== '\n') i++; continue; }
    if (c === '"') { i++; while (i < b.length && b[i] !== '"') i++; i++; continue; }
    if (d === 1) { const m = new RegExp(`^${esc(key)}\\s*=\\s*\\{`).exec(b.slice(i)); if (m && /[\s{]/.test(b[i - 1])) { hits.push([i, closeOf(b, i + m[0].length)]); i = hits[hits.length - 1][1]; continue; } }
    if (c === '{') d++; else if (c === '}') d--; i++;
  }
  if (hits.length > 1) die(`key ${key}: ${hits.length} blocks at depth 1`);
  return hits[0] || null;
}
function closeOf(t, i) { let d = 1; while (i < t.length && d > 0) { const c = t[i]; if (c === '#') { while (i < t.length && t[i] !== '\n') i++; continue; } if (c === '"') { i++; while (i < t.length && t[i] !== '"') i++; i++; continue; } if (c === '{') d++; else if (c === '}') d--; i++; } if (d) die('unbalanced braces'); return i; }

// apply one edit to text t; returns the new text; throws on a count mismatch
export function applyEdit(t, e, label) {
  // a COPY edit { obj, key, copyFrom }: the obj's key block becomes copyFrom's key block, as the text stands now (the live vanilla text plus
  //   any earlier edit), so a value is never hard-coded and follows the source strategy through patches; both blocks must exist
  if (e.copyFrom) {
    const src = topBlock(t, e.copyFrom) || die(`${label}: source object ${e.copyFrom} not found`);
    const sk = keyBlock(t.slice(src[0], src[1]), e.key) || die(`${label}: ${e.copyFrom} has no ${e.key}`);
    const body = t.slice(src[0] + sk[0], src[0] + sk[1]);
    const dst = topBlock(t, e.obj) || die(`${label}: object ${e.obj} not found`);
    const dk = keyBlock(t.slice(dst[0], dst[1]), e.key) || die(`${label}: ${e.obj} has no ${e.key}`);
    return t.slice(0, dst[0] + dk[0]) + body.replace('{', `{ # PM & Tech Rehaul AI rework: ${e.copyFrom}'s ${e.key}`) + t.slice(dst[0] + dk[1]);
  }
  let a = 0, b = t.length;
  if (e.obj) { const r = topBlock(t, e.obj); if (!r) die(`${label}: object ${e.obj} not found`); [a, b] = r; }
  if (e.key) { const r = keyBlock(t.slice(a, b), e.key); if (!r) die(`${label}: key ${e.key} not found in ${e.obj || 'the file'}`); b = a + r[1]; a = a + r[0]; }
  const scope = t.slice(a, b), re = findRe(e.find), n = (scope.match(re) || []).length, want = e.n ?? 1;
  if (n !== want) die(`${label}: "${e.find.trim().slice(0, 70)}" found ${n} time(s) in ${e.obj || 'the file'}${e.key ? '.' + e.key : ''}, ${want} expected - the vanilla text moved; re-read it and re-rule`);
  return t.slice(0, a) + scope.replace(re, m => typeof e.replace === 'function' ? e.replace(m) : e.replace) + t.slice(b);
}
export function applyRules(rel, t, rules, report = []) {
  for (const r of rules.filter(r => r.file === rel)) {
    r.edits.forEach((e, k) => { t = applyEdit(t, e, `${r.id}[${k}] ${rel}`); });
    report.push(`${r.id} (${r.cls}): ${r.edits.length} edit(s) in ${rel}`);
  }
  return t;
}
// braces must still balance in the result (a replace that drops or adds one is caught here, not by the game)
export function assertBalanced(rel, t) { let d = 0; for (let i = 0; i < t.length; i++) { const c = t[i]; if (c === '#') { while (i < t.length && t[i] !== '\n') i++; continue; } if (c === '"') { i++; while (i < t.length && t[i] !== '"') i++; continue; } if (c === '{') d++; else if (c === '}') { d--; if (d < 0) die(`${rel}: a closing brace without an opening one`); } } if (d) die(`${rel}: ${d} brace(s) left open`); }
