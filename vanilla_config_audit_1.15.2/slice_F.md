# Slice F: AI strategies (`common/ai_strategies/`, game 1.15.2)
Lines / files read: every line of `00_default_strategy.txt` 1–11,322; `01_admin_strategies.txt` 1–849; `02_diplomatic_strategies.txt` 1–4,140;
`02_subject_diplomatic_strategies.txt` 1–614; `03_political_strategies.txt` 1–2,103 (19,028 lines, full coverage). Also read, because the strategies
call them: `common/script_values/ai_script_values.txt` 1–809 (wanted army / marines / navy sizes), `common/defines/00_ai.txt` 700–1000 and 1105–1160
(how the engine weighs stances, group weights and subsidies), `common/building_groups/00_building_groups.txt` (group parents). Compared with
1.13.11 and 1.15.1 by diff. The mod's copies (`mod/common/ai_strategies/00_default_strategy.txt`, `01_admin_strategies.txt`) diffed against vanilla.

**Measured evidence used below** (my reading, not a finding): vanilla 1.15.2's eight centuries (`20261119_210048_g1152-vanilla8`, the current
`VANILLA_REF`), yearly save summaries, world aggregates by building class (summed over countries and over the eight runs, so only ratios are
quoted) and per-country medians over the runs. Scripts:
`…\scratchpad\cfgaudit\f_work\bg.mjs`, `mil.mjs`, `mil2.mjs`. "Profit" is the summary's `profit` (pre-distribution, weekly £); va_out is base-priced output.

| class (vanilla 1.15.2, world) | profit £/level/wk 1880 · 1910 · 1935 | profit £/wk per 1,000 construction pts 1880 · 1910 · 1935 | va_out £/level/wk 1910 | profit ÷ va_out 1910 | share of levels in loss-making (country, type) pairs 1880 · 1910 · 1935 |
|---|---|---|---|---|---|
| farms (bg_staple_crops, 10,000 workers a level) | 153 · 182 · 201 | 763 · 912 · 1,006 | 1,041 | 0.18 | 0 · 0 · 0 |
| light industry | 726 · 792 · 764 | 1,210 · 1,321 · 1,273 | 4,281 | 0.19 | 0.01 · 0.01 · 0.01 |
| heavy industry | 505 · 914 · 857 | 631 · 1,142 · 1,072 | 5,176 | 0.18 | 0.05 · 0.03 · 0.02 |
| military industry | 217 · 209 · 233 | 346 · 329 · 361 | 2,674 | 0.08 | 0.24 · 0.19 · 0.12 |
| mining | 379 · 506 · 614 | 947 · 1,265 · 1,535 | 3,406 | 0.15 | 0.04 · 0.02 · 0.01 |
| plantations | 584 · 557 · 612 | 2,919 · 2,783 · 3,058 | 2,182 | 0.26 | 0 |
| ranching / fishing | 194 / 348 · 275 / 373 | 969 / 1,738 · 1,377 / 1,864 | 1,330 / 2,128 | 0.21 / 0.18 | 0 |

Small arms sell at 0.89 / 0.76 / 0.70 of base (1880 / 1910 / 1935, mean of the eight tracked markets), artillery at 0.82 / 0.79 / 0.80; clothes and
furniture at about 1.0, engines at 1.28–1.40.

## Flags (most likely to matter first)

