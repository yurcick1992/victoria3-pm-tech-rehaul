# Slice C: 00_defines.txt lines 1–738 — NGame, NJominiMap, NCountry, NPolitics, NEconomy (game 1.15.2)
Lines / files read: `C:\claude-code\vic3_game_1.15.2\game\common\defines\00_defines.txt` lines 1–738, every line (NGame 1–7, NJominiMap 9–14,
NCountry 16–62, NPolitics 64–354, NEconomy 356–737; 738 blank; 566 keys). For context only: `common/static_modifiers/00_code_static_modifiers.txt`
1–40, 210–260, 548–562, 808–830 (the `in_default`, `pm_retooling`, `country_gdp*` and `base_values` modifiers these defines scale),
`common/building_groups/00_building_groups.txt` (`cash_reserves_max`), `common/laws/01_trade_policy.txt` (tariff rates). Compared with 1.13.11
and 1.15.1 by a whole-file diff: **1.15.1 → 1.15.2 changes nothing in lines 1–738**; the 1.13.11 → 1.15 changes in the slice are listed in the
coverage table.

Units and the margin used below: the project reads the engine's "profit margin" as profit ÷ revenue (F185, F201); in Vic3 a building's output,
inputs and wage bill all scale with its staffing and economy of scale scales with LEVELS, so **a building's margin is nearly independent of how
many of its levels are staffed**. A construction point costs about £720–1,000 (F53), so a 600-point level is ~£430–600k of capital.

## Flags (most likely to matter first)

### NEconomy.BUILDING_PROFIT_TARGET_TO_HIRE_EMPLOYEES = 0.15  (00_defines.txt:520)   [W4]  severity: medium · confidence: medium
- What it does: a building tries to hire only at a profit margin ≥ 0.15. Neighbours: it lowers wages at ≤ 0.10 (`_TO_LOWER_WAGES`, :518) and
  draws reserves at ≤ 0.10 (`_TO_WITHDRAW_CASH`, :519); raises wages only at ≥ 0.20 (`_TO_RAISE_WAGES`, :517).
- Interacts with: `BUILDING_PREFER_LAYOFFS_TARGET_WEALTH_MULT` 0.66 (:513, × `BUILDING_WAGES_EXPECTED_SOL_TARGET_FACTOR` 0.67 = 0.44 of expected
  SoL): a building at ≤ 0.10 whose workers are poor lays off instead of cutting wages, 5% of its staffing a step (`BUILDING_LAYOFFS_DECREASE_BY`,
  :609), each layoff followed by a 4-week hiring stop (:610); `AUTO_DOWNSIZE_*` (:393–397, next flag) then demolishes the emptied levels. The
  only exemption: a building under 50% staffed with reserves over 75% of max may hire at low profit (`BUILDING_PAUSE_HIRES_CASH_RESERVES_THRESHOLD`,
  `BUILDING_MAX_EMPLOYMENT_FRACTION_TO_CONSIDER_CASH_RESERVES`, :555–557).
- Why weird: between 0.10 and 0.15 a building neither hires nor lowers wages — a dead band — and because the margin does not depend on staffing,
  hiring would not move it: every empty level, re-staffed, earns the same positive margin. Example: a 600-point level (~£500k) on a 12-year payback
  earns ~£800 a week at a 25% margin; a price dip takes the margin to 12%. The building (if its workers are poor) lays off 5% a step while it is
  under 10%, then sits in the band at, say, 60% staffing: each of its empty levels would still earn ~£380 a week (~4% a year on its cost) and pay
  wages to people now in subsistence, but none is re-staffed, and six months later they are demolished one a week. It is a ratchet: a transient
  dip becomes a permanent loss of capital and jobs. A dead band is needed for WAGE changes (to stop wage oscillation); tying hiring at the
  current wage to the top of it is not, since hiring at an unchanged wage does not change the margin.
- Expected effect of the vanilla value: lower GDP and higher U* after every price dip; idle capital, then demolished capital. Vanilla 1.15.2
  keeps 12.7% of its standing capital empty on average and loses 7.88M construction points a run to auto-downsizing (0.79% of standing capital a
  year, F295) — the ceiling of what this rule can be part of, not its share (labour shortage and proportionality also empty levels).
