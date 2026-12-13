// THE AI-APPROACH BOOKS OF MOD 1.2 (the user, 2026-12-02): the canon with one AI approach laid over it, for the five-arm batch that
// compares them on our own economy. Non-canon arms: hypotheses, retracted if they do not work (CLAUDE.md §4.4).
//
//   node tools/make_ai_variant_config.mjs --base config/mod_config.1.2.d5.2.json --variant <v> --name 1.2.d6<x> [--overlay <json>]
//
// Writes config/mod_config.<name>.json and copies the base's tree twin to config/tech_tree_options.<name>.json (no variant touches the tree).
// The book records `_ai_variant_variant` = { variant, base (file, sha256), overlay (file, sha256), command, why }.
//
// Variants:
//   t6half       the configuration audit's T6 + T1a/T1b halved (VANILLA_CONFIG_AUDIT.md, FINDINGS F316; on vanilla the arm `pmprofit_t6half`
//                of F319): every NAI define of the overlay tools/testbed/overlays/vanilla_pm_profit_t6_half.json into `ai_defines`. The
//                overlay's three PRODUCTION_METHOD_* keys must equal the base's (the canon's profit-only method AI, §10.138); the rest
//                must be new to the book.                                                                          (1.2.d6b)
//   t6half_pm5   t6half with the method AI's produced-value and employment terms at a fifth of vanilla's instead of zero (the user,
//                2026-12-02): PRODUCED_VALUE_FACTOR 0.25 / 5 = 0.05, EMPLOYMENT_CHANGE_FACTOR 2.0 / 5 = 0.4; the profit weight 1.  (1.2.d6c)
//   t6half_pm5_kbuild  t6half_pm5 + Kuromi's construction target and none of his other files (2026-12-13, the AI levers round 3, arm C):
//                `ai_construction.income_term` minus 5,000 over 500 and the pool-size term at £500 a point, written by emit_ai_construction.mjs
//                itself (no `external_ai`).                                                                         (1.2.d8c)
//   kuromi       Kuromi's AI 8.0 merged into the book's build (`external_ai`, tools/emit_external_ai.mjs). The user's merge rule: where
//                Kuromi contradicts our AI values or decisions, the tiers' values win (vanilla, which Kuromi is built on, has no tiers);
//                otherwise follow Kuromi. So: the canon's three PRODUCTION_METHOD_* defines are dropped (Kuromi's method AI as he tuned it,
//                vanilla's values where he leaves vanilla's; the user, 2026-12-02: "All Kuromi's"); the pool-size term of the AI's
//                construction target (§10.135) is kept at Kuromi's own rate, £500 a point (his pool-income term: minus 5,000, over 500,
//                where vanilla's is minus 7,500, over 750), so the term still reads the pool's stock as income at the target's own rate.
//                The dam subsidies, the tiers' AI desire, the research-entry AI weights and every recipe stay the book's.     (1.2.d6a)
//   kuromi_star  Kuromi*: kuromi with OUR method AI's three terms kept (profit 1, produced value 0, employment 0, the canon's §10.138) in
//                place of his employment term 0.75 (`external_ai.book_defines`: his line is removed from the copied defines); his other
//                method settings (base value 300, stickiness 1.0 / 0.95, output-penalty and favoured-goods factors) stay his. The fault
//                F324 found in 1.2.d6a was his method AI automating into plentiful labour (the user, 2026-12-12: "build and launch"). (1.2.d7a)
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, basename } from 'node:path';

