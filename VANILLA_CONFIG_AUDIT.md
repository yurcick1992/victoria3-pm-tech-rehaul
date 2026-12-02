# Vanilla configuration audit, game 1.15.2 (2026-11-28)

**What this is.** A read of every configuration entry of Victoria 3 1.15.2 for settings that are likely to lower GDP or worsen a
country's, building's or pop's finances with no obvious gain the game models. The user asked for it after the production-method AI defines
turned out to do exactly that (F308, F311). It rules nothing and measures nothing: every flag below is a hypothesis with a mechanism and a
proposed test. The tests need the user's go-ahead (CLAUDE.md §5.1 rule 4).

**Coverage.** Eight slices, each read line by line by one auditor: the AI defines in two halves (`00_ai.txt` 1–694 and 695–1324), the
other gameplay defines in three (`00_defines.txt` 1–738, 739–1421 and 1396–2282, plus a skim of the graphics, interface, audio and
shader defines), every AI strategy file, the AI and economic fields of the economic objects (buildings, building groups, production
methods and groups, companies and charters, decrees, institutions, laws, goods, script values), and the military objects (unit and ship
types, ship modules, mobilisation options, military buildings and methods, military script values, orders, objectives). The ten flags
marked ✔ in the table were checked against the game files a second time before this write-up; the rest rest on their auditor's reading.
The full reports, with a coverage table for every group of keys, the arithmetic and the 1.13.11 / 1.15.1 comparisons, are in
`vanilla_config_audit_1.15.2/` (`slice_A.md` … `slice_H.md`; the brief and the rubric in `BRIEF.md`). The auditors' reading scripts
are in the same folder (`f_work/`, `g_tools/`, `h_tools/`; the reports name their former scratch paths).

**The detector** (BRIEF.md has it in full). An entry is flagged when it is likely to destroy value with no immediate modelled gain:
W1 an AI term that rewards something other than money or real output strongly enough to override profit; W2 double counting; W3
base-price reasoning where realised prices decide; W4 hysteresis or thresholds that keep an agent in a losing state; W5 money handling
(hoarding, avoidable deficits, over-spending on army or government); W6 military choices weaker or dearer than needed; W7 a value
inconsistent with its neighbours or its own comment; W8 a value-destroying rule of the game itself (design, a higher bar). Not
flagged: costs that buy something modelled (bureaucracy, security, legitimacy), randomness, pacing, graphics. **Calibration:** the
detector flags the vanilla PM set: `PRODUCTION_METHOD_PRODUCED_VALUE_FACTOR` 0.25 (W1 W3), `…_EMPLOYMENT_CHANGE_FACTOR` 2.0 with its
`…_NO_AVAILABLE_LABOR_MULT` 3.0 (W1 W2), and beside them the favoured-goods terms and the base-value stickiness (§2 below), which the
mod's current setting keeps.

## 1. The answer in short

- **The same fault sits one step upstream, in construction.** The AI scores a new building with a profit term and, beside it, terms on
  its GROSS output at base prices: produced value, "wanted / needed" industrial and military goods (×4 and ×1.5 for the private pool),
  favoured goods, and a location penalty. For a private level making industrial goods, profit is about 5–15% of the score. A steel
  level losing £200 a week outscores a furniture level earning £600. Profit is also scored per worker, not per construction point. None of
  this has been perturbed by the project; the outcomes it predicts are measured (misplaced capital, F206/F207; the military industry the
  worst-paying class per point; a farm point earning 2–3× a factory point, F312).
- **What the mod's PM setting leaves behind:** the favoured-goods terms (a base-priced output bonus for about 21 goods every country
  favours) and a stickiness keyed on base output that, at profit weight 1, becomes a fixed hurdle of about £333 + a third of profit
  before a building may step back from a losing high-output method.
- **Buildings stop hiring at a 15% margin but cut wages only at 10%**, and a level left empty for six months is demolished. Above half
  staffing a building may not raise wages to compete for workers, and a pop that can afford its needs gets +1000 job satisfaction against
  +1 per percent of wage. Labour therefore moves slowly from old plants to better ones, which is the mod's own open problem (§10.121).