### `goods_stances` — the default list (`wants_high_supply` on 21 goods) and the admin strategies' lists (13–18 more each)  (00_default_strategy.txt:6514–6672; 01_admin_strategies.txt:14–34, 125–135, 217–310, 416–499, 683–691, 770–795, 822–831)   [W1, W2, W3]  severity: large · confidence: medium
- What it does: a stance makes a good "favoured" for that country. The engine then adds `PRODUCTION_BUILDING_FAVORED_GOODS_FACTOR` 0.5 per £ of a
  building's favoured output to its construction score, `PRODUCTION_METHOD_FAVORED_GOODS_FACTOR` 0.25 (`…_MILITARY_…` 0.5) per base cost × unit to a
  method's score, `GOVERNMENT_BUILDING_FAVORED_GOODS_FACTOR` +25% per favoured output, ×1.5 to the share-of-supply part of a subsidy score, the
  high-price bonus 0.75 instead of 0.25, and ×1.25 / ×0.25 on treaty trade value by direction. The stance itself never reads a price or a profit.
  - Default, for **every** country once the technology is held: small arms (line infantry), artillery (artillery), ammunition (general staff),
    radios, aeroplanes and tanks (major powers and up), clippers / man-o'-wars / steamers / ironclads (majors with a port), paper and telephones
    (with a government administration), electricity and copper (electrical generation), oil (combustion engine), coal and engines (railways), dye and
    silk (with a textile mill), hardwood (with a furniture manufactory), grain (only in famine).
  - The admin strategy adds (one always runs): industrial expansion — rubber, oil, dye, silk, tools, coal, iron, steel, lead, sulfur, wood, sugar,
    copper `wants_high_supply`, explosives and fertilizer `wants_export`; resource expansion — tools, explosives `wants_high_supply`, coal, iron, oil,
    lead, wood, hardwood, sulfur, copper `wants_export`; agricultural / plantation / colonial / Montenegro — their crops and raw goods.
    An industrial-expansion major after electrification favours about 28 goods: the whole extraction, heavy-industry and military chain, and none of
    clothes, furniture, groceries, glass, liquor, wine, porcelain or luxuries.