- Older versions: 1.13.11 = 0.25 (with lower-wages 0.15, raise 0.20 → 0.25, withdraw 0.15); 1.15.1 = 0.15. Paradox narrowed the band in the less
  weird direction in 1.15.
- Project evidence: F201 (1.13 values, mod recipes: t1 glass and food rungs emptied by a price dip "never rehire" — France, Prussia and the USA lose
  a quarter to three quarters of their groceries 1837–1850; BALANCE_FRAMEWORK around line 3555); F185 (the hiring rules as read); F295, F260.
- A less weird value and the cheapest probe: 0.10 (= `_TO_LOWER_WAGES`, collapsing the band; a second arm at 0.02). A defines-only continuation
  (§10.118.1, `"defines_probe": true`) from a kept vanilla 1.15.2 save (the 1907 or 1928 saves of F308–F311), two years, paired against vanilla's
  defines: read the empty share of standing private capital, levels and points auto-downsized (the monthly poll), world GDP, U*, and the wage index
  (does a lower line start a hire / cut-wages oscillation?).

### NEconomy.AUTO_DOWNSIZE_BUILDING_MONTHS_TO_WAIT = 6  (00_defines.txt:397, with :393 MIN_EMPTY_PRIVATE_LEVELS 1.0 and :394 MIN_EMPTY_FRACTION 0.1)   [W8 DESIGN, W4]  severity: medium · confidence: medium (that it destroys value), low (how much GDP)
- What it does: a non-trade-centre building missing ≥ 1 privately held level of staffing and ≥ 10% of its staffing waits 6 months, then loses one
  private level a week until about one level stands empty (F260, MODDING_NOTES "Auto-downsizing has no hook"). No salvage: the construction cost is
  gone. Government levels are exempt.
- Interacts with: every rule that empties a building — the hiring dead band above, layoffs (:513, :609), `BUILDING_MAX_EMPLOYMENT_FRACTION_TO_RAISE_WAGES`
  (below), `EMPLOYMENT_PROPORTIONALITY_FIRING_EXTRA_TOLERANCE` (:501), and mobilisation and wars that pull workers out.
- Why weird: an empty level costs its owner nothing to keep (no wages, no inputs), so the only things demolition buys are a freed capped slot (mines,
  arable land), freed infrastructure, and fewer building levels to tick or show. Against that it destroys capital on a 6-month view of a state that
  is often transient: a war, a price dip, a labour shortage that population growth would end. Rebuilding the same level later costs the full
  construction again. At £720–1,000 a point, vanilla 1.15.2's 7.88M points a run is roughly £6–8bn of construction, more than a year of world GDP
  (£4.7bn in 1936, F274), spread over the century.
- Expected effect of the vanilla value: lower capital stock and slower recovery after shocks; the investment AI rebuilds what was torn down. Note
  F269: vanilla 1.15 loses 3.1× the levels vanilla 1.13 lost with these defines unchanged, so 1.15 changed what empties buildings (unexplained).
- Older versions: same in 1.13.11 and 1.15.1.
- Project evidence: F260, F261 (instrument), F264 (1.0 canon: 1.77× vanilla's levels, 1.22× its points), F269, F271, F295 (vanilla 1.15.2 7.88M
  points a run; empty share 12.7%).
- A less weird value and the cheapest probe: 24–60 months, or MIN_EMPTY_FRACTION 0.25 (the 6-month figure is plausibly a tick-cost or UI choice;
  the purpose for capped buildings could be kept by leaving them on 6). Probe: a defines-only continuation from a kept 1890 vanilla save, five years
  (the effect needs longer than the timer), 60 months against 6; read construction points lost, the empty share, world GDP and play time (the likely
  purpose is tick cost).

