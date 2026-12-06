// A FIX BOOK OF A RELEASE LINE (the user, 2026-12-06: mod 1.1.3 = the 1.1 book + the game 1.15.3 compatch + a shipyard fix; its debug books
// are numbered 1.1.3.dN). One step laid over a base book, recorded so the book regenerates from the base and this command:
//
//   node tools/make_fix_config.mjs --base config/mod_config.g1153-canon-bz-dcu-ra-il-aw.json --name 1.1.3.d1
//        [--shipyard-ai 3000] [--pm-ai-value pm_industrial_port=20000,pm_modern_port=50000]
//
// Writes config/mod_config.<name>.json and copies the base's tree twin to config/tech_tree_options.<name>.json (no fix touches the tree).
// The book records `_fix_variant` = { base (file, sha256), command, settings, why } and `_debug_version` = <name>.
//
//   --shipyard-ai <v>     the shipyard's AI base desire (vanilla `value = 1000` in building_shipyard's ai_value), as one more
//                         `vanilla_value_overrides` entry (emit_value_overrides asserts vanilla's 1000 at build time) — the same entry as
//                         make_book12.mjs --shipyard-ai (§10.141 on the 1.2 line). Throws if the base already overrides it.
//   --pm-ai-value <list>  `pm_ai_value` on vanilla methods, pm=value,... (build.ps1 transform 5: the value takes the place of the method
//                         AI's base value 1,000 in that method's score, F309). Throws if the base already weights a listed method.
//
// It changes nothing else; prove it with tools/book_diff.mjs against the base. Not for the 1.2 chain (make_book12.mjs has its own flags).
import { readFileSync, writeFileSync, existsSync, copyFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : d; };
const die = m => { console.error('make_fix_config: ' + m); process.exit(1); };
const FLAGS = ['--base', '--name', '--shipyard-ai', '--pm-ai-value'];
for (let i = 0; i < argv.length; i += 2) if (!FLAGS.includes(argv[i])) die(`unknown flag ${argv[i]} (known: ${FLAGS.join(' ')})`);
const BASE = opt('--base'), NAME = opt('--name');
if (!BASE || !NAME) die('usage: --base <book> --name <major.minor[.patch].dN> [--shipyard-ai <v>] [--pm-ai-value pm=v,...]');
if (!/^\d+\.\d+(\.\d+)?\.d\d+(\.\d+)?$/.test(NAME)) die(`--name ${NAME}: a debug version, major.minor[.patch].dN[.M]`);
const baseTree = BASE.replace('mod_config.', 'tech_tree_options.');
if (!existsSync(BASE) || !existsSync(baseTree)) die(`${BASE} or its tree twin ${baseTree} is missing`);
const sha = p => createHash('sha256').update(readFileSync(p)).digest('hex');
const j = JSON.parse(readFileSync(BASE, 'utf8').replace(/^﻿/, ''));
const settings = {};

const SHIPYARD_AI = +opt('--shipyard-ai', '0');
if (!(Number.isInteger(SHIPYARD_AI) && SHIPYARD_AI >= 0)) die('--shipyard-ai <an integer; 0 = vanilla>');
if (SHIPYARD_AI) {
  const e = { file: 'common/buildings/01_industry.txt', block: 'building_shipyard', key: 'value', vanilla: 1000, value: SHIPYARD_AI,
    why: `the shipyard's AI base desire ${SHIPYARD_AI}, ${NAME}'s shipyard fix (the user, 2026-12-06; FINDINGS F315, F325): shipyards are exempt, their AI value set to get them built (BALANCE_FRAMEWORK 10.92.1)` };
  const list = j.vanilla_value_overrides || [];
  if (list.some(x => x.file === e.file && x.block === e.block && x.key === e.key)) die('--shipyard-ai: the base already overrides building_shipyard.value');
  j.vanilla_value_overrides = [...list, e];
  settings.shipyard_ai = SHIPYARD_AI;
}

const PMV = opt('--pm-ai-value', '');
if (PMV) {
  const add = {};
  for (const kv of PMV.split(',')) {
    const m = /^(\w+)=(\d+)$/.exec(kv); if (!m || !(+m[2] > 0)) die(`--pm-ai-value: "${kv}" is not pm=<positive integer>`);
    add[m[1]] = +m[2];
  }
  j.pm_ai_value = j.pm_ai_value || {};
  for (const [pm, v] of Object.entries(add)) { if (pm in j.pm_ai_value) die(`--pm-ai-value: the base already weights ${pm}`); j.pm_ai_value[pm] = v; }
  settings.pm_ai_value = add;
}
if (!Object.keys(settings).length) die('nothing to do: give --shipyard-ai and/or --pm-ai-value');

j._debug_version = NAME;
j._fix_variant = { name: NAME, base: { file: BASE, sha256: sha(BASE), debug_version: JSON.parse(readFileSync(BASE, 'utf8').replace(/^﻿/, ''))._debug_version || null },
  generated: new Date().toISOString(), command: 'node tools/make_fix_config.mjs ' + argv.join(' '), settings,
  why: 'a release line\'s fix book: the base book unchanged but for these settings (the user, 2026-12-06: 1.1.3 = the 1.1 book + the 1.15.3 compatch + a shipyard fix)' };
const out = `config/mod_config.${NAME}.json`, outTree = `config/tech_tree_options.${NAME}.json`;
if (existsSync(out)) die(`${out} exists - a named book is the record of what was measured; give a new name`);
writeFileSync(out, JSON.stringify(j));
copyFileSync(baseTree, outTree);
console.log(`${out} + ${outTree} (from ${BASE}): ${JSON.stringify(settings)}`);
console.log(`sha256 ${sha(out).slice(0, 20)}`);
