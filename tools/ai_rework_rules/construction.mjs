// THE AI'S WANTED CONSTRUCTION (ai_strategy_default.wanted_construction_output), the AI rework's group "construction".
// Kuromi's intent, in our words: the AI's construction target follows what it can pay for, and nothing else - no cut for a law, a strategy
// or a political goal, no boost for size, rank or a journal entry - and it scales with what a point costs at the country's technology.
// Our pool-size term (§10.135, emit_ai_construction.mjs) stays where that emitter puts it; these edits run after it.
const F = 'common/ai_strategies/00_default_strategy.txt', O = 'ai_strategy_default', K = 'wanted_construction_output';
const e = (find, replace, n) => ({ obj: O, key: K, find, replace, n });
export default P => [
  { id: 'con_no_population', group: 'construction', cls: 'econ', file: F,
    why: 'the target does not grow with population (1 point per 2M people, up to 100): people are not money',
    edits: [e('add = { value = total_population divide = 2000000 max = 100 }', '')] },
  { id: 'con_no_rank', group: 'construction', cls: 'econ', file: F,
    why: 'no flat 75 / 50 / 25 points for great, major and unrecognized major powers: rank is not money',
    edits: [e(`if = { limit = { country_rank >= rank_value:great_power } add = 75 }
      else_if = { limit = { country_rank >= rank_value:major_power } add = 50 }
      else_if = { limit = { country_rank >= rank_value:unrecognized_major_power } add = 25 }`, '')] },
  { id: 'con_strategy_neutral', group: 'construction', cls: 'econ', file: F,
    why: 'the economic strategy does not scale the target (vanilla: x1.25 for the two industrial strategies only, so every other strategy builds a fifth less for the same money)',
    edits: [e('if = { limit = { OR = { has_strategy = ai_strategy_resource_expansion has_strategy = ai_strategy_industrial_expansion } } multiply = 1.25 }', '')] },
  { id: 'con_no_je_boost', group: 'construction', cls: 'econ', file: F,
    why: 'no x1.5 / x1.5 / x2 for Grunderzeit, the Five-Year Plan and the Meiji entries: a journal entry is not money',
    edits: [e('if = { limit = { has_journal_entry = je_grunderzeit } multiply = 1.5 }', ''),
      e('if = { limit = { has_journal_entry = je_five_year_plan } multiply = 1.5 }', ''),
      e('if = { limit = { OR = { has_journal_entry = je_meiji_restoration has_journal_entry = je_meiji_main } } multiply = 2.0 }', '')] },
  { id: 'con_no_traditionalism_cut', group: 'construction', cls: 'econ', file: F,
    why: 'Traditionalism does not halve the target: the law already limits what the economy can do; the AI should still use what it has',
    edits: [e('if = { limit = { has_law_or_variant = law_type:law_traditionalism } multiply = 0.5 }', '')] },
  { id: 'con_no_mandate_cut', group: 'construction', cls: 'econ', file: F,
    why: 'the Mandate of Heaven strategy does not cut the target to a tenth',
    edits: [e('if = { limit = { has_strategy = ai_strategy_maintain_mandate_of_heaven } multiply = 0.1 }', '')] },
  { id: 'con_income_cap', group: 'construction', cls: 'econ', file: F,
    why: 'the income term (1 point per £5,000 a week) is capped at params.con_income_cap points instead of 200; and the diplomatic-pact ratio cuts only this income term (money paid to pacts is income lost), not the investment pool or the base',
    edits: [e('multiply = { value = 1 subtract = diplomatic_pact_expense_ratio }', ''),
      e('add = { value = fixed_income divide = 5000 min = 0 max = 200 }',
        `add = {\n\t\t\tvalue = fixed_income\n\t\t\tmultiply = { value = 1 subtract = diplomatic_pact_expense_ratio } # PM & Tech Rehaul AI rework: pacts cut the income term only\n\t\t\tdivide = 5000\n\t\t\tmin = 0\n\t\t\tmax = ${P.con_income_cap} # PM & Tech Rehaul AI rework (vanilla 200)\n\t\t}`)] },
  { id: 'con_tech_cost', group: 'construction', cls: 'econ', file: F,
    why: 'the target is scaled by what a point costs: a construction point costs £1,000 on wooden buildings, £720 on iron frames (urban_planning), £540 on steel frames (steel_frame_buildings) (F53), so the same money buys params.con_before_urban_planning (720/1000) of the points before Urban Planning and params.con_before_steel_frame (540/720) before Steel-Frame Buildings',
    edits: [e('if = { limit = { total_population <= 250000 } multiply = 0 }',
      `if = { limit = { total_population <= 250000 } multiply = 0 }\n\t\tif = { # PM & Tech Rehaul AI rework: wooden buildings, £1,000 a point against £720\n\t\t\tlimit = { NOT = { has_technology_researched = urban_planning } }\n\t\t\tmultiply = ${P.con_before_urban_planning}\n\t\t}\n\t\tif = { # PM & Tech Rehaul AI rework: before steel frames, £720 a point against £540\n\t\t\tlimit = { NOT = { has_technology_researched = steel_frame_buildings } }\n\t\t\tmultiply = ${P.con_before_steel_frame}\n\t\t}`)] },
];
