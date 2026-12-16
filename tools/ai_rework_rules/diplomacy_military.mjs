// THE AI'S DIPLOMACY AND MILITARY (the AI rework's groups "diplomacy" and "military"). Bugs in vanilla's AI scores (a wargoal the treaty
// cannot keep, a rivalry read off the wrong country, a JE that never feeds its own score) and simple de-specialisations (no Britain-only
// navy, no strategy cut that a law or the economy already makes). Every value is literal, the vanilla anchor in `why`; no params.
const DS = 'common/ai_strategies/00_default_strategy.txt', DO = 'ai_strategy_default';
const DIP = 'common/ai_strategies/02_diplomatic_strategies.txt';
const SV = 'common/script_values/ai_script_values.txt';
const ARMY = 'wanted_army_size_script_value', NAVY = 'wanted_navy_size_script_value', MAR = 'wanted_marines_size_script_value';
const d = (key, find, replace, n) => ({ obj: DO, key, find, replace, n });
const T = '# PM & Tech Rehaul AI rework';

// the strategies of 02_diplomatic_strategies.txt whose infamy levels carry the nationalism multipliers (game 1.15.3), by key
const NAT_INFAMY = [
  ['ai_strategy_maintain_power_balance', ['undesirable_infamy_level', 'unacceptable_infamy_level']],
  ['ai_strategy_territorial_expansion', ['undesirable_infamy_level']],
  ['ai_strategy_colonial_expansion', ['undesirable_infamy_level', 'unacceptable_infamy_level']],
  ['ai_strategy_armed_isolationism', ['undesirable_infamy_level', 'unacceptable_infamy_level']],
  ['ai_strategy_economic_imperialism', ['undesirable_infamy_level', 'unacceptable_infamy_level']],
  ['ai_strategy_socialism_in_one_country', ['undesirable_infamy_level', 'unacceptable_infamy_level']],
  ['ai_strategy_anti_imperialism', ['undesirable_infamy_level', 'unacceptable_infamy_level']],
  ['ai_strategy_restore_natural_borders', ['undesirable_infamy_level']],
];
const NAT_MULT = 'if = { limit = { has_technology_researched = pan-nationalism } multiply = 1.5 } else_if = { limit = { has_technology_researched = nationalism } multiply = 1.25 }';
// the Britain-only branch of the navy and marine values (vanilla: a great power with its capital in England or on the North Sea coast)
const GB_CAPITAL = 'capital = { OR = { is_in_geographic_region = geographic_region_england_old is_in_geographic_region = geographic_region_north_sea_coast_old } }';
const gbBranch = (obj, gb, gp) => ({ obj,
  find: `if = { limit = { country_rank = rank_value:great_power ${GB_CAPITAL} } add = ${gb} } else_if = { limit = { country_rank = rank_value:great_power } add = ${gp} }`,
  replace: `if = { ${T}: no Britain-only +${gb}; every great power +${gp}\n\t\tlimit = { country_rank = rank_value:great_power }\n\t\tadd = ${gp}\n\t}` });

