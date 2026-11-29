# Slice B: `00_ai.txt` NAI, lines 695–1324: the economic AI (conscript supply, institutions, the money-spending rules, government buildings, subsidies, authority, IGs, consumption taxes, trade-centre floors, production-building scoring, the private pool, owners, laws, production-method scoring, nationalisation), then war, goals, diplomacy, trade, companies, power blocs, treaties, the navy, to the end of the file
Lines / files read: `C:\claude-code\vic3_game_1.15.2\game\common\defines\00_ai.txt` lines 695–1324, every line (478 keys; the per-group counts in the coverage table add up to 478). Every key in the slice was compared with the same key in 1.13.11 and 1.15.1 by script. The only value change against 1.15.1 is `AUTONOMOUS_INVESTMENT_COMPANY_TARGET_BUILDING_TYPE_CONSTRUCTION_FACTOR` 5 → 20. Keys in the slice that are new since 1.13.11 are noted where they matter. Context also read: `common/ai_strategies/00_default_strategy.txt` (goods stances, subsidies, the spending balance), `common/goods/00_goods.txt` (categories, local goods), `script_values/building_values.txt`, sample methods in `production_methods/01_industry.txt` and `03_mines.txt`, `production_method_groups` (`ai_selection`), the mod's `mod/common/defines/01_pm_rehaul_defines.txt`, FINDINGS F97, F100, F122, F126, F206, F207, F263, F297, F306–F312, BALANCE_FRAMEWORK §10.75 and §10.122, and vanilla 1.15.2 run 1's save summaries (session `20261119_210048_g1152-vanilla8`) for budget magnitudes.

The mod overrides these keys in the slice. Every one is audited below at vanilla's value:
- `PRODUCTION_BUILDING_AUTONOMOUS_INVESTMENT_CONSTRUCTION_COST_DIVISOR_SCALING`: 0.000125
- `MONEY_SPENDING_CONSTRUCTION_TOO_LARGE_INVESTMENT_POOL_FACTOR`: 0.95
- `_CRITICAL_THRESHOLD`: 1
- `_EXCESSIVE_THRESHOLD`: 2
- `PRODUCTION_BUILDING_LONG_` / `VERY_LONG_CONSTRUCTION_TIME_THRESHOLD`: 160 / 240
- `PRODUCTION_METHOD_PROFIT_FACTOR`: 1 (as vanilla)
- `PRODUCTION_METHOD_PRODUCED_VALUE_FACTOR`: 0
- `PRODUCTION_METHOD_EMPLOYMENT_CHANGE_FACTOR`: 0

Scales used throughout:
- **Building score.** A vanilla factory or mine level employs 5,000. So `PRODUCTION_BUILDING_GOODS_PROFIT_FACTOR` 5,000 "per £ of profit ÷ employees per level" is about **1 point per £ of weekly profit per level** (×1.5 for the private pool). Every "per unit of money worth of goods" term is added per £ of the level's weekly output.
- **Sample buildings.** A Bessemer steel level takes £3,300 of inputs a week and makes £4,500 of output at base prices. An atmospheric-pump coal mine takes £400 and makes £1,200.
- **Method score.** A method's score is per building: profit grows with the building's levels (F309).

## Flags (most likely to matter first)

### NAI.PRODUCTION_METHOD_EMPLOYMENT_CHANGE_FACTOR = 2.0, with `_NO_AVAILABLE_LABOR_MULT` = 3.0 and `_ABUNDANT_LABOR_FRACTION` = 0.1  (00_ai.txt:975–977)   [W1 W2]  severity: large · confidence: high
- **What it does:** The method's whole score is multiplied (labour-saving) or divided (labour-adding) by 1 + 2.0 × the share of the building's labour that the change saves or adds. The factor is ×3 (6.0 in effect) in a state with no unemployed or peasant working adults, falling linearly to ×1 at 10% free labour.
- **Interacts with:** The multiplier is applied to the total score: base value 1,000 + profit (× 1.5 on a loss) + 0.25 × base output value. It therefore scales the base value too, not only the economic terms.
- **Why weird:** It counts labour saved twice, because the wages are already in profit (W2), and it lets the saving outweigh profit (W1).
  - A method that saves 20% of the labour is ×1.4 (×2.2 where labour is short).
  - On a score of about 1,000 + P, that is worth +400 (+1,200) points, so the AI accepts a loss of up to £400 (£1,200) a week per building to save labour.
- **Expected effect of the vanilla value:** Measured:
  - F306 (probes 1836→1846): 42% of method switches lower profit; on threshing machines 53–58% of switches lower profit and 59–60% save labour. With the term off, 1846 world GDP is £559M against £502–510M.
  - F308 (paired legs from 12 saves): profit-only arms gain +4–10% world GDP in one year and +12–16% in five. Every variant with a labour term does worse, and worst where labour is short.
  - F311 (century): vanilla with the term off ends at 1.18× vanilla 1.15.2's world GDP, its automation having lost money.
- **Older versions:** 1.13.11 had the factor 2.0 but neither `_NO_AVAILABLE_LABOR_MULT` nor `_ABUNDANT_LABOR_FRACTION`: 1.15 strengthened the term in labour-short states. 1.15.1 is the same as 1.15.2.
- **Project evidence:** F306, F308, F311 (BALANCE_FRAMEWORK §10.138). The mod sets it to 0, which makes the two 1.15 keys inert.
- **A less weird value and the cheapest probe:** 0, already done. No probe is owed.

### NAI.PRODUCTION_METHOD_PRODUCED_VALUE_FACTOR = 0.25  (00_ai.txt:974)   [W1 W3]  severity: large · confidence: high
- **What it does:** Adds 0.25 × the base-price value of the method's output to its score.
- **Interacts with:** The profit term (×1 per £). The stickiness rule (988–989), which decides "upgrade" and "downgrade" by the same base value. The favoured-goods terms (982–984), which add another 0.25 or 0.5 for favoured goods.
- **Why weird:** It rewards gross output at base prices, not profit at realised prices.
  - A step that adds £1,000 a week of base output to a 5-level building gains +250 points. It therefore wins against a method that is up to £250 a week more profitable.
- **Expected effect of the vanilla value:** Measured.
  - F306: gross output at base prices predicts 73.6% of the active methods, profit only 44.5% (a random pick 40.7%). The define formula fits better without this term (78.3% against 75.5%). The `pv0` probe ends 1846 at £532M against £502–510M.
  - F308: left on with the employment term off (`c_emp0`), it moves passenger trains for nothing.
- **Older versions:** Same in 1.13.11 and 1.15.1.
- **Project evidence:** F306, F308, F311. The mod sets it to 0.
- **A less weird value and the cheapest probe:** 0, already done.

