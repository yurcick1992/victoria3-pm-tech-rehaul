# Slice D: NMilitary, NDiplomacy and NPowerBlocs (game 1.15.2 `common/defines/00_defines.txt`)
Lines / files read: `C:\claude-code\vic3_game_1.15.2\game\common\defines\00_defines.txt` lines 739–1421, every line (NMilitary 739–924,
NDiplomacy 926–1394, NPowerBlocs 1396–1420, 1421 blank; NPops starts at 1422). Key-by-key comparison of the whole slice against 1.15.1
(lines 739–1422: one key differs, `WAR_GOAL_REGIME_CHANGE_MIN_LAW_PROGRESSIVENESS_DIFFERENCE = 50` removed in 1.15.2) and 1.13.11 (lines
726–1381; differences quoted below where they matter). Read for context only, not audited: 00_ai.txt 540–600 and 1262–1300 (naval AI),
`common/mobilization_options/00_mobilization_option.txt`, `common/combat_unit_types/00_land_combat_unit_types.txt` (first units),
`common/ship_types/00_ship_types.txt` (stats and construction goods), `common/buildings/05_military.txt`, `common/production_methods/05_military.txt`
(logistics centres), `common/static_modifiers/00_code_static_modifiers.txt` (recently conquered/liberated), English localization on
demobilisation and unit upgrades. Measured context from the eight vanilla 1.15.2 centuries `tools/testbed/sessions/20261119_210048_g1152-vanilla8`
(save summaries, `building_budget.expense_by_category`, building ledgers).

**Summary.** This slice holds no AI scoring term of the PM-define kind: nothing here weighs an option against profit. Its economic edges are
the running costs of armies and navies, war damage, transfers between treasuries and the rules that make a country keep or shed military
capacity. Most of these are costs that buy something the game models. Two entries make a country pay for nothing it uses: the disbanding
prestige penalty, a ratchet on army size that is new in 1.15, and the 90-day demobilisation taper. Both are small or of unknown size. The
largest money fact found while checking (military spending of 7–13% of displayed GDP for the majors) belongs to the AI's sizing defines in
00_ai, not to this slice; it is under Borderline.

## Flags (most likely to matter first)

### NDiplomacy.DISBAND_ARMY_PRESTIGE_PENALTY_MULT = 1 (00_defines.txt:1390), with DISBAND_NAVY_PRESTIGE_PENALTY_MULT = 2 (:1391) and DISBAND_PRESTIGE_PENALTY_YEARS = 10 (:1392)   [W4]  severity: unknown (small to medium) · confidence: low
- What it does: disbanding a battalion costs 1× the prestige it was giving, and disbanding a non-obsolete ship 2× the prestige it gives with a
  full crew. The penalty decays linearly to zero over 10 years. It is switched off in recently conquered and recently liberated states
  (`state_disable_disband_prestige_penalty_bool` in `recently_conquered_state` / `recently_liberated_state`,
  00_code_static_modifiers.txt:291, 298), so the target is peacetime downsizing of the home army, not garrisons.
- Interacts with: the prestige the unit itself gave, which also goes, so the immediate drop is 2× (army) or 3× (navy) the unit's prestige;
  `DAYS_TO_LOSE_POWER_RANK` = 180 (1.13.11: 365) and `POWER_RANK_LOSS_THRESHOLD` = 0.9 (a country below 0.9 of a rank's line for 180 days
  loses the rank); the AI's spending cuts in 00_ai (`MONEY_SPENDING_MILITARY_*`, `NUM_DAYS_TO_REMEMBER_FAILED_UNIT_DISBAND` = 90), which show
  no prestige term.
- Why weird: it is a hysteresis on military size. A unit that has stopped paying (the war is over, the threat gone) costs a lump of
  prestige to remove, and that cost cannot be recovered by keeping the unit for a while and disbanding it later. Arithmetic, with a battalion
  worth p prestige: disbanding drops prestige by 2p at once and leaves a penalty worth 5p prestige-years (p × 10 years ÷ 2). If p is of
  1.13.11's order (0.03 per power projection: a line battalion ≈ 22.5 power projection ≈ 0.7 prestige), a great power of 1,000 prestige
  that stands down 60 war-raised battalions drops about 84 (8%) at once. Inside the 0.9 band and with the rank clock cut to 180 days, that
  can cost the rank, so for a player, and for the AI if anything in it reads prestige, keeping the army is the "rational" choice. What keeps
  being paid is the army's whole running cost: wages and supply goods. The navy multiplier matters less, because obsolete ships, which are
  the normal disposal path (the AI sells or disbands those, 00_ai:575–593), are exempt.