const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : d; };
const die = m => { console.error('make_ai_variant_config: ' + m); process.exit(1); };
// an unknown flag throws: a misspelt or unsupported one would otherwise build a book without the setting it names (2026-12-03)
const FLAGS = ['--base', '--variant', '--name', '--overlay', '--kuromi', '--kuromi-layout', '--labour-mult', '--group-ai', '--emp-factor', '--undesirable'];
for (let i = 0; i < argv.length; i += 2) if (!FLAGS.includes(argv[i])) die(`unknown flag ${argv[i]} (known: ${FLAGS.join(' ')})`);
const BASE = opt('--base'), VARIANT = opt('--variant'), NAME = opt('--name');
const OVERLAY = opt('--overlay', 'tools/testbed/overlays/vanilla_pm_profit_t6_half.json');
const KUROMI = opt('--kuromi', 'C:/claude-code/kuromi_ai_8.0'), KUROMI_SHA = opt('--kuromi-layout', '4cf0608476f1e579');
if (!BASE || !VARIANT || !NAME) die('usage: --base <book> --variant t6half|t6half_pm5|t6half_pm5_kbuild|kuromi|kuromi_star --name <1.2.dNx>');
if (!/^\d+\.\d+\.d\d+[a-z]?(\.\d+)?(-p[a-z0-9]+)?$/.test(NAME)) die(`--name ${NAME}: a debug version, major.minor.dN with an optional arm letter (a probe book: -p<label>)`);
const sha = p => createHash('sha256').update(readFileSync(p)).digest('hex');
const rd = p => JSON.parse(readFileSync(p, 'utf8').replace(/^\uFEFF/, ''));
const baseTree = BASE.replace('mod_config.', 'tech_tree_options.');
if (!existsSync(BASE) || !existsSync(baseTree)) die(`${BASE} or its tree twin ${baseTree} is missing`);
const j = rd(BASE);
const PM = ['PRODUCTION_METHOD_PROFIT_FACTOR', 'PRODUCTION_METHOD_PRODUCED_VALUE_FACTOR', 'PRODUCTION_METHOD_EMPLOYMENT_CHANGE_FACTOR'];
const rec = { variant: VARIANT, base: { file: BASE, sha256: sha(BASE), debug_version: j._debug_version || null }, generated: new Date().toISOString(),
  command: 'node tools/make_ai_variant_config.mjs ' + argv.join(' ') };
for (const k of PM) if (!j.ai_defines || !(k in j.ai_defines)) die(`the base has no ai_defines.${k} - it is not a book with the profit-only method AI (§10.138)`);

