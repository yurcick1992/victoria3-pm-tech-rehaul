// CHEAPER AUTOMATION, THE BOOK (2026-12-10, the automation rework, ROADMAP "The 1.2 work order" item 5): a base book plus `automation_inputs`
// (emit_automation_inputs.mjs). Nothing else moves; `_automation_inputs_variant` records the command.
//   node tools/make_automation_inputs_config.mjs --base config/mod_config.<book>.json --name <new name> [--mult 0.75] [--by-type '{"<type>":0.5}'] [--ruling "…"]
import { readFileSync, writeFileSync, existsSync, copyFileSync } from 'node:fs';
import { join, dirname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
const REPO = join(dirname(fileURLToPath(import.meta.url)), '..'), args = process.argv.slice(2);
const opt = k => { const i = args.indexOf(k); if (i < 0) return undefined; const v = args[i + 1]; if (v == null || v.startsWith('--')) throw new Error(`${k} needs a value`); return v; };
for (const a of args) if (a.startsWith('--') && !['--base', '--name', '--mult', '--by-type', '--ruling'].includes(a)) throw new Error(`unknown flag ${a}`);
const base = opt('--base'), name = opt('--name'), mult = opt('--mult'), byType = opt('--by-type');
if (!base || !name || (mult === undefined && !byType)) throw new Error('usage: --base <book> --name <name> --mult <m> and/or --by-type <json>');
const cfg = JSON.parse(readFileSync(join(REPO, base), 'utf8').replace(/^\uFEFF/, ''));
if (cfg.automation_inputs) throw new Error(`${base} already carries automation_inputs — build from a book without it`);
cfg.automation_inputs = { ...(mult !== undefined ? { mult: Number(mult) } : {}), ...(byType ? { by_type: JSON.parse(byType) } : {}) };
cfg._automation_inputs_variant = { command: `node tools/make_automation_inputs_config.mjs ${args.map(a => /[\s"{]/.test(a) ? `'${a}'` : a).join(' ')}`, base, ruling: opt('--ruling') || 'none: a test arm', at: new Date().toISOString() };
if (cfg._debug_version) cfg._debug_version = name;
const dst = join(REPO, 'config', `mod_config.${name}.json`); if (existsSync(dst)) throw new Error(`${dst} exists — a named book is a record, never overwritten (CLAUDE.md §4.4)`);
const twin = join(REPO, 'config', basename(base).replace(/^mod_config\./, 'tech_tree_options.')); if (!existsSync(twin)) throw new Error(`no tree twin ${twin}`);
writeFileSync(dst, JSON.stringify(cfg)); copyFileSync(twin, join(REPO, 'config', `tech_tree_options.${name}.json`));
console.log(`${dst}: ${JSON.stringify(cfg.automation_inputs)}`);
