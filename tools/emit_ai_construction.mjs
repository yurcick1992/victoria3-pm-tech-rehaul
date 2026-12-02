// THE AI'S CONSTRUCTION TARGET: A TERM ON THE INVESTMENT POOL'S SIZE (BALANCE_FRAMEWORK §10.135, user-ruled 2026-11-24; first book 1.2.d2.1).
//
//   node tools/emit_ai_construction.mjs <mod dir> <config> [--debug]     build.ps1: after emit_vanilla_refs (which writes the owned file); --debug on
//                                                                        a debug build (the yearly log line)
//   node tools/emit_ai_construction.mjs <mod dir> <config> --check       landmine L58: the BUILT file carries the term exactly once
//
// Reads the book's `ai_construction.pool_size_term` = { gdp_share, per_point, weeks }; a book without it emits nothing (and --check says so).
// Vanilla's `wanted_construction_output` (common/ai_strategies/00_default_strategy.txt) asks for one point per £750 of the pool's weekly INCOME
// and reads nothing of the pool's stock (FINDINGS F297). The term, right below the income term:
//     add = { value = investment_pool   subtract = { value = gdp  multiply = <gdp_share> }   divide = <per_point × weeks>   min = 0 }
// the pool above gdp_share of yearly GDP, counted as income spread over <weeks> weeks at vanilla's own rate. Every other term is vanilla's.
// It edits the copy emit_vanilla_refs wrote (the file is owned since game 1.15's A2 rewrite) and copies vanilla's only if the build has none.
// ⚠ `investment_pool` is a country trigger the game's localization lists and no vanilla script reads as a value: the --debug log (a script value with
//   the same arithmetic, once a year for every great power and every country the term acts on) is what proves it in a run:
//     PMR_POOL|<country>|<date>|pool <£>|gdp <£>|term <points>
// Throws on drift: the income term's block must be found exactly once, with vanilla's £750 and its subtraction.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
const [MOD, CFGP] = process.argv.slice(2).filter(a => !a.startsWith('--'));
const DEBUG = process.argv.includes('--debug'), CHECK = process.argv.includes('--check');
const GAME = process.env.VIC3_GAME || 'C:/Program Files (x86)/Steam/steamapps/common/Victoria 3/game';
const die = m => { console.error('emit_ai_construction: ' + m); process.exit(1); };
if (!MOD || !CFGP) die('usage: emit_ai_construction.mjs <mod dir> <config> [--debug | --check]');
const rd = p => readFileSync(p, 'utf8').replace(/^\uFEFF/, '');
const T = JSON.parse(rd(CFGP)).ai_construction?.pool_size_term;
if (!T) { console.log('ai construction: no pool-size term in this book - the target is vanilla\'s'); process.exit(0); }
for (const k of ['gdp_share', 'per_point', 'weeks']) if (!(+T[k] > 0)) die(`pool_size_term.${k} must be a positive number`);
const DIV = T.per_point * T.weeks;
// the pool-income term the term sits under: vanilla's (minus 7,500, over 750) unless the book names another (`ai_construction.income_term`:
//   an external AI's own target - 1.2.d6a, Kuromi's minus 5,000, over 500; tools/emit_external_ai.mjs writes that text into the build first)
const CFG_ALL = JSON.parse(rd(CFGP));
const INC = CFG_ALL.ai_construction?.income_term || { subtract: 7500, divide: 750 };
const EXT = CFG_ALL.external_ai ? CFG_ALL.external_ai.path.replace(/\\/g, '/') : null;
const REL = 'common/ai_strategies/00_default_strategy.txt', OWN = join(MOD, REL);
const MARK = '# PM & Tech Rehaul (§10.135): the pool above a share of yearly GDP, as income spread over weeks';
const term = ['\t\tadd = { ' + MARK, '\t\t\tvalue = investment_pool', '\t\t\tsubtract = {', '\t\t\t\tvalue = gdp', `\t\t\t\tmultiply = ${T.gdp_share}`, '\t\t\t}',
  `\t\t\tdivide = ${DIV} # ${T.per_point} a point x ${T.weeks} weeks`, '\t\t\tmin = 0', '\t\t}'];
