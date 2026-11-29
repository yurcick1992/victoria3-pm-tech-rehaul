# Slice E: 00_defines.txt NPowerBlocs, NPops (both blocks), NEvents, NTechnology, NCharacters, NBattle, NWar, NTravelNetwork, NHarvestConditions, NSeasons, NText, NDebug; plus a skim of the non-gameplay define files

Lines / files read: `C:\claude-code\vic3_game_1.15.2\game\common\defines\00_defines.txt` lines 1396–2282, every line (read 1380–2283 in four
passes). Compared key by key (sorted key = value lists) against 1.15.1 (lines 1397–2283) and 1.13.11 (lines 1355–2143): **1.15.1 and 1.15.2
are identical in this slice**; the 1.13.11 differences are listed per group below. Skimmed in full: `00_graphics.txt` (833 lines),
`00_interfaces.txt` (334), `00_audio.txt` (36), `00_shaders.txt` (60), `jomini/00_tooltips.txt`, `jomini/fog_of_war.txt`, `jomini/rivers.txt`.
Supporting reads: `static_modifiers/00_code_static_modifiers.txt` (devastation, low-pop, holding modifiers), `pop_types/engineers.txt`
(qualification script), `harvest_condition_types/00_harvest_condition_types.txt` (chances), `game_rules` (pop consolidation default),
`localization/english/concepts_l_english.yml` and `interfaces_l_english.yml` (the job-satisfaction concept and tooltip terms).

