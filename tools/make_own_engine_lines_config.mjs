#!/usr/bin/env node
// tools/make_own_engine_lines_config.mjs — a book whose engine works' own power lines (water-tube boiler, rotary valve engine, assembly lines)
// keep vanilla's tools instead of buying engines (FINDINGS F370: the AI forecasts about double revenue for a works that consumes its own
// product). Every other industry's power lines still buy engines (§10.116 ruling 8). Writes one field, `power_lines_tools_in`, which
// emit_secondaries.mjs reads; `_own_engine_lines_variant` records the command. The book's tree twin is copied unchanged.
//   node tools/make_own_engine_lines_config.mjs --base config/mod_config.<book>.json --name <new name> [--ruling "…"]
import { readFileSync, writeFileSync, existsSync, copyFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, dirname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
const REPO = join(dirname(fileURLToPath(import.meta.url)), '..'), args = process.argv.slice(2);
const FLAGS = ['--base', '--name', '--ruling'];
for (const a of args) if (a.startsWith('--') && !FLAGS.includes(a)) throw new Error(`unknown flag ${a}`);
const opt = k => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : undefined; };
const base = opt('--base'), name = opt('--name');
if (!base || !name) throw new Error('usage: --base <book> --name <name> [--ruling "…"]');
const src = join(REPO, base), raw = readFileSync(src), cfg = JSON.parse(raw.toString('utf8'));
if (!cfg.power_lines_engines) throw new Error(`${base} has no power_lines_engines: its power lines already cost tools`);
if ('power_lines_tools_in' in cfg) throw new Error(`${base} already carries power_lines_tools_in`);
// the industries whose OWN output good is engines: the only ones whose power line would consume what the works makes
const own = cfg.industries.filter(v => !v.disabled && [v.output_good, ...(v.tiers || []).map(t => t.output_good)].includes('engines')).map(v => v.id);
if (!own.length) throw new Error('no industry of the book makes engines');
cfg.power_lines_tools_in = own;
cfg._own_engine_lines_variant = { command: `node tools/make_own_engine_lines_config.mjs ${args.map(a => /[\s"{]/.test(a) ? `'${a}'` : a).join(' ')}`,
  base: { file: base, sha256: createHash('sha256').update(raw).digest('hex'), debug_version: cfg._debug_version || null }, ruling: opt('--ruling') || 'none: a test arm', generated: new Date().toISOString() };
cfg._debug_version = name;
const dst = join(REPO, 'config', `mod_config.${name}.json`);
if (existsSync(dst)) throw new Error(`${dst} exists - a named book is never overwritten (CLAUDE.md §4.4)`);
const twin = join(REPO, 'config', basename(base).replace(/^mod_config\./, 'tech_tree_options.'));
if (!existsSync(twin)) throw new Error(`no tree twin ${twin}`);
writeFileSync(dst, JSON.stringify(cfg));
copyFileSync(twin, join(REPO, 'config', `tech_tree_options.${name}.json`));
console.log(`${dst}: power_lines_tools_in ${JSON.stringify(own)}; sha256 ${createHash('sha256').update(readFileSync(dst)).digest('hex').slice(0, 20)}`);
