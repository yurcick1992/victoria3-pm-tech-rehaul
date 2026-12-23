#!/usr/bin/env node
// tools/make_arcades_config.mjs — a book whose urban-centre arcades burn 1 coal in place of vanilla's 1 electricity (BALANCE_FRAMEWORK §10.173,
// first book 1.2.d17.1): the electric streetlights of the same building make electricity, a local good, so a local shortage fed itself. Same
// base value (£30); glass, steel, copper, the services and the staff are vanilla's / the book's. Writes `pm_goods.pm_arcades` (the build then drops
// the method's `required_input_goods = electricity`) and the record `_arcades_variant`. The book's tree twin is copied unchanged.
//   node tools/make_arcades_config.mjs --base config/mod_config.<book>.json --name <new name> [--ruling "…"]
import { readFileSync, writeFileSync, existsSync, copyFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, dirname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
const REPO = join(dirname(fileURLToPath(import.meta.url)), '..'), args = process.argv.slice(2);
const GAME = process.env.VIC3_GAME || 'C:/Program Files (x86)/Steam/steamapps/common/Victoria 3/game';
const FLAGS = ['--base', '--name', '--ruling'];
for (const a of args) if (a.startsWith('--') && !FLAGS.includes(a)) throw new Error(`unknown flag ${a}`);
const opt = k => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : undefined; };
const base = opt('--base'), name = opt('--name');
if (!base || !name) throw new Error('usage: --base <book> --name <name> [--ruling "…"]');
const sha = b => createHash('sha256').update(b).digest('hex');
const raw = readFileSync(join(REPO, base)), cfg = JSON.parse(raw.toString('utf8'));
if (!cfg.pm_goods?.pm_electric_streetlights?.out?.electricity) throw new Error(`${base}: its electric streetlights make no electricity, so its arcades feed no loop`);
if (cfg.pm_goods.pm_arcades) throw new Error(`${base} already carries a pm_goods override of pm_arcades`);
// the installed game's recipe must still be the one the ruling was made on, or the override would silently hide a patch
const txt = readFileSync(join(GAME, 'common/production_methods/06_urban_center.txt'), 'utf8').replace(/#.*/g, '');
const block = /^pm_arcades\s*=\s*\{([\s\S]*?)^\}/m.exec(txt)?.[1] || '';
const found = [...block.matchAll(/goods_(input|output)_(\w+)_add\s*=\s*([\d.]+)/g)].map(m => `${m[1]} ${m[2]} ${+m[3]}`).sort().join(', ');
const EXPECT = 'input copper 1, input electricity 1, input glass 2, input steel 1, output services 30';
if (found !== EXPECT) throw new Error(`vanilla's pm_arcades is now "${found}", the ruling was made on "${EXPECT}"`);
cfg.pm_goods.pm_arcades = { in: { glass: 2, steel: 1, copper: 1, coal: 1 }, out: { services: 30 } };
cfg._arcades_variant = { command: `node tools/make_arcades_config.mjs ${args.map(a => /[\s"{]/.test(a) ? `'${a}'` : a).join(' ')}`,
  base: { file: base, sha256: sha(raw), debug_version: cfg._debug_version || null }, ruling: opt('--ruling') || 'none: a test arm', generated: new Date().toISOString() };
cfg._debug_version = name;
const dst = join(REPO, 'config', `mod_config.${name}.json`), dstTwin = join(REPO, 'config', `tech_tree_options.${name}.json`);
if (existsSync(dst)) throw new Error(`${dst} exists - a named book is never overwritten (CLAUDE.md §4.4)`);
const twin = join(REPO, 'config', basename(base).replace(/^mod_config\./, 'tech_tree_options.'));
if (!existsSync(twin)) throw new Error(`no tree twin ${twin}`);
writeFileSync(dst, JSON.stringify(cfg)); copyFileSync(twin, dstTwin);
console.log(`${dst}: pm_arcades 1 electricity -> 1 coal; sha256 ${sha(readFileSync(dst)).slice(0, 20)}, twin ${sha(readFileSync(dstTwin)).slice(0, 20)}`);
