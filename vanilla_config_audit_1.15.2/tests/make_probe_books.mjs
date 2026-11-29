// Make the audit's phase-A probe books: the canon 1.2.d5.1 with only ai_defines changed (recipe-and-AI probes, BALANCE_FRAMEWORK 10.118.3).
import { readFileSync, writeFileSync, copyFileSync } from 'node:fs';
const R = 'C:/claude-code/victoria 3 PM and tech rehaul/';
const nai = new Set([...readFileSync('C:/claude-code/vic3_game_1.15.2/game/common/defines/00_ai.txt', 'utf8').matchAll(/^\s*([A-Z][A-Z_0-9]*)\s*=/gm)].map(m => m[1]));
const base = JSON.parse(readFileSync(R + 'config/mod_config.1.2.d5.1.json', 'utf8').replace(/^\uFEFF/, ''));
const ARMS = {
  cbp: { why: 'T1a: construction scored on profit alone - every non-profit term of the production-building score at 0 (VANILLA_CONFIG_AUDIT #1)',
    d: { PRODUCTION_BUILDING_PRODUCED_VALUE_FACTOR: 0, PRODUCTION_BUILDING_OUTPUT_WANTED_INDUSTRIAL_GOODS_FACTOR: 0, PRODUCTION_BUILDING_OUTPUT_NEEDED_INDUSTRIAL_GOODS_FACTOR: 0,
      PRODUCTION_BUILDING_OUTPUT_WANTED_MILITARY_GOODS_FACTOR: 0, PRODUCTION_BUILDING_OUTPUT_NEEDED_MILITARY_GOODS_FACTOR: 0, PRODUCTION_BUILDING_FAVORED_GOODS_FACTOR: 0,
      PRODUCTION_BUILDING_DISFAVORED_GOODS_FACTOR: 0, PRODUCTION_BUILDING_INPUT_NO_LOCAL_PRODUCTION_FACTOR: 0, PRODUCTION_BUILDING_OUTPUT_NO_LOCAL_CONSUMPTION_FACTOR: 0,
      PRODUCTION_BUILDING_OUTPUT_HIGH_PRICE_FACTOR: 0, PRODUCTION_BUILDING_OUTPUT_HIGH_PRICE_WANTS_HIGH_SUPPLY_FACTOR: 0, PRODUCTION_BUILDING_OUTPUT_LOW_PRICE_FACTOR: 0 } },
  cbi: { why: 'T1b: only the private pool\'s industrial-goods multiplier 4.0 -> 1.0 (VANILLA_CONFIG_AUDIT #1)',
    d: { PRODUCTION_BUILDING_AUTONOMOUS_INVESTMENT_INDUSTRIAL_GOODS_FACTOR_MULT: 1.0 } },
  pmr: { why: 'T2: the method AI\'s leftover favoured-goods terms at 0 and the downgrade stickiness 0.95 (VANILLA_CONFIG_AUDIT #3)',
    d: { PRODUCTION_METHOD_FAVORED_GOODS_FACTOR: 0, PRODUCTION_METHOD_FAVORED_MILITARY_GOODS_FACTOR: 0, PRODUCTION_METHOD_DISFAVORED_GOODS_FACTOR: 0, PRODUCTION_METHOD_STICKINESS_DOWNGRADE: 0.95 } },
  pmb: { why: 'T2: the method AI\'s profit weight 10 (F309 candidate B; VANILLA_CONFIG_AUDIT #3)',
    d: { PRODUCTION_METHOD_PROFIT_FACTOR: 10 } },
  mil: { why: 'T5: military spending considered excessive above 1.3x wanted barracks, not 2.0x (VANILLA_CONFIG_AUDIT #8)',
    d: { MONEY_SPENDING_MILITARY_EXCESSIVE_THRESHOLD: 1.3 } },
  cot: { why: 'T6: the private company-target building-type factor 20 -> 5, its 1.15.1 value (VANILLA_CONFIG_AUDIT #6)',
    d: { AUTONOMOUS_INVESTMENT_COMPANY_TARGET_BUILDING_TYPE_CONSTRUCTION_FACTOR: 5 } },
};
for (const [arm, { why, d }] of Object.entries(ARMS)) {
  for (const k of Object.keys(d)) if (!nai.has(k)) throw new Error(`${arm}: ${k} is not a vanilla NAI define`);
  const b = JSON.parse(JSON.stringify(base));
  b.ai_defines = { ...b.ai_defines, ...d };
  b._probe_cfgaudit = { base: '1.2.d5.1 (4cef9fda)', arm, why, ai_defines_changed: d, made: '2026-11-29, scratchpad cfgtests/make_probe_books.mjs; a recipe-and-AI probe book (BALANCE_FRAMEWORK 10.118.3), never a book of ours to measure' };
  const name = `probe-d51-${arm}`;
  writeFileSync(R + `config/mod_config.${name}.json`, JSON.stringify(b));
  copyFileSync(R + 'config/tech_tree_options.1.2.d5.1.json', R + `config/tech_tree_options.${name}.json`);
  console.log(name, Object.keys(d).length, 'keys');
}