### NEconomy.BUILDING_MAX_EMPLOYMENT_FRACTION_TO_RAISE_WAGES = 0.5  (00_defines.txt:528)   [W4, W1]  severity: unknown (possibly medium) · confidence: low
- What it does: "If the employment fraction of a building is above this, don't raise wages just to try and snipe employees from other buildings."
  A building more than half staffed may not raise wages for employment reasons; at any staffing it needs a margin ≥ 0.20 to raise (:517).
- Interacts with: `MIN_RAISE_TO_HIRE` 0.10 (:531: a worker moves only for +10% pay), `MAX_WAGE_STEP_CHANGE` 0.1 a week (:495), the
  productivity generosity rule (:510–512), and auto-downsizing (above).
- Why weird: in a fully employed state the only way labour moves from a low-productivity building to a high-productivity one is a wage bid, and this
  forbids the bid once the better building is half staffed. Example: a frontier plant at 60% staffing and a 30% margin, an old plant two methods
  behind at a 10% margin with value added per worker ~1/2.7 of the frontier's (vanilla's own two-methods-apart ratio, CLAUDE.md §2.1). Bidding
  10% over the old plant's wage would move each worker to ~2.7× the output; the raise is a transfer from the frontier's owners, already protected by
  the 0.20 margin floor. Instead the frontier's 40% stays empty — and, past one empty level and 10%, is demolished after six months — while the old
  plant keeps its workers. "Sniping" is the reallocation mechanism, not a waste.
- Expected effect of the vanilla value: lower GDP per worker under full employment; old plants not pushed out; frontier capital torn down. Fits the
  project's reading that a backward industry keeps 117% of its workers over a decade in its own market, in vanilla and the mod alike (F271), though
  no measurement ties it to this key.
- Older versions: same (0.5) in 1.13.11 and 1.15.1.
- Project evidence: none found on this key; F271 and §10.121 (the old-plants aim) are the motivating readings.
- A less weird value and the cheapest probe: 1.0 (allow the employment-reason raise at any staffing; the 0.20 margin floor and the 10%-a-week step
  bound it). The same two-year defines-only continuation; read wages (a spiral would show), the empty share of high- against low-productivity
  buildings (`EARNINGS_RATIO_*` classes), `laggard_pressure.mjs`, world GDP.

### NEconomy.IN_DEFAULT_MINIMUM_PENALTY_SCALE = 0.1 / IN_DEFAULT_DAYS_TO_FULL_PENALTY = 365  (00_defines.txt:374–375; the modifier `in_default` = building_throughput_add −0.5, unit offense/defense −0.5, static_modifiers/00_code_static_modifiers.txt:218–223)   [W8 DESIGN, W4]  severity: large where it happens (frequency unknown) · confidence: low
- What it does: a country whose principal exceeds its credit limit is in default: −5% throughput on every building at once, ramping to −50% after
  a year; its army fights at half strength. Credit limit = the sum of building cash reserves + £100k + 0.5 × GDP (:490–491); in default the debt may
  overrun the limit by only 1% (:492).
- Interacts with: the credit formula (GDP and reserves are both cut by the penalty), `DECLARE_BANKRUPTCY_*` (:376–378: the way out wipes the
  reserves borrowed from, 10 years of penalties), the AI's budget rules in 00_ai (e.g. `MILITARY_WAGE_CUT_CREDIT_RATIO`).
- Why weird: throughput scales inputs and outputs together, so −50% halves every goods producer's value added while its wage bill stays: profits
  collapse, reserves drain, GDP falls — and both terms of the credit limit fall with them, so the hole the country must climb out of deepens as it
  is punished for being in it. Nothing in the game is bought by the lost output; it is a deterrent for players, a death spiral for an AI that
  misjudged its budget. A real sovereign default does not halve every factory's output.
- Expected effect of the vanilla value: for an AI in default, GDP down by up to half for as long as it lasts, then a bankruptcy shock; neighbours'
  markets lose a buyer.
- Older versions: same in 1.13.11 and 1.15.1.
- Project evidence: none on frequency or cost; the telemetry's STATE lines (v4) log `in_default` per country per dump.
- A less weird value and the cheapest probe: a throughput penalty of −0.1 (keep the military malus as the deterrent). First, no game time: count
  country-years in default, and those countries' GDP path, in vanilla 1.15.2's eight centuries; probe only if it is material.

