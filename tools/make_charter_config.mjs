#!/usr/bin/env node
// tools/make_charter_config.mjs — a book with companies' additional industries listed highest rung first and the AI's charter refresh
// (BALANCE_FRAMEWORK §10.153; FINDINGS F342). Writes two fields the emitters read (emit_companies.mjs) and nothing else moves;
// `_charter_variant` records the command. The book's tree twin is copied unchanged.
//   node tools/make_charter_config.mjs --base config/mod_config.<book>.json --name <new name> [--order top_first] [--refresh-days 90] [--no-refresh] [--ruling "…"]
import { readFileSync, writeFileSync, existsSync, copyFileSync } from 'node:fs';
import { join, dirname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
const REPO = join(dirname(fileURLToPath(import.meta.url)), '..'), args = process.argv.slice(2);
const FLAGS = ['--base', '--name', '--order', '--refresh-days', '--no-refresh', '--ruling'];
for (const a of args) if (a.startsWith('--') && !FLAGS.includes(a)) throw new Error(`unknown flag ${a}`);
const opt = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : undefined; };
const base = opt('--base'), name = opt('--name');
if (!base || !name) throw new Error('usage: --base <book> --name <name> [--order top_first] [--refresh-days 90] [--no-refresh]');
const order = opt('--order') || 'top_first';
if (!['top_first', 'lowest_first'].includes(order)) throw new Error(`--order must be top_first or lowest_first (got ${order})`);
const noRefresh = args.includes('--no-refresh');
const days = Number(opt('--refresh-days') || 90);
if (!noRefresh && (!Number.isInteger(days) || days < 1 || days > 365)) throw new Error(`--refresh-days must be an integer 1-365 (got ${days})`);
const src = join(REPO, base);
const cfg = JSON.parse(readFileSync(src, 'utf8'));
if ('company_extension_order' in cfg || 'charter_refresh' in cfg) throw new Error(`${base} already carries company_extension_order or charter_refresh`);
cfg.company_extension_order = order;
if (!noRefresh) cfg.charter_refresh = { days, industries: 'manufacturing' };
cfg._charter_variant = { command: `node tools/make_charter_config.mjs ${args.map(a => /[\s"{]/.test(a) ? `'${a}'` : a).join(' ')}`, base, ruling: opt('--ruling') || 'none: a test arm', at: new Date().toISOString() };
if (cfg._debug_version) cfg._debug_version = name;
const dst = join(REPO, 'config', `mod_config.${name}.json`);
if (existsSync(dst)) throw new Error(`${dst} exists - a named book is never overwritten (CLAUDE.md §4.4)`);
const twin = join(REPO, 'config', basename(base).replace(/^mod_config\./, 'tech_tree_options.'));
if (!existsSync(twin)) throw new Error(`no tree twin ${twin}`);
writeFileSync(dst, JSON.stringify(cfg));
copyFileSync(twin, join(REPO, 'config', `tech_tree_options.${name}.json`));
console.log(`${dst}: company_extension_order ${order}; charter_refresh ${noRefresh ? 'none' : JSON.stringify(cfg.charter_refresh)}`);
