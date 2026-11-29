# Slice G: the economic objects (buildings, building groups, production methods and their groups, companies and charters, decrees, institutions, treaty articles, laws, goods, pop consumption, economic script values)

Lines / files read (game 1.15.2, `C:\claude-code\vic3_game_1.15.2\game\common\`):
- `buildings/` all 15 files, every line, except `08_monuments.txt` (1,669 lines, mostly entity and locator data), where every building header,
  `ai_value`, `required_construction`, `unique`, `buildable` and `can_build_*` line was read (grep) plus the whole power-bloc statue block
  (747–826) and the Eiffel Tower block (1–35); `buildings.md`.
- `building_groups/00_building_groups.txt` 1–789 (not listed in the task, but it holds the per-object economic AI fields of the buildings:
  `economy_of_scale_ai_factor`, `foreign_investment_ai_factor`, `cash_reserves_max`, `subsidized`).
- `production_method_groups/` all 16 files, every line (the mode of every one of 203 groups tabulated: 60 `most_productive`, 143 default).
- `production_methods/` all 16 files: every AI field (one `ai_value`, two `scoring_override`) read in place; every one of the ~400 methods
  parsed by a script into base-price input value, output value, employment and non-goods modifiers, and every line of `06_urban_center`,
  `07_government`, `11_private_infrastructure` and `12_subsistence` read; `05_military` only parsed (military slice).
- `company_charter_types/` 1–386 + doc; `company_types/` the doc and every `ai_will_do` / `ai_weight` / `ai_construction_targets` (grep,
  counted: 231 / 205 / 204; weights 3 on 204 flavoured companies, 100 on one); `decrees/00_decree.txt` 1–260 and 1499–2213 in full, the
  rest by its `ai_weight` blocks (political and military decrees); `scripted_effects/00_ai_decree_effects.txt` 1–141 (the decree AI's
  state ranking); `institutions/` all (no AI fields); `law_groups/00_laws.txt` (no AI fields); `laws/` every `ai_will_do`,
  `ai_enact_weight_modifier`, `ai_impose_chance` block (168 non-template blocks extracted by script; economic system, taxation, trade
  policy, land reform, welfare read in full, the rest skimmed); `treaty_articles/` the doc and the `ai` blocks of take_on_debt,
  transfer_money, prohibit_trade, no_subventions, no_tariffs, goods_transfer, foreign_investment_rights, acquire_monopoly, trade_privilege
  (the others grepped: diplomatic acceptance, belongs with diplomacy).
- `goods/00_goods.txt` 1–606 (no AI fields beyond `consumption_tax_cost`), `pop_needs/00_pop_needs.txt` all (tabulated),
  `buy_packages/00_buy_packages.txt` all 98 packages (sums and per-level growth checked by script; ×1.10 a level throughout).
- `script_values/`: `ai_script_values.txt` 1–808, `building_values.txt` 1–50, `company_values.txt` 1–61, `prestige_values.txt`,
  `game_values.txt` in full; every other file grepped for `ai_` names (diplomacy, JE, politics, military).
- Measurements used (no game time; existing saves only): vanilla 1.15.2 n=8 (`20261119_210048_g1152-vanilla8`), vanilla 1.15.1 n=10
  (`20261112_113429`), vanilla 1.13.11 n=16 (`20261030_233342`), mod `1.2.d4` n=2 (`20261127_114554`); scripts in
  `scratchpad\cfgaudit\g_tools\` (`pmvalue.mjs`, `autoshare.mjs`, `pp.mjs`, `stock.mjs`, `cash.mjs`, `bt.mjs`).

**How a building's `ai_value` enters the score** (project evidence, F78, F100 §3, F204 §4): it is an ADDITIVE base (default
`PRODUCTION_BUILDING_BASE_VALUE` / `GOVERNMENT_BUILDING_BASE_VALUE` 1000), beside 5,000 (× 1.5 for the private pool) per £ of predicted
weekly profit per employee and 0.25 (× 1.25) per £ of produced value at base prices, then multiplied by shortage, construction-time,
infrastructure and company factors. A 5,000-employee factory earning £800 a week scores about 1,200 on profit and ~400 on produced value, so
+1,000 of `ai_value` is worth roughly £670 a week of predicted profit on such a level, the size of its whole profit term.

## Flags (most likely to matter first)

### buildings: `building_power_plant` `ai_value` +4000 for a state with no power plant = 4000  (buildings/06_urban_center.txt:113–142, the add at 127)   [W1, W3]  severity: small · confidence: medium
- What it does: every state without a power plant (built or queued) scores its first level at 5,000 instead of 1,000; comment: "Need 1 level of
  Power Plants everywhere as its a local good and a prerequisite to enabling electricity PMs".
- Interacts with: the profit term (5,000 × 1.5 per £/employee; a power plant has only 1,000 employees, so its profit term moves fast),
  `REDUCE_SHORTAGE_MULT` ×5, the cost divisor. The condition is "no plant here", not "electricity is wanted here", so a state with no
  electric consumer gets the same +4,000 as an industrial one.
- Why weird: electricity is a local good; a plant in a state with no buyers sells into nothing, and the AI's prediction there (no market
  yet) is effectively at base price. In vanilla 1.15.x the result is measurable: power plants stand mostly EMPTY for two decades.
  | vanilla, per run | 1886 | 1896 | 1906 | 1916 | 1936 |
  |---|---|---|---|---|---|
  | 1.15.2 levels · staffed share · £ profit / level / week | 60 · 4% · −5 | 125 · 5% · −5 | 238 · 9% · 8 | 408 · 20% · 33 | 1,046 · 62% · 206 |
  | 1.15.1 (1906, 1936) | | | 229 · 7% · 3 | | 1,062 · 67% · 294 |
  | 1.13.11 (1906, 1936) | | | 181 · 97% · 105 | | 1,101 · 99% · 325 |
  In 1.15.2 1906, 217 idle levels a run × 400 points = 87k construction points (0.63% of the world's building stock of 13.7M points, 6.0%
  of all idle capacity, ~3 months of the world's construction at the 1896–1906 rate); 0.71% and 6.2% in 1916. Nearly all are single-level
  plants: over the 8 runs in 1906, 1,917 power-plant buildings stand in countries averaging ≤ 1.5 levels a plant, 1,532 of them in
  countries whose power plants lose money.
- Expected effect of the vanilla value: capital sunk into idle single plants ahead of demand; small on world GDP (well under 1%), but it is
  the largest idle-capacity item a single scripted value explains. In 1.13.11 the same value did no harm (plants staffed), so 1.15's hiring
  rules turned it from a bootstrap into waste.
- Older versions: the +4000 is identical in 1.13.11 and 1.15.1 (1.15 added the five-year-plan +2500 beside it); the empty plants appear in
  1.15.1 and 1.15.2 only.
- Project evidence: F298 §4 ("vanilla's desire for it is 1,000, +4,000 for a state's first"; proposal (2): power plants wanted where
  electricity is dear). The mod keeps the +4000 on its 1,600-point plant; under `1.2.d4` its plants are 59% staffed in 1906 (112 levels a
  run, £185 a level), so the mod's cost already contains it.
- A less weird value and the cheapest probe: condition the +4000 on demand, e.g. the state holds a building with an electricity-requiring
  method unlocked, or `sg:electricity` priced above base (F298's proposal); probe: a vanilla-defines continuation is not enough (buildings
  file), so a two-arm continuation from a kept vanilla 1886 save, five years, read power-plant levels, staffing, construction points and
  electric-method adoption.

### buildings: `building_port` `ai_value` has no base value = 0 (2,000 only for Russia's Baltic Russification)  (buildings/11_private_infrastructure.txt:25–40)   [W7, W1]  severity: small (unknown) · confidence: medium
- What it does: the block starts with an `if` and no `value = …`, so the script value is 0 wherever the Russian JE condition fails. Every
  other scripted `ai_value` block in `buildings/` opens with an explicit `value =` line (1000, railway 2000; the power-bloc statue's
  deliberate `value = 0`); the port's is the only one without (checked by script).
- Interacts with: the additive base of the production-building score (default 1000 when NO `ai_value` is scripted). The port's first level
  per state comes from a hard-coded provisioning path that ignores `ai_value` (F66 addendum 2: `ai_value = 50` and `−2000` changed nothing),
  but expansions beyond it are scored normally.
- Why weird: 1.13.11 had no port `ai_value` at all (default 1000); 1.15 added the Russification bonus and dropped the base with it. A port
  level (1,000 employees, profit £186–272 a week in 1.15.2) scores about 1,400–2,000 on profit + 140 on produced value; without the base it
  loses a third or more of its score against every other building, so profitable ports are expanded less, a fixed preference against a building that
  carries infrastructure, merchant marine and world-market-hub score.
- Expected effect of the vanilla value: fewer port expansions. Port levels a run: 1906 1,072 (1.13.11) → 972 (1.15.1 and 1.15.2); 1936
  2,505 → 2,236 / 2,047; profit per level up (164 → 250–272 in 1906), consistent with under-building — but 1.15's trade rework confounds it.
- Older versions: 1.13.11 no `ai_value` (default 1000); 1.15.1 = 1.15.2.
- Project evidence: none on the 1.15 block; F66 for the provisioning path. The mod does not own `buildings/11_private_infrastructure.txt`,
  so the mod inherits the 0.
- A less weird value and the cheapest probe: `value = 1000` at the top of the block (1.13.11's behaviour); a two-arm continuation from a
  kept vanilla 1866 save, ten years, read port levels, merchant-marine price and coastal infrastructure.

### production_method_groups: `pmg_automation_building_munition_plant` `ai_selection` = most_productive  (production_method_groups/01_industry.txt:347–356; its base group 337–345 likewise)   [W7, W1]  severity: small · confidence: medium
- What it does: the munition plant's automation line (off / rotary valve engine / assembly lines) is chosen by the `most_productive` logic,
  which shares the base value and stickiness with the profit logic but not its profit term (F306 §6, F308 §2). Every other automation
  group in the game — including `pmg_automation_building_arms_industry`, which carries the SAME two methods for arms and artillery — uses
  the default profit logic.
- Interacts with: `PRODUCTION_METHOD_*` defines (overridden by the mod), method stickiness. The methods add £460–550 a week of inputs at
  base prices and save 2,000–2,500 of 5,000 jobs, with no output change, so the choice is pure profit-versus-wages; a logic that does not
  read profit cannot make it.
- Why weird: a copy of the base group's header — its texture is `mixed_icon_base.dds`, where the arms automation group's is
  `mixed_icon_automation.dds`. Measured: in vanilla the employment term lets the two logics agree (automated levels 1936: munitions 89%,
  arms 89%, artillery 83%; 1916 70 / 68 / 68%). With the employment term at 0 (the mod since `1.2.d4`) they part at t2: in `1.2.d4` (n=2,
  1936) the munition t2 rung (explosive shells) runs 8% automated with no assembly lines, against 31% on arms t2 (repeaters; 42% on t3) and
  21% on artillery t2 (breech loaders; 33% on t3) under the profit logic; at t1 they agree (munitions 19%, arms 15%, artillery 9%). The
  base group's `most_productive` presumably also takes explosive shells over percussion caps whenever unlocked, though shells beat caps only
  while ammunition sells above 0.70 of base (inputs at base, same staffing) — and munition plants are among the worst-staffed factories in
  vanilla (36% in 1906; 219 of 489 country aggregates losing money).
- Expected effect of the vanilla value: none visible in vanilla; in the mod, munition automation stops following profit (direction:
  under-automation where it pays). Small: ~500 munition levels a run.
- Older versions: same in 1.13.11 and 1.15.1.
- Project evidence: F306 §6, F307, F308 §2 for the most_productive logic in general; none on this group. The mod copies the mode onto its two
  munition automation groups (`mod/common/production_method_groups/zzz_pm_rehaul_secondary_groups.txt:364–380`, via
  `tools/emit_secondaries.mjs:430`).
- A less weird value and the cheapest probe: drop the line (default most_profitable), in vanilla and in the mod's emitted copies; no game
  time first — F306's reconstruction (`pairs_mp.mjs`) on the `1.2.d4` saves gives the profit of the automated against the unautomated
  munition levels; then, if it matters, a continuation of a kept 1914 mod save, two years.

### building_groups: `economy_of_scale_ai_factor` = 1.5–5.0 per group  (building_groups/00_building_groups.txt:53, 65, 77, 104, 156, 217, 255, 299, 323, 343, 361, 383, 425, 450, 476, 529, 618, 646)   [W2, W7]  severity: unknown · confidence: low
- What it does: undocumented (the file's header lists every other field but not this one). By its name, the AI's weight on the economy of
  scale a new level would add: heavy, military industry, ship construction, construction sectors 5.0; urban facilities, whaling, oil 4.0;
  light industry, plantations, mining, government 3.0; fishing 2.5; agriculture, ranching, logging, rubber, infrastructure 2.0; power 1.5.
- Interacts with: `economy_of_scale = yes` (the throughput bonus per level, which already raises the building's profit and so its profit
  term), the cost divisor, the state-selection factors.
- Why weird: if it multiplies the economy-of-scale gain inside the AI's predicted profit, the gain is counted once by the profit term and
  again ×1.5–5 here (W2), which concentrates capital in already-large buildings beyond what the throughput pays; the spread (5 for heavy
  industry against 1.5 for power) has no visible logic (W7). If it means something else, it may be fine.
- Expected effect of the vanilla value: unknown; direction, if W2 holds: over-concentration and a higher share of capital in the largest
  existing sites, relevant to the mod's misplaced-capital reading (§2.4).
- Older versions: same in 1.13.11 and 1.15.1.
- Project evidence: none found (the mod's `tools/emit_building_groups.mjs` can already change these fields; only
  `foreign_investment_ai_factor` was ever tested, F179).
- A less weird value and the cheapest probe: 1.0 on every group (the identity, if it is a multiplier); one continuation of a kept save
  through `emit_building_groups.mjs`, two years paired, read where new levels go (expansions of the largest building vs new sites) and
  misplaced capital.

### building_groups: `cash_reserves_max` = 25000 a level (10000 for owner buildings)  (building_groups/00_building_groups.txt:36, 91, 143, 208, 233, 404, 416, 444, 655; 594)   [W5]  DESIGN · severity: small–medium · confidence: low
- What it does: the most £ a building may hold per level in cash reserves; the fill rate is set by NEconomy (26–78 weeks, 25–50% of
  weekly profit; 12.5–25% for owner buildings — another slice).
- Interacts with: `COUNTRY_MIN_CREDIT_*` (reserves add to the country's credit limit), `BUILDING_PROFIT_TARGET_TO_WITHDRAW_CASH` (reserves
  cover losses), hiring overrides (`BUILDING_PAUSE_HIRES_CASH_RESERVES_THRESHOLD`).
- Why weird: measured stock in vanilla 1.15.2 (n=8): building cash = 1.19 × world GDP at the 1837 start, 0.92 in 1866, 0.83 in 1896, 0.63 in
  1936, two to four times the investment pool (0.21–0.32 × GDP); levels sit at £21–29k (the cap) in mines, farms, plantations, railways and
  urban centres, manor houses at £10–11k. Each new level withholds its first ~£25k of profit from dividends and the pool (≈ 1% of world
  GDP a year in growth of the stock, £26M a run a year on average, £44M in 1896–1936). The modelled gains (a loss buffer, credit) are real,
  but a buffer of ~50 weeks of a level's wages is far above what keeps a building staffed through a bad season.
- Expected effect of the vanilla value: slower reinvestment (a hoard outside the pool the mod measures); small to medium on growth, larger
  in fast-growing economies, which add the most new levels.
- Older versions: same in 1.13.11 and 1.15.1.
- Project evidence: none found on the reserve stock (the hoard work, §10.79 / §10.120, reads the investment pool only).
- A less weird value and the cheapest probe: 5,000 a level; a continuation of a kept vanilla 1886 save, five years, paired, read building
  cash, pool, construction delivered, downsizing and world GDP (the buffer's purpose shows as layoffs if it is too small).

### company_charter_types: `monopoly_charter` `ai_weight` = 50 against 10 for the investment, industry and trade charters  (company_charter_types/00_company_charter_types.txt:85–118; the others 27–70, 134–177, 196–239)   [W1]  severity: small · confidence: low
- What it does: when a company is prosperous (≥ 50) and makes prestige goods, the AI picks the Monopoly Rights charter five times as
  readily as any other.
- Interacts with: `NEconomy.MONOPOLY_PRICE_IMPACT` 0.2 (the good's price rises up to +20% with the monopolised share of supply),
  `NAI.PRODUCTION_BUILDING_AUTONOMOUS_INVESTMENT_COMPANY_MONOPOLY_MULT` 3.0, the charter's 100-authority upkeep; the localisation: no other
  private actor may build further levels of the building type.
- Why weird: the charter restricts who may build (other owners' capital must go elsewhere) and adds a price markup that downstream buyers
  pay; the only gains are the company's (prosperity, dividends). Nothing in the weights reads whether the restriction or the markup pays the
  country. The project already removed the same markup at world-market level (§10.102, F241).
- Expected effect of the vanilla value: more monopolies than the other charters, dearer prestige-good inputs; small (prestige goods are
  rare). The save summaries do not record charter types, so the frequency is unmeasured.
- Older versions: same in 1.13.11 and 1.15.1.
- Project evidence: F241 (the world-market monopoly markup); none on the charter.
- A less weird value and the cheapest probe: 10, like the others; first count monopoly charters in melted saves (no game time).

## Borderline (noted, not flagged)
- `building_tooling_workshop` `ai_value` = 2000 "Tools are very important" (01_industry.txt:193–208): +1,000 ≈ £670 a week of predicted
  profit, re-weighting what the shortage and wanted-industrial-goods terms already price (W2), but vanilla tooling is not a loser (93% staffed,
  £808 a level a week in 1906); moot in the mod (a craft at 800 and the rung ladder).
- `building_gold_mine` `ai_value` = 5000 (03_mines.txt:162): exempt by the mod's ruling (§2.4); vanilla gold mines 96% staffed, £787 a level.
- `building_railway` 2000, canals 100,000, skyscraper 50,000, monuments 10,000, university 2000, power-bloc statue up to 15,000: buy
  infrastructure, a strait, bureaucracy, prestige, innovation; railways 88% staffed and profitable in 1906.
- `building_construction_sector` `ai_value` = 1000 "should generally be preferred over other equal-priority spending items"
  (13_construction.txt:19): equals `GOVERNMENT_BUILDING_BASE_VALUE`, so the comment's preference does not exist (W7, cosmetic).
- `law_industry_banned` `ai_will_do` = traditionalism OR literacy < 0.4 (laws/01_economic_system.txt:331–336): a verbatim copy of
  agrarianism's gate on a law that demolishes all heavy industry (W7); 0 countries hold it in any 1936 save of the 8 vanilla runs.
- `pm_anchorage` `scoring_override` = world_market_hub_status (11_private_infrastructure.txt:4; 1.13.11: `low_pop_method = yes`): the AI puts
  ports in hub-less market areas on a method with no merchant marine and no infrastructure; plausibly a cheap hub holder, effect unmeasured.
- `most_productive` on market-selling groups — shipyards' base, firearms, foundries, munitions' base, the art academy, trade-centre quantity
  (pmg 01_industry 231/302/323/337, 06_urban_center art academy, 11_private_infrastructure trade centre): with inputs at base and equal
  staffing, each next method stays the more profitable down to output prices of 0.25–0.66 of base (arms, artillery) and 0.70 (shells); foundries' iron and bronze methods have
  the same output and input value, so that choice cannot follow copper against iron prices. The mod's own main groups carry no mode.
- Urban centres' street lighting and public transport, railways' passenger carriages: known — F306–F312 and §10.138–§10.139.
- `investment_scores` of manor houses (manufacturing, mining, power, infrastructure 0) and financial districts (manufacturing × 0.1 under
  Traditionalism) (11_private_infrastructure.txt:385–497, 520–770): a fixed class preference of ownership; whether it steers what is BUILT or
  only who owns it is unknown (W1 if the former).
- `foreign_investment_ai_factor` 0.25 (manufacturing) to 1.25 (plantations): sends exported capital to raw extraction; measured, F178–F179
  (1.0 on manufacturing not adopted).
- `ai_nationalization_desire` 0.5 on railways "since they are likely to need subsidies anyway" (11_private_infrastructure.txt:55): premise
  contradicted in 1.15.2 (railways earn £320 a level a week, 88% staffed); nationalisation is a transfer, not lost output.
- Five-year-plan +2500, the Tsar's, Metternich's, Korea, British-dictate and railway-JE bonuses (+2,000–10,000): story goals with rewards.
- Company `ai_construction_targets` (204 companies, 261 targets at level 5): a bounded push toward a formation requirement; measured
  (F100, §10.68, §10.122).
- `pm_aeroplane_production` / `pm_tank_production` lose £440 / £650 a week at base (automobiles at 100 turned into aeroplanes / tanks at 80):
  only wartime prices make them pay; the profit logic guards them. `pm_hardwood` −£100 at base, likewise.
- `decree_encourage_resource_industry` (decrees:1987–2087): the AI's building count omits `bg_rubber`, which the modifier boosts (W7, trivial).
- Comment and value disagree, cosmetic: coal-fired plant coal 15 "# 600", oil-fired oil 20 "# 1000", principle steam trains "# 300/150/750"
  for 360/180/900, butchering tools "# 60" for 80; buy package wealth_17 "Sum = 690" for 694.
- Cross-slice (military): `ai_script_values.txt:676–719` ship-mod curve — the comment says a neutral market keeps the weight "with default
  thresholds (1.25 / 0.75 / 2.0)" but the values are 1.75 / 0.75 / 1.5 (neutral → ×1.125), and "multiplier = 0" at reject is coded ×0.1;
  `prestige_values.txt`: a subject's navy earns 0.01 prestige a point against the owner's own 0.0077, while a subject's army earns 1/60 of
  the owner's (comment: the own value is after a hit-point rescale, so the units may differ).

## Coverage (every group of keys in the slice)
| lines | keys (first … last, count) | what the group does | verdict |
|---|---|---|---|
| buildings/01_industry 3–775 | food … munition plant, 17 types: `ai_value`, `ai_nationalization_desire`, `required_construction`, `possible`, `ownership_type` | manufacturing desire (1000; tooling 2000; JE adds) | tooling borderline; rest fine |
| buildings/02_agro 3–283 | rye … vineyard, 7 types | farm desire 1000 + five-year plan | fine |
| buildings/03_mines 1–220 | coal … copper, 7 types | mine desire 1000 (+Korea JE), gold 5000 | fine (gold exempt) |
| buildings/04_plantations 3–336 | coffee … silk, 10 types | 1000 + British-dictate / Korea JE | fine |
| buildings/05_military 3–172 | barrack … army logistics, 6 types | military buildings (naval fortification 1000 + JE) | military slice; fine |
| buildings/06_urban_center 3–153 | urban centre, art academy, power plant | art 1000 + JE; power plant +4000 first level | **flag (power plant)** |
| buildings/07_government 2–199 | administration, university, skyscraper | 1000 / 2000 / 50000 | fine |
| buildings/08_monuments 1–1669 | 50 monuments, statue | 10000 (statue by population and rank); unique | fine |
| buildings/09_misc_resource 1–107 | logging … oil rig, 5 types | no `ai_value` (default 1000) | fine |
| buildings/10_canals 1–139 | Suez, Panama, Kiel | 100000, unique | fine |
| buildings/11_private_infrastructure 3–778 | port, railway, trade centre, manor house, financial district | port 0 base; railway 2000 + JE; investment_scores | **flag (port)**; scores borderline |
| buildings/12–15 | subsistence ×5 (`min_raise_to_hire` 0.30), construction sector 1000, company HQs, cossack host | non-buildable; government sector | fine (comment W7 borderline) |
| building_groups 1–789 | bg_manufacturing … bg_sugar_plantations, ~70 groups | EoS AI factor, foreign-investment factor, cash reserves, subsidized | **flags (EoS factor, cash reserves)**; FDI borderline |
| production_method_groups (16 files) | 203 groups | `ai_selection`: 60 most_productive (military, government, monuments, ports, railways, trade centres, owner buildings, munitions, shipyards, art) | **flag (munition automation)**; market-selling groups borderline |
| production_methods/07_government 1–403 | simple organisation … airship mooring | the one `ai_value` (10, justified) | fine |
| production_methods/11_private_infrastructure 1–581 | anchorage … clergy ownership | two `scoring_override`s | borderline (anchorage) |
| production_methods, all 16 files | ~400 methods: recipes at base prices | labour savers negative on goods by design; three conversion methods negative | borderline only |
| company_charter_types 1–386 | investment / monopoly / industry / trade / colonization | `ai_possible`, `ai_weight` 10 / 50 / 10 / 10 / 0–50 | **flag (monopoly 50)** |
| company_types (23 files) | 231 `ai_will_do`, 205 `ai_weight` (3), 204 `ai_construction_targets` | company formation | borderline (measured) |
| script_values/company_values 1–61 | prosperity target / increase / decrease | prosperity from productivity, employed levels, executive | fine (not AI) |
| decrees 1–2849 | 22 decrees' `ai_weight` | road maintenance by infrastructure; encourage-industry by state rank (top 5, +100…+20); political ones by turmoil and strategy | fine (rubber omission trivial) |
| scripted_effects/00_ai_decree_effects 1–141 | the monthly state maps | ranks states by group levels (subsistence at half weight, consistent with the comment) | fine |
| institutions 1–51 | 7 institutions | modifiers only, no AI fields | fine |
| laws (25 files) | 146 `ai_enact_weight_modifier`, 63 `ai_will_do`, 38 `ai_impose_chance` | petitions +750; exit Traditionalism / Serfdom / land tax +1000 after three techs; JE +1,000–10,000 | fine (industry-banned copy borderline) |
| law_groups 1–183 | enactment days, approval multipliers | pacing | fine |
| treaty_articles (33 files) | `ai` blocks: acceptance scores, evaluation chance, quantity values | diplomacy; debt, money, goods and trade articles checked for sign and unit errors, none found | fine (diplomacy slice) |
| goods 1–606 | 51 goods: cost, local, fixed_price, consumption_tax_cost, obsession | no AI fields | fine |
| pop_needs 1–488 | 16 needs, 49 entries | budget split by sell-order share; unchanged since 1.13.11 | fine (closed lever, §2.1) |
| buy_packages 1–1524 | wealth_1 … wealth_99 | spending ×1.10 a level | fine |
| script_values/ai_script_values 1–808 | strait weights, military reach, ambitions, army / marine / navy sizes, ship mods, decree levels | the economic lines (strait, decree targeting) fine; military to the military slice | fine; cross-slice W7 noted |
| script_values/building_values 1–50 | construction costs 25 … 6000; urbanisation | cost table (canal 5000, monument 2500, very high 800 …) | fine |
| script_values/prestige_values, game_values, others | prestige per power projection; enums; JE / diplomacy values | not economic AI | cross-slice note |