- Expected effect of the vanilla value: standing armies larger than the situation needs in peacetime, so more military wages and goods and
  fewer workers. The direction is clear; the size depends on whether the AI's disband logic sees the penalty, which is not visible in the
  files. If the AI ignores it, the effect on the AI is only lost prestige and rank when it downsizes, and the money effect falls on players.
- Older versions: 1.13.11 = absent (none of the three keys); 1.15.1 = same as 1.15.2. `DAYS_TO_LOSE_POWER_RANK` 365 → 180 in 1.15.
- Project evidence: none found (no FINDINGS or MODDING_NOTES mention). Context: in vanilla 1.15.2 (eight centuries) military goods plus
  wages are 7–10% of Britain's displayed GDP after 1875 and 10–13% of Russia's to 1900 (medians); see Borderline.
- A less weird value and the cheapest probe: both multipliers 0 (or 0.5 decaying over 5 years). Probe: a defines-only continuation
  (§10.118.1) from a kept save a year or two after a large war, 5 years, paired against vanilla's defines. Read barrack and conscription
  levels, battalion counts, military goods + wages ÷ GDP, rank changes and world GDP. If battalion counts do not move, the AI ignores the
  penalty and the flag closes for the AI.

### NMilitary.DEMOBILIZATION_TIME_DAYS = 90 (00_defines.txt:782)   [W8 DESIGN, W4]  severity: small · confidence: medium on the mechanism, low on how often it bites
- What it does: the number of days a formation needs to demobilise fully "after a formation has returned home". The game's own warning
  text (`EARLY_DEMOBILIZATION_WARNING`, interfaces_l_english.yml:355) says the army is unavailable for those days and that consumption of
  mobilisation goods "will gradually decrease during this time".
- Interacts with: the mobilisation options' goods. `mobilization_option_basic_supplies` cannot be turned off: +0.75 grain per battalion and
  +50% of the unit's small arms, artillery, ammunition, oil, radio and tank upkeep. Extra supplies add +1.5 groceries and +25%; rail transport
  adds +0.5 engines. Also the trip home, which comes before the clock starts, and the mobilisation speed defines (784–786) that set how fast
  an army can be raised again.
- Why weird: once a war is over, the army has no military use, but it keeps buying mobilisation goods on a 90-day taper, which comes to about
  45 days (6.4 weeks) at full rate. At base prices that is about £45 a week per line battalion on basic supplies alone (0.75 × £20 grain +
  0.5 × 1 small arms × £60), and £120 or more with extra supplies and rail transport. So each demobilisation costs £290–800 per battalion
  for nothing. A major standing down 150 battalions pays about £45k–120k; Britain's weekly military goods spending in 1897 in vanilla run 1
  was £262k. The delay has a purpose for EARLY demobilisation during a war, where it stops instant redeployment. It has none after peace.
  Unknown: whether conscripted battalions keep their conscripts out of work until fully demobilised. If they do, the cost is larger
  (1,000 workers per conscript battalion for up to 90 days).
- Expected effect of the vanilla value: a small, regular loss of treasury money (and possibly of labour) after every war and every played-out
  diplomatic play in which the AI mobilised. Small next to the war itself.
- Older versions: 1.13.11 = 90, 1.15.1 = 90.
- Project evidence: none found.
- A less weird value and the cheapest probe: 30 days, or a taper that starts at the peace rather than after the trip home. This is too small
  to probe on its own. Read it from a kept campaign's yearly summaries (military goods in the half-year after each peace against the
  half-year before mobilisation) rather than spending a run on it.

## Borderline (noted, not flagged)
- **Military spending level (W5, for the 00_ai slice).** In vanilla 1.15.2 (eight centuries, `20261119_210048_g1152-vanilla8`), the medians
  of military goods + wages ÷ displayed GDP are: Britain 7.0–10.3% (1850–1935), Russia 13.0 / 11.6 / 9.9% (1850 / 1875 / 1900), Germany
  8–10%, France 5–13%, the USA 2–5%. Historical peacetime defence was about 2.5–4% of a GDP that includes services; displayed GDP counts goods
  producers only, so a like-for-like historical figure here would be about 4–6%. Army size and fleet missions are set in 00_ai, not in this
  slice.