### NEconomy.MONOPOLY_PRICE_IMPACT = 0.2  (00_defines.txt:713) with the unset NEconomy.WORLD_MARKET_MONOPOLY_THRESHOLD (engine default, below 0.36)   [W7, W8 DESIGN]  severity: small · confidence: high (measured) — **the mod overrides the threshold (0.99, §10.102)**
- What it does: a good's world price × (1 + 0.2 × the leading exporting market's share of world exports) once that share passes the threshold.
- Why weird: a "monopoly" markup whose threshold vanilla never sets, so the built-in default (below 0.36) applies it to every traded good at
  +7% to +20% (F241: engines at a 48% share, oil at 36%). A threshold that always triggers; the file's own monopoly key (1.13.11's
  `WORLD_MARKET_MONOPOLY_MIN_SHARE` 0.5) was dead and is gone from 1.15. It transfers from importers to the leading exporter and trims trade.
- Expected effect of the vanilla value: world prices +7–20%; world exports of the affected goods 5–9% higher than without it, imports 4–11% lower
  (F241, one year from a 1935 save); displayed world GDP ~1% higher (prices), so not a GDP loss as displayed.
- Older versions: MONOPOLY_PRICE_IMPACT same; 1.13.11 also carried the dead `WORLD_MARKET_MONOPOLY_MIN_SHARE = 0.5`.
- Project evidence: F241 and its addendum; §10.102 (canonised 2026-10-21).
- A less weird value and the cheapest probe: already done (threshold 0.99 in the mod).

