// A BOOK THAT IS AN EXTERNAL-AI BOOK MINUS ONE GROUP OF THE EXTERNAL MOD'S FILES (2026-12-16; first use the Kuromi* ablation books
// 1.2.d8d-x1 ... x6, the Kuromi-ish recreation arc: which group of Kuromi's AI 8.0 carries Kuromi*'s growth).
//
//   node tools/make_external_ablation_config.mjs --base config/mod_config.1.2.d8d.json --name 1.2.d8d-x2 --group strategy_default
//
// Diagnostic books only: never canonised, never shipped (Kuromi has not allowed his work in anything published, BACKLOG D). Writes
// config/mod_config.<name>.json and the tree twin (a verbatim copy of the base's twin). The book is the base with `external_ai.exclude`
// set to the group's path prefixes (emit_external_ai.mjs drops those files from the merge and prints them) and, where the group holds a
// vanilla-path file the book declares reference counts for (`external_ai.ref_counts`), that entry removed (vanilla's own file and counts
// then apply). Nothing else moves but the records; prove it by field diff.
import { readFileSync, writeFileSync, copyFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';

const args = process.argv.slice(2);
const opt = k => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const die = m => { console.error('make_external_ablation_config: ' + m); process.exit(1); };
const BASE = opt('--base'), NAME = opt('--name'), ONLY = opt('--only'); let GROUP = opt('--group');
// --only <file group> (2026-12-17, round 3 of the arc): the inverse arm - every OTHER file group dropped, so the book is the base's own
//   content plus that one group of the external mod (its scripted triggers and script values stay, as always)
// The groups of Kuromi's AI 8.0 (his README's sections, by the file each lives in). His scripted triggers and script values are helpers
// that other files call; they stay in every arm (inert when nothing calls them).
const GROUPS = {
  defines: { why: 'his AI defines (NAI: method scoring, construction spending, innovation and institution thresholds, military ...)', prefixes: ['common/defines/'] },
  strategy_default: { why: 'his default strategy (wanted construction, goods stances, military and navy size, supply ships, region stances ...)', prefixes: ['common/ai_strategies/00_default_strategy.txt'] },
  strategy_admin: { why: 'his economic (administrative) strategies (building weights, spending priorities, the university score, strategy weights by literacy ...)', prefixes: ['common/ai_strategies/kai_admin_strategies.txt'] },
  politics_laws: { why: 'his political strategies, the laws\' AI weights and the election-rigging event', prefixes: ['common/ai_strategies/kai_political_strategies.txt', 'common/laws/', 'events/'] },
  diplomacy: { why: 'his diplomatic strategies, knowledge sharing and the two treaty articles\' AI', prefixes: ['common/ai_strategies/kai_diplomatic_strategies.txt', 'common/diplomatic_actions/', 'common/treaty_articles/'] },
  // families of his AI DEFINES (round 2, after x1 = Kuromi* without his defines fell to the canon's level at 1886): his define lines whose key
  //   starts with a prefix are removed (emit_external_ai.mjs, external_ai.exclude_define_prefixes; the values are never read)
  def_method: { why: 'his method-AI defines (NAI.PRODUCTION_METHOD_*)', definePrefixes: ['NAI.PRODUCTION_METHOD_'] },
  def_building: { why: 'his building-evaluation defines (NAI.PRODUCTION_BUILDING_*, NAI.GOVERNMENT_BUILDING_*)', definePrefixes: ['NAI.PRODUCTION_BUILDING_', 'NAI.GOVERNMENT_BUILDING_'] },
  def_spending: { why: 'his spending, innovation, institution and tax defines (NAI.MONEY_SPENDING_*, NAI.MAX_INSTITUTION_*, NAI.INSTITUTION_*, NAI.CONSUMPTION_TAX*)', definePrefixes: ['NAI.MONEY_SPENDING_', 'NAI.MAX_INSTITUTION_', 'NAI.INSTITUTION_', 'NAI.CONSUMPTION_TAX'] },
  def_abc: { why: 'the three define families above together (method AI, building evaluation, spending/innovation/institutions/taxes)', definePrefixes: ['NAI.PRODUCTION_METHOD_', 'NAI.PRODUCTION_BUILDING_', 'NAI.GOVERNMENT_BUILDING_', 'NAI.MONEY_SPENDING_', 'NAI.MAX_INSTITUTION_', 'NAI.INSTITUTION_', 'NAI.CONSUMPTION_TAX'] },
  rest: { why: 'the rest: the buildings\' AI (university, construction sector, statue), the technologies\' AI weights, mobilization options, the naval-invasion modifier\'s AI value, the Meiji buttons', prefixes: ['common/buildings/', 'common/technology/', 'common/mobilization_options/', 'common/modifier_type_definitions/', 'common/scripted_buttons/'] },
};
const FILE_GROUPS = ['defines', 'strategy_default', 'strategy_admin', 'politics_laws', 'diplomacy', 'rest'];
if (ONLY) {
  if (GROUP) die('--group and --only exclude each other');
  const keep = ONLY.split(',');   // one file group, or a comma list of them (keep a pair, F348)
  for (const k of keep) if (!FILE_GROUPS.includes(k)) die(`--only takes file groups (a comma list): ${FILE_GROUPS.join('|')}`);
  GROUP = 'only_' + keep.join('+');
  GROUPS[GROUP] = { why: `everything of the external mod but ${keep.map(k => GROUPS[k].why).join(' and ')}`, prefixes: FILE_GROUPS.filter(k => !keep.includes(k)).flatMap(k => GROUPS[k].prefixes) };
}
if (!BASE || !NAME || !GROUPS[GROUP]) die(`usage: --base <book> --name <1.2.dNx-xK> --group ${Object.keys(GROUPS).join('|')}`);
const raw = readFileSync(BASE, 'utf8').replace(/^﻿/, '');
const j = JSON.parse(raw);
if (!j.external_ai) die(`${BASE}: no external_ai - nothing to ablate`);
if (j.external_ai.exclude?.length || j.external_ai.exclude_define_prefixes?.length) die(`${BASE}: already an ablation book`);
const g = GROUPS[GROUP]; g.prefixes ||= [];
j.external_ai = { ...j.external_ai, ...(g.prefixes.length ? { exclude: g.prefixes } : {}), ...(g.definePrefixes ? { exclude_define_prefixes: g.definePrefixes } : {}) };
const droppedRefs = [];
for (const rel of Object.keys(j.external_ai.ref_counts || {})) if (g.prefixes.some(p => rel.startsWith(p))) { droppedRefs.push(rel); delete j.external_ai.ref_counts[rel]; }
if (j.external_ai.ref_counts && !Object.keys(j.external_ai.ref_counts).length) delete j.external_ai.ref_counts;
// the external AI's construction target lives in its default strategy: without that file the book's `ai_construction` takes the canon's
//   values back (vanilla's income term, the pool-size term at vanilla's £750 a point, §10.135), so the arm drops the whole target
const constructionReset = [];
if (g.prefixes.includes('common/ai_strategies/00_default_strategy.txt') && j.ai_construction) {
  if (j.ai_construction.income_term) { delete j.ai_construction.income_term; constructionReset.push('income_term removed (vanilla: minus 7,500, over 750)'); }
  delete j.ai_construction._external_why;
  if (j.ai_construction.pool_size_term && j.ai_construction.pool_size_term.per_point !== 750) { j.ai_construction.pool_size_term = { ...j.ai_construction.pool_size_term, per_point: 750 }; constructionReset.push('pool_size_term.per_point 750 (the canon\'s)'); }
}
const sha = createHash('sha256').update(raw, 'utf8').digest('hex');
j._debug_version = NAME;
j._external_ablation_variant = { base: { file: BASE.replace(/\\/g, '/'), sha256: sha, debug_version: JSON.parse(raw)._debug_version },
  group: GROUP, excluded: g.prefixes, excluded_define_prefixes: g.definePrefixes || [], ref_counts_dropped: droppedRefs, construction_reset: constructionReset, generated: new Date().toISOString(),
  command: `node tools/make_external_ablation_config.mjs --base ${BASE.replace(/\\/g, '/')} --name ${NAME} ${ONLY ? '--only ' + ONLY : '--group ' + GROUP}`,
  why: `diagnostic: the base minus ${g.why}; which group of the external AI carries its growth (never shipped)` };
const out = `config/mod_config.${NAME}.json`;
if (existsSync(out)) die(`${out} exists - a named book is a record, make a new name`);
writeFileSync(out, JSON.stringify(j));
const twinIn = BASE.replace(/mod_config\.(.+)\.json$/, 'tech_tree_options.$1.json'), twinOut = `config/tech_tree_options.${NAME}.json`;
if (!existsSync(twinIn)) die(`${twinIn}: the base's tree twin is missing`);
copyFileSync(twinIn, twinOut);
console.log(`${out}: ${BASE} minus ${GROUP} (${g.prefixes.join(', ')}); ref_counts dropped: ${droppedRefs.join(', ') || 'none'}; twin ${twinOut}`);
console.log('sha256 ' + createHash('sha256').update(readFileSync(out)).digest('hex'));