- Interacts with: `PRODUCTION_BUILDING_GOODS_PROFIT_FACTOR` 5,000 per £ of profit ÷ employees a level (×1.5 for the investment pool), i.e. ≈ 1.5 × weekly
  profit per level for a 5,000-worker factory; `PRODUCTION_BUILDING_PRODUCED_VALUE_FACTOR` 0.25 (×1.25); `…OUTPUT_WANTED/NEEDED_INDUSTRIAL_GOODS_FACTOR`
  0.25 / 0.5 (×4 for the pool) and `…MILITARY_GOODS_FACTOR` 0.25 / 0.5 (×1.5), which already reward the same goods by whether the country under- or
  over-produces them (other slices' defines; all additive in the score).
- Why weird: at realised prices profit is 8–26% of base-priced output (table), so a flat 0.5 × output outweighs the profit term wherever it applies.
  Pool-built level, 1910 world averages: military industry profit term 1.5 × 209 ≈ 314 against favoured 0.5 × 2,674 = 1,337 (4.3×), before the
  wanted/needed military term adds another 1,000–2,000; mining 759 against 1,703 (2.2×); heavy industry 1,371 against 2,588 (1.9×); light industry
  1,188 against 2,140 (1.8×). A loss of £100 a week a level (deficit factor 10,000 ÷ 5,000 workers = −200) is outweighed by any favoured output above
  £400 a week. The favoured goods are mostly industrial inputs the needed/wanted-industrial term already scores (W2), and the scored quantity is
  output value, base-priced at least in the method sibling's wording (W3). The visible result in vanilla 1.15.2: the military industry, favoured by
  every country from 1836, earns the least of any class per construction point (329–361 £/wk per 1,000 points against 1,210–1,321 for light
  industry), has 12–24% of its levels in loss-making country-type pairs (others ≤ 5%), and its goods sell at 0.70–0.89 of base — built past demand.
  Nothing in the game pays for "high supply" as such (shortages are scored separately by `PRODUCTION_BUILDING_REDUCE_SHORTAGE_MULT`).
- Expected effect of the vanilla values: capital tilted from consumer goods to extraction, heavy and military industry regardless of return; more
  loss-making military plants; probably lower GDP. Not measured; the PM-side analogue (`PRODUCED_VALUE` 0.25) cost 4–10% of world GDP in a year (F308).
- Older versions: the default list in 1.13.11 had 17 goods (no radios, telephones, oil or copper); paper had no administration condition
  (`total_population ≥ 1M`, no traditionalism instead). 1.15.1 = 1.15.2. Admin lists: 1.15 added copper and the Tsar-point/JE-conditional entries.
- Project evidence: the user kept 1.15.1's new radio, telephone and oil stances (BALANCE_FRAMEWORK §10.111.4, "keep all three"); no measurement of
  the favoured-goods terms. The mod's copy is vanilla's but for the textile/furniture triggers (`pmr_has_textile_nc`, `pmr_has_furniture_nc`).
- A less weird value and the cheapest probe: keep the stances (a ruled list) and zero their weight: `PRODUCTION_BUILDING_FAVORED_GOODS_FACTOR` 0,
  `PRODUCTION_METHOD_FAVORED_GOODS_FACTOR` 0, `…_FAVORED_MILITARY_GOODS_FACTOR` 0, `SUBSIDIZE_FAVORED_GOODS_MULT` 1 — a defines-only continuation
  (§10.118.1) from kept 1890 and 1910 saves, 2 and 5 years, paired against vanilla's defines; read world GDP, construction points by class,
  military-industry levels, profit and prices. Strategy-side alternative (needs a build): strip the non-military `wants_high_supply` entries.

### `building_group_weights` — default `bg_agriculture` 1.25; agricultural expansion farms 2.0 / manufacturing 0.5; placate population farms 2.0 / manufacturing 0.25; military-industry 1.5 in four diplomatic strategies  (00_default_strategy.txt:6494–6496; 01_admin_strategies.txt:6–12, 137–140, 205–210, 501–507, 674–681, 758–764, 810–816; 02_diplomatic_strategies.txt:119, 347, 681, 1068, 1345, 1832–1835, 2132, 2413, 2599, 2770, 3013, 3376, 3684, 3992–3995; 02_subject_diplomatic_strategies.txt:46–49, 246–249)   [W1]  severity: medium · confidence: medium-low
- What it does: multiplies the AI's whole construction score for a building group; weights from the default and every active strategy multiply.
  The same weights feed company choice (`COMPANY_TYPE_BUILDING_GROUP_WEIGHT_IMPACT` 1.5).
- Interacts with: the profit term (per worker, not per construction point; only the pool divides by 1 + 0.001 × cost); the stances above.
- Why weird: a fixed preference by group, blind to what the group earns. With the default 1.25 an agricultural-expansion country scores a farm × 2.5
  and a factory × 0.5, a 5× tilt; placate population (traditionalism) a 10× tilt. In vanilla 1.15.2 a farm level earns 153–201 £/wk over 10,000
  workers, a light-industry level 726–792 over 5,000 — about 9× the profit per worker — and farms earn 0.60–0.76× light industry per construction point
  (763–1,006 against 1,210–1,321). So the weights rank first the civilian investment that pays least per worker and per point. The selection makes it
  common: for a country in East Asia, the Middle East or Central Asia under 20% literacy, agricultural expansion weighs 30 × 1.5 × 1.5 = 67.5 (101
  with strong landowners) against resource expansion's 10 and industrial expansion's 10 × 0.5 × 0.5 = 2.5 (plantation economy 10–15) — three to
  four in five such countries draw it (the pick is weighted-random). The 1.5 on `bg_military_industry` (Germany's and Bulgaria's
  unification, and every subject with liberty desire ≥ 25 or ≥ 50) boosts the class with the lowest return of all. Plausible reasons exist
  (low literacy as a proxy for unstaffable factories — but `PRODUCTION_BUILDING_MISSING_QUALIFICATIONS_MULT` is "disabled for now", and staffing is
  scored separately; a traditionalist state placating rural pops), hence the low-medium confidence.
- Expected effect of the vanilla values: less manufacturing and more farming in the low-literacy world than profit would choose; lower GDP there.
  Plantations (best per point, 2.8–3.1k) are weighted up too, which is not value-destroying.
- Older versions: 1.13.11 = 1.15.1 = 1.15.2 (default 1.25 and every admin weight unchanged).
- Project evidence: none on these weights (BALANCE_FRAMEWORK §10.80-neighbour costs a `bg_construction` weight as a lever, not built). The mod keeps
  vanilla's weights; its memory note "agriculture is a cost lever" concerns the mod's own costs.
- A less weird value and the cheapest probe: default `bg_agriculture` 1.0 and the admin strategies' manufacturing 0.5 / 0.25 → 1.0 (strategy file,
  needs a build): a vanilla + telemetry continuation from a kept 1850 save, 5 years, against vanilla; read construction points by class and GDP in the
  low-literacy Old World (the summaries do not record which strategy a country holds — note it before reading).

### `wanted_construction_output` — the target follows the pool's weekly income, not its stock: (pool income − 7,500) ÷ 750 + government income ÷ 5,000 (≤ 200) + population ÷ 2M (≤ 100) + rank (GP 75)  (00_default_strategy.txt:5552–5688)   [W5]  severity: medium (small in vanilla) · confidence: high
- What it does: the number of construction points the AI keeps sectors for; its ratio to actual sets the priority of building more.
- Interacts with: `MONEY_SPENDING_CONSTRUCTION_CRITICAL/EXCESSIVE_THRESHOLD` (0.75 / 1.05; the mod 1.0 / 2.0), `…TOO_LARGE_INVESTMENT_POOL_FACTOR`, the
  52-week rule — measured to leave no mark on the level (F297 §2).