- **SHIP_MAINTENANCE_GOODS_TO_CONSTRUCTION_GOODS_FACTOR = 0.002, SHIP_MAINTENANCE_SHIPYARD_PREMIUM_FACTOR = 0.2, SHIP_UPKEEP_GOODS_TO_CONSTRUCTION_GOODS_FACTOR = 0.002, SHIP_UPKEEP_GOODS_DOCKED_MULT = −0.8, SHIP_CONSTRUCTION_MAINTENANCE_FRACTION = 0.0003 (870–883; all the same in 1.13.11).**
  If the goods factors are weekly, a docked ship costs 14.6% of its construction goods a year (maintenance 0.0024 incl. the shipyards' 20%,
  plus docked upkeep 0.0004 a week), and a ship at sea 22.9%. An early ironclad (1,540 iron + 490 engines ≈ £91k) then costs ≈ £13k a year
  docked. Maintenance takes 6.7× the goods fraction of the construction-point fraction (0.002 against 0.0003 a week) and is not reduced in
  dock (W7, low). Britain's naval logistics centres alone buy 3.5–3.9% of its displayed GDP in goods from 1900 on (median of eight vanilla
  1.15.2 runs; 1.0–4.5% year to year in run 1). Not flagged: the cost buys hull condition and supply, and whether fleets sit at sea in
  peacetime (5× upkeep) is the AI's mission choice (00_ai `POWER_PROJECTION_*`).
- **INTEREST_NAVY_TARGET_INVOLVEMENT = 1 (1269; 1.13.11 = 0.33) and INTEREST_NAVY_INVOLVEMENT_CAP = 2500 (1276; 1.13.11 = 5000).** The
  value of a fleet's presence in a region roughly tripled in 1.15. With full upkeep at sea against 20% in dock, this is a reason to keep fleets
  on missions in peacetime. Involvement is something the game models, so not flagged here; worth pairing with the 00_ai mission scoring.
- **PEACE_DEAL_COOLDOWN_IN_DAYS = 120 (936; same in 1.13.11).** After a proposal, the proposer waits four months before proposing again,
  while mobilisation goods, blockades (−75% throughput), attrition deaths and devastation run on. It is an anti-spam measure and the other
  side can still propose.
- **WAR_SUPPORT_DRIFT_TARGET = 50 and MIN_WAR_SUPPORT = 0 (1150, 1149; 1.13.11 had −100 and no drift).** The drift is strongest at 0, so it
  holds a losing side away from capitulation and could prolong lost wars. NWar's duration drain ("guarantees wars eventually end",
  00_defines.txt:2106, another slice) offsets it. Uncertain; it needs war-length data.
- **SHIP_COMBAT_POWER_SPEED_MULTIPLIER = 3.0 (899; same in 1.13.11)** beside hull 0.75, crew 0.25 and armour^0.15. Speeds run 3–10 and hull
  damage 20–170, so if the formula is additive, speed is a third or more of a torpedo boat's score. This could make the AI misjudge fleet
  strength (W6), but the formula is unknown and the effect is military, not economic.
- **BOMBARDMENT_BUILDING_DAMAGE_BASE_CHANCE = 0.02 a day (856; same in 1.13.11).** It destroys a level of a random coastal building, any
  building, so at full bombardment about 7 levels a year per state. F260 names it as one of the two ways capital is destroyed against the
  owner's will. It is war damage with a purpose (naval hostilities), so it stays under DESIGN.
- **RECENTLY_CONQUERED_DURATION_MONTHS = 120 (942).** It holds −50% tax collection on conquered states for 10 years. This is a transfer to
  the pops, not a loss of GDP, and it has a stated purpose.
- **WAR_GOAL_REPARATIONS_* (1051–1054), DEFAULT_WAR_REPARATIONS_MONEY_TRANSFER = 0.1 (1343), TREATY_DEFAULT_BINDING_DURATION_YEARS = 5 (1345),
  OBLIGATION_/SWAY_FORCED_PACT_MONTHS = 120 (938–939).** These are transfers between treasuries and contract terms; they create no loss
  beyond any borrowing a payer needs. The AI's acceptance prices for money and ships are in 00_ai, not here. Note for that slice: 00_ai says
  "paying money costs 4x the acceptance receiving it gives" (`SELL_OBSOLETE_SHIP_ASK_FACTOR`, 00_ai:575), and it sets
  `SHIP_TRANSFER_BASE_VALUE_PER_CONSTRUCTION_POINT` = 150 (00_ai:574) against an "empirical ~£40/CP".