export default P => [
  // ---- diplomacy -------------------------------------------------------------------------------------------------------------------
  { id: 'dip_stances_uncapped', group: 'diplomacy', cls: 'simple', file: DS,
    why: 'the number of strategic regions with an active stance (1 + rank / 2 + navy / 25) is not capped at 10 (vanilla max = 10): a large navy and rank buy reach',
    edits: [d('max_active_stances', 'min = 1 max = 10', `min = 1 ${T}: vanilla max = 10 dropped`)] },
  { id: 'dip_no_bloc_antagonize_mult', group: 'diplomacy', cls: 'simple', file: DS,
    why: 'the antagonize secret goal is not x1.5 toward every country of another power bloc (most of the world once blocs form); the x2 toward the power-struggle rival stays, now reachable for a rival in another bloc too (vanilla: an else_if behind the x1.5)',
    edits: [d('secret_goal_scores',
      'if = { limit = { country_is_in_different_power_bloc = { TARGET = scope:target_country } } multiply = 1.5 } else_if = { limit = { country_is_power_struggle_rival = { TARGET = scope:target_country } } multiply = 2 }',
      `if = { ${T}: no x1.5 for another bloc; the rival's x2 stands alone\n\t\t\t\t\tlimit = { country_is_power_struggle_rival = { TARGET = scope:target_country } }\n\t\t\t\t\tmultiply = 2\n\t\t\t\t}`)] },
  { id: 'dip_regime_change_rival_subject', group: 'diplomacy', cls: 'bug', file: DS,
    why: 'regime change scores +10 against a rival, but vanilla reads the rivalry off scope:target_country.top_overlord, so every subject of a rival scores (the subject\'s regime is not the rival\'s): the rivalry is read off the target itself',
    edits: [d('wargoal_scores',
      'country_rank >= rank_value:major_power OR = { has_diplomatic_pact = { who = scope:target_country.top_overlord type = rivalry }',
      `country_rank >= rank_value:major_power\n\t\t\t\t\tOR = {\n\t\t\t\t\t\thas_diplomatic_pact = { ${T}: the target, not its overlord\n\t\t\t\t\t\t\twho = scope:target_country\n\t\t\t\t\t\t\ttype = rivalry\n\t\t\t\t\t\t}`)] },
  { id: 'dip_regime_change_no_leftist_econ', group: 'diplomacy', cls: 'bug', file: DS,
    why: 'regime change does not score +100 against a radical leftist ECONOMY: the wargoal installs a government, it does not change economic laws (the +100 against a radical leftist government stays)',
    edits: [d('wargoal_scores',
      'if = { limit = { AND = { has_radical_leftist_economy = no scope:target_country = { has_radical_leftist_economy = yes } } } add = { value = 100 multiply = { value = 1 add = scope:target_country.modifier:country_other_country_socialist_economy_hostility_impact_mult } } }',
      `${T}: no regime-change score for a leftist economy (the wargoal does not change economic laws)`)] },
  { id: 'dip_oregon_dispute', group: 'diplomacy', cls: 'bug', file: DS,
    why: 'the +50 state value on Washington, Idaho and Oregon applies during the Oregon border dispute (je_oregon) as well as je_conquer_oregon: vanilla scores only the later entry, so the AI ignores the states while the dispute that decides them runs',
    edits: [d('state_value', 'has_journal_entry = je_conquer_oregon',
      `OR = { ${T}: the border dispute too\n\t\t\t\t\t\thas_journal_entry = je_conquer_oregon\n\t\t\t\t\t\thas_journal_entry = je_oregon\n\t\t\t\t\t}`)] },
  { id: 'dip_bulgaria_crisis_only', group: 'diplomacy', cls: 'simple', file: DS,
    why: 'Russia\'s +200 for liberating Bulgaria applies only while the target holds the Great Eastern Crisis (vanilla: from the Eastern Question or pan-nationalism on, for good); the crisis\'s own +300 stays',
    edits: [d('liberate_country_scores',
      'c:RUS ?= this OR = { has_journal_entry = je_eastern_question_russia has_technology_researched = pan-nationalism }',
      m => `${m}\n\t\t\t\t\tscope:target_country = { has_journal_entry = je_great_eastern_crisis } ${T}: only during the crisis`)] },
  { id: 'dip_no_investment_rights_from_subjects', group: 'diplomacy', cls: 'bug', file: 'common/treaty_articles/07_foreign_investment_rights.txt',
    why: 'no wargoal for investment rights against a country without diplomatic autonomy (aggressive_diplomatic_plays_permitted = no): the article\'s requirement_to_maintain needs it on both sides, so the treaty would lapse at once (vanilla wargoal_score_multiplier: no such check)',
    edits: [{ obj: 'foreign_investment_rights', key: 'ai',
      find: 'OR = { gdp < 2000000 scope:target_country = { gdp < 500000 } } } multiply = 0 }',
      replace: m => `${m}\n\t\t\tif = { ${T}: the treaty cannot be kept with a country without diplomatic autonomy\n\t\t\t\tlimit = { scope:target_country = { aggressive_diplomatic_plays_permitted = no } }\n\t\t\t\tmultiply = 0\n\t\t\t}` }] },
  { id: 'dip_infamy_no_nationalism_scaling', group: 'diplomacy', cls: 'simple', file: DIP,
    why: 'the infamy a diplomatic strategy tolerates is not raised x1.5 by pan-nationalism / x1.25 by nationalism (vanilla, on the undesirable and unacceptable infamy levels of eight strategies): a technology does not make conquest cheaper in infamy',
    edits: NAT_INFAMY.flatMap(([obj, keys]) => keys.map(key => ({ obj, key, find: NAT_MULT, replace: `${T}: no nationalism scaling` }))) },

  // ---- military --------------------------------------------------------------------------------------------------------------------
  { id: 'mil_army_income_landlocked', group: 'military', cls: 'bug', file: SV,
    why: 'the army\'s income term (1 barracks per £2,500 a week, less a quarter of the coastal share) counts for a landlocked country too: vanilla requires coastal population > 0, so a landlocked country sizes its army on population alone; the formula is valid at 0 coastal population',
    edits: [{ obj: ARMY, find: 'limit = { cached_ai_incorporated_population > 0 cached_ai_incorporated_coastal_population > 0 }',
      replace: `limit = { ${T}: no coastal condition\n\t\t\tcached_ai_incorporated_population > 0\n\t\t}` }] },
  { id: 'mil_no_british_isles_shift', group: 'military', cls: 'simple', file: SV,
    why: 'no special case for a capital in England or on the North Sea coast: the army\'s x0.75 goes, the navy\'s +100 becomes any great power\'s +25 and the marines\' +10 any great power\'s +5',
    edits: [{ obj: ARMY, find: 'if = { limit = { capital ?= { OR = { is_in_geographic_region = geographic_region_england_old is_in_geographic_region = geographic_region_north_sea_coast_old } } } multiply = 0.75 }',
      replace: `${T}: no x0.75 for a capital in the British Isles` },
      gbBranch(NAVY, 100, 25), gbBranch(MAR, 10, 5)] },
  { id: 'mil_paraguay_barracks', group: 'military', cls: 'simple', file: SV,
    why: 'the army-size floor is 20 barracks while Paraguay\'s modernisation entry runs and its army reform is not done (the reform button needs a level-20 barracks; paraguay_army_reform_global_var marks it done), beside vanilla\'s floors for the Sick Man\'s army (125) and Prussia of the Balkans (35)',
    edits: [{ obj: ARMY, find: 'if = { limit = { has_journal_entry = je_prussia_of_the_balkans } value = 35 }',
      replace: m => `${m}\n\t\tif = { ${T}: the army reform button needs 20 barracks\n\t\t\tlimit = {\n\t\t\t\thas_journal_entry = je_modernizing_paraguay\n\t\t\t\tNOT = { has_global_variable = paraguay_army_reform_global_var }\n\t\t\t}\n\t\t\tvalue = 20\n\t\t}` }] },
  { id: 'mil_navy_isolationism_law', group: 'military', cls: 'simple', file: SV,
    why: 'the navy\'s x0.75 follows the Isolationism law, not the armed-isolationism strategy (value unchanged): a closed economy has less trade to guard',
    edits: [{ obj: NAVY, find: 'if = { limit = { has_strategy = ai_strategy_armed_isolationism } multiply = 0.75 }',
      replace: `if = { ${T}: the law, not the strategy\n\t\tlimit = { has_law_or_variant = law_type:law_isolationism }\n\t\tmultiply = 0.75\n\t}` }] },
  { id: 'mil_navy_no_mandate_cut', group: 'military', cls: 'simple', file: SV,
    why: 'the Mandate of Heaven strategy does not cut the navy to a quarter (vanilla x0.25) nor the marines to zero',
    edits: [{ obj: NAVY, find: 'if = { limit = { has_strategy = ai_strategy_maintain_mandate_of_heaven } multiply = 0.25 }', replace: `${T}: no navy cut for the Mandate of Heaven` },
      { obj: MAR, find: 'is_country_type = unrecognized has_strategy = ai_strategy_maintain_mandate_of_heaven }',
        replace: `is_country_type = unrecognized ${T}: no zeroing for the Mandate of Heaven\n\t\t\t}` }] },
  { id: 'mil_first_aid_after_hospitals', group: 'military', cls: 'simple', file: 'common/mobilization_options/00_mobilization_option.txt',
    why: 'at peace with Modern Nursing the AI drops first aid (ai_weight 0; vanilla 1 always): the two medic options exclude each other, so a formation kept on first aid never takes the field hospitals (twice the recovery) the technology unlocks',
    edits: [{ obj: 'mobilization_option_first_aid', key: 'ai_weight', find: 'value = 1',
      replace: `value = 1\n\t\tif = { ${T}: make way for the field hospitals\n\t\t\tlimit = {\n\t\t\t\thas_technology_researched = modern_nursing\n\t\t\t\tis_at_war = no\n\t\t\t}\n\t\t\tmultiply = 0\n\t\t}` }] },
];
