// THE LUXURY REWORK (BALANCE_FRAMEWORK §10.166, §10.167, ruled 2026-12-20; first use 1.2.d14 on 1.2.d13).
//
//   node tools/make_luxury_config.mjs --base config/mod_config.1.2.d13.json --name 1.2.d14
//
// Writes config/mod_config.<name>.json and its tree twin (a verbatim copy of the base's). Three things, read by emit_secondaries.mjs:
//   1. `craft_luxury`: each luxury craft's line in two steps. The PART step turns a share of the craft's output into the luxury good, one for
//      one (clothes and furniture ½, porcelain ⅓); the ALL step, behind one technology, turns all of it, what lies beyond the PART step
//      yielding SECOND (0.9) luxury units per unit given up. Inputs follow vanilla's own line per unit of the main good given up.
//   2. `merged_line_sizing`: the t2-3 textile and furniture lines sized on t2 (Elastics back in the game, Precision Tools back on t2).
//   3. the t1 glassworks' Ceramics at vanilla's 10 porcelain a level (today's line × 2.5, dye with it), through `secondary_goods_override`.
// Nothing else moves but the records; prove it by field diff.
import { readFileSync, writeFileSync, copyFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';

const args = process.argv.slice(2), opt = k => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const die = m => { console.error('make_luxury_config: ' + m); process.exit(1); };
const BASE = opt('--base'), NAME = opt('--name');
if (!BASE || !NAME) die('usage: --base <book> --name <1.2.dN>');
const GAME = process.env.VIC3_GAME || 'C:/Program Files (x86)/Steam/steamapps/common/Victoria 3/game';
const raw = readFileSync(BASE, 'utf8').replace(/^\uFEFF/, ''), j = JSON.parse(raw);
for (const k of ['craft_luxury', 'merged_line_sizing']) if (j[k]) die(`${BASE} already carries ${k}`);

const GATE = 'mechanized_workshops', SECOND = 0.9;
const LINES = [
  { industry: 'textile', line: 'pm_craftsman_sewing', lux: 'luxury_clothes', part: 1 / 2, name: 'Bespoke Tailoring' },
  { industry: 'furniture', line: 'pm_luxury_furniture', lux: 'luxury_furniture', part: 1 / 2, name: 'Master Cabinetmaking' },
  { industry: 'glass', line: 'pm_ceramics', lux: 'porcelain', part: 1 / 3, name: 'Porcelain Making' },
];
const src = readFileSync(GAME + '/common/production_methods/01_industry.txt', 'utf8').replace(/#[^\n]*/g, '');
const vanGoods = pm => { const m = new RegExp(`^${pm}\\s*=\\s*\\{([\\s\\S]*?)^\\}`, 'm').exec(src); if (!m) die(`${pm} is not in vanilla's 01_industry.txt`);
  return Object.fromEntries([...m[1].matchAll(/(goods_(?:input|output)_[a-z_]+_add)\s*=\s*(-?[0-9.]+)/g)].map(x => [x[1], +x[2]])); };
// a reduction rounds toward zero, so a full switch can never take a good below zero by rounding
const r2 = x => x < 0 ? -Math.floor(-x * 100 + 1e-9) / 100 : +x.toFixed(2);
const lines = {};
for (const L of LINES) {
  const ind = j.industries.find(i => i.id === L.industry), t = ind && ind.tiers.find(x => x.craft);
  if (!t) die(`${L.industry} has no craft rung in ${BASE}`);
  const main = `goods_output_${t.output_good}_add`, lux = `goods_output_${L.lux}_add`, v = vanGoods(L.line), Q = t.output_qty;
  if (!(v[main] < 0) || v[lux] !== -v[main]) die(`${L.line}: vanilla no longer exchanges ${t.output_good} one for one - rule the steps again`);
  const step = share => { const given = Q * share, o = {};
    for (const [k, q] of Object.entries(v)) o[k] = k === main ? r2(-given) : k === lux ? r2(Math.min(given, Q * L.part) + SECOND * Math.max(0, given - Q * L.part)) : r2(q / -v[main] * given);
    return o; };
  lines[t.key] = { line: L.line, part_share: +L.part.toFixed(4), part: step(L.part), all: step(1), name: L.name };
}
j.craft_luxury = { gate: GATE, second_exchange: SECOND, lines };
j.merged_line_sizing = { textile: 'lower', furniture: 'lower' };
const CER = 'pm_ceramics_glass_t1', t1 = j.industries.find(i => i.id === 'glass').tiers.find(t => t.era === 1);
if (t1.output_qty !== 40) die(`glass t1 makes ${t1.output_qty}, not 40 - the Ceramics override was ruled at vanilla's 10 of 40`);
j.secondary_goods_override = { ...j.secondary_goods_override, [CER]: { goods_input_dye_add: 4.2, goods_output_glass_add: -10, goods_output_porcelain_add: 10 } };

j._debug_version = NAME;
j._luxury_variant = {
  ruled: 'the user, 2026-12-20 (BALANCE_FRAMEWORK §10.166, §10.167): "Yes, build it as 1.2.d14 with the gate on all three."',
  base: { file: BASE.replace(/\\/g, '/'), sha256: createHash('sha256').update(raw, 'utf8').digest('hex'), debug_version: JSON.parse(raw)._debug_version },
  generated: new Date().toISOString(),
  command: `node tools/make_luxury_config.mjs --base ${BASE.replace(/\\/g, '/')} --name ${NAME}`,
};
const out = `config/mod_config.${NAME}.json`;
if (existsSync(out)) die(`${out} exists - a named book is a record, make a new name`);
const twinIn = BASE.replace(/mod_config\.(.+)\.json$/, 'tech_tree_options.$1.json'), twinOut = `config/tech_tree_options.${NAME}.json`;
if (!existsSync(twinIn)) die(`${twinIn}: the base's tree twin is missing`);
writeFileSync(out, JSON.stringify(j)); copyFileSync(twinIn, twinOut);
for (const [k, l] of Object.entries(lines)) console.log(k, l.line, '\n  part', JSON.stringify(l.part), '\n  all ', JSON.stringify(l.all));
console.log(`${out}; twin ${twinOut}; sha256 ` + createHash('sha256').update(readFileSync(out)).digest('hex'));
