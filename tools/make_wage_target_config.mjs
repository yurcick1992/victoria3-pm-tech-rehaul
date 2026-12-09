// THE WAGE TARGET BY TIER (2026-12-09; the wage rework's lever D, ROADMAP "The wage rework: the plan"). Writes a book that is its base book
// plus the top-level key `pm_wage_target`: every main method of the seventeen manufacturing industries (lib_industries.mjs, merged rungs and
// crafts included) gets `building_minimum_wage_mult` = the value given for its rung's tier, emitted by build.ps1 as an `unscaled` building
// modifier - vanilla's "Building Wage Target" ("a bonus or penalty to what is considered an acceptable wage for a building to pay to its
// employees. Increasing this will result in higher average wages over time"). A modern rung targets a higher wage than an older one, so it can
// draw workers from older plants where labour is short: the in-type productivity premium the tier split cuts (each rung is its own building
// type), carried across rungs. A tier value of 0 writes nothing for that tier. Nothing else in the book moves; the record
// `_wage_target_variant` holds the command. A recipe probe may continue a parent's save under such a book (recipe_probe_diff.mjs allows
// pm_wage_target).
//   node tools/make_wage_target_config.mjs --base config/mod_config.<book>.json --name <new name> --by-tier t0,t1,t2,t3
//   writes config/mod_config.<name>.json and copies the base's tree twin to config/tech_tree_options.<name>.json
import { readFileSync, writeFileSync, existsSync, copyFileSync } from 'node:fs';
import { join, dirname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { manufacturing } from './testbed/ledger/lib_industries.mjs';
const REPO = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = k => { const i = args.indexOf(k); if (i < 0) return null; const v = args[i + 1]; if (v == null || v.startsWith('--')) throw new Error(`${k} needs a value`); return v; };
for (const a of args) if (a.startsWith('--') && !['--base', '--name', '--by-tier'].includes(a)) throw new Error(`unknown flag ${a}`);
const base = opt('--base'), name = opt('--name'), byTier = (opt('--by-tier') || '').split(',').map(Number);
if (!base || !name || byTier.length !== 4 || byTier.some(v => !Number.isFinite(v))) throw new Error('usage: --base <book> --name <name> --by-tier t0,t1,t2,t3');
const cfg = JSON.parse(readFileSync(join(REPO, base), 'utf8').replace(/^﻿/, ''));
if (cfg.pm_wage_target) throw new Error(`${base} already carries pm_wage_target - build from a book without it`);
const out = {}; const perTier = [0, 0, 0, 0];
const { kept, skipped } = manufacturing(cfg);
for (const [, ind] of kept) for (const t of ind.tiers || []) {
  if (!t.pm_key || !Number.isInteger(t.era) || t.era < 0 || t.era > 3) throw new Error(`${ind.id}: a rung without pm_key or a tier 0-3 (${t.key})`);
  const v = byTier[t.era]; if (v === 0) continue; out[t.pm_key] = v; perTier[t.era]++;
}
console.error(`skipped (not manufacturing): ${skipped.join(', ') || 'none'}`);
cfg.pm_wage_target = out;
cfg._wage_target_variant = { command: `node tools/make_wage_target_config.mjs --base ${base} --name ${name} --by-tier ${byTier.join(',')}`, base, by_tier: byTier,
  methods_per_tier: perTier, ruling: 'none: a probe book of the wage rework (ROADMAP, 2026-12-09)', at: new Date().toISOString() };
const dst = join(REPO, 'config', `mod_config.${name}.json`);
if (existsSync(dst)) throw new Error(`${dst} exists - a named book is a record, never overwritten (CLAUDE.md §4.4)`);
writeFileSync(dst, JSON.stringify(cfg));
const twinSrc = join(REPO, 'config', basename(base).replace(/^mod_config\./, 'tech_tree_options.'));
if (!existsSync(twinSrc)) throw new Error(`no tree twin ${twinSrc}`);
copyFileSync(twinSrc, join(REPO, 'config', `tech_tree_options.${name}.json`));
console.log(`${dst}: pm_wage_target on ${Object.keys(out).length} main methods (per tier ${perTier.join(' / ')}), by tier ${byTier.join(' / ')}`);
