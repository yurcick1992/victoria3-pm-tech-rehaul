// AMENDMENTS TO AN EXTERNAL AI MOD'S TEXT, MADE IN THE BUILD (2026-12-18, §10.158; the procedure is ON_GAME_UPDATE §2.1.1).
//   The external copy in external/ is never edited. A book lists the ids it applies in `external_ai.amend`; tools/lib_external_ai.mjs
//   applies them to the external text as emit_external_ai.mjs reads it, and tools/check_external_ai_drift.mjs reads the amended text, so
//   a ruled case no longer shows as masked. Each amendment is an asserted edit in the AI rework's form (tools/lib_ai_rework.mjs applyEdit:
//   obj, key, find, replace; `find` must match exactly once, so a new release of the external mod that moved the text fails the build and
//   the case is ruled again). `obj` may carry the external block's INJECT:/REPLACE: prefix.
//   Each one is a ruled case of the drift check: the user decides whether vanilla's change, the external text or a combination stands.

// vanilla 1.15.2's Factory Councils term in max_regressiveness, appended after the external value and its multipliers (the user,
// 2026-12-18: keep Kuromi's limits, add vanilla's term)
const fc = add => `if = { limit = { has_law_or_variant = law_type:law_factory_councils } add = ${add} } # PM & Tech Rehaul: vanilla 1.15.2's Factory Councils term (§10.158)`;

export const AMENDMENTS = [
  { id: 'kai_subject_value_1152', file: 'common/ai_strategies/00_default_strategy.txt', obj: 'ai_strategy_default', key: 'subject_value',
    why: "vanilla 1.15.2's subject value (the sum of the subject's state values x ai_subject_value_state_value_fraction) in place of Kuromi's copy of the 1.15.1 text (50 + GDP / 200,000, at most +50), which he never edited",
    find: 'value = 50 add = { value = scope:target_country.gdp divide = 200000 max = 50 }',
    replace: 'scope:target_country = { every_scope_state = { add = ai_state_value:root } } # PM & Tech Rehaul: vanilla 1.15.2 (§10.158)\n\t\t\t\t\tmultiply = ai_subject_value_state_value_fraction' },
  { id: 'kai_ecumenical_question_1152', file: 'common/ai_strategies/00_default_strategy.txt', obj: 'ai_strategy_default', key: 'state_value',
    why: "vanilla 1.15.2's state value for Russia's ecumenical question (Greek homeland states of non-Orthodox countries, +50), written after Kuromi's copy",
    find: 'add = { value = 50 desc = "STATE_VALUE_JE_GREEK_NATIONALISM" } }',
    replace: m => `${m}\n\n\t\t\tif = { # PM & Tech Rehaul: vanilla 1.15.2 (§10.158)\n\t\t\t\tlimit = {\n\t\t\t\t\tc:RUS ?= this\n\t\t\t\t\thas_variable = ecumenical_question_var\n\t\t\t\t\tscope:target_state.state_region = { is_homeland = cu:greek }\n\t\t\t\t\tscope:target_country = { NOT = { country_has_state_religion = rel:orthodox } }\n\t\t\t\t}\n\t\t\t\tadd = {\n\t\t\t\t\tvalue = 50\n\t\t\t\t\tdesc = "STATE_VALUE_ECUMENICAL_QUESTION"\n\t\t\t\t}\n\t\t\t}` },
  { id: 'kai_conservative_fc_1152', file: 'common/ai_strategies/kai_political_strategies.txt', obj: 'INJECT:ai_strategy_conservative_agenda', key: 'max_regressiveness',
    why: "Kuromi's 50 (x2 under a law commitment) kept, vanilla 1.15.2's +70 under Factory Councils added",
    find: 'value = 50 if = { limit = { has_enactment_je_or_law_commitment = yes } multiply = 2 }', replace: m => `${m}\n\t\t${fc(70)}` },
  { id: 'kai_progressive_fc_1152', file: 'common/ai_strategies/kai_political_strategies.txt', obj: 'INJECT:ai_strategy_progressive_agenda', key: 'max_regressiveness',
    why: "Kuromi's 50 (x2 under revolutionary-socialist laws) kept, vanilla 1.15.2's +70 under Factory Councils added",
    find: 'value = 50 if = { limit = { has_revolutionary_socialist_laws = yes } multiply = 2 }', replace: m => `${m}\n\t\t${fc(70)}` },
  { id: 'kai_nationalist_fc_1152', file: 'common/ai_strategies/kai_political_strategies.txt', obj: 'INJECT:ai_strategy_nationalist_agenda', key: 'max_regressiveness',
    why: "Kuromi's flat 100 kept, vanilla 1.15.2's +45 under Factory Councils added",
    find: 'value = 100', replace: m => `${m}\n\t\t${fc(45)}` },
  { id: 'kai_meiji_fc_1152', file: 'common/ai_strategies/kai_political_strategies.txt', obj: 'REPLACE:ai_strategy_meiji_restoration', key: 'max_regressiveness',
    why: "Kuromi's flat 50 kept, vanilla 1.15.2's +70 under Factory Councils added",
    find: 'value = 50', replace: m => `${m}\n\t\t${fc(70)}` },
];