### NEconomy.MIN_RAISE_TO_HIRE = 0.10 and EMPLOYMENT_DIVIDEND_ESTIMATE_MULT = 2.0  (00_defines.txt:531, :628)   [W4, W1]  severity: small (unknown) · confidence: low
- What it does: a pop changes jobs only for ≥ 10% more pay; when it compares jobs, its dividends from its current workplace count double ("we
  really dont want to move someone to a job without a dividend that then turns out worse").
- Why weird: together they make a pop with workplace dividends need far more than 10% to move. A pop on wage 1.0 + dividend 0.3 values its job at
  1.6 and moves only for ≥ 1.76 — 35% above what it actually earns. A volatile income is weighed by its mean, not by doubling it; the doubling is a
  fixed preference for staying. It slows the flow of workers from self-owned and ownership-building jobs to better-paid ones, which the high
  value-added employer cannot overcome once it is half staffed (flag 3).
- Expected effect of the vanilla value: slower reallocation of labour, small and unmeasured.
- Older versions: same in 1.13.11 and 1.15.1.
- Project evidence: F185, F201 cite `MIN_RAISE_TO_HIRE`; nothing on the dividend multiplier.
- A less weird value and the cheapest probe: dividend multiplier 1.0 (keep the 10% switching friction); fold into flag 3's continuation as a
  third arm.

## Borderline (noted, not flagged)
- `BUILDING_HIGH_CASH_RESERVES_THRESHOLD` 0.5 (:626) and `BUILDING_PAUSE_HIRES_CASH_RESERVES_THRESHOLD` 0.75 (:555): a losing building keeps full
  expenses while reserves exceed half of max, and a <50%-staffed one hires at low profit while reserves exceed 75%. Bounded by `cash_reserves_max`
  £25,000 a level (building_groups), ~£12.5k a level burnt, ~2–3% of a level's cost; it is the counterweight to flag 1's ratchet, so lowering it
  would worsen flag 1.
- `BUILDING_CASH_RESERVES_MIN/MAX_DEPOSIT_PERCENT` 0.25/0.50, fill times 26/52/78 weeks (:613–624; ownership buildings 0.125/0.25): withholds
  25–50% of profit until £25k a level is banked — ~4–6% of a new level's cost, once; it backs the credit limit. Small W5 drag on the pool.
- `GOLD_RESERVE_LIMIT_FACTOR` 0.2 / `GOLD_RESERVE_RETURNS_FACTOR` 1 (:550–551): treasury above 0.2 × annual GDP is lost to diminishing returns —
  W5 only if the AI lets it pile up (its spending rules are in 00_ai).
- `SUBSIDIES_MIN_GAIN` 0 (:496) with `BUILDING_DEFAULT_MIN_EARNINGS_TO_HIRE_EMPLOYEES` 3 (:516, "non-subsidized"): a subsidised building's
  losses are covered in full every week and it hires regardless of earnings — subsidising losers is decided by the AI strategies / 00_ai.
- `GOODS_SHORTAGE_PENALTY_*` (:417–423): at supply ÷ demand < 0.5 the price is pinned at 175% and consumers lose 5–50% of output (75% with an
  input missing). If buyers also pay for the undelivered half (the engine's accounting is unverified), the shortage is charged twice (W2).
- `EMPLOYMENT_PROPORTIONALITY_LIMIT` 0.1 / `_FIRING_EXTRA_TOLERANCE` 0.2 (new in 1.15) (:500–501): fires output-producing workers when another
  profession is 30 points emptier; a modelled skill bottleneck, but it empties levels for auto-downsizing (F184–F186 on the hiring side).
- `DEFAULT_EXPORT_TARIFFS` / `DEFAULT_IMPORT_TARIFFS` = low_tariffs (:650–651) × `TARIFF_LEVEL_EFFECT_LOW` 0.25: from 1836 every good carries
  a 5–12.5% export tax under mercantilism / protectionism (laws/01_trade_policy.txt) until the AI changes it (00_ai.txt ~1125–1144); revenue is
  the modelled gain.
- `REINVESTMENT_SUBSISTENCE_FRACTION_REDUCTION` 0.5 (:663): owners of subsistence levels (aristocrats) reinvest up to half less — less pool
  inflow in agrarian economies; modelled consumption of a landed class.
- `COUNTRY_GDP_MODIFIER_DIVISOR` 1000 / `_MAX_MULTIPLIER` 200000 (:363–364): minting = 500 + GDP ÷ 1000, capped at £200k for GDP above £200M,
  so the largest economies' minting stops following GDP (known: F296, F299 — 8 mod / 6 vanilla countries over the cap).
- `WORLD_MARKET_GOODS_DEMAND_BUFFER` 10 (:431): phantom world demand of 10 × a good's traded quantity; if it is ever paid for it is money from
  nowhere (the opposite direction to this audit).
- `GOODS_LEADERBOARD_GLOBAL_GDP_SCALING` 1e10 (:409): full prestige scaling at £10bn world GDP, never reached (vanilla 1.15.2 ends at £4.7bn) —
  W7, harmless.
- `BUILDING_WEEKS_BETWEEN_PAY_CHANGES` / `_WHEN_UNPROFITABLE` 0 (:529–530): the comments of :517–518 describe a cooldown that is zero — W7,
  harmless (the 10%-a-week step bounds it).
- `WORLD_MARKET_HUB_SCORE_STICKYNESS` 2.0 (:433; 1.13.11 3.0): hub hysteresis; a stale hub costs states up to 75% of world-market access through
  a distant hub (:444–445). Reduced by Paradox.
- `COLLECTIVIZATION_DEBT_RATIO` 0.5 (:699): borrowing up to half the credit limit to buy existing buildings — political, no new output.
- `NATIONALIZATION_PER_LEVEL_COST` 500 / `PRIVATIZATION_PER_LEVEL_COST` 250 (:687–688): a round trip loses half to the buyers; a transfer.

## Asked for, but not in lines 1–738 (pointers, unaudited)
- Loan interest: `base_values` `country_loan_interest_rate_add = 0.2` (static_modifiers/00_code_static_modifiers.txt:12), × country rank
  (country_ranks: −0.5 … +1.0); interest is paid to the pops whose reserves back the loans (a transfer).
- Investment-pool contribution shares: `state_*_investment_pool_contribution_add` (00_code_static_modifiers.txt:36–40 and on; laws/01_economic_system.txt).
- Tax capacity: NPops `INDIVIDUALS_TAXED_PER_TAX_CAPACITY` (00_defines.txt:1655); `base_values` `state_tax_capacity_add` 100.
- Government and military wage defaults: 00_ai.txt:20–29 (`BASELINE_GOVERNMENT_WAGE_LEVEL` medium, `MILITARY_WAGE_CUT_CREDIT_RATIO` 0.5).
- Government dividends waste: `government_owned_debt` (00_code_static_modifiers.txt, `country_government_dividends_waste_add`).

## Coverage (every group of keys in the slice)
| lines | keys (first … last, count) | what the group does | verdict |
|---|---|---|---|
| 1–7 | START_DATE … MAX_NUMBER_OF_AUTOSAVES (5) | dates, MP lag, object lifetime, autosave ring (1.13.11's SAVE_VERSION dropped) | fine (the harness copies saves as they appear) |
| 9–14 | WORLD_EXTENTS_X … WATERLEVEL (4) | map geometry | fine (graphics) |
| 17–30 | DEFAULT_COUNTRY_TYPE … CAPITAL_NON_INCORPORATED_WEIGHT (11) | country types, formation candidates, capital-move cooldowns, power-effect cap, rank keys, split-state naming, capital weights | fine |
| 31–49 | DEFAULT_SUBSISTENCE_BUILDING … COMPANY_REGIONAL_HEADQUARTER_BUILDING (19) | building-type keys; CONSCRIPTION_CENTER_LEVEL_POPULATION_DIVISOR 1000; COSSACK_HOST_BUILDING new in 1.15 | fine |
| 50–61 | CONSTRUCTION_QUEUE_INCREMENT_SHIFT … MAX_TRADITION_TRAITS_PER_CULTURE (12) | UI increments, stats window, incorporation times 2–25 years, JE update intervals | fine (pacing) |
| 65–73 | GOVERNANCE_PRINCIPLES_GROUP … CHILD_IDEOLOGY (7) | law-group keys, law-set loops, default ideologies | fine |
| 75–90 | MIN_POP_NUMBER_JOIN_OR_LEAVE_IG … MOVEMENT_AGITATOR_STICKYNESS (12) | IG / movement membership churn, identity thresholds, creation and grace | fine (political) |
| 93–114 | MOVEMENT_SUPPORT_*_FRACTION … MOVEMENT_RADICALISM_FROM_BOLSTERING (17) | movement support mix (sums to 1.0), radicalism dynamics | fine (political) |
| 116–129 | MOVEMENT_PRESSURE_IDEOLOGY_FACTOR … IG_INFLUENCING_MOVEMENT_STICKYNESS (6) | ideology picks, IG-movement links | fine |
| 131–162 | IG_MAX_IDEOLOGICAL_DELTA_* … CHANGED_LAW_APPROVAL_MONTHS (27) | civil-war joining deltas, IG approval bounds and sources, mood thresholds | fine (political) |
| 164–181 | GOVERNMENT_RADICAL_PETITION_THRESHOLD … LAW_MIN_SUCCESS_CHANCE (15) | petitions, law enactment speed/chances/cooldown (1.13.11's RULER_IDEOLOGY_EFFECT dropped) | fine (pacing) |
| 183–197 | STATE_BUREAUCRACY_BASE_COST … MARGINAL_IG_STAY_IN_PARTY_POPULATION_THRESHOLD (13) | bureaucracy cost per state / pop, institution minimum cost; powerful / marginal IG hysteresis | fine (costs buy modelled things) |
| 199–212 | MIN_AMENABILITY … DEFAULT_LAW_ACTIVATION_DATE (11) | amenability, party recency, government-reform search sizes | fine (tick cost) |
| 214–237 | CIVIL_WAR_COOLDOWN_MONTHS … CIVIL_WAR_UPRISING_NAVY_TARGET_DELTA_FACTOR (17) | civil-war start and uprising-state selection (1.13.11's EXCESSIVE_ARMY_FRACTION dropped, dead per F241) | fine |
| 239–257 | CIVIL_WAR_UPRISING_STATES_OVERSEAS_* … CIVIL_WAR_STOCKPILE_ARTILLERY_MULTIPLIER (14) | colonial uprisings, rebel army/navy shares, rebel goods injection | fine (goods created, not destroyed) |
| 259–278 | CIVIL_WAR_MAX_PROGRESS_AT_CHECKPOINT … REVOLUTION_WON_LOYAL_IG_RADICALS_REDUCED_PERCENTAGE (18) | civil-war progress, conscription, post-war radical removal | fine (political) |
| 280–293 | IG_SUPPRESSION_COST … DAILY_INSTITUTION_SIZE_CHANGE (11) | authority costs (goods tax 100 AUT), turmoil and obstinance thresholds, institutions | fine (turmoil's effects live in modifiers; a modelled cost of unrest) |
| 295–323 | INITIAL_MOMENTUM_MIN … POLITICAL_LOBBY_BASELINE_DECAY_FACTOR_KEY (22) | elections, parties, reform radicalisation, radicalism/support bands, legitimacy (INCOHERENCE_FACTOR 5 → 2.5 in 1.15) | fine |
| 325–353 | POLITICAL_LOBBY_CREATION_DESIRED_MEMBERS … MIN_DECREE_COST (16) | lobby creation and appeasement, decree-cost floor | fine |
| 357–372 | MIN_CONSTRUCTION_EFFICIENCY … ECONOMY_OF_SCALE_NATIONALIZED_FRACTION_MULT (12) | construction-efficiency floor, setup loops, GDP-scaled minting (cap £200M GDP) and free construction, economy of scale (nationalised penalty off) | fine; minting cap borderline |
| 374–380 | IN_DEFAULT_MINIMUM_PENALTY_SCALE … FIRED_POP_RADICALIZATION_FRACTION (6) | default throughput ramp, bankruptcy penalties, radicals from firing | **flagged (default)**; rest fine |
| 382–391 | NATIONALIZE_BUILDING_* (7) | radicals and relations from nationalisation | fine (political) |
| 393–397 | AUTO_DOWNSIZE_BUILDING_* (5) | downsizing of understaffed buildings / idle trade centres | **flagged** (trade-centre pair dormant, F155) |
| 399–411 | POLLUTION_* … GOODS_LEADERBOARD_PRESTIGE_SCALED (10) | pollution target and spread, goods leaderboard prestige | fine; GDP scaling borderline (W7) |
| 413–427 | MIN_GOODS_PRICE … MINIMUM_GOODS_TRADED_QUANTITY (12) | price band ±75%, max at buy ÷ sell 2; shortage output penalty | fine; shortage borderline |
| 429–455 | WORLD_MARKET_GOODS_DEMAND_BUFFER … NON_TRADE_CENTER_STATE_TRADE_POTENTIAL_UPDATE_FREQUENCY (20) | phantom world demand, world-market hubs (multi-hub, sea basins, cold: new in 1.15; stickiness 3.0 → 2.0) | fine; buffer and stickiness borderline |
| 457–483 | TRADE_CENTER_ADVANTAGE_PRICE_MULTIPLIER … TRADE_ROUTE_PREFERENCE_VARIANCE (19) | trade-centre advantage → price, partner preferences (agreements +4, embargo, distance, tolls), route variance (new) | fine (diplomacy modelled; variance is randomisation) |
| 485–496 | MARKET_SHARE_FROM_GDP … SUBSIDIES_MIN_GAIN (11) | market share, credit limit (reserves + £100k + 0.5 GDP), start gold, wage init, wage step 10%/week, subsidy floor | fine; subsidies borderline |
| 497–502 | DEFAULT_MIN_HIRING_RATE … MINIMUM_EMPLOYEES (6) | hiring rate 1–10%/week, proportionality limit and the new firing tolerance | fine; proportionality borderline |
| 503–515 | BUILDING_WAGES_DIVIDEND_INCOME_FACTOR … BUILDING_FOREIGN_OWNERSHIP_WAGE_FACTOR (13) | wage targets vs pop wealth and SoL (× 0.67, new in 1.15), productivity generosity (same building type, 0.5 → 0.75 in 1.15), layoff line | fine as wage policy (a transfer that buys loyalty); the layoff line is part of flag 1 |
| 516–532 | BUILDING_DEFAULT_MIN_EARNINGS_TO_HIRE_EMPLOYEES … MIN_JOB_ATTRACTIVENESS (17) | earnings floor, profit-margin targets (normal / ownership 0.5/0.3 / subsistence 0.7/0.5), raise-wages staffing cap, pay cooldowns (0), job-switch raise | **flagged ×3** (hire target, staffing cap, MIN_RAISE_TO_HIRE); cooldowns borderline |
| 533–553 | BASE_RESOURCE_DISCOVER_CHANCE … BUILDING_TIMED_MODIFIER_WEEKS (21) | discovery / depletion, QoL bounds, wage-rate init / floor / cap, credit health, gold-reserve cap, retooling (0 weeks; `pm_retooling` is empty: inert) | fine; gold cap borderline |
| 555–570 | BUILDING_PAUSE_HIRES_CASH_RESERVES_THRESHOLD … EARNINGS_ABSOLUTE_LOW_THRESHOLD (12) | low-profit hiring with reserves (1.13.11's dead BUILDING_MAX_PROFIT_TO_PAUSE_HIRES dropped), UI icons, productivity classes | fine; reserves rule borderline |
| 572–605 | SLAVE_BASKET_* … SLAVE_TRADE_MIN_MARKET_ACCESS (31) | slave upkeep, colonial and debt slavery, slave trade | fine (law flavour) |
| 607–628 | BUILDING_FAILED_HIRE_COOLDOWN_WEEKS_WITHOUT_WAGE_RAISE … EMPLOYMENT_DIVIDEND_ESTIMATE_MULT (16) | hiring cooldowns, layoff step 5% (comment's 0.15 is an example), cash-reserve deposit and fill, high-reserves rule, dividend overestimate | dividend multiplier **flagged** (with MIN_RAISE_TO_HIRE); reserves borderline |
| 630–648 | GOODS_DEFAULT_TRADE_QUANTITY … SUPPLY_NETWORK_SHORTAGE_PENALTY_MAX (15) | default traded quantity, pops per profession, colony port, merchant-marine cost, supply-network shortage | fine |
| 650–663 | DEFAULT_EXPORT_TARIFFS … REINVESTMENT_SUBSISTENCE_FRACTION_REDUCTION (11) | default tariff levels, tariff / subvention fractions, cooldowns, reinvestment cut for subsistence owners | fine; default tariffs and reinvestment borderline |
| 665–703 | COMPANY_OVER_LIMIT_BONUS_PENALTY_MIN … COMPANY_CHARTER_AUTHORITY_COST (37) | company productivity classes and prosperity (size + productivity + popularity, 100/75 hysteresis), (de)nationalisation costs, HQs, bureaucracy per government level, collectivisation budget | fine; collectivisation and round-trip cost borderline |
| 705–718 | HARVEST_CONDITION_MIN_INTENSITY … PRESTIGE_GOODS_INPUT_THROUGHPUT_BONUS (9) | harvest intensity (text only), monopoly cooldowns and count, MONOPOLY_PRICE_IMPACT, privatisation discounts, prestige-goods throughput (keyed on base value, a bonus) | MONOPOLY_PRICE_IMPACT **flagged** (mod overrides the threshold); rest fine (1.13.11's dead WORLD_MARKET_MONOPOLY_MIN_SHARE dropped) |
| 720–736 | TOLL_RATE_NO_TOLLS … COSSACK_HOST_RECENT_REMOVAL_YEARS (16) | strait tolls 0–20% (× 2 with both shores), strait cooldowns, piracy, Cossack hosts (new in 1.15) | fine (modelled; 1.13.11's STRAIT_FULL_CONTROL_TRADE_IMPORTANCE_MULT dropped) |
