// THE AI'S ECONOMY: goods stances, the administrative (economic) strategies, research weights and building desire - the AI rework's groups
// "market", "strategies", "tech" and "buildings". Rebuilt from vanilla 1.15.3's own text and this mod's needs; values are vanilla's sibling
// values (stated in each rule's `why`), never another mod's.
// Files our build already owns (00_default_strategy.txt, 01_admin_strategies.txt, 10_production.txt) are edited on the built copy, so the
// finds below are written against that text (the pmr_ triggers in the stances, the admin strategies' added subsidies blocks, the
// research-entry terms in ai_weight).
const DEF = 'common/ai_strategies/00_default_strategy.txt', ADM = 'common/ai_strategies/01_admin_strategies.txt';
const PROD = 'common/technology/technologies/10_production.txt';
const D = 'ai_strategy_default', AGR = 'ai_strategy_agricultural_expansion', PLA = 'ai_strategy_plantation_economy',
  RES = 'ai_strategy_resource_expansion', IND = 'ai_strategy_industrial_expansion', PLC = 'ai_strategy_placate_population',
  COL = 'ai_strategy_colonial_extraction', MON = 'ai_strategy_montenegro_admin';
const TAG = '# PM & Tech Rehaul AI rework';
const ds = (find, replace, n) => ({ obj: D, key: 'goods_stances', find, replace, n });
// a stance block with a trigger, in the default strategy's own form
const stance = (good, trig, note) => `\t\t${good} = { ${TAG}: ${note}\n\t\t\tstance = wants_high_supply\n\t\t\ttrigger = {\n\t\t\t\t${trig}\n\t\t\t}\n\t\t}\n`;
const GRAIN = 'grain = { stance = wants_high_supply trigger = { has_famine = yes } }';
const GRAIN_TXT = '\t\tgrain = {\n\t\t\tstance = wants_high_supply\n\t\t\ttrigger = {\n\t\t\t\thas_famine = yes\n\t\t\t}\n\t\t}';
const REGION_EU_NA = 'if = { limit = { OR = { is_in_geographic_region = geographic_region_europe is_in_geographic_region = geographic_region_north_america } } add = 20 }';
const orTrig = (a, b, note) => `OR = { ${TAG}: ${note}\n\t\t\t\t\thas_technology_researched = ${a}\n\t\t\t\t\thas_technology_researched = ${b}\n\t\t\t\t}`;