- Why weird: a pool of three years' GDP gets the same sectors as an empty one; the constant terms that make the formula spend small pools fade as the
  flow grows, so above £2M a week only 0.75–0.79 of the inflow is spent (vanilla 1.13.11 / 1.15.2; F297 §5). Also: × 0.5 under traditionalism and ×
  (1 − diplomatic-pact expense ratio) cut the capacity the private pool needs too.
- Expected effect: hoarding where labour is left; in vanilla the hoarders have run out of labour, so little is lost; in the mod it starves work queued.
- Older versions: identical text but the five-year plan × 1.5 and the under-250k × 0 (F297).
- Project evidence: F297; the mod adds a pool-stock term (pool − 0.1 × GDP) ÷ 58,500 (BALANCE_FRAMEWORK §10.135; mod copy line ~5586).
- A less weird value and the cheapest probe: the mod's §10.135 term on vanilla, a continuation from a kept 1905 save, 5 years, read pool ÷ GDP and GDP.

### `wanted_army_size` / `wanted_navy_size` (→ `wanted_army_size_script_value`, `wanted_navy_size_script_value`) — sized on population and income, no threat term  (00_default_strategy.txt:6073–6076, 6107–6109; ai_script_values.txt:147–351, 450–587)   [W6, W5, W7]  severity: medium (by money), unknown (by GDP) · confidence: low
- What it does: barracks = min(pop ÷ 250k, 4) + pop ÷ 250k + unincorporated ÷ 1M + 25 (GP) / 10 (MP), capped at 200, + income × (1 − coastal share ÷ 4) ÷ 2,500
  (uncapped), × 0.8 per general staff / trench works / NCO training / mobile armor, × strategy factors. Naval administrations = coastal pop ÷ 500k +
  … (≤ 100) + income × coastal share ÷ 5,000 (uncapped) + 100 for Britain / 25 GP / 10 MP, × 0.75, × 1.15 · 1.25 · 1.25 · 1.15 = 2.07 by battleships.
- Interacts with: `MONEY_SPENDING_MILITARY_EXCESSIVE_THRESHOLD` 2.0 (an army up to twice the wanted size is never a cutting target — the Qing held
  434 barracks in 1850 against a formula of about 260), `MONEY_SPENDING_NAVY_MIN_NEEDED_SAILORS_FACTOR` 1.25, the supply-ship rules.
- Why weird: force size is a fixed share of income with no reference to rivals, wars or threat, and nothing tapers it. Vanilla 1.15.2, medians of 8 runs,
  military goods + wages ÷ displayed GDP: 1850 France 13%, Prussia 12.5%, Russia 13%, Sweden 16%, the Netherlands 16%, Denmark 15%; 1935 Britain 9.7%
  (184 barracks, 710 naval administrations, 505 logistics centres), Spain 12%, Portugal 12%, Denmark 14%; the USA 2–3% throughout. Military spending
  is 30–100% of tax income for most European states. The army's tech factors hold its cost (× 0.41 by the 1930s, "expensive and should be smaller"),
  the navy's hold its ship count while ships get dearer (× 2.07) — inconsistent siblings (W7). The game does model gains (security, the AI's army
  comparison, prestige from power projection), hence low confidence. (The Qing figure is my estimate, with income read as the summary's tax income.)
- Expected effect: soldiers and sailors withdrawn from the workforce (Britain 1886, run 1: 474k soldier workers, 3.6%) and goods bought for upkeep; lower GDP
  in labour-short states; finances strained in minors.
- Older versions: same formula since 1.13.11 but the navy's tech factors (1.13.11: × 1.15 · 1.25 · 1.25 = 1.80; 1.15 added pre-dreadnought 1.25 and
  turned battleship to 1.15 → 2.07) and the 1.15 JE multipliers.
- Project evidence: none found.
- A less weird value and the cheapest probe: halve the income terms (÷ 2,500 → 5,000; ÷ 5,000 → 10,000) in `ai_script_values.txt`; a vanilla + telemetry
  continuation from a kept 1880 save, 5–10 years; read military ÷ GDP, GDP, war outcomes and prestige rank.

