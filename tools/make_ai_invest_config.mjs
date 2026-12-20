// THE AI-VALUE PASS (BALANCE_FRAMEWORK §10.169, ruled 2026-12-20; first use 1.2.d15).
//
//   node tools/make_ai_invest_config.mjs --base config/mod_config.<book>.json --name 1.2.d15
//
// Writes config/mod_config.<name>.json and its tree twin (a verbatim copy of the base's). The LAST step of the book's chain; the factories'
// ladder and the merge hosts' rule come from make_book12 (--ai-ladder, --merge-ai-own), where L31 checks them. Two things here:
//   1. `raw_ai_values` (emit_raw_ai_values.mjs): plantations, logging, rubber, fishing and oil 1000 -> RAW; the first rung of every mine but gold
//      (gold is exempt, §10.92.1) 1000 -> MINE0. Whaling, the later mine rungs, crop farms, ranches and vineyards keep vanilla's.
//   2. `ai_defines`: the PRIVATE investors' weight on predicted profit 1.5 -> 3 and their bonus for industrial goods 4 -> 2. Both are the
//      AUTONOMOUS_INVESTMENT multipliers, so the government's own scoring does not move (F316 §2: the government drifts to army logistics
//      when its production scores fall).
// The values exist to make the AI follow profit (§10.92); they steer nothing. Nothing else moves but the records; prove it by field diff.
import { readFileSync, writeFileSync, copyFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';

const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const die = m => { console.error('make_ai_invest_config: ' + m); process.exit(1); };
const BASE = opt('--base', null), NAME = opt('--name', null), RAW = +opt('--raw', '2500'), MINE0 = +opt('--mine0', '500');
const PROFIT = +opt('--profit', '3'), INDUSTRIAL = +opt('--industrial', '2');
if (!BASE || !NAME) die('usage: --base <book> --name <1.2.dN> [--raw 2500] [--mine0 500] [--profit 3] [--industrial 2]');
for (const v of [RAW, MINE0]) if (!(Number.isInteger(v) && v > 0)) die('--raw and --mine0 are integers > 0');
for (const v of [PROFIT, INDUSTRIAL]) if (!(v > 0)) die('--profit and --industrial are > 0');
const raw = readFileSync(BASE, 'utf8').replace(/^\uFEFF/, ''), j = JSON.parse(raw);
if (j.raw_ai_values) die(`${BASE} already carries raw_ai_values`);
const GAME = process.env.VIC3_GAME || 'C:/Program Files (x86)/Steam/steamapps/common/Victoria 3/game';

// the plantations are the game's own list, so a patch that adds one stops here
const plant = [...readFileSync(GAME + '/common/buildings/04_plantations.txt', 'utf8').matchAll(/^(building_\w+_plantation)\s*=\s*\{/gm)].map(m => m[1]);
if (plant.length !== 9) die(`${plant.length} plantations in the game, 9 expected - rule the new one`);
const up = [...plant, 'building_logging_camp', 'building_rubber_plantation'], down = [];
for (const i of j.industries) {                                // L27: deposits only, disabled skipped
  if (i.disabled || !i.deposit) continue;
  const rungs = i.tiers.filter(t => !t.method_of);
  if (/fishing|oil/.test(i.id)) up.push(...rungs.map(t => t.key));
  else if (/mine/.test(i.id) && !/gold/.test(i.id)) { const t = rungs.filter(x => x.era === 0); if (t.length !== 1) die(`${i.id}: ${t.length} first rungs`); down.push(t[0].key); }
}
if (down.length !== 5) die(`${down.length} first-rung mines, 5 expected: ${down.join(', ')}`);
if (up.length !== 16) die(`${up.length} raised buildings, 16 expected (9 plantations, logging, rubber, 3 fishing, 2 oil): ${up.join(', ')}`);
j.raw_ai_values = Object.fromEntries([...up.map(k => [k, { value: RAW, vanilla: 1000 }]), ...down.map(k => [k, { value: MINE0, vanilla: 1000 }])]);

const DEF = { PRODUCTION_BUILDING_AUTONOMOUS_INVESTMENT_PROFIT_FACTOR_MULT: [1.5, PROFIT], PRODUCTION_BUILDING_AUTONOMOUS_INVESTMENT_INDUSTRIAL_GOODS_FACTOR_MULT: [4, INDUSTRIAL] };
const defs = readFileSync(GAME + '/common/defines/00_ai.txt', 'utf8');
for (const [k, [van, v]] of Object.entries(DEF)) {
  const m = new RegExp(`^\\s*${k}\\s*=\\s*([0-9.]+)`, 'm').exec(defs);
  if (!m || +m[1] !== van) die(`${k}: the game has ${m ? m[1] : 'none'}, ruled against ${van}`);
  if (k in j.ai_defines) die(`${BASE} already sets ${k}`);
  j.ai_defines[k] = v;
}
j._debug_version = NAME;
j._ai_invest_variant = {
  ruled: 'the user, 2026-12-20 (BALANCE_FRAMEWORK §10.169): "Yes, build 1.2.d15 and launch the ten runs", on the table of AI values and the two investor settings',
  why: 'misplaced capital (§10.92): 29.9% of the century\'s new capital on 1.2.d13; a building\'s score adds its output value and an industrial-goods bonus to its predicted profit per worker and hardly counts its cost, so slow-paying factories outscore fast-paying raw goods',
  base: { file: BASE.replace(/\\/g, '/'), sha256: createHash('sha256').update(raw, 'utf8').digest('hex'), debug_version: JSON.parse(raw)._debug_version ?? null },
  generated: new Date().toISOString(),
  command: `node tools/make_ai_invest_config.mjs ${args.join(' ').replace(/\\/g, '/')}`,
};
const out = `config/mod_config.${NAME}.json`;
if (existsSync(out)) die(`${out} exists - a named book is a record, make a new name`);
const twinIn = BASE.replace(/mod_config\.(.+)\.json$/, 'tech_tree_options.$1.json'), twinOut = `config/tech_tree_options.${NAME}.json`;
if (!existsSync(twinIn)) die(`no tree twin ${twinIn} (landmine L20)`);
writeFileSync(out, JSON.stringify(j)); copyFileSync(twinIn, twinOut);
console.log(`wrote ${out} + ${twinOut}\n  raised to ${RAW}: ${up.join(', ')}\n  lowered to ${MINE0}: ${down.join(', ')}\n  ${Object.entries(DEF).map(([k, [a, b]]) => `${k} ${a} -> ${b}`).join('\n  ')}`);