// the target's block in a text: from its opening line to the matching close
const blockOf = t => { const all = [...t.matchAll(/^\twanted_construction_output = \{/gm)]; if (all.length !== 1) die(`${REL}: wanted_construction_output found ${all.length} times`);
  let i = all[0].index + all[0][0].length, d = 1; while (i < t.length && d > 0) { if (t[i] === '#') { while (i < t.length && t[i] !== '\n') i++; continue; } if (t[i] === '{') d++; else if (t[i] === '}') d--; i++; }
  return [all[0].index, i]; };
const squeeze = s => s.replace(/#.*$/gm, '').replace(/\s+/g, ' ').trim();
if (CHECK) {
  if (!existsSync(OWN)) die(`the build has no ${REL}: the pool-size term is not in it`);
  const t = rd(OWN).replace(/\r\n/g, '\n'), [a, b] = blockOf(t), body = squeeze(t.slice(a, b));
  const n = body.split(squeeze(term.join('\n'))).length - 1, reads = (body.match(/\binvestment_pool\b/g) || []).length;
  if (n !== 1 || reads !== 1) die(`${REL}: the term stands ${n} time(s) and investment_pool is read ${reads} time(s) in wanted_construction_output (want 1 and 1)`);
  // everything else in the block is vanilla's
  const baseSrc = EXT && existsSync(join(EXT, REL)) ? join(EXT, REL) : join(GAME, REL);
  const v = rd(baseSrc).replace(/\r\n/g, '\n'), [va, vb] = blockOf(v);
  if (body.replace(squeeze(term.join('\n')) + ' ', '') !== squeeze(v.slice(va, vb))) die(`${REL}: wanted_construction_output differs from ${EXT ? "the external AI's" : "vanilla's"} beyond the term`);
  console.log(`AI CONSTRUCTION OK: the pool-size term (pool above ${T.gdp_share} of GDP / ${DIV}) stands once, the rest of the target is vanilla's`); process.exit(0);
}
const src = existsSync(OWN) ? OWN : join(GAME, REL);
const raw = readFileSync(src, 'utf8'), bom = raw.startsWith('\uFEFF'), crlf = /\r\n/.test(raw);
let t = rd(src).replace(/\r\n/g, '\n');
const [a, b] = blockOf(t); let block = t.slice(a, b);
if (/\binvestment_pool\b/.test(block)) die(`${REL}: wanted_construction_output already reads investment_pool - vanilla or an earlier emitter changed it; re-rule`);
const inc = new RegExp(`\\t\\tadd = \\{\\n\\t\\t\\tvalue = investment_pool_income\\n\\t\\t\\tsubtract = ${INC.subtract}[^\\n]*\\n\\t\\t\\tdivide = ${INC.divide}[^\\n]*\\n\\t\\t\\tmin = 0\\n\\t\\t\\}\\n`, 'g');
const hits = block.match(inc); if (!hits || hits.length !== 1) die(`${REL}: the pool-income term (minus ${INC.subtract}, over ${INC.divide}, min 0) found ${hits ? hits.length : 0} times - the base text moved; re-read it and re-rule §10.135`);
block = block.replace(inc, m => m + '\n' + term.join('\n') + '\n');
t = t.slice(0, a) + block + t.slice(b);
mkdirSync(dirname(OWN), { recursive: true });
writeFileSync(OWN, (bom || src !== OWN ? '\uFEFF' : '') + (crlf ? t.replace(/\n/g, '\r\n') : t));
let log = 'no log (release)';
if (DEBUG) {
  const HDR = '# AUTO-GENERATED by tools/emit_ai_construction.mjs - do not edit by hand. Debug builds only.\n\n';
  const w = (rel, s) => { const p = join(MOD, rel); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, '\uFEFF' + HDR + s); };
  w('common/script_values/zzz_pm_rehaul_pool_term_values.txt', ['# the term of §10.135 as a country script value, for the yearly debug line', 'pmr_pool_term_pool = { value = investment_pool }', 'pmr_pool_term_gdp = { value = gdp }',
    'pmr_pool_term = {', '\tvalue = investment_pool', '\tsubtract = {', '\t\tvalue = gdp', `\t\tmultiply = ${T.gdp_share}`, '\t}', `\tdivide = ${DIV}`, '\tmin = 0', '}', ''].join('\n'));
  const SV = k => `[THIS.GetCountry.MakeScope.ScriptValue('${k}')|0]`;
  w('common/on_actions/zzz_pm_rehaul_pool_term.txt', ['on_yearly_pulse_country = { on_actions = { pmr_pool_term_log } }', '', 'pmr_pool_term_log = {', '\ttrigger = {', '\t\tOR = {', '\t\t\tpmr_pool_term > 0', '\t\t\tcountry_rank >= rank_value:great_power', '\t\t}', '\t}',
    '\teffect = {', `\t\tdebug_log = "PMR_POOL|[THIS.GetCountry.GetNameNoFormatting]|[TimeKeeper.GetCurrentDate.GetString]|pool ${SV('pmr_pool_term_pool')}|gdp ${SV('pmr_pool_term_gdp')}|term ${SV('pmr_pool_term')}"`, '\t}', '}', ''].join('\n'));
  log = 'the yearly PMR_POOL debug line';
}
console.log(`ai construction: the pool-size term (pool above ${T.gdp_share} of GDP, / ${T.per_point} x ${T.weeks} weeks = ${DIV}) in ${REL}; ${log}`);