## Borderline (noted, not flagged)
- `subsidies` (00_default_strategy.txt:6501–6510; admin 212–215, 409–414, 766–768, 818–820): power plants, railways, ports `must_have`, shipyards
  `should_have`; tooling workshops and explosives factories `wants_to_have` (resource expansion; `nice_to_have` in 1.13.11), the four mines (industrial
  expansion), tooling (colonial). Since 1.15.1 a ceiling (only losing, needed buildings): vanilla 1.15.2's 1935 saves, summed over the eight runs,
  hold 139 heavy, 100 mining and 28 light-industry subsidised levels of ~446k production levels (0.06%). Whether a strategy's block merges with or replaces the default's is unsettled (MODDING_NOTES); under replace, resource/industrial
  expansion countries lose infrastructure subsidies (W7). The mod overrides: dams `must_have`, tooling/explosives `none` (§10.92), mine rungs added.
- `desired_tax_level` medium / max high / min low (109–111; placate population low / medium / very low, admin 670–672): one target whatever the
  treasury; Britain's money reaches 8% and the USA's 21% of GDP by 1935 (medians) at the same target — possibly idle cash (W5), mechanism unknown.
- `ship_construction_output_multiplier` 10 (6120–6122) and `wanted_num_supply_ships` = navy × 20 (6113–6116): units undocumented (10 × the upkeep of
  the wanted navy?); supply ships are capped by `SUPPLY_SHIP_CONSTRUCTION_MAX_INCOME_FRACTION` 0.1.
- `wanted_naval_fortification_levels` (6307–6361): up to 5 a state for any port + shipyard + capital / hub / strait; Britain 49–60 levels (£560 a level
  a week in 1886); buys modelled defence.
- `ai_strategy_maintain_mandate_of_heaven` (03:1197–1333) with default construction × 0.1, navy × 0.25, marines × 0, on top of traditionalism × 0.5: the
  Qing's construction target is 5% of the formula until it loses the Opium War (weight × 0.05). Narrative.
- `placate_population` `bg_construction` 0.5 (admin 679) on top of traditionalism's × 0.5 target — two cuts on one lever (W2).
- `recklessness` +10 / `aggression` +100…+1,000 for scripted JEs (Ottomans v. Syria/Egypt, Austria v. Bosnia, Balkan minors v. the Ottomans, Second
  Balkan War +500, Haiti debt +1,000): an AI that believes itself 11× stronger; narrative wars.
- `conscript_battalion_ratio` (6429–6474): up to 3.0 × 2.38 = 7.1 conscripts per regular under national militia; war-time only.

