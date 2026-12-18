# GLOSSARY — the internal terminology, in one place

**Why it exists** (user, 2026-09-19, after asking for hard bounds on "H" and meaning the world product): *"I got confused, which is mostly on me,
but we probably need an internal terminology cheat sheet."* So: one letter, one meaning, and where each is defined and computed.

⚠ **Rule 1 — a bare letter is only allowed if it is on this page.** If a new quantity needs a name, it goes here in the same pass.
⚠ **Rule 2 — where a letter and a phrase compete, the PHRASE wins in prose.** "world product" and "the pool's hoard" are always clearer than
"GDP" and "H"; the letters exist for tables and code, not for sentences.

---

## 1. THE MEASURED QUANTITIES (the criteria register, `tools/testbed/ledger/criteria.mjs`, BALANCE_FRAMEWORK §10.83; since 2026-11-21 the §10.120 / §10.123 form)

| name | what it is | notes |
|---|---|---|
| **world GDP** / **the world product** | the combined GDP of **all countries** | ⭐ NO LETTER, deliberately — "GDP" is good enough and "W" is taken. In code `gdpW`. The register's priority-1 metric |
| **pool GDP** | the same, summed over the SHORTLIST POOL only | `gdpP`. ⚠ it is TOTAL pool GDP; the per-capita reading is printed beside it and is a different number |
| **W** | **productive workers per capita** = (salaried − government − military) ÷ Σ strata population | the depeasantation axis. NOT "workers", NOT "workforce". From game 1.15 a Cossack Host's workforce is not productive (BALANCE_FRAMEWORK §10.112) |
| **U\*** | **total unemployment INCLUDING peasants** = (unemployed + peasants) ÷ (salaried + unemployed + peasants) | from game 1.15 a Cossack Host's workforce counts with the peasants (§10.112). The star is part of the name: plain "U" would read as the strict figure, which is a different number (world 16.3% against U\* 41.7% in vanilla) |
| **H** | the **investment-pool hoard ÷ GDP** | a stock over a flow. ⚠ vanilla's own H spans 0.56–1.93× between seeds, so it is *"hardly comparable with vanilla"* (user, 2026-09-19) and carries no vanilla-derived bound |
| **the hoard above half GDP** | Σ over the shortlist's countries of max(0, investment pool − 0.5 × GDP) ÷ the shortlist's GDP, at the end state | a loss term since 2026-11-20 (BALANCE_FRAMEWORK §10.123), aim 0, beside the count of members above 0.5. Zero exactly when no country of the shortlist holds a pool above half its GDP; it grows with how far over and how big. NO LETTER |
| **Y** | **GDP ÷ productive worker** | so that `W × Y` = GDP per capita. The productivity axis |
| **T0 … T3** | **workers in the tiered industries' tier-0 … tier-3 rungs** = Σ staffed levels × per-level employment × workforce_mult | keyed by the rung's TIER, from the run's own config. An industry starting at t2 contributes nothing to T0. Manufacturing only: never the deposit rungs, no agriculture (§10.123) |
| **PI** | the **building-input price index**: steel / tools / engines / fertilizer / explosives / dye / paper, median over the scoped markets of price ÷ base, ÷ vanilla's | falling = the design working |
| **PP** | the **pop-goods price index IN WAGE UNITS**: groceries / clothes / furniture / glass / fine art / automobiles / telephones / radios, ÷ the owner's base wage, ÷ vanilla's | wage units because pop goods stay near base in pounds (F97) |
| **industry-price fall** | the register's price term since 2026-11-22 (BALANCE_FRAMEWORK §10.128): the run's own aggregate of scalable industry output (thirteen goods, price ÷ base, the geometric mean over a class's goods in a market, the median over the eight instrumented markets; `ledger/lib_prices.mjs`) in 1935 ÷ the same in 1900; aim 0.75 or under | an aim of the mod's own, never read against vanilla; PI and PP are minor readings since |
| **PM** | the **war-goods** index (small arms / artillery / ammunition) | read only — the army's demand is exogenous |
| **the loss**, **L** | the register's single objective, Σ w · d over the terms above | §10.83.5/.7; for the mod 1.2 calibration §10.123 (CLAUDE.md §3.2). Lower is better |
| **σ** | the spread a distance is measured in | FIXED CONSTANTS since 2026-09-18: the pooled WITHIN-CONFIG spread over the 2026-09-13→18 runs, not vanilla's seed spread. For the mod 1.2 calibration (§10.123): the standard deviation over mod 1.1.1's 15 runs on game 1.15.1 |

## 2. THE SCOPES — who is being counted

| name | who |
|---|---|
| **the world** | every country in the save |
| **the SHORTLIST POOL** (usually just "the pool", or "the shortlist") | **GBR · USA · FRA · NET · BEL · UNL · PRU · NGF · GER**, summed and read as ONE economy. Ratios internal to it survive territory moving between members. **UNL** = the United Netherlands, which REPLACES NET and BEL where it forms (2 of the 16 vanilla seeds, from 1876) |
| **the MAJORS** | the same nine. "Majors" is *not* a prestige rank and never means RUS / CHI / TUR / SPA, however successful a seed makes them |
| **MEMBER** (per-country lines) | GBR · USA · FRA · GER · NET · BEL · UNL, where GER = GER, else NGF, else PRU — the German state through its three names. UNL gets its OWN row rather than resolving into NET and BEL, so it is never counted twice |
| **the scoped markets** | the markets the price indices are read in: the ARM's markets **intersected with** VANILLA's, printed with the index. Vanilla carries British · American · French · Dutch today, so that is the basis; an arm instrumented since 2026-09-20 also has German and Belgian prices, and they enter the day a vanilla baseline carries them |
| **the instrumented markets** | whatever a schedule's telemetry tag list names. **ELEVEN since 2026-09-20**: GBR · FRA · USA · PRU · NGF · GER · NET · BEL · UNL · RUS · JAP. Older sessions carry **the seven** (British · American · French · Prussian · Russian · Japanese · Dutch) and so hold no German prices after 1870 and no Belgian ever. ⚠ A market is named for its LEADER's adjective, so the German one reads Prussian → North German → German and the United Netherlands' is still "Dutch Market" — a market NAME does not identify its leader |

## 3. TIME

| name | what |
|---|---|
| **the end state** | the **1932–1936 mean** of the yearly save summaries (the 1935 point is printed beside it, never used alone) |
| **the anchor** / **the 1836 anchor** | the 1836 start, and the 1836–1845 window the hard anchor line reads |
| **a dump date** | one of the 12 dates telemetry writes a market snapshot at (1836.2.1, 1840, 1850 … 1935) |
| **the window** | whatever `--end` names; by default the end state |

## 4. STATISTICS — the two that caused trouble

- ⭐⭐ **"CI" IN THIS PROJECT MEANS THE PERCENTILE INTERVAL OF VANILLA'S SEEDS, NOT THE CONFIDENCE INTERVAL OF A MEAN.** "vanilla's 90% CI"
  is `p5 … p95` over the vanilla reference runs (`lib_runs.VANILLA_REF`, n=24 today; the older readings used the summer n=16); "95% CI" is
  `p2.5 … p97.5`. The interval of the *mean* would be ~4× narrower and is never what is meant.
- **AIM / THE BARRIER** (since 2026-11-17, BALANCE_FRAMEWORK §10.120; CLAUDE.md §3.2) — an AIM is what the iteration is trying to reach, and
  every aim is soft: one missed by a lot is as bad as it gets. The important aims are levels of the mod's own; of the ratios to vanilla only world
  GDP is an important one. **The barrier** is the one line about validity, not severity: the investment loop broke (a shortlist member of at least
  2% of world GDP whose pool ÷ GDP averages 1 or more over ten consecutive years). A run **past the barrier** reports that line and nothing else,
  and ends its book in the 2+1 test. ⚠ Before that date: an AIM, a SOFT boundary (unacceptable, the run read in full) and HARD boundaries (the run
  recorded only **broken by stall** or **broken by runoff**), which `criteria.mjs` printed until 2026-11-21; it reads the barrier and
  the §10.123 loss since.
- **intact** — a run that is not past the barrier (before 2026-11-17: one that broke no hard line). **the consensus** — what a config is read as: the median of the intact runs (with three, the two
  closest on world GDP). **divergent** — a pair too far apart under F114's bands to have a consensus; it owes a third run.
- **directional** — the standing ruling (§10.83.7): no two-book loss gap in this family is statistically real at n=2–3, so a lever is read for its
  DIRECTION, weighted by whether its mechanism is understood, and a pooled reading across a whole axis outranks any single pair.

## 5. THE LADDER AND THE BOOK (config design)

| name | what |
|---|---|
| ⭐⭐ **tier**, **t0 … t3** | the **TIER of a RUNG**, 0–3 (0–5 on the retired six-rung book): t0 the remnants of the XVIII century, t1 the state of the art of the 1830s, t3 of the 1930s (§10.162; the anchor years 1836 / 1875 / 1905 / 1940 are withdrawn) — the rung's place on the ladder and the key to every multiplier. The in-game name says it: "Tier 2. Electrics Industries (Telephones)". ⚠ In config and code it is still the field **`era`** (`era_game_era`, `era_anchor_years`, `_ab.keyed_by: 'era'`, `lint_tier_eras.mjs`, `ERA_*` variables, book names like `e1a12-artmerge`) — identifiers were not renamed |
| ⭐ **tech era 1 … 5**, **game era** (synonyms) | the **MECHANICAL era of a TECHNOLOGY** (the tech tree's Era I–V) — the era base cost and the ahead-of-time penalty. Mapped from tiers by `era_game_era` = [1, 3, 4, 5]. Never a bare "era N" where it could be read as a tier |
| ⭐ **THE RENAME (user-ruled 2026-10-21, POLISH_1_0.md Q8)** | until 2026-10-21 the docs called a rung's tier its "**narrative era**" or "**era**" and wrote **e0 … e3**; every MD was rewritten to "tier" / t0 … t3 the same night, dated records included (the user: *"every MD, dated records included; config and tool names stay era"*). QUOTATIONS were left verbatim, so a user ruling or an old in-game name may still say "era" or "Era N" for a tier. Before 2026-09-13 some text used "Tier N" / "TN" for a 1-based POSITION in an industry's ladder; the rename turned those into "rung N" / "the Nth rung". Vanilla's STARTING-TECHNOLOGY tiers (`effect_starting_technology_tier_N`, "tier-1/2 countries") are unrelated and are written "starting-tech tier N" |
| **rung** | one tiered building of one industry — the thing a tier labels |
| **drive** | what runs the engines of an engine-using step, and the method that carries it: steam (engines + coal) or diesel (engines + oil). Drives are a succession, never a choice of fuel: irrigation runs on steam, then on the diesel step, which takes fewer engines and less fuel for the same output and is gated on the country's own compression ignition. There is no electric drive: on a mine the rung is the drive (the condensing rung burns coal, the diesel rung oil). Not built (BALANCE_FRAMEWORK §10.116.1; §10.116 rulings 6, 7 and 9 are the switchable form it replaced) |
| **A** | the **output ratio per tier**: a rung of tier t makes `Q₁ × A^(t−1)`, Q₁ = the output of the industry's t1 rung's vanilla method (the ladder is anchored at t1; CLAUDE.md §1.3) |
| **B** | the **input-value ratio per tier**: input value `V₁ × L × B^(t−1)`, spread over that rung's own vanilla mix |
| **r** | **A ÷ B** — the margin's SHAPE, multiplying per tier. Today 2.2 ÷ 1.64 = **1.341** (the canon's A and B, CLAUDE.md §1.3) |
| **C** | the **cost ratio**: building_cost = the vanilla building's cost `× C^(t−1)` (`--cost-ratio`; `--cost-ladder` gives it per tier explicitly). Today **1.9** |
| **in1**, **L**, **the lift** | the input-value multiplier on the anchor rung, carried up and down the whole ladder (`V(t) = V₁ × L × B^(t−1)`). Today **1.2** (engines 1.0; the pop-good lift `--in1-pop` 1.2). The flag and the book field are still `--in0` / `_ab.in0`, from when the lift sat on rung 0 ("the tier-0 input penalty", §10.77) |
| **`--in0-level m`**, "**uniform −X%**" | a lift chosen PER INDUSTRY so every industry's tier-0 rung lands on the SAME margin `m` at base prices. CLOSED as a lever (§10.86.4: "the solver all over again"); a per-industry lift is now one ruled number per industry line (§10.101) |
| **target_be** | the **output price, as % of base, at which a rung covers input goods + wages**. `= 100 ÷ (1 + m)`. Its own drift guard, not a design input |
| **the book** | one complete `config/mod_config.*.json` — a named point in (A, B, C, in0, ai_value, defines) space |
| **the canon** / **the incumbent** | the book `config/mod_config.json` currently is; today `1.2.d3` (CLAUDE.md §4.1) |
| **debug version** (`1.2.d2`) | the number of a debug build's book, `major.minor.dN`, running on without gaps; the user decides it, and an extremely minor change may take a fourth number (`1.2.d2.1`) or none (BALANCE_FRAMEWORK §10.134). It is the book's name; `1.2.d1` is read as `g1152-canon12b` |

## 6. ECONOMICS

| name | what |
|---|---|
| **base price** | the good's price in `tools/goods_prices.tsv` — the game's own reference, never what anything actually sells for |
| **realised price** | what the market produced. Off base by ±60 pp across markets at 1836 and ±50 pp across seeds by 1900 (§10.86.2) |
| **the band** | the engine's price range, **25–175% of base**. A good at either edge can no longer signal scarcity |
| **PROFIT** | ⭐ the game's own weekly bottom line for a building, in £: revenue − inputs − wages at MARKET prices, confirmed by measurement (F152). **This is what a report quotes** (user-ruled 2026-09-20, §10.87); a margin may sit beside it, never instead of it |
| **margin** (unqualified) | **(output − inputs − wages) ÷ (inputs + wages)**, all at current prices — the sheet's definition. Read off a SAVE it is `profit ÷ (R − profit)` where R = `va_out` re-priced from base to market. ⚠ F92's `profit ÷ (va_out − profit)` is that with the units BROKEN — `va_out` is base-priced and `profit` market-priced — and is retired; it is UNDEFINED, not approximate, where `va_out` is 0 (ownership buildings) |
| **goods margin** | the same without wages. Always say which |
| **value added** | outputs − inputs at market prices. **GDP = 52 × weekly value added of the goods PRODUCERS** on a country's soil at its market's prices (F45, F257): construction, military and administration purchases are not subtracted; pops and trade are on neither side |
| **wage units** | Σ (employees × `wage_weight`); a building's wage bill is `wage × wage units × staffed levels`. Model-only — never emitted |
| **the NORMAL wage rate** | a country's reference wage — the save's own `base_wage`, **in the engine's unit: weekly £ per 10,000 employees**, so £ per employee per week = `base_wage ÷ 10,000`. The committed path per tag per year is `config/measured_base_wages.json` |
| **the WAGE PREMIUM** | ⚠ **THERE IS NONE — it is 1.0** (F152 §10). `wage × wage units × staffed levels` reproduces the exact wage bill to ~1% in the median from 1857 on. The 1.52× and the later `1.19 + 0.30 × profit` were both artefacts of approximating revenue; the constant survives only as a named knob and to reproduce those retired readings |
| **`goods_sales` / `goods_cost`** | ⭐ revenue and inputs at MARKET prices, per building, in the save — and in the SUMMARY from **v9**. With them the margin needs no price repair and the wage needs no model: `wages = goods_sales − goods_cost − profit` |
| **`salary_rate`** | the BUILDING'S OWN wage rate in a melted save. ⚠ Not the rate actually paid either (it reads 1.09–1.17 against the exact bill); the country's `base_wage` is the better of the two. `tools/building_ledger.mjs` reads all of these from a melt |
| **wage_pct** | the flat wage fraction of TOTAL cost, 0.25. ⚠ **RETIRED FROM PREDICTIONS** (§10.87) — but NOT because it was far out: measured exactly, the wage share of cost is 54% → 29% across the century for the WHOLE economy and **15–23% for MANUFACTURING ALONE**, so for the tiered industries 25% was reasonable. It goes because it is a constant where the truth is a property of the economy and the decade, and because a share OF GOODS cannot see the art academy. It survives as the config-side convention behind `target_be` and `lint_solvency` (L18) |
| **throughput** | a per-building multiplier on inputs *and* outputs, so it raises the full margin but not the goods margin |
| **expected payback** (of a new level) | its construction cost (points × the country's £ per point at base prices) ÷ the annual PROFIT per staffed level that building type earned in that country at the time — realised prices, actual wages; a type the country does not run yet takes its market's figure, else the world's (F206). Years |
| **a VALID option** | a building type a country could productively add: some state of it holds **≥ 25k peasants + unemployed** AND, for a mine / logging camp / wharf / rig, free capped slots of that resource, or for a farm / plantation / ranch, free arable land with the crop allowed; manufacturing needs only the labour (user-ruled 2026-10-02, F207) |
| ⭐ **MISPLACED CAPITAL** (the user's "ineffectively invested capital") | the share of new capital in mines, agriculture and manufacturing whose expected payback is **> 3× the best valid sector's, or loss-making ("grossly suboptimal")**, beside the share at **1.5–3× ("a bit suboptimal")**; taken WITHIN a run-decade (or country-decade). ⚠ NEVER MEASURED, even where they earn through goods (ruled 2026-10-02, §10.92.1): infrastructure (railways, ports, power plants, dams), trade centres, shipyards, every government-funded building and gold mines — their AI values are set to get them built, not to follow profit. The military industries are NOT exempt (ruled the same day): they are measured like any manufacturing rung. Capital built where no option is valid (a fully employed country) is reported apart, ungraded. Vanilla 10–19% grossly in every decade; the books of 2026-10 22–29% by 1926–36 (F227, F247; the older books of F206/F207 24–38%). ⭐ **It should be as low as possible, and it is the yardstick of every AI-value change** (§10.92, CLAUDE.md §2.4). The batch report shows it MOD ONLY (§10.104.1: the vanilla figure is not comparable) |
| **OBSOLETE CONSTRUCTION** (the user's question of 2026-11-01) | the share of new tiered capacity (construction points; levels and job slots beside) added to a building when, at the start of that year, the same country holds the technology of a higher-tier BUILDING of the same industry, already has one standing, and that building makes more value added per worker than the obsolete building's own average (domestic, else the world's). A merged rung is a method of its host, so building the host is never obsolete. Net yearly additions from the save summaries (`tools/testbed/ledger/obsolete_construction.mjs`; in `tools/` until 2026-11-08). Mod only: a vanilla factory upgrades in place. The 1.0 canon: 7.9% of the points, 9.4% counting only the country-industry-years where an obsolete build was possible (F262). Not the older "below-best" share (F75, `analyse_ai_tier_choice.mjs`), which on the artmerge books counts every host level as below-best once its merged method is held |
| **an OLD PLANT** (the report's "Do old plants die?") | a rung two or more tiers below its own MARKET's frontier — the highest tier holding at least 10% of that market's workers in the industry. The report's table gives, per industry, the workers on old plants at their century peak and at 1935 and their share of the industry then (`fill_old_plants.mjs`, the in-market rule of `laggard_census.mjs` and F161 §4). Mod only: a vanilla factory upgrades in place |
| **the RESIDUAL TRADE GAP** (F263) | for a market that imports a good: (its price − the world market price) ÷ the good's base price, at a dump date — the premium left once trade has acted on it, not the gap that set trade going. Read per market × good × date from `markets.tsv` and the save summaries' `world_market_price` (`tools/testbed/ledger/trade_fade.mjs`; in `tools/` until 2026-11-08) |
| **a BACKWARD INDUSTRY** (the scorecard's ten-year change) | a country's industry whose best rung is two or more tiers under its own market's frontier and which lacks the next rung's technology at the start of the decade, so vanilla cannot switch it either ("stuck laggard", F249 §4a, `laggard_pressure.mjs`); the change in all its workers ten years later is compared with vanilla's. "Trade-only": two tiers under the WORLD's frontier but not its market's |

## 7. PROCESS

| name | what |
|---|---|
| **goal tier 1 / 2 / 3** | the rank of a GOAL (BALANCE_FRAMEWORK §10.145, CLAUDE.md §3.0). A goal is a principle read by one or more measures that may change. **1** = the three Principal Main Design Goals (§10.142) and every reading that measures one of them; **2** = automation paying under labour shortage, the technology census, misplaced capital, play time, the 1836 start stays vanilla (§10.146); **3** = build health. ⚠ Never shortened to "tier", which is a rung's (§5 below) |
| **build health**, **the health register**, **H01 … H63** | goal tier 3: things the mod is not about (the army and the navy, every good, every building type, population, money, the map, technology), read against vanilla on the current game version, each metric with its own measure, years and rule; silent unless violated (`HEALTH_REGISTER.md`, `health.mjs`) |
| **fix / re-reference / accept at a recorded size** | the three outcomes a material trip of any goal's measure demands (§10.146; material = beyond about 3σ of the reference AND the measure's own size floor). Re-referencing makes the mod's own distribution the reference; an ACCEPTED item keeps vanilla, is an exception row with its size, reason and date, and trips again if it grows |
| **a violation** (goal tier 3) | a Tier 3 metric outside its rule — never "a miss", which is an aim of the register's (§3.2) |
| **the hold-out test** | each reference run played as a one-run arm against the other reference runs; the count of violations it raises is the false-alarm rate of the Tier 3 rules (one in eight on vanilla 1.15.2, F328) |
| **arm** | one thing under test in a batch: `{kind: control}` (vanilla + telemetry, nothing else, ever) or `{kind: config, config: …}` |
| **setup** | the schedule's name for an arm |
| **run** | one 1836 → 1936 campaign. **session** — one scheduler invocation's folder. **batch** — the runs a schedule was written for |
| **iterative mode** | testing to choose between configs: one config per schedule through the 2+1 rule, never alternated, the stop watcher armed, the next config proposed only after the user confirms (TESTBED_OPERATIONS §0) |
| **fixed-setup mode** | a measurement batch whose arms and n are set in advance (usually the canon against vanilla, alternating run by run): every run plays, two first-run reports, the ledger at full n (TESTBED_OPERATIONS §0) |
| **the 2+1 rule** | two runs, `alignment_check.mjs`, a third only if they diverge; the config read as the median (iterative mode only) |
| **the run-level stop** | a run of a 2+1 batch past the register's barrier is that config's last run (the stop watcher drops the STOP file; until 2026-11-20, a run that broke a hard line of §10.83); ×1.3 of vanilla's 1936 world GDP survives only as the watcher's fallback threshold (CLAUDE.md §3.2) |
| **usable** | a run that reached its own `until` date with no `abandoned_reason` (landmine L17) — `lib_runs.usableRuns` is the only definition |

---

**Where the authority lives**: the register in BALANCE_FRAMEWORK §10.83 (+ .4–.7 and §10.85, §10.86), the tier rule in §10.78 and CLAUDE.md §2.3's
governing section, the price principles in §10.86.2, what the AI levers are for (recipes steer, AI values follow profit) in §10.92, results in
FINDINGS, engine behaviour in MODDING_NOTES, guardrails in TESTBED_LANDMINES.
This page names things; it does not rule on them.
