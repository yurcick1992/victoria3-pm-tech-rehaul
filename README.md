# No Free Upgrades: An industrial realism overhaul — a Victoria 3 mod

Its working name, PM & Tech Rehaul, survives in this repository and in every identifier (the mod folder `pm_tech_rehaul`, the id
`com.yurcick.pm_tech_rehaul`, the `PM_TECH_REHAUL` log lines).

For **Victoria 3 1.15 ("Ivan-Chai"; mod 1.2.0 is built on 1.15.3)**. It makes a technological edge actually matter. In seventeen
manufacturing industries each of vanilla's main production methods becomes **its own tech-gated
building** (a rung), and every newer rung makes more per worker and per unit of capital than the one
before, so modern factories drive obsolete ones out of the market — and modernising costs **capital**
(you *build* the newer plant instead of flipping a method for free). Power becomes a real input (cities
light themselves, power plants are capital-heavy, 122 historical hydro dams), mines, fishing, whaling and oil
are tiered by the ground they reach, and a unit of trade capacity moves more of compact, valuable goods.
The AI is [Kuromi's AI](https://steamcommunity.com/sharedfiles/filedetails/?id=3227982912), merged with Kuromi's
permission and adapted to the tiers (`external/`). The full list of changes is [`CHANGELOG.md`](CHANGELOG.md) and [`CLAUDE.md`](CLAUDE.md) §1.2.

Design detail lives in [`CLAUDE.md`](CLAUDE.md) (goals, principles, metrics, the canon, the working rules), [`REPO_GUIDE.md`](REPO_GUIDE.md) (every file and tool), [`BALANCE_FRAMEWORK.md`](BALANCE_FRAMEWORK.md)
(the balance rulings), and [`MODDING_NOTES.md`](MODDING_NOTES.md) (engine gotchas).

Scope: **17 tiered industries**, up to four rungs each — food, textile, furniture, glass, tooling, paper,
fertilizer, explosives, steel, motor, automotive, arms, artillery, munition, synthetics, electrics and the
art academy; and nine tiered deposits (five mines, gold, fishing, whaling, oil). Agriculture, logging, ports,
shipyards, railways, power plants and trade centres keep vanilla's buildings; the balance editor still shows every vanilla building's recipe.

Players get the mod from the Steam Workshop; this README is for building and editing it.

## Compatibility with other mods

<!-- replaced-files:start -->
The mod replaces **190 vanilla files** whole, in 37 folders (generated from the 1.2.0 build by `tools/list_replaced_files.mjs`),
and the whole folder `common/history/buildings/` (the converted 1836 start). Another mod that changes
any of these files conflicts with this one: the one loaded later wins the whole file.

<details><summary>The replaced files, by folder</summary>

- `common/achievements/` (1): `ep2_the_great_wave_achievements.txt`
- `common/ai_regional_objectives/` (1): `00_ai_regional_objectives.txt`
- `common/ai_strategies/` (2): `00_default_strategy.txt`, `01_admin_strategies.txt`
- `common/amendments/` (1): `00_amendments_enactment_04.txt`
- `common/buildings/` (6): `01_industry.txt`, `02_agro.txt`, `03_mines.txt`, `04_plantations.txt`, `06_urban_center.txt`, `09_misc_resource.txt`
- `common/company_charter_types/` (1): `00_company_charter_types.txt`
- `common/company_types/` (23): `00_companies_africa.txt`, `00_companies_americas.txt`, `00_companies_asia.txt`, `00_companies_austria_hungary.txt`, `00_companies_china.txt`, `00_companies_cots.txt`, `00_companies_ep2.txt`, `00_companies_europe.txt`, `00_companies_france.txt`, `00_companies_germany.txt`, `00_companies_great_britain.txt`, `00_companies_ip2.txt`, `00_companies_ip3.txt`, `00_companies_ip4.txt`, `00_companies_ip5.txt`, `00_companies_italy.txt`, `00_companies_japan.txt`, `00_companies_mp1.txt`, `00_companies_russia.txt`, `00_companies_soi.txt`, `00_companies_totally_normal.txt`, `00_companies_usa.txt`, `99_basic_companies.txt`
- `common/decisions/` (1): `grand_exhibition_decision.txt`
- `common/diplomatic_actions/` (1): `40_subjects_knowledge_sharing.txt`
- `common/goods/` (1): `00_goods.txt`
- `common/history/buildings/` (16): `00_west_europe.txt`, `01_south_europe.txt`, `02_east_europe.txt`, `03_north_africa.txt`, `04_subsaharan_africa.txt`, `05_north_america.txt`, `06_central_america.txt`, `07_south_america.txt`, `08_middle_east.txt`, `09_central_asia.txt`, `10_india.txt`, `11_east_asia.txt`, `12_indonesia.txt`, `13_australasia.txt`, `14_siberia.txt`, `15_russia.txt`
- `common/history/pops/` (13): `00_west_europe.txt`, `01_south_europe.txt`, `02_east_europe.txt`, `03_north_africa.txt`, `04_subsaharan_africa.txt`, `05_north_america.txt`, `06_central_america.txt`, `07_south_america.txt`, `08_middle_east.txt`, `09_central_asia.txt`, `10_india.txt`, `11_east_asia.txt`, `15_russia.txt`
- `common/journal_entries/` (12): `00_art_jes.txt`, `00_belle_epoque.txt`, `00_canals.txt`, `00_communism.txt`, `00_liberalism.txt`, `00_negotiation_quests_je.txt`, `00_player_objectives_economic_dominance.txt`, `00_prohibition_laws.txt`, `00_trade_route_event_missions.txt`, `03_russia.txt`, `06_economic_regeneration.txt`, `08_tsarpoints.txt`
- `common/laws/` (1): `01_economic_system.txt`
- `common/objective_subgoals/` (1): `01_subgoals_player_objectives_economic_dominance.txt`
- `common/power_bloc_principles/` (1): `00_power_bloc_principles.txt`
- `common/production_method_groups/` (3): `02_agro.txt`, `04_plantations.txt`, `09_misc_resource.txt`
- `common/production_methods/` (7): `01_industry.txt`, `02_agro.txt`, `03_mines.txt`, `04_plantations.txt`, `06_urban_center.txt`, `09_misc_resource.txt`, `11_private_infrastructure.txt`
- `common/script_values/` (2): `ip5_je_values.txt`, `negotiation_values.txt`
- `common/scripted_buttons/` (5): `00_balkan_wars_buttons.txt`, `03_paraguay_scripted_buttons.txt`, `05_serbia_buttons.txt`, `06_vernacular_buttons.txt`, `08_tsarpoints_buttons.txt`
- `common/scripted_effects/` (4): `00_ai_decree_effects.txt`, `00_scripted_effects.txt`, `00_victoria_scripted_effects.txt`, `04_negotiation_scripted_effects.txt`
- `common/scripted_progress_bars/` (2): `00_rlit_progress_bars.txt`, `00_victoria_progress_bars.txt`
- `common/scripted_triggers/` (3): `00_gfx_route_graphics_triggers.txt`, `00_rlit_scripted_triggers.txt`, `00_scripted_triggers.txt`
- `common/state_traits/` (12): `01_scandinavia_traits.txt`, `02_british_isles_traits.txt`, `03_north_america_traits.txt`, `04_south_america_traits.txt`, `05_western_europe_traits.txt`, `06_eastern_europe_traits.txt`, `07_africa_traits.txt`, `08_near_east_traits.txt`, `09_india_traits.txt`, `10_south_east_asia_traits.txt`, `11_far_east_asia_traits.txt`, `12_oceania_traits.txt`
- `common/static_modifiers/` (20): `00_ip3_02_modifiers.txt`, `00_ip3_03_modifiers.txt`, `00_ip3_04_modifiers.txt`, `00_ip4_03_modifiers.txt`, `00_ip4_04_modifiers.txt`, `00_ip5_06_modifiers.txt`, `00_rlit_static_modifiers.txt`, `02_event_modifiers.txt`, `104_modifiers.txt`, `105_modifiers.txt`, `agitators_2_modifiers.txt`, `agitators_4_modifiers.txt`, `agitators_4_revolution_modifiers.txt`, `brazil_2_modifiers.txt`, `content_1_modifiers.txt`, `content_2_modifiers.txt`, `content_3_modifiers.txt`, `content_4_modifiers.txt`, `japan_single_fire_events_modifiers.txt`, `montenegrin_modifiers.txt`
- `common/technology/technologies/` (1): `10_production.txt`
- `common/terrain/` (1): `01_terrain.txt`
- `events/` (14): `assassination_events.txt`, `belle_epoque_events.txt`, `decree_events.txt`, `decree_events_02.txt`, `fascism_events.txt`, `ig_suppression_events.txt`, `industrial_accidents_events.txt`, `krakatoa_events.txt`, `liberalism.txt`, `oil_rush_events.txt`, `pm_events.txt`, `rlit_cluster1_golden_age.txt`, `rlit_cluster2_crossroads.txt`, `trade_route_events.txt`
- `events/balkans_events/` (3): `03_ip3_austria_events.txt`, `montenegro_events.txt`, `national_awakening.txt`
- `events/brazil/` (2): `amazonas.txt`, `paraguay.txt`
- `events/iberia_events/` (2): `ip4_anarchism_events.txt`, `ip4_election_rigging.txt`
- `events/india_events/` (1): `india_nationalism_events.txt`
- `events/japan_events/` (1): `ep2_japan_events_03.txt`
- `events/law_events/` (3): `citizenship_laws.txt`, `economy_laws.txt`, `law_events.txt`
- `events/russia_events/` (1): `ip5_russian_events_03.txt`
- `events/tech_events/` (5): `camera_film_pm_events.txt`, `military_tech_events.txt`, `production_tech_events.txt`, `society_tech_events.txt`, `war_crimes_events.txt`
- `map_data/state_regions/` (16): `00_west_europe.txt`, `01_south_europe.txt`, `02_east_europe.txt`, `03_north_africa.txt`, `04_subsaharan_africa.txt`, `05_north_america.txt`, `06_central_america.txt`, `07_south_america.txt`, `08_middle_east.txt`, `09_central_asia.txt`, `10_india.txt`, `11_east_asia.txt`, `12_indonesia.txt`, `13_australasia.txt`, `14_siberia.txt`, `15_russia.txt`

</details>

Beyond whole files, from the same build:
- **Defines**, set key by key (another mod that sets the same key wins or loses by load order): `NAI.PRODUCTION_BUILDING_AUTONOMOUS_INVESTMENT_CONSTRUCTION_COST_DIVISOR_SCALING`, `NAI.MONEY_SPENDING_CONSTRUCTION_TOO_LARGE_INVESTMENT_POOL_FACTOR`, `NAI.MONEY_SPENDING_CONSTRUCTION_CRITICAL_THRESHOLD`, `NAI.MONEY_SPENDING_CONSTRUCTION_EXCESSIVE_THRESHOLD`, `NAI.CONSTRUCTION_MAX_NUM_PRODUCTION_BUILDING_CONSTRUCTIONS_SCALED`, `NAI.PRODUCTION_BUILDING_LONG_CONSTRUCTION_TIME_THRESHOLD`, `NAI.PRODUCTION_BUILDING_VERY_LONG_CONSTRUCTION_TIME_THRESHOLD`, `NAI.PRODUCTION_METHOD_PROFIT_FACTOR`, `NAI.PRODUCTION_METHOD_PRODUCED_VALUE_FACTOR`, `NAI.PRODUCTION_METHOD_EMPLOYMENT_CHANGE_FACTOR`, `NAI.PRODUCTION_BUILDING_AUTONOMOUS_INVESTMENT_PROFIT_FACTOR_MULT`, `NAI.PRODUCTION_BUILDING_AUTONOMOUS_INVESTMENT_INDUSTRIAL_GOODS_FACTOR_MULT`, `NEconomy.WORLD_MARKET_MONOPOLY_THRESHOLD`, `NAI.MOBILIZATION_OPTIONS_MAX_EXTRA_EXPENSE_RATIO`, `NAI.REFORM_GOVERNMENT_STICKINESS`, `NAI.REFORM_GOVERNMENT_PRO_IG_CLOUT_FACTOR`, `NAI.SUPPLY_SHIP_STRAIN_MAX_RATIO`, `NAI.SHIP_DESIGN_UTILITY_MOD_MIN_SCORE`, `NAI.FRONT_OR_HQ_IMPORTANCE_MIN_SCORE`, `NAI.HQ_STATIONING_IMPORTANCE_NOT_OWN_HQ_WEIGHT_MULT`, `NAI.TRANSPORT_MARINE_FLEET_SCORE_MULT`, `NAI.HQ_COASTAL_NON_WAR_ZONE_IMPORTANCE_MULT`, `NAI.HQ_COASTAL_WAR_ZONE_IMPORTANCE_MULT`, `NAI.MAX_INSTITUTION_SPENDING_BASE`, `NAI.MAX_INSTITUTION_SPENDING_PER_INSTITUTION`, `NAI.INSTITUTION_SPENDING_DECREASE_SPENDING_RATIO`, `NAI.MONEY_SPENDING_MIN_RATIO_TO_ADD_SHOULD_HAVE`, `NAI.MONEY_SPENDING_MIN_RATIO_TO_ADD_WANTS_TO_HAVE`, `NAI.MONEY_SPENDING_MIN_RATIO_TO_ADD_NICE_TO_HAVE`, `NAI.MONEY_SPENDING_MIN_SURPLUS_TO_IGNORE_RATIO_FOR_SHOULD_HAVE`, `NAI.MONEY_SPENDING_MIN_SURPLUS_TO_IGNORE_RATIO_FOR_WANTS_TO_HAVE`, `NAI.MONEY_SPENDING_MIN_SURPLUS_TO_IGNORE_RATIO_FOR_NICE_TO_HAVE`, `NAI.MONEY_SPENDING_INNOVATION_DESIRED_THRESHOLD`, `NAI.MONEY_SPENDING_INNOVATION_EXCESSIVE_THRESHOLD`, `NAI.GOVERNMENT_BUILDING_STATE_MISSING_QUALIFICATIONS_MULT`, `NAI.GOVERNMENT_BUILDING_STATE_POP_CONSTRUCTION_SECTOR_IMPORTANCE_MULT`, `NAI.CONSUMPTION_TAX_INCOME_VALUE`, `NAI.PRODUCTION_BUILDING_OUTPUT_HIGH_PRICE_WANTS_HIGH_SUPPLY_FACTOR`, `NAI.PRODUCTION_BUILDING_FAVORED_GOODS_FACTOR`, `NAI.PRODUCTION_METHOD_BASE_VALUE`, `NAI.PRODUCTION_METHOD_REDUCE_OUTPUT_PENALTY_FACTOR`, `NAI.PRODUCTION_METHOD_INCREASE_OUTPUT_PENALTY_FACTOR`, `NAI.PRODUCTION_METHOD_FAVORED_GOODS_FACTOR`, `NAI.PRODUCTION_METHOD_FAVORED_MILITARY_GOODS_FACTOR`, `NAI.PRODUCTION_METHOD_UNDESIRABLE_GOODS_PRICE_FACTOR_UNTRADEABLE`, `NAI.PRODUCTION_METHOD_STICKINESS_UPGRADE`, `NAI.PRODUCTION_METHOD_STICKINESS_DOWNGRADE`, `NAI.MILITARY_UNITS_PER_FORMATION_ARMY`.
- **Vanilla objects redefined by a file the mod adds:** none. The mod's on-action hooks are not counted: the engine
  joins them to vanilla's.
- **Vanilla localization overridden:** 60 English keys (26 building names, 26 map-lens labels, 8 other), and braz_por 59, french 59, german 59, japanese 59, korean 59, polish 59, russian 54, simp_chinese 59, spanish 59, turkish 59.
  A translation or renaming mod that sets them conflicts key by key.
<!-- replaced-files:end -->

The lists above cannot show the systems the mod changes, which another mod can collide with from files of its own:
- **The 17 tiered industries.** Each industry's vanilla building key (`building_steel_mill`, `building_textile_mill`, …) now names only its
  first rung. The newer rungs are new building types (`building_steel_mill_bessemer_process`, …). Another mod's script that names a vanilla key
  (a `has_building`, a `building_<key>_throughput_add` modifier, a company's or an AI strategy's building list, a `create_building`) reaches the
  first rung only. A mod that adds or rebalances these industries' production methods reaches no rung at all: every rung carries its own copies
  of its methods and method groups. The mod rewrites vanilla's own references of this kind (`tools/emit_vanilla_refs.mjs`,
  [`TIER_REFERENCE_AUDIT.md`](TIER_REFERENCE_AUDIT.md)); another mod's need a compatibility patch.