function t6half() {
  const ov = rd(OVERLAY), d = ov.probe_overlay?.defines;
  if (!d) die(`${OVERLAY}: no probe_overlay.defines`);
  for (const k of PM) if (+d[k] !== +j.ai_defines[k]) die(`${OVERLAY}: ${k} = ${d[k]}, the base's ${j.ai_defines[k]} - not the canon's profit-only method AI`);
  const add = Object.entries(d).filter(([k]) => !PM.includes(k));
  if (add.length !== 14) die(`${OVERLAY}: ${add.length} defines beside the method AI's three, 14 expected (T6 + T1a's twelve + T1b)`);
  for (const [k, v] of add) { if (k in j.ai_defines) die(`ai_defines.${k} is already set in the base`); j.ai_defines[k] = v; }
  rec.overlay = { file: OVERLAY, sha256: sha(OVERLAY) };
}
if (VARIANT === 't6half') {
  t6half();
  rec.why = 'the canon + the configuration audit\'s T6 and T1a/T1b halved (F316, F319\'s pmprofit_t6half on vanilla): the construction score moved toward profit';
} else if (VARIANT === 't6half_pm5') {
  t6half();
  j.ai_defines.PRODUCTION_METHOD_PRODUCED_VALUE_FACTOR = 0.05;
  j.ai_defines.PRODUCTION_METHOD_EMPLOYMENT_CHANGE_FACTOR = 0.4;
  rec.why = 't6half with the method AI\'s produced-value and employment terms at a fifth of vanilla\'s (0.25 -> 0.05, 2.0 -> 0.4) instead of zero (the user, 2026-12-02)';
} else if (VARIANT === 't6half_pm5_kbuild') {
  t6half();
  j.ai_defines.PRODUCTION_METHOD_PRODUCED_VALUE_FACTOR = 0.05;
  j.ai_defines.PRODUCTION_METHOD_EMPLOYMENT_CHANGE_FACTOR = 0.4;
  if (!j.ai_construction?.pool_size_term) die('the base has no ai_construction.pool_size_term (§10.135)');
  if (j.ai_construction.income_term) die('the base already names ai_construction.income_term');
  if (j.external_ai) die('the base carries an external AI - kbuild is Kuromi\'s construction target WITHOUT his other files');
  const T = j.ai_construction.pool_size_term;
  if (T.per_point !== 750) die(`pool_size_term.per_point ${T.per_point}, 750 expected`);
  j.ai_construction = { ...j.ai_construction, pool_size_term: { ...T, per_point: 500 }, income_term: { subtract: 5000, divide: 500 },
    _kbuild_why: 'Kuromi\'s construction target alone (AI levers round 3, arm C): one point per £500 of pool income above £5,000 (vanilla £750 above £7,500), the pool-size term (§10.135) at the same £500; written by emit_ai_construction.mjs with no external AI' };
  rec.why = 't6half_pm5 + Kuromi\'s construction target (income term minus 5,000 over 500, pool-size term at 500 a point) and none of his other files: does his builder add growth on top of d7b\'s settings (HANDOVER 2026-12-13, arm C)';
} else if (VARIANT === 'kuromi' || VARIANT === 'kuromi_star') {
  if (VARIANT === 'kuromi') for (const k of PM) delete j.ai_defines[k];
  if (!j.ai_construction?.pool_size_term) die('the base has no ai_construction.pool_size_term (§10.135)');
  const T = j.ai_construction.pool_size_term;
  if (T.per_point !== 750) die(`pool_size_term.per_point ${T.per_point}, 750 expected`);
  j.ai_construction = { ...j.ai_construction, pool_size_term: { ...T, per_point: 500 }, income_term: { subtract: 5000, divide: 500 },
    _external_why: 'Kuromi\'s AI 8.0 asks one point per £500 of pool income above £5,000 (vanilla: £750 above £7,500); the pool-size term (§10.135) reads the stock at the target\'s own rate' };
  j.external_ai = { name: "Kuromi's AI 8.0", id: 'kai.kuromi', path: KUROMI, layout_sha: KUROMI_SHA,
    workshop: 3227982912, frozen: '2026-11-29 (the Workshop copy of 2026-11-28 20:18)',
    // the reference fix's counts on Kuromi's own copies (emit_vanilla_refs asserts them): his default strategy drops vanilla's dye, silk and
    //   hardwood stances, the three textile-mill / furniture-manufactory references the audit rewrites (A2), so none is left to rewrite
    ref_counts: { 'common/ai_strategies/00_default_strategy.txt': { n: 0 } },
    merge_rule: 'the user, 2026-12-02: where Kuromi clearly contradicts our AI values or other decisions, the tiers\' values take precedence; otherwise follow Kuromi. The method AI: all Kuromi\'s.' };
  if (VARIANT === 'kuromi_star') {
    for (const [k, v] of [['PRODUCTION_METHOD_PROFIT_FACTOR', 1], ['PRODUCTION_METHOD_PRODUCED_VALUE_FACTOR', 0], ['PRODUCTION_METHOD_EMPLOYMENT_CHANGE_FACTOR', 0]])
      if (+j.ai_defines[k] !== v) die(`ai_defines.${k} = ${j.ai_defines[k]}, the canon's ${v} expected`);
    j.external_ai.book_defines = ['NAI.PRODUCTION_METHOD_EMPLOYMENT_CHANGE_FACTOR'];
    j.external_ai.merge_rule += ' Kuromi* (the user, 2026-12-12): our method AI\'s three terms in place of his employment term; his other method settings kept.';
  }
  rec.why = VARIANT === 'kuromi_star' ? 'Kuromi*: the canon with Kuromi\'s AI 8.0 merged in, but our profit-only method AI terms in place of his employment term 0.75 (F324: his method AI automated into plentiful labour)' : 'the canon with Kuromi\'s AI 8.0 merged in (tools/emit_external_ai.mjs): his defines, strategies, laws, buildings\' and technologies\' AI weights; our tier values, dam subsidies, research-entry weights and recipes kept';
} else die(`--variant ${VARIANT}: t6half | t6half_pm5 | t6half_pm5_kbuild | kuromi | kuromi_star`);
// the labour-shortage levers (the arm 1.2.d6d and its probes, 2026-12-02), each optional, on top of the variant:
//   --labour-mult <m>   NAI PRODUCTION_METHOD_EMPLOYMENT_CHANGE_NO_AVAILABLE_LABOR_MULT (vanilla 3): the employment term x m where no working
//                       adult is free, fading to x1 at ABUNDANT_LABOR_FRACTION (10%) free (FINDINGS F308)
//   --group-ai <v>      `pm_ai_value_groups`: ai_value <v> on every method of the automation and transport groups (emit_pm_group_ai_value.mjs);
//                       <v> a number, or "script" for the state-conditional block below (unverified on a method - the syntax probe)
//   --emp-factor <f>    NAI PRODUCTION_METHOD_EMPLOYMENT_CHANGE_FACTOR in place of the variant's (t6half_pm5: 0.4): with a large --labour-mult, a
//                       near-zero factor leaves the employment term almost nil where a state has 10% or more free labour and strong where it has
//                       none (the weekend probe, F321 addendum 2)
//   --undesirable <threshold,tradeable,untradeable>   NAI PRODUCTION_METHOD_UNDESIRABLE_GOODS_PRICE_THRESHOLD / _FACTOR_TRADEABLE / _FACTOR_UNTRADEABLE
//                       (vanilla 1.5 / -0.05 / -0.25; documented for the "most productive" logic only: whether they reach ordinary method scoring
//                       is what the probe asks)
const LMULT = opt('--labour-mult'), GAI = opt('--group-ai'), EMPF = opt('--emp-factor'), UND = opt('--undesirable');
if (LMULT) { if (!(+LMULT > 0)) die('--labour-mult <m > 0>'); j.ai_defines.PRODUCTION_METHOD_EMPLOYMENT_CHANGE_NO_AVAILABLE_LABOR_MULT = +LMULT; rec.labour_mult = +LMULT; }
if (EMPF) { if (!(+EMPF >= 0)) die('--emp-factor <f >= 0>'); j.ai_defines.PRODUCTION_METHOD_EMPLOYMENT_CHANGE_FACTOR = +EMPF; rec.emp_factor = +EMPF; }
if (UND) {
  const [th, tr, un] = UND.split(',').map(Number);
  if (!(th > 0) || !(tr <= 0) || !(un <= 0)) die('--undesirable <threshold > 0>,<tradeable <= 0>,<untradeable <= 0>');
  Object.assign(j.ai_defines, { PRODUCTION_METHOD_UNDESIRABLE_GOODS_PRICE_THRESHOLD: th, PRODUCTION_METHOD_UNDESIRABLE_GOODS_PRICE_FACTOR_TRADEABLE: tr,
    PRODUCTION_METHOD_UNDESIRABLE_GOODS_PRICE_FACTOR_UNTRADEABLE: un });
  rec.undesirable = { threshold: th, tradeable: tr, untradeable: un };
}
if (GAI) {
  const value = GAI === 'script'
    ? '{\n\tvalue = 1000\n\tif = {\n\t\tlimit = { state_unemployment_rate < 0.03 }\n\t\tadd = 4000\n\t}\n}'
    : +GAI;
  if (GAI !== 'script' && !(value > 0)) die('--group-ai <a positive number | script>');
  j.pm_ai_value_groups = { group_re: '^pmg_(automation|steam_automation|train_automation|refrigeration|transportation|public_transport|harvesting_process)', value, include_off: true,
    _why: 'the labour-shortage probes (2026-12-02): an AI base value on every method of the automation and transport groups, the off method included, so a score is not taken below zero by a loss before the employment term multiplies it' };
  rec.group_ai = GAI;
}
j._debug_version = NAME;
j._ai_variant_variant = rec;
const out = `config/mod_config.${NAME}.json`, outTree = `config/tech_tree_options.${NAME}.json`;
writeFileSync(out, JSON.stringify(j));
writeFileSync(outTree, readFileSync(baseTree));
console.log(`${out} (sha256 ${sha(out).slice(0, 20)}) + ${basename(outTree)}: ${VARIANT} on ${basename(BASE)}; ai_defines ${Object.keys(j.ai_defines).length} keys`);
