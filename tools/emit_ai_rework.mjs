// THE AI REWORK (2026-12-16; the Kuromi-ish recreation, books 1.2.d9*): the IDEAS of Kuromi's AI 8.0, as its README states them, rebuilt
// on vanilla's own text with values chosen from vanilla's sibling values and our measurements - never from his files (the user, 2026-12-16:
// his files are never a source; the arc is BACKLOG D, the design doc docs_d9/AI_REWORK_DESIGN.md until it is folded into the docs).
//
//   node tools/emit_ai_rework.mjs <mod dir> <config>          build.ps1, after emit_ai_construction (the last emitter that writes these files)
//   node tools/emit_ai_rework.mjs --test [--rules <id,...>] [--params <json>] [--mod <built mod>]   every rule (or those named) on the
//                                                             built mod's copy where it has one, else the LIVE vanilla text;
//                                                             nothing written: counts asserted, braces balanced, DLC gates kept
// A book without `ai_rework` emits nothing. `ai_rework` = { rules: [id, ...], params: { name: value, ... } }: the rules switched on, and the
// numbers the econ rules read (every param a rule reads must be in the book: no silent default).
//
// HOW (lib_ai_rework.mjs): each rule is a list of asserted edits on one vanilla file; the file is taken from the build if an earlier emitter
// already wrote it (it then holds our other changes), else from the live game, and written back whole. So the file is REGENERATED from the
// current vanilla text at every build - a game patch flows in at the next build, and an edit whose text moved throws (a rebuild
// obligation listed in ON_GAME_UPDATE.md), never a frozen copy. Every `has_dlc_feature` / `dlc =` line survives (L39's rule).
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { applyRules, assertBalanced, die, topBlock } from './lib_ai_rework.mjs';
// vanilla files the mod must never ship whole (lint_protected_vanilla.mjs: the Tsar's reform draw lives in them): the rework writes only the
//   objects it changes, as REPLACE blocks of the transformed live text, into a file of our own; vanilla's file loads untouched
const OBJECTS_ONLY = { 'common/ai_strategies/03_political_strategies.txt': 'common/ai_strategies/zzz_pmr_vanilla_ai_rework_political.txt' /* vanilla's text plus our edits, like an owned vanilla copy: not a zzz_pm_rehaul* file (lint_vanilla_names reads those as ours) */ };
import { allRules } from './ai_rework_rules/index.mjs';

const args = process.argv.slice(2);
const opt = k => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const GAME = process.env.VIC3_GAME || 'C:/Program Files (x86)/Steam/steamapps/common/Victoria 3/game';
const rd = p => readFileSync(p, 'utf8').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
const dlcLines = t => (t.match(/has_dlc_feature|^\s*dlc\s*=/gm) || []).length;

// the rules a book switches on, with its params; a param a rule reads that the book lacks throws (a Proxy over params)
export function bookRules(cfg) {
  const R = cfg.ai_rework; if (!R) return [];
  const params = R.params || {};
  // which params each chosen rule reads: built once with markers in place of the values (the modules build all rules at once)
  const mark = k => '__P_' + k + '__', txt = r => JSON.stringify(r.edits.map(e => typeof e.replace === 'string' ? e.replace : ''));
  const marked = new Map(allRules(new Proxy({}, { get: (o, k) => typeof k === 'string' ? mark(k) : undefined })).map(r => [r.id, txt(r)]));
  const all = allRules(new Proxy(params, { get: (o, k) => typeof k === 'string' ? (k in o ? o[k] : mark(k)) : undefined })), byId = new Map(all.map(r => [r.id, r]));
  const out = (R.rules || []).map(id => byId.get(id) || die(`ai_rework.rules: no rule ${id} (known: ${[...byId.keys()].join(', ')})`));
  // a rule's `requires`: switched on and EARLIER in the book's list (its edits find the text the required rule wrote)
  out.forEach((r, i) => { for (const q of r.requires || []) { const k = out.findIndex(x => x.id === q); if (k < 0) die(`${r.id} requires ${q}, which the book does not switch on`); if (k > i) die(`${r.id} requires ${q}, which the book lists after it`); } });
  const reads = new Set(); for (const r of out) for (const m of marked.get(r.id).matchAll(/__P_(\w+?)__/g)) reads.add(m[1]);
  const missing = [...reads].filter(k => !(k in params)); if (missing.length) die(`a rule the book switches on reads params.${missing.join(', ')}, which the book does not set`);
  const unused = Object.keys(params).filter(k => !reads.has(k)); if (unused.length) die(`ai_rework.params ${unused.join(', ')}: set by the book, read by no rule it switches on`);
  return out;
}
// the rework applied to one file's text (emit_ai_construction.mjs --check uses this on its reference text)
export function reworkText(cfg, rel, t) { return applyRules(rel, t, bookRules(cfg)); }