- **Money:** the AI cuts military spending only above twice its wanted barracks (construction at 1.05×), sizes the army on population and
  income with no threat term, and, new in 1.15, loses prestige for disbanding. Vanilla's European majors spend 7–16% of displayed GDP on
  the military. Consumption taxes ratchet on at 25–50% surpluses.
- **Military unit choice — the user's question: no.** In every land group the default unit (the last one a country can build) beats every
  earlier one on every combat statistic; infantry costs about the same per point of strength at every tier. The faults are elsewhere: the
  default ignores whether the country can supply the unit's goods; the barracks' training methods add officers (+48% wage weight per level
  at the top) for a training rate idle in peace; the mobilisation-option valuation mixes flat and percent scales, so the AI buys poor
  options and never machine-gunners; one-slot hulls never get utility modules.
- **Plain inconsistencies, likely Paradox oversights:** the port's `ai_value` is 0 since 1.15 (an `if` block with no base value); the
  munition plant's automation group alone uses `most_productive` (the mod copies it); research ahead of time is penalised 5× its real cost
  in the AI's choice.
- **Fine:** diplomacy personalities, characters, power blocs, travel, harvests, seasons, pop growth, qualification, technology spread, the
  war costs (devastation, occupation) and every graphics, interface and audio key.

## 2. The ranked flags

Ordered by how likely each is to matter for world GDP or finances. "Sev." is the auditor's severity, "Conf." the confidence that the
mechanism is real and as described. ✔ = checked against the game file again for this write-up.

