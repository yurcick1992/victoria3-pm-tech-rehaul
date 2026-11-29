# Slice A: `common/defines/00_ai.txt` lines 1–694 (NAI: strategy and spending timers, wage and tax AI, construction caps and debt pauses, diplomacy, mobilisation, conscription, government reform, unification, diplomatic plays, wargoals, straits, Cossack hosts, tech research, incorporation, defend/invade values, invasions, shipbuilding, supply ships, general and admiral orders, convoys, colonisation)

Lines / files read: `C:\claude-code\vic3_game_1.15.2\game\common\defines\00_ai.txt` lines 1–694, every line (line 694 is blank; 695 starts the
conscription-centre spending group, outside the slice). Note: the slice also holds the wage-level AI (17–34), the tax AI (207–216) and the
construction caps / debt pauses (218–228), which the task's summary did not list; they are covered here.

Cross-checks read: 1.13.11 and 1.15.1 `00_ai.txt` (key-by-key diff: **no value in lines 1–694 changed since 1.13.11**; 1.15 added the
wage-level AI, the mobilisation expense caps, the minimum-mobilisation cap, the supply-ship and obsolete-ship-sale keys, Cossack hosts,
`START_DIPLO_PLAY_MIN_WARGOAL_SCORE`; 1.15.1 → 1.15.2 added only `NUM_DAYS_TO_REMEMBER_FAILED_TRANSPORT_FLEET`); `00_defines.txt`
(TECH_AHEAD_OF_TIME_PENALTY_FACTOR, supply-ship and gold-reserve keys); `static_modifiers/00_code_static_modifiers.txt` (wage levels,
supply-ship construction levels); `mobilization_options/00_mobilization_option.txt`; `ship_types` (supply ship); `ai_strategies`
(boldness); `country_ranks`; `war_goal_types/04_contain_threat.txt`, `diplomatic_plays` (dp_contain_threat); `buildings/15_special.txt` and
`production_methods/15_special.txt` (Cossack host). Project: FINDINGS (F124, F160, F218, F244, F270), MODDING_NOTES (research section),
BALANCE_FRAMEWORK (§10.75 table).

The mod overrides exactly one key of this slice: `CONSTRUCTION_MAX_NUM_PRODUCTION_BUILDING_CONSTRUCTIONS_SCALED` (0.05 → 0.1). No W8
(design) entry exists here: every key is AI behaviour.

## Flags (most likely to matter first)

### NAI.CONSTRUCTION_MAX_NUM_PRODUCTION_BUILDING_CONSTRUCTIONS_SCALED = 0.05  (00_ai.txt:219; with _BASE = 1 :218, _SCALED_MAX = 999 :220)   [W5]  severity: unknown · confidence: low
- What it does: a HARD cap on how many production-building constructions the country-level AI keeps queued: 1 + 0.05 × its weekly
  construction production. Past it, nothing more is queued however much money it holds. **The mod overrides it to 0.1.**
- Interacts with: the money-spending and investment-pool defines (lines 707+, other slice; the mod overrides four of them), the per-item
  absorption of construction points (an engine limit not exposed in defines), `CONSTRUCTION_RESERVES_NEW_CONSTRUCTIONS` 0.1 (:224).
- Why weird: a count cap scaled by points/week binds whenever the queued items cannot absorb the whole capacity — at 400 CP/week the cap is
  21 items, so every item must absorb ≥ 19 CP/week for nothing to idle. If they cannot, construction capacity idles and the treasury (or,
  if the cap also reaches the private queue, the pool) accumulates instead of becoming plant. Its only purpose looks like tick cost or
  pacing; nothing in the game gains from unspent capital.
