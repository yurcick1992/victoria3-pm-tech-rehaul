// THE AI'S POLITICS, LAWS AND JAPAN, the AI rework's groups "politics", "laws" and "japan" (tools/emit_ai_rework.mjs).
// Kuromi's intent, in our words: the AI's political strategies stop working against the peasantry and against laws they could pass, the
// law weights lose two copy-paste defects, the AI does not rig elections, and Japan's AI gets through the Meiji Restoration as its own
// strategy means it to. Values are vanilla's own sibling values, named in each rule's `why`. Never `ai_will_do` of a law (petitions read it).
const STRAT = 'common/ai_strategies/03_political_strategies.txt';
const ECON = 'common/laws/01_economic_system.txt', LAND = 'common/laws/01_land_reform.txt', POWER = 'common/laws/00_distribution_of_power.txt';
const RIG = 'events/iberia_events/ip4_election_rigging.txt', MEIJI_BUTTONS = 'common/scripted_buttons/07_meiji_buttons.txt';
const TAG = '# PM & Tech Rehaul AI rework';
const MEIJI = 'ai_strategy_meiji_restoration';

// min_law_chance_to_pass base values above 10 in vanilla 1.15.3 (the rest already sit at 10)
const MIN_LAW = [['ai_strategy_conservative_agenda', 20], ['ai_strategy_reactionary_agenda', 20], ['ai_strategy_egalitarian_agenda', 15],
  ['ai_strategy_nationalist_agenda', 20], ['ai_strategy_consolidation_agenda', 20], ['ai_strategy_maintain_mandate_of_heaven', 50]];

// a rigging option's ai_chance in both caciquismo events (base 5, minus 1 per 0.1 of electoral confidence under 0.5)
const RIG_CHANCE = `ai_chance = { base = 5
  modifier = { trigger = { ROOT.electoral_confidence < 0.50 } add = -1 }
  modifier = { trigger = { ROOT.electoral_confidence < 0.40 } add = -1 }
  modifier = { trigger = { ROOT.electoral_confidence < 0.30 } add = -1 }
  modifier = { trigger = { ROOT.electoral_confidence < 0.20 } add = -1 } }`;
const NO_RIG = `ai_chance = {\n\t\t\tbase = 0 ${TAG}: the AI never rigs an election (vanilla base 5)\n\t\t}`;

