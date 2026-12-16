// A BOOK WITH THE AI REWORK (2026-12-16; the Kuromi-ish recreation, books 1.2.d9*): the base book + `ai_rework` (tools/emit_ai_rework.mjs)
// + the rework's AI defines and subsidy stances. Every number is recorded with how it was reached (vanilla's sibling values or our own
// measurements); none is taken from Kuromi's files (the user, 2026-12-16: his files are never a source; his README is read for intents only).
//
//   node tools/make_ai_rework_config.mjs --base config/mod_config.1.2.d8.json --name 1.2.d9a [--rules all|id,id,...] [--drop id,id,...]
//        [--no-defines] [--no-subsidies] [--set key=value,...]
// --rules all (default) switches on every rule the modules define; --drop removes some; --set overrides a param or an AI define by name.
import { readFileSync, writeFileSync, copyFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { allRules } from './ai_rework_rules/index.mjs';

const args = process.argv.slice(2);
const opt = (k, d = null) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const die = m => { console.error('make_ai_rework_config: ' + m); process.exit(1); };
const BASE = opt('--base'), NAME = opt('--name');
if (!BASE || !NAME) die('usage: --base <book> --name <1.2.d9x> [--rules all|ids] [--drop ids] [--no-defines] [--no-subsidies] [--set k=v,...]');

// the econ rules' numbers, each with its derivation
const PARAMS = {
  con_income_cap: { v: 500, how: 'vanilla caps the income term at 200 points = £1M a week of income; in the canon 1.2.d8 (round 3, run 1) Britain passes £1M a week by about 1870 and the leading economy has about £2.5M a week in 1906: the cap is set where it binds at the 1906 leader\'s income (2.5M / 5,000 = 500)' },
  con_before_urban_planning: { v: 0.72, how: 'F53: a construction point costs £1,000 on wooden buildings and £720 on iron frames (urban_planning): the same money buys 720/1000 of the points' },
  con_before_steel_frame: { v: 0.75, how: 'F53: £720 a point on iron frames, £540 on steel frames (steel_frame_buildings): 540/720' },
};
const DEFINES = {
  PRODUCTION_METHOD_STICKINESS_UPGRADE: { v: 1, how: 'no stickiness on an upgrade (vanilla 0.95): a small relative gain (barracks) never overcame it; 1 = none' },
  PRODUCTION_METHOD_INCREASE_OUTPUT_PENALTY_FACTOR: { v: 0.99, how: 'vanilla 0.01 all but forbids a method that creates a shortage, which also stops the AI creating demand for a good not yet on its market; under our profit-following method AI (§10.138) the input\'s price already enters the profit, so the penalty is redundant: 0.99, the nearest to none the engine accepts (the define must lie in [0, 1); 1 was rejected at load, L33, 2026-12-16)' },
  PRODUCTION_METHOD_REDUCE_OUTPUT_PENALTY_FACTOR: { v: 5, how: 'vanilla 10 makes administrations fall back to the paper-less method to end a paper shortage; set to the building-level sibling PRODUCTION_BUILDING_REDUCE_SHORTAGE_MULT (5)' },
  PRODUCTION_BUILDING_FAVORED_GOODS_FACTOR: { v: 0.25, how: 'vanilla 0.5 over-weights the high-throughput goods the AI "wants" (steel, engines) in construction; set to its siblings PRODUCTION_BUILDING_WANTED_INDUSTRIAL/MILITARY_GOODS_FACTOR (0.25)' },
  PRODUCTION_BUILDING_OUTPUT_HIGH_PRICE_WANTS_HIGH_SUPPLY_FACTOR: { v: 1.5, how: 'a wanted good priced 25%+ above base should pull government construction harder than vanilla\'s 0.75: doubled, an econ lever to read in the probes' },
  GOVERNMENT_BUILDING_STATE_POP_CONSTRUCTION_SECTOR_IMPORTANCE_MULT: { v: 1, how: 'the engine\'s x1.5 for a first construction sector in any state of 250k people is replaced by the rule bld_construction_sector_iron (the same x1.5, only where the state can mine iron): 1 = off' },
};
const SUBSIDIES = { building_power_plant: 'wants_to_have', building_railway: 'wants_to_have', building_port: 'wants_to_have' };
const SUBSIDIES_HOW = 'infrastructure subsidies from must_have to wants_to_have (an intent of the README): the AI subsidises them while its budget allows, not before everything else; the dams stay must_have (§10.111.2)';

for (const kv of (opt('--set') || '').split(',').filter(Boolean)) { const [k, v] = kv.split('='); const t = PARAMS[k] || DEFINES[k]; if (!t) die(`--set ${k}: not a param or define of the rework`); t.v = +v; t.how = `set on the command line (${v}); was: ${t.how}`; }

const raw = readFileSync(BASE, 'utf8').replace(/^﻿/, ''); const j = JSON.parse(raw);
if (j.external_ai) die(`${BASE} carries an external AI: the rework is built on our own book only`);
if (j.ai_rework) die(`${BASE} already has ai_rework`);
const P = Object.fromEntries(Object.entries(PARAMS).map(([k, o]) => [k, o.v]));
const all = allRules(P);
let ids = (opt('--rules', 'all') === 'all') ? all.map(r => r.id) : opt('--rules').split(',');
const drop = (opt('--drop') || '').split(',').filter(Boolean);
for (const d of drop) if (!ids.includes(d)) die(`--drop ${d}: not among the rules`);
ids = ids.filter(id => !drop.includes(id));
for (const id of ids) if (!all.some(r => r.id === id)) die(`no rule ${id}`);
// only the params the chosen rules read (emit_ai_rework throws on a param no chosen rule reads): the modules build all their rules at
// once, so a param counts as read when a chosen rule's replacement text carries its marker
const chosen = new Set(ids), usedP = {};
const marker = k => `__P_${k}__`;
const marked = allRules(new Proxy({}, { get: (o, k) => typeof k === 'string' ? marker(k) : undefined }));
for (const r of marked.filter(r => chosen.has(r.id))) for (const k of Object.keys(PARAMS)) if (JSON.stringify(r.edits.map(e => typeof e.replace === 'string' ? e.replace : '')).includes(marker(k))) usedP[k] = PARAMS[k].v;
j.ai_rework = { rules: ids, params: usedP,
  _how: Object.fromEntries(Object.keys(usedP).map(k => [k, PARAMS[k].how])),
  _source: 'the intents of Kuromi\'s AI 8.0 README (read for intents only); every value from vanilla\'s sibling values or our measurements, never his files (the user, 2026-12-16)' };
const defs = [];
if (!args.includes('--no-defines')) for (const [k, o] of Object.entries(DEFINES)) { if (j.ai_defines?.[k] !== undefined) die(`the base already sets NAI.${k}`); j.ai_defines = { ...j.ai_defines, [k]: o.v }; defs.push(k); }
if (defs.length) j._ai_rework_defines = Object.fromEntries(defs.map(k => [k, DEFINES[k].how]));
const subs = [];
if (!args.includes('--no-subsidies')) for (const [k, v] of Object.entries(SUBSIDIES)) { if (j.building_subsidies?.[k] !== undefined) die(`the base already sets building_subsidies.${k}`); j.building_subsidies = { ...j.building_subsidies, [k]: v }; subs.push(k); }
j._debug_version = NAME;
j._ai_rework_variant = { base: { file: BASE.replace(/\\/g, '/'), sha256: createHash('sha256').update(raw, 'utf8').digest('hex'), debug_version: JSON.parse(raw)._debug_version },
  rules: ids.length, dropped: drop, defines: defs, subsidies: subs.length ? SUBSIDIES_HOW : null, generated: new Date().toISOString(),
  command: 'node tools/make_ai_rework_config.mjs ' + args.join(' ') };
const out = `config/mod_config.${NAME}.json`;
if (existsSync(out)) die(`${out} exists - a named book is a record, make a new name`);
writeFileSync(out, JSON.stringify(j));
copyFileSync(BASE.replace(/mod_config\.(.+)\.json$/, 'tech_tree_options.$1.json'), `config/tech_tree_options.${NAME}.json`);
console.log(`${out}: ${ids.length} rule(s), params ${JSON.stringify(usedP)}, defines ${defs.length}, subsidies ${subs.length}`);
console.log('sha256 ' + createHash('sha256').update(readFileSync(out)).digest('hex'));
