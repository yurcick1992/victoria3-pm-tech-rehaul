#!/usr/bin/env node
// tools/make_ui_config.mjs — a book with the interface switches of mod 1.2.1 (BALANCE_FRAMEWORK §10.179). Writes `ui` and its record `_ui_variant`;
// nothing else moves but `_debug_version`. The tree twin is copied unchanged. Never overwrites a book.
//   node tools/make_ui_config.mjs --base config/mod_config.<book>.json --name <new name> [--company-pictograms] [--bonus-lines industry] [--method-controls] [--method-controls-selftest <TAG>] [--ruling "…"]
import { readFileSync, writeFileSync, existsSync, copyFileSync } from 'node:fs';
import { join, dirname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
const REPO = join(dirname(fileURLToPath(import.meta.url)), '..'), args = process.argv.slice(2);
const FLAGS = ['--base', '--name', '--company-pictograms', '--bonus-lines', '--method-controls', '--method-controls-selftest', '--ruling'];
for (const a of args) if (a.startsWith('--') && !FLAGS.includes(a)) throw new Error(`unknown flag ${a}`);
const opt = k => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : undefined; };
const base = opt('--base'), name = opt('--name');
if (!base || !name) throw new Error('usage: --base <book> --name <name> [--company-pictograms] [--bonus-lines industry]');
const ui = {};
if (args.includes('--company-pictograms')) ui.company_pictograms = true;
if (opt('--bonus-lines')) ui.bonus_lines = opt('--bonus-lines');
if (args.includes('--method-controls')) ui.method_controls = true;   // the one-button method controls (emit_method_controls.mjs, §10.180)
if (opt('--method-controls-selftest')) ui.method_controls_selftest = opt('--method-controls-selftest');   // a probe switch: a country tag
if (args.includes('--method-controls-probe')) ui.method_controls_probe = true;   // a probe switch: the probe of a loaded campaign
if (!Object.keys(ui).length) throw new Error('no switch given');
if (ui.bonus_lines && ui.bonus_lines !== 'industry') throw new Error(`--bonus-lines must be industry (got ${ui.bonus_lines})`);
const cfg = JSON.parse(readFileSync(join(REPO, base), 'utf8'));
cfg.ui = { ...(cfg.ui || {}), ...ui };
cfg._ui_variant = { command: `node tools/make_ui_config.mjs ${args.map(a => (/[\s"{]/.test(a) ? `'${a}'` : a)).join(' ')}`, base, ruling: opt('--ruling') || 'none: a test arm', at: new Date().toISOString() };
if (cfg._debug_version) cfg._debug_version = name;
const dst = join(REPO, 'config', `mod_config.${name}.json`), twinDst = join(REPO, 'config', `tech_tree_options.${name}.json`);
if (existsSync(dst) || existsSync(twinDst)) throw new Error(`${name} exists - a named book is never overwritten (CLAUDE.md §4.4)`);
const twin = join(REPO, 'config', basename(base).replace(/^mod_config\./, 'tech_tree_options.'));
if (!existsSync(twin)) throw new Error(`no tree twin ${twin}`);
writeFileSync(dst, JSON.stringify(cfg));
copyFileSync(twin, twinDst);
console.log(`${dst}: ui ${JSON.stringify(cfg.ui)}`);