### NAI.PRODUCTION_BUILDING_AUTONOMOUS_INVESTMENT_INDUSTRIAL_GOODS_FACTOR_MULT = 4.0, on `PRODUCTION_BUILDING_OUTPUT_WANTED_INDUSTRIAL_GOODS_FACTOR` = 0.25 and `_NEEDED_INDUSTRIAL_GOODS_FACTOR` = 0.5  (00_ai.txt:898, 835, 837)   [W1 W2]  severity: large (if the comments describe the engine) · confidence: medium-low
- **What it does:**
  - **Which goods:** goods of category `industrial` in `common/goods`: coal, iron, lead, sulfur, copper, oil, rubber, hardwood, dye, silk, steel, tools, engines, glass, fertilizer, explosives, clippers and steamers.
  - **The term:** a new level earns +0.25 per £ of its output of such a good that the country does not overproduce and buildings use, and +0.5 per £ when the country underproduces it.
  - **The private pool:** for the private pool both are ×4, which makes **1.0 and 2.0 per £ of gross output**.
- **Interacts with:**
  - The pool's profit term: 5,000 × 1.5 per £ of profit per employee, which is 1.5 per £ of a level's weekly profit.
  - Produced value: 0.25 × 1.25 = 0.31 per £.
  - Favoured goods (839): +0.5 per £. Coal, engines, oil, copper, dye, silk and hardwood are `wants_high_supply` in the default strategy.
  - The deficit term: 10,000 per £ of loss per employee.
- **Why weird:** The term rewards import substitution on gross output. That a country underproduces a good does not say that making it at home pays. Where it does pay (a high local price), profit already says so. Shortage penalties are rewarded separately (`REDUCE_SHORTAGE_MULT` ×5).
  - **Bessemer steel mill, a profitable level** (£300 a week): 450 for profit, 1,406 for produced value, 4,500 for "wanted" or 9,000 for "needed".
  - **The same mill losing £200 a week:** deficit −400, total about 11,000. A furniture level earning £600 scores about 2,800, because furniture is a staple good and gets no industrial term.
  - **Coal mine:** +1,200–2,400 industrial and +600 favoured, against about 450 for profit.
  - For industrial goods the pool's profit term is 5–15% of the score.
- **Expected effect of the vanilla value:** Private capital is pulled into low-margin, input-heavy heavy industry and mines, away from agriculture and consumer goods. The outcomes fit this, though this key was never perturbed:
  - F207: vanilla puts 13% of the last decade's new capital where payback is more than 3× the best valid alternative's, and the options the factories lose to are plantations.
  - F312: a vanilla farm point earns £127 a year against a factory point's £57.
- **Older versions:** Same in 1.13.11 and 1.15.1.
- **Project evidence:** None on the key. The outcomes fit (F206, F207, F312), and F126's null result fits too: raising the pool's profit weight ×1.67 cannot move a choice that terms 5–15× larger decide.
- **A less weird value and the cheapest probe:** MULT 1.0, or both factors 0.
  - Probe: defines-only continuations of five years, since construction takes 1–3 years (§10.118.1, deterministic per F307).
  - Start from vanilla 1.15.2's kept 1907 save and from a kept save of the current book, each paired against vanilla's defines restated.
  - Read world GDP, the payback per construction point of new levels by sector (`payback_by_decade.mjs`), misplaced capital, and imports of the industrial goods.

### NAI.PRODUCTION_BUILDING_PRODUCED_VALUE_FACTOR = 0.25 (pool ×1.25 at `..._AUTONOMOUS_INVESTMENT_PRODUCED_VALUE_FACTOR_MULT`; ×0.5 for privatisation)  (00_ai.txt:818, 892, 893)   [W1 W3]  severity: medium-large · confidence: medium
- **What it does:** The building-side twin of the method term: 0.25 × a new level's output at base value.
- **Interacts with:**
  - The profit term (about 1 per £ of weekly profit; pool ×1.5) and the deficit term.
  - The high/low-price "compensation" (826–831, 896), which looks like a patch for exactly this base-price term.
- **Why weird:** Gross output at base prices again.
  - **Bessemer level:** the term is 0.25 × 4,500 = 1,125, against a profit term of 200–600. Gross output outweighs profit 2–5× in input-heavy industries.
  - **A losing level:** one that loses £500 a week (deficit −1,000) still scores 1,000 + 1,125 − 1,000 = 1,125.
- **Expected effect of the vanilla value:** It favours high-gross, low-margin buildings and adds to the misplaced capital of F206/F207. Its size is unmeasured.
- **Older versions:** Same in 1.13.11 and 1.15.1.
- **Project evidence:** F100 lists it in the pool's scoring; it was never perturbed.
- **A less weird value and the cheapest probe:** 0, then the price-compensation terms at 0 too (or they count prices twice). Add it as one arm of the industrial-goods probe above.

### NAI.PRODUCTION_METHOD_FAVORED_GOODS_FACTOR = 0.25, `_FAVORED_MILITARY_GOODS_FACTOR` = 0.5, `_DISFAVORED_GOODS_FACTOR` = −0.25; and NAI.PRODUCTION_BUILDING_FAVORED_GOODS_FACTOR = 0.5, `_DISFAVORED_GOODS_FACTOR` = −0.25  (00_ai.txt:982–984, 839–840)   [W1 W3]  severity: medium · confidence: medium
- **What it does:** Adds (or subtracts) per base cost × units of output in goods with a favoured (disfavoured) stance.
  - The default strategy's `wants_high_supply` goods are small arms, artillery, ammunition, aeroplanes, tanks, radios, clippers, man-o'-wars, steamers, ironclads, paper, electricity, telephones, oil, copper, coal, engines, dye, silk, hardwood, and grain in a famine.
- **Interacts with:** The method score's profit weight and base value.
  - **Under the mod's method defines** (candidate C: profit 1, produced value 0, employment 0), these are the only output-value terms left in the score.
