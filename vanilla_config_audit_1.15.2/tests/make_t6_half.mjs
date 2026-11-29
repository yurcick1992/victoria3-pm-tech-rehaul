// The AI-approach batch's fifth arm: the profit-only method AI + T6 + T1a halved + T1b halved, every value computed from vanilla's 00_ai.txt.
import { readFileSync, writeFileSync } from 'node:fs';
const ai = readFileSync('C:/claude-code/vic3_game_1.15.2/game/common/defines/00_ai.txt', 'utf8');
const v = k => { const m = new RegExp(`^\\s*${k}\\s*=\\s*(-?[0-9.]+)`, 'm').exec(ai); if (!m) throw new Error(`no vanilla ${k}`); return +m[1]; };
const T1A = ['PRODUCTION_BUILDING_PRODUCED_VALUE_FACTOR', 'PRODUCTION_BUILDING_OUTPUT_WANTED_INDUSTRIAL_GOODS_FACTOR',
  'PRODUCTION_BUILDING_OUTPUT_NEEDED_INDUSTRIAL_GOODS_FACTOR', 'PRODUCTION_BUILDING_OUTPUT_WANTED_MILITARY_GOODS_FACTOR',
  'PRODUCTION_BUILDING_OUTPUT_NEEDED_MILITARY_GOODS_FACTOR', 'PRODUCTION_BUILDING_FAVORED_GOODS_FACTOR', 'PRODUCTION_BUILDING_DISFAVORED_GOODS_FACTOR',
  'PRODUCTION_BUILDING_INPUT_NO_LOCAL_PRODUCTION_FACTOR', 'PRODUCTION_BUILDING_OUTPUT_NO_LOCAL_CONSUMPTION_FACTOR',
  'PRODUCTION_BUILDING_OUTPUT_HIGH_PRICE_FACTOR', 'PRODUCTION_BUILDING_OUTPUT_HIGH_PRICE_WANTS_HIGH_SUPPLY_FACTOR', 'PRODUCTION_BUILDING_OUTPUT_LOW_PRICE_FACTOR'];
const MULT = 'PRODUCTION_BUILDING_AUTONOMOUS_INVESTMENT_INDUSTRIAL_GOODS_FACTOR_MULT';
const T6 = 'AUTONOMOUS_INVESTMENT_COMPANY_TARGET_BUILDING_TYPE_CONSTRUCTION_FACTOR';
const d = { PRODUCTION_METHOD_PROFIT_FACTOR: 1, PRODUCTION_METHOD_PRODUCED_VALUE_FACTOR: 0, PRODUCTION_METHOD_EMPLOYMENT_CHANGE_FACTOR: 0 };
for (const k of T1A) { d[k] = v(k) / 2; console.log(`${k}: ${v(k)} -> ${d[k]}`); }
d[MULT] = v(MULT) / 2; console.log(`${MULT}: ${v(MULT)} -> ${d[MULT]}`);
d[T6] = 5; console.log(`${T6}: ${v(T6)} -> 5`);
const o = { _why: "The AI-approach batch's fifth arm (the user, 2026-11-29: 'Halve them as proposed. The halved parameters and the T6 go into the multi-arm test.'): vanilla 1.15.2 + the profit-only production-method AI of vanilla_pm_profit.json (its three PRODUCTION_METHOD_* defines) + the configuration audit's construction settings (VANILLA_CONFIG_AUDIT.md, FINDINGS F316): T6, the private company-target building-type factor back to 1.15.1's 5 (1.15.2: 20); T1a halved, the twelve non-profit terms of the production-building score at half their vanilla values; T1b halved, the private pool's industrial-goods multiplier 4 -> 2 (so the pool's industrial-goods weight is a quarter of vanilla's, the government's a half). Values computed from vanilla 1.15.2's 00_ai.txt (vanilla_config_audit_1.15.2/tests/make_t6_half.mjs). Watch army logistics centres and barracks (F316 §2). Not a control, not a book of ours.",
  probe_overlay: { kind: 'pm_ai_defines', wide_defines: true, defines: d } };
writeFileSync('C:/claude-code/victoria 3 PM and tech rehaul/tools/testbed/overlays/vanilla_pm_profit_t6_half.json', JSON.stringify(o, null, 2) + '\n');
console.log(`written: ${Object.keys(d).length} defines`);