- **W7 comment rot, no economic effect:** `COMMANDER_TRAVEL_PIXELS_TO_DAYS_SCALE` = 0.045, while its comment works the example at 0.05 and
  names `GENERAL_TRAVEL_MAX`, which is not the key.

## Coverage (every group of keys in the slice)
| lines | keys (first … last, count) | what the group does | verdict |
|---|---|---|---|
| 740–755 | POWER_PROJECTION_DIVISOR … BASE_MORALE_RECOVERED_PER_DAY (16) | power projection; attrition risk and manpower loss (4–12% a week, 30% of it dead); battle lethality and casualty ratios; morale | fine: war costs, including deaths from the workforce |
| 757–764 | COMMANDER_TRAVEL_PIXELS_TO_DAYS_SCALE … EMPTY_FLEET_MOVEMENT_SPEED (6) | commander and formation travel | fine (comment rot, Borderline) |
| 766 | BATTLE_PLAN_ADVANCE_PROGRESS_TO_LAUNCH (1) | battle plan launch | fine |
| 769–776 | CONVOY_RAIDING_STRENGTH_MULT … MIN_OFFENSE_DEFENSE (5) | convoy raiding strength and randomness; minimum offense | fine (1.13.11's recovery and cooldown keys removed) |
| 778–780 | INTERCEPTION_* (3) | admiral interception | fine |
| 782–786 | DEMOBILIZATION_TIME_DAYS … MAX_MOBILIZATION_PER_DAY (4) | demobilisation time; mobilisation speed from infrastructure (5–20 days a battalion) | **flag** (demobilisation); mobilisation speed fine (pacing) |
| 788–792 | FRONT_MARKER_ADVANTAGE_PREDICTION_MIN_COMBAT_POWER … DEFAULT_ORDER (4) | front advantage, battle conditions, default order | fine |
| 794–805 | MILITARY_FORMATION_COMMAND_LIMIT_NO_COMMANDER … RECENTLY_PROMOTED_YEARS (8) | command limits, grace periods, merging, commander sufficiency, promotions | fine |
| 807–819 | MILITARY_FORMATION_ORGANIZATION_MIN … MOBILIZATION_OPTION_TOGGLE_PENALTY_MIN_MOBILIZATION (13) | organisation, the supply-shortage penalty, resupply rates, mobilisation-option toggles | fine |
| 820–825 | FLEET_PRESENCE_* … FLEET_SPOT_SCALING_MULTIPLIER (6) | sea presence and spotting | fine |
| 827–830 | MILITARY_FORMATION_WEEKLY_MAX_UNIT_UPGRADES_ARMY / _FLEET, …AUTO_DEPLOY_DISTANCE_LIMIT (3) | upgrade pace in a mobilised formation (an upgrade demobilises the unit, per localization); auto-deploy range | fine: upgrades destroy nothing |
| 832–838 | BASECAMP_* (7) | basecamp placement scoring | fine |
| 842–851 | BLOCKADE_* (9) | blockade strength needed; −75% world-market access, shipping lanes and throughput at full blockade | fine (war damage with a purpose) |
| 854–857 | BOMBARDMENT_* (4) | port bombardment devastation and building destruction | Borderline (DESIGN) |
| 859–861 | OFFICERS_TO_SERVICEMEN_RATIO_* (3) | penalty for missing officers | fine |
| 863–868 | SAILORS_PER_ASSIGNMENT_SLOT … SHIP_PARTICIPATE_IN_UPRISING_CREW_PERCENTAGE (6) | sailors per naval-administration level (slots 100 → 50 since 1.13.11); crew thresholds | fine |
| 870–887 | SHIP_MAINTENANCE_SHIPYARD_PREMIUM_FACTOR … FLEET_SUPPLY_REPLENISH_SHIP_MULT (18) | ship maintenance (shipyards, +20%), upkeep (docked −80%), cost ×1.05 per modification level, construction-point maintenance and its HP penalty, logistics-centre spawning (100 staff per 10 supply), supply ships, resupply surplus | Borderline (ship running costs); logistics centres fine: they track supply use and shrink (1,474 year-on-year falls in vanilla run 1) |
| 889–895 | SHIP_CREW_STARTING_VETERANCY_EXPERIENCE … SHIP_VETERANCY_BASE_EXPERIENCE_GAIN_BATTLE_SUNK_ENEMY_SHIP (7) | ship veterancy | fine |
| 897–902 | SHIP_COMBAT_POWER_* (6) | how a ship's combat power is scored | Borderline (speed weight; formula unknown) |
| 904–907 | COMBAT_UNIT_GROUP_MARINES_GROUP … FLAGSHIP_ON_WON_FAIR_COMBAT_POWER_RATIO_THRESHOLD (3) | marines group, flagship rules | fine |
| 909–915 | NAVAL_MISSION_SUPPLY_COST_FACTOR_SCALING … FRIENDLY_PORT_MAX_DISTANCE (4) | +10% supply cost per extra sea region; mission region cap; friendly-port supply discount | fine |
| 917–923 | AI_FIND_FLEET_EXPECTED_DISTANCE … NAVAL_MISSION_TYPE_PROTECT_SUPPLY (7) | AI distance normaliser; default colours; database names | fine |
| 927–943 | DEFAULT_DIPLOMATIC_PLAY … RECENTLY_LIBERATED_DURATION_MONTHS (12) | default play and war goal (1.13.11's humiliation default removed); truce; peace-deal duration and cooldown; forced-pact and obligation months; recently conquered/liberated duration | Borderline (peace cooldown; conquered tax); otherwise fine |
| 945–951 | DIPLOMATIC_DEMAND_PENDING_APPROVAL_DAYS … TREATY_PROPOSAL_PENDING_APPROVAL_DAYS (6) | demand and proposal timeouts | fine |
| 953–961 | DIPLOMATIC_PACT_COST_* , TREATY_ARTICLE_COST_LOBBY_* (8) | the influence cost of pacts and articles, by infamy and lobbies | fine (influence, not money) |
| 963–969 | RIVALRY_* (6) | influence from rivalries | fine |
| 971–981 | MIN_RELATIONS … REQUIRED_DAMAGE_RELATIONS_PROGRESS (11) | relations scale and thresholds | fine |
| 983–984 | INITIAL_LIBERTY_DESIRE, WEEKLY_LIBERTY_DESIRE_FROM_SUPPORT_INDEPENDENCE_TOTAL_MAX (2) | subjects' liberty desire | fine |
| 986–992 | MIN_INFAMY … BASE_YEARLY_INFAMY_DECAY_RATE (7) | infamy scale, thresholds, decay | fine |
| 995–1007 | MIN_TENSION … TENSION_UPRISING_CHANCE (13) | colonisation tension with decentralised countries | fine |
| 1009–1025 | SWAY_OFFER_* … ALLY_WARGOAL_MAX_MANEUVERS_COST (15) | sway and maneuver costs (1.13.11's per-war-goal table replaced by a population scaling) | fine |
| 1027–1049 | PERSONAL_UNION_ACTION_NAME … WAR_GOAL_RELEASE_AS_SUBJECT_TYPE (22) | database names | fine |
| 1051–1067 | WAR_GOAL_REPARATIONS_MONTHS … WAR_GOAL_INDEPENDENCE_MIN_LIBERTY_DESIRE (17) | war-goal durations; the reparation mirrors for nationalisation and open market (5–20% / 10% of income, 60 months); treaty-port level; liberation relations; regime-change lock; LD thresholds | Borderline (transfers); fine |
| 1069–1121 | WAR_GOAL_INFAMY_WORLD_SHARE_SCALE … WAR_GOAL_INFAMY_RELATIONS_INTEREST_IMPACT (53) | the new infamy formula (world population and GDP shares, soft caps, standing multipliers, claims, homelands, money and goods transfer shares) | fine |
| 1124–1131 | WAR_GOAL_INFAMY_DIPLO_PLAY_BACK_DOWN_REFUND … WAR_OUTCOME_VICTORY_MIN_ENFORCEMENT_RATIO (7) | infamy refunds; war outcome classes | fine |
| 1133–1139 | DIPLOMATIC_PLAY_* (7) | play escalation (≈ 100 days to war; +5 days per action, max 20) | fine (the mobilisation cost during plays is the AI's choice) |
| 1141–1145 | COLONY_PROVINCE_* (5) | colony growth province scoring | fine |
| 1147–1160 | BASE_WAR_SUPPORT … WAR_SUPPORT_FROM_LIBERATION (14) | the new war-support scale (0–100, drift to 50, confidence 75, radicalisation below 25) | Borderline (drift) |
| 1164–1225 | DIPLOMATIC_CATALYST_TYPE_* (53) and DIPLOMATIC_CATALYST_MIN_* (3) | catalyst names and thresholds | fine |
| 1227–1251 | TOP_PRESTIGE_RANK_BONUS_THRESHOLD … NAVY_POWER_PROJECTION_MODIFIER_MAX_SCALING (19) | prestige rank bonus; tier prestige; prestige from GDP (3 per £1M), subjects, ship hit points, prestige goods; filler countries; rank loss (180 days, 0.9); power-projection modifier caps | fine; DAYS_TO_LOSE_POWER_RANK feeds the disband flag |
| 1253–1256 | DEFAULT_STATES_REQUIRED_TO_RELEASE_COUNTRY … RELEASE_COUNTRY_AS_INDEPENDENT_RELATIONS_BOOST (4) | release and formation rules | fine |
| 1258–1285 | INTEREST_MAX_INVOLVEMENT … REGION_LOCALITY_POPULATION_WEIGHT (25) | interest involvement from capital, claims, GDP, army, navy, treaties, bloc; locality | Borderline (navy involvement ×3 since 1.13.11) |
| 1286 | RELATION_PENALTY_OVERLORD_KICK_BACKER_SUBJECT (1) | relations | fine |
| 1288–1309 | ECONOMIC_DEPENDENCE_* (20), RELATIONS_CHANGE_INVESTORS_MONOPOLY_CREATED (1) | the economic-dependence score (ownership, pop goods, trade); relations after a monopoly | fine (a measure, not a cost) |
| 1322–1332 | TREATY_SIGNING_* (8), MAX_TREATY_OBLIGATIONS_DELAY_DAYS, BINDING_PERIOD_THRESHOLD_TO_EFFECTUATE_TREATY_OBLIGATIONS_DAYS (2) | where a treaty is signed (cosmetic); when obligations take effect | fine |
| 1334–1346 | TREATY_ARTICLE_*_ARTICLE_TYPE (9), DEFAULT_WAR_REPARATIONS_MONEY_TRANSFER … TREATY_THREATEN_HOSTILITIES_DURATION_DAYS (4) | article names; default reparations (0.1); proposal cooldown; 5-year binding; threat duration | Borderline (transfers and terms) |
| 1347–1359 | THREATEN_NAVAL_HOSTILITIES_COOLDOWN_DAYS … PIRACY_DAMAGE_TRACKING_WEEKS (13) | naval hostilities: damage points, vulnerability (trade at base cost ÷ GDP) | fine |
| 1360–1361 | LIBERTY_DESIRE_FROM_OVERLORD_* (2) | LD from an overlord's plays and war goals | fine |
| 1362–1379 | STRAIT_MILITARY_* … STRAIT_GRIEVANCE_CLOSED_MIN_RELATIONS (18) | strait dependence and grievances by toll setting (relations only; toll rates are elsewhere) | fine |
| 1380–1388 | PIRACY_GRIEVANCE_* (9) | piracy grievance | fine |
| 1389 | VIOLATE_SOVEREIGNTY_IMPORTANT_THEATER_UNIT_SHARE (1) | violate-sovereignty theatre test | fine |
| 1390–1392 | DISBAND_ARMY_PRESTIGE_PENALTY_MULT, DISBAND_NAVY_PRESTIGE_PENALTY_MULT, DISBAND_PRESTIGE_PENALTY_YEARS (3) | prestige penalty for disbanding units | **flag** |
| 1393 | WAR_GOAL_REGIME_CHANGE_START_RELATIONS (1) | relations after a regime change | fine |
| 1397–1419 | NPowerBlocs: MAX_PRINCIPLES … COUNTRY_POPULATION_LEVERAGE_RESISTANCE_MODIFIER_MAX_MULTIPLIER (21) | bloc principles, cooldowns, members, leverage, mandates, power struggle, cohesion, the 500-influence cost | fine (no money terms; customs-union effects are in the principles) |