| # | settings (file:line) | values | codes | what is wrong | sev. · conf. | slice |
|---|---|---|---|---|---|---|
| 1 ✔ | NAI construction scoring: `PRODUCTION_BUILDING_PRODUCED_VALUE_FACTOR` (00_ai:818), `…OUTPUT_WANTED/NEEDED_INDUSTRIAL_GOODS_FACTOR` (835, 837) × `…AUTONOMOUS_INVESTMENT_INDUSTRIAL_GOODS_FACTOR_MULT` (898), the military twins (836, 838, × 897), `…FAVORED/DISFAVORED_GOODS_FACTOR` (839–840), `…INPUT_NO_LOCAL_PRODUCTION / OUTPUT_NO_LOCAL_CONSUMPTION_FACTOR` (824–825), the high/low-price "compensation" (826–831) | 0.25 (pool ×1.25); 0.25 / 0.5 (pool ×4.0); 0.25 / 0.5 (pool ×1.5); 0.5 / −0.25; −0.5 / −0.5 | W1 W2 W3 | Gross output at base prices outweighs profit 2–10×; import substitution and location are rewarded beside the profit that already prices them. The construction twin of the PM set | large · medium-low (the formula is from comments) | B, F |
| 2 | NAI `PRODUCTION_BUILDING_GOODS_PROFIT_FACTOR` (815), the pool's cost divisor (887) and the construction-time steps (848–851) | 5000 ÷ employees a level; 0.001 (the mod 0.000125); 40 / 60 weeks | W1 | Profit is scored per worker, cost hardly at all: cheap labour-heavy farms are under-built where capital binds (F312: a farm point £127 a year, a factory point £57, in vanilla 1935) | medium · medium-low | B |
| 3 ✔ | NAI method scoring under the mod's C: `PRODUCTION_METHOD_FAVORED_GOODS_FACTOR` / `…MILITARY…` / `…DISFAVORED…` (982–984), `…STICKINESS_DOWNGRADE` / `…UPGRADE` (989, 988) with `…BASE_VALUE` 1000 | 0.25 / 0.5 / −0.25; 0.75 / 0.95 | W1 W3 W4 | The output bias the mod removed returns for every favoured good (a coal mine's +£6,000 base output = +1,500 points against a few hundred of profit). The downgrade hurdle, keyed on base output, needs new profit > 333 + 1.33 × current profit: a building never drops a losing automation | medium · medium | B |
| 4 ✔ | ai_strategies `goods_stances` (00_default_strategy:6514–6672; every admin strategy) | `wants_high_supply` on 21 goods for every country; ~28 for an industrial-expansion major | W1 W2 | Feeds the favoured-goods terms of #1 and #3. The stance never reads a price. The military industry, favoured from 1836, earns 329–361 £/wk per 1,000 points against 1,210–1,321 for light industry in vanilla 1.15.2, 12–24% of its levels loss-making, small arms at 0.70–0.89 of base | large (through #1) · medium | F |
| 5 ✔ | NEconomy `BUILDING_PROFIT_TARGET_TO_HIRE_EMPLOYEES` (00_defines:520) beside `…TO_LOWER_WAGES` (518); `AUTO_DOWNSIZE_BUILDING_MONTHS_TO_WAIT` (397) with its 1-level / 10% thresholds | 0.15 (1.13.11: 0.25) against 0.10; 6 months | W4 W8 | Between 10% and 15% margin a building neither hires nor cuts wages; its empty levels are demolished after six months with no salvage. A margin hardly depends on how many levels are staffed, so the empty levels throw away profit and the capital in them (vanilla 1.15.2 loses 7.88M points a run, F295) | medium · medium | C |
| 6 ✔ | NAI `AUTONOMOUS_INVESTMENT_COMPANY_TARGET_BUILDING_TYPE_CONSTRUCTION_FACTOR` (866) with the state factors 20 / 50, the company multipliers ×3 / ×4 / ×2 (883–885) and company stickiness 3 for 60 months | 20 (5 in 1.15.1) | W1 W4 | A fixed ×20 dwarfs every profit difference while a company forms; the mod's companies target every rung. Already open: §10.122, to be read in the first 1.2 runs | medium · medium-low | B |
| 7 | NEconomy `BUILDING_MAX_EMPLOYMENT_FRACTION_TO_RAISE_WAGES` (528); NPops `JOB_SATISFACTION_FROM_CAN_AFFORD_EXPENSES` (1665), `…FOR_NEWLY_HIRED` (1660) against `…PER_PERCENT_WAGE_RATE_ABOVE_NORMAL` (1664); NEconomy `MIN_RAISE_TO_HIRE` (531) with `EMPLOYMENT_DIVIDEND_ESTIMATE_MULT` (628) | 0.5; +1000 / +1000 against +1 per %; 0.10 with dividends ×2 | W4 W1 W2 | Above half staffing a building may not outbid other employers; a pop that covers its buy package scarcely looks for better pay. Fits a backward industry keeping 117% of its workers over a decade (F271), but F196 read satisfaction of −211 to +129 in 1936 saves, so the full +1000 may rarely apply | unknown, possibly medium · low | C, E |
| 8 ✔ | NAI `MONEY_SPENDING_MILITARY_EXCESSIVE_THRESHOLD` (734) against construction's 1.05 (740) and bureaucracy's 1.30 (750); `wanted_army_size` / `wanted_navy_size` (ai_script_values 147–351, 450–587); NDiplomacy `DISBAND_*_PRESTIGE_PENALTY_*` (1390–1392, new in 1.15) | 2.0; population and income, no threat term; prestige ×2 / ×3 over 10 years | W5 W6 | Under budget pressure construction is cut before an army at 1.9× its wanted size; downsizing costs rank. Vanilla 1.15.2's European majors spend 7–16% of displayed GDP on the military (the USA 2–5%) | medium · low-medium | B, D, F |
| 9 ✔ | NAI `CONSUMPTION_TAX_HIGH_INCOME_THRESHOLD` / `…LOW…` (798, 797) with the add / remove ratios (709–714) | 1.5 / 1.25; 1.2–1.4 / 1.05–1.2 | W4 W5 | A ratchet: consumption taxes stay on at 25–50% surpluses, the surplus piles into a treasury that decays above 0.2 of GDP (vanilla Britain 0.30 → 0.48 of GDP over 1926–36). The tax AI is an AI choice and open in principle: the closed lever is the material reinvestment defaults only (BALANCE_FRAMEWORK §10.90.1; `slice_A.md` predates that clarification) | medium · low | B, F |
| 10 ✔ | NAI `TECH_COST_PENALTY_FACTOR` (500) against NTechnology `TECH_AHEAD_OF_TIME_PENALTY_FACTOR` (00_defines:1831) | 5.0 against 0.25 | W7 W2 | The AI divides a technology's weight by 1 + 1.25 Σ while it costs 1 + 0.25 Σ: being ahead of time is penalised five times its real cost | likely small · medium | A |
| 11 | production_method_groups/05_military `pmg_training`, `pmg_training_conscription` (3, 17) | `ai_selection = most_productive` over a ladder of 3 → 25% officers | W5 W1 | Each step buys only a faster training rate (idle in peace) for up to +48% wage weight per barracks level; the AI leaves the cheapest method almost at once (F306 §6) | small–medium · medium | H |
| 12 | mobilization_options (all) against NAI `MOBILIZATION_OPTION_MONEY_COST_FACTOR` (117) and the modifiers' `ai_value` | flat bonus 100 a point, percent 10,000 per 100%; × 20 the weekly cost | W6 W7 W1 | The two scales agree only for a 100-offense unit (real units 10–70): extra supplies taken, machine-gunners never; occupation, devastation and battle conditions valued at 0 (no reconnaissance; flamethrowers' devastation free); medical options never pass | small–medium (war only) · medium-low | H |
| 13 | combat_unit_types header (1–3) | the default unit = the last defined one the country can build | W6 W3 | No market check: a country with the late technologies but no tank, radio or oil supply still switches to mechanised infantry and tanks, and a fully short battalion reaches a quarter of its organisation | medium, late game · low-medium | H |
| 14 ✔ | buildings/11_private_infrastructure `building_port` `ai_value` (25–40) | 0 (an `if` adding 2000 for Russification, no base; 1.13.11 had no `ai_value`, i.e. the default 1000) | W7 | Very likely a 1.15 oversight; port levels per run fell 1,072 → 972 (1906) and 2,505 → 2,047–2,236 (1936), confounded by the trade rework. The mod inherits it; its own rule wants infrastructure built (§2.4 item 4) | small–unknown · medium | G |
| 15 ✔ | production_method_groups/01_industry `pmg_automation_building_munition_plant` (347–356) | `ai_selection = most_productive` (arms and artillery automation use profit) | W7 | A copy of the base group's header. Invisible in vanilla; under the mod's profit-only AI munition t2 runs 8% automated against 31% for arms t2; the mod copies the mode onto its own groups (`zzz_pm_rehaul_secondary_groups.txt`) | small · medium | G |
| 16 | NAI diplomatic play: back-down thresholds (238–245), boldness from rank and demands (305, 310), force balance (313), containment play +100 (307) with full mobilisation (143) | — | W6 W4 | A great power facing a one-state demand reads about +46 even outmatched 4:1 and never rolls to back down; the more is demanded, the bolder it gets; a containment target never backs down and everyone mobilises fully | unknown · low | A |
| 17 | NAI `MOBILIZATION_BASE_DESIRED_RATIO_TO_ENEMY` and the added ratios (124–145) | 0.5 + additions | W6 | If each participant sizes itself against the whole enemy (the comment allows either reading), a coalition mobilises about 3.5× the enemy | unknown · low | A |
| 18 | ship design: module weights 1/2/3, utility weight 1, NAI `SHIP_DESIGN_UTILITY_MOD_MIN_SCORE` 2.0, `SHIP_TEMPLATE_CREATION_MIN_SCORE_FACTOR` 1.5, `SHIP_RETROFIT_MIN_SCORE_FACTOR` 2.0; supply ships `SUPPLY_SHIP_ALLOCATION_*` 1.0 / 1.5, `DISBAND_EXCESS_SUPPLY_SHIPS_MIN_RATIO` 2.0 (588–593) | — | W4 W6 W7 | Sixteen of 22 hull types never get a utility module; one new module never makes a design 1.5× better, so 1836 designs are kept; supply ships are built to 1.5× and kept to 2× the wanted number | small · medium | A, H |
| 19 | NEconomy `IN_DEFAULT_MINIMUM_PENALTY_SCALE` / `…DAYS_TO_FULL_PENALTY` (374–375) | 0.1 / 365 on a −50% throughput modifier | W8 W4 | Default halves every building's value added while the credit limit rests on GDP and reserves: a death spiral with no gain beyond deterrence. Frequency unknown: count the country-years in default first | large where it happens · low | C |
| 20 | building_groups `cash_reserves_max` (36, 91, 143, 208) | £25,000 a level | W5 design | Building reserves hold 1.19× world GDP at the start, 0.83× in 1896, 0.63× in 1936, 2–4× the investment pool (the auditor's save reading): each new level withholds roughly its first £25k of profit | small–medium · low | G, C |
| 21 | NMilitary `DEMOBILIZATION_TIME_DAYS` (782) | 90 | W8 W4 | After peace the army keeps buying mobilisation goods, tapering over 90 days: about £45k–120k for a major standing down 150 battalions | small · medium | D |
| 22 | buildings/06_urban_center power plant `ai_value` (113–142) | +4000 for a state's first level | W1 W3 | Fires on "no plant here", not on demand: vanilla 1.15 plants are 4–9% staffed in 1886–1906 (97% in 1.13.11). The mod's 1,600-point plants hold it back (59% staffed) | small · medium | G |
| 23 | company_charter_types monopoly `ai_weight` (85–118) | 50 against 10 for the other charters | W1 | Nothing checks whether a monopoly (private builders barred, +20% markup) pays the country | small · low | G |
| 24 | building_groups `economy_of_scale_ai_factor` (53, 65, 77, 104, 156) | 1.5–5.0 | W2 W7 | Undocumented; if it re-weights the scale gain, profit already counts it | unknown · low | G |

**Inconsistencies with no clear effect** (W7, in the slice reports): fixed nominal-£ thresholds in money spending
(`MONEY_SPENDING_MIN_SURPLUS_*` 2k / 5k / 10k, `…_IGNORE_RATIO_*` 15k / 30k / 50k, `WAGE_RAISE_MIN_BALANCE_TO_IGNORE_RATIO` 30,000), which
never bind early and always bind for late majors; method scores that go negative under the multiplicative rules (`PRODUCTION_METHOD_DEFICIT_FACTOR`
1.5, testable on existing legs with no game time); `ship_mod_market_multiplier`'s comment against its values; `unit_morale_loss_add`'s
`ai_value` +100 on a malus (a sign error); `JOB_SATISFACTION_PER_PERCENT_WAGE_RATE_ABOVE_NORMAL`'s comment ("per pound"); a dozen comment slips.

**The engine's own defaults.** The define registry of `victoria3.exe` holds six gameplay keys that vanilla's files never set, so the
engine runs them on built-in values nobody can read: NPolitics `NUM_REVOLUTIONARY_LAW_CHANGES`, NPops `ACCEPTANCE_FROM_PRIMARY_CULTURE`,
`ACCEPTANCE_FROM_STATE_RELIGION`, `DISCRIMINATION_BASE`, `MASS_MIGRATION_MIN_POP_FRACTION_TO_MOVE`, and NEconomy
`WORLD_MARKET_MONOPOLY_THRESHOLD` (the mod sets it, §10.102). 1.15.2's files hold no dead key but the graphics key NNavy
`FLAGSHIP_DECORATION_LOCATOR` (the 1.13.11 list in `emit_techs.mjs` has gone from the files). The check is
`vanilla_config_audit_1.15.2/define_registry_check.mjs`; the list `engine_registry_not_in_files.txt`.

## 3. The tests (approved 2026-11-29: *"Go with the proposed tests and probes."*)

### 3.1 What ran and what it found

Every game-time test continues kept saves under defines alone and reads each arm against a matched control on the same save
(deterministic, F307; chaos after a few years moves world GDP by up to about 3%, so a GDP gap below that over five years is noise and the
decision reading carries the result). The vanilla-side arms all sit on top of the profit-only method AI (`vanilla_pm_profit.json`), the
mod's setting. Readers: `vanilla_config_audit_1.15.2/tests/` (`r_legs.mjs` world GDP and new levels by sector; F308's `pmai/pairs2.mjs` /
`drive2.mjs` for method decisions; `melt_read.mjs` and the `r_*.mjs` save readings; `supply/melt_supply.mjs` for F315), copied from the scratchpad
with their paths unchanged (they name it, and need repointing to run again).