- Expected effect of the vanilla value: if it binds, less construction per £ held, a larger hoard, lower GDP; size unknown.
- Older versions: same in 1.13.11 and 1.15.1.
- Project evidence: F124 (the "eager" define set, of which reverting this to 0.05 was one part, cut backlogs to a third and the pool below
  vanilla's, but the two seeds split 0.74× / 1.45× and F124 §3 retracts the reading that this cap caused the low seed: "the define IS a
  hard cap… what does not survive is the inference that it caused run 1's shortfall"); BALANCE_FRAMEWORK §10.75 table: "the least
  understood of the set".
- A less weird value and the cheapest probe: 0.1 (the mod's) or higher; vanilla + this define alone as a defines-only continuation
  (§10.118.1) from kept vanilla 1880 and 1910 saves, 5 years, paired against vanilla's defines; read the government and private queue
  lengths, construction points used ÷ available, treasury and pool ÷ GDP, world GDP.

### NAI.DIPLO_PLAY_BACK_DOWN_CHANCE_THRESHOLD = 0 · _GUARANTEED_THRESHOLD = -75 against DIPLO_PLAY_CONFIDENCE_FORCE_BALANCE_FACTOR = 75 (at DIPLO_PLAY_FORCE_BALANCE_SCALE = 4.0) and the boldness terms  (00_ai.txt:238–245, 280, 305, 310, 313)   [W6, W4]  severity: unknown (plausibly medium) · confidence: low
- What it does: the AI considers backing down from a play only while confidence + boldness < 0 (0.4%/day before the countdown, 2%/day
  after, above escalation 30), ×4 below −50, always below −75 (only at escalation ≥ 95). Confidence's largest term is the force balance,
  ±75 at a 4:1 ratio, "scaled down if lower"; the rest are ±10–25.
- Interacts with: boldness = strategy base (`diplomatic_play_boldness` 50 in `00_default_strategy.txt:1258`, plus −25…+75 from the
  diplomatic strategies) + rank value × `DIPLO_PLAY_BOLDNESS_FROM_RANK` 3 (great power rank value 7 → +21) + `DIPLO_PLAY_BOLDNESS_PRIMARY_DEMANDS`
  0.5 per impact point of the enemy's primary demands (impact = maneuvers × 1 + infamy × 0.5, × 2 for conquest, :297–299), each factor
  multiplied by a dice roll of unknown range.
- Why weird: the boldness scale swamps the force-balance scale. Illustration: a great power on default boldness (50 + 21) facing a demand
  for one state (maneuvers 40, infamy 20 → impact 100 → +50) has b ≈ 121; even outmatched 4:1 (c = −75) it reads c + b ≈ +46 and never
  even rolls to back down. A minor (rank 2 → +6, b ≈ 56 + 50) outmatched 4:1 reads ≈ +31. The demand-scaled term grows the more the AI stands
  to lose, which is exactly when a hopeless war loses it the same thing plus the war. A war fought at a force deficit costs conscripts out
  of work, mobilisation goods, casualties, devastation and war exhaustion, and usually ends in the same cession.
- Expected effect of the vanilla value: more wars, longer, fought by the side that expected to lose; GDP and population lower for both
  sides. Size unknown: plays and wars are frequent but each is local.
- Uncertainty: the dice range and the force-balance curve are not exposed; a defender can win by the attacker's war support collapsing (the
  peace and capitulation logic, lines 1019+, other slice), so fighting outmatched is not always a loss.
- Older versions: same in 1.13.11 and 1.15.1.
- Project evidence: F244 lists the confidence terms (read from the defines, not measured); no measurement of back-down behaviour found.
- A less weird value and the cheapest probe: `DIPLO_PLAY_BACK_DOWN_CHANCE_THRESHOLD` 0 → +50 (or the strategies' base boldness 50 → 0);
  defines-only continuations from several kept vanilla saves (1850, 1880, 1910), 10 years each against vanilla's defines; count plays ending
  in war vs back-down, wars by initial force ratio and outcome, conscripts raised, world GDP and population.

### NAI.DIPLO_PLAY_BOLDNESS_CONTAINMENT_PLAY = 100 with MOBILIZATION_MIN_MOBILIZATION_CONTAINMENT_WAR = 1.0  (00_ai.txt:307, 143; also :144 MAX_ENEMY_RATIO 4.0, :230, :254, :284)   [W6, W4]  severity: small (rare) · confidence: medium
- What it does: in a "Cut Down to Size" play (a great power against a pariah, `dp_contain_threat`) every involved country gets +100
  boldness, and every AI fighting the war mobilises at least 100% of its forces, the floor capped only at the level giving 4× the enemy's
  strength.
- Interacts with: `AI_PEACE_AGREEMENT_UNACCEPTABLE_WARGOAL_VALUE` −1000 "such as cut down to size" (00_ai.txt:1022, other slice): the target
  refuses any peace that enforces the wargoal; `CONTAINMENT_PLAY_PARTICIPATION_RANK` 7 and `DIPLO_PLAY_CONTAINMENT_PLAY_FACTOR` 100 pull
  every great power in.
- Why weird: the +100 goes to the TARGET too ("all involved countries"), so with c ≥ −75 it can never reach c + b < 0 and never backs down
  — against a coalition of great powers, when backing down costs only its conquests of the last 10 years (`WAR_GOAL_CONTAIN_THREAT_YEARS_SINCE_CONQUEST`)
  and the war costs those plus the war. Each great power then mobilises its whole army (up to 4× the enemy each, if the floor is per
  country), far above the 1.5× its own desired ratio asks of a main participant (:124–126).
- Expected effect of the vanilla value: a full-mobilisation coalition war fought to collapse each time a pariah is contained; large for the
  countries involved, rare worldwide.
- Older versions: same in 1.13.11 (the 4.0 cap is new in 1.15; before it the floor was uncapped).
- Project evidence: none found.
- A less weird value and the cheapest probe: the boldness to the initiator's side only (or +25), the containment floor 0.5; a constructed
  probe is needed (raise one AI's infamy to pariah by script in a kept save) since the event is rare.

### NAI.MOBILIZATION_BASE_DESIRED_RATIO_TO_ENEMY = 0.5 and the added ratios, with MOBILIZATION_MINOR_ALLY_* and MOBILIZATION_MIN_MOBILIZATION_MAX_ENEMY_RATIO = 4.0  (00_ai.txt:124–145)   [W6]  severity: unknown · confidence: low
- What it does: each AI wants mobilised army power = enemy mobilised power × (0.5 + 1.0 main attacker/defender + 0.75 loyal subject +
  0.5 peace negotiator + 0.5 local fronts + 0.5/1.0 occupation + 2.0 existential); floors of 15–100% of its forces apply in listed
  situations, capped at 4× the enemy. Only a MINOR ally (≤ 15% of the alliance's power, no fronts) skips mobilising when its side already
  has 2× the enemy.
- Why weird: the only side-aware rule is the minor-ally exemption, which suggests each larger participant sizes its mobilisation against
  the whole enemy rather than against its side's shortfall. If so, a main defender (1.5×) with two great-power peace-negotiator allies
  (1.0× each) fields 3.5× the enemy's mobilised power, all of it paying mobilisation goods (basic supplies alone: +0.75 grain a battalion
  and +50% military goods) and, where regulars fall short, conscripts pulled from work (`CONSCRIPTION_INSUFFICIENT_FORCES_FACTOR` 1). The
  4× cap on the floors is 2.7× a main participant's own desired ratio.
- Expected effect of the vanilla value: over-mobilisation in coalition wars; goods and labour lost; size unknown.
- Uncertainty: the comment's "total amount of mobilized army power" may mean the side's total, in which case nothing is wrong.
- Older versions: same in 1.13.11 (the 4.0 cap and the expense caps are new in 1.15).
- Project evidence: none on sizing (MODDING_NOTES: "share of the army mobilised" is not computable from the summaries).
- A less weird value and the cheapest probe: first establish the reading — from kept vanilla saves inside coalition wars, a few months of
  continuation, read each participant's mobilised battalions against the enemy side's; then a defines-only arm with the floors' cap 4.0 → 1.5.

### NAI.SUPPLY_SHIP_ALLOCATION_LOW_RATIO = 1.0 · _VERY_LOW_RATIO = 1.5 · DISBAND_EXCESS_SUPPLY_SHIPS_MIN_RATIO = 2.0  (00_ai.txt:588–593)   [W4, W7]  severity: small · confidence: medium
- What it does: below 0.5× its wanted supply ships the AI allocates High, between 1.0× and 1.5× still Low (25% of all ship construction,
  `country_supply_ship_construction_ratio_low`), above 1.5× Very Low (no add, i.e. none); it decommissions only above 2.0× wanted, and then
  down to 1.0×. `SUPPLY_SHIP_CONSTRUCTION_MAX_INCOME_FRACTION` 0.1 keeps at least Low until the wanted count is met.
- Why weird: the AI keeps BUILDING supply ships past its own wanted number, to 1.5×, and keeps up to 2×: a standing 50% surplus, each ship
  130 hardwood + 130 fabric to build, 300 crew, weekly maintenance and construction-point upkeep, and a quarter of shipbuilding diverted
  from warships while it fills. Nothing in the comments argues a buffer.
- Expected effect of the vanilla value: small, steady over-spending on supply ships and crews by every naval AI.
- Older versions: new in 1.15 (the supply-ship system); same in 1.15.1.
- Project evidence: none found.
- A less weird value and the cheapest probe: VERY_LOW_RATIO 1.5 → 1.0 and DISBAND 2.0 → 1.25; a 5-year defines-only continuation from a
  kept 1.15.2 save with a naval war on; read supply ships ÷ wanted, shipyard goods bought, sailors.

### NAI.TECH_COST_PENALTY_FACTOR = 5.0  (00_ai.txt:500)   [W7, W2]  severity: unknown (likely small) · confidence: low
- What it does: the AI's tendency to research a technology is divided by 1 + 5 × ahead-of-time penalty ÷ era cost = **1 + 1.25 Σ**
  (MODDING_NOTES, from F160's exact penalty: cost = era cost × (1 + 0.25 Σ), Σ = unresearched earlier-era techs of the same category, × eras
  apart).
- Why weird: the AI penalises anachronism at 5× its real innovation cost. Σ = 2: the technology costs 1.5×, the AI divides its weight by
  3.5; with the pick randomised in [x/2, 2x], a ≥ 4× edge guarantees the pick (MODDING_NOTES), so a technology with Σ ≥ 2.4 is never chosen
  over an unpenalised one of equal weight, whatever it is. Vanilla's weights are near flat, so this divisor, not value, decides much of
  the order.
- Expected effect of the vanilla value: slower adoption of penalised production technologies; partly self-correcting (filling the gaps first
  lowers later costs, so total innovation spent may even fall). GDP effect small or unknown.
- Older versions: same in 1.13.11 and 1.15.1.
- Project evidence: F160 (the penalty's exact form), MODDING_NOTES "The AI's exposed weighting has no progress term"; not varied.
- A less weird value and the cheapest probe: 1.0 (the divisor then equals the cost ratio); a 10-year defines-only continuation from a kept
  1880 save; read ahead-of-time picks, technologies acquired per country, production-category share.

### NAI.WAGE_RAISE_MIN_BALANCE_TO_IGNORE_RATIO = 30000  (00_ai.txt:34; with WAGE_RAISE_MIN_INCOME_RATIO 1.3 :28, WAGE_CUT_INCOME_RATIO_THRESHOLD 1.05 :26, WAGE_CUT_MIN_WEEKS_OF_GOLD_RESERVES 20 :33)   [W7, W5]  severity: small · confidence: medium (unit), low (harm)
- What it does: an absolute £30,000 weekly surplus lets the AI raise government or military wages above its baseline (medium) even when
  income ÷ expenses is under the 1.3 the ratio rule asks.
- Why weird: every sibling is a ratio; this one is an unscaled £ figure, so it never triggers for an 1836 country and always for a major
  once its budget passes roughly £150k a week (a 1930s major's weekly income is £1M+, where £30k is ~2%). A large economy can then raise
  wages at a ratio of 1.01–1.05, slip into deficit, and — while its reserves cover 20 weeks of that deficit — ride it out at the raised
  level. What a raise buys is modelled (+5% / +10% authority, +1 / +2 IG approval; military: morale recovery, prestige), so the cost is not
  for nothing; the weirdness is the threshold's unit.
- Expected effect of the vanilla value: late-game majors pay above-baseline wages out of thin surpluses or small deficits; small.
- Older versions: new in 1.15 (1.13.11 has no wage-level AI); same in 1.15.1.
- Project evidence: none found.
- A less weird value and the cheapest probe: a fraction of weekly income (e.g. the raise allowed when surplus ≥ 0.3 × expenses, which the
  ratio rule already says), or a huge value to disable; read majors' wage levels and budget balance over a 5-year continuation.

## Borderline (noted, not flagged)
- `MOBILIZATION_OPTION_MONEY_COST_FACTOR` = 20 (:117): every option's script `ai_weight` is a flat 1 (forced march 0), so whatever the engine
  compares cost × 20 against cannot be the script weight alone; the value side is unknown. 1.15's expense caps (:120–122, 10%–100% of army
  goods by war significance, 10% hysteresis) bound the spend; `GOODS_SHORTAGE_MULT` 0 is economically sound.
- `CONSCRIPTION_SMALL_STANDING_ARMY_MIN_CONSCRIPTS_FACTOR` = 0.02 (:150): an all-conscript army raises ≥ 50% of its conscripts (25 pp above
  0.75 × 2%) whenever it mobilises, pulling workers from jobs even in small wars.
- `CONSTRUCTION_DEBT_PAUSE` 0.4 / `_RESUME` 0.2 (:225–226): pauses government construction while construction sectors stay on the payroll
  (idle capacity if private construction does not take it up); a prudent austerity step otherwise.
- Tax AI (:207–216): holds surpluses of 25% (no debt) to 100% (below desired) before lowering taxes, with no "reserves full" exit, beside
  gold reserves that decay above their limit (`GOLD_RESERVE_RETURNS_FACTOR`, 00_defines, other slice). Possible limit cycle at 1.25 if
  "at or above desired" (:213) is literal against :209. Treasury cash generation is a closed lever (CLAUDE §2.1).
- `CONSTRUCTION_MAX_NUM_GOVERNMENT_BUILDING_CONSTRUCTIONS_SCALED` 0.05 / `_MAX` 99 (:222–223): the same hard-cap form for government buildings,
  with a max one order below the production cap's 999; no reason given.
- `MIN/MAX_TICKS_TO_UPDATE_BUILDING_SPENDING_STATE` 100 / 200 (:12–13): a building-spending state is held 3–7 months unless a "specific reason"
  updates it; pacing / tick cost.
- `SHIP_RETROFIT_MIN_SCORE_FACTOR` 2.0, `SHIP_TEMPLATE_CREATION_MIN_SCORE_FACTOR` 1.5 (:561–562): obsolete designs kept until a design is 2× better;
  retrofits cost too, and the obsolete-ship sale/disband rules (:574–586) clear the worst.
- `FLEET_RECALL_HULL/CREW_RATIO_PEACE` 1.0 (:564, :566): recall any damaged fleet at peace; docking cuts upkeep goods by 80%, so it saves money;
  the 1.13 fleet path loop that rode on recalls (F218) is absent on 1.15 (F270).
- `SHIP_TRANSFER_BASE_VALUE_PER_CONSTRUCTION_POINT` 150 (:574): a base-valued £/CP (W3 in form), but the comment argues it as an acceptance-scale
  constant; the asks (0.15 / 0.17) come to ~56% / 64% of the stated £40/CP replacement cost.
- `DIPLO_PLAY_FORCE_BALANCE_NAVY_WEIGHT` 0.1 (:281): navy weighs a tenth of army in force balance; plays against island powers it cannot invade
  may be under-estimated.
- `DIPLO_PLAY_TAKE_SIDES_MIN_BOLDNESS` 25 / `_CHANCE` 0.004 × boldness a day (:254–255): bold AIs join plays with no gain for themselves; flavour.
- `DIPLOMATIC_DEMAND_ACCEPTANCE_BASE` −50 (:85): even a 4× stronger demander buys only a scaled random acceptance, so demands mostly become plays.
- `COSSACK_HOST_STICKYNESS` 2.0 (:492): a host is a subsistence-type building reserving 20% of the state's arable land; the stickiness is argued
  in its comment and the host buys migration pull, colony growth and turmoil relief (and has a 120-month removal cooldown, 00_defines).
- `WAGE_CUT_INCOME_RATIO_THRESHOLD` 1.05 (:26): may cut wages at a 0–5% surplus; the 20-weeks-of-reserves rule (:33) probably prevents it.
- `INCORPORATE_STATE_MIN_POPULATION` 100000 (:504): absolute; small states never incorporated (incorporation has costs, so not flagged).
- Comment errors (W7, text only): :136 names a non-existent `MOBILIZATION_MIN_MOBILIZATION_ESCALATION_START`; :213–215 say "raise taxes" on
  LOWER_TAX keys; :318 loyalists' comment says "turmoil"; :477 HIGH_AGGRESSION says "for low aggression AI"; :223 names `…_GOVERNMENT_CONSTRUCTIONS_SCALED`.
  The days-left pairs (:59–60, :81–82, :274–275) are consistent with their 00_defines timeouts (30, 14, 14).

## Coverage (every group of keys in the slice)
| lines | keys (first … last, count) | what the group does | verdict |
|---|---|---|---|
| 1–4 | DEFAULT_STRATEGY_STRING, STRATEGY_RANDOM_FACTOR (2) | default strategy, strategy randomness | fine |
| 6–8 | TICKS_FOR_FULL_SPENDING_VARIABLES_UPDATE … NUM_FAILED_AUTHORITY_SPENDING_ATTEMPTS_FOR_UPDATE (3) | spending refresh cadence | fine (pacing) |
| 10–13 | MIN/MAX_TICKS_TO_UPDATE_BUILDING_SPENDING_STATE (2) | spending-state hold time | borderline |
| 15 | MIN_SUBJECT_TYPE_VALUE (1) | subject-type value floor | fine |
| 17–21 | GOVERNMENT_MONEY_SPENDING_ENABLED … MILITARY_WAGE_LEVEL_CHANGES_ENABLED (5) | AI toggles | fine |
| 22–34 | CHANGE_GOVERNMENT_WAGE_LEVEL_START_OF_GAME_DAYS_TO_WAIT … WAGE_RAISE_MIN_BALANCE_TO_IGNORE_RATIO (13) | wage-level AI (new in 1.15) | flag (:34); borderline (:26) |
| 35–36 | PRODUCTION_BUILDING_CONSTRUCTION_ENABLED, AUTONOMOUS_INVESTMENT_CONSTRUCTION_ENABLED (2) | construction toggles | fine |
| 38–47 | CHANGE_STRATEGY_THRESHOLD … CHANGE_STRATEGY_DIPLOMATIC_LIBERTY_DESIRE_CHANGE (8) | strategy re-roll points | fine (flavour) |
| 49–50 | COUNTRY_GOAL_STRATEGIC_UPDATE_COUNT, _ADJUSTMENT_UPDATE_COUNT (2) | goal update batching | fine (tick cost) |
| 52–53 | DECLARE_BANKRUPTCY_MIN_DAYS_IN_DEFAULT, _COOLDOWN_DAYS (2) | bankruptcy timing | fine |
| 55–57 | BASE_AGGRESSION … UNIFICATION_AGGRESSION_MULT_SAME_TIER (3) | play-start chance | fine (flavour) |
| 59–71 | DIPLO_PROPOSAL_DAYS_LEFT_MAX … DIPLO_PROPOSAL_TRANSFER_PACT_RELUCTANCE (12) | proposal timing, cooldowns, acceptance | fine |
| 73–78 | OBLIGATION_RECENTLY_REPUDIATED_DESIRE_MULT … DIPLO_BREAK_PACT_WEIGHT (4) | obligations, pact breaking | fine |
| 80–96 | DIPLOMATIC_DEMAND_ALWAYS_ACCEPT_THRESHOLD … DIPLOMATIC_DEMAND_CALL_IN_OBLIGATION_VALUE (16) | answering demands | borderline (:85) |
| 98–100 | INFLUENCE_DEFICIT_RECOVER_INFLUENCE_BASE_VALUE … _OVER_SPENDING_LIMIT_MULT (3) | pact breaking in influence deficit | fine |
| 102 | MIN_AVAILABLE_LABOR_FOR_NEW_BUILDING (1) | labour check before building | fine |
| 104–114 | MIN_COMBAT_UNITS_FOR_COMMANDER_ABSOLUTE … RECRUITABLE_COMMANDER_DISFAVORED_IG_FACTOR (9) | commander recruitment | fine |
| 116–122 | MOBILIZATION_OPTION_RANDOM_FACTOR … MOBILIZATION_OPTIONS_EXPENSE_HYSTERESIS (7) | mobilisation options | borderline |
| 124–145 | MOBILIZATION_BASE_DESIRED_RATIO_TO_ENEMY … MOBILIZATION_MIN_MOBILIZATION_MAX_FLOOR (22) | mobilisation sizing and floors | flag ×2 (sizing; containment :143) |
| 147–150 | CONSCRIPTION_INSUFFICIENT_FORCES_FACTOR … CONSCRIPTION_SMALL_STANDING_ARMY_MIN_CONSCRIPTS_FACTOR (4) | conscription | borderline (:150) |
| 152–167 | MIN_GOVERNMENT_LEGITIMACY … REGIME_CHANGE_REFORM_GOVERNMENT_CLOUT_FACTOR_MULTIPLIER (14) | government composition | fine (politics) |
| 169–173 | IDEOLOGICAL_OPINION_* (5) | ideological opinion | fine |
| 175–202 | UNIFICATION_MIN_SUPPORT_SCORE … UNIFICATION_POWER_BLOC_FACTOR (28) | unification support | fine (flavour) |
| 204–205 | STRATEGIC_REGION_STANCES_RANDOM_FACTOR, _STICKINESS (2) | regional stances | fine |
| 207–216 | CHANGE_TAX_START_OF_GAME_DAYS_TO_WAIT … RAISE_TAX_HIGH_DEBT_OVERRIDE_RATIO (10) | tax AI | borderline |
| 218–228 | CONSTRUCTION_MAX_NUM_PRODUCTION_BUILDING_CONSTRUCTIONS_BASE … CONSTRUCTION_DEBT_PAUSE_CRITICAL_CONSTRUCTION (11) | construction caps, reserves, debt pauses | flag (:219, mod-overridden); borderline (:222–226) |
| 230 | CONTAINMENT_PLAY_PARTICIPATION_RANK (1) | great powers join containment | part of containment flag |
| 232–236 | START_DIPLO_PLAY_RANDOM_FACTOR … START_DIPLO_PLAY_LIKELY_ALLY_STRENGTH_WEIGHT (5) | starting plays | fine |
| 238–252 | DIPLO_PLAY_BACK_DOWN_CHANCE_THRESHOLD … DIPLO_PLAY_REVERSE_SWAY_THRESHOLD (15) | backing down, adding wargoals, sway thresholds | flag (back-down) |
| 253–284 | DIPLO_PLAY_SWAY_LEANING_SIDE_MILITARY_STRENGTH_MULT … DIPLO_PLAY_CONTAINMENT_PLAY_FACTOR (32) | side-taking, neutrality timing, abandoning, sway timing, army and force-balance scales | borderline (:254–255, :281); scales used in flags |
| 286–294 | DIPLO_PLAY_SWAY_LOW_IMPACT_FACTOR … DIPLO_PLAY_CALL_ALLY_PREFERENCE_SCORE (8) | sway acceptance details | fine |
| 296–299 | DIPLO_PLAY_WAR_GOAL_IMPACT_* (3) | wargoal impact | fine (used in back-down flag) |
| 301–310 | DIPLO_PLAY_BOLDNESS_FROM_RANK … DIPLO_PLAY_BOLDNESS_PRIMARY_DEMANDS (4) | boldness | in flags (back-down, containment) |
| 312–332 | DIPLO_PLAY_CONFIDENCE_FORCE_BALANCE_FACTOR … DIPLO_PLAY_CONFIDENCE_VERY_HIGH_THRESHOLD (20) | confidence | in back-down flag; comment error :318 |
| 334–351 | DIPLO_PLAY_NEUTRALITY_MIN … DIPLO_PLAY_NEUTRALITY_TRUCE_FACTOR (13) | neutrality | fine (prudent) |
| 353–372 | DIPLO_PLAY_SYMPATHY_RANGE_MIN … DIPLO_PLAY_SYMPATHY_INCREASE_ADDED_PRIMARY_WARGOAL (17) | sympathy | fine (flavour) |
| 374–388 | DIPLO_PLAY_SWITCH_SIDES_FACTOR … DIPLO_PLAY_SAME_POWER_BLOC_TARGET_FACTOR (15) | side preference | fine (flavour) |
| 390–426 | DIPLO_PLAY_RELATIONS_* (6), DIPLO_PLAY_ATTITUDE_* (28) | relations and attitude scoring | fine (flavour) |
| 428–443 | DIPLO_PLAY_SWAY_RANDOM_FACTOR … DIPLO_PLAY_SWAY_DIPLOMATIC_PACT_DESIRE_FACTOR (16) | sway offers | fine |
| 445–470 | DIPLO_PLAY_REVERSE_SWAY_ADDED_MILITARY_POWER_FACTOR … DIPLO_PLAY_REVERSE_SWAY_CALL_ALLY_DESIRE (15) | reverse sways | fine |
| 472–478 | DIPLO_PLAY_ADD_WARGOAL_MIN_SCORE, LOW/HIGH_AGGRESSION_*, AI_AGGRESSION_MAX_ACCEPTABLE_INFAMY (6) | wargoal floor, aggression game rules | fine; comment error :477 |
| 480–484 | WAR_GOAL_RANDOM_FACTOR … WAR_GOAL_NOT_PRIMARY_DEMAND_FACTOR (4) | wargoal choice | fine |
| 486–492 | STRAIT_*_STICKYNESS (3), COSSACK_HOST_STICKYNESS (1) | strait settings, Cossack hosts | borderline (:492) |
| 494–496 | WAR_GOAL_MAKE_PRIMARY_DEMAND_SCORE_MULT … WAR_GOAL_MIN_SCORE_TO_MAKE_PRIMARY_DEMAND (3) | primary demands | fine |
| 498–500 | TECH_RANDOM_FACTOR, TECH_COST_PENALTY_FACTOR (2) | research choice | flag (:500) |
| 502–504 | INCORPORATE_STATE_MAX_YEARS, _MIN_POPULATION (2) | incorporation | borderline (:504) |
| 506–525 | DEFEND_STATE_* (9), INVADE_STATE_* (8) | state importance in war | fine |
| 527–535 | LAND_INVASION_* (8) | land invasions | fine |
| 537–551 | NAVAL_INVASION_* (14) | naval invasions | fine |
| 553–558 | SUPPLY_SHIP_STRAIN_* (5), MARINE_FORMATION_TAG_MIN_FRACTION (1) | supply strain scoring, marine tag | fine |
| 560–572 | SHIP_TEMPLATE_CREATION_MIN_SCORE_FACTOR … SHIP_CONSTRUCTION_DEBT_PAUSE (12) | ship design, retrofit, recall, ship-construction debt pause | borderline (:561–566) |
| 574–580 | SHIP_TRANSFER_BASE_VALUE_PER_CONSTRUCTION_POINT … OBSOLETE_SHIP_DISBAND_GRACE_DAYS (7) | ship valuation and sales | borderline (:574) |
| 582–586 | DISBAND_OBSOLETE_SHIP_CREW_RATIO … SHIP_CONSTRUCTION_BLOCK_CREW_RATIO (5) | obsolete disband, crew block | fine |
| 588–593 | SUPPLY_SHIP_ALLOCATION_HIGH_RATIO … DISBAND_EXCESS_SUPPLY_SHIPS_MAX_COUNT (6) | supply-ship building and disbanding | flag |
| 595–599 | NUM_DAYS_TO_REMEMBER_FAILED_* (3) | general-order memory | fine |
| 601–622 | FRONT_OR_HQ_IMPORTANCE_MIN_SCORE … TRANSPORT_MARINE_FLEET_SCORE_MULT (9) | front/HQ importance, force splits, transport | fine |
| 624–639 | UNITS_PERCENTAGE_TO_BE_CONSIDERED_IN_DISADVANTAGE … HQ_COASTAL_WAR_ZONE_IMPORTANCE_MULT (9) | move costs, importance multipliers | fine |
| 641–646 | FRONT_MIN_OVERALL_STRENGTH_FACTOR_TO_ATTACK … FRONT_NO_WARGOAL_MIN_STRENGTH_FACTOR_TO_ATTACK (5) | attack thresholds | fine |
| 648–672 | BLOCKADE_STATE_* (3), FLEET_MISSION_SCORE_CAP … FLEET_INTERCEPT_TASK_SCORE_STRENGTH_RATIO_FACTOR (19) | admiral orders, fleet missions | fine (stickiness argued as anti-flip-flop) |
| 677–682 | RAID_CONVOYS_LANE_SIZE_FACTOR … ESCORT_CONVOYS_PORT_CONNECTION_PEACE_MULT (5) | convoy raiding and escort | fine |
| 684–693 | NUM_GROWING_COLONIES_BASE … COLONY_RANDOM_FACTOR (9) | colonisation | fine |