## Coverage (every group of keys in the slice)
| lines | keys (first … last, count) | what the group does | verdict |
|---|---|---|---|
| 00:1–9 | icon, will_form_power_bloc (2) | header | fine |
| 00:11–105 | will_incorporate_state (1) | which states to incorporate | fine |
| 00:107–111 | desired / max / min_tax_level (3) | tax band | borderline |
| 00:113–129 | undesirable / unacceptable_infamy_level, ideological_opinion_effect_mult (3) | infamy limits, ideology weight | fine |
| 00:131–206 | revolution_aversion … max_regressiveness (5) | law-enactment risk and range | fine (political) |
| 00:208–1467 | diplomatic_play_support, _neutrality, _boldness (3) | plays: JE flavour | fine (flavour) |
| 00:1469–1584 | wargoal_maneuvers_fraction, change_law_chance, pro/anti_interest_groups (4) | wargoals, law pace | fine |
| 00:1586–1610 | institution_scores (7 × 10) | institution choice | fine (mod adds schools +100 in each admin strategy, §10.97) |
| 00:1612–1765 | obligation_value, interest_group_government_weight (2) | diplomacy, government | fine |
| 00:1767–3940 | state_value, treaty_port_value, subject_value, become_subject_value (4) | territorial desire | fine (diplomatic) |
| 00:3942–5548 | recklessness, aggression (2) | war willingness | borderline (narrative boosts) |
| 00:5550–5688 | wanted_construction_output (1) | construction target | **flag** (F297; mod adds a pool term) |
| 00:5690–6037 | strategic_region_stance_type_scores, max_active_stances (2) | regional stances | fine |
| 00:6039–6069 | economic_vs_government_spending_balance (1) | debt tolerance for building | fine |
| 00:6071–6103 | wanted_army_size, wanted_marines, target_marine_formation_size (3) | army size | **flag** (army) |
| 00:6105–6122 | wanted_navy_size, wanted_num_supply_ships, ship_construction_output_multiplier (3) | navy size | **flag** (navy) / borderline |
| 00:6124–6303 | ai_ship_category_weights (7), max_ship_design_complexity | ship mix, design cost | fine |
| 00:6305–6361 | wanted_naval_fortification_levels | coastal forts | borderline |
| 00:6363–6474 | combat_unit_group_weights (3), conscript_battalion_ratio | unit mix | fine / borderline |
| 00:6476–6490 | nationalization_desire | privatise by default, nationalise under command economy | fine |
| 00:6492–6496 | building_group_weights (bg_agriculture 1.25) | construction tilt | **flag** |
| 00:6498–6510 | subsidies (4), war_subsidies | subsidy ceilings | borderline |
| 00:6512–6672 | goods_stances (21 goods) | favoured goods | **flag** |
| 00:6674–7280 | colonial_interest_ratio, liberate_country_scores, strategic_region_scores (3) | interests | fine |
| 00:7282–9596 | secret_goal_scores (8 goals), treaty_category_scores (9) | diplomacy | fine (flavour) |
| 00:9598–10765 | wargoal_scores (22 types) | war goals | fine (flavour) |
| 00:10767–10908 | cossack_host_scores (2) | Russian hosts | fine (narrative; §10.112 reads hosts as peasants) |
| 00:10910–11133 | strait_scores (status, permissions, tolls) | strait settings | fine |
| 00:11135–11322 | fleet_compositions (5), possible, weight | fleet roles | fine |
| 01:1–118 | agricultural_expansion: bg weights, goods_stances, weight | admin | **flag** (weights, stances) |
| 01:120–198 | plantation_economy: stances, bg weights | admin | stances flag; plantations weight fine |
| 01:200–402 | resource_expansion: bg weights, subsidies, stances | admin | stances flag; subsidies borderline |
| 01:404–663 | industrial_expansion: subsidies, stances, bg weights, spending balance +0.05 | admin | stances flag; rest fine |
| 01:665–752 | placate_population: tax levels, bg weights, stances | admin | **flag** (weights); tax borderline |
| 01:754–804 | colonial_extraction: bg weights, subsidies, stances | admin | stances flag |
| 01:806–849 | montenegro_admin: bg weights, subsidies, stances | admin (one country) | fine |
| 02:2–257 | maintain_power_balance (bg_technology 1.25) | diplomatic | fine |
| 02:259–521 | territorial_expansion (bg_army 1.5; army × 1.25 via script) | diplomatic | fine |
| 02:523–1003 | colonial_expansion (bg_navy 1.5) | diplomatic | fine |
| 02:1005–1172 | armed_isolationism (bg_army 1.5) | diplomatic | fine |
| 02:1174–1697 | economic_imperialism (bg_navy 1.5, open-market goals) | diplomatic | fine |
| 02:1701–2041 | unify_germany (bg_army, bg_military_industry 1.5; army × 2) | diplomatic | military-industry weight in flag 2 |
| 02:2043–2703 | unify_italy, unify_ethiopia, unify_china (bg_army 1.5) | diplomatic | fine |
| 02:2707–3561 | socialism_in_one_country, world_revolution, anti_imperialism | diplomatic | fine |
| 02:3565–4140 | restore_natural_borders, prussia_of_the_balkans (bg_military_industry 1.5) | diplomatic | military-industry weight in flag 2 |
| 02s:1–381 | subject_break_free, subject_strengthen_self (bg_military_industry 1.5) | subject diplomacy | military-industry weight in flag 2 |
| 02s:383–614 | subject_maintain_autonomy, subject_overlord_compliance | subject diplomacy | fine |
| 03:1–1195 | conservative, reactionary, progressive, egalitarian, nationalist agendas | law pace, IG and movement lists, institutions | fine (ideology; no law stances in these files) |
| 03:1197–1333 | maintain_mandate_of_heaven | Qing politics | borderline (with the default's construction × 0.1) |
| 03:1335–1694 | tanzimat, meiji_restoration, great_reforms (schools 1,000) | reform pushes | fine |
| 03:1696–2103 | consolidation, confrontation agendas | socialist governments | fine |