- **Why weird:** It is a fixed preference, keyed on base value, for whatever the strategy lists.
  - **At profit weight 1 it is not small.** Take a 10-level coal mine choosing a method that adds 20 coal a level: that is 200 × £30 = £6,000 of base output, worth +1,500 points. The method's profit change is a few hundred pounds.
  - **Arms industries get twice that** (0.5).
  - **The produced-value bias the mod removed comes back for every favoured good.**
  - Under profit 100 (F308's proposition A) the terms would be negligible.
- **Expected effect of the vanilla value:** In vanilla, it adds to the produced-value bias. In the mod (1.2.d5), it is the remaining output bias of the method AI, over a large share of industry.
- **Older versions:** Same in 1.13.11 and 1.15.1.
- **Project evidence:** Not separated. F308's arms kept these terms: at profit 100 (`c_nolab`), 84.6% of departures were better by profit; at profit 1 (`c_pv0emp0`), 80.4%. Part of that gap is theirs.
- **A less weird value and the cheapest probe:** 0 for the three method factors (the stances keep their trade and building roles).
  - Probe: two-year paired legs from the kept 1914 and 1928 saves: C against C + the three at 0.
  - Read the share of departures better by profit (`pairs2.mjs`) and world GDP.

### NAI.PRODUCTION_METHOD_STICKINESS_DOWNGRADE = 0.75 (and `_STICKINESS_UPGRADE` = 0.95)  (00_ai.txt:989, 988)   [W3 W4]  severity: medium · confidence: medium
- **What it does:** A non-current method's score is ×0.95 if it produces more base value in total, and ×0.75 if it produces less or the same.
- **Interacts with:** `PRODUCTION_METHOD_BASE_VALUE` 1,000 and the profit weight. With profit weight 1 (vanilla, and the mod's current C), the base value dominates. Stickiness then becomes a fixed sum (F308).
- **Why weird:** The hurdle's direction is keyed on gross base output, not profit. The AI therefore ratchets toward output and holds money-losing high-output methods.
  - **Downgrade under C:** a switch needs 0.75 × (1,000 + P_new) > 1,000 + P_cur, that is **P_new > 333 + 1.33 × P_cur**. A building earning £600 a week must reach more than £1,133 (+£533) before it may step back.
  - **De-automation counts as a downgrade:** turning off automation gives the same output with more workers. A 10-level building earning £2,000 a week whose threshing machines lose it £400 never drops them.
  - **Under vanilla's full formula** it is worse: the produced-value term and the employment divisor both oppose the step back.
  - **Under profit 100** the hurdle is still +33% of profit.
  - **Upgrades:** they need +£53 + 5.3%, which is why small buildings rarely upgrade (F306: 75.9% of active methods are beaten on profit by a higher-output alternative).
- **Expected effect of the vanilla value:** Buildings stay on losing methods after a price moves: a dear input such as fertilizer or explosives, or an automation line. The size is unmeasured under profit-led terms.
  - F306 (under vanilla's other terms): no stickiness (`stick1`) gives £490M against £503M; freezing everything (`stick001`) gives £514M; base value 100,000 (stickiness as a fixed sum) gives £458M.
  - F308 judged stickiness "not needed" under profit 100. The mod then moved to profit 1 (F309's candidate C, for the street lighting), where the base value turns stickiness back into a fixed sum: C switches 8.5% of groups against 17.1% under A.
- **Older versions:** Same in 1.13.11 and 1.15.1.
- **Project evidence:** F306, F308, F309 §4.
- **A less weird value and the cheapest probe:** 0.95 both ways (symmetric and small). Alternatively a profit weight of 10 or more: F309's candidate B (profit 10) kept A's decision quality, and now that lighting pays by recipe (§10.139), only the carriages carry method weights.
  - Probe: two-year paired legs from the 1928 saves: C against C + DOWNGRADE 0.95, and against B.
  - Read the share of departures better or worse by profit and world GDP.

### NAI.AUTONOMOUS_INVESTMENT_COMPANY_TARGET_BUILDING_TYPE_CONSTRUCTION_FACTOR = 20, with the state factors 20 / 50, the government's 5 / 20 / 50, `PRODUCTION_BUILDING_AUTONOMOUS_INVESTMENT_COMPANY_MULT` 2.0 / `_MONOPOLY_MULT` 3.0 / `_CHARTERED_COUNTRY_MULT` 2.0, and `COMPANY_TYPE_STICKYNESS` 3 for `_DURATION_MONTHS` 60  (00_ai.txt:866, 867–868, 863–865, 883–885, 1148–1149)   [W1 W4]  severity: medium · confidence: medium-low
- **What it does:**
  - ×20 on a building type that the next planned company targets (private investment), and ×20 or ×50 on the target state.
  - For any type an established company holds: ×3, or ×4 for a monopoly, and ×2 more in a chartered country. This is scaled by the companies' share of the pool's income.
  - The planned company keeps ×3 stickiness for five years.
- **Interacts with:** The additive economic terms, which are hundreds to low thousands of points.
- **Why weird:** A fixed ×20 dwarfs every profit difference, and the ×20–50 on the state overrides workforce and infrastructure placement.
  - The gain, a company's prosperity bonuses, is modelled, but it is a bounded throughput bonus, not 20 buildings' worth of value.
  - A planned company whose targets lose money keeps the pool on them for up to 60 months.
- **Expected effect of the vanilla value:**
  - Private capital is misdirected while companies form.
  - In the mod, companies' `ai_construction_targets` list every rung, so the pool rebuilds old rungs in companies' home states (§10.122; the emitter's note of 2026-09-02).
- **Older versions:** The building-type factor was 5 in 1.13.11 and 1.15.1. It rose 4× in 1.15.2. The rest is the same.
- **Project evidence:**
  - §10.122 passed the change through, to be read in the first 1.2 runs (GAME_UPDATE_1_15_2 W51, BACKLOG B).
  - F100: the ×3 company multiplier is "a floor no weight removes".
- **A less weird value and the cheapest probe:** 5 (1.15.1's value) or 2–3.
  - Probe: five-year paired legs from a kept 1914 save, 20 against 5.
  - Read the share of new private levels on company targets and their payback, companies formed, and world GDP.

### NAI.PRODUCTION_BUILDING_INPUT_NO_LOCAL_PRODUCTION_FACTOR = −0.5 and `_OUTPUT_NO_LOCAL_CONSUMPTION_FACTOR` = −0.5  (00_ai.txt:824–825)   [W2]  severity: medium · confidence: low
- **What it does:** −0.5 per £ of inputs produced elsewhere in the market but not in the state. −0.5 per £ of output consumed elsewhere in the market but not in the state.
- **Interacts with:** The profit term. The infrastructure divisor (822). The state prices of game 1.15.
- **Why weird:** Hauling within a market is already priced by the state's own price under market access and by infrastructure usage, so this counts it a second time.
  - A Bessemer level in a state with neither iron nor coal and no steel users scores −1,650 − 2,250 = −3,900, against a profit term of 200–600.
  - Location outweighs profit 5–10× in both the choice of state and the choice of type, and input-rich (frontier) baskets are hit hardest.
- **Expected effect of the vanilla value:** Industry clusters next to its inputs even where it earns less, and buildings with rich input baskets are under-built. Unmeasured.
- **Older versions:** Same in 1.13.11 and 1.15.1.
- **Project evidence:** F122 names the input term as the alternative explanation of old-rung placement; it was not tested.
- **A less weird value and the cheapest probe:** −0.1 or 0. Add it as an arm of the industrial-goods probe, read new levels' payback by state.

### NAI.PRODUCTION_BUILDING_GOODS_PROFIT_FACTOR = 5000 "per £ of profit, divided by employee count per level", with `..._AUTONOMOUS_INVESTMENT_CONSTRUCTION_COST_DIVISOR_SCALING` = 0.001 and `_LONG_` / `_VERY_LONG_CONSTRUCTION_TIME_THRESHOLD` 40 / 60 weeks (×0.5 / ×0.25)  (00_ai.txt:815, 887, 848–851)   [W1]  severity: medium · confidence: medium-low
- **What it does:** The building score measures profit per worker.
  - **For the pool**, cost enters only as ÷(1 + 0.001 × points): a 200-point farm ÷1.2, a 600-point factory ÷1.6. Three times the cost buys only 1.33× the discount.
  - **For government construction**, cost enters only as a step at 40 or 60 weeks of full construction output.
- **Interacts with:** `ai_value` (the base value), the gross-output terms above, and the random factor (10, ×2 for the pool).
- **Why weird:** The project's misplaced-capital metric counts capital as misplaced on payback per construction point. In a labour-rich world (vanilla 1.15.2's world U\* 36.8% at the end) capital binds, and payback per point is what matters.
  - Scoring per worker penalises cheap, labour-heavy buildings (farms, plantations) and rewards dear ones whatever their payback.
  - **Farm against factory:** a farm earning £150 a week per level at 200 points, against a factory earning £300 at 600 points. The factory scores 2× per worker; the farm returns 1.5× per point.
- **Expected effect of the vanilla value:** Capital is under-allocated to agriculture and plantations, consistent with:
  - F312: vanilla 1935, a farm point earns £127 a year and a factory point £57, a gap the AI never closes.
  - F207: vanilla's grossly suboptimal capital is 13%, losing to plantations.
- **Older versions:** Same in 1.13.11 and 1.15.1.
- **Project evidence:** F206, F207, F312 (outcomes); §10.75 (the divisor). The mod lowers the divisor to 0.000125 and raises the thresholds to 160 / 240, because its rungs are priced by capacity, so cost matters even less there. The mod relies on its `ai_value` ladder (desire ÷ cost × 1.1, §10.124).
- **A less weird value and the cheapest probe:** No define switches the normalisation. The nearest lever is the divisor (for vanilla, 0.003–0.005).
  - Probe: five-year paired legs; read payback per point of new levels by sector.

### NAI.MONEY_SPENDING_MILITARY_EXCESSIVE_THRESHOLD = 2.0  (00_ai.txt:734)   [W5 W7 W4]  severity: medium · confidence: low-medium
- **What it does:** Barracks become a target for cutting only above 2× the wanted number. They are never cut below 0.5× (733).
- **Interacts with:** The sibling bands:

| item | upper threshold | what happens above it |
|---|---|---|
| construction | 1.05 | "nice to have", cut when income ÷ expenses falls below 1.20 |
| ship construction | 1.05 | as construction |
| innovation | 1.25 | "nice to have" |
| bureaucracy | 1.30 | not improved further |
| military (barracks) | 2.0 | becomes a target for cutting |

- **Why weird:** The military band is four times wider than its siblings.
  - In a squeeze (income ÷ expenses between 1.05 and 1.20), construction above its target is cut before an army at 1.9× what the AI itself wants.
  - After a war or a threat passes, up to twice the wanted barracks are kept. Each extra battalion costs wages and goods, and holds soldiers out of production.
- **Expected effect of the vanilla value:** Military spending is preferred to productive construction under budget pressure, and armies stay above their wanted size. The size is unmeasured.
- **Older versions:** Same in 1.13.11 and 1.15.1.
- **Project evidence:** None found.
- **A less weird value and the cheapest probe:** 1.25–1.3 (in line with bureaucracy).
  - Probe: five-year paired legs from vanilla's kept 1917 save (post-war demobilisation).
  - Read barracks ÷ wanted, the government spending mix, construction sector levels and world GDP.

### NAI.MONEY_SPENDING_CONSTRUCTION_MAX_INVESTMENT_POOL_WEEKS = 52, with `_CONSTRUCTION_CRITICAL_THRESHOLD` 0.75, `_EXCESSIVE_THRESHOLD` 1.05 and `_TOO_LARGE_INVESTMENT_POOL_FACTOR` 0.75  (00_ai.txt:741, 739, 740, 738)   [W5]  severity: medium where construction binds (the mod), small in vanilla (labour binds) · confidence: medium
- **What it does:** Construction sectors are "very important" below 0.75 of the strategy's wanted output and "nice to have" above 1.05. The pool's stock reaches this only through the too-large factor and, new in 1.15, the 52-week rule, which only turns a shortfall below 0.75 into a must-have.
- **Interacts with:** `wanted_construction_output` (the strategy script), which follows the pool's weekly income, (income − 7,500) ÷ 750, not its stock (F297).
- **Why weird:** Once construction sits at 0.75–1.05× its income-based target, the stock of the pool changes nothing.
  - Vanilla 1.15.2 run 1: Britain's pool is £843M in 1936, about 2.8× its annual GDP, or roughly 800 weeks of inflow at F297's ~18% of GDP a year. That is 15 times the 52-week mark, and it moves nothing.
- **Expected effect of the vanilla value:**
  - In vanilla the effect is small: F297 §3 finds its hoarders out of labour and out of things to build.
  - In a construction-bound economy the pool hoards: the mod's hoarders hold one to three years of private work in the queue.
  - Vanilla 1.15.1 has 6 of 10 runs past the barrier (§3.2).
- **Older versions:** 1.13.11 had no 52-week key; the rest is the same. 1.13.11's too-large comment said "capped at 1", but the validator's range is [0, 1) (L33).
- **Project evidence:**
  - F297 §2: points ÷ target is flat across pool ÷ GDP in every arm, and the 52-week rule leaves no mark on the level.
  - F105 and §10.75 (the hoard defines).
  - The mod overrides three of the four (0.95 / 1 / 2) and adds the pool-size term to the script target (§10.135).
- **A less weird value and the cheapest probe:** No define makes the stock act above critical; that belongs in the script target, where the mod's §10.135 has put it.
  - Probe for vanilla: a five-year leg with CRITICAL 1.0 and EXCESSIVE 2.0 from the 1917 save. Read sector levels, pool ÷ GDP and world GDP.

### NAI.CONSUMPTION_TAX_HIGH_INCOME_THRESHOLD = 1.5, with `_LOW_INCOME_THRESHOLD` 1.25, `MONEY_SPENDING_MIN_RATIO_TO_ADD_*` 1.2 / 1.3 / 1.4 and `_MAX_RATIO_TO_REMOVE_*` 1.05 / 1.10 / 1.20  (00_ai.txt:797–798, 712–714, 709–711)   [W4 W5]  severity: medium · confidence: low
- **What it does:** Consumption taxes are a must-have below income ÷ expenses 1.25, and are removed only if the removal leaves 1.5 or more. Spending is added only while the ratio stays at 1.2–1.4, and cut below 1.05–1.20.
- **Interacts with:**
  - Slice A: the AI raises taxes to the desired level at ≤ 1.25, but lowers them below it only at ≥ 2.0 (`LOWER_TAX_BELOW_DESIRED_INCOME_THRESHOLD`, 00_ai.txt:215, whose comment says "raise taxes").
  - NEconomy: gold reserves above 0.2 × annual GDP earn diminishing returns (`GOLD_RESERVE_LIMIT_FACTOR` 0.2, `GOLD_RESERVE_RETURNS_FACTOR` 1, 00_defines:550–551).
- **Why weird:** The band is a ratchet.
  - A country that taxes consumption runs a 25–50% surplus before it untaxes. Spending rises to absorb anything above 1.4, so 1.5 is seldom reached, and the taxes stay while there is anything left to buy.
  - When nothing more is wanted (construction at its income target, the flag above), the surplus piles up in a treasury that above its limit decays.
- **Expected effect of the vanilla value:**
  - Vanilla 1.15.2 run 1, Britain: treasury £91.5M in 1926 (0.30 of its £305M annual GDP), then £146M in 1936 (0.48), 2.4× its reserve limit. About 1.8% of GDP a year is taxed and never spent.
  - F297: vanilla 1.15.x hoarders hold a treasury above 10% of GDP in 40–61% of hoarding country-years; the mod's in 83–100%.
  - Scope: consumption taxes only apply to countries missing tax types (base 0 goods, +2 per missing type).
- **Older versions:** Same in 1.13.11 and 1.15.1.
- **Project evidence:** F297 (treasuries); none on the keys.
- **A less weird value and the cheapest probe:** HIGH 1.3, so taxes come off once the surplus exceeds what spending absorbs.
  - Probe: five-year paired legs from a kept 1907 save.
  - Read the taxed goods, treasury ÷ GDP and world GDP.

### NAI.MONEY_SPENDING_MIN_SURPLUS_TO_ADD_* = 2,000 / 5,000 / 10,000, `_RELATIVE_INCOME_CONVERSION` = 5,000, `_MIN_SURPLUS_TO_IGNORE_RATIO_FOR_*` = 15,000 / 30,000 / 50,000  (00_ai.txt:715–721)   [W7]  severity: small · confidence: medium
- **What it does:** These are weekly surpluses in fixed nominal pounds. They gate adding spending, either alone or as a 40% / 100% / 200% surplus relative to expenses. Above the ignore thresholds, the ratio test is skipped.
- **Interacts with:** The ratio rules above. Slice A has the same shape: `WAGE_RAISE_MIN_BALANCE_TO_IGNORE_RATIO` 30,000.
- **Why weird:** The thresholds stay constant while nominal GDP grows about 10× over the century. Vanilla 1.15.2 run 1: Britain's weekly GDP is £0.57M in 1837 and £5.9M in 1926.
  - A major with £500k a week of income clears the £50k bar with a 10% surplus, so for majors the ratio rules mostly stop applying.
  - A minor with £20k a week needs income ≥ 3× expenses, or a £10k surplus, for any nice-to-have item. A £5k minor can never reach the £5k wants-to-have bar except at twice its expenses.
- **Expected effect of the vanilla value:**
  - Minors under-spend and hoard.
  - Majors may add items that cost more than their surplus, then cut them (oscillation).
  - The size is unknown.
- **Older versions:** Same in 1.13.11 and 1.15.1.
- **Project evidence:** None found.
- **A less weird value and the cheapest probe:** The thresholds as fractions of income (no define does that). As a substitute, scale them ×5–10 for late saves.
  - Cheapest reading, no game time: the existing save summaries' budget categories, by country size.

### NAI.PRODUCTION_METHOD_DEFICIT_FACTOR = 1.5 / `_BASE_VALUE` = 1000 under the multiplicative rules (the sign problem)  (00_ai.txt:973, 971, 975, 988–989)   [W7]  severity: unknown · confidence: low
- **What it does:** A loss counts ×1.5 in the additive score. The employment multiplier and the stickiness then multiply the total.
- **Why weird:** The total can be negative: under C at a building loss above £667 a week, under profit 100 at above £6.67.
  - **If the engine does not clamp**, ×0.75 stickiness makes a non-current method's negative score less negative, so it is favoured, and ×(1 + 2s) makes a labour-saver more negative. Ranks invert in the loss region.
  - **Example under C:** a current method losing £1,000 scores −500. An alternative losing £1,100 scores −650 × 0.75 = −487, so the AI switches to the worse method.
- **Expected effect of the vanilla value:** Buildings that are losing switch between losing methods at random or the wrong way. The size is unknown.
- **Older versions:** Same.
- **Project evidence:** F306 §4: "the loss term's form … not what the reconstruction assumes".
- **A less weird value and the cheapest probe:** No game time. In F308 and F309's kept legs, take the buildings whose every method loses and compare the share of switches toward a lower-profit method under A, C and `c_van`. If the engine clamps, the arms will not differ.

### NAI.AUTONOMOUS_TRADE_STICKYNESS = 2.0 and `AUTONOMOUS_TRADE_DESIRE_TARIFFS_FACTOR` = 25  (00_ai.txt:1115, 1128)   [W4 W2]  severity: small · confidence: low
- **What it does:**
  - With trade capacity full, a new trade must earn 2× the revenue of the one it replaces.
  - Tariffs count once in revenue and again as −25 × the tariff percentage.
- **Interacts with:** The thresholds of 50 per base traded quantity to grow a trade and 25 to keep it (1117–1118). The trade-centre construction score (819–821).
- **Why weird:** When capacity binds, a trade that earns 1.9× keeps losing to the old one. The tariff term counts the tariff twice.
- **Expected effect of the vanilla value:** Less trade gain from the same capacity, worst where capacity is thin. F263: the mod's AI builds 0.59–0.68× vanilla's capacity, and price gaps widen as the thin capacity binds.
- **Older versions:** Same.
- **Project evidence:** F263 describes both keys; it does not perturb them.
- **A less weird value and the cheapest probe:** STICKYNESS 1.25 and the tariff factor 0.
  - Probe: two-year paired legs from a 1928 save.
  - Read world trade value and the price gaps (`tools/trade_fade.mjs`).

### NAI.UNUSED_CAPPED_RESOURCE_RATIO_TO_START_DISCOURAGING_EXPORT = 0.5 / `_STOP_` = 1.0  (00_ai.txt:1143–1144)   [W1]  severity: small or unknown · confidence: low
- **What it does:** The AI switches to punitive export tariffs on a resource-capped good once the country's untapped potential is under half its market's buy orders.
- **Why weird:**
  - "Conserving" untapped deposits buys nothing the game models, since deposits do not deplete (bar ruled exceptions).
  - The tariff cuts the mines' sales and the world's supply: a deadweight loss keyed on quantities, not prices.
- **Expected effect of the vanilla value:** Lower export revenue and GDP for exporters of coal, iron and copper, and dearer inputs abroad. The size is unknown.
- **Older versions:** Same.
- **Project evidence:** None found.
- **A less weird value and the cheapest probe:** START 0 (never).
  - First, count the AI's export tariffs by good in the summaries' `tariffs` field. If they are common, run a two-year leg.

### NAI.PRODUCTION_BUILDING_OUTPUT_HIGH_PRICE_THRESHOLD / `_FACTOR` / `_WANTS_HIGH_SUPPLY_FACTOR` = 1.25 / 0.25 / 0.75, `_LOW_PRICE_THRESHOLD` / `_FACTOR` = 0.75 / −0.5, `PRODUCTION_BUILDING_SUBSIDIZE_PRICE_FACTOR_MULT` = 1.25  (00_ai.txt:826–831)   [W2 W3]  severity: small · confidence: low
- **What it does:** Extra score per £ of output priced above 1.25 × base (0.25 per £, or 0.75 for a favoured good), and a penalty per £ below 0.75 × base (−0.5 per £). The effect is ×1.25 on buildings the AI would subsidise.
- **Why weird:**
  - If the predicted profit is at realised prices, these terms count the price a second time.
  - If the predicted profit is at base prices, then profit itself is base-price reasoning and these terms are a crude patch.
  - Either way the thresholds are keyed on base prices.
- **Expected effect of the vanilla value:** A tilt toward goods priced above base, beyond their margin. Small.
- **Older versions:** 1.13.11 also had `..._HIGH_PRICE_LOCAL_CONSUMPTION_MULTIPLIER` 2.0, removed in 1.15; the rest is the same.
- **Project evidence:** None found.
- **A less weird value and the cheapest probe:** 0, together with the building produced-value factor at 0 (the same legs).

### NAI.PRODUCTION_METHOD_UNDESIRABLE_GOODS_PRICE_THRESHOLD = 1.5, `_FACTOR_TRADEABLE` = −0.05, `_FACTOR_UNTRADEABLE` = −0.25 (the cost check of the `most_productive` logic)  (00_ai.txt:985–987)   [W1 W3]  severity: small-medium · confidence: low
- **What it does:** Groups marked `ai_selection = most_productive` take the most productive method. The only cost check is −0.05 (tradeable) or −0.25 per base £ of inputs priced above 1.5 × base.
  - **Government buildings:** administration, universities, the military, construction sectors.
  - **Factory groups too**, in vanilla's `production_method_groups/01_industry.txt`: shipyards' and military shipyards' base, firearms manufacturing, foundries, and the munition plant's base and automation.
- **Why weird:**
  - For government buildings, output (bureaucracy, construction points) is what the method buys, so cost-blindness is defensible.
  - For arms factories that sell into a market, the logic ignores profit entirely until an input is 50% above base. Even then the penalty is small next to the base value: −0.05 × £2,000 of inputs is −100 against 1,000.
- **Expected effect of the vanilla value:** Arms, artillery and munitions plants (and shipyards) run their highest-output methods at a loss.
  - In the mod, the main groups are rungs, but the munition automation group keeps `most_productive` (`mod/common/production_method_groups/zzz_pm_rehaul_secondary_groups.txt:364, 372`). The military industries are not exempt from §2.4.
- **Older versions:** Same.
- **Project evidence:** F306 §6 and F308 §2 read the `most_productive` groups (government, military, construction); not the industrial ones.
- **A less weird value and the cheapest probe:** Put the industrial groups on the profit logic (drop their `ai_selection`; a file change in another slice), or raise the factors to about −0.5 with a threshold of 1.0.
  - Probe: a two-year leg; read munitions plants' automation share and profit.

## Borderline (noted, not flagged)
- `CONSCRIPTION_CENTER_MILITARY_SPENDING_TARGET_BASE` = 0.05 / `_MAX` = 0.25: the AI supplies goods for conscripts who are not raised. Unraised units consume nothing, so this may buy idle arms capacity. Readiness is a modelled gain.
- `MAX_INSTITUTION_SPENDING_BASE` = 0.015 "scaled by weekly GDP" (+0.005 per institution): read literally, the bureaucracy cap is 8,500 for Britain in 1837 (weekly GDP £568k), far above any bureaucracy, so it may never bind (W7). Institutions buy modelled benefits.
- `MONEY_SPENDING_INNOVATION_EXCESSIVE_THRESHOLD` = 1.25: universities stay "nice to have" up to 1.25× the innovation cap, where extra innovation buys little.
- `MONEY_SPENDING_BUREAUCRACY_DESIRED` / `_EXCESSIVE_THRESHOLD` = 1.20 / 1.30 and `MONEY_SPENDING_NAVY_MIN_NEEDED_SAILORS_FACTOR` = 1.25 (new in 1.15): 20–30% spare bureaucracy and 25% spare naval administration, kept as growth buffers that cost wages.
- `GOVERNMENT_BUILDING_STATE_POP_CONSTRUCTION_SECTOR_IMPORTANCE_THRESHOLD` = 250000 / `_MULT` 1.5: the two comments disagree on whether the threshold is state population (771) or state GDP (772). As GDP it would hold nearly everywhere. A text issue (W7).
- `GOVERNMENT_BUILDING_FAVORED_GOODS_FACTOR` = 0.25 / `_DISFAVORED` −0.10: ×1.25 per favoured output, which reaches power plants once electricity is favoured. A small fixed preference.
- `SUBSIDIZE_SHARE_OF_SUPPLY_FACTOR` 2000 / `_INFRA` 4000 / `_FAVORED_GOODS_MULT` 1.5, with `PRODUCTION_BUILDING_GOODS_DEFICIT_SUBSIDIZE_FACTOR` 5000: the subsidy score ignores the size of the loss, and the building score halves loss aversion for subsidisable types. Strategies limit the scope to infrastructure by default; the mod removed vanilla's subsidies for tooling workshops and explosives factories (§10.92), and 1.15.1 made `must_have` a ceiling.
- `PRODUCTION_BUILDING_OUTPUT_NEW_GOODS_FACTOR` = 100 per £: a near-override that seeds a missing wanted good, for example the first power plant in every incorporated state of 250,000 people or more once electricity is favoured, whether or not anything there uses it. It is a bootstrap with a purpose (electric methods need the good) and builds one level each.
- `PRODUCTION_BUILDING_REDUCE_SHORTAGE_MULT` 5 / `_INCREASE_SHORTAGE_MULT` 0.01: shortages carry output penalties outside the builder's own profit, so the multipliers buy something. The 0.01 can keep a scarce input's consumers from ever appearing.
- `PRODUCTION_METHOD_REDUCE_OUTPUT_PENALTY_FACTOR` 10 / no-world-market 10,000 / `_INCREASE_` 0.01 / 0.0001: overrides on input shortages. F309 §7: setting the increase factor to 1 moved few decisions.
- `PRODUCTION_BUILDING_RANDOM_FACTOR` 10 (×2 for the pool, ×1.5 for state choice): large noise, but halving or quartering it changed nothing measurable (F126).
- `PRODUCTION_BUILDING_AUTONOMOUS_INVESTMENT_WANTED_COST_COVERAGE` = 1: §10.75 reads it as "the pool must hold a construction's whole cost before starting it", a small hoard for dear buildings. The user ruled it out ("don't go into that").
- `AUTONOMOUS_INVESTMENT_NUM_FAILED_INVESTMENTS_FOR_REFRESH_BASE` 150 (+50 random; player 20): a stuck AI pool waits 150–200 ticks, against the player's 20, before re-planning. Idle capital, kept for performance.
- `BUILDING_PRIVATIZATION_CHANCE` 50 with `..._PROFIT_PRIVATIZE_FACTOR_MULT` 5.0: privatisation adds no capacity and moves pool money into a treasury the AI already fails to spend (consumption-tax flag). It is designed capital recycling.
- `AUTONOMOUS_INVESTMENT_UPDATE_COUNT_DIVISOR` 500,000 and `TRADE_CENTER_MINIMUM_GDP_*` (nominal £ ×(1 + 0.02 × years)): performance limits. F297's queues are long, so the update count does not bind. F246 and F263 cover the trade-centre floors.
- `AUTONOMOUS_TRADE_DESIRE_SUBVENTIONS_FACTOR` 100 (×20 for new goods): counts subventions twice, but subventions are a policy chosen to push trade.
- `TRADE_VALUE_FAVORED` / `_DISFAVORED_GOODS_DIRECTION_MULT` 1.25 / 0.25: stance-driven treaty valuation. Small.
- `PRODUCTION_BUILDING_MISSING_QUALIFICATIONS_MULT` 0.50: its comment says "disabled for now". Possibly a dead define (W7).
- `SHIP_PURCHASE_MAX_NEED_BONUS` 0.6 / `_UNBUILDABLE` 1.13: the AI pays 1.5–2× a ship's build cost. That buys time and technology the AI lacks.
- `PRODUCTION_METHOD_CHANCE_TO_CHANGE` 0.1: pacing. With `chance1`, vanilla's bad terms made GDP worse (F306), so it is not weird in itself.
- `TREATIES_ACCEPTANCE_WITHDRAW_BINDING_PERIOD_THRESHOLD` −10000: the AI never leaves a binding treaty. Being binding is the rule.

## Coverage (every group of keys in the slice)
| lines | keys (first … last, count) | what the group does | verdict |
|---|---|---|---|
| 695–697 | CONSCRIPTION_CENTER_MILITARY_SPENDING_TARGET_BASE … _MAX (2) | goods supply for unraised conscripts | borderline |
| 699–705 | INSTITUTION_INVESTMENT_RANDOM_FACTOR … INSTITUTION_SPENDING_DECREASE_SPENDING_RATIO (6) | institution investment by bureaucracy | fine; the cap's unit is borderline |
| 707–728 | MONEY_SPENDING_RANDOM_FACTOR … MONEY_SPENDING_MIN_GOLD_RESERVE_FRACTION_TO_ADD_NICE_TO_HAVE (21) | add or cut spending by income ratio, surplus and gold | flagged (consumption-tax ratchet; fixed-£ thresholds) |
| 731 | MONEY_SPENDING_BELOW_CRITICAL_THRESHOLD_MULTIPLIER (1) | ×5 for items below critical | fine |
| 733–736 | MONEY_SPENDING_MILITARY_CRITICAL_THRESHOLD … MONEY_SPENDING_NAVY_MIN_NEEDED_SAILORS_FACTOR (4) | barracks and naval administration targets | flagged (military 2.0); sailors borderline |
| 737 | MONEY_SPENDING_FORTIFICATIONS_CRITICAL_THRESHOLD (1) | forts | fine |
| 738–741 | MONEY_SPENDING_CONSTRUCTION_TOO_LARGE_INVESTMENT_POOL_FACTOR … _MAX_INVESTMENT_POOL_WEEKS (4) | construction sectors against target and pool | flagged; the mod overrides three |
| 742–743 | MONEY_SPENDING_SHIP_CONSTRUCTION_CRITICAL … _EXCESSIVE (2) | shipyards | fine |
| 744–745 | MONEY_SPENDING_INNOVATION_DESIRED … _EXCESSIVE (2) | universities | borderline |
| 746–753 | MONEY_SPENDING_SUPPLY_NETWORK_CRITICAL … MONEY_SPENDING_CANAL_MIN_CONSTRUCTION_FOR_SHOULD_HAVE (8) | supply, bureaucracy, infrastructure, canals | fine; bureaucracy buffer borderline |
| 755–759 | GOVERNMENT_BUILDING_BASE_VALUE … _NO_AVAILABLE_WORKFORCE_FACTOR (4) | government-building weights | fine; favoured ×1.25 borderline |
| 761–772 | GOVERNMENT_BUILDING_STATE_CAPITAL_FACTOR … _POP_CONSTRUCTION_SECTOR_IMPORTANCE_MULT (11) | where government buildings go | fine; comment mismatch borderline |
| 774–780 | SUBSIDIZE_BASE_VALUE … SUBSIDIZE_REMOVE_PROFIT_MARGIN_BUFFER (6) | subsidy weights and removal | borderline |
| 782–785 | AUTHORITY_SPENDING_RANDOM_FACTOR, COMPANY_CHARTER_AUTHORITY_SPENDING_PERCENTAGE (2) | authority spending | fine |
| 787–791 | PROMOTION_BASE_VALUE, SUPPRESSION_BASE_VALUE (2) | promoting and suppressing interest groups | fine (political) |
| 793–800 | CONSUMPTION_TAX_INCOME_VALUE … _MAX_NUM_TAXED_GOODS_PER_MISSING_TAX_TYPE (7) | consumption taxes | flagged (1.25 / 1.5 ratchet) |
| 802–807 | TRADE_CENTER_MINIMUM_GDP_MARKET_CAPITAL … _PASSED_YEARS_MULT (5) | trade-centre GDP floors | fine (performance; F246, F263) |
| 809–853 | PRODUCTION_BUILDING_RANDOM_FACTOR … PRODUCTION_BUILDING_FOREIGN_INVESTMENT_COMPANY_MULT (44) | production-building scoring | flagged (produced value, industrial and military goods, favoured goods, locality, profit per worker, price factors, long construction); new goods, shortage, random, qualifications borderline; workforce, infrastructure, other types queued, foreign-investment multipliers fine |
| 855–857 | GOVERNMENT_CONSTRUCTION_DOMESTIC_INVESTMENT_BIAS, _SUBJECT_ (2) | government construction at home | fine |
| 859–868 | GOVERNMENT_COMPANY_TARGET_BUILDING_TYPE_CONSTRUCTION_FACTOR … AUTONOMOUS_INVESTMENT_COMPANY_TARGET_STATE_WITH_BUILDING_CONSTRUCTION_FACTOR (6) | company-formation targets | flagged (×20; 5 → 20 in 1.15.2) |
| 870–872 | AUTONOMOUS_INVESTMENT_SELF_INVESTMENT_CHANCE_FROM_COLLECTIVIZATION (1) | self-investment under collectivisation | fine |
| 874–878 | PRODUCTION_BUILDING_TREATY_PORT_* (2), PRODUCTION_BUILDING_GOVERNMENT_CONSTRUCTION_MONOPOLY_MULT (1) (3) | treaty ports, government monopoly | fine |
| 880 | PRODUCTION_BUILDING_LOW_EMPLOYMENT_THRESHOLD (1) | no expansion below 80% staffing | fine (F122) |
| 882–899 | PRODUCTION_BUILDING_AUTONOMOUS_INVESTMENT_COMPANY_MULT … _PROFIT_PRIVATIZE_SELF_OWNED_BUILDING_MULT (17) | private-pool multipliers | flagged (industrial ×4, company ×3 / ×4 / ×2, produced value ×1.25, cost divisor); cost coverage and privatisation borderline; the rest fine |
| 901–904 | AUTONOMOUS_INVESTMENT_NUM_FAILED_INVESTMENTS_FOR_REFRESH_BASE … _PLAYER (3) | refresh of a stuck pool | borderline |
| 906–909 | AUTONOMOUS_INVESTMENT_UPDATE_COUNT_DIVISOR (1) | pool updates per tick | fine (performance) |
| 911–919 | AUTONOMOUS_INVESTMENT_DOMESTIC_INVESTMENT_BIAS … _RESET_TIME_IN_MONTHS (3) | domestic and foreign balance | fine |
| 921–932 | AUTONOMOUS_INVESTMENT_MIN_PROPORTIONAL_INVESTMENT_WEIGHT … _PREVIOUS_INVESTMENT_DURATION_DAYS (5) | weights by the pool's sources, investment log | fine |
| 934–935 | BUILDING_PRIVATIZATION_CHANCE (1) | privatise instead of build | borderline |
| 937–952 | OWNER_BUILDING_LOCATION_BASE_SCORE … OWNER_COMPANY_OWN_STATE_MULT (15) | where owning buildings sit, company owners | fine |
| 954–968 | CHANGE_LAW_RANDOM_FACTOR … DID_NOT_NEGOTIATE_WITH_IG_COOLDOWN_MONTHS (13) | law enactment and civil-war risk | fine (political) |
| 970–992 | PRODUCTION_METHOD_BASE_VALUE … PRODUCTION_METHOD_SCORING_OVERRIDE_FACTOR (22) | production-method scoring | flagged (employment term and its two 1.15 keys, produced value, favoured goods, stickiness, deficit sign, `most_productive` price check); output-penalty multipliers and chance to change borderline; base value, profit, low-population threshold, override fine |
| 994–1016 | NATIONALIZATION_DESIRE_NATIONALIZE_THRESHOLD … NATIONALIZATION_MAX_LEVELS_PER_UPDATE (8) | nationalisation and privatisation | fine |
| 1018–1059 | AI_PEACE_AGREEMENT_BASE_VALUE … AI_PEACE_DESIRE_FACTOR_FROM_ANNEXATION (39) | peace, capitulation, war support (reworked in 1.15) | fine |
| 1061–1104 | SECRET_GOAL_STICKINESS … FRIENDLY_AI_JOIN_DIPLO_PLAY_FACTOR (39) | goals: threat, antagonise, befriend | fine |
| 1106–1112 | VIOLATE_SOVEREIGNTY_ACTION_NAME … EXPEL_DIPLOMATS_ACTION_NAME (6) | violating sovereignty | fine |
| 1114–1135 | AUTONOMOUS_TRADE_RANDOM_FACTOR … _WEEKLY_TRADES_FRACTION_USED_FOR_FAILED_TRADE (13) | autonomous trade | flagged (stickiness 2.0, tariffs ×25); subventions borderline; the rest fine |
| 1137–1141 | TRADE_VALUE_DELTA_FACTOR … _DISFAVORED_GOODS_DIRECTION_MULT (5) | treaty trade value | fine; stance multipliers borderline |
| 1143–1144 | UNUSED_CAPPED_RESOURCE_RATIO_TO_START … _STOP_DISCOURAGING_EXPORT (2) | punitive export tariffs | flagged |
| 1146–1156 | COMPANY_TYPE_DEFAULT_BASE_WEIGHT … COMPANY_TYPE_BUILDING_GROUP_WEIGHT_IMPACT (11) | choosing which company to form | stickiness folded into the company flag; the rest fine |
| 1158–1163 | MILITARY_UNITS_PER_FORMATION_ARMY … _MIN_DELTA_TO_TRANSFER_UNITS (6) | formation sizes and garrisons | fine |
| 1165–1180 | MIN_RANK_TO_FORM_POWER_BLOC … POWER_BLOC_KICK_MEMBER_RANDOM_FACTOR (15) | power blocs | fine |
| 1182–1198 | IMPOSE_LAW_NO_POTENTIAL_LAW_COOLDOWN_MONTHS … REJECTED_TREATY_UNDER_MIN_ACCEPTANCE_IMPROVEMENT_PENALTY (13) | imposing laws, exiles, peace-deal memory, rejected treaties | fine |
| 1200–1224 | TREATIES_RANDOM_FACTOR … TREATY_OBLIGATION_THEY_CALL_US_IN_RECENTLY_REPUDIATED_ACCEPTANCE (20) | treaties, colonisation, transit, obligations | fine; the binding-period threshold borderline |
| 1226–1264 | PIRACY_HEAT_RAMP_UP_RATE … PRIVATEER_SCORING_FLEET_SPEED_VISIBILITY_RATIO_MULT (30) | piracy, raids, protecting supply, hunting pirates | fine |
| 1266–1306 | PORT_BOMBARDMENT_NAVAL_HOSTILITIES_MULT … NAVAL_INVASION_SEVERE_COLD_SCORE_MULT (30) | blockade, intercept, power projection, distances, dominance, cold | fine |
| 1308–1324 | STRATEGIC_REGION_STANCE_NONE_STRING … MILITARY_REACH_MARCH_DISTANCE_HALF (16) | stances, proposal cooldowns, ship sales and purchases, failed disbands, state value, military reach | fine; ship purchase borderline |