export default P => [
  // ---- politics
  { id: 'pol_no_anti_rural', group: 'politics', cls: 'simple', file: STRAT,
    why: 'the progressive and nationalist agendas no longer list ig_rural_folk as an IG to work against: the peasantry is most of the population, and opposing it keeps the AI from the land reforms and suffrage its own strategy wants (vanilla: rural folk is anti in both, beside landowners / trade unions)',
    edits: [
      { obj: 'ai_strategy_progressive_agenda', key: 'anti_interest_groups', find: 'ig_rural_folk', replace: `${TAG}: ig_rural_folk removed` },
      { obj: 'ai_strategy_nationalist_agenda', key: 'anti_interest_groups', find: 'ig_rural_folk', replace: `${TAG}: ig_rural_folk removed` }] },
  { id: 'pol_nationalist_regress', group: 'politics', cls: 'simple', file: STRAT,
    why: "the nationalist agenda's max_regressiveness base 50 -> 100, the reactionary agenda's value: a nationalist government may pass the restrictive laws its own pro movements (fascist, corporatist) ask for",
    edits: [{ obj: 'ai_strategy_nationalist_agenda', key: 'max_regressiveness', find: 'value = 50', replace: `value = 100 ${TAG} (vanilla 50; the reactionary agenda's 100)` }] },
  { id: 'pol_min_law_chance', group: 'politics', cls: 'simple', file: STRAT,
    why: "min_law_chance_to_pass base -> 10 in every political strategy that sits above it (conservative 20, reactionary 20, egalitarian 15, nationalist 20, consolidation 20, the Mandate of Heaven 50: a bespoke brake on Qing, removed by §10.154); 10 is vanilla's own lowest base (progressive, Tanzimat, Meiji, great reforms, confrontation). The multipliers stay. The default strategy is not in this file",
    edits: MIN_LAW.map(([obj, v]) => ({ obj, key: 'min_law_chance_to_pass', find: `value = ${v}`, replace: `value = 10 ${TAG} (vanilla ${v})` })) },
  { id: 'qing_moh_change_law_chance', group: 'qing', cls: 'simple', file: STRAT,
    why: 'the Mandate of Heaven strategy (Qing only) tries a law change at the reactionary agenda\'s base chance, 3.5, not 1: a bespoke brake on acting, removed by §10.154 (its political direction - progressiveness range, interest groups, movements - and its revolution aversion stay: goals, not brakes)',
    edits: [{ obj: 'ai_strategy_maintain_mandate_of_heaven', key: 'change_law_chance', find: 'value = 1', replace: `value = 3.5 ${TAG} (vanilla 1; the reactionary agenda\'s base, §10.154)` }] },
  { id: 'qing_moh_generic', group: 'qing', cls: 'simple', file: STRAT, requires: ['pol_min_law_chance'],
    why: 'the Mandate of Heaven strategy (Qing only) acts like the generic strategy closest in direction, the conservative agenda (keep the existing order; the reactionary agenda rolls it back): its revolution aversion, minimum law chance, progressiveness range and change-law chance are the conservative agenda\'s blocks as the live text stands at build time (after pol_min_law_chance), never hard-coded; its interest groups, movements, institution scores, weight and possible stay. §10.154 as redone (the generic treatment of a country in the same situation), judged by measurement',
    edits: ['revolution_aversion', 'min_law_chance_to_pass', 'max_progressiveness', 'max_regressiveness', 'change_law_chance']
      .map(key => ({ obj: 'ai_strategy_maintain_mandate_of_heaven', key, copyFrom: 'ai_strategy_conservative_agenda' })) },
  { id: 'no_election_rigging', group: 'politics', cls: 'simple', file: RIG,
    why: "the AI never takes an option that rigs an election in either caciquismo event (caciquismo.1 a/b/c/e, caciquismo.2 a/b/c/e/g: base 5 -> 0); the options that decline or abolish (base 20) stay as they are. Rigging costs legitimacy for a party's momentum and the AI cannot weigh the spiral",
    edits: [
      { obj: 'caciquismo.1', find: RIG_CHANCE, replace: NO_RIG, n: 4 },
      { obj: 'caciquismo.2', find: RIG_CHANCE, replace: NO_RIG, n: 5 }] },

  // ---- laws
  { id: 'law_agrarianism_russia', group: 'laws', cls: 'bug', file: ECON,
    why: "law_agrarianism's je_great_reforms_serfdom term (+1000) also requires Traditionalism, like the matching terms of interventionism and laissez-faire: without it Russia's AI is pulled back to Agrarianism from any economic law while the Great Reforms run",
    edits: [{ obj: 'law_agrarianism', key: 'ai_enact_weight_modifier', find: 'limit = { has_journal_entry = je_great_reforms_serfdom } add = 1000',
      replace: `limit = {\n\t\t\t\thas_journal_entry = je_great_reforms_serfdom\n\t\t\t\thas_law_or_variant = law_type:law_traditionalism ${TAG}: as interventionism and laissez-faire\n\t\t\t}\n\t\t\tadd = 1000` }] },
  { id: 'law_peasant_proprietorship_stance', group: 'laws', cls: 'bug', file: LAND,
    why: "law_peasant_proprietorship's 'get out of Serfdom' term reads the movements' enactment stance on law_commercialized_agriculture (copied from that law); it should read the stance on law_peasant_proprietorship itself, as every sibling law's term reads its own",
    edits: [{ obj: 'law_peasant_proprietorship', key: 'ai_enact_weight_modifier', find: 'law_enactment_stance = { law = law_type:law_commercialized_agriculture',
      replace: `law_enactment_stance = {\n\t\t\t\t\t\t\tlaw = law_type:law_peasant_proprietorship ${TAG} (vanilla: law_commercialized_agriculture)` }] },

  // ---- japan
  { id: 'japan_meiji_regress', group: 'japan', cls: 'simple', file: STRAT,
    why: "the Meiji strategy's max_regressiveness base 25 -> 50: law_closed_borders (progressiveness -50) sits 50 below law_migration_controls (0), so with 25 the strategy could never pass it",
    edits: [{ obj: MEIJI, key: 'max_regressiveness', find: 'value = 25', replace: `value = 50 ${TAG} (vanilla 25)` }] },
  { id: 'japan_meiji_petty_bourgeoisie', group: 'japan', cls: 'simple', file: STRAT,
    why: "the Meiji strategy counts ig_petty_bourgeoisie among its pro interest groups beside the intelligentsia and the industrialists (vanilla: those two only)",
    edits: [{ obj: MEIJI, key: 'pro_interest_groups', find: 'ig_intelligentsia ig_industrialists',
      replace: `ig_intelligentsia\n\t\tig_industrialists\n\t\tig_petty_bourgeoisie ${TAG}` }] },
  { id: 'japan_meiji_eligible', group: 'japan', cls: 'simple', file: STRAT,
    why: "the Meiji strategy is possible once the emperor rules Japan (no law_bakufu) with Emperor Meiji himself (template JAP_meiji_yamato) on the throne, not only while je_meiji_main exists (vanilla)",
    edits: [{ obj: MEIJI, key: 'possible', find: 'has_journal_entry = je_meiji_main',
      replace: `OR = { ${TAG}: also once Emperor Meiji rules (vanilla: je_meiji_main only)\n\t\t\thas_journal_entry = je_meiji_main\n\t\t\tAND = {\n\t\t\t\tc:JAP ?= this\n\t\t\t\tNOT = { has_law = law_type:law_bakufu }\n\t\t\t\truler ?= { has_template = JAP_meiji_yamato }\n\t\t\t}\n\t\t}` }] },
  { id: 'japan_no_early_petition', group: 'japan', cls: 'bug', file: MEIJI_BUTTONS,
    why: "the AI does not proclaim the imperial restoration under kobu gattai before the imperial marriage (vanilla: -6, outweighed by the other terms); and the radicalism terms test MILITANT before PROTESTING (vanilla tests PROTESTING first, so the MILITANT else_if, +25, never fires)",
    edits: [
      { obj: 'je_meiji_restoration_proclaim_imperial_restoration', key: 'ai_chance',
        find: `if = { limit = { any_political_movement = { is_political_movement_type = movement_meiji_restorationist political_movement_radicalism > define:NPolitics|RADICALISM_PROTESTING_THRESHOLD } } add = 5 }
          else_if = { limit = { any_political_movement = { is_political_movement_type = movement_meiji_restorationist political_movement_radicalism > define:NPolitics|RADICALISM_MILITANT_THRESHOLD } } add = 25 }`,
        replace: `if = { ${TAG}: MILITANT tested first (vanilla tests PROTESTING first, so this term never fired)
			limit = {
				any_political_movement = {
					is_political_movement_type = movement_meiji_restorationist
					political_movement_radicalism > define:NPolitics|RADICALISM_MILITANT_THRESHOLD
				}
			}
			add = 25
		}
		else_if = {
			limit = {
				any_political_movement = {
					is_political_movement_type = movement_meiji_restorationist
					political_movement_radicalism > define:NPolitics|RADICALISM_PROTESTING_THRESHOLD
				}
			}
			add = 5
		}` },
      { obj: 'je_meiji_restoration_proclaim_imperial_restoration', key: 'ai_chance',
        find: 'has_variable = kobu_gattai NOT = { has_variable = japan_completed_imperial_marriage } } add = -6',
        replace: `has_variable = kobu_gattai\n\t\t\t\tNOT = {\n\t\t\t\t\thas_variable = japan_completed_imperial_marriage\n\t\t\t\t}\n\t\t\t}\n\t\t\tmultiply = 0 ${TAG}: never before the imperial marriage (vanilla add = -6)` }] },
  { id: 'japan_no_bakufu_revert', group: 'japan', cls: 'simple', file: POWER,
    why: "law_bakufu's AI enact weight is -1000 (vanilla's 'never' scale is +-1000) while je_meiji_restoration runs: the AI never moves back to the shogunate during the restoration",
    edits: [{ obj: 'law_bakufu', key: 'ai_enact_weight_modifier', find: 'value = 0',
      replace: `value = 0\n\t\tif = { ${TAG}: never back to the shogunate during the restoration\n\t\t\tlimit = { has_journal_entry = je_meiji_restoration }\n\t\t\tadd = -1000\n\t\t}` }] },
];