Not in this slice, although the task named them: **pop savings and investment-pool contributions** are not set here (they live in NEconomy
— e.g. `REINVESTMENT_SUBSISTENCE_FRACTION_REDUCTION` at line 663 — in the laws' investment-pool modifiers and in the buy packages). NPops
here only sets how a pop's WEALTH LEVEL moves against its buy package.

No AI scoring term sits in this slice. The flags below are on the two pop decisions the slice does score — whether a pop looks for a
better job (job satisfaction) and where it migrates (migration pull) — which play the role for labour that the method AI plays for capital.

## Flags (most likely to matter first)

### NPops.JOB_SATISFACTION_FROM_CAN_AFFORD_EXPENSES = 1000  (00_defines.txt:1665)   [W4, W2, W1]  severity: unknown (possibly medium for the mod) · confidence: low
- What it does: job satisfaction decides whether a pop looks for other work. The game's own text: satisfaction *"determines whether they
  are looking for new employment or not"*; a **jobseeker** is *"a working adult with negative job satisfaction who is not working in a
  government building or in a building being subsidized"* (`concept_jobseeker_desc`); a building's hire fails with
  `FAILED_HIRE_REASON_JOB_SATISFACTION` — *"… are Satisfied with their current employment (N qualifying for X)"*. The score is a sum
  (the tooltip lists each term): BASE −130, FOR_NEWLY_HIRED +1000 (until the next wealth update), CAN_AFFORD_EXPENSES +1000 (a "can barely
  afford" step exists in the tooltip with no define, so the engine interpolates), CANNOT_AFFORD −100, JOB_ATTRACTIVENESS 100 × the
  building's attractiveness, SoL above expected ×3 / above the state's strata ×2 / above the country's strata ×1, WAGE_RATE_ABOVE_NORMAL +1
  per percent, HIGHER_SOL_QUALIFICATION −1 per percent of the workforce qualified for a higher-SoL profession, DIVIDENDS +50 × min(5,
  dividends ÷ wages), LOSSES 50 × max(−5, …), GOVERNMENT +50.
- Interacts with: `MIGRATION_DESIRE_FROM_JOB_SATISFACTION_FACTOR = −1.0` (1526: a satisfied pop has negative migration desire, so the same
  score also keeps it from moving); NEconomy `MIN_RAISE_TO_HIRE = 0.10` (a switch needs +10% wage) and the buildings' hiring rules; the
  wealth dead band `WEALTH_PROGRESS_ACCEPTABLE_DEFICIT 0.98` / `WANTED_BUFFER 1.02` (1435–1436), which keeps a pop's income close to its
  package cost, so "can afford" is the normal state of a pop whose wealth has caught up with its wage.
- Why weird: the gate on job search is dominated by a term that has nothing to do with the job on offer. A laborer who can afford its
  package on a t0 rung scores about −130 + 1000 + 100 + (a few SoL points × 1–3) ≈ +970; the wage terms that should carry the economic
  signal move it by +10 for a 10% better-paid workplace (and only its OWN workplace's wage enters — another building's offer does not, unless
  it is a higher-SoL profession, −1 per percent qualified, at most −100). So a pop that covers its package does not look for work, whatever
  a frontier rung in the same state pays, and the frontier rung's hire fails "because they are satisfied". Affordability is also already in
  the SoL terms (SoL is what the package buys), so the +1000 re-weights it about 300× (W2). The jobseeker rule also exempts every worker of a
  **subsidised** building (an engine rule, no define): a subsidised loss-maker keeps its labour whatever pays better elsewhere.
- ⚠ Against it: F196 read workforce-weighted satisfaction of **−211 to +129** (crafts) and −53 to +52 (the same states' other workers) in
  1936 saves — nowhere near +970, so in practice most pops do NOT get the full +1000 (the interpolated "barely afford" step, or a formula
  that differs from a plain sum). Whether the term ever binds at scale is the open question; the mechanism is confirmed only by the game's
  own text.
- Expected effect of the vanilla value: labour held in low-productivity jobs while better-paid jobs go unfilled — the mod's central open
  problem (a backward industry keeps 117% of its workers over a decade on mod 1.1.1, as in vanilla; CLAUDE.md §3.2). Direction: lower GDP,
  more old-rung staffing. Size not arguable from the files.
- Older versions: 1.13.11 = same; 1.15.1 = same (the whole JOB_SATISFACTION group unchanged).
- Project evidence: F196 (2026-10-01: crafts' satisfaction −211…+129, below the state's other workers in 17 of 20 readings; the user's
  working model "high enough job satisfaction prevents looking for a job, regardless of wage difference", recorded as unverified).
- A less weird value and the cheapest probe: 100–200 (comparable to the attractiveness term, so affordability tips the score without
  overriding it). Cheapest first: no game time — from kept saves (pops carry `job_satisfaction`), tabulate the workforce with satisfaction
  > 0 by rung tier, beside each state's unfilled frontier levels. Then a defines-only continuation (§10.118.1's `defines_probe`) from a kept
  1890 save, 2–3 years, CAN_AFFORD 1000 → 150 paired against vanilla's defines on the same save; read transfers from t0/t1 to t2/t3, the
  frontier rungs' staffing, U*, world GDP.

### NPops.JOB_SATISFACTION_PER_PERCENT_WAGE_RATE_ABOVE_NORMAL = 1  (00_defines.txt:1664)   [W7, W1]  severity: small · confidence: medium (on the unit), low (on the effect)
- What it does: adds satisfaction for a workplace wage above the country's normal wage.
- Interacts with: the +1000 terms above; `MIN_RAISE_TO_HIRE` 0.10.
- Why weird: the comment says *"per pound of workplace wage rate (weekly wage of 10k laborers) above country normal"*; the key says per
  PERCENT, and the game's tooltip (`JOB_SATISFACTION_PER_PERCENT_WAGE_RATE_ABOVE_NORMAL`: *"from the relative difference of X% between
  building wage … and [country] normal"*) confirms percent. The comment is wrong. On the value: a 10% raise — the engine's own threshold for
  a pop to switch jobs — buys +10 satisfaction, against +100 for attractiveness and +1000 for affordability, so a building cannot keep or
  win workers by wage through this channel; the money signal is the smallest term in the score.
- Expected effect of the vanilla value: as the flag above — wages barely move who looks for work.
- Older versions: 1.13.11 = same (comment too); 1.15.1 = same.
- Project evidence: none found (F196 cites the qualification term, not this one).
- A less weird value and the cheapest probe: 5–10 per percent; fix the comment. Probe: the same continuation as above, with this term ×10
  as a second arm.

### NPops.MIGRATION_PULL_FROM_LIVING_STANDARD = 2  (00_defines.txt:1590) with MIGRATION_PULL_FROM_AVAILABLE_EMPLOYMENT = 30 / _MAX = 30 (1591–1592)   [W1, W3-analogue, W7]  severity: unknown (likely small) · confidence: low
- What it does: a state's migration pull = 2 × the AVERAGE standard of living in the state + 30 × (non-subsistence vacancies ÷ employed
  non-subsistence pops, capped at 30) + 2 × the subsistence-vacancy ratio (cap 10) − 50 × (unemployed ÷ employed, cap 50); multipliers for
  culture (−0.5 when no vacancy for the pop's culture, +0.25 when there is one), discrimination, homelands. Market migration then moves
  `MARKET_MIGRATION_PER_WEEK_FACTOR` 5 people per point of pull difference (+1 per 100,000 population per point) towards states with ≥ 0.75
  of the best state's pull and ≥ 1.25 × the market average (1582, 1600–1603).
- Interacts with: the weekly caps (1519–1523): immigration cap 500 + 5 × infrastructure, minus 5% of the destination's unemployed per week;
  emigration cap the same plus 5% of the origin's unemployed, clamped to 0.5% of the population a week.
- Why weird: the dominant term is the destination's average SoL — a level set by who already lives there (aristocrats and capitalists raise
  it), not the wage a migrant would earn. If the ratio terms take fractions (the caps equal to the factors suggest the cap binds only when
  vacancies exceed employment, i.e. in new or empty states), a mature state with 10% vacancies gains 3 points, while 5 points of average SoL
  are worth 10: labour drifts to the richest state rather than to the one with jobs, until the destination holds about (500 + 5 × infra) ÷
  0.05 ≈ 10–15k unemployed, when its immigration cap closes. If instead the terms take percent units, both saturate at 1% (30 and −50) and
  are a near-binary switch. Either reading is odd; the comment does not settle the unit.
- Expected effect of the vanilla value: some labour sits unemployed in rich states while job-rich, lower-SoL states (industrial regions,
  frontier states) lack it; the caps bound the misallocation to ~10–15k per destination state, so likely small against national workforces.
- Older versions: 1.13.11 = same; 1.15.1 = same (the whole migration block unchanged).
- Project evidence: none found (no finding measures internal migration).
- A less weird value and the cheapest probe: no game time first — from the yearly save summaries, per state, net migration (population
  change minus natural growth) against vacancies, unemployment and average SoL; if net inflow tracks SoL and not vacancies, try
  LIVING_STANDARD 2 → 0.5 in a defines-only continuation and read unemployment by state and world GDP.

## Borderline (noted, not flagged)
- **NWar DEVASTATION_* (2080–2088)**, DESIGN: rebuilt in 1.15 — per battle 0.1 → 1.0, plus 0.5 per thousand casualties, cap 15, × sqrt(1M ÷
  state population) (up to ×4.5 at the 50k floor); decay −0.025 → −0.04/day but only after a 180-day grace, halved under occupation. Full
  devastation = throughput −25%, infrastructure −75% (−100% in 1.13), construction −50%, mortality ×2 (`state_region_devastation`); with its
  ×3 decay bonus a fully devastated state recovers in ~3.2 years + the grace. A war cost with an obvious purpose; noted because it rose ~10×.
- **NWar.OCCUPATION_MARKET_ACCESS_PENALTY = 0.5 (2089)**, new in 1.15: −50% market access at full hostile occupation. A war cost, purposeful.
- **NSeasons COLD_WORLD_MARKET_ACCESS_MODERATE/SEVERE_MULT = −0.15 / −0.33 (2258–2259)**, new in 1.15, DESIGN: every winter, in peace, a state
  whose world-market hub sits on a cold sea loses up to a third of its world-market access (Baltic, White Sea, Canada …). Flavour with a
  real trade cost and seasonal price swings (may feed the SWING red flags); its purpose is realism, so below the W8 bar.
- **NBattle SHIP_WITHDRAW_DESIRE_LIGHT/MODERATE/SEVERE = 0.025 / 0.10 / 0.40 (2042–2044)** and OVERWHELMING_ODDS_MAX 0.25: halved in 1.15
  (1.13.11: 0.05 / 0.20 / 0.80, 0.5) with a 5–15-day ramp — damaged ships fight on and sink more often (capital lost). A combat-feel choice.
- **NWar.WAR_SUPPORT_CHANGE_LOST_LAND_FACTOR = +3.0 (2130)**: losing land "rallies a country rather than breaking it" — prolongs wars
  the loser is losing (mobilisation, devastation); stated gameplay purpose, and the −0.05/month duration drain still ends wars.
- **NPops.POP_DISSOLVE_MAX_TOTAL_SIZE = 100 / MIN_HOST_WORKFORCE 10 (1717–1718)**, new in 1.15, performance: pops under 100 people become
  dependents of a same-culture pop; if employed micro-pops are dissolved, a building loses that staff and its qualification. Tiny per pop.
- **NPops WORKFORCE_RATIO_MAX_UNEMPLOYMENT_FACTOR_* / POP_MERGE_MAX_WORKFORCE_* (1698–1710)**, performance (default rule moderate): small
  UNEMPLOYED pops (≤ 30–50 workers) with a skewed ratio are turned wholly into dependents — removes some unemployment from U* readings.
- **NPops.MIN_DEMAND_VALUE_FOR_NEW_OBSESSION = 500 (1477)**: keyed on units × BASE price (W3 in form); harmless, it only spawns an obsession.
- **NPops migration caps and flow (1517–1523, 1600–1604)**: 5 people a week per point of pull difference (a 20-point gap from a 2M state ≈
  26k a year) — slow but historically plausible pacing; the unemployment-scaled caps do not strand labour.
- **NWar.WAR_SUPPORT_CHANGE_GOLD_RESERVES_FACTOR = 0.25 (2108)**: war support rewards holding gold reserves; not an AI spending term, negligible.

## Coverage (every group of keys in the slice)
| lines | keys (first … last, count) | what the group does | verdict |
|---|---|---|---|
| 1396–1420 | NPowerBlocs MAX_PRINCIPLES … COUNTRY_POPULATION_LEVERAGE_RESISTANCE_MODIFIER_MAX_MULTIPLIER (23) | bloc formation, cohesion, leverage, mandates, power struggle | fine (flavour); 1.13 JOIN_COOLDOWN_MONTHS removed |
| 1423–1431 | NUM_WEALTH_LEVELS … SERVICEMEN_POP_TYPE (7) | wealth-level count, pop-type names | fine |
| 1433 | POP_SIZE_PACKAGE (1) | the 10,000-head unit for needs and wages | fine (F152) |
| 1435–1439 | WEALTH_PROGRESS_WANTED_BUFFER … _DECREASE_DEFICIT_MULT (5) | wealth level vs buy package: ±2% dead band, up 0.2, down 0.1 (×5 in deficit) | fine (F97: it re-absorbs gluts); interacts with flag 1 |
| 1441–1457 | LOYALTIES_GAIN_GRACE_* … RADICALS_MAX_FROM_STARVATION_SEVERE (13) | radicals/loyalists from SoL, war support, starvation | fine (politics); 1.15: low-SoL max 0.15 → 0.075, war-support radicals new, discrimination radicals removed |
| 1459–1471 | ALLOW_ASSIMILATION_* … MIN_CONVERSION (9) | assimilation and conversion | fine |
| 1473–1496 | DEFAULT_OBSESSION_DEMAND_MIN … TABOO_POP_NEED_EXPENSE_MULT (19) | obsessions, taboos, prestige goods, substitution speed, local-goods substitution | fine (F40, F43, F44); obsession threshold borderline |
| 1498–1500 | WORKING_ADULT_RATIO_BASE, _SKEW_MAXIMUM, DEPENDENT_CONSUMPTION_RATIO (3) | workforce share target 0.25, dependents consume 0.5 | fine (F25, F26, F38) |
| 1502–1512 | LITERACY_DIEOFF_BIAS … LOW_POP_THRESHOLD (8) | literacy die-off, SoL-change radicalism, starving/struggling SoL lines, low-pop birth bonus (+50%) | fine |
| 1517–1523 | MIGRATION_MIN_STATE_POPS … MIGRATION_MAX_PER_STATE_UNEMPLOYMENT_TARGET_FRACTION (7) | weekly migration caps | borderline (pacing) |
| 1526 | MIGRATION_DESIRE_FROM_JOB_SATISFACTION_FACTOR (1) | satisfaction lowers migration desire | part of flag 1 |
| 1529–1541 | MIN_ACCEPTANCE_VALUE … MIGRATION_PULL_CULTURE_NO_VACANCIES_MODIFIER (12) | acceptance thresholds, bucket migration, culture-vacancy multipliers | fine |
| 1544–1576 | CULTURAL_COMMUNITY_LINGER_TIME_WEEKS … CULTURAL_FERVOR_CONQUEST_RADICILIZATION_IMPACT (25) | cultural communities, fervor, national awakenings | fine (culture); 1.15: public-schools impact removed, war-support effect 0.01 → 0.005 |
| 1579–1586 | MIGRATION_MIN_POP_AMOUNT … TREATY_PORT_INITIAL_MIGRATION (4) | minimum move, immigration/emigration pull thresholds, treaty-port settlers | fine |
| 1589–1596 | MIGRATION_PULL_EMPTY_STATE … MIGRATION_PULL_REDUCTION_FROM_UNEMPLOYMENT_MAX (8) | migration pull terms | **flag 3** |
| 1600–1606 | MARKET_MIGRATION_STATE_ATTRACTION_FRACTION … MIGRATION_PULL_MULT_FROM_HOMELANDS (7) | market-migration flow | borderline (pacing) |
| 1610–1635 | MASS_MIGRATION_MIN_TRADE_VALUE_BETWEEN_MARKETS … MASS_MIGRATION_NEIGHBORING_TARGET_STATE_LIMIT_FRACTION (23) | turmoil-driven international mass migration | fine |
| 1639–1648 | COLONIZATION_RIGHTS_GROWTH_MULTIPLIER … COLONY_SPEED_MALUS_PER_POPULATION_INCREMENT (10) | colonial growth pacing | fine |
| 1650–1657 | INDIVIDUALS_PER_POP_INFRASTRUCTURE, QUALIFICATIONS_UPDATE_FACTOR, _NUM_MONTHS_AT_START, INDIVIDUALS_TAXED_PER_TAX_CAPACITY, EXPECTED_SOL_FROM_LITERACY_SUBSISTENCE_MULT (5) | infra from population; qualification accrual (0.0003 × potential × workforce; engineers' potential e.g. 18.75 for a machinist pop at 50% literacy); tax capacity (a cost that buys); peasants' lower expected SoL | fine (F183, F185: qualifications not the binding constraint) |
| 1659–1673 | JOB_SATISFACTION_BASE … JOB_SATISFACTION_GOVERNMENT (15) | job satisfaction: gates job search and migration | **flags 1 and 2** |
| 1675–1683 | FOOD_SECURITY_MODERATE_THRESHOLD … FAMINE_POPULATION_SHARE_IN_SEVERE_STARVATION (6, + 2 @vars) | starvation and famine lines | fine |
| 1698–1711 | POP_MERGE_MAX_WORKFORCE_MINOR_CONSOLIDATION … POP_DEAD_OBJ_UNDESTROYED_DAYS (14) | pop consolidation (performance) | borderline (U* bias); POP_DEAD_OBJ new in 1.15 |
| 1717–1727 | POP_DISSOLVE_MAX_TOTAL_SIZE … UPPER_STRATA_CASUALTY_DEPENDENTS_DISTRIBUTION_WEIGHTS (6) | micro-pop dissolution (new 1.15); where casualty dependents go | borderline (dissolve) / fine |
| 1730–1794 | @min_birthrate … @mortality_growth_max_to_stable_intercept (22 @vars + pseudo-code comments) | pop-growth curve derivation | fine: births = deaths at SoL 5 (0.0045/month); net ≈ +2.0%/yr at SoL 10, +2.5% at 15, +1.3% at 20, +0.18% from 25 |
| 1796–1820 | NPops POP_GROWTH_BIRTHRATE_PRETRANSITION_SLOPE … POP_GROWTH_STABLE_SOL (16) | the curve as defines | fine (pretransition slope is 0 at these values) |
| 1823–1827 | NEvents DEFAULT_MONTHS_VALID … NUM_DAYS_TO_AUTO_OPEN_EVENT (3) | event window | fine (UI) |
| 1829–1835 | NTechnology TECH_SPREAD_RANDOM_RANGE … PAN_NATIONALISM_TECHNOLOGY_TYPE (4) | spread randomness 0.5; ahead-of-time penalty 0.25 | fine (pacing; F160 and MODDING_NOTES measure the penalty exactly; whether the AI picks penalised technologies is a research-weight question, another slice) |
| 1837–1990 | NCharacters NUM_RANDOM_NAME_TRIES_FOR_UNIQUENESS … RETIRED_COMMANDER_POLITICIAN_FORCED_CHANCE_MULT (103) | rulers, heirs, commanders' recruitment pool, popularity, loyalty, prominence, magnate holdings (revenue → prominence only), agitators, traits, life expectancy | fine (flavour); 1.15: ROLE_HEIR/ROLE_RULER and pool-politician targets removed, retired-commander politicians added |
| 1993–1999 | NBattle CASUALTY_MAJORITY_CULTURE_WEIGHT … MIN_DEPENDENTS_PER_ROLL (7) | land casualties: majority culture 1.5×, 66% survive as dependents of other pops | fine (a war cost; wounded rejoin through the working-adult correction) |
| 2001–2015 | ESCAPE_PROGRESS_REQUIRED_MIN … POPULARITY_DECAY_MONTHS (14) | escape from battle; commanders' popularity | fine |
| 2017–2057 | SHIP_REQUIRED_READINESS_TO_ACT … SHIP_WITHDRAW_DESIRE_HIGH_ZERO_DAMAGE_HIT_RATIO (32) | naval combat: hit chances, screening, withdrawal | borderline (withdrawal halved in 1.15); crit armour reduction 1.0 → 0.5 |
| 2060–2076 | FLEET_UNCONNECTED_MISSION_AREA_TIMEOUT_DAYS … HIGHLIGHTED_EVENT_WEIGHT_SINK (13) | fleet missions, raids, battle logs, highlights | fine (performance/UI) |
| 2080–2089 | NWar DEVASTATION_MAX … OCCUPATION_MARKET_ACCESS_PENALTY (10) | devastation and occupation access | borderline (DESIGN, reworked 1.15) |
| 2090–2131 | WAR_SUPPORT_CHANGE_KIA_FACTOR … WAR_SUPPORT_CHANGE_LOST_LAND_UNINCORPORATED_MULT (42) | war support (replaces 1.13's war exhaustion) | fine; lost-land rally and gold-reserve term borderline |
| 2132–2139 | OCCUPATION_STATE_BASE_WEIGHT … OCCUPATION_STATE_CLEAR_OCCUPATION_FRACTION (8) | occupation weighting | fine |
| 2141–2155 | LAND_INVASION_TRAVEL_TIME_LIMIT_DAYS … STATE_CONQUEST_KEEP_ALL (14) | invasions; conquest radicalisation and demilitarisation | fine |
| 2156–2170 | STATE_PARTIAL_OCCUPATION_THRESHOLD … WAR_SUPPORT_CHANGE_STALLED_STATE_GOAL_CONVERGENCE (15) | occupation progress, fronts, war-goal enforcement, stalemate (6 months), enemy pressure, blockade | fine |
| 2173–2223 | NTravelNetwork PROVINCE_CENTER_EXPAND_RADIUS … HARBOR_PROBE_SEARCH_ITERATIONS (40) | military pathing costs, supply-route drawing, naval waypoint generation, paved roads (travel only, ≥ 500 infrastructure) | fine (no output effect; 1.15 merged ARMY_/FLEET_ costs) |
| 2226–2229 | NHarvestConditions HARVEST_CONDITION_CHANCE_THRESHOLD, _PERIOD (2) | spawn-check cadence and early-out | fine (conditions' chances are ~0.0025, far under the 0.2 early-out; their output effects live in harvest_condition_types) |
| 2231–2265 | NSeasons EQUATOR_WORLD_Z … FLEET_SPEED_SEVERE_COLD_MULT (19) | seasons and cold: world-market access, supply ships, fleet speed (new 1.15) | borderline (cold access) |
| 2267–2275 | NText DURATION_SHOW_YEARS_THRESHOLD … TEXT_MATCHING_SCORE_MIN_MATCHING_SCORE (6) | text formatting and search | fine (UI) |
| 2277–2282 | NDebug CASUALTY_LOG_EXPIRE_TIME_DAYS … OCCUPATION_TOOL_DELTA (3) | debug tools | fine |

## The non-gameplay define files: any gameplay effect?
**None.** `00_graphics.txt` (NMapMode, NMapName, NJominiMapGraphics, NJominiGraphics, NJominiEars, NGraphics, NFrontend, NCamera, NCities,
NFortifications, NCoasts, NRoutes, NPortrait, NProvinceHighlight, NTravelNetwork, NPowerBlocCoa, NPowerBlocStatueCamera, NNavy, NShipViewer,
NCharacterPanelViewer) is map painting, camera, city meshes (`NCities` RICH_SOL 20 / MID_SOL 10 pick building MODELS only), bridge and
caravan meshes (`NRoutes`), 3D formation catch-up animation (this file's `NTravelNetwork` shares the gameplay namespace's name but holds only
visual keys), and ship dioramas (`NNavy`; its FLAGSHIP_DECORATION_LOCATOR is the one unregistered key). `00_interfaces.txt` (NGUI ×25,
NTrend, NSaves) is UI: list sizes, trend-arrow thresholds, `BUILDING_CONSIDERED_FULLY_EMPLOYED` 0.95 (hides the employment bar only), the
exit-save name. `00_audio.txt` is sound events; `00_shaders.txt` (NMapCoa, NMapmodeStripes, NEdgeOfWorld, NGuiFlag) is shaders;
`jomini/00_tooltips.txt`, `fog_of_war.txt` and `rivers.txt` are tooltip timing, fog rendering and river widths.