if (/[\\/]emit_ai_rework\.mjs$/.test(process.argv[1] || '')) {   // run as a script (not imported by emit_ai_construction.mjs)
  const TEST = args.includes('--test');
  let rules, MOD = null;
  if (TEST) {
    const params = opt('--params') ? JSON.parse(opt('--params')) : null;
    const all = allRules(new Proxy(params || {}, { get: (o, k) => (typeof k === 'string' && k in o) ? o[k] : (typeof k === 'string' ? 1 : undefined) }));
    const ids = opt('--rules') ? opt('--rules').split(',') : all.map(r => r.id);
    rules = ids.map(id => all.find(r => r.id === id) || die(`no rule ${id}`));
    MOD = opt('--mod');   // read a built mod's copies where it has them (nothing is written in --test)
  } else {
    const pos = args.filter(a => !a.startsWith('--')); MOD = pos[0]; const CFGP = pos[1];
    if (!MOD || !CFGP) die('usage: <mod dir> <config> | --test [--rules a,b] [--params json]');
    rules = bookRules(JSON.parse(readFileSync(CFGP, 'utf8').replace(/^\uFEFF/, '')));
    if (!rules.length) { console.log('ai rework: none in this book'); process.exit(0); }
  }
  const files = [...new Set(rules.map(r => r.file))], report = [];
  for (const rel of files) {
    const own = MOD && existsSync(join(MOD, rel)), src = own ? join(MOD, rel) : join(GAME, rel);
    if (!existsSync(src)) die(`${rel}: not in the game (${src})`);
    const t0 = rd(src), t = applyRules(rel, t0, rules, report);
    assertBalanced(rel, t);
    if (dlcLines(t) !== dlcLines(t0)) die(`${rel}: ${dlcLines(t0)} DLC gate line(s) before the rework, ${dlcLines(t)} after - a rule removed a gate`);
    if (OBJECTS_ONLY[rel]) {
      if (own) die(`${rel}: the build ships this file, which must stay vanilla's`);
      const objs = [...new Set(rules.filter(r => r.file === rel).flatMap(r => r.edits.map(e => e.obj || die(`${rel}: a file-level edit, but only objects may be written for this file`))))];
      const body = objs.map(o => { const [a, b] = topBlock(t, o); return 'REPLACE:' + t.slice(a, b); }).join('\n\n');
      if (MOD && !TEST) { const out = join(MOD, OBJECTS_ONLY[rel]); if (existsSync(out)) die(`${OBJECTS_ONLY[rel]} exists already`); mkdirSync(dirname(out), { recursive: true });
        writeFileSync(out, '\uFEFF# PM & Tech Rehaul AI rework: the changed objects of ' + rel + ', REPLACEd from the live vanilla text at build time (emit_ai_rework.mjs)\n' + body + '\n'); }
      report.push(`  ${rel}: ${objs.length} object(s) -> ${OBJECTS_ONLY[rel]} as REPLACE blocks`); continue;
    }
    if (MOD && !TEST) { mkdirSync(dirname(join(MOD, rel)), { recursive: true }); writeFileSync(join(MOD, rel), '\uFEFF' + t); }
    report.push(`  ${rel}: ${own ? "the build's copy" : 'vanilla'} -> ${TEST ? 'checked' : 'written'}`);
  }
  console.log(`ai rework${TEST ? ' (test, nothing written)' : ''}: ${rules.length} rule(s) on ${files.length} file(s)\n  ${report.join('\n  ')}`);
}
