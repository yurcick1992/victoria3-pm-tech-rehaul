# Slice H: the military objects (land units, ships and ship designs, mobilisation options, military buildings and their methods, the AI's military script values, orders, missions, objectives)

Lines / files read (game 1.15.2, `C:\claude-code\vic3_game_1.15.2\game\common\`), full coverage:
- `combat_unit_types/00_land_combat_unit_types.txt` 1–1041 · `combat_unit_groups/00_combat_unit_groups.txt` 1–26 · `combat_unit_experience_levels/00_combat_unit_experience_levels.txt` 1–46
- `ship_types/00_ship_types.txt` 1–2020 + `ship_types.md` 1–58 · `ship_groups/00_ship_groups.txt` 1–26 + `.md` · `ship_modification_slots/` 1–30 + `.md` · `ai_ship_categories/` 1–29 + `.md`
- `ship_modifications/00_ship_modifications.txt` 1–5650: lines 1–200 read by eye; every block of the file (260 modifications) tokenised and tabulated by a parser, with a census of every key (type, icon, clicksound, modifier, construction_goods, ai_weight, unlocking_technologies: nothing else occurs) and every one of the 252 `# <cost>` comments checked against the goods at base prices (all match); the only non-cost comments are the two "Inflated score" lines 4397/4418. `01_utility_modifications.txt` 1–255 by eye; `ship_modifications.md` 1–22.
- `mobilization_options/00_mobilization_option.txt` 1–991 + `.md` 1–98 · `mobilization_option_groups/` 1–29 + `.md`
- `ai_regional_objectives/00_ai_regional_objectives.txt` 1–380 + `.md` 1–24 · `ai_strategic_region_stance_types/` 1–26 + `.md` · `commander_orders/00_advance.txt` 1–313, `00_defend.txt` 1–225, `orders.md` 1–57 · `naval_mission_types/` 1–145 + `.md` 1–37 · `military_formation_flags/` 1–149 + `.md`
- `buildings/05_military.txt` 1–172 · `production_method_groups/05_military.txt` 1–80 · `production_methods/05_military.txt` 1–565
- `script_values/ai_script_values.txt` 1–808 (military: 7–19, 147–785; the rest read, not military) · `command_values.txt` 1–490 · the military-named values elsewhere: `prestige_values.txt` 1–15, `negotiation_values.txt` 620–650, `00_diplomacy_values.txt` 11–30, `occupation_values.txt` 1–30, `war_support_values.txt` 5–8 (the rest of those files is other slices').
- Read for context only (other slices): `defines/00_ai.txt` 95–160, 540–600, 722–740; `defines/00_defines.txt` 815–910; the `ai_value` of every unit / formation modifier in `modifier_type_definitions/`; `pop_types/soldiers.txt`, `officers.txt`; `goods/00_goods.txt` prices; the technologies' eras; `ai_strategies/00_default_strategy.txt` 6065–6125, 6236–6262, 6300–6340, 11174–11280.
- Compared with 1.15.1 and 1.13.11: unit types, military PMs, barracks, the ship-mod weights and the AI script values (but one line) are identical in all three; the 1.15.2 changes are noted where they touch a flag.

**The user's question, answered in one paragraph.** *Land units:* no — in every group the last-defined type the country can build (the engine's default) is stronger in every combat stat than the ones before it, and per £ of a battalion's whole cost (wages included) infantry stays flat while artillery and tanks get dearer per point (Appendix A). The weakness is the reverse: the rule has no market check at all, so a country upgrades to tanks, radios and oil it cannot buy (flag 2). *Ships:* the AI's design scoring always fills the heavy base modules, practically never fits a utility module (a threshold its own weights cannot reach) and does not redesign when a better module unlocks, so it does build weaker ships than it could, with no market reason (flag 4). *Mobilisation options:* the AI ranks them by modifier `ai_value`s on inconsistent scales, so it buys a worse option (extra supplies on line infantry) and never buys a better one (machine-gunners), and values reconnaissance and devastation at zero (flag 3). *Barracks:* it climbs a training-method ladder that adds officers (wage weight 5 against 1.5) for a training rate that is idle in peace (flag 1).

## Flags (most likely to matter first)

### pmg_training / pmg_training_conscription `ai_selection = most_productive` over the officer-heavy training ladder  (production_method_groups/05_military.txt:3, :17; production_methods/05_military.txt:1–312)   [W5, W1]  severity: small–medium · confidence: medium (mechanism), low (size)
- What it does: every barracks (and conscription centre) runs one training method. Up the ladder (no organisation → general training (general_staff, era 2) → advanced tactics (military_statistics, era 3) → streamlining (wargaming, era 4) → NCO incorporation (nco_training, era 5) → mobile warfare (mobile_armor, era 5)) the officers' share goes 3 → 5 → 10 → 15 → 20 → 25% and the training rate (manpower trained per week per building) 50 + 8 → 15 → 17 → 19 → 22 → 24 per level. Nothing else changes: no offense, defense or morale.
- Interacts with: officers' `wage_weight` 5 against soldiers' 1.5 (`pop_types`), so the wage weight of a 1,000-man level is 1,605 → 1,675 → 1,850 → 2,025 → 2,200 → 2,375 (+48% at the top). `OFFICERS_TO_SERVICEMEN_RATIO_THRESHOLD` 0.75 and `_EFFECTIVENESS_FACTOR_MIN` −0.5 (00_defines:859–861) are measured against the method's own ideal ratio, so a higher method also raises the officer fill a building needs to avoid up to −50% offense and defense; officers qualify on literacy ((literacy − 0.2) × 10, `officers.txt`:53–59).
- Why weird: `most_productive` has no cost term; the project measured that the AI leaves the cheapest method almost at once (F306 §6: barracks on no organisation are 5.2–9.8% of levels in 1846, and base value 0 pushes them back toward the cheapest). The benefit bought is a training rate that is used only while units are being filled; a standing army at peace and at full strength gets nothing for it. Arithmetic: at Britain's measured wage (£0.089 per weight-unit per week in 1900, £0.13 in 1935, `config/measured_base_wages.json`) streamlining adds 420 weight-units, £37–55 a week per level; mobile warfare adds 770, £100 a week per level in 1935. A 300-level army pays £30k a week more (about £1.6M a year) to train faster, and moves 66,000 literate pops from civilian work into officer posts. In a low-literacy country the same switch can cost combat power through the officer-ratio penalty.
- Expected effect of the vanilla value: higher government spending on the army, a small labour drain of literate pops, and a possible effectiveness loss in low-literacy AIs. Order of 0.2–0.5% of a great power's GDP in spending (a transfer, not destroyed), plus a hard-to-size labour effect.
- Older versions: 1.13.11 = same, 1.15.1 = same (methods, ratios, `ai_selection`).
- Project evidence: F306 §6 (method shares of the most_productive groups in 1846; base value and stickiness reach them); F308 (non-productive buildings stay as vanilla's under the profit-only method AI).
- A less weird value and the cheapest probe: keep the training rates and hold the officer share flat (e.g. 5% on every method), or mark no organisation and general training as the only defaults for the AI. Probe first with no game time: from the kept saves of vanilla 1.15.2's eight centuries (`20261119_210048_g1152-vanilla8`) and `1.2.d5`'s n = 6, tabulate barracks levels by training method, by country and decade, with their officer fill against the method's ideal; then a book with flat officer shares through 2+1.

### The default land-unit type is "the last defined unit type that it can build", with no market check  (combat_unit_types/00_land_combat_unit_types.txt:1–3 and every `upkeep_modifier`)   [W6, W3]  severity: medium (late game) · confidence: low–medium
- What it does: the header says the system picks each country's default unit per group by definition order among unlocked types. No unit type has a `possible`, a market trigger or an `ai_weight`; nothing in `00_ai.txt` chooses a unit type (the only unit-type key, `MONEY_SPENDING_MILITARY_WRONG_UNIT_TYPE_MULTIPLIER` 0.01, picks which barracks to cut).
- Interacts with: the late types' goods. Squad infantry takes radios; mechanized infantry tanks, oil and radios (£530 a week a battalion at base prices against line infantry's £60); heavy tanks £920 (3 tanks + 4 artillery + 4 ammunition + 1 radio + 3 oil); light tanks £640. `MILITARY_FORMATION_SHORTAGE_BATTALION_ORG_WEIGHT` 0.25 (00_defines:815) cuts a battalion's organisation target to a quarter when its goods are fully in shortage. `MILITARY_FORMATION_WEEKLY_MAX_UNIT_UPGRADES_ARMY` 0.1 upgrades a tenth of a mobilised army a week.
- Why weird: the mobilisation options, by contrast, check the market twice: `possible` requires `has_potential_supply` of their goods, and `MOBILIZATION_OPTION_GOODS_SHORTAGE_MULT = 0.0` zeroes an option's value under any input shortage. Unit types have neither check. A country that holds mobile_armor or nco_training but has no tank, radio or oil supply still makes mechanized infantry and tanks its default, then buys those goods at the price cap where they exist at all, and fights at a quarter of its organisation target where they don't. It would be better off on trench infantry (£280 a week, no industrial goods). Per soldier the later types are always stronger (Appendix A), so the rule is right wherever the goods can be bought. It is wrong exactly where they cannot, and that is the "market reason" the user asked about.
- Expected effect of the vanilla value: in the 1910s–1930s, weaker and dearer armies in AI countries without the late industries. In a war it can mean losing.
- Older versions: same in 1.13.11 and 1.15.1 (the file is identical).
- Project evidence: none found (the save summaries do not record units by type, TESTBED_METRICS).
- A less weird value and the cheapest probe: script cannot gate a unit type on the market. The levers are the order of definition, or an `unlocking_technologies` change so the industrial types need an industry technology as well. Probe with no game time: melt the kept 1936 saves of vanilla 1.15.2 and list, per country, combat units by type against its market's sell orders of tanks, radios and oil (`good_market.mjs`). That counts the countries running types they cannot supply.

### The AI's valuation of mobilisation options (Σ modifier `ai_value` × `ai_weight` against `MOBILIZATION_OPTION_MONEY_COST_FACTOR` 20 × weekly cost)  (mobilization_options/00_mobilization_option.txt:1–991; mobilization_options.md:90–98)   [W6, W7, W1]  severity: small–medium · confidence: medium–low
- What it does: per the `.md`, an option's AI value is its `unit_modifier`'s `ai_value`, times the option's `ai_weight` (1 for all but forced march, 0), and it is taken if that beats 20 × its money cost. Every `ai_weight` here is flat 1, so the modifier `ai_value`s decide everything. Those values are: unit_offense / defense_add 100 a point; unit_offense / defense_mult 10,000 per 100%; army movement speed 10,000; kill rate, recovery rate, morale recovery and morale damage 5,000; attrition risk −5,000; morale loss mult −5,000. Occupation, devastation, mobilisation speed and every `character_battle_condition_*` are 0.
- Interacts with: `MOBILIZATION_OPTION_NUM_ACTIVE_OPTIONS_DIVISOR` 0.25, `_RANDOM_FACTOR` 0.5, `_GOODS_SHORTAGE_MULT` 0, and the expense caps `MOBILIZATION_OPTIONS_MIN/MAX_EXTRA_EXPENSE_RATIO` (00_ai:116–122).
- Why weird, per battalion at base prices (Appendix C):
  1. *Two scales that disagree.* 100 a flat point against 10,000 per 100% treats +1% as +1 point, which is right only for a unit with 100 offense; vanilla units have 10–70. So percent bonuses are overvalued 1.4–5×. Extra supplies (+10% offense and defense, −5% morale loss, 1.5 groceries + 25% of the unit's arms goods) scores 2,250 and costs 1,200 equivalent on line infantry, so the AI takes it; its real flat equivalent is +2 / +2.5, worth about 700. Machine-gunners (+5 / +10 for 1 small arms + 1 ammunition, £110) score 1,500 against 2,200, so the AI never takes them. Yet per £ machine-gunners give 0.136 stat points against extra supplies' 0.075. It is also the very trade (+5 / +10 for +1 small arms +1 ammunition) the AI always makes when line infantry becomes skirmish infantry by the default-type rule.
  2. *Zero values.* Aerial reconnaissance (occupation +100%, two battle conditions) scores 0 and is never taken. Balloon reconnaissance scores 1,000 against 1,200 (only its −20% attrition counts), so it is never taken either, although it is cheap and attrition kills soldiers. Flamethrowers score 2,000 against 800 and are always taken, while their +50% devastation counts for nothing. Devastation costs the state where the battle is fought, its own states when defending: −25% throughput, −75% infrastructure, +100% mortality and −50% construction at full devastation (`state_region_devastation`, static modifiers 739–747).
  3. *Medical support never passes:* first aid 500 against 1,600, field hospitals 1,000 against 2,800. 1.15.2 halved their recovery rate (0.2 → 0.1 and 0.4 → 0.2) at unchanged cost, so it is now further below the bar than in 1.15.1, where it already failed (1,000 / 1,600, 2,000 / 2,800).
- Expected effect of the vanilla value: in wars, AI armies carry a worse mix of options than the same money buys: the cheap percent option on weak units, no machine guns, no reconnaissance. Flamethrowers devastate land the AI may annex or must defend. The GDP effect is small (wartime only); the effect on military strength is moderate.
- Older versions: the define is 20 in 1.13.11 and 1.15.1. The chemical-weapons kill rate is 0.5 / 0.3 / 0.2 in 1.13.11 / 1.15.1 / 1.15.2, with an AI value of 3,500 / 2,500 / 2,500 (always taken). Medical as above.
- Project evidence: none found (only `army_mobilization_option_fraction` is noted as readable, MODDING_NOTES:571).
- A less weird value and the cheapest probe: an option-level `ai_weight` that corrects the scale (e.g. machine-gunners × 1.6, extra and luxurious supplies × the formation's mean offense ÷ 100), or a non-zero `ai_value` for occupation (it wins war score) and a negative one for devastation. ⚠ Caveat: this assumes value and cost are both per battalion. If the engine compares one formation's total cost against an unscaled value, the bars are N× higher and almost nothing but chemical weapons passes for a formation of more than two battalions. Probe with no game time: read the active mobilisation options of AI formations at war in kept saves (vanilla 1.15.2, 1914–1918 and the 1930s); then, only if they differ from the table, a defines-and-weights continuation from a kept wartime save, two years, paired against vanilla's.

### Ship-design weights against the AI's template and utility thresholds  (ship_modifications/00_ship_modifications.txt every `ai_weight`; 01_utility_modifications.txt all; interacts with 00_ai:561–570)   [W4, W6, W7]  severity: small · confidence: medium
- What it does: every base-slot module (armour, guns, propulsion, range) has `ai_weight` 1 / 2 / 3 for light / medium / high, × `ship_mod_market_multiplier` (0.1–1.5, a buy/sell scarcity ratio of its goods) × a 1.5 doctrine boost on some hulls. Troop ships' propulsion is 1 / 10 / 100 ("Inflated score to make the AI have era-appropriate troopships"). Every utility module is 1 × market × doctrines. Only 15 of 271 modules are gated by a technology.
- Interacts with: `SHIP_DESIGN_UTILITY_MOD_MIN_SCORE` 2.0 (÷ 2 per free utility slot beyond the first), `SHIP_DESIGN_MODIFICATION_RANDOM_FACTOR` 0.25, `SHIP_TEMPLATE_CREATION_MIN_SCORE_FACTOR` 1.5, `SHIP_RETROFIT_MIN_SCORE_FACTOR` 2.0 (all 00_ai.txt, another slice).
- Why weird:
  1. *Utility modules almost never fitted.* A utility module's weight is at most 1 × 1.5 × 1.25 (best market, top random roll) = 1.875 without a doctrine, below the 2.0 minimum of a one-slot hull. Sixteen of the 22 hull types have exactly one utility slot. So large carronades (+25% hull damage for £3,150 on a frigate or ship of the line, better per £ than any gun step there), searchlights and advanced explosives can never be fitted on them. The other eight utility modules need a doctrine law or strategy and a favourable market (one doctrine at a neutral market: 1.125 × 1.5 = 1.69 < 2).
  2. *Templates freeze.* If the template score is the sum of its module weights (the define calls it "modification score"), a tech that unlocks one better module raises it by about 10–20%, never 1.5×. A ship of the line designed in 1836 with medium guns and medium propulsion scores 3 + 2 + 2 + 3 = 10; with shell_gun and watertube_boiler it would score 12 (1.2×). So the AI never makes the better design and never retrofits (2.0×). The same holds for frigates, early troop ships, iron frigates (breech-loading guns, 11 → 12) and torpedo boats (11 → 12). Only a swing in market multipliers can trigger a redesign.
  3. In the other direction the base slots always take the heaviest module unless its goods are scarce. That is roughly cost-aligned (borderline below).
- Expected effect of the vanilla value: AI wooden fleets keep 1836 guns and propulsion until ironclads replace them, and almost no AI warship carries a utility module. The ships are weaker than the same money and goods would buy, slightly cheaper in goods and construction points. The GDP effect is tiny; the effect on naval strength is small.
- Older versions: weights, utility values and the four NAI thresholds are the same in 1.13.11 and 1.15.1.
- Project evidence: none found.
- A less weird value and the cheapest probe: utility `ai_weight` value 2 (or the minimum score 1.0), and template scores normalised by the maximum (or a creation factor near 1.15). Probe with no game time: read AI ship templates and fitted utility slots from kept 1850s–1860s and 1910s saves.

### ship_mod_market_multiplier and its constants: the comment contradicts the values  (script_values/ai_script_values.txt:676–719)   [W7]  severity: small · confidence: high (arithmetic)
- What it does: it scales every ship module's AI weight by the scarcity of its construction goods in the country's market.
- Interacts with: `ship_mod_ai_price_ratio_reject` 1.75, `_bonus` 0.75, `ship_mod_ai_price_bonus_multiplier` 1.5.
- Why weird: the comment says rejected modules get multiplier 0 and that "at ratio = 1 … BONUS_MULT × 0.5 / 0.5 = 1 with default thresholds (1.25 / 0.75 / 2.0)". The values are 1.75 / 0.75 / 1.5, so a neutral market gives 1.5 × 0.75 / 1.0 = **1.125**, not 1; the reject branch gives 0.1, not 0. And the curve is not monotone: for ratios 1.683–1.75 the interpolation falls below the 0.1 that a scarcer module (≥ 1.75) gets (at 1.70: 0.075).
- Expected effect of the vanilla value: a uniform +12.5% on all modules at a neutral market. That matters only against the absolute utility minimum (flag above), where it helps slightly. A small inversion just below the reject line.
- Older versions: identical in 1.13.11 and 1.15.1.
- Project evidence: none found.
- A less weird value and the cheapest probe: bonus multiplier 1.0 (or reject 1.25 as the comment says), and `max = 0.1` on the else branch. No probe needed beyond a module-weight table.

### unit_morale_loss_add `ai_value = 100` with `color = bad`  (modifier_type_definitions/00_modifier_types.txt:3509–3515; used only by the unit types of this slice)   [W7]  severity: unknown (likely small) · confidence: medium on the sign, low on the effect
- What it does: unit_morale_loss_add is the unit types' morale loss per round (irregulars 15, line 10, mechanized 4). It is used nowhere else in the game.
- Interacts with: unit_morale_loss_mult `ai_value` −5,000 (correct sign).
- Why weird: morale loss is a malus (colour bad) but is valued +100 a point, as if it were offense. Anything in the engine that scores a unit type by its modifiers' `ai_value` (power estimates, upgrade decisions) would rank irregular infantry (10 / 10 / 15) at 3,500 instead of 500, and every modern type lower than it should be.
- Expected effect of the vanilla value: unknown; possibly none if the engine scores units by offense and defense directly.
- Older versions: not checked beyond 1.15.2 (outside the slice's files).
- Project evidence: none found.
- A less weird value and the cheapest probe: −100. Note it for the slice that owns `modifier_type_definitions`; no probe proposed.

## Borderline (noted, not flagged)
- **Base-slot module weights 1 / 2 / 3** (ship_modifications, every slot): a fixed tier preference in which cost enters only as scarcity. The all-high design costs 1.4–1.6× the hull-plus-module goods of the all-light one (dreadnought £660k against £472k) and, if a module's level is 1 / 2 / 3, about 4.4× the construction points (`modification_construction_cost` × levels × 1.05^levels: 5,388 against 1,216). For that it gets 1.6× hull damage, 1.35× hit points and +33% speed. That is about even per £ of goods and worse per construction point. Weekly upkeep is 0.2% of construction goods (`SHIP_UPKEEP_GOODS_TO_CONSTRUCTION_GOODS_FACTOR`, 00_defines:872; −80% docked), so it scales with the design. The weakest step per £ is high propulsion.
- **Troop-ship propulsion 10 / 100** (00_ship_modifications:4397, 4418): two orders of magnitude off its siblings, but commented as intended; it costs only £5,080 a troop ship.
- **is_obsolete one tech after unlock** (ship_types:202–208, 104–113, 1163–1169): early ironclads and monitors come with ironclad_tech and are obsolete at monitor_tech, whose only prerequisite is ironclad_tech. Protected cruisers come with sea_lane_strategies (era 4) and are obsolete at pre_dreadnought_tech (era 4, needs only ironclad_tech). The AI sells obsolete ships for 15% of value, or disbands them after 100 days or at once when crew-short (00_ai:575–585). That writes off hulls of £90–150k a few years old, but replacing a weaker hull under a crew limit can be rational.
- **combat_power_multiplier = 2.0 on the aircraft carrier** (ship_types:1525): the AI sees carriers as twice as strong. That is plausible given their accuracy 20 (others 5–7) and detection 300, which the combat-power formula's terms (00_defines:897–902: hull and crew damage, speed × 3, armour^0.15, readiness) do not include.
- **Coastal defence ship** (ship_types:288–384): power projection 55 for £90.6k of hull goods, against the modern ironclad's 210 for £116.5k at the same technology. It is a different role (screening 36, port-distance malus); how many get built is the strategies' call.
- **Land-unit oddities** (Appendix A): siege artillery's kill rate (0.25) is below shrapnel's (0.30) for +56% goods; lancers take a +5% morale-loss multiplier for +£100 a week; dragoons and cuirassiers lose the hussars' +25% mobilisation and movement speed. Tanks and siege artillery are in no `upgrades` list, so cavalry and artillery battalions can never become tanks. Mechanized infantry lacks the −25% naval-invasion malus every other non-marine has (line 325–343). None of these is value-destroying.
- **Naval fortification methods** (production_methods/05_military:433–524, `most_productive`): goods per staffed level go £500 → £760 → £1,400 a week up the ladder (5× invasion defence, 8× bombardment resistance). That is a cost buying modelled security, so not flagged. `ai_value` 1,000 (+5,000 Tenpo, +2,000 Russification) is flavour.
- **wanted_navy_size_script_value × 1.15 · 1.25 · 1.25 · 1.15 = 2.07 by battleship_tech** (ai_script_values:507–523; 1.13.11 had 1.80): the value is naval-administration levels, i.e. sailors, while crew per capital ship rises only about 1.5× (800 → 1,200). So about 1.4× more hulls are wanted per coastal pop and income late in the game, each 10–15× dearer. Its comments still say "1 ship per …" (legacy flotillas). It also feeds `wanted_num_supply_ships` × 20 in the strategies (another slice).
- **wanted_army_size_script_value's income term** (ai_script_values:194–212): one barracks level per £2,500 of weekly income, uncapped (the population part is capped at 200). At 1900 costs about £500 a week a level, that commits roughly 20% of every extra £ of income to army upkeep, more with dearer late units; offset in part by × 0.8 per army technology. Plausible as policy. `MONEY_SPENDING_MILITARY_EXCESSIVE_THRESHOLD` 2.0 (an army is cut only at 2× wanted) is the NAI slice's.
- **Medical options never taken** (part of flag 3 on its own terms): whether +10% recovery is worth £80 a week a battalion depends on the value of the soldiers who die, which nothing in the AI prices. Not clearly wrong.
- **advance_pillager / defend_guerilla_warfare** (commander_orders): pillager has AI weight 2 against plain advance's 1 and +100% devastation, valued at 0. Guerilla warfare repeats `unit_morale_loss_mult` (0.15 and 0.1, lines 209 and 212), and its intended enemy-devastation and occupation effects are commented out (213–214). As written it is plain *defend* plus a morale-loss malus plus two battle conditions, yet it carries AI weight 2 against 1. Flavour orders gated on traits.
- **front_commander_pick_weight** (command_values:12 and 40): +25 for the *defend* order added twice. Not economic.
- **pmg_naval_theory** (production_method_groups:30–41): no building uses it, so its four methods and their morale effects are dead, as in 1.13.11.
- **Two defaults**: `pm_no_organization` and `pm_general_training` are both `is_default = yes` (the same for conscription), and both infantry and marines are `default_group = yes`. Harmless as far as visible.
- **pm_samurai_training** (production_methods:144–165): under the warrior-caste law every other barracks method is disallowed. This one is worse in both cost (25% officers) and training rate (25 + 5 against 50 + 8): a law cost (flavour), not an AI choice.

## Coverage (every group of keys in the slice)
| lines | keys (first … last, count) | what the group does | verdict |
|---|---|---|---|
| combat_unit_types 1–3 | header comment | the default-type rule (last defined that can be built) | **flag 2** |
| combat_unit_types 10–379 | irregular … mechanized infantry, 6 | infantry ladder: stats, upkeep, techs, upgrades | monotone; fine per £ incl. wages (App. A); mechanized lacks the invasion malus → borderline |
| combat_unit_types 381–670 | cannon … heavy tank, 5 | artillery ladder (+ heavy tank) | siege kill rate < shrapnel; tanks in no upgrade list → borderline |
| combat_unit_types 672–949 | hussars … light tanks, 5 | cavalry ladder | speed lost after hussars; lancers' morale mult → borderline |
| combat_unit_types 951–1040 | low … high-tier marines, 3 | marine ladder | fine |
| combat_unit_groups 1–26 | infantry, artillery, cavalry, marines | groups, two default_group | fine (borderline note) |
| combat_unit_experience_levels 1–46 | no_veterancy … veterancy4, 5 | veterancy thresholds and bonuses | fine |
| ship_types 1–823 | ship_of_the_line … super_dreadnought, 8 | capital hulls: stats, goods, obsolescence, slots | obsolete timing, coastal-defence value → borderline |
| ship_types 825–1607 | frigate … aircraft_carrier, 10 | cruisers, troop ships, carriers | carrier multiplier, protected-cruiser obsolescence → borderline |
| ship_types 1610–1964 | torpedo_boat … destroyer, 4 | torpedo craft and submarine | fine |
| ship_types 1966–2020 | supply_ship | supply hull, base cost 25 | fine |
| ship_types.md 1–58 | field docs | ai_weight default 1, combat_power_multiplier | no ship type sets `ai_weight` |
| ship_groups 1–26 (+md) | 4 groups | categories; no `ai_weight` (default 1) | fine |
| ship_modification_slots 1–30 | 7 slots | armour/guns/propulsion/range + 3 utility | fine |
| ai_ship_categories 1–29 | 7 categories | AI navy mix; can_build gates | fine (submarines ungated but the strategy gates them) |
| 00_ship_modifications 1–4572 | frigate_armor_light … troop_ship_range_high, ~216 | base modules: weights 1/2/3 × market × doctrine; costs | **flag 4**; weights → borderline; troop propulsion 10/100 → borderline |
| 00_ship_modifications 4572–5650 | torpedo_boat_armor_light … destroyer_range_high, 60 | torpedo-craft modules | as above |
| supply_ship_* (in 00) | 8 modules, no goods, no ai_weight | supply hull variants | fine |
| 01_utility_modifications 1–255 | patrol_boats … camouflage, 11 | utility modules, weight 1 × market × doctrines | **flag 4** |
| mobilization_options 1–29 | basic_supplies | forced minimum (+50% arms goods while mobilised) | fine (cost of war) |
| mobilization_options 31–158 | extra / luxurious supplies | percent bonuses for goods | **flag 3** |
| mobilization_options 160–390 | chocolate … opium, 4 | morale recovery | fine (pass/fail sensible) |
| mobilization_options 392–552 | forced march, truck, rail | movement | fine |
| mobilization_options 554–717 | machinegunners, chemical weapons, flamethrowers (+ commented landing crafts) | flat combat bonuses | **flag 3** |
| mobilization_options 719–877 | motorized / balloon / aerial recon | occupation, conditions | **flag 3** |
| mobilization_options 879–991 | first_aid, field_hospitals | recovery | flag 3 / borderline |
| mobilization_option_groups 1–29 | 6 groups | UI sort weights | fine (UI) |
| ai_regional_objectives 1–380 | acquire_states … protect_country, 5 | AI regional goals | fine (no economic lever; befriend/claims have no `invalid`, can persist) |
| ai_strategic_region_stance_types 1–26 | stance_none … colonize, 4 | stances, fleet permission | fine |
| commander_orders/00_advance 1–313 | advance … tank assault, 7 | order modifiers and AI weights 1–2 | pillager → borderline |
| commander_orders/00_defend 1–225 | defend … guerilla warfare, 5 | order modifiers and AI weights | guerilla duplicate key → borderline |
| naval_mission_types 1–145 | project_power … privateer, 8 | mission behaviours, experience 2 | fine |
| military_formation_flags 1–149 | army_01 … fleet_15, 30 | icons | fine (UI) |
| buildings/05_military 1–48 | barracks, conscription centre | recruit buildings | fine (sizes are the strategies') |
| buildings/05_military 50–107 | naval_fortification, ai_value 1000 (+flavour) | coastal defence building | borderline |
| buildings/05_military 109–172 | naval administration, two logistics centres | sailors; autoscaled logistics | fine |
| production_method_groups/05_military 1–28 | pmg_training(_conscription) | most_productive over the officer ladder | **flag 1** |
| production_method_groups/05_military 30–80 | naval theory (dead), fortification, admin, logistics | other military groups | naval theory dead → borderline |
| production_methods/05_military 1–312 | pm_no_organization … mobile_warfare_tactics_conscription, 12 + samurai | barracks/conscription training | **flag 1**; samurai → borderline |
| production_methods/05_military 314–431 | pm_no_naval_theory … battlefleet_tactics, 5 | unused naval theory methods | dead |
| production_methods/05_military 433–524 | naval fortification basic … advanced, 3 | goods 500 → 1,400 a week a level for defence | borderline |
| production_methods/05_military 526–565 | sailor recruitment, logistics centres, 3 | employment only | fine |
| ai_script_values 7–19 | ai_military_reach_* , 8 | reach thresholds for war targets | fine |
| ai_script_values 147–351 | wanted_army_size_script_value | barracks levels wanted | income term → borderline |
| ai_script_values 353–448 | wanted_marines_size_script_value | marine levels wanted | fine |
| ai_script_values 450–587 | wanted_navy_size_script_value | naval-admin levels wanted | tech multipliers / comments → borderline |
| ai_script_values 589–619 | ai_num_submarines, navy_size_adjusted_by_tech | fleet-split helpers | fine |
| ai_script_values 621–673 | flagship scores | flagship choice, stickiness 1.5 | fine |
| ai_script_values 676–719 | ship_mod_ai_price_* , ship_mod_market_multiplier | module market scaling | **flag 5** |
| ai_script_values 722–785 | ship_mod_doctrine_boost + 5 doctrines | doctrine 1.5 boosts | fine |
| ai_script_values 1–5, 21–144, 787–808 | strait, ambition, attitudes, impose law, play acceptance, decree levels | not military (other slices) | not audited here |
| command_values 1–490 | front_commander_pick_weight … naval_battle_size, 7 | battle sizing and unit selection | duplicate +25 → borderline; fine otherwise |
| prestige_values 1–15 | prestige_from_army/navy PP, 4 | prestige per power projection | fine (modelled gain) |
| negotiation_values 620–650 | convert_gdp_to_army_size, average_barracks_power_projection, negotiate_app_increase | army-quest targets | fine |
| 00_diplomacy_values 11–30 | army_projection_* , 3 | liberty desire from army ratio | fine |
| occupation_values 1–30 | concentration_of_defensive_mobilized_battalions, terrain counts | occupation helpers | fine |
| war_support_values 5–8 | military_size | army + navy size | fine |

## Appendix A: land units in definition order (the engine's default = the last one unlocked)
Goods at base prices, per battalion per week. Wages: 1,605 weight-units a level (no-organisation method), £144 a week at £0.089 (Britain 1900); "stat/£" = (offense + defense) ÷ (goods + £144).

| group | type (tech, era) | off / def / morale loss | other | upkeep goods | £/wk | stat/£ |
|---|---|---|---|---|---|---|
| infantry | irregular (none) | 10 / 10 / 15 | | none | 0 | 0.139 |
| | line (line_infantry, 1) | 20 / 25 / 10 | | 1 small arms | 60 | 0.221 |
| | skirmish (general_staff, 2) | 25 / 35 / 10 | | 2 SA + 1 ammo | 170 | 0.191 |
| | trench (trench_works, 4) | 30 / 40 / 8 | | 3 SA + 2 ammo | 280 | 0.165 |
| | squad (nco_training, 5) | 40 / 50 / 6 | | 3 SA + 3 ammo + 1 radio | 410 | 0.162 |
| | mechanized (mobile_armor, 5) | 50 / 60 / 4 | dev +0.1, no invasion malus | 3 SA + 3 ammo + 1 oil + 1 radio + 1 tank | 530 | 0.163 |
| artillery | cannon (artillery, 1) | 25 / 15 / 10 | kill 0.1, dev 0.1, speed −20% | 1 artillery | 70 | 0.187 |
| | mobile (napoleonic_warfare, 1) | 30 / 15 / 8 | kill 0.2, dev 0.15 | 2 art | 140 | 0.158 |
| | shrapnel (breech_loading_artillery, 3) | 45 / 25 / 6 | kill 0.3, dev 0.15 | 3 art + 3 ammo | 360 | 0.139 |
| | siege (defense_in_depth, 4) | 55 / 30 / 6 | **kill 0.25**, dev 0.2 | 4 art + 4 ammo + 1 radio | 560 | 0.121 |
| | heavy tank (mobile_armor, 5) | 70 / 35 / 4 | kill 0.25, morale dmg +0.15 | 3 tanks + 4 art + 4 ammo + 1 radio + 3 oil | 920 | 0.099 |
| cavalry | hussars (standing_army, 1) | 15 / 10 / 10 | **mob. +25%, move +25%** | 1 grain | 20 | 0.152 |
| | dragoons (line_infantry, 1) | 20 / 25 / 8 | occupation +0.3 | 1 grain + 2 SA | 140 | 0.158 |
| | cuirassiers (line_infantry, 1) | 25 / 20 / 8 | occupation +0.3 (default over dragoons) | 1 grain + 2 SA | 140 | 0.158 |
| | lancers (napoleonic_warfare, 1) | 30 / 20 / 6 | kill +0.05, **morale loss ×1.05** | 2 grain + 2 SA + 2 iron | 240 | 0.130 |
| | light tanks (mobile_armor, 5) | 45 / 45 / 4 | mob. +20%, dev 0.1 | 2 tanks + 2 art + 2 oil + 2 ammo + 2 radios | 640 | 0.115 |
| marines | low (line_infantry, 1) | 20 / 25 / 10 | | 1.5 SA | 90 | 0.192 |
| | mid (power_of_the_purse, 2) | 25 / 35 / 10 | | 2.5 SA + 1.5 ammo | 225 | 0.163 |
| | high (landing_craft, 4) | 30 / 40 / 8 | | 4 SA + 3 ammo | 390 | 0.131 |

Per soldier (manpower is the binding labour cost) every later type is stronger. Per total £ infantry is flat from line infantry on, while artillery, cavalry and marines decline. Heavy tanks give half the cannon's points per £.

## Appendix B: hulls (base prices; "light" / "high" = all four base slots at the light / heavy module)
| type | AI category | tech | hull goods £ | + light / + high modules £ | CP light / high* | PP | hull dmg L / H | HP L / H | speed L / H | crew |
|---|---|---|---|---|---|---|---|---|---|---|
| ship of the line | battle line | drydocks | 21,800 | 13,450 / 33,800 | 243 / 1,078 | 100 | 45 / 75 | 1,750 / 2,400 | 9.5 / 15 | 800 |
| early ironclad | battle line | ironclad | 91,000 | 55,950 / 126,000 | 486 / 2,155 | 190 | 130 / 220 | 3,050 / 4,150 | 13 / 16.5 | 1,000 |
| modern ironclad | battle line | monitor | 116,500 | 69,150 / 157,100 | 608 / 2,694 | 210 | 185 / 305 | 3,775 / 5,150 | 13 / 17.5 | 1,100 |
| pre-dreadnought | battle line | pre_dreadnought | 212,500 | 137,600 / 298,050 | 972 / 4,310 | 345 | 225 / 375 | 4,175 / 5,750 | 13 / 17.5 | 1,100 |
| dreadnought | battle line | dreadnought | 279,500 | 192,350 / 380,400 | 1,216 / 5,388 | 435 | 250 / 410 | 4,650 / 6,300 | 15 / 20 | 1,200 |
| super-dreadnought | battle line | battleship | 315,500 | 232,650 / 431,650 | 1,459 / 6,465 | 465 | 285 / 475 | 5,275 / 7,200 | 15 / 20 | 1,200 |
| monitor | coastal | ironclad | 29,900 | 16,800 / 43,950 | 292 / 1,293 | 35 | 85 / 145 | 1,750 / 2,550 | 12 / 16.5 | 200 |
| coastal defence ship | coastal | monitor | 90,600 | 54,350 / 129,950 | 365 / 1,616 | 55 | 115 / 195 | 2,850 / 3,800 | 12 / 16.5 | 300 |
| frigate · iron frigate | screens | – · ironclad | 12,000 · 31,400 | 6,500 / 19,400 · 15,350 / 44,550 | 97 / 431 · 122 / 539 | 100 · 175 | | | | 500 · 600 |
| protected · armored · light cruiser | screens | sea_lane · pre_dread · battleship | 65,100 · 74,000 · 81,600 | 37,200 / 90,600 · 45,200 / 103,850 · 52,950 / 114,750 | | 220 · 245 · 255 | | | | 750 · 700 · 500 |
| seaplane tender · carrier | carriers | dreadnought · carrier | 80,000 · 133,000 | 48,000 / 124,400 · 71,800 / 191,300 | | 135 · 275 (×2 AI power) | | | | 300 · 600 |
| torpedo boat · TBD · destroyer | torpedo | torpedoes · sea_lane · destroyer | 40,000 · 50,900 · 80,000 | | | 110 · 145 · 200 | | | | 200 |
| submarine | submarines | submarine | 71,400 | 39,850 / 111,450 | | 55 | | | | 200 |

\* CP = `modification_construction_cost` × levels × 1.05^levels, assuming light / medium / high = levels 1 / 2 / 3 (00_defines:874–875); utility slots excluded.

## Appendix C: mobilisation options per battalion (base prices; the cost bar is 20 × £/wk; AI value from the modifier `ai_value`s; before the active-options divisor and randomness)
| option | £/wk (line inf · squad inf) | bar | AI value | taken? | note |
|---|---|---|---|---|---|
| extra supplies | 60 · 147.5 | 1,200 · 2,950 | 2,250 | yes · no | real flat value on line inf ≈ 700 |
| luxurious supplies | 135 · 222.5 | 2,700 · 4,450 | 2,250 | no | |
| chocolate · tobacco · liquor · opium | 30 · 20 · 15 · 25 | 600 · 400 · 300 · 500 | 500 | no · yes · yes · tie | |
| forced march | 0 | 0 | 500 × weight 0 (1 with a cruel / reckless / arrogant commander) | no (trait: yes) | |
| truck · rail transport | 50 · 30 | 1,000 · 600 | 3,000 · 2,000 | yes | mobilisation speed valued 0 |
| machinegunners | 110 | 2,200 | 1,500 | **no** | +5 / +10, 0.136 pts/£ |
| chemical weapons | 60 | 1,200 | 2,500 | yes | |
| flamethrowers | 40 | 800 | 2,000 | yes | +50% devastation valued 0 |
| motorized recon | 120 | 2,400 | 3,000 | yes | |
| balloon recon | 60 | 1,200 | 1,000 | **no** | only −20% attrition counts |
| aerial recon | 100 | 2,000 | **0** | **no** | |
| first aid · field hospitals | 80 · 140 | 1,600 · 2,800 | 500 · 1,000 | no | halved in 1.15.2 |
