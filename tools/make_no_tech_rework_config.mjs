// A BOOK WITHOUT THE TECH REWORK (2026-12-18, BALANCE_FRAMEWORK §10.159; first use 1.2.d10 on 1.2.d8d.1).
//
//   node tools/make_no_tech_rework_config.mjs --base config/mod_config.1.2.d8d.1.json --name 1.2.d10
//
// Writes config/mod_config.<name>.json and its tree twin (a verbatim copy of the base's): the base with the tech rework removed, as the
// user ruled it (2026-12-18: "1.2.d9 [taken: the book is 1.2.d10] is the canon but with tech rework removed. The techs that grant new tiers stay ... but JEs go and
// deliberate research nerf goes"; the four open points answered the same day, §10.159):
//   - `research_events`        the research journal entries (§10.95, §10.97, §10.98, §10.129–§10.131), and with them the finish boost
//                              (its `finish_boost`), the entry-weight rule (§10.119 item 3, §10.127) and the research marks;
//   - `research_levers`        the innovation cut (x = 25, universities × 1/6; §10.96, §10.101.1): vanilla's innovation and universities;
//   - `ai_schooling`           the schools score and the leave-no-schools weight (§10.97 item 7): Kuromi's education-law AI stands alone;
//   - `tech_ai_weights`        the 1.13.11 weights of the technologies with an entry (§10.111.3): the installed game's (Kuromi's INJECTs
//                              still win on radio, telephone, steam turbine, mechanical tools and atmospheric engine);
//   - `tech_ai_weight_bespoke` shift work × 1.2 (§10.130, given in place of an entry): vanilla's;
//   - the flat research adds × 1/3 in `vanilla_value_overrides` (POLISH_1_0 Q1, §10.109.1): every override on an innovation key.
// Kept, as tiering: the tree (ERA_MOVES, PREREQ_ADDS, PREREQ_SWAPS, the three minted technologies at vanilla's flat 1, in the tree twin
// and lib_tier4_spec.mjs), every other override, the external AI and everything else. The provenance records of the removed blocks
// (`_research_*_variant`, `_tech_pass`, `_tech_ai_weights_variant`) stay as history; `_no_tech_rework_variant` says what went.
// Every block named above must be present in the base (a base without one is not the book this maker was ruled for: it throws).
// Nothing else moves but the records; prove it by field diff.
import { readFileSync, writeFileSync, copyFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';

const args = process.argv.slice(2);
const opt = k => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const die = m => { console.error('make_no_tech_rework_config: ' + m); process.exit(1); };
const BASE = opt('--base'), NAME = opt('--name');
if (!BASE || !NAME) die('usage: --base <book> --name <1.2.dN>');
const raw = readFileSync(BASE, 'utf8').replace(/^﻿/, '');
const j = JSON.parse(raw);

const BLOCKS = {
  research_events: 'the research journal entries, with the finish boost, the entry-weight rule and the research marks (§10.95, §10.97, §10.98, §10.119 item 3, §10.127, §10.129-§10.131)',
  research_levers: 'the innovation cut: x = 25, universities x 1/6 (§10.96, §10.101.1); vanilla innovation and universities',
  ai_schooling: 'the AI schooling levers (§10.97 item 7); Kuromi\'s education-law AI stands alone',
  tech_ai_weights: 'the 1.13.11 AI weights of technologies with an entry (§10.111.3); the installed game\'s weights, Kuromi\'s INJECTs where he sets one',
  tech_ai_weight_bespoke: 'shift work x 1.2 (§10.130, given in place of an entry); vanilla\'s weight',
};
const removed = [];
for (const [k, why] of Object.entries(BLOCKS)) {
  if (!(k in j)) die(`${BASE}: no ${k} - not the book this maker was ruled for`);
  removed.push({ key: k, why, was_sha256: createHash('sha256').update(JSON.stringify(j[k])).digest('hex').slice(0, 16) });
  delete j[k];
}
const VVO = j.vanilla_value_overrides || [];
const isResearchAdd = o => /^country_weekly_innovation_/.test(o.key);
const dropped = VVO.filter(isResearchAdd);
if (!dropped.length) die(`${BASE}: no flat research add in vanilla_value_overrides - not the book this maker was ruled for`);
for (const o of dropped) if (!(o.value < o.vanilla)) die(`${o.block}.${o.key}: ${o.value} is not a cut of vanilla's ${o.vanilla} - rule it before removing it`);
j.vanilla_value_overrides = VVO.filter(o => !isResearchAdd(o));
// a block of the rework read by another key would now dangle: refuse any remaining mention outside the records
for (const k of Object.keys(j)) if (!k.startsWith('_') && /research_events|research_levers|ai_schooling|tech_ai_weight/.test(JSON.stringify(j[k])))
  die(`${k} still names a removed block - rule it before building`);

const sha = createHash('sha256').update(raw, 'utf8').digest('hex');
j._debug_version = NAME;
j._no_tech_rework_variant = {
  ruled: 'the user, 2026-12-18 (BALANCE_FRAMEWORK §10.159): "1.2.d9 [taken: the book is 1.2.d10] is the canon but with tech rework removed. The techs that grant new tiers stay (and must have correct AI values), but JEs go and deliberate research nerf goes." The open points answered the same day: the five frozen weights vanilla 1.15.3\'s, the finish boost dropped, AI schooling dropped, shift work vanilla, the three minted technologies at vanilla\'s flat 1',
  base: { file: BASE.replace(/\\/g, '/'), sha256: sha, debug_version: JSON.parse(raw)._debug_version },
  removed,
  value_overrides_removed: dropped.map(o => `${o.file} ${o.block}.${o.key}: ${o.value} -> vanilla ${o.vanilla}`),
  kept: 'the tree (ERA_MOVES, PREREQ_ADDS, PREREQ_SWAPS, the minted spray_finishing / continuous_web_processing / catalytic_synthesis at ai_weight 1) in the tree twin and lib_tier4_spec.mjs; every other block',
  generated: new Date().toISOString(),
  command: `node tools/make_no_tech_rework_config.mjs --base ${BASE.replace(/\\/g, '/')} --name ${NAME}`,
};
const out = `config/mod_config.${NAME}.json`;
if (existsSync(out)) die(`${out} exists - a named book is a record, make a new name`);
writeFileSync(out, JSON.stringify(j));
const twinIn = BASE.replace(/mod_config\.(.+)\.json$/, 'tech_tree_options.$1.json'), twinOut = `config/tech_tree_options.${NAME}.json`;
if (!existsSync(twinIn)) die(`${twinIn}: the base's tree twin is missing`);
copyFileSync(twinIn, twinOut);
console.log(`${out}: ${BASE} without ${removed.map(r => r.key).join(', ')} and ${dropped.length} flat research add override(s); twin ${twinOut}`);
for (const o of j._no_tech_rework_variant.value_overrides_removed) console.log('  override removed: ' + o);
console.log('sha256 ' + createHash('sha256').update(readFileSync(out)).digest('hex'));