- **Research.** Base innovation, the innovation cap and its literacy term are cut (`static_modifiers/00_code_static_modifiers.txt`), as are
  universities' innovation (`production_methods/07_government.txt`) and four flat research bonuses; research journal entries earn it back.
  A mod that rebalances research speed stacks with the cut. The entries name vanilla technologies by key, so a mod that removes or renames a
  technology silences its entry.
- **The investment AI:** the defines above, the subsidies and the schooling weight in `ai_strategies/01_admin_strategies.txt`, and the tiered
  industries and the construction target in `00_default_strategy.txt` (a term on the investment pool's size).
- **Trade:** the traded quantities in `goods/00_goods.txt`. A mod that adds or changes a good replaces the file.
- **Electricity:** the urban centre's streetlights and the power plant's cost (`buildings/` and `production_methods/06_urban_center.txt`), the
  dams' slots in 15 state-region files, and five hydro state traits without their electricity bonus.
- **The 1836 start:** the converted buildings folder, and the craft workers carved out of 13 pop-history files. A mod that changes 1836
  buildings or populations conflicts.

What a game patch can break in these files, and what to re-run after one, is in [`ON_GAME_UPDATE.md`](ON_GAME_UPDATE.md).

## Building from source

### Requirements

- **Windows** with **Victoria 3** installed (Steam). PowerShell ships with Windows.
- **Node.js 24 or later** (the generators and linters), and **Git for Windows** (its bash runs the economy linter; the build warns and
  skips that linter without it).
- A **browser** (Chrome or Edge recommended) if you want the balance editor.
- If Victoria 3 isn't at the default Steam path, set the `VIC3_GAME` environment variable to your
  `…\Victoria 3\game` folder before building.

### Build

```
powershell -ExecutionPolicy Bypass -File tools\build.ps1 -Release
```

This regenerates the mod, converts the 1836 start, lints the economy, and deploys a real copy to your
`Documents\Paradox Interactive\Victoria 3\mod\pm_tech_rehaul`. Then **restart the Paradox
launcher**, add **“No Free Upgrades: An industrial realism overhaul”** to a playset, and play. `-Release` makes the player build. Without it the build is a
**debug build**: it logs the mod's dam and research activity to `debug.log`, shows each building's recipe break-even in its name
(“Recipe BE 48%”) and stamps the build time into the mod's name.

## Tweak the balance — the editor

**One click: double-click [`balance-ui.cmd`](balance-ui.cmd).** It starts a small local server
and opens the editor in your browser. You can:

- edit input/output **volumes** and **wages** for every building × tier,
- watch **break-even** and **profitability** update live, and flip the **ladder chart** between the two
  with a radio: *break-even* (what a recipe needs, independent of any scenario) or *profit* (what each tier
  actually earns at the current prices and wages — a line sloping down to the right means newer factories
  are earning less than older ones, which is the thing this mod exists to prevent); a second radio switches
  between *raw* (one line per industry) and *aggregated* (the four sectors — extraction, agriculture,
  manufacturing from raw inputs, manufacturing from manufactured inputs — as box plots with an
  output-weighted centre),
- read the **Ladder check** panel, which counts the three ways a tech ladder can be incoherent and updates
  as you tinker — it only ever counts buildings your scenario actually contains,
- switch **secondary production methods** (automation, luxury, …) and see the effect on break-even,
- browse **every vanilla building** in the all-buildings explorer — same card/table look as the tiered
  industries (pick production methods and **edit any good's input/output**; non-goods outputs like
  infrastructure/pollution and workforce stay read-only), sorted into a custom taxonomy (utilities/trade/arts,
  food & agriculture, raw extraction, other) and **locked by default** (unlock a group to include it in mass tools),
- set each tier's base **`ai_value`** (AI construction desire); click **Restore defaults** to reset
  unlocked groups to the loaded config, or **Bring to vanilla** to reset split buildings toward their
  base-game recipes + ai_value,
- load a **market preset** in the scenario panel — one click fills the whole scenario with a country's
  vanilla 1836 market (France / UK / Russia / Qing, or Empty), or one of the five **solved tier scenarios**
  (1836 / 1870 / 1900 / 1920 / 1935): its buildings and the production methods
  the base game runs there, its **subsistence farms** (staffed by the peasant population, which is where
  most 1836 food comes from), its treaty goods transfers, and its population. Buy orders then split into
  **buildings | pops | trade**, with editable **population** counts and **standard of living** per class.
  Pop demand is derived live from those pops, each need's money splitting across its goods by the market's
  own supply share — the rule the game itself uses — so a good the market does not supply drops out on its
  own,
- switch a tier's **secondary PMs** (selectors under the building name) — their goods distribute into the
  Input/Output columns as editable `↳` rows (shared via `pm_goods`), their non-goods outputs
  (infrastructure/pollution) and employment show read-only; the **Workforce** column tracks the selected PMs,
- click **Build now** to write the config and rebuild + redeploy (then restart V3 to load it).

**No-server option:** just open [`ui/builder.html`](ui/builder.html) in a browser. Everything works
*except* **Build now** — instead use **Export mod_config.json**, save it over
[`config/mod_config.json`](config/mod_config.json), and run `tools\build.ps1`.

> Why a server is needed only for *Build now*: a web page cannot run programs on your PC (a hard
> browser security rule). The server just invokes the same `tools\build.ps1` — no logic is
> duplicated in the browser.

**Take the sheet with you: double-click [`balance-snapshot.cmd`](balance-snapshot.cmd).** It writes
`balance_ui_snapshot.html` at the repo root — the whole editor and its data folded into **one file**
that needs no server, no network and no checkout, so you can read or tune the balance on another
machine, or hand it to someone. Everything computes live (presets, prices, profitability, the payback
and break-even tools) and **Export mod_config.json** works, so the round trip is *tune → export → bring
the file back*. **Build now** is disabled in it, and the goods pictograms are left out (they are game
art). It is a **snapshot, not a mirror**: it carries the balance as of the moment you made it and says
so in a dated banner, so regenerate it rather than trusting an old one — and it refuses to run at all
if you have not rebuilt since the last config change.

## What you edit

`config/mod_config.json` is the source of truth (the editor reads it; Build now and Export write it). A
book's manual overrides for the 1836 start live in the file its `start_exceptions_file` names; the canon's
(`config/start_exceptions.vanilla.json`) is empty, so its start is vanilla's map converted onto the rungs.
Everything under `mod/` is **generated** — never hand-edit it.

⚠ The canon is a **generated** book: the build recomputes every rung from the book's own records and fails
on a hand edit. Use the editor on it to read and explore; change the canon through its generator chain
(`CLAUDE.md` §4.4, §5.7).

## The canon

The balance book the builder ships by default is **`1.2.d3`**, copied verbatim into `config/mod_config.json`
(+ `config/tech_tree_options.json`): up to four rungs per industry, each rung one of vanilla's own production
methods with vanilla's name, gate, staffing and icon, sized by the A/B ladder (output ×2.35, input value ×1.64
and construction cost ×2.2 per tier, every factory rung's cost × 1.2), with mines, wharves and oil rigs tiered too.

**Versions.** A released version is `major.minor.patch` (1.1.2). A debug build carries its book's debug version,
`major.minor.dN` (1.2.d2; a fourth number for an extremely minor change): the mod name in the launcher and the
start-up line in `debug.log` show it, and the book is `config/mod_config.<version>.json`.
 The formula and its exceptions are `CLAUDE.md`
§1.3; what the book contains and where it stands, `CLAUDE.md` Part 4.

## Licence

The original work here is public domain under **CC0 1.0 Universal**: copy, change and reuse it freely, without credit. The game's own
material that the mod copies or references remains Paradox Interactive's. See [`LICENSE`](LICENSE).
