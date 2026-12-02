// AN AI BASE VALUE ON EVERY METHOD OF CHOSEN METHOD GROUPS (config `pm_ai_value_groups`; 2026-12-02, the labour-shortage probes for the
// arm 1.2.d6d: the user wants the AI to choose automation where labour is short and not where it is plentiful).
//
//   node tools/emit_pm_group_ai_value.mjs <mod dir> <config>          build.ps1, after the last emitter that writes production methods
//
// `pm_ai_value_groups` = { group_re: "<regex on group keys>", value: <number> | "<script value block>", include_off: true|false, _why }
// A method's `ai_value` takes the place of NAI PRODUCTION_METHOD_BASE_VALUE (1000) in its own AI score (FINDINGS F309). Every method of
// every matching group (the build's own groups, then vanilla's that the build does not replace) gets `ai_value = <value>`; with include_off
// false, a group's "off" method (one with no building_modifiers) is left out. A method defined only in a vanilla file the build does not
// own makes the build own that file (a verbatim copy plus the lines). A method that already carries an ai_value THROWS (pm_ai_value's
// carriages are in other groups). A book without the key emits nothing.
// ⚠ A script-value block is UNVERIFIED on a production method (the 2026-12-02 research: the game's own docs list no ai_value, the tiger
//   validator takes a number only, a published mod notes "does not accept script values"); a probe reads error.log for it.
import { readFileSync, writeFileSync, existsSync, readdirSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
const [MOD, CFGP] = process.argv.slice(2);
const GAME = process.env.VIC3_GAME || 'C:/Program Files (x86)/Steam/steamapps/common/Victoria 3/game';
const die = m => { console.error('emit_pm_group_ai_value: ' + m); process.exit(1); };
const unbom = s => s.replace(/^\uFEFF/, '');
const cfg = JSON.parse(unbom(readFileSync(CFGP, 'utf8')));
const S = cfg.pm_ai_value_groups;
if (!S) { console.log('pm group ai values: none in this book'); process.exit(0); }
if (!S.group_re || S.value === undefined) die('pm_ai_value_groups needs group_re and value');
const RE = new RegExp(S.group_re);
const val = typeof S.value === 'number' ? String(S.value) : String(S.value).trim();
if (typeof S.value === 'number' && !(S.value > 0)) die('value must be positive');
if (typeof S.value !== 'number' && !/^\{[\s\S]*\}$/.test(val)) die('a string value must be a script value block { ... }');
const files = d => existsSync(d) ? readdirSync(d).filter(n => n.endsWith('.txt')).sort() : [];
const top = t => { const out = new Map(); const re = /^([A-Za-z0-9_]+)\s*=\s*\{/gm; let m;
  while ((m = re.exec(t))) { let i = m.index + m[0].length, d = 1; while (i < t.length && d > 0) { if (t[i] === '#') { while (i < t.length && t[i] !== '\n') i++; continue; } if (t[i] === '{') d++; else if (t[i] === '}') d--; i++; }
    out.set(m[1], { start: m.index, hdrEnd: m.index + m[0].length, end: i, text: t.slice(m.index, i) }); re.lastIndex = i; } return out; };
// groups: the build's first, vanilla's where the build has no group of that name
const groups = new Map();
for (const root of [join(MOD, 'common/production_method_groups'), join(GAME, 'common/production_method_groups')]) for (const f of files(root)) {
  if (root.startsWith(GAME) && existsSync(join(MOD, 'common/production_method_groups', f))) continue;   // a file the build replaces
  for (const [k, b] of top(unbom(readFileSync(join(root, f), 'utf8')))) if (!groups.has(k)) {
    const pm = /production_methods\s*=\s*\{([^}]*)\}/.exec(b.text); groups.set(k, pm ? pm[1].replace(/#[^\n]*/g, '').split(/\s+/).filter(Boolean) : []); } }
const pick = [...groups].filter(([k]) => RE.test(k));
if (!pick.length) die(`no method group matches ${S.group_re}`);
const want = new Set(pick.flatMap(([, ms]) => ms));
// methods: the build's files first, then vanilla's
const modPm = join(MOD, 'common/production_methods'), gamePm = join(GAME, 'common/production_methods');
const texts = new Map();   // file name -> { path, text, bom, crlf, fromGame }
const load = (name) => { if (texts.has(name)) return texts.get(name);
  const own = join(modPm, name), p = existsSync(own) ? own : join(gamePm, name); const raw = readFileSync(p, 'utf8');
  const e = { path: own, text: unbom(raw).replace(/\r\n/g, '\n'), bom: raw.startsWith('\uFEFF'), crlf: /\r\n/.test(raw), fromGame: !existsSync(own), changed: false };
  texts.set(name, e); return e; };
const where = new Map();
for (const f of files(modPm)) for (const k of top(load(f).text).keys()) if (want.has(k) && !where.has(k)) where.set(k, f);
for (const f of files(gamePm)) { if (existsSync(join(modPm, f))) continue; const t = unbom(readFileSync(join(gamePm, f), 'utf8'));
  for (const k of top(t).keys()) if (want.has(k) && !where.has(k)) where.set(k, f); }
const missing = [...want].filter(k => !where.has(k));
if (missing.length) die(`methods of the chosen groups defined nowhere: ${missing.join(', ')}`);
let n = 0, off = [];
for (const [k, f] of where) {
  const e = load(f), b = top(e.text).get(k);
  if (!S.include_off && !/building_modifiers/.test(b.text)) { off.push(k); continue; }
  if (/^\s*ai_value\s*=/m.test(b.text.replace(/#[^\n]*/g, ''))) die(`${k} (${f}) already carries an ai_value`);
  e.text = e.text.slice(0, b.hdrEnd) + `\n\tai_value = ${val.replace(/\n/g, '\n\t')}\t# pm_tech_rehaul: pm_ai_value_groups (${S.group_re})` + e.text.slice(b.hdrEnd);
  e.changed = true; n++;
}
const owned = [];
for (const [name, e] of texts) if (e.changed) { mkdirSync(dirname(e.path), { recursive: true }); const t = e.crlf ? e.text.replace(/\n/g, '\r\n') : e.text; writeFileSync(e.path, (e.bom ? '\uFEFF' : '') + t); if (e.fromGame) owned.push(name); }
console.log(`pm group ai values: ${n} method(s) of ${pick.length} group(s) matching ${S.group_re} carry ai_value ${val.length > 40 ? '<script block>' : val}` +
  `${off.length ? `; ${off.length} off method(s) left out: ${off.join(', ')}` : ''}${owned.length ? `; vanilla file(s) now owned: ${owned.join(', ')}` : ''}`);
