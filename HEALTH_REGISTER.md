# The build-health register (goal tier 3)

Ruled 2026-12-07 as **BALANCE_FRAMEWORK §10.145**. Tier 3 watches things the mod is not about — the army and the navy, every good, every
building type, population, money, the map, technology — so that a severe break is named in the first report that can see it (the 1.2 books'
shipyards and supply ships took weeks to find: F315, F318, F325). It is **silent unless violated**: a clean batch shows one line, "Tier 3: no
violation in N metrics"; a violated metric shows its own numbers and nothing else.

**The reader:** `tools/testbed/ledger/health.mjs` (the table `METRICS` in it is this register's code side — change both together).

```
node tools/testbed/ledger/health.mjs --arm <label>=<group>[:<setup>] [--arm …] [--ref <group>] [--all] [--holdout] [--only H03,H10] [--json out.json]
```
`<group>` is a session, a comma list of sessions, or `<session>/runNNN_<setup>` folders, usable runs only (`lib_runs.usableRuns`). `--ref`
defaults to `VANILLA_REF`. `--all` prints every check's numbers (calibration); `--holdout` plays each reference run as a one-run arm against
the others (the false-alarm test, to be re-run after every change to a rule). Profiles are cached in `tools/testbed/ledger/out_health/cache`
(gitignored), and a pre-v22 run's 1936 army and navy come from its kept final save, summarised once into the same cache (`--no-melt` skips it).

**When it is read:** in the first-run report of every batch (TESTBED_OPERATIONS §8), so a break is seen after one century rather than after a
whole batch, and in the ledger as one line, its violations listed under it. Not in any loss.

**The reference** (§10.145 item 3): vanilla on the current game version. Since 2026-12-08 `VANILLA_REF` = vanilla 1.15.3's eight centuries
(`20261207_120618_g1153-vanilla8`, F330). Read against vanilla 1.15.2's eight, which stood in until then, they raise no violation in 31
metrics, and neither did F325's and F327's two earlier 1.15.3 runs (F328).

**The hold-out on the new reference (2026-12-08, F330).** Under the rules as they stood, it raised 9 false alarms in 6 of the 8 one-run
arms:
- 8 were seed scatter beyond rules set on 1.15.2's runs: luxury furniture, tea, maize farms, rubber plantations, warships' hit points,
  private construction (1886) and literacy (1886).
- 1 was H23's weekly-logged Gwalior secession.

The user ruled two changes the same day:
- **Five rules widened:** H10 and H11 ⅓–3 → ¼–4; H03 0.7 → 0.65; H17 and H22 two consecutive readings.
- **An exclusion:** user-sanctioned exclusions are allowed, and the Gwalior episode is counted as one (X1 below). The ruling: *"Count
  secessions and civil wars once per country per episode"*: *"No. However, allow user-sanctioned exclusions in extraordinary circumstances,
  and exclude this Gwalior episode"*.

**The hold-out now:**
- 1.15.3's eight raise 1 false alarm in 8 (H11 rubber plantations, 0.19× in 1896–1906); 1.15.2's eight raise none. The bar holds.
- F328's back-test arms still name the navy:
  - `1.2.d5.1` and `1.2.d3` against 1.15.2: warships' hit points, no dreadnought, steamers, naval logistics, synthetics, porcelain, and
    `1.2.d5.1`'s railways;
  - `1.2.d5.2` against 1.15.3: supply ships, steamers, naval logistics, railways, synthetics;
  - mod 1.1.3: the military technology gap.
- No longer named:
  - `1.2.d3`'s electrics: 0.25× in 1926 alone, where two decades are needed;
  - `1.2.d5.2`'s transportation: 0.28–0.31×;
  - rubber output: 0.33–0.39×.

**Why its rules differ by metric** (§10.145 item 2): what a break looks like differs. A class of ship can vanish (absence); a good can be made
at a sixth of vanilla's rate for decades (a ratio held over consecutive readings); a world total that vanilla holds within a few percent moves
in a narrow band, while an event count needs a floor. The bands below are Claude's calibration on vanilla 1.15.2's spread and the 1.2 books
(F328), recorded as a proposal until the user reviews them.

## The rule kinds

| kind | violated when |
|---|---|
| **ratio** | the arm's median ÷ the reference median is outside the band, AND (where `sep`) every arm run lies beyond the reference's whole range on that side, at the number of CONSECUTIVE reading years the metric names. A floor or a share makes an item immaterial below it |
| **diff** | the same, on the difference arm − reference in the metric's own unit (percentage points, SoL points) |
| **absent** | present in EVERY reference run and in at most a quarter of the arm's runs. A one-run arm is judged only where the metric sets a minimum count every reference run reaches (`n1min`): a single seed lacking a country or a technology that seven of eight vanilla runs have is noise |
| **excess** | an event count: the arm's median above both a multiple of the reference median and the reference maximum, by at least a floor |
| **zero** | must be 0 in every run |

## The metrics

Readings: "decades" = 1846, 1856 … 1936 (the first summary of each year). Top 5 / top 10 = the countries largest by GDP in that summary
(main records), whoever they are.

| id | metric | measure | years | rule | status |
|---|---|---|---|---|---|
| **H01** | battalions, world | Σ combat units (summary v22 `military`) | decades (v22 runs; an older run 1936 alone, from its kept save) | ratio 0.5–2, sep, 2 consecutive (1 where only 1936 exists) | built |
| **H02** | battalions, the top 5 by GDP | Σ over the top 5 | decades (v22 runs; an older run 1936 alone, from its kept save) | ratio 0.5–2, sep, 2 consecutive | built |
| **H03** | warships, world | Σ hit points of the ships in owned fleets (hit points weigh a dreadnought above a frigate; the ownerless supply pool left out) | decades (v22 runs; an older run 1936 alone, from its kept save) | ratio **0.65**–1.5, sep, 2 consecutive (0.7 until 2026-12-08) | built |
| **H04** | warships, the top 5 by GDP | the same over the top 5 | decades (v22 runs; an older run 1936 alone, from its kept save) | ratio 0.6–1.7, sep, 2 consecutive | built |
| **H05** | unit types and ship classes in service | per type, world count | 1906 (v22 runs), 1936 | absent (vanilla median ≥ 5; one-run arm: every vanilla run ≥ 10) | built |
| **H07** | warships very obsolete, the top 5 by GDP | the share of their warships (transports left out) whose type is very obsolete by its owner's own technologies, vanilla's rule read from `common/ship_types` (an iron frigate once its owner holds pre-dreadnought technology), pp; H03 and H04 see a weak navy, this an aged one (the user, 2026-12-24) | 1886–1936 decades (v22 runs) | diff ≤ +10 pp, sep, 2 consecutive | built 2026-12-24, a proposal; hold-out 1 false alarm in 8; 1.2.d16 (n = 6) silent, 1.2.d18 run 1 trips in 1916 and 1926 |
| **H06** | supply ships available, world | Σ the countries' available pools (summary v21; a kept save before) | decades (v21 runs; else 1936) | ratio 0.5–2, sep, 2 consecutive | built; `supply_ships.mjs` reads the tracked countries |
| **H10** | world output of each good | `top_producers.<good>.world` × base price | decades | ratio **1/4–4**, sep, 2 consecutive readings (1/3–3 until 2026-12-08); a good under 0.5% of vanilla's output value is immaterial | built |
| **H11** | world levels of each building type | levels, a tiered industry's rungs as ONE industry (a craft level 0.1, its workforce share), company headquarters left out | decades | ratio **1/4–4**, sep, 2 consecutive, vanilla median ≥ 50 levels (1/3–3 until 2026-12-08); **0.5–2** for shipyards, naval logistics (a symptom of what is built by choice, never a cause: §10.147 item 6), naval administration, ports, railways, construction, barracks, conscription, administration, universities | built; synthetics accepted at 0.01× (A5, replacing R3's re-reference) |
| **H12** | sector shares of value added, world | goods producers' value added at market prices (`goods_sales − goods_cost`), by sector: agriculture, extraction, manufacturing, infrastructure, urban and services, subsistence | 1886, 1936 | diff ±10 pp, sep | built |
| **H13** | the same, the top 10 by GDP | | 1886, 1936 | diff ±12 pp, sep | built |
| **H14** | infrastructure shortfall, world | Σ max(0, usage − infrastructure) ÷ Σ usage over the states | 1866–1936 decades | diff above +10 pp, sep, 2 consecutive | built |
| **H16** | electricity output, the top 5 by GDP | Σ the top 5's `goods_out.electricity` (the world's is in H10) | 1936 | ratio 0.2–5, sep, vanilla median ≥ 500 (vanilla's own top 5 spread tenfold by seed: 137–3,109 in 1916, so earlier decades are not read) | built |
| **H17** | private construction | the private queues' share of the world's construction speed, pp | 1886, 1906, 1936 | diff ±20 pp, sep, **2 consecutive** (1 until 2026-12-08) | built |
| **H15** | companies, world | count | 1886, 1936 | ratio 0.5–2, sep | built |
| **H20** | world population | `world.population` | 1886, 1936 | ratio 0.93–1.07, sep | built |
| **H21** | standard of living, world | population-weighted mean of `avg_sol` | 1886, 1936 | diff ±2, sep | built |
| **H22** | literacy, world | population-weighted mean, pp | 1886, 1936 | diff ±8 pp, sep, **2 consecutive** (both readings; 1 until 2026-12-08) | built |
| **H23** | civil wars won and secessions | telemetry events per run | the century | excess × 2, floor 10; user-sanctioned exclusions applied (below) | built |
| **H30** | bankruptcies | telemetry BANKRUPTCY events per run, a chain under 13 months one episode (TESTBED_METRICS §1) | the century | excess × 2, floor 10 | built |
| **H31** | countries at their credit limit | share of world GDP in countries whose debt is ≥ 90% of their credit | 1856–1936 decades | diff above +10 pp, sep, 2 consecutive | built |
| **H32** | building subsidies | Σ subsidies ÷ Σ government expense, world, pp | 1886, 1906, 1936 | diff ±10 pp, sep | built |
| **H40** | countries, total | main records, not decentralized. The map is read by aggregates, never by whether one country exists (the user, 2026-12-22, §10.170) | 1886, 1936 | ratio 0.8–1.25, sep | built |
| **H47** | independent countries, total | main records without an overlord, not decentralized | 1886, 1936 | ratio 0.6–1.6, sep | built 2026-12-22 (§10.170; the band a proposal) |
| **H48** | subjects' share of world GDP | 100 − the independent countries' share of the displayed GDP, pp | 1886, 1936 | diff ±15 pp, sep, both years | built 2026-12-22 (§10.170; the band a proposal: vanilla's eight runs spread 14–41% in 1886 and 10–34% in 1936) |
| **H41** | colonisation pace | states owned by decentralized nations | 1876, 1896 | ratio 0.5–2, sep | built |
| **H42** | the great powers of 1836 | Great Britain, France, Russia, Austria, and Prussia or its successor (NGF, Germany) exist as main records. Until 2026-12-22: every country of ≥ 0.5% of world GDP in vanilla (§10.170: no single country is likely to exist in 1936) | 1886, 1936 | absent (judged where every vanilla run has it: Austria is not in 1936) | built |
| **H45** | unrecognized countries that survive | countries unrecognized in the run's first summary (subjects included) that exist in 1936 as independent main records, recognized since or not; Chinese ones (a Han or Manchu primary culture) left out | 1936 | ratio 0.5–2, sep | built 2026-12-20 (§10.168; the band a proposal); n/a for a run without a summary of 1836–38 |
| **H46** | their combined share of world GDP | the displayed GDP of H45's countries ÷ the world's, % (in £ until 2026-12-22) | 1886, 1936 | ratio ⅓–3, sep, both years (vanilla's eight runs spread 5–19% and 2–8%) | built 2026-12-20, a share since §10.170; the band a proposal |
| **H44** | unifications formed | the share of the arm's runs in which Germany, Italy and Scandinavia each exist at any decade reading | the century | under half of the runs for Germany and Italy, under one in ten for Scandinavia; arms of four runs or more | rebuilt 2026-12-22 (§10.170: "not mandating them, but if they form in less than half of runs, that's weird"; Scandinavia's line and the four runs are Claude's). Not read against vanilla, which forms them in 5, 3 and 4 of its 8 runs |
| **H43** | wars | telemetry WARSTART events per run | the century | ratio 0.5–2, sep | built |
| **H50** | technologies reached | per technology, held by anyone in 1936 | 1936 | absent | built; mass propaganda and antibiotics ignored (R1, R2) |
| **H60** | error-log classes | a class present in every arm run and in no vanilla run of the same game version (CLAUDE.md §2.12) | the run | a class in every arm run (≥ 20 lines each) and in no vanilla run, or ≥ 10 × vanilla's median at ≥ 1,000 lines; arms of two runs or more only (a single seed carries classes of its own — the first-run smoke check reads one run by hand); never across game versions | built (`errorClasses()`, error_classes.mjs's class rule) |
| **H61** | crash resumes | `meta.json` resumes per run | the run | excess × 2, floor 2 | built |
| **H62** | live pop objects | `world.pop_objects_live` (the tick's scale) | 1936 | ratio above 1.15, sep | built |
| **H63** | dam slots | built + queued dam levels against the state's slots | every year | zero breaches, config arms | built (runs `dam_slots.mjs` per session) |

**Still to add:** a second reference for metrics the mod moves on purpose — the previous measured canon, which would name the book that
broke something (proposed, not ruled).

## What a violation demands (§10.146)

A violation is material by construction (each rule pairs a size floor with "every arm run outside the reference's whole range", the
register's form of "beyond about 3σ"), so it demands one of three recorded outcomes: **fix** it; **re-reference** it (the user is
indifferent: the mod's value is as acceptable as vanilla's, whatever moved it; the mod's own distribution becomes the metric's reference,
said in its row above); or **accept it at a recorded size** (the deviation is undesirable but too minor to act on, or cannot be
re-referenced). An accepted item keeps vanilla as its reference, is listed below with its size, reason and date, and trips again if it
grows past that size (`health.mjs` applies it since 2026-12-20: outcome `accept` with its `ratio`, in the same file as the rulings on items). Re-reference and accept differ by the user's attitude, not by the deviation's cause (§10.146 item 6).

| metric — item | accepted size | reason | ruled |
|---|---|---|---|
| A1: H15 — companies, world, 1886 | 0.40× of vanilla's | 77.5 against 176 on `1.2.d13` (0.44×), 0.42× on `1.2.d12`. The leaders have vanilla's number; the missing ones are generic companies of small economies (F360 §5) | 2026-12-20, the user: "accept" (§10.168) |
| A2: H10 — fertilizer, world output | 0.12× of vanilla's | 0.13–0.23× from 1886 on `1.2.d15`. No significant harm to the farms: at most 0.2% of world GDP, grain at vanilla's price (F366) | 2026-12-22, the user: "if no significant impact on agriculture or mining, we'll just accept without fixing now" (§10.170) |
| A3: H11 — fertilizer plants, world levels | 0.10× of vanilla's | 0.10–0.19× from 1886 on `1.2.d15`: the plants behind A2 (F366) | as A2 |
| A4: H11 — explosives plants, world levels | 0.20× of vanilla's | 0.23–0.24× in 1926–1936 on `1.2.d15`; the mines run the explosives methods as often as vanilla's (F366) | as A2 |
| A5: H11 — synthetics plants, world levels | 0.01× of vanilla's | 0.01–0.07× in 1926–1936 on `1.2.d16` and `1.2.d18` (`1.2.d18` run 2: 0 levels in 1926, 3 in 1936 against vanilla's 259). The recipe's fertilizer, 36 a level under the 1.2 input lift, sells at about 1.4× base (A2), so the plant's goods margin turns negative when dye sells near 30, as in run 2. Dye stays plentiful from plantations and does not trip H10. Replaces R3 | 2026-12-24, the user: "Accept synthetics' small size at its recorded level" |
| A6: H05 — troop ships in service, world | 0 (vanilla's median 245 in 1906, 384 in 1936) | Kuromi's AI stops building them by design; its warships carry the troops (F376). Zero cannot grow worse, so the file says `ignore` | 2026-12-25, the user: "Yes on all" (§10.177) |
| A7: H44 — Italy formed | 30% of the runs (the line: half) | 3 of 9 runs on `1.2.d18`; vanilla 1.15.3 forms it in 3 of 8 (F376). `ratio` is the share of the runs here | as A6 |

## Rulings on items (user-ruled)

A tripped item the user ruled on (§10.146 items 6 and 8). An item ruled **ignore** is not read; an item **re-referenced** is judged
against the runs its ruling names instead of vanilla. Both live in `tools/testbed/ledger/health_item_rulings.json`. `health.mjs` applies them
to arm readings only, never to the hold-out. It throws on an entry without a `ruled` line or one that matches no item, and prints every
ruling it applies. An item ruled **fix** or left pending stays a violation until the fix lands.

| id | metric — item | ruling | reason | ruled |
|---|---|---|---|---|
| R1 | H50 — mass_propaganda | ignore | tech era 5, held by nobody by 1936 in `1.2.d6`; tech era 5 arrives around and after 1936 by design (F331 D4) | 2026-12-08, the user |
| R2 | H50 — antibiotics | ignore | as R1 (F331 D4) | 2026-12-08, the user |
| R3 | H11 — industry:synthetics | **superseded 2026-12-24 by A5** (accepted at a recorded size). Was: re-reference: `1.2.d6`'s three runs | 0.21–0.23× of vanilla's levels from 1926 while dye, silk and rubber output do not trip (F331 D6) | 2026-12-08, the user |
| — | H05, H50 — tech-era-5 military equipment and technologies | **closed 2026-12-20 (§10.168):** the boost is dropped, the lag went with the tech rework; neither metric trips on `1.2.d11`–`1.2.d13`. Was: fix, planned: the military-tree boost (§10.142) | the armies and navies of 1936 a generation behind vanilla's (F331 D3); trench infantry (H05, absent at n = 6) joins it (F332) | 2026-12-08, the user; trench infantry 2026-12-09 |
| — | H50 — mass_surveillance | fix, later: its research mark recalibrated (BACKLOG C) | held by nobody at n = 6; its entry completes one or two stages for the USA, Britain and Russia in 1931–1935, on track but late (F332) | 2026-12-09, the user |
| R4 | H11 — building_railway | re-reference: the canon `1.2.d6`'s seven runs | 0.37–0.41× of vanilla's levels in the canon and every automation arm; the mod's buildings buy 0.13–0.20× of vanilla's transportation, so railways are demand-bound, and cheaper transport methods cancel their own demand (F331 D5, F340 and its addendum). Part of the mod's poorer, less-automated world | 2026-12-12, the user: "Accept fewer railways as part of the mod's poorer, less-automated world. This." |
| R5 | H13 — manufacturing | re-reference: `1.2.d13`'s four runs | 46.4% of the ten largest economies' value added in 1936 against vanilla's 33.9%: richer, more industrial leaders are what the tiers are for (F361 §6) | 2026-12-20, the user: "re-reference" (§10.168) |
| R6 | H11 — building_cossack_host | re-reference in principle: `1.2.d18`'s own runs for now (the n4 and plus6 sessions), to be widened and the item assessed once much more data is collected | the hosts cannot be built, downsized or change owner; they go only when the owner disbands them (the AI scores 10 a state once incorporated; an East Slavic country halves it and quarters it again under a monarchy or the internal colonisation law, the halving skipped under a council republic; vanilla's text, Kuromi 8.1's identical) or when a revolt takes their state. On `1.2.d18` they vanish in three runs of nine: n4 run 4 (a republic in 1897, internal colonisation dropped in 1902: 170 → 46 by 1916), plus6 run 3 (a council republic in 1919: 212 → 0 over 1919–22), plus6 run 5 (a Russian Peasant Republic wins a civil war in 1887: 6 left by 1892). Vanilla 1.15.3's Russia keeps internal colonisation in all eight runs, its hosts ending at 125–401 | 2026-12-25, the user: "re-reference in principle (although actual assessment probably needs to be deferred until much more data is collected)" |

## Exclusions (user-sanctioned)

The user, 2026-12-08: exclusions are allowed **in extraordinary circumstances, each sanctioned by the user**. They live in
`tools/testbed/ledger/health_exclusions.json`, one entry per episode. `health.mjs` applies an entry only if it carries a `ruled` line,
throws on an entry that matches nothing, and prints every exclusion it applies. Today only telemetry events can be excluded: counted as one
event (`one`) or dropped (`none`).

| id | run | what | treated as | reason | ruled |
|---|---|---|---|---|---|
| X1 | `20261207_120618_g1153-vanilla8/run003_vanilla` | `SECESSION` of Gwalior, 1892-11-03 … 1915-04-05: 1,170 lines, one a week | one event (H23) | no other run of vanilla 1.15.2 or 1.15.3 repeats one country's secession more than 21 times (F330) | 2026-12-08, the user; counted as one by Claude's choice, which the ruling left open |
| X2 | `20261210_110834_g1153-automation-r1/run001_au75` | `SECESSION` of Yogyakarta, 1925-02-19 … 1935-12-28: 567 lines, one a week | one event (H23: 1,000 → 434 civil wars and secessions, vanilla 244–429) | the same weekly repeat as X1 | 2026-12-10, the user: *"Count Yogyakarta's secession as one event, like Gwalior"* |
| X3 | `20261209_111350_g1153-1.2.d6-keep1/run001_d6` (the canon) | `SECESSION` of Mysore, 1926-04-22 … 1935-12-28: 506 lines, one a week. Its two single secessions of 1891-09-30 and 1913-09-08 are events of their own and stay | one event (H23's input: 593 → 88 `SECESSION` lines) | the same weekly repeat as X1 | 2026-12-11, the user: *"Yes, count Mysore's secession as one event too"* |
| X4 | `20261210_110834_g1153-automation-r1/run011_au50` | `SECESSION` of Bahrain, 1849-01-14 … 1856-11-18: 410 lines, one a week | one event (H23: 782 → 373 civil wars and secessions, vanilla 244–429) | the same weekly repeat as X1 | 2026-12-12, the user: *"Yes, count Bahrain's secession as one event too"* |
| X5 | `20261224_090941_g1153-1.2.d18-n4/run004_d18` | `SECESSION` of Haiti, 1906-01-27 … 1935-12-28: 1,561 lines, one a week | one event (H23: 1,964 → 404 civil wars and secessions, vanilla 244–429) | the same weekly repeat as X1 | 2026-12-24, the user: *"Yes, count Haiti's secession as one event"* |
| X6 | `20261224_203141_g1153-1.2.d18-plus6/run002_d18` | `SECESSION` of Bolivia, 1884-08-05 … 1892-02-24: 395 lines, one a week | one event (H23: 790 → 396 civil wars and secessions, vanilla 244–429) | the same weekly repeat as X1 | 2026-12-25, the user: *"Yes, count all three secessions as one event each"* |
| X7 | `20261224_203141_g1153-1.2.d18-plus6/run003_d18` | `SECESSION` of Bavaria, 1895-05-02 … 1920-11-24: 1,334 lines, one a week | one event (with X8, H23: 2,021 → 389, vanilla 244–429) | the same weekly repeat as X1 | 2026-12-25, the user: *"Yes, count all three secessions as one event each"* |
| X8 | `20261224_203141_g1153-1.2.d18-plus6/run003_d18` | `SECESSION` of Ashanti, 1916-05-09 … 1922-02-01: 300 lines, one a week | one event (with X7) | the same weekly repeat as X1 | 2026-12-25, the user: *"Yes, count all three secessions as one event each"* |

## Changing a rule

A rule changes with a reason in data. Re-run `--holdout` (the bar today, 35 metrics since 2026-12-22, §10.170: one false alarm in eight one-run arms over every metric, H11's rubber plantations. H46 and H48 raised one each at one reading year and need both) and the
back-test arms of F328, and record the change here and in the finding that motivated it. A metric the user rules to a mod reference, or to an
expected divergence from vanilla, says so in its row.