export default P => [
  // ---------------------------------------------------------------- market: the default strategy's goods stances
  { id: 'stance_no_population', group: 'market', cls: 'simple', file: DEF,
    why: 'the silk and hardwood stances (wants_high_supply while the country has a textile / furniture industry) drop vanilla\'s `total_population >= 1000000`: whether an industry needs its input does not depend on the country\'s population',
    edits: [ds('total_population >= 1000000', '', 2)] },
  { id: 'stance_telephone_central_planning', group: 'market', cls: 'bug', file: DEF,
    why: 'the telephones stance is for government administrations, which use telephones only in pm_switch_boards, unlocked by central_planning; vanilla gates it on `telephone`, long before an administration can use one',
    edits: [ds('telephones = { stance = wants_high_supply trigger = { has_building = building_government_administration has_technology_researched = telephone } }',
      `telephones = {\n\t\t\tstance = wants_high_supply\n\t\t\ttrigger = {\n\t\t\t\thas_building = building_government_administration\n\t\t\t\thas_technology_researched = central_planning ${TAG}: pm_switch_boards (vanilla telephone)\n\t\t\t}\n\t\t}`)] },
  { id: 'stance_no_deprecated_ships', group: 'market', cls: 'bug', file: DEF,
    why: 'the manowars and ironclads stances go: no production method makes or uses either good since game 1.13, so the stances only steer trade toward dead goods',
    edits: [ds('manowars = { stance = wants_high_supply trigger = { has_technology_researched = admiralty NAND = { has_technology_researched = ironclad_tech has_technology_researched = gantry_cranes } has_port_country = yes country_rank >= rank_value:major_power } }', ''),
      ds('ironclads = { stance = wants_high_supply trigger = { has_technology_researched = ironclad_tech has_technology_researched = gantry_cranes has_port_country = yes country_rank >= rank_value:major_power } }', '')] },
  { id: 'stance_construction_goods', group: 'market', cls: 'simple', file: DEF,
    why: 'the construction sector\'s inputs are wanted from the technology that brings them into its methods, at wants_high_supply (the stance vanilla\'s default gives paper, engines, coal, oil, copper and electricity - goods the AI must have on hand): iron and tools with urban_planning (iron frames); steel, glass and explosives with steel_frame_buildings; electricity with arc_welding, ORed into its vanilla electrical_generation stance (arc_welding does not require electrical_generation). Neither iron nor steel has a vanilla stance: this rule creates both, and stance_naval_goods (which requires this rule) ORs its technologies into them. Fabric and wood left out',
    edits: [ds(GRAIN, (
      stance('iron', 'has_technology_researched = urban_planning', 'iron frames') +
      stance('tools', 'has_technology_researched = urban_planning', 'iron frames') +
      stance('steel', 'has_technology_researched = steel_frame_buildings', 'steel frames') +
      stance('glass', 'has_technology_researched = steel_frame_buildings', 'steel frames') +
      stance('explosives', 'has_technology_researched = steel_frame_buildings', 'steel frames') + GRAIN_TXT).replace(/^\t+/, '')),
      ds('electricity = { stance = wants_high_supply trigger = { has_technology_researched = electrical_generation } }',
        `electricity = {\n\t\t\tstance = wants_high_supply\n\t\t\ttrigger = {\n\t\t\t\t${orTrig('electrical_generation', 'arc_welding', 'arc-welded construction')}\n\t\t\t}\n\t\t}`)] },
  { id: 'stance_naval_goods', group: 'market', cls: 'simple', file: DEF, requires: ['stance_construction_goods'],
    why: 'the navy\'s goods are wanted from the technology that brings them into the shipyards: engines with ironclad_tech (ORed into the vanilla railways stance; ironclad_tech does not require railways), hardwood with drydocks (ORed into the furniture-industry condition; without stance_no_population the population line still applies to both). iron with ironclad_tech and steel with monitor_tech, ORed into the stances stance_construction_goods creates (vanilla has none for either; this rule requires that one)',
    edits: [ds('engines = { stance = wants_high_supply trigger = { has_technology_researched = railways } }',
      `engines = {\n\t\t\tstance = wants_high_supply\n\t\t\ttrigger = {\n\t\t\t\t${orTrig('railways', 'ironclad_tech', 'ironclad engines')}\n\t\t\t}\n\t\t}`),
      ds('iron = { stance = wants_high_supply trigger = { has_technology_researched = urban_planning } }',
        `iron = { ${TAG}: iron frames; ironclad hulls\n\t\t\tstance = wants_high_supply\n\t\t\ttrigger = {\n\t\t\t\t${orTrig('urban_planning', 'ironclad_tech', 'iron frames; ironclad hulls')}\n\t\t\t}\n\t\t}`),
      ds('steel = { stance = wants_high_supply trigger = { has_technology_researched = steel_frame_buildings } }',
        `steel = { ${TAG}: steel frames; monitors\n\t\t\tstance = wants_high_supply\n\t\t\ttrigger = {\n\t\t\t\t${orTrig('steel_frame_buildings', 'monitor_tech', 'steel frames; monitors')}\n\t\t\t}\n\t\t}`),
      ds('pmr_has_furniture_nc = yes', `OR = { ${TAG}: drydocks' hulls\n\t\t\t\t\tpmr_has_furniture_nc = yes\n\t\t\t\t\thas_technology_researched = drydocks\n\t\t\t\t}`)] },

  // ---------------------------------------------------------------- strategies: the administrative strategies
  { id: 'admin_placate_opium_crisis', group: 'strategies', cls: 'simple', file: ADM,
    why: 'Placate the Masses refuses opium only during the opium crisis (je_opium_obsession), not everywhere and always',
    edits: [{ obj: PLC, key: 'goods_stances', find: 'opium = { stance = does_not_want }',
      replace: `opium = { stance = does_not_want trigger = { has_journal_entry = je_opium_obsession } } ${TAG}` }] },
  { id: 'admin_rubber_export', group: 'strategies', cls: 'simple', file: ADM,
    why: 'rubber is exported like the other plantation and extracted goods by the resource-expansion, plantation-economy and colonial-extraction strategies (vanilla lists the others and leaves rubber out)',
    edits: [RES, PLA, COL].map(obj => ({ obj, key: 'goods_stances', find: 'goods_stances = {',
      replace: `goods_stances = {\n\t\trubber = { stance = wants_export } ${TAG}` })) },
  { id: 'admin_agri_exports', group: 'strategies', cls: 'simple', file: ADM,
    why: 'agricultural expansion exports what its farms make, not liquor (a factory good); wine only where the state religion is not Sunni, Shia or Ibadi, meat only where it is not Hindu (country_has_state_religion, the form of vanilla\'s AI triggers)',
    edits: [{ obj: AGR, key: 'goods_stances', find: 'liquor = { stance = wants_export }', replace: '' },
      { obj: AGR, key: 'goods_stances', find: 'wine = { stance = wants_export }',
        replace: `wine = { stance = wants_export trigger = { NOR = { country_has_state_religion = rel:sunni country_has_state_religion = rel:shiite country_has_state_religion = rel:ibadi } } } ${TAG}` },
      { obj: AGR, key: 'goods_stances', find: 'meat = { stance = wants_export }',
        replace: `meat = { stance = wants_export trigger = { NOT = { country_has_state_religion = rel:hindu } } } ${TAG}` }] },
  { id: 'admin_industrialize_exports', group: 'strategies', cls: 'simple', file: ADM,
    why: 'industrial expansion exports its late manufactures once it can make them: automobiles with combustion_engine (pm_automobile_production), telephones with telephone (the electrics industry\'s building technology; pm_telephones has none), radios with radio (pm_radios). Engines untouched: the strategy already has an engines stance (journal-entry gated)',
    edits: [{ obj: IND, key: 'goods_stances', find: 'goods_stances = {',
      replace: `goods_stances = {\n\t\tautomobiles = { stance = wants_export trigger = { has_technology_researched = combustion_engine } } ${TAG}\n\t\ttelephones = { stance = wants_export trigger = { has_technology_researched = telephone } } ${TAG}\n\t\tradios = { stance = wants_export trigger = { has_technology_researched = radio } } ${TAG}` }] },
  { id: 'admin_no_negative_bg', group: 'strategies', cls: 'simple', file: ADM,
    why: 'no strategy weighs a building group below 1 (vanilla: manufacturing 0.5 under agricultural expansion, the plantation economy and the Montenegro strategy; oil, mining and construction 0.5 and manufacturing 0.25 under Placate the Masses): a strategy may favour its own groups, never talk the AI out of a building that pays',
    edits: [{ obj: AGR, key: 'building_group_weights', find: 'bg_manufacturing = 0.5', replace: '' },
      { obj: PLA, key: 'building_group_weights', find: 'bg_manufacturing = 0.5', replace: '' },
      { obj: PLC, key: 'building_group_weights', find: 'bg_oil_extraction = 0.5 bg_mining = 0.5 bg_construction = 0.5 bg_manufacturing = 0.25', replace: '' },
      { obj: MON, key: 'building_group_weights', find: 'bg_manufacturing = 0.5', replace: '' }] },
  { id: 'default_no_bg_weight', group: 'strategies', cls: 'simple', file: DEF,
    why: 'the default strategy weighs no building group (vanilla bg_agriculture 1.25 for every AI country, whatever its strategy); the block held only that entry and goes whole',
    edits: [{ obj: D, key: 'building_group_weights', find: 'building_group_weights = { bg_agriculture = 1.25 }', replace: '' }] },
  { id: 'admin_soften_agri_weights', group: 'strategies', cls: 'econ', file: ADM,
    why: 'the agricultural and plantation strategies\' positive group weights halfway to 1: 2.0 -> 1.5, 1.5 -> 1.25 (agriculture, ranching, fishing, plantations)',
    edits: [{ obj: AGR, key: 'building_group_weights', find: 'bg_agriculture = 2.0', replace: `bg_agriculture = 1.5 ${TAG} (vanilla 2.0)` },
      { obj: AGR, key: 'building_group_weights', find: 'bg_ranching = 2.0', replace: `bg_ranching = 1.5 ${TAG} (vanilla 2.0)` },
      { obj: AGR, key: 'building_group_weights', find: 'bg_fishing = 1.5', replace: `bg_fishing = 1.25 ${TAG} (vanilla 1.5)` },
      { obj: AGR, key: 'building_group_weights', find: 'bg_plantations = 1.5', replace: `bg_plantations = 1.25 ${TAG} (vanilla 1.5)` },
      { obj: PLA, key: 'building_group_weights', find: 'bg_plantations = 2.0', replace: `bg_plantations = 1.5 ${TAG} (vanilla 2.0)` }] },
  { id: 'admin_agri_logging_whaling', group: 'strategies', cls: 'econ', file: ADM,
    why: 'agricultural expansion also favours logging and whaling at 1.25 (fishing\'s softened value): rural jobs that need little infrastructure, like the fishing it already favours',
    edits: [{ obj: AGR, key: 'building_group_weights', find: 'building_group_weights = {',
      replace: `building_group_weights = {\n\t\tbg_logging = 1.25 ${TAG}\n\t\tbg_whaling = 1.25 ${TAG}` }] },
  { id: 'admin_plantation_no_isolationism', group: 'strategies', cls: 'simple', file: ADM,
    why: 'the plantation economy is an export strategy: not possible under Isolationism, which forbids the trade it lives on',
    edits: [{ obj: PLA, key: 'possible', find: 'possible = {',
      replace: `possible = {\n\t\tNOT = { has_law_or_variant = law_type:law_isolationism } ${TAG}` }] },
  { id: 'admin_industrialize_possible', group: 'strategies', cls: 'bug', file: ADM,
    why: 'industrial expansion is not possible where industry is banned (law_industry_banned) or under the extraction economy (law_extraction_economy); vanilla gives it no possible block, so such a country could pick a strategy it cannot carry out',
    edits: [{ obj: IND, find: 'type = administrative',
      replace: `type = administrative\n\n\tpossible = { ${TAG}\n\t\tNOT = { has_law_or_variant = law_type:law_industry_banned }\n\t\tNOT = { has_law_or_variant = law_type:law_extraction_economy }\n\t}` }] },
  { id: 'admin_weights_no_region', group: 'strategies', cls: 'econ', file: ADM,
    why: 'the choice among the agricultural, plantation, resource and industrial strategies does not depend on geography (vanilla +20 for listed regions) or on being unrecognized (vanilla x0.5 plantation and resource, x0.25 industrial); the literacy, railways, interest-group, journal-entry and other terms stay',
    edits: [{ obj: AGR, key: 'weight', find: 'if = { limit = { OR = { is_in_geographic_region = geographic_region_europe is_in_geographic_region = geographic_region_north_america is_in_geographic_region = geographic_region_east_asia is_in_geographic_region = geographic_region_middle_east is_in_geographic_region = geographic_region_central_asia_old capital.region = sr:region_oceania } } add = 20 }', replace: '' },
      { obj: PLA, key: 'weight', find: 'if = { limit = { OR = { is_in_geographic_region = geographic_region_south_america is_in_geographic_region = geographic_region_central_america_old is_in_geographic_region = geographic_region_india is_in_geographic_region = geographic_region_south_east_asia is_in_geographic_region = geographic_region_dixie_old } } add = 20 }', replace: '' },
      { obj: PLA, key: 'weight', find: 'if = { limit = { is_country_type = unrecognized } multiply = 0.5 }', replace: '' },
      { obj: RES, key: 'weight', find: REGION_EU_NA, replace: '' },
      { obj: RES, key: 'weight', find: 'if = { limit = { is_country_type = unrecognized } multiply = 0.5 }', replace: '' },
      { obj: IND, key: 'weight', find: REGION_EU_NA, replace: '' },
      { obj: IND, key: 'weight', find: 'if = { limit = { is_country_type = unrecognized } multiply = 0.25 }', replace: '' }] },
  { id: 'admin_placate_neutral_tax', group: 'strategies', cls: 'simple', file: ADM,
    why: 'Placate the Masses sets no tax levels (vanilla desired low, max medium, min very low): the default strategy\'s budget logic decides taxes',
    edits: [{ obj: PLC, find: 'desired_tax_level = low max_tax_level = medium min_tax_level = very_low', replace: '' }] },

  // ---------------------------------------------------------------- tech: research weights
  { id: 'tech_railways_prereqs', group: 'tech', cls: 'econ', file: PROD,
    why: 'mechanical_tools, a prerequisite of railways, gets railways\' own weight terms (+2 at unrecognized major power rank or above, +2 under the industrial or resource strategy), so the AI does not stall on the way to railways; atmospheric_engine, the other prerequisite, already carries both terms in vanilla and is left alone',
    edits: [{ obj: 'mechanical_tools', key: 'ai_weight', find: 'ai_weight = { value = 1',
      replace: `ai_weight = {\n\t\tvalue = 1\n\n\t\tif = { ${TAG}: railways' terms\n\t\t\tlimit = {\n\t\t\t\tcountry_rank >= rank_value:unrecognized_major_power\n\t\t\t}\n\t\t\tadd = 2\n\t\t}\n\n\t\tif = { ${TAG}: railways' terms\n\t\t\tlimit = {\n\t\t\t\tOR = {\n\t\t\t\t\thas_strategy = ai_strategy_industrial_expansion\n\t\t\t\t\thas_strategy = ai_strategy_resource_expansion\n\t\t\t\t}\n\t\t\t}\n\t\t\tadd = 2\n\t\t}` }] },
  { id: 'tech_steam_turbine', group: 'tech', cls: 'econ', file: PROD,
    why: 'steam_turbine\'s base weight 1 -> 3 (vanilla 1.15.3\'s base for telephone): it unlocks the coal-fired power plant',
    edits: [{ obj: 'steam_turbine', key: 'ai_weight', find: 'ai_weight = { value = 1',
      replace: `ai_weight = {\n\t\tvalue = 3 ${TAG} (vanilla 1): coal-fired power plants` }] },

  // ---------------------------------------------------------------- buildings: building desire
  { id: 'bld_construction_sector_iron', group: 'buildings', cls: 'econ', file: 'common/buildings/13_construction.txt',
    why: 'the construction sector\'s desire (vanilla a flat 1000) x1.5 in a state of at least 250,000 people with iron-mine slots (has_potential_resource = building_iron_mine; a building\'s ai_value is read in state scope, as the monuments\' reads state_population): construction near its iron. It replaces the engine\'s own 250k x1.5 first-level bonus, switched off by a define elsewhere',
    edits: [{ obj: 'building_construction_sector', find: 'ai_value = 1000',
      replace: `ai_value = { ${TAG}\n\t\tvalue = 1000\n\t\tif = {\n\t\t\tlimit = {\n\t\t\t\tstate_population >= 250000\n\t\t\t\thas_potential_resource = building_iron_mine\n\t\t\t}\n\t\t\tmultiply = 1.5\n\t\t}\n\t}` }] },
  { id: 'bld_statue_monument_rule', group: 'buildings', cls: 'simple', file: 'common/buildings/08_monuments.txt',
    why: 'the power-bloc statue is not built (desire x0) when the monument-effects game rule is not its default, allow_monument_effects: a statue without its effects is a pure cost',
    edits: [{ obj: 'building_power_bloc_statue', key: 'ai_value', find: 'limit = { country_rank < rank_value:great_power } multiply = 0.5 } }',
      replace: `limit = { country_rank < rank_value:great_power }\n\t\t\t\tmultiply = 0.5\n\t\t\t}\n\t\t}\n\n\t\tif = { ${TAG}: no monument effects, no statue\n\t\t\tlimit = { NOT = { has_game_rule = allow_monument_effects } }\n\t\t\tmultiply = 0\n\t\t}` }] },
];
