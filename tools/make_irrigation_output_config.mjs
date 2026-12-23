#!/usr/bin/env node
// tools/make_irrigation_output_config.mjs — a book with a ruled output on one irrigation method (BALANCE_FRAMEWORK §10.174, first book 1.2.d17.2:
// irrigated bananas 40 -> 55 fruit a level). Writes `agri_steps.irrigation.outputs`, which emit_agri_steps.mjs sets on the steam drive and the
// diesel step alike, and the record `_irrigation_output_variant`. Nothing else moves; the book's tree twin is copied unchanged.
//   node tools/make_irrigation_output_config.mjs --base config/mod_config.<book>.json --name <new name>
//        --method automatic_irrigation_building_banana_plantation --good fruit --to 55 [--ruling "…"]
import { readFileSync, writeFileSync, existsSync, copyFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, dirname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
const REPO = join(dirname(fileURLToPath(import.meta.url)), '..'), args = process.argv.slice(2);
const GAME = process.env.VIC3_GAME || 'C:/Program Files (x86)/Steam/steamapps/common/Victoria 3/game';
const FLAGS = ['--base', '--name', '--method', '--good', '--to', '--ruling'];
for (const a of args) if (a.startsWith('--') && !FLAGS.includes(a)) throw new Error(`unknown flag ${a}`);
const opt = k => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : undefined; };
const base = opt('--base'), name = opt('--name'), method = opt('--method'), good = opt('--good'), to = +opt('--to');
if (!base || !name || !method || !good || !(to > 0)) throw new Error('usage: --base <book> --name <name> --method <key> --good <good> --to <n> [--ruling "…"]');
const sha = b => createHash('sha256').update(b).digest('hex');
const raw = readFileSync(join(REPO, base)), cfg = JSON.parse(raw.toString('utf8'));
const I = cfg.agri_steps?.irrigation;
if (!I?.methods?.includes(method)) throw new Error(`${base}: ${method} is not one of its irrigation methods`);
if (I.outputs?.[method]) throw new Error(`${base} already carries an output for ${method}`);
if (cfg.pm_goods?.[method]) throw new Error(`${base} already overrides ${method} through pm_goods`);
// vanilla's own figure, recorded so that the emitter throws if a patch moves it
const dir = join(GAME, 'common/production_methods'); let vanilla = null;
for (const f of readdirSync(dir).filter(f => f.endsWith('.txt'))) {
  const block = new RegExp(`^${method}\\s*=\\s*\\{([\\s\\S]*?)^\\}`, 'm').exec(readFileSync(join(dir, f), 'utf8').replace(/#.*/g, ''))?.[1];
  if (block) vanilla = +new RegExp(`goods_output_${good}_add\\s*=\\s*([\\d.]+)`).exec(block)?.[1];
}
if (!(vanilla > 0)) throw new Error(`vanilla's ${method} makes no ${good}`);
I.outputs = { ...(I.outputs || {}), [method]: { good, vanilla, to } };
cfg._irrigation_output_variant = { command: `node tools/make_irrigation_output_config.mjs ${args.map(a => /[\s"{]/.test(a) ? `'${a}'` : a).join(' ')}`,
  base: { file: base, sha256: sha(raw), debug_version: cfg._debug_version || null }, ruling: opt('--ruling') || 'none: a test arm', generated: new Date().toISOString() };
cfg._debug_version = name;
const dst = join(REPO, 'config', `mod_config.${name}.json`), dstTwin = join(REPO, 'config', `tech_tree_options.${name}.json`);
if (existsSync(dst)) throw new Error(`${dst} exists - a named book is never overwritten (CLAUDE.md §4.4)`);
const twin = join(REPO, 'config', basename(base).replace(/^mod_config\./, 'tech_tree_options.'));
if (!existsSync(twin)) throw new Error(`no tree twin ${twin}`);
writeFileSync(dst, JSON.stringify(cfg)); copyFileSync(twin, dstTwin);
console.log(`${dst}: ${method} ${good} ${vanilla} -> ${to}; sha256 ${sha(readFileSync(dst)).slice(0, 20)}, twin ${sha(readFileSync(dstTwin)).slice(0, 20)}`);