| # | test | sessions · saves | result | verdict on the flag |
|---|---|---|---|---|
| R | save readings, no game time | vanilla 1.15.2 n = 8 summaries and its kept 1916 / 1928 saves; `1.2.d5.1` n = 6 summaries and run 3's kept 1916 save | **bankruptcies** (#19): vanilla 92 a century (their countries together 13% of world GDP a run), `1.2.d5.1` 152 (33%: the Qing and the Taiping again and again at 9–15% of world GDP); no yearly snapshot catches a country below its credit line, so default resolves fast. **Job satisfaction** (#7): workforce-weighted means 0–60 in every tier and sector, a third of every tier job-seeking (t0 37%, t2 33%), under 1% at 500 or more. **Barracks** (#11): Training Streamlining (15% officers) on 38–43% of levels by 1930, Advanced Tactics almost never. **Mobilisation options** (#12): extra supplies in 57–70% of AI armies, machine-gunners 4–5%, reconnaissance 0–3%, first aid, field hospitals, flamethrowers and chemical weapons 0. **Units** (#13): no tank battalion anywhere in vanilla's 1928; the 291 radio-using battalions mostly bought their radios abroad | #19 promoted (frequent, and more so in the mod); #7's satisfaction part refuted (T4 keeps the raise line alone); #11 and #12 confirmed in kind; #13 not observable on 1.15.2's saves, demoted |
| T2 | method residue on top of the profit-only AI | `20261129_123834_g1152-cfgaudit-a-van`: vanilla run 5's 1907, run 1's 1928, two years | `v_cres` (favoured goods 0, downgrade 0.95) switches 22% of groups, 60% better / 32% worse by profit, net −0.27% of revenue a level (−1.2% in labour-short states); world GDP +1.7% (1907) and −4.1% (1928) after two years. `v_b` (profit 10): 11% of groups, 57% / 35%, net −0.06%; GDP −0.4% and −1.5%. The chaos baseline is a coin flip (F307: 45 / 44) | #3 refuted on vanilla: removing the residue adds nothing on top of the profit-only AI, and the base-output stickiness protects labour-short states from de-automating |
| T1a | construction scored on profit alone (12 `PRODUCTION_BUILDING_*` terms at 0) | `20261129_131907_g1152-cfgaudit-b-van`: vanilla run 5's 1907 and run 1's 1928, five years each | from 1907: world GDP −0.95% at five years, misplaced capital (VALID gross) 23% → 19%, manufacturing 25% → 20%; the capital moves from motor, steel, explosives and tooling (−51 to −113 levels each) to plantations, textiles, ranches, furniture and food. From 1928: world GDP −3.1 / −4.8 / −5.0% in 1931–33 (past chaos), misplaced capital unchanged (20% vs 19%). In both, and in T6, the government builds far more army logistics centres (+705, +1,102) and conscription centres: the non-profit terms are part of what keeps production buildings ranked above military ones | #1's mechanism confirmed (profit is a minor term; without the others the capital follows profit better), but zeroing the terms alone is harmful late in the game. A fair test raises the profit weight with them (not run) |
| T1b | the pool's industrial-goods multiplier 4 → 1 | same, 1907 | world GDP +0.8% at five years; misplaced capital 23% → 19% | neutral to mildly positive, one save |
| T3 | hiring from a 10% margin, a 24-month downsizing wait | same, 1907 | levels auto-downsized in five years 939 → 112 (part of it the wait's delay inside a five-year leg); world GDP ±0.1% | #5's demolition confirmed as large; no GDP gain shown in five years |
| T4 | wage raises to compete at any staffing (the raise line 1.0) | same, 1907 | world GDP −0.1%; misplaced capital 24% | nothing shown on vanilla |
| T5 | military spending excessive above 1.3× wanted barracks | same, 1907 | bit-identical to its control for all five years: the threshold never binds there | #8's threshold part refuted on this save |
| T6 | the company-target factor 20 → 5 (1.15.1's value) | same, 1907 | world GDP +0.3 to +1.0%; misplaced capital 23% → 17%, the largest improvement of any arm; company HQ levels −146 | #6 confirmed on the §2.4 yardstick; the one candidate so far |
| canon side | T1, T2, T5, T6 on `1.2.d5.1` run 3's 1906 / 1916, T3 and T4 on the 1906 save, against the canon itself | `20261129_150148_g1152-cfgaudit-canon` (12 legs; today's build of `1.2.d5.1` reproduced the parent's mod, layout `c101570b109ce6af`) | world GDP at five years and misplaced capital (46% in the control): T1a +0.91%, 40%; T1b −0.10%, 41%; T5 +0.21% (the line binds here), 45%; **T6 +2.26% (ahead every year), 42%**; T3 −4.64% in year five, demolition 596 → 156; T4 +2.07%, 48%. T2's departures at chance and net negative (−2.3% / −3.7% of revenue a level) | T6 confirmed on both sides; T2 refuted on both; T1a mixed (helps the canon at five years, hurts vanilla from 1928); T3, T4, T5 nothing to adopt. The full record: FINDINGS F316 |

**What follows (the user, 2026-11-29).** *"Halve them as proposed. The halved parameters and the T6 go into the multi-arm test."* The
AI-approach batch (four arms on vanilla 1.15.2, n = 4 each, planned as `g1152_alt_aitweaks_n16`, now `g1152_alt_aitweaks_n25` at n = 5 for all five arms) gains a fifth arm,
`tools/testbed/overlays/vanilla_pm_profit_t6_half.json`: the profit-only method AI + T6 (the company-target factor 5) + T1a halved (the twelve
non-profit construction terms at half their vanilla values) + T1b halved (the pool's industrial-goods multiplier 2), every value computed from
vanilla's `00_ai.txt` (`tests/make_t6_half.mjs`); the pool's industrial-goods weight is then a quarter of vanilla's, the government's a half. It
builds as an overlay arm (dry build passed). The AI-approach session wires it into that batch's schedule; army logistics centres and barracks are
the line to watch (F316 §2).

### 3.2 The plan as proposed

All but the save readings are defines-only continuations (§10.118.1, widened for these tests by §10.118.4): kept saves played on under
an overlay, each leg paired against a control on the same save, as F308 did.

| test | arms | legs | reads | flags |
|---|---|---|---|---|
| T1 construction profit-only | vanilla's; every non-profit construction term at 0 (#1: produced value, the industrial and military factors, favoured / disfavoured, the price compensation, the location penalties); the industrial-goods multiplier 1.0 alone | five years, from vanilla 1.15.2's kept 1907 save and a kept save of a 1.2 book | world GDP; payback per point of new levels by sector; misplaced capital; industrial-goods imports | 1, 4 |
| T2 the method residue | the mod's C; C + the three method favoured-goods factors 0 + downgrade stickiness 0.95; profit weight 10 (F309's B) | two years, the kept 1914 / 1928 saves | share of method changes better by profit (`pairs2.mjs`); world GDP | 3 |
| T3 hiring | vanilla's; hire at 0.10 and the downsizing wait 24 months | five years, 1907 | levels lost to downsizing; staffed levels; world GDP | 5 |
| T4 labour mobility | vanilla's; the raise line 1.0 and the can-afford satisfaction 150 | five years | workers moving off two-tier-behind rungs (`laggard_pressure.mjs`); U\*; world GDP | 7 |
| T5 military money | vanilla's; the military excessive line 1.3 | five years, after a large war | battalions; military spending ÷ GDP; construction | 8 |
| T6 company targets | 20 against 5 | five years, 1914 | share of new private levels on company targets and their payback | 6 |
| R (no game time) | readings of kept saves | — | barracks levels by training method and officer fill; units by type against tank / radio / oil supply; active mobilisation options in wars; AI ship designs; country-years in default; satisfaction by rung tier; port levels | 11–13, 18–20, 7 |

The bugs (#14 the port's base value, #15 the munition automation's selection mode) need no test to be called inconsistent; whether the
mod corrects them in its own files is a ruling. Every change of an AI define, strategy or value remains a willingness lever under
§2.4: it is judged by whether misplaced capital falls, and the closed levers of §2.1 stay closed.
