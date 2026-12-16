// RECOGNITION PARITY (the AI rework's group "recognition"; the project's rule of 2026-12-16): where an UNRECOGNIZED country gets less than
// a RECOGNIZED country of the same prestige in an AI lever, it gets the recognized counterpart's treatment. The pairs, by rank_value
// (common/country_ranks/00_country_ranks.txt, game 1.15.3): unrecognized_major_power (5) with major_power (6), unrecognized_regional_power
// (3) with minor_power (4). Every value is literal, its vanilla source in `why`; no params.
// ai_script_values.txt is also edited by diplomacy_military.mjs, whose rules run first in the build: the finds below are written so they
// match both vanilla's text and the text after its edits (the British Isles branches, the Mandate of Heaven lines). A book that switches
// on both rec_marines and mil_navy_no_mandate_cut must list mil_navy_no_mandate_cut first (its find names the `is_country_type =
// unrecognized` line rec_marines deletes).
const SV = 'common/script_values/ai_script_values.txt';
const DS = 'common/ai_strategies/00_default_strategy.txt', DO = 'ai_strategy_default';
const RANKS = 'common/country_ranks/00_country_ranks.txt';
const ARMY = 'wanted_army_size_script_value', NAVY = 'wanted_navy_size_script_value', MAR = 'wanted_marines_size_script_value';
const T = '# PM & Tech Rehaul AI rework';
// `country_rank = rank_value:major_power` in a limit becomes an OR with the unrecognized major
const MAJOR_OR = `OR = { ${T}: the unrecognized major too\n\t\t\tcountry_rank = rank_value:major_power\n\t\t\tcountry_rank = rank_value:unrecognized_major_power\n\t\t}`;
const rankTerm = (obj, add) => ({ obj, find: `limit = { country_rank = rank_value:major_power } add = ${add}`,
  replace: `limit = {\n\t\t${MAJOR_OR}\n\t}\n\tadd = ${add}` });
// a goods stance's `country_rank >= rank_value:major_power` (the stance's text up to that line is the find) admits the unrecognized major
const stanceRank = find => ({ obj: DO, key: 'goods_stances', find: `${find} country_rank >= rank_value:major_power`,
  replace: m => m.replace(/country_rank >= rank_value:major_power$/, `country_rank >= rank_value:unrecognized_major_power ${T}: vanilla major_power`) });

export default P => [
  { id: 'rec_navy', group: 'recognition', cls: 'simple', file: SV,
    why: 'the navy\'s x0.5 for an unrecognized country goes, and its x0.5 below a major power compares against unrecognized_major_power (5) instead of major_power (6): an unrecognized major is not halved as a minor; the minors\' x0.5 (unrecognized regional powers included, as minor powers) stays',
    edits: [{ obj: NAVY, find: 'if = { limit = { is_country_type = unrecognized } multiply = 0.5 }', replace: `${T}: no x0.5 for an unrecognized country` },
      { obj: NAVY, find: 'if = { limit = { country_rank < rank_value:major_power } multiply = 0.5 }',
        replace: `if = {\n\t\tlimit = { country_rank < rank_value:unrecognized_major_power } ${T}: vanilla major_power\n\t\tmultiply = 0.5\n\t}` }] },
  { id: 'rec_marines', group: 'recognition', cls: 'simple', file: SV,
    why: 'the marines are not zeroed for an unrecognized country (vanilla: is_country_type = unrecognized in the zeroing OR), and the rank line zeroes below unrecognized_regional_power (3) instead of minor_power (4): an unrecognized regional power keeps the marines of a minor power',
    edits: [{ obj: MAR, find: 'country_rank < rank_value:minor_power is_country_type = unrecognized',
      replace: `country_rank < rank_value:unrecognized_regional_power ${T}: vanilla minor_power; no zeroing for an unrecognized country\n` }] },
  { id: 'rec_rank_terms', group: 'recognition', cls: 'simple', file: SV,
    why: 'the army\'s +10, the marines\' +2 and the navy\'s +10 for a major power (vanilla: country_rank = rank_value:major_power) apply to an unrecognized major power too',
    edits: [rankTerm(ARMY, 10), rankTerm(MAR, 2), rankTerm(NAVY, 10)] },
  { id: 'rec_innovation_threshold', group: 'recognition', cls: 'simple', file: RANKS,
    why: 'ai_innovation_critical_threshold: unrecognized_major_power 0.5 -> 0.80 (major_power\'s value), unrecognized_regional_power 0.25 -> 0.5 (minor_power\'s value), read from vanilla 1.15.3\'s 00_country_ranks.txt',
    edits: [{ obj: 'unrecognized_major_power', find: 'ai_innovation_critical_threshold = 0.5', replace: `ai_innovation_critical_threshold = 0.80 ${T}: major_power's (vanilla 0.5)\n` },
      { obj: 'unrecognized_regional_power', find: 'ai_innovation_critical_threshold = 0.25', replace: `ai_innovation_critical_threshold = 0.5 ${T}: minor_power's (vanilla 0.25)\n` }] },
  { id: 'rec_military_goods_stances', group: 'recognition', cls: 'simple', file: DS, requires: ['stance_no_deprecated_ships'],
    why: 'the aeroplanes, tanks, clippers and steamers stances (wants_high_supply) hold from rank_value:unrecognized_major_power instead of major_power (the manowars and ironclads stances are deleted by stance_no_deprecated_ships, which this rule requires)',
    edits: [stanceRank('aeroplanes = { stance = wants_high_supply trigger = { has_technology_researched = military_aviation'),
      stanceRank('tanks = { stance = wants_high_supply trigger = { has_technology_researched = mobile_armor'),
      stanceRank('clippers = { stance = wants_high_supply trigger = { has_technology_researched = navigation NAND = { has_technology_researched = ironclad_tech has_technology_researched = gantry_cranes } has_port_country = yes'),
      stanceRank('steamers = { stance = wants_high_supply trigger = { has_technology_researched = ironclad_tech has_technology_researched = gantry_cranes has_port_country = yes')] },
  { id: 'rec_ship_complexity', group: 'recognition', cls: 'simple', file: DS,
    why: 'max_ship_design_complexity (10 + rank_value - 4) is +1 for an unrecognized country: the rank_value gap of 1 between each unrecognized rank and its recognized counterpart (5 vs 6, 3 vs 4)',
    edits: [{ obj: DO, key: 'max_ship_design_complexity', find: 'add = { value = country_rank subtract = 4 }',
      replace: m => `${m}\n\t\tif = { ${T}: the rank_value gap to the recognized counterpart\n\t\t\tlimit = { is_country_type = unrecognized }\n\t\t\tadd = 1\n\t\t}` }] },
];
