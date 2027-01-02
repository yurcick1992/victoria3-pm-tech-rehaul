# PM & Tech Rehaul — Victoria 3 mod

An economic-realism mod for **Victoria 3**. Mod 1.0 shipped on game 1.13 ("Matcha", 2026-10-30); mod 1.1 is built on game 1.15 ("Ivan-Chai"),
where the canon has been since 2026-11-08, mod 1.1.1 on game 1.15.1 since 2026-11-12, mod 1.1.2 on game 1.15.2 since 2026-11-19, mod 1.1.3 on game 1.15.3 since 2026-12-07, and mod 1.2.0, the current release, on game 1.15.3 since 2026-12-25 (Part 4). Players see it as **No Free Upgrades: An industrial realism overhaul** (the public files' titles since 2026-10-29). Since mod 1.1.2 the
name in `mod/.metadata/metadata.json` takes the Workshop item's title form, `[<game macro version>] No Free Upgrades: An industrial realism
overhaul. Version <mod version>` ("[1.15] … Version 1.2.0"), updated each release (the `release` skill); the Workshop item's title itself is
set on its Steam page. "PM & Tech Rehaul" is the working name and lives on in every identifier — the folder
`pm_tech_rehaul`, the id `com.yurcick.pm_tech_rehaul`, the `PM_TECH_REHAUL` log markers — which stay so subscribed playsets keep working. This repository holds the mod's generator (`config/` + `tools/`), the generated mod (`mod/`), a balance editor (`ui/`), a
headless measurement harness (`tools/testbed/`) and the design record (the `.md` files).

**How this file is organised.** Part 1 is the GOALS, what the mod changes to reach them, and the recipe formula. Part 2 is the PRINCIPLES that turn them into design rules. Part 3 is the METRICS:
the goals in three goal tiers, the divergences from vanilla we expect, the register that says how close we are, and the build-health register. Part 4 describes THE CANON (the book the mod ships) and where it stands. Part 5 holds the RULES, notes and caveats for working
here. Detail lives in the reference docs listed in §5.2 — this file states each rule once and points at where it is argued, measured
or implemented. Where this file and a dated ruling in `BALANCE_FRAMEWORK.md` disagree, the later ruling wins and this file is wrong:
fix it in the same pass.

**The plan for the coming weeks is ROADMAP.md "The plan for December 2026"** (ruled 2026-12-06, BALANCE_FRAMEWORK §10.142).
It has three parts:
- mod 1.1.3 (released 2026-12-07): the game 1.15.3 hotfix, and shipyards and the navy fixed after their diagnosis;
- mod 1.2 (released 2026-12-25 as mod 1.2.0; §10.177): the `1.2.dN` canon, cheaper automation where building-level automation fails to pay, and the AI levers, then an
  extensive calibration; the wage rework was cancelled on 2026-12-10 (§10.151: mod 1.2 does not touch wages);
- mod 1.2.1 (no date; §10.179, 2026-12-29): no material change, a large interface rework: the company screens (built as the book `1.2.1.d1`, not
  canon), the main building list collapsed with one-button method controls (§10.180, built as the book `1.2.1.d2`, not canon), State Assets' visualisation; and the rest of the
  localization pass (§10.177);
- mod 1.3 (no date): the material changes. Synthetic rubber and oil are ruled (§10.178); company mandates over every tier without a charter are
  likely (§10.179); the rest is open, and so is its timing against game 1.16.
Where older text in this file or another doc gives other dates or orders, that section wins.

Section references: **§10.nn** = `BALANCE_FRAMEWORK.md`, **Fnnn** = `FINDINGS.md`, **Lnn** = `TESTBED_LANDMINES.md`. Terms (tier,
tech era, W, U\*, H, PI, PP, the pool, the register, …) are defined once in **`GLOSSARY.md`**; a bare letter not on that page is not
allowed in prose.

---

# Part 1 — Goals

## 1.1 Why the mod exists

The vanilla economy is too forgiving and makes technology feel cheap. The mod exists to change these things:

1. **A technological edge must really matter.** Falling behind on technology should cost a country its markets; leading should let it
   out-compete rivals.
2. **The economy must be competitive.** Efficient producers should drive inefficient ones out of a market, not coexist with them
   indefinitely.
3. **Modernising production must cost capital, as it does in reality.** In vanilla an 1830s-design factory becomes a 1930s-design one
   by flipping a production method, for free. Here a more modern plant has to be **built** — real construction cost, real capital
   demand — which creates a realistic capital deficit as economies modernise.
4. **Depeasantation must be harder to achieve.** It follows from 3: when every modern job needs real capital, the same savings create
   fewer jobs, so peasants and the unemployed leave subsistence and idleness more slowly than in vanilla. By 1936 a smaller share of the
   population is in productive work than in vanilla, and those who are produce more each. The numbers expected are in §3.1.

Everything else in this file is a means to these ends. A mechanic that does not serve them is wrong, however elegant.

## 1.2 What the mod changes

The changes a player-facing description lists after the premise, each a means to the goals above. The figures are the canon's (Part 4); the
rulings and their reasons are in the § given.

### Production: a building for every technology step

Seventeen manufacturing industries — food, textile, furniture, glass, tooling, paper, fertilizer, explosives, steel, motor, automotive, arms,
artillery, munition, synthetics, electrics and the art academy — no longer modernise by switching a production method. Each of vanilla's main
methods becomes its own building (a **rung**), unlocked by the technology that unlocked the method, with vanilla's name, staffing and icon: up
to four rungs per industry, from what remains of the XVIII century (t0) to the state of the art of the 1830s (t1) and the 1930s (t3). A newer rung makes more per worker and per unit of capital and costs
more to build (the formula is §1.3), so modernising means constructing new plants and paying for them.

Old plants are never forbidden or penalised. They lose their market when the newer rungs' output pushes their price down relative to wages,
until a rung two tiers behind cannot pay its workers (§2.1). Secondary and automation methods stay, one recipe per line per industry, shown only
beside the main methods they make sense with; an automation that is the same thing as a main method comes with it (Mechanized Looms with Sewing
Machines, Automatic Power Looms with Electric Sewing Machines, Assembly Lines with Mass Production). Every company that has an industry gets all
of its rungs. Agriculture, logging, ports, shipyards, railways, power plants and trade centres keep vanilla's buildings (why shipyards stay
vanilla and the art academy is tiered: BALANCE_FRAMEWORK §10.105).
(§10.64, §10.68, §10.72, §10.78, §10.93)

### Deposits, farms and plantations (since mod 1.2)

- **Tiered deposits:** each main method of the five mines, gold, fishing, whaling and oil is a building with slots of its own, named by the
  ground it reaches (Shallow, Pumped, Deep, Deep-Level …). Slots are doubled in total (oil × 1.5) and split equally; a level's output is flat
  from t1 on while its cost rises. An older rung stays useful, since a newer one opens other ground. (§10.115, §10.126, §10.132, §10.163)
- **Farms, ranches and vineyards cost 480 points, plantations 550, logging and rubber 275** (vanilla 200; §10.160.5).
- **Same-acre steps** of tech era 3 or later run on the world's technology; irrigation runs on steam, then diesel. (§10.124)
- **The motor ladder** gains Compound Engines at t1; energy is paid where an engine runs. (§10.116)

### Artisans and merged methods

The first rung of food, clothes, furniture, glass, tools and paper is an artisan craft — Bakeries, Handsewn Clothes, Handcrafted Furniture,
Forest Glass, Crude Tools, Pulp Pressing: 500 workers a level (30% shopkeepers, 70% laborers), labour-heavy, cheap to build, without economy of
scale. On the 1836 map each country's crafts make what its vanilla factories on the craft's method made. Companies do not build them or form
off them.

Six steps that are a recipe change rather than a new kind of plant — vanilla's Baking Powder, Electric Sewing Machines, Paper Bleaching,
Improved Fertilizers and Electric Arc Process, and the minted Spray Finishing — are a second production method of the building below them,
switched without construction. (§10.91)

### Electricity

Power becomes a real input with a supply that has to be built:
- **Cities light themselves.** The urban centre's electric streetlights burn 0.5 coal and add 10 services and 1 electricity (50 engineers, and
  500 fewer laborers: no lamplighters, link-boys or night watch) instead of consuming 3 electricity, so electrifying a country no longer needs
  state-by-state switching; gas streetlights burn 0.1 coal (net of the coke and tar sold back) and need 250 fewer laborers. Lighting pays the urban
  centre through what it saves: a city earns about nothing on its extra services (F309 §8). Arcades keep 1,500 laborers and 2,600 clerks.
  (§10.43.0, §10.139)
- **Power plants are capital-heavy.** They cost 4× vanilla's construction (1,600 points); their recipes are vanilla's. A utility then carries
  several years of revenue in capital, as 1930s utilities did. (§10.89.1)
- **Hydroelectric dams.** 122 historical projects (sites a 1930s engineer could build) as four kinds of dam — Mountain Power Station, River
  Dam, Great Mountain Scheme, Great River Dam — of 300 or 600 electricity a level, each level built within five years, on the state's own dam
  slots. A site is surveyed first (a bureaucracy cost and the first level's technology): a survey by the owner's own family of countries opens
  it to that family, one by an outside investor only to that investor. Governments and private investors with construction rights (the owner,
  its overlords, holders of investment rights) build; every AI strategy lists them `must_have` for subsidies, which since game 1.15.1 is a
  ceiling: the AI subsidises a dam only while it loses money and its electricity is needed (§10.111.2); like vanilla's infrastructure since
  game 1.15.1, the dams' building group is not subsidised by default, so a player's dams are not subsidised automatically (§10.111.5); some add arable land or end an irrigation penalty. Vanilla's hydro-themed state
  traits lose their electricity bonuses, which the dams replace (Dalmatia's Krka Falls has no dam and gets nothing back: no state trait
  boosts every source of electricity, §10.110.2). (§10.89)

### Research: vanilla's (the tech rework removed in mod 1.2)

- **Research is vanilla's** since the canon `1.2.d10` (§10.159): innovation, the innovation cap, universities, tech spread, the flat research
  bonuses and the AI's research weights, except where Kuromi's AI sets a weight (steam turbine, mechanical tools, atmospheric engine; radio and
  telephone too until his 8.1, §10.175). The tree changes only where tiering needs it: vulcanization moves to tech era 4, conveyors becomes a prerequisite of compression
  ignition, and pumpjacks takes rotary valve engine as a prerequisite in place of dynamite (§1.2 "Smaller changes", §2.6). Three technologies
  are minted for top rungs (spray finishing, continuous web processing, catalytic synthesis), each with a flat AI weight of 1 as vanilla gives
  its tech-era-5 production technologies.
- **Removed with mod 1.2** (mods 1.0–1.1.x and every 1.2 book before `1.2.d10` carry it; the record is §10.95–§10.98, §10.101.1, §10.111.3,
  §10.119 item 3, §10.127, §10.129–§10.131, the considerations F343):
  - the research journal entries: industry, war, naval, contagious ideas and the country's condition, with their marks and literacy lines;
  - the innovation cut (base innovation, cap and the cap's literacy term at 25, universities × 1/6) and the six flat research bonuses × 1/3;
  - the 1.13.11 AI weights of the technologies with an entry, the entry-weight rule, the finish boost, AI schooling and shift work's × 1.2.

### The AI

Kuromi's AI 8.1 is merged in, with his permission (§10.157, §10.175); where he contradicts the tiers, the tiers win. The method AI follows
profit alone (§10.138), the construction target reads the pool's size (§10.135), companies list the newest rung first (§10.153).

### Trade

- **What one unit of trade capacity moves depends on the good:** bulk and perishable goods as in vanilla, semi-bulk goods √2×, manufactures
  and colonial staples 2× (copper among them, §10.108.3), compact high-value goods 2√2×, precious and self-delivering goods 4× — about doubling
  world trade. (§10.88, F159, F161)
- **Vanilla's world-market monopoly markup** (up to +20% on a good's world price, by the top exporter's share of world exports — in vanilla on
  almost every traded good) applies only above 99% of world exports. (§10.102, F241)

### Smaller changes

- The 1836 start is vanilla's map with each factory on the rung its method belongs to. Starting technologies are vanilla's: every rung keeps
  its method's technology, so a country already holds the technology of every rung it starts with (§10.55; the derived grant equals vanilla's).
- Vulcanization moves from tech era 3 to 4 (it gates a t3 rung), and Conveyors becomes a prerequisite of Compression Ignition (§10.93).
- Vanilla events, journal entries, decrees and company bonuses that name a tiered industry point at the right rungs (`TIER_REFERENCE_AUDIT.md`).
- The investment AI spends a large pool more readily (the investment-pool defines) and weighs a newer rung more (AI desire by tier); vanilla's AI
  subsidies of tooling workshops and explosives factories are off. (§10.75, §10.92)
- The power-bloc canning of Food Standardization 3 makes 85 groceries.
- **Copper (game 1.15)** enters where vanilla 1.15 puts it, at the same input value; the t0 and t1 artillery rungs carry a switchable bronze
  method beside the iron one, at the same input value; a dam's upkeep carries copper in proportion, out of its engines. (§10.108)
- Vanilla's journal-entry-conditional AI desire (the five-year plan, the Tsar's reforms, Metternich …) is carried onto every non-craft rung, and
  the crafts are left out of vanilla's counts of building levels. (§10.109.2, §10.109.4, `TIER_REFERENCE_AUDIT.md` G1–G6)

## 1.3 The recipe formula

How every rung's recipe, cost and AI desire is set. Implemented by `tools/make_ab_config.mjs` (§10.68, §10.91.5, §10.101) and recomputed from
the book's `_ab` record by `tools/lint_tier_eras.mjs` in every build (L31). The values are the canon's and change only with it (§4.4).

Every industry is anchored at **t1**. For a rung of tier t, let **k = t − 1**, and take from vanilla:
- **M₁** — the vanilla main method of the industry's t1 rung (an industry with no t1 rung: exception 4);
- **Q₁** — M₁'s output of the industry's good per level; **V₁** — the value of M₁'s inputs at base prices;
- **K₁** — the construction cost of the industry's vanilla building (600 or 800 points; the art academy 400).

Per level:
```
output        Q(t) = Q₁ · A^k           (t ≥ 1)        Q(0) = Q₁ / 1.5
input value   V(t) = V₁ · L · B^k       (t ≥ 1)        V(0) = V₁ · L / 1.5
cost          K(t) = K₁ · C^k                          K(0) = K₁ / C
AI desire     1000 / 1000 / 3000 / 5000  for t0 / t1 / t2 / t3

canon:  A = 2.2   B = 1.64   C = 1.9   L = in1 = 1.2
```
- **The input value is split over goods** in the proportions, by base-price value, of the rung's OWN vanilla method's inputs; quantities are
  rounded to 0.1. A rung keeps its vanilla method's ingredients and staffing and changes only in size and margin.
- **Staffing** is the rung's own vanilla method's employment, unchanged.
- **A level's weekly profit at realised prices:** `profit = (1 + τ) · (p_out · Q(t) − Σ_g p_g · q_g(t)) − W`, with W = the country's wage ×
  Σ (employees × wage weight) (§2.10) and τ the throughput bonus (economy of scale, companies, …), which scales goods but not wages; active
  secondary methods add their own goods. At base prices and no throughput: **profit = O₁ · A^k − V₁ · L · B^k − W**, with O₁ = Q₁ × base price.
- Per tier up, output ×2.2 against input value ×1.64 and cost ×1.9: a newer rung earns more per worker, and slightly more per construction
  point. At base prices a rung two tiers back holds 0.05–0.25 of its successor's value added per worker (most under 0.16; arms and artillery
  t0 at 0.23–0.25), near or under the ~0.2 line below which F97 measured old rungs emptying. Realised prices move this (§2.7).

**The exceptions** (each ruled):
1. **Crafts** — t0 of food, textile, furniture, glass, tooling and paper (§10.91.1, §10.91.5). Not the t0 line above: 500 workers a level (the
   vanilla staffing block × 0.1, as 30% shopkeepers and 70% laborers); output Q = 0.6 × the vanilla first method's output per worker × 500;
   input value V = 0.89 × Q × base price − £2 × 500 ÷ 52, so the value added per worker reaches the crafts' £2 hiring floor when the output sells
   at 0.89 of base; spread over the vanilla first method's input mix; cost K(0) ÷ 50; AI desire 800; building group `bg_pmr_crafts`, no economy
   of scale.
2. **Merged rungs** — food t2, textile t3, furniture t3, paper t2, fertilizer t1, steel t3 (§10.91.2). The recipe follows the formula, but the
   rung is a second main method of the rung below, not a building. The host costs the geometric midpoint √(K_host · K_merged) (textile's host
   keeps its own cost); its AI desire is its own tier's, rising to the merged rung's once its owner holds the merged method's technology.
3. **Engines** (motor): L = 1.0 (§10.101). The industries whose good pops buy carry a separate lift at t0–t1; today it equals in1 (1.2) and
   changes nothing.
4. **Industries with no t0 rung** start where the tier rule places their first rung (§2.3):
   - **motor** — t1 · t2 · t3, from t1 Steam Engines;
   - **munition** — t1 · t2, from t1 Percussion Caps;
   - **synthetics** — t1 only, Synthetic Dye;
   - **automotive** — t2 · t3, from t2 Automobile Production;
   - **electrics** — t2 only, Telephone Production.

   **The ladder counts from t1 for all of them, whether or not the industry has a t1 rung.** Motor, munition and synthetics have one, and it
   is the anchor as usual. Automotive and electrics have none: their first rung's vanilla method is taken as M₁, as if it were a t1 method, so
   their t2 rung gets Q₁ × A, V₁ × L × B and K₁ × C like every other t2 rung (never priced as an 1836 rung, F111), and their t3 gets A², B²,
   C². Automotive's t2 makes 66 automobiles a level (vanilla's 30 × 2.2) and costs 1,520 points (800 × 1.9).
5. **Minted top rungs** — furniture's spray finishing, paper's continuous web and fertilizer's catalytic synthesis have no vanilla method;
   they take the input mix and staffing of the rung below.
6. **Secondary methods** (§10.91.2, §10.93): one recipe per line per industry, sized to vanilla's share of its most advanced main method
   applied to the industry's t2 rung; vanilla's employment; left off any rung where it would take a good or a job below zero. Crafts carry none.
7. **Outside the 17 industries** recipes and costs are vanilla's, except the power plant (1,600 points), the farms, ranches, vineyards and plantations (400, §10.139.2), the urban centres' streetlights, the
   dams (their own table, §10.89.13) and, from the book `1.2.d17.2`, irrigated bananas (55 fruit, vanilla 40: a fix
   of a vanilla bug, dropped once vanilla fixes it; §10.174).

## 1.4 The constraints the goals are pursued under

- **1836 stays vanilla; afterwards only world GDP stays near vanilla.** At the 1836 start the economy's composition and distribution are
  held close to vanilla where possible (the start is converted from vanilla's own history, §5.4; the input lift is the ruled exception, and the craft rungs
  are seeded to vanilla's 1836 output). What that protects, by decreasing importance (§10.132): world GDP; no new shortages in the
  major markets (removing some where vanilla is off balance is fine); each good's combined output, worldwide and in the major markets, in
  1836–1838; the geography and the social and demographic picture of exactly 1836. Vanilla's build costs are not part of it. It is measured
  as a goal-tier-2 goal, each of those four in its order and tripping on importance, not on sigma (§3.3, §10.146). After 1836
  only **world GDP as the game displays it**
  must stay near vanilla — because government minting and prestige/rank scale with it (§10.90); the technology distribution, prices and
  employment are expected to diverge.
- **The game must stay about as fast as vanilla.** The budget is **+10% of vanilla's play time** for a century (§3.4). A mod that models a
  beautiful economy and costs the player a third of their evening has failed at something the balance numbers never show.
- **Simulation purity: no artificial limits.** No hard build blocks, no `possible` gates that forbid the AI an old rung, and never a
  technology-triggered penalty on old rungs (the user: *"never ever, for simulation purity"*). Production is steered by economics
  (recipes, costs); the AI levers are willingness levers only (§2.4). The one allowed build condition is an input a building's only
  methods cannot run without: a building that runs only on electricity needs a state that produces some (§10.106 — ruled, then deferred for
  its performance risk, and kept out of mod 1.2 on 2026-11-17 (§10.119 item 5), no release named; until then such a building can be
  built without a grid, a known issue).
- **Vanilla values plus uniform rules.** Rungs are vanilla's own methods; ladders are uniform across industries; per-rung recipe fitting is
  out (§2.5, §2.6). As few special rulings as possible.
- **No DLC content is ever unlocked** — Paradox prohibits it (§5.1).

---

# Part 2 — Principles

## 2.1 Falling prices are the core mechanism

**Obsolescence here is price-driven.** An old building dies when its output price falls while its input prices and wages do not. Remove the
price decline and nothing else in the ladder can do the job. This ranks immediately after the goals (user-ruled 2026-08-30).

- **The decline happens in WAGE UNITS, not in pounds** (F97). Vanilla holds every manufactured good within ~15% of base for the whole century,
  because pop wealth growth re-absorbs any glut; a pop good cannot be held below base in £. What does fall is its price relative to the wage.
  The engine lays a building off once its workers fall under ~0.66× the expected standard of living (game 1.13.11; game 1.15 scales the wage
  targets by 0.67 — ~0.44 read literally — and compares a building's productivity with its own type only, unmeasured: GAME_UPDATE_1_15 Q4), and a rung two tiers behind empties when it
  holds under ~0.2 of the frontier's value added per worker (vanilla's own recipes put two methods apart at ~1:2.7 — why vanilla's first method
  survives wherever the AI does not switch). The A/B ladder is designed on that ratio, not on a £ price path.
- **Recipe margins buy PREFERENCE for the frontier; only a price decline buys DEATH of the old rung.** With flat prices, "the old tier dies"
  and "1836 matches vanilla" cannot both hold through recipes alone: killing the old rung at base prices means making it unprofitable at base,
  which contradicts the vanilla-anchored 1836. Work the price path first; treat margin-ladder changes as palliative.
- **It is not yet achieved** — the central open problem; the measured state is in §4.2.
- **Closed price levers** (§10.90): no change to the pop-need demand caps (`max_supply_share` — people should mostly switch to finished goods);
  no construction goods-efficiency change; no change to the material reinvestment defaults (which share of income goes into the pool or the
  treasury, or by how much that flow is multiplied or divided). AI choices that move cash generation only indirectly are open in principle
  (§10.90.1). Cheaper frontier inputs move prices only with world GDP — a GDP lever, not a price lever (F178 §8).

## 2.2 What a tier means

A rung's **tier** (t0–t3) says which state of the art it represents (user-ruled 2026-12-19, §10.162): **t0 the remnants of the XVIII century, t1 the
best of the 1830s, t3 the best of the 1930s**; t2 lies between, no date given.

1. **These are descriptions, not research targets.** The old anchor years 1836 / 1875 / 1905 / 1940 and the anchor principle (a leader holds about
   half of a tier's technologies at its year) are withdrawn with the tech rework (§10.159): research is vanilla's and nothing is calibrated to them.
   The config still carries them (`era_anchor_years`) as labels.
2. **History bounds the ladder** (§10.161, F355): value added per worker at base prices, t3 ÷ t1, is at most 20, probably not under 5, and about 10 on
   the median over the industries is reasonable; the bounds are on that median only, never on one industry. Read by `tools/labour_productivity.mjs --book` whenever A, B, the input lift or a recipe moves.
3. The balance editor's tier scenarios deliberately contain every chain at every tier — a scenario is an amalgamation of several technology
   leaders with no international trade, so it must be solvable. Do not "fix" that.

## 2.3 The tier rule — a rung's number is its tier, and the tier is its place on the ladder

User-ruled 2026-09-13, §10.78; the code-side statement is the header of `tools/lib_tier4_spec.mjs`.

1. **Two numbers, never conflated.** A TECHNOLOGY has a **tech era** (1–5, the game's mechanical era: era base cost and ahead-of-time penalty).
   A RUNG has a **tier** (0–3). They map through `era_game_era` = **[1, 3, 4, 5]**: t0 ↔ tech era 1 (held at the 1836 start), t1 ↔ 3, t2 ↔ 4,
   t3 ↔ 5; tech era 2 (researched 1836–1861) sits in the gap and rounds UP to t1. Write "tech era 4" for a technology and "t2" for a rung; a bare
   "era N" is the bug. ⚠ Identifiers were not renamed: the config field is still `era`, tools are `lint_tier_eras.mjs`, books are `e1a12-…`.
   The docs said "era"/"e2" for a tier until the rename of 2026-10-21; quotations keep the old words.
2. **A tier is derived, not chosen.** A rung's tier is the tier its gate technology's tech era maps to, bumped up only as far as one rung per
   tier needs in vanilla's method order (vanilla's ladders are front-loaded — a textile mill's methods sit on tech eras 1, 1, 2, 4). Tolerance
   ±1 tier; beyond it the generator throws, and a ladder that does not fit needs an explicit `PLACEMENT` ruling (fertilizer and explosives start
   at t0 with a tech-era-2 first method). Late industries start late: automotive is [t2, t3], electrics [t2], munition [t1, t2], synthetics [t1],
   motor [t1, t2, t3] (derived since 2026-10-01). *"If I ever see a t0 automobile industry, I will riot."*
3. **The tier is also the rung's place on the ladder** — output × A^tier, input value × B^tier, building cost and `ai_value` by tier, the research
   marks by the unlocked rung's tier. **The rung's index within its industry is never a key to anything.** (Keying on the index priced
   automotive's t2 rung as an 1836 rung — a quarter of its tier peers' value added — F111.)
4. **Guarded three ways:** the generator derives and throws; `tools/lint_tier_eras.mjs` runs in every build and as landmine L31 (placement,
   one rung per tier, output and value added rising with tier, every A/B multiplier recomputed from `_ab`); a book records `_ab.keyed_by: 'era'`
   and its own regenerating command.
5. In-game names say **"Tier N."** ("Tier 2. Electrics Industries (Telephone Production)", §5.4); a start rule names its rung by `era`; where a rung's
   position survives (the UI's `t.tier`, a six-rung start rule's `tier`) it is a lookup key nobody reads.

## 2.4 Recipes steer production; AI values only make the AI follow profit

User-ruled 2026-10-02, §10.92: *"we want it [the ineffectively invested capital] to be as low as possible, and the reason that we fine-tune AI
values is that it's not low naturally, not for some desire to steer it away."*

1. **The investment AI should put capital where it pays.** The measure is **misplaced capital** — the share of new capital in mines, agriculture
   and manufacturing whose expected payback is more than 3× the best VALID alternative's, or loss-making (F206/F207; GLOSSARY §6). It should be as
   low as possible. Vanilla misplaces 10–19% of each decade's capital; the four-rung books 22–29% by 1926–36.
2. **AI values, AI strategies and AI defines are tuned for that alone** — never to push the AI toward or away from an industry or a rung for its
   own sake. A change to them is judged by whether misplaced capital falls (directionally, §2.9). The tier desire ladder is CALIBRATED per book
   to that end; it is not a design lever.
3. **Steering production is the recipes' job** — inputs, outputs, building cost. When an industry is dead and should not be, when a death ripples
   down a chain, when an old rung should die and does not: make the wanted outcome effective and profitable for the AI, reading realised prices
   first (§2.7). The AI values follow.
4. **Exempt, never measured, their AI values set to get them BUILT** (§10.92.1): infrastructure (railways, ports, power plants, dams), trade
   centres, shipyards, every government-funded building group (administration, universities, construction sectors, the military, monuments,
   canals) and gold mines (vanilla's static `ai_value` 5000, kept). ⚠ The military INDUSTRIES (arms, artillery, munitions) are NOT exempt, nor is
   the art academy.
5. The measurement may change; the principle does not. It sits beside the no-artificial-limits constraint (§1.4): that one says which levers may
   touch the AI, this one what they are for.
6. **Bespoke nerfs: the hard ones stay, the AI ones go** (§10.154, the Qing strategic approach, 2026-12-16). Vanilla holds some countries back
   for history's sake (Qing above all) with hard levers (modifiers, effects) and with AI levers tuned down for them alone. We keep vanilla's
   hard-lever nerfs and remove every AI lever that holds a country's effectiveness back, wherever it is and whoever it targets. It guides
   every decision. The AI choices made before the Kuromi work are high-likelihood hypotheses, not mandates and not agnostic (§10.155).
   The generic strategies may be reworked too, for efficiency at the cost of roleplay, judged by measurement; the early "this is not an AI
   mod at its core" was too strong: the AI's competence is part of the mod's purpose, with levers still immaterial (§10.156).

## 2.5 The levers — what may move, what is decided, what is closed

**Material, immaterial, backend-material** (§10.147 item 1): an IMMATERIAL lever only changes how the AI ranks options every country has (AI
defines, strategies, `ai_value`, AI weights) — a player could make the same choice; a MATERIAL one changes what an option yields or which options
exist (recipes, costs, modifiers, non-AI defines, scripts, the technology set); a BACKEND-MATERIAL one decides how often a non-decision calculation
runs. An AI-only comparison admits immaterial levers only; what cannot be done with them is said before building.

**The routine levers** (§10.83, §10.101.1) — what a search for the optimum moves:
- the ladder: **A** (output step per tier), **B** (input-value step), **C** (cost step: `building_cost` = anchor × C^tier), **cost1** (one multiplier
  on every manufacturing rung's cost, §10.101.2 — cost LEVEL beside C's SLOPE; the user means it for every economic building, §10.160.1);
- **in1** (the general input lift, today 1.2), the pop-good industries' anchor-and-below lift (today 1.2), and a **per-industry lift** where ruled —
  one number for the industry's whole ladder (engines 1.0; paper 1.1 and fertilizer 1.0 from `1.2.d15`, §10.168). An industry's own lift overrides the pop-good lift;
- the two steps down to t0: the craft rule's share of vanilla's goods per worker (0.6) and the non-craft down-step (1.5);
- research: none since `1.2.d10` (§10.159: the innovation parameter x, the research entries and their stages removed; research is vanilla's).

**Decided, not routine:** the per-good trade weights (×1; scaling them is closed), the merge-host cost rule, the dam staffing, the AI desire
ladder (calibrated per book, §2.4). The power plant's cost is recalibrated only as a separate, deliberate event.

**Closed:**
- per-rung recipes, and a per-industry level solved to a target margin (`--in0-level`: "the solver all over again", §10.86.4). Ladders may be
  NON-geometric (a per-tier list) but stay uniform across industries;
- hard build blocks and technology-triggered penalties (§1.4);
- the price levers of §2.1 (pop-need caps, construction goods-efficiency, the material reinvestment defaults; not AI choices, §10.90.1);
- an OUTPUT-goods penalty on the 1836 recipes to raise prices at the anchor — a distant possibility, not to try unless decided explicitly;
- **no infinite money printers**: a rung whose return per construction point far outruns the ladder is gameable by a player (the ×3 film academy was
  reverted for that, §10.74), whatever it does for the AI's economy.

**What the levers are known to do** (directional; corpus readings): A, B, the cost slope and the input lift act as ONE axis for world GDP, Britain's U\*
and the hoard — every +10% of world GDP costs Britain ~2.5–3.3 pp of U\* and raises the hoard ~×1.27, whichever lever buys it, and the seed moves runs
along the same line (F165). The hoard's source is the pool's inflow: realised margins in the four-rung books run about twice vanilla's, and the cost
slope is the lever that takes the hoard down together with W (F135). Britain's end-state U\* is a weak reading (within-config sd ~17 pp); a config's
1900 world GDP already ranks configs well (r ≈ 0.86, F165).

**Two positioning rules.** (1) *The under-side rule* (§10.79): when a change that raises world GDP is going in for its own design reasons, the base
it lands on should sit slightly BELOW the GDP / depeasantation target, not on it. Separately, the misplaced-capital pass that may close the 1.2
balance gets no extra leeway on world GDP: the 0.90–1.00 band, below vanilla, is the room (§10.121.2). (2) *Which book a change branches from* is never assumed —
ask (§5.1 rule 3).

## 2.6 Vanilla is the reference and the material

- **Rungs are vanilla's main methods** with vanilla's names, gates, recipes, staffing and icons, enriched by the A/B ladder (§10.72). Additions
  (a minted top rung where vanilla has fewer methods) only where ruled, and never on the theme of one of the industry's own secondary methods
  (the generator throws). Three are minted today: furniture spray finishing, paper continuous web, fertilizer catalytic synthesis.
- **The tech tree is vanilla's**, at vanilla's tech eras, names and prerequisites, departing only by the spec's explicit entries in
  `tools/lib_tier4_spec.mjs`: `ERA_MOVES`, `PREREQ_ADDS` (today one: conveyors before compression ignition, so Mass Production's mandated Assembly
  Lines keep their own gate — §10.93), `PREREQ_SWAPS` (opt-in per book; one, in the mod 1.2 technology pass: pumpjacks takes rotary valve
  engine in place of dynamite — §10.130) and the minted technologies of the additions.
- **There are no contentless vanilla technologies.** A technology that looks empty in the tree viewer gates something elsewhere (methods, units,
  decrees, companies, events). Never delete a vanilla technology (vanilla script names it), and never empty one: a re-peg must keep what it gates.
  Read `tools/audit_tech_content.mjs` before any merge or removal; `tools/lint_tech_content.mjs` checks the emitted mod every build.
- **The 1836 start is converted, never hand-authored** — vanilla's history re-tiered by the active method, plus the book's start rules (the canon's
  are empty, §5.4). The 1836 technology grant is derived from the map: every method vanilla runs in 1836 stays, and the country running it holds its
  technology (§10.55).
- **Tech spread is vanilla's** (§10.54); the per-tree AI research weights default to 1.
- **A vanilla file is owned only when we change it**; owning it freezes it against the next patch (`ON_GAME_UPDATE.md` lists every coupling).

## 2.7 Plan around realised prices; a base-price margin is not even directional

User-ruled 2026-09-19, §10.86.2: *"Realised prices will be far off base, mostly by design, but significantly — by random seed. Industry economics at
base prices is not even directional … We should always try understanding where prices go, first, and plan configs around that."* Over vanilla's
seeds a good's price ÷ base spreads 61 pp across markets and 10 pp across seeds at 1836, and 42 pp across markets against 52 pp across seeds by 1900;
one industry on vanilla's own recipe runs −48% to +116% across the seven instrumented markets at 1836 (F140).

- Design a recipe against a measured price DISTRIBUTION (`tools/era0_solvency.mjs` on the recipe side; PI/PP on the end-state side), never against
  base prices or one run's prices. A margin quoted at base prices says so and is never presented as what the building will earn.
- **A recipe change moves prices AND consumption** (the user, 2026-09-30): pops shift spending to the need-mates (clothes → fabric, furniture →
  wood …), which moves the rung's own input prices too. For 1836, re-solve the changed recipes in the vanilla-1836 preset markets through
  `ui/econ.js` (`tools/econ_host.mjs`: `applyPreset` → edit → `syncPricesFromOrders`; `needSplit` does the substitution); for later decades,
  anchor on a measured batch's realised prices (save summaries v9+) and say that build decisions will differ.
- **At the band edge only quantities carry information.** A price pinned at 25% or 175% of base can no longer signal scarcity; read sell orders,
  production and the producer's staffed levels (`tools/testbed/ledger/good_market.mjs`) — buy orders include demand that was never met.

## 2.8 No ceteris-paribus extrapolation

The game is one interconnected system: buildings → GDP → investment pool and taxes → construction → buildings; GDP → education → literacy →
research → which tiers exist; war → conquest → the population every aggregate is computed over. A change to one term reaches every other term
within a decade or two of game time.

- The failure is usually a confident MAGNITUDE, not a wrong direction ("buildings are 1/5 the cost so the AI builds 5× as many" — it built 2.21×,
  F78; a doubled `ai_value` predicted to do little moved the metric more than anything before it, F76).
- **State the prediction in the schedule BEFORE the run**; a surprise is then a finding, not a correction. When a result differs from the
  extrapolation, the first hypothesis is a feedback path you did not draw. Say whether a magnitude is argued or only its direction.

## 2.9 The statistics are directional

User-ruled 2026-09-18, §10.83.7: at n=2–3 no gap between two books' losses is statistically real (one run's loss has σ ≈ 6.6, so two books separate
only at Δ ≳ 13). A lever's reading is evidence of its DIRECTION, weighted by whether its mechanism is understood; a pooled reading across a whole
lever axis outranks any two-book comparison. ⚠ **"CI" in this project is the PERCENTILE INTERVAL OF VANILLA'S SEEDS**, never the confidence interval
of a mean (GLOSSARY §4).

## 2.10 Report true profits; predict the wage from the economy and the decade

User-ruled 2026-09-20, §10.87, F152.

1. **Reports quote PROFIT in £** (per week; annual and per staffed level where they help). A margin may sit beside it, never instead of it. A tool
   that cannot compute a unit-correct margin prints none.
2. **The wage model is `tools/lib_wage_model.mjs`, one implementation:** `W = wage(tag, year) × Σ(employees × wage_weight) × staffed levels`, the
   weights read live from `common/pop_types`. **£ per employee per week = a save summary's `base_wage` ÷ 10,000** (the engine's unit is weekly £ per
   `POP_SIZE_PACKAGE` employees). `config/measured_base_wages.json` is the committed per-tag, per-year path (vanilla median). **There is no premium
   and no profit term** — the plain model reproduces the exact wage bill to ~1% in the median from 1857 on. Never quote it for ONE building (p10 ≈
   0.45, p90 ≈ 1.6–1.8). A building in an industry has no "predicted wage"; the economy and the decade do ("stalling GBR in 1920").
3. **`profit = revenue − inputs − wages`; dividends and subsidies sit below it.** The summary's `profit` (`profit_after_reserves`) is the clean
   pre-distribution figure.
4. **The margin identity:** `margin = profit ÷ (R − profit)` with `R = va_out × (market price ÷ base)` — because `va_out`/`va_in` are BASE-priced and
   `profit` is MARKET-priced (F150). From save summary v9 on, `goods_sales` and `goods_cost` are at market and `wages = goods_sales − goods_cost −
   profit` is exact. A building with no goods flows (financial districts, manor houses, company HQs) has profit only, no margin.
5. The wage share of total cost is 15–23% in manufacturing (54% → 29% for the whole economy). `wage_pct` survives only as the config-side
   convention behind `target_be` and `lint_solvency.mjs`: NOT a realistic wage factor but a very simplistic one (one reference wage per tier,
   every country alike, or the flat 0.25); re-basing it was closed by the user on 2026-10-28.

## 2.11 A reported ratio carries its own numerator and denominator

Any table whose headline is a ratio shows both terms as columns, and the ratio column names its direction (`ratio = transp ÷ auto`). The terms carry
the finding: a "transportation ÷ automobiles" collapse looked like displacement until the columns showed transportation flat and automobiles ×829.

## 2.12 Evidence discipline

- **A shipped comment or document is a cheap hypothesis, not evidence.** Read the game's own files before theorising (`common/pop_needs` documents the
  pop-need split in a header comment) — and corroborate with a measurement before believing; a comment true when written rots silently after the code
  moves.
- **An error's file path is not evidence about its cause** (the user, 2026-11-19). A vanilla file the mod does not touch can refer, directly or
  through a scope, to something the mod removed, split or changed; an owned vanilla file (§5.4) sits under vanilla's own path; and
  `grep -c zzz_pm_rehaul` = 0 says only that no line names a file we *emitted*. Every `error.log` class is judged by what its script refers to
  and by its count in vanilla runs of the same game version (present in all of them → vanilla's; only in our arm → ours until shown
  otherwise; in both at a clearly higher rate in ours → reported as such). "Nothing of ours" is said only after that walk, class by class
  (TESTBED_OPERATIONS §4 item 3, §4.1). The 1.15.2 smoke test read the two owned building files' BOM warning as vanilla noise for two
  releases until the user caught it (F273, landmine L53).
- **A level cannot identify a rule; a perturbation can.** Every pop need shares a good with another need, so no need's budget is observable from the
  order book (F35) — change one input and watch what moves.
- **A quantity that needs a special case everywhere it appears does not belong in the model** (gold, which has no buyer without a treasury, had four
  exemptions and still leaked into the first metric that widened its population).
- **A branch that has never executed is not known to work, and a guardrail that has never failed is not known to work** — prove a detector by
  breaking the thing on purpose. A detector outperforms a hand pass (the hand fix of one landmine found 6 sites; its detector then found 13 more).
- **Separate the measured quantity from the proposed mechanism, in the wording** (the user, 2026-08-12: *"Don't use more confident wording
  than reasonable"*): "X is Y" for what was counted; "the likeliest reading is …", "consistent with, though not established by …" for why; name
  what would tell the candidates apart, and say n = 1 in the same sentence, not in a closing caveat.
- **Report only a final state.** A number read before the last step that mutates its inputs is void, however plausible it looks.
- **A rule that declines or skips cases prints what it declined.** A silent skip is indistinguishable from a rule that never ran; a generator that
  cannot do its job throws rather than warning and continuing.

## 2.13 The rulings in force — an index of BALANCE_FRAMEWORK

One line per ruling that still governs something; the § holds the words, the reasons and the history. BALANCE_FRAMEWORK's own status index rates
every §; the six-rung era and the legacy break-even ladder (§1–§10.42, §10.44–§10.53 and most of §10.56–§10.67) are records, not rules (the solver
they describe is closed, §10.80), and sit verbatim in `BALANCE_FRAMEWORK_ARCHIVE.md`.

| § | the ruling, in one line | status |
|---|---|---|
| 10.54 | tech spread stays vanilla's — the research journal entries pay for the deeper tree | in force |
| 10.55 | the 1836 technology grant is derived from the 1836 map: the owner of a method vanilla runs holds its technology | in force |
| 10.62 | per-tree AI research weight, config-backed, default 1 (nothing emitted at 1) | in force |
| 10.63 | solvency: a rung's base recipe must break even at ≤ 175% of base output price with inputs at base (`lint_solvency.mjs`, L18) | in force |
| 10.64 | the company chain extension: every tiered rung added to every company that has the industry | in force |
| 10.68 | the A/B ladder: output × A^tier and input value × B^tier over the rung's own vanilla method | in force (values in Part 4) |
| 10.69 | no artificial limits: hard build blocks rejected; a willingness lever (a target condition) is allowed | in force |
| 10.72 | the four-rung book is built from vanilla and the spec alone — vanilla names, gates, recipes; additions only where ruled | in force |
| 10.74 | the art academy on the regular ladder; no infinite money printers | in force |
| 10.77 | the tier-0 input lift (the vanilla-1836 premise relaxed for the input penalty only, §10.83) | in force as the lift |
| 10.78 | the tier rule | in force (§2.3) |
| 10.79 | the hoard is a problem in itself; the under-side rule | under-side rule in force; the flag superseded by §10.83 |
| 10.80 | the six-rung ladder is closed for good (UI bloat, not economics) | in force |
| 10.81 | a conditional construction weight is expressible but deliberately unused (defines are global and constant) | record of a decision |
| 10.82 | the 1890–1910 dip is EXPECTED (countries hold technologies before they have built the rungs, where vanilla just switches) | the dip ruling in force; the ceilings superseded by §10.83 |
| 10.83 | the criteria register (+ .4–.8: the amendments, the loss, directional statistics, the reading gate) | in force (§3.2) |
| 10.85 | the shortlist's GDP and W aims widened | in force (§3.2) |
| 10.86 | the world product's derived hard band; prices planned first; the tier-0 penalty bounded by the 1836 map; per-industry levels closed, non-geometric ladders open | in force (per-industry lift relaxed by §10.101) |
| 10.87 | report true profits; the wage model; the margin identity | in force (§2.10) |
| 10.88 | trade weights ×1 at B 1.64; the finish boost | in force (B moved with later books) |
| 10.89 | hydro dams (+ .1 the power plant at 4× cost; .9–.14 the redesign, engine-built, family rules, resource slots, private construction; .15 dams against real plants, urban-centre electricity ×2 / ×3 deferred to mod 1.2 or later by §10.108.1, more dam variety dropped) | in force (.15 deferred) |
| 10.90 | the closed price levers; world GDP read as displayed; .1 the closed cash lever is the material reinvestment defaults (the pool's share of income, its multipliers), never an AI choice that moves cash indirectly | in force (§2.1, §5.6) |
| 10.91 | craft rungs (line A) and merged rungs (line B), with the staffing, floor, t1 anchors and desire rules of .1–.5 | in force (Part 4) |
| 10.92 | recipes steer production; AI values only follow profit; the exemptions | in force (§2.4) |
| 10.93 | secondary and automation methods: none shown that cannot run, none negative, reviewed compatibility, mandates, "Base", tier-span names; no per-method copies except possibly automation | in force (§5.4) |
| 10.94 | input-price red flags, a standing check on every batch | in force (§3.3) |
| 10.95 | research entries for production technologies outside the ladder, one by one, on the narrative onset | in force |
| 10.96 | the last tech rework: shift research levers, no new principle; world GDP of every decade a target, with the 1886 break line (.1: centred on the expected dip, 0.79–1.01) | in force (§3.2) |
| 10.97 | research entries reworked: non-additive, literacy-gated, 20 stages; research halved for everyone | in force |
| 10.98 | research entries beyond production (ships, contagious ideas, the country's condition); frontline entries at 12 months | in force |
| 10.99 | the artmerge arm canonised; returning to the pre-artmerge family needs the performance changes reimplemented | record + warning |
| 10.100 | the world-GDP aim 0.90–1.00; the closed-major term on Germany; a lucky seed stands in for a skilled player | in force (§3.2) |
| 10.101 | per-industry input lift allowed (one number per industry line); the routine levers; cost1 | in force (§2.5) |
| 10.102 | the world-market monopoly threshold 0.99 | in force (canon since 2026-10-21) |
| 10.103 | treaty ports: the measured funnel and the layered solution, deferred to mod 1.1 on game 1.15, now planned for mod 1.3 (§10.110.1) | deferred |
| 10.104 | the batch report is built on the criteria register; the goals table goes; what it measures that the register does not stays, as readings (.2, 2026-11-25: a tracked country under 5% U\* shows the year it went under; .1: one four-column scorecard, the loss to the footer, world / shortlist views, nothing past the right edge; the canonical ledger form since 2026-10-29) | in force (§5.6) |
| 10.106 | a building that runs only on electricity can be built only where the state produces some (power plant, dam, electric streetlights); nothing happens when a state loses it | deferred (performance risk): not in mod 1.2 (§10.119 item 5), no release named; a known issue |
| 10.108 | copper (mod 1.1): the dams carry it in proportion, out of the engines — per 50 electricity 1 tools + 0.5 engines + 0.75 copper; .1 the streetlights stay exactly as in 1.0 (no copper, no engines), all their work deferred to 1.2 or later; .2 bronze artillery: a switchable second main method on the t0 and t1 rungs, at the same input value; .3 copper trades in class C (×2) | in force (the canon since 2026-11-08) |
| 10.109 | the game 1.15 pass rulings, one per question of GAME_UPDATE_1_15 phase 5: .1 the two new flat research adds ×1/3; .2 vanilla's journal-entry-conditional AI desire carried onto every non-craft rung (L47); .3 the contagious-ideas entries follow 1.15's laws; .4 crafts out of 1.15's new level counts, by native counts; .5 the 1.15 canon; canonisation declares the main line, not a quality stamp; .6 detectors L48 (level counts that see crafts) and L49 (dropped building fields), the negotiation promise crafts out; .7 the 1.15 wage rebalance measured first | in force (the canon since 2026-11-08; .2 and .4 are build steps) |
| 10.110 | after 1.1: .1 the release plan (1.2 late November: the retune on the 24 vs 24 batch + minor changes; 1.3 around 2026-12-20: major changes, extraction first, revisiting §10.58's veto B); .2 no state trait gives a bonus to every source of electricity, ever (Krka Falls closed; a bonus to hydro alone is allowed, none planned); .3 a technology unlocking rungs of two tiers takes the higher tier's research mark; .4 copper scarcity follows Paradox | .1 superseded by §10.115; .2 and .4 in force; .3 for 1.2, not built |
| 10.111 | game 1.15.1, mod 1.1.1: .1 the 1.15 chain replayed on 1.15.1 (field diff = the telephone rung's three inputs, value-neutral); .2 the dams stay `must_have` for subsidies, a ceiling under 1.15.1's rule, measured; .3 the AI research weights back to 1.13.11 on six technologies with research entries, five content-tied pushes kept (the canon); .4 the AI's new goods stances kept; .5 the dams' `subsidized` flag follows vanilla, infrastructure subsidies watched; .6 the Armed Forces' asset count left as vanilla | in force (the canon since 2026-11-12) |
| 10.112 | Cossack Hosts (game 1.15) count as peasants in U\* and leave W's productive workers (ruled 2026-11-05 on a cloud branch, recorded 2026-11-12) | in force; the readers checked after the 10 vs 10 |
| 10.113 | two kinds of goal: world GDP stays a ratio to vanilla; depeasantation and capital abundance are levels of the mod's own that do not move when vanilla does — the world's U\* about 50%, as few majors as possible with a pool above 0.5 GDP in 1935–36, a flag on a pool above 3 GDP for 5 years without falling at U\* under 5% (provisional); a gap inside the seed spread is noise | in force; the aims' form and `criteria.mjs` open (BACKLOG G) |
| 10.114 | for mod 1.2 the world's U\* gives way to the world-GDP aim (0.90–1.00× vanilla), U\* still as high as that allows; infrastructure subsidies come back only if the countries short of infrastructure are the ones that hoard — on mod 1.1.1 they are not, so game 1.15.1's rule stays | in force for 1.2 |
| 10.115 | deposits are tiered: each main method of a resource-capped building becomes a building with slots of its own (two methods → vanilla's slots × 1.5, three or four → × 2, split equally), first design flat output per tier with rising cost; the extraction overhaul is mod 1.2, not 1.3; nothing is tiered for uniformity; same-acre steps (farms, plantations, ranches, rubber) stay methods, gated on the world's technology, deferred as the likely solution pending probes. The first book's rules are all ruled: the family (five mines, gold, fishing, whaling, oil; logging left it by §10.126), rounding up, equal value added at base prices, 5,000 workers a level, output-adding secondary lines × the slot ratio on every rung, vanilla's cost on the 1836-map rungs with a step above (1.3 / 1.6 / 1.9 as arms), vanilla's AI desire on every rung, no factory lever moved, the base book the latest canon when building starts | in force; nothing built. Ahead, each with the user's go-ahead: probes (gold's depleted fields, oil's linked discovery, the world gate), then 1836–1855 runs, then centuries |
| 10.116 | engines, in the mod 1.2 book (.3; first asked for 1.3): operating energy is paid where the engine runs, and there is never a second engine good; the Electric and Diesel Engines rungs keep a quarter of vanilla's electricity / oil (the rest of its value to steel and copper); the motor ladder becomes t0 Steam · t1 a new rung, Compound Engines, on pumpjacks · t2 Electric · t3 Diesel, t0 on vanilla's steam recipe and the anchor 1.5 × it; the condensing and diesel pump rungs take engines for their extra tools; the factory power lines' tools become engines; .1 the drives are a succession, not a choice: irrigation runs on steam (engines + coal), then on a clearly superior diesel step (fewer engines and less fuel, same output) gated on the country's own compression ignition, with no electric drive anywhere (the top mine rung's is dropped too: the rung is the drive); .2 the technology `pumpjacks` is shown as "Pumping Engines" and the t1 rung is "Compound Engines" | in force as amended by .1 and .2; nothing built. Open: the diesel step's quantities (default 4 engines + 2.5 oil), the base book and runs |
| 10.117 | mod 1.2 starts its centuries at cost slope C 2.0 (from 1.9), the cost level unchanged: mod 1.1.1 is overheated against the mod's own aims (the world's U\* 33% against the 50% aim, France and Britain depeasanted), the heat arriving after 1900; the tiered deposits as ruled are not a substitute (1.5–3.8 × the capital per unit of raw output, but 1.5–2 × the miners); the per-tier ladder 1 / 2.1 / 4.0 declined | in force; nothing built. Open: the AI desire ladder at C 2.0, the staffing of the later deposit rungs (the 1836–1855 runs carry it too, §10.118) |
| 10.118 | every measurement of our economy is made on the exact book its full runs play; only syntax and performance probes may differ, and a probe is never economy data; the harness leaves no other way (a short run on a book of ours is a probe or the checkpoint leg of a full run; a continuation inherits its parent's book by verified hash; the readers drop probes) | in force; the machinery is on branch `same-book-machinery`, merged after the three-arm batch; .1 (2026-11-26) the defines-probe continuation: a control run's save played on under a defines-only overlay (`"defines_probe": true`), checked by what the two mods are; .4 (2026-11-29) its defines widened to any vanilla define, opt-in per overlay (`wide_defines`), for the configuration audit's tests; .6 (2026-12-18) a control run's save played on as a control is checked the same way (parent arm control, same game version, a control build), not by the commit diff |
| 10.119 | where §10.110.1's older 1.2 and 1.3 items go, ruled one by one: 1 the retune is the iteration of the 1.2 book (C 2.0 its first move; F234's ladder superseded as a start; paper's lift stays 1.2 in the first book); 2 tier-scaled secondary lines and the crafts' lines are in the 1.2 book — a line takes the same share of its rung's own output on every rung (today's t2 share), each named "<line> (Tier N)", a merged building's line sized on its upper method, crafts carry the four handcraft lines, automation unchanged; 3 military research is in the 1.2 book as a lower AI weight on technologies a research entry can deliver (−20% where the entry exists and literacy allows it, −50% while its entry is ticking for the country, the finish boost still winning; the figures ruled 2026-11-21 after the probes, F278–F279), frontline entries never lowered, naval ones and the industry entries of any tree lowered; 4 the urban centres' streetlights stay as they are (no × 2 / × 3, no copper), closed; 5 the electricity build condition stays deferred, not in 1.2; 6 the higher tier's research mark for a technology unlocking two tiers is built into 1.2 as a general rule, and crafts stay research sources (POLISH P3 closed); 7 both craft seeding defects (Valencia, New York) are fixed in 1.2; 8 the register on game 1.15 is settled right after this list, before any 1.2 century, starting with which lines stay hard; 9 the five text and check items stay with 1.2 as release tasks; 10–13 treaty ports, building groups per industry, artisanal ownership and the wider AI research weight retune stay after 1.2, no release named; 14 mod 1.2's date is "December", no details | in force; nothing built; the list is complete |
| 10.120 | the register redone: the important goals are absolute levels of the mod's own, and of the vanilla-referenced ones only world GDP matters; every aim is soft; there is ONE barrier, about validity and not severity — the investment loop broke (lack of labour and hoarding are two wordings of it), past which every other reading is unreliable; the numbers are calibrated on data; the barrier as it stands: a shortlist member of at least 2% of world GDP whose pool ÷ GDP averages at least 1 over ten consecutive years (no primary check on labour) ; the eight depeasantation aims, at 1913 and at the end of the game: the USA 25% and 15%, Britain 10% and 5%, Germany 20% and 20%, the world 60% and 50% ; PI and PP stay aims with the downward slope required; the rest accepted as one list | in force (§3.2 is this register); `criteria.mjs`, the scorecard and the stop watcher built to it 2026-11-21 with §10.123 |
| 10.121 | old plants pushed out become a term of the loss, measured by the in-market backward-industry test beside T0 (.1), aim under 100% and shrinking, weight 0.5, manufacturing only (deposits never, agriculture not for now); research pace, misplaced capital and the rubber shortage stay outside it; misplaced capital may get an AI-value pass close to finalising the 1.2 balance, after the main iterations, with no extra GDP leeway for it: the 0.90–1.00 band, below vanilla because a focused player can exploit the mod's economy better, is the room (.2) | in force; the term ruled whole; nothing built |
| 10.122 | game 1.15.2, mod 1.1.2: the 1.1.1 canon rebuilt on 1.15.2, no balance change (the canon stays 697d4869: the 1.15.2 replay reproduces it); vanilla AI changes pass through unless they affect us; the company-target investment define 5 → 20 affects us (our targets list every rung) and passes through, read in the first 1.2 runs | in force |
| 10.123 | THE loss of the mod 1.2 calibration (§3.2): the eight depeasantation aims 0.25 each, a second capital term (the shortlist's hoard above half its GDP, 0.5) beside the count, T0–T3 manufacturing only, the spreads fixed from mod 1.1.1's 15 runs on 1.15.1; play time not read during the iterations, covered in the polishing touches | in force; built 2026-11-21 (`criteria.mjs`, the scorecard, the stop watcher) |
| 10.124 | the 1.2 book's open items ruled after the probes: the world gate on the tech-era-3+ same-acre steps (Fertilization, irrigation's steam drive, Chemical Fertilizer, Mechanized Slaughtering); gold's depleted fields and oil's second rung by `change_resource_potential`, once per region; the diesel irrigation step at half the steam drive's engines and oil worth half its coal (2.5 + 1.9); Pumping Engines' text and icon at the release build; the engines' lift 1.0; 5,000 on every deposit rung; both oil rungs at 200 (half vanilla's cost) at the flat output; saw mills and steam trawlers vanilla; the manufacturing desire ladder at desire ÷ cost × 1.1 a rung (455 / 1000 / 2200 / 4840 at C 2.0), deposits on vanilla's desire | in force; built into the 1.2 book (§10.125); the 1855 thresholds measured (F281), designed later |
| 10.125 | the 1.2 book built (`config/mod_config.m12-first.json`, `tools/make_book12.mjs`): the deposit rungs' cost step 1.3 above the 1836-map rungs; deposit rungs named "Tier N." like factory rungs; a reference to a deposit's vanilla key reaches every rung; the deposit technologies take the standard rung entries; the build's own consequences recorded there | in force; built, linted, deployed for the user's check, loaded by the user 2026-11-21 (which led to §10.126) |
| 10.126 | logging is not a deposit, for narrative reasons (a saw mill reaches no new forest): vanilla's one building again; the 1836 pair: a first-rung twin beside every second-rung deposit building, both at k = N × the second rung's share of the pair's output value (⅔, coal 0.615), so each country's 1836 supply stays vanilla's with no recipe moved (`tools/emit_deposit_start.mjs`); fishing and whaling stay tiered; the first rung keeps vanilla's half output; logging's electric saw mills on the world's technology; the book `m12b-first` | in force; built and deployed for the user's check; fishing and whaling stay tiered (ruled the same day after the narrative pass); the first rung keeps vanilla's half output; the electric saw mills on the world's technology |
| 10.127 | a technology with a naval research entry loses §10.119 item 3's standing −20% AI weight and keeps only the −50% while its entry ticks (F284: the naval chain had no first movers) | in force; built (`entry_weight_rule.naval_lowered`, `make_book12.mjs --naval-lowered 1`), in the book `m12c-first` (`e355eeb1`), not measured |
| 10.128 | the price decline (PI, PP) is an aim of the mod's own class, never read against vanilla; the loss's level part on 0.8 × vanilla's 1935 index is wrong under it (F285); the reading to be built first: decade by decade, five goods classes with expected directions (industry output clearly down, the main one), by market and in aggregate; the user wants a significantly stronger decline, sized so t0 sheds workers once t2 is significant and t1 once t3 is (F285 §6) | in force; built: the ledger's price panel ("Option A", `fill_prices.mjs`) and the loss's price term, the industry-output aggregate's 1935 ÷ 1900 ≤ 0.75 ("Aggregate fall, ~25%"), weight 2, in place of PI and PP (`lib_prices.mjs`) |
| 10.129 | the mod 1.2 technology pass, first rulings: every research-entry reference the 1.2 book broke or misplaced is fixed first (F287 §1; combustion engine's sources among them); mining workers a source for nitroglycerin (150,000) and dynamite (250,000); the financial and administration entries that run ahead are held and a follower's mark goes from ½ to ¼; refused: army size as a source (farmable), other new condition types for now, dropping the standing −20% AI weight; parked: a lower literacy line for a follower; open: military-industry marks, pumpjacks' dynamite prerequisite, faster tech spread | in force; the open parts ruled in §10.130 |
| 10.130 | the technology pass, second rulings, built as `m12d-first`: pumpjacks ← steam donkey + rotary valve engine (dynamite dropped); the research marks of arms, artillery and munition × 0.25; no entry for navigation; shift work's AI research weight × 1.2 and no entry; the follower's quarter only for the nine held financial entries (100 / 150 / 400 / 700 levels; a follower 25 / 38 / 100 / 175), every other entry the half; tech spread deferred; a research source that cannot exist fails the build (L56) | in force; built, not measured; item 5 corrected by §10.131 |
| 10.131 | the mod 1.2 canon: every ruling of the last days in one book, canonised before its n=3 (`g1152-canon12`); the administration and urban-centre entries held (identification documents 90, mass surveillance 220, macroeconomics 200 administration levels; elevator 130, paved roads 310 levels of the largest urban centre), every held follower a quarter; the autoscaling buildings: urban centres, financial districts, manor houses, subsistence buildings; the university entries open | in force; the canon since 2026-11-22; its n=3 playing |
| 10.132 | the five mines, gold, fishing and whaling cost 0.75× on every rung (mines and gold 300 / 300 / 390 / 507, fishing and whaling 150 / 150 / 195); the crafts cost 5× (30 points a level, recipe unchanged); oil's production unchanged; what "1836 stays vanilla" protects, in order: world GDP, no new shortages in major markets, each good's combined output in 1836–1838, the 1836 geography and demography — not build costs; A 2.35; the canon `g1152-canon12b` | in force; the canon since 2026-11-23, measured by six centuries (F293, F294) |
| 10.133 | gold minting broadly follows vanilla: every gold rung mints 500 a level (vanilla's top 1,000 ÷ the mod's two slots per vanilla slot), the explosives lines half of vanilla's (62.5 / 125), so a fully built deposit mints what vanilla's does at each technology stage; for the next book, possibly re-decided later | in force for the next book; the canon `1.2.d2` since 2026-11-24, not measured (F296) |
| 10.134 | `1.2.d2` canonised (§10.133's gold minting on `g1152-canon12b`); debug builds are numbered continuously, major.minor.dN, the number the user's decision (an extremely minor change a fourth number, 1.2.d2.1, or none): it is the book's name, file and record (`_debug_version`) and shows in a debug build's mod name and init marker; `1.2.d1` is read as `g1152-canon12b` | in force; the canon since 2026-11-24, not measured |
| 10.135 | the AI's construction target gains a term on the investment pool's size: (pool − 0.1 × GDP) ÷ (750 × 78), at least 0, beside vanilla's term on its income (£750 unchanged); no free-labour condition; for `1.2.d2.1` | in force; built into `1.2.d2.1` (2026-11-25) |
| 10.136 | `1.2.d2.1` canonised: the dam slots back on the map (F298's repair), the state floor (a deposit rung keeps the 1836 levels of every state of a split region: Kenya 7 → 8, South Australia 6 → 8 Simple Fishing slots), the pool-size term of §10.135 now, a debug build's name without brackets; a five-year probe, then a fixed n = 3 | in force; the canon on 2026-11-25 (`cdd438f6`), superseded the same day by `1.2.d3` |
| 10.137 | `1.2.d3` canonised: the economy cooled by capital cost — cost slope C 2.0 → 2.2 and `cost1` 1.2 on every manufacturing rung (t1 × 1.20, t2 × 1.32, t3 × 1.45), the desire ladder 413 / 1000 / 2420 / 5856; A 2.35, B 1.64, in1 1.2 unchanged; extraction left as it is (F303); a fixed n = 2 | in force; the canon since 2026-11-25 (`26524bbd`); measured by F304 and F305 (n = 10: world GDP 0.90× on the median, runs 0.62–1.13, none past the barrier) |
| 10.138 | `1.2.d4` canonised: the production-method AI follows profit (NAI produced-value and employment terms 0, profit weight 1) and prefers the latest street-lighting, public-transport and passenger-train methods by their own `ai_value` (50,000 / 20,000; build.ps1 transform 5, the mod owns vanilla's `11_private_infrastructure.txt` methods); F308, F309 candidate C; a fixed n = 2 with every save kept | in force; the canon since 2026-11-27 (`2b5741a8`); not measured |
| 10.139 | `1.2.d5` canonised: street lighting that pays the urban centre — gas 0.1 coal → 5 services, −250 laborers; electric 0.5 coal → 10 services + 1 electricity, 50 engineers, −500 laborers (.1: the coal cut from 0.25 / 1 the same day, F310 §5); arcades 1,500 laborers / 2,600 clerks / 1,000 shopkeepers; no output boost (a centre’s services revenue does not answer its own output, F309 §8); .2 (2026-11-28, F310–F312): the cooling for the profit-following AI — factories `cost1` 1.5, the sixteen farms, ranches, vineyards and plantations at 400 points (vanilla 200), method weights only on the two passenger carriages, 20,000 each | in force; .3 (2026-11-28): `1.2.d5.1` (`4cef9fda`), the same book built with the power lines' engines where the game reads them (landmine L59), the canon since 2026-11-28; not measured |
| 10.140 | a standing check: in a labour-short high-tech country almost any automation must be very good economically at building level, so wages must rise enough under shortage; read in every batch until the 1.2 config-tuning arc ends, and on every game update | in force; the reader to build (§3.3; F313 the first reading) |
| 10.141 | `1.2.d5.2` canonised: the shipyard's AI base desire 1000 → 2000 (exempt, §10.92.1; the tiered books built a fifth to a half of vanilla's shipyards, F315); supply ships an adequacy reading in every batch (`supply_ships.mjs`, §3.3), not in the loss or the ledger | in force; the canon since 2026-11-29 (`2e0771b6`); not measured |
| 10.142 | the December plan: three Principal Main Design Goals — GDP near vanilla early and late (vanilla reference), no capital abundance (the hoard first, U* second), old rungs outcompeted (both independent of vanilla); below them, automation paying at building level in the high-tech majors (mid-game wages → mid-game automation, late → late), acted on only where it fails, measured on the preceding version; wages raised where labour is short, not by the low-SoL route (cancelled for 1.2 by §10.151); shipyards and the navy one cause, diagnosed after the 1.15.3 n = 1; a military-tree boost for 1.2; no mod 1.3 planned; only each run's latest save kept | in force (ROADMAP "The plan for December 2026") |
| 10.143 | game 1.15.3's power-plant AI desire (the state's manufacturing levels × population, ≤ +8,000) held out: the power plant keeps vanilla 1.15.2's desire, since ours costs 4 × vanilla's and the dams compete with it (GAME_UPDATE_1_15_3 Q1) | in force; built (`emit_vanilla_refs.mjs` G8) |
| 10.144 | mod 1.1.3 = the book `1.1.3.d1`: the 1.1 book + the shipyard's AI base desire 3000 + AI base value 20,000 on the Industrial and Modern Port methods | in force; released 2026-12-07 (tag `v1.1.3`) |
| 10.145 | the goals in three goal tiers (a goal = a principle read by measures that may change): 1 the three principal goals and every reading of them, 2 automation paying under shortage, the technology census, misplaced capital, play time, 3 build health against the current vanilla, silent unless violated, each metric its own rule; the barrier a gate above them | in force (§3.0, §3.6); Tier 3's per-metric rules a proposal until reviewed (F328) |
| 10.146 | a material trip (beyond ~3σ and the measure's own size floor) demands fix, re-reference or acceptance at a recorded size (.6: re-reference when the user is indifferent to the new value, accept when it is undesirable but minor — an attitude, not a cause); the 1836 start a goal-tier-2 goal, its four measures in §10.132's order, tripping on importance (.7: measure (b) an absolute floor, £1,000 a week of buy orders at base prices; .8: F331's trips ruled — D3 the planned military boost, D4 ignored, D5 railways stand until the automation rework, D6 re-referenced, D1 porcelain and luxury clothes leaning to a later rework, not ruled) | in force (§3.0, §3.3); the thresholds a proposal (F329) |
| 10.147 | rulings until now only in Claude's memory: material / immaterial / backend-material levers and the AI-only scope; the loss only for close material mod configs; labour exhaustion and hoarding are config defects; automation where labour is short, by state; the external-AI merge; naval logistics a symptom; no legacy-save code; research inside the industry premise, entry grants free; narrative realism counts; a config judged on full runs (item 8 dropped as obsolete) | in force (§2.5, §5.1, §5.4, §5.6) |
| 10.148 | the sail fleets: a sail-to-steam switch on the t1 fishing and whaling rungs on vanilla's steam recipes, the t2 rungs back to the same; the fleet is an operating input, so the switch is self-financed; depletion not for 1.2; the owner's technology, as vanilla | in force; built into `1.2.d6` |
| 10.149 | `1.2.d6` canonised: §10.148's sail-to-steam switch, mod 1.1.3's shipyard AI desire 3000 and port method weights 20,000 carried into the 1.2 book, built on game 1.15.3 | in force; the canon since 2026-12-08 (`2223aa46`); not measured |
| 10.150 | build health on the vanilla 1.15.3 reference: H10/H11 ¼–4, H03 0.65, H17/H22 two consecutive readings; user-sanctioned exclusions in extraordinary circumstances (`health_exclusions.json`; the Gwalior, Yogyakarta and Mysore weekly secessions each counted as one), no general once-per-episode count | in force; built; hold-out 1 in 8 (F330) |
| 10.151 | the wage rework cancelled (F333–F336): mod 1.2 carries no wage change — no wage define, hiring floor or wage target; revisited only if a game update gives more relevant levers; §10.140's check untouched | in force |
| 10.152 | the automation rework by type: one input multiplier per automation type (1.0 / 0.75 / 0.5 / 0.25, F340), the book `1.2.d7`; railways re-referenced to the canon | in force; the canon since 2026-12-12 |
| 10.153 | companies' additional industries list every tiered industry's rungs highest first, deposits included (F342: the AI charters the first entry it can build and never revisits it); the AI's charter refresh (on `on_acquired_technology`, AI only, 90 days, single-industry manufacturing companies) | in force; the canon `1.2.d8` since 2026-12-13, not measured |
| 10.154 | the Qing strategic approach: vanilla's hard-lever nerfs kept, every AI lever that holds a country's effectiveness back removed, Qing's bespoke ones included; it guides every decision | in force as the direction (§2.4 item 6); its implementation contentious (Claude's brake/goal test by form: the user unsold, a cut may protect the economy and a 'goal' may block useful laws); no lever removed on the test alone |
| 10.155 | the config choices made before the Kuromi work are high-likelihood hypotheses: not mandates, not agnostic; the AI rework keeps them by default | in force |
| 10.156 | the generic strategies may be reworked too, for efficiency at the cost of roleplay, judged by measurement; "not an AI mod at its core" was too strong | in force; the Qing arm in round 2 |
| 10.157 | `1.2.d8d` canonised: Kuromi's AI 8.0 merged (Kuromi\* of F344), on his permission; how his frozen files follow a vanilla update and his own releases asked, not ruled (his 8.0 masks vanilla 1.15.2's changes in two places) | in force; the canon since 2026-12-18 (`dc62356f`) |
| 10.158 | the seven masked vanilla 1.15.2 changes ruled: the subject value and Russia's ecumenical question take vanilla's text; four strategies keep Kuromi's `max_regressiveness` plus vanilla's Factory Councils term; the book `1.2.d8d.1` amends his text in the build (`external_ai.amend`) | in force; the canon on 2026-12-18 (`24dff733`), loaded by F350, not measured; succeeded the same day by `1.2.d10` |
| 10.159 | the tech rework removed: the research journal entries, the innovation cut and the flat research adds × 1/3 go; the five 1.13.11 AI weights take vanilla 1.15.3's; the finish boost, AI schooling and shift work's × 1.2 dropped; the tier-gating tree kept (the minted three at `ai_weight` 1); the book `1.2.d10` (`1.2.d9` was taken) | in force; the canon since 2026-12-18 (`7f3ca69c`), loaded by F352, measured by F353 |
| 10.160 | the cooling after F353: `cost1` 1.5 → 2.25 on every manufacturing rung, nothing else moved (C 2.2, the desire ladder, farms, deposits); the number was left to the session by the user and sized by F354; the book `1.2.d11`, a fixed n = 3 | measured by F357 (n = 3: world GDP 0.81×, no hoard, none past the barrier: it overshoots); not canon (the canon stays `1.2.d10` until the user says); .1 (2026-12-19) no construction a no-brainer but gold, oil and rubber; the user's `cost1` is one multiplier on every economic building, for the next cost change; .2 about 1.2 over `1.2.d10` on every economic building proposed; .3 (2026-12-19, the user) the universal × 1.2 over `1.2.d10` on every economic building built as `1.2.d12` (`05109ed2`), measured by F360 (n = 3: world GDP 1.16×, none past the barrier, hoards above 1 GDP in the last years: too little); .4 about × 1.15 more proposed, crop farms left at 480; .5 (2026-12-19, the user) the same in rounder numbers built as `1.2.d13` (`67eeeda0`) and deployed for the user's playtest, measured by F361 (n = 4: world GDP 0.86× on the median, 0.88× on the mean, no hoard: slightly too much); .6 about 4% cheaper proposed and declined by the user (2026-12-20): the costs stay at `1.2.d13`'s |
| 10.161 | history bounds the ladder: value added per worker at base prices, t3 ÷ t1, read on the MEDIAN over the industries only: at most 20 (firm), probably not under 5, about 10 reasonable (F355: today 10.3); constrains A and B | in force; explosives (22) is within what history allows, steel (26) is above it (F356); both stay as they are, unlikely to be revisited in the current config family (the user, 2026-12-19, after F358: dear early steel costs little) |
| 10.162 | the tier anchor years 1836 / 1875 / 1905 / 1940 are withdrawn with the tech rework: t0 is what remains of the XVIII century, t1 the state of the art of the 1830s, t3 of the 1930s | in force; t2's date not given; the two scorecard lines are plain readings since 2026-12-19 |
| 10.163 | a tiered deposit rung is named by the ground (or the prey) it reaches, never by its machine, and without the method in brackets: mines and gold Shallow / Pumped / Deep / Deep-Level; fishing Inshore / Deep-Sea / Distant-Water; whaling Shore / Deep-Sea / Modern; oil wells Shallow / Deep | in force; built 2026-12-19 in `build.ps1`, first in `1.2.d13`, every later build of a book with deposits carries it; English in every language until the pre-release localization pass (ROADMAP) |
| 10.164 | the AI's choices since Kuromi's merge are expected to work: the a priori assumption is that they are better than vanilla's or than ours would be under tighter control; an odd choice is looked into when it does harm (exceptions: his mistakes, a poor fit with the tiers). First use: the few rifle plants are ignored, since the majors lack neither small arms nor army strength (F359) | in force |
| 10.165 | Austria looking weird is never by itself a point to investigate: its size is geographic and extremely variable in vanilla and in every mod config (it loses or gains land, absorbs subjects or holds many, and can become Germany and drop out of a reading on the tag change) | in force |
| 10.166 | the luxury rework now, in mod 1.2: the crafts' luxury methods go up to 100% of the output; dye stays in the craft porcelain line; if Austria's dye shortage outlasts it, maybe 1836 goods-transfer treaties; F362's small fix declined | in force; designed and built by §10.167 |
| 10.167 | the luxury rework's first design, `1.2.d14` (`f31ba8fa`, on `1.2.d13`): crafts none / half (porcelain ⅓) / all, the all step behind Mechanized Workshops with its second part at 0.9; the merged t2-3 textile and furniture lines sized on t2 (Elastics and Precision Tools back); t1 Ceramics 10 porcelain; a vanilla method may never vanish through our numbers (L61) | in force; built, not canon; its first ten years read by F363 (Austria's dye shortage cured; the trips left ruled, Russia's dye deferred); deployed for a playtest 2026-12-20 |
| 10.168 | the small balance decisions after `1.2.d13`: paper's input lift 1.2 → 1.1 in the next book; fertilizer's 1.2 → 1.0; Qing's remaining AI handicaps left for 1.2; manufacturing's share of the top ten re-referenced, few companies accepted at 0.40×; the military-tree boost dropped; no single unrecognized country is a metric, they are read together (H45, H46) | in force; the two lifts built into `1.2.d15` |
| 10.169 | the AI-value pass against misplaced capital, and the book `1.2.d15` (`8c962a26`, on `1.2.d14` with §10.168's two lifts): factories t0 200, t1 500; the textile, furniture and steel t2 hosts keep 2,420 throughout; plantations, logging, rubber, fishing and oil 2,500; first-rung mines 500; private investors weigh predicted profit double (1.5 → 3) and industrial goods half (4 → 2) | in force; the canon since 2026-12-22 (§10.170); its n = 10 stopped at 4 (2026-12-21); .1 the control `1.2.d14.1` (`c82acd94`, the lifts without the pass), measured by F365 (n = 6: misplaced capital 33.1% against the pass's 25.0%, world GDP 0.73×) |
| 10.170 | `1.2.d15` canonised; no single country's existence is a trip: the register reads the map by aggregates (countries, independent countries, the subjects' and the once-unrecognized countries' shares of world GDP), H42 only for the five great powers of 1836, H44 for the unifications (Germany and Italy in at least half of an arm's runs, Scandinavia in one of ten); the 1836 start's world GDP check stays, its trips ignored for now; Japan's 1836–45 tools and the shortage of fertilizer and explosives (F366) accepted; one more balance pass, to push t1 out in the late game, world GDP expected to fall a bit | in force; the canon since 2026-12-22; the pass is planned in a session of its own (cooling, focus on t0 and t1), nothing approved |
| 10.171 | the cooling withdrawn; the old factories pushed out by cheaper new ones and a slight heating: `1.2.d16` (`265b1cb3`, on `1.2.d15`), cost slope C 1.9 and inputs × 1.1 on the t0 and t1 rungs of eight industries (`_ab.in_low`), a ruled departure from §10.101's one lift per ladder | in force; the canon since 2026-12-22 (§10.172); measured by F369 and F372 (n = 6: the leaders' old factory workers down a third, world GDP 0.94×, on the aim) |
| 10.172 | `1.2.d16` canonised as measured and deployed for the user's playtest; the trims and check outcomes proposed after F369 (arms' input lift 1.2 → about 1.6, Qing's iron) not ruled; the 5% dearer programme withdrawn after F372 | in force; the canon since 2026-12-22 |
| 10.173 | no building may consume a good it makes: a hard build check with no exemption (`lint_pm_combos.mjs` check 11), which every book before `1.2.d17.1` whose streetlights make electricity fails; the arcades burn 1 coal in place of 1 electricity; `1.2.d17.1` (`1214c4f1`) canonised | in force; the canon since 2026-12-23, not measured |
| 10.174 | irrigated bananas make 55 fruit a level (vanilla 40), steam and diesel alike, in the next book `1.2.d17.2` (`ac4144b4`); a fix of a vanilla bug: once a game version fixes it, vanilla's figure is taken with no boost beyond it | in force; carried into `1.2.d18` |
| 10.175 | Kuromi's AI 8.1 merged as `1.2.d18` on `1.2.d17.2`: our method AI's employment term 0 kept over his 0.15, everything else his (vanilla's subsidy trio and shipyards back, the navy weights, the goods and research weights), the six §10.158 amendments retired | in force; the canon since 2026-12-24 (`bcab08cd`), deployed; a syntax probe and a fixed n = 4 |
| 10.176 | the AI's small navy since Kuromi's merge is left as it is (no lever on his supply-ship target, the disposal gate or the shipyards); the very obsolete warships it keeps and the sailors it pays without a ship are a known issue: no significant effect found (F374, F375) | in force; H07 accepted at its recorded size |
| 10.177 | mod 1.2's release: State Assets' visualisation to 1.2.1; only the tiered deposits' names translated before 1.2 (`config/localization/ground_names.json`), the rest of the localization pass to 1.2.1; three trips of `1.2.d18` accepted (no troop ships, Italy, Russian fine art 1836–45); one five-year no-DLC load before the upload; `1.2.d18` declared balance-ready by the user and released as mod 1.2.0 on 2026-12-25 (tag `v1.2.0`) | in force |
| 10.178 | synthetic rubber and oil for mod 1.3: the synthetics plant in three rungs (t1 dye only; t2 on `art_silk`, + silk; t3 on `catalytic_synthesis`, + silk, rubber, oil), separate rows, silk on vanilla's deal, rubber and oil a quarter of the dye each at 1:1; dropped only if 1.3 lands close to or after game 1.16 AND 1.16 reworks synthetics itself | ruled for 1.3; nothing built |
| 10.179 | the roadmap after 1.2: 1.2.1 no material change, a large interface rework; 1.3 the material release (synthetics, possibly more; company mandates over every tier without a charter likely); the book `1.2.1.d1` (`ui`: one pictogram and one throughput line per industry) | in force as the plan; `1.2.1.d1` built, not canon |
| 10.180 | the buildings list: one line per industry (grain farms and plantations as families) with one-button method controls on the line and the panel, and locks; no periodic script for a player convenience; "most profitable" is our own estimate (the engine's prediction is out of reach) | in force as the design; built as the book `1.2.1.d2` (`0c851600`, = `1.2.1.d1` + `ui.method_controls`; not canon), probed as the test book `uitest-mc1` (F382), seen in the game, deployed for the user's playtest; .1 (2026-12-30): every building in one of 39 lines (`config/building_lines.json`, the user's nomenclature), a line inside one of vanilla's views, "lock all" by view, six lines start locked; the Urban Center a line of its own, Claude's added lines, the order and the six lines that start locked all ruled (the user, 2026-12-30); .2 (2026-12-30): the buttons above the list act inside the view, "profit" counts the wage bill and works where only the staff changes, a building that makes no goods stays greyed; a planned building cannot be switched by any script (F383), and a deferred order is refused: effects on planned buildings abandoned (the user, 2026-12-30); found 2026-12-31 (F384): "profit" loses money in a large country (it prices methods at today's prices and the switch moves them; the USA 8.9% of GDP down on the user's 1903 campaign); .3 (the user, 2026-12-31): "profit" prices a method at the prices after its own switch, local goods included, one pass from the top with the choices remembered, a margin only against really tiny gains, every method valued with all its jobs filled at today's wage (no labour shortage, no wage change counted), checked on a local model first (`tools/profit_button_model.mjs`); built, pressed in the game and deployed (F385: the USA, Russia and Britain within 1% of the same campaign not pressed, Belgium about 4% above it); .4 (the user, 2027-01-01, after F386): "profit" counts a good's own output bonus, whatever gives it (read on the building), and of shortages only electricity's and transportation's, judged on what the state's power plants, dams, railways and urban centre could make on every method they can use; no other shortage, the staff rule unchanged, no further recursion; built, pressed in the game and deployed (F387: the game takes the model's decision in 12,429 of 12,443 groups; in the game the country totals read as under the rule before); .5 (the user, 2027-01-01): what a press switched is remembered for one day, in variables the game expires, so a second press the same day is a second pass; the infrastructure rule: where a state uses more infrastructure than it has, a railway, a port or street lighting takes the method that adds the most, unless a good it buys more of would then be short; "profit" still does not choose railway methods by what they earn (the more advanced one earns less on goods and wages in most states, F388; letting it choose is open, Claude against); an unsustainable start (Finland 1893) is not a test case; built, pressed in the game and deployed (F388: a press costs Britain 1922 and France 1936 about 3% of GDP against the same campaign not pressed); .6 (the user, 2027-01-01): no switch into a shortage, strictly (demand at twice the supply is the limit: the market's orders for a traded good, the state's own for a local one), the best candidate that passes taken; the smallest industry first (the lines by the country's workers in them, in a line the states by its workers there), so the pass is the same every time; built, pressed in the game and deployed (F389: the profit a press makes is measurable off the buildings' own figures and is negative in Britain 1922 and France 1936, −1.6% and −3.0% of the goods producers' profit: the press moves the price of a good the country itself makes against its other buildings; counting that in the estimate is proposed, not ruled); .7 (the user's test, 2027-01-01): a GDP-maximising button in place of "profit" tried and not adopted (F390: against not pressed it lowers GDP 6.1% in Britain 1922 and 4.0% in France 1936, the profit button 2.2% and 3.5%: it treats labour as free and switches automation off where nobody can be hired; a second variant, profit plus the price change on the country's other buildings, gives Britain +0.7% and France −9.1%); both stay in the emitter as switches, off by default (`ui.method_controls_aim`); .8 (the user, 2027-01-01): the four buttons that stay, on the row above the list and on every line: primary (the main method to the latest), profit (as built), secondary and luxury, automation and transportation, the last two with a click (as far up as leaves no good short: §10.180.6's test in the pass of "profit"), a shift-click (to the furthest) and a right-click (off); built, every kind of click pressed in the game and deployed (F391); Claude's readings await the user (the click takes the furthest method that passes; a method that needs electricity is passed over where the state makes none; Primary takes the last method listed, bronze on two artillery rungs); .9 (the user, 2027-01-01): two exceptions to "the furthest": Primary never switches to bronze on the two early artillery rungs, and on the staple farms the secondary button takes the orchard as the furthest line and never switches to sugar beets; built, pressed in the game and deployed (F391 addendum); .10 (the user, 2027-01-02): Primary takes the same pair (a click as far up as leaves no good short, a shift-click to the latest), "Lock" and "Unlock" act on the whole view, and every line starts unlocked (.1's six lines that start locked are gone); built, pressed in the game and deployed (F392); .11 (the user, 2027-01-02): the orchard stays the furthest secondary line on every staple farm, rye included (F393: on rye farms potatoes are worth more at base prices and in the Russian and Austrian markets, less in the British one); the automotive line starts locked, the only one, and "Lock" and "Unlock" act on it as on any line; pressed in the game and deployed (F393) |

---

# Part 3 — Metrics: how close we are

## 3.0 The goals in three goal tiers

Ruled 2026-12-07 as §10.145. A **goal tier** holds GOALS, and a goal is a principle read by one or more independent measures; the measures
under a principle may change while the principle stays (the user's example: how "old rungs outcompeted" is measured). "Goal tier" is never
shortened to "tier", which is a rung's (§2.3).

| goal tier | the goals | read by | in the loss | shown |
|---|---|---|---|---|
| — (a gate) | the investment loop never breaks (the barrier) | §3.2 | its value printed per run | always |
| **1** | the three Principal Main Design Goals (§10.142): **(a)** world GDP near vanilla early and late; **(b)** no capital abundance, the hoard first, U* second; **(c)** old rungs outcompeted | the criteria register (§3.2) and every reading that measures one of them (§3.3) | the register's terms | the ledger, in full |
| **2** | the other balance goals: automation paying under labour shortage (§10.140); the technology census; misplaced capital; play time (§3.4); the 1836 start stays vanilla (§10.146) | §3.3, §3.4 | not today (any may enter one) | the ledger, in full |
| **3** | build health: things the mod is not about, read against vanilla, each metric with its own measure, years and rule | `HEALTH_REGISTER.md`, `health.mjs` (§3.6) | never | one line when clean; violations in full |

**A material trip** of any goal's measure — beyond about 3σ of its reference AND beyond the measure's own size floor, both written per
measure (sigma alone trips on trivial offsets wherever vanilla barely varies) — **demands one of three recorded outcomes** (§10.146): **fix**
it; **re-reference** it (the user is indifferent: the mod's value is as acceptable as vanilla's, whether or not the mod moved it on
purpose, and the mod's own distribution becomes that measure's reference); or **accept it at a recorded size** (the deviation is undesirable
but too minor to act on, or the measure cannot be re-referenced by its nature: the reference stays, the item is an exception row watched
against its accepted size, and it trips again if it grows). The two differ by the user's attitude, not by the cause (§10.146 item 6).

## 3.1 Expected divergences from vanilla

What the goals (§1.1) and the changes (§1.2) should do to the numbers. The register (§3.2) turns most of these lines into ruled aims, the
important ones being levels of the mod's own and not ratios to vanilla (§10.120); the others are expectations, read in every report but not scored. A ratio is to vanilla's per-run median (§3.5) at the end
state (the 1932–1936 mean) unless a date is given.

| quantity | vanilla | expected in the mod | why | read by | goal tier |
|---|---|---|---|---|---|
| the 1836 start: map, output, prices | — | the same, inside vanilla's seed spread | 1836 stays vanilla (§1.4); the crafts are seeded to vanilla's output; the input lift is the one ruled exception | the 1836 start goal (§3.3, §10.146) | 2 |
| world GDP, as displayed | 1.0 | 0.90–1.00× at the end; a dip around 1890–1910 is expected, 1886 inside 0.79–1.01× (centred on 0.90) | modernising costs capital, so the world ends slightly poorer | register: the one important aim against vanilla | 1 (a) |
| unemployment including peasants (U\*) | — | **levels of the mod's own (§10.120): the USA 25% in 1913 and 15% at the end; Britain 10% and 5%; Germany 20% and 20%; the world 60% and 50%** | goal 4: capital is scarce, so fewer people find productive work | register: the eight depeasantation aims | 1 (b) |
| the investment loop | — | **never broken: no shortlist member of at least 2% of world GDP with a pool ÷ GDP averaging 1 or more over ten years** | past that point every other reading is unreliable (§10.120) | register: the barrier | the barrier |
| the hoard (investment pool ÷ yearly GDP), each major | — | as few majors as possible above 0.5 in 1935–36, and the shortlist's hoard above half its GDP as low as possible, levels of the mod's own | capital is spent on dear modern plants, not piled up | register | 1 (b) |
| industry-output prices, £ ÷ base, the markets' aggregate | 0.89–0.91 of its 1900 level in 1935 (1.15.1, 1.15.2) | **a fall of a quarter over 1900–1935** (0.75 or under), an aim of the mod's own (§10.128) | the frontier floods the market (§2.1); the main obsolescence driver; sized so t0 sheds workers once t2 is significant and t1 once t3 is | register | 1 (c) |
| building-input prices (PI), pop-goods prices in wage units (PP) | fall 9–15% and 8–13% over 1900–1935 | falling | obsolescence works through wages, not £ (F97) | minor readings since §10.128 | 1 (c) |
| productive workers per capita (W), world and shortlist; GDP of the shortlist | 1.0 | fewer workers per capita than vanilla, more output each | goal 4 seen against vanilla | minor readings, no weight | 1 (a) |
| workers on tier-0 rungs (T0) | vanilla's first methods survive wherever the AI does not switch | zero by 1936, or falling decade over decade | goal 2: old plants lose their market | register | 1 (c) |
| workers on t3 rungs ÷ all other tiers | — | as high as possible | the frontier takes over | register | 1 (c) |
| construction cost of a modern plant | one building cost for every method | t2 ×1.9, t3 ×3.6 of the vanilla building's cost (§1.3) | goal 3 | design | — (design) |
| misplaced capital | 10–19% of each decade's new capital | as low as possible | §2.4 | `misplaced_capital.mjs` | 2 |
| the technology leader's share of a tier's technologies | — | no aim since 2026-12-19 | the anchor years are withdrawn (§10.162); a plain reading | `tech_census.mjs` | 2 |
| value added per manufacturing worker at base prices, t3 ÷ t1 of the recipes | 2.8 (first to last method) | about 10 on the median, within 5–20 | §10.161 | `labour_productivity.mjs --book` | — (design) |
| the technology majors' technology count | 77 at 1900, 107 at 1936 | near vanilla's | vanilla's research since `1.2.d10`; before it the research cut, with industry entries compensating (§1.2) | `tech_census.mjs` | 2 |
| world trade | 1.0 | about 2× | traded quantities by class (§1.2, F161) | `trade_vs_gdp.mjs` | 3 (an expected divergence; no band ruled) |
| play time for a century | 1.0 | ≤ 1.10× of the same days' vanilla | §1.4 | `wall_clusters.mjs` | 2 |

## 3.2 The criteria register: goal tier 1's measures, the barrier and the loss

User-ruled 2026-11-17 as **§10.120**, which redoes the register of §10.83 (+ .4–.8), §10.85, §10.86.1 and §10.100 on the principle of
§10.113; those sections are now the record of the form before it. One rule set for the config iterator and for every batch report.
Its weights, its second capital term, T0–T3's scope and the spreads are **§10.123's, THE loss of the mod 1.2 calibration** (2026-11-20).

**The tools implement it since 2026-11-21:** `tools/testbed/ledger/criteria.mjs` reads the barrier, the aims and the loss below
(`--fit-spreads` refits the spreads, a recorded decision); the ledger's scorecard grades each register line by its distance in spreads;
the stop watcher ends a 2+1 book on a run past the barrier. T0–T3 and the old plants read the manufacturing list of
`tools/testbed/ledger/lib_industries.mjs`. A "broken by stall / runoff" in a session read before that date is the old form's verdict.

**The principle.**
0. **The three Principal Main Design Goals** (§10.142, 2026-12-06) are goal tier 1 (§3.0, §10.145) and rank above every other line;
   every line of this register measures one of them: world GDP close to vanilla in the early
   and the late game (a vanilla reference); no capital abundance, the hoard first and U* second; old rungs outcompeted, dying or shrinking
   (both independent of vanilla). Below them, a separate goal of the mod's own, like U*: in the high-tech majors mid-game wages make
   mid-game automation profitable at building level, and late-game wages late-game automation (the §10.140 check reads it; goal tier 2).
1. **The important goals are levels of the mod's own**, worded in absolute percentages. They do not move when vanilla moves on a new game
   version, and that vanilla crosses a line says nothing about the line.
2. **Goals in reference to vanilla are generally less important; of them only world GDP ÷ vanilla is an important target**, because
   government minting and prestige scale with it (§10.90).
3. **Every aim is soft.** An aim missed by a lot is as bad as it gets; nothing is graded worse.
4. **There is one barrier, and it is about validity, not severity: the investment loop broke.** Lack of labour to hire and capital piling
   up unspent are two wordings of it. Past it the economy is so unbalanced that every reading except that line is unreliable, so a run
   past it reports that line and nothing else as a result.
5. **Numbers are calibrated on data**, not carried over and not argued.

**Scopes and windows.** The **shortlist** = GBR · USA · FRA · NET · BEL · UNL · PRU · NGF · GER (`lib_markets.mjs`); the **world** =
every country. The **end of the game** is the 1932–1936 mean. A ratio to vanilla is to vanilla's per-run median **on the same game
version**. An aim is read on the **median of the usable runs, with the range beside it**: single countries scatter widely between runs
(Germany's U\* in 1913 runs from 4% to 73% over ten mod 1.1.1 runs), the world figure does not.

**The barrier** (per run): a shortlist member holding at least 2% of world GDP whose investment pool ÷ GDP **averages at least 1 over ten
consecutive years**. There is no separate check on labour: a member that still has labour does not hoard (no member-year above 1 GDP at a
U\* over 20% in 2,705), so the hoard carries the labour condition, and a fast-growing hoard is caught through its late years. A run past
it ends its book in the 2+1 test (the stop watcher), recorded as *past the barrier*, not as worse than a missed aim. On the game 1.15.1
batch 7 mod 1.1.1 runs of 10 and 6 vanilla runs of 10 are past it.

**The aims** (all soft). U\* = unemployed and peasants ÷ the workforce, as always.

| aim | level | of the mod's own, or against vanilla | weight in the loss |
|---|---|---|---|
| world GDP, displayed (`world.gdp`), at the end | 0.90–1.00 × vanilla | against vanilla: the one important ratio | 2 |
| U\* of the USA, 1913 · the end | 25% · 15% | own | 0.25 each |
| U\* of Britain, 1913 · the end | 10% · 5% | own | 0.25 each |
| U\* of Germany (GER, else NGF, else PRU), 1913 · the end | 20% · 20% | own | 0.25 each |
| U\* of the world, 1913 · the end | 60% · 50% | own | 0.25 each |
| industry-output prices: the run's own aggregate of scalable industry output (groceries, clothes, furniture, glass, paper, tools, steel, engines, fertilizer, explosives, automobiles, telephones, radios; price ÷ base, the median over the eight instrumented markets), 1935 ÷ 1900 | **0.75 or under** (a fall of a quarter; §10.128, user-ruled 2026-11-22) | own, never read against vanilla | 2 |
| capital: shortlist members holding at least 2% of world GDP with a pool above 0.5 of their GDP in 1935–1936 (the mean of the two summaries) | as few as possible | own | 1 |
| capital: the shortlist's hoard above half its GDP = Σ max(0, pool − 0.5 × GDP) over its countries ÷ its GDP, at the end | 0 | own | 0.5 |
| T0: workers on tier-0 rungs, by the rung's tier; manufacturing only (never the deposit rungs, no agriculture) | 0 at 1936, or falling decade over decade | own | 0.5 |
| T3 ÷ (T0 + T1 + T2), manufacturing only | the more the better | own | 0.5 |
| old plants pushed out (§10.121): the in-market backward-industry test (`laggard_pressure.mjs`), the share of its workers an industry two tiers behind a far better producer in its own market keeps over a decade; beside T0 | **under 100% and shrinking** decade over decade; manufacturing only, the motor's new t0 rung included; the deposit rungs never, agriculture not for now | own | 0.5 |

Falling industry prices are the main obsolescence driver (§2.1), and the size of the fall is an aim of the mod's own (§10.128): the
mechanism vanilla lacked up to game 1.13, never a calibration to fall faster than vanilla, whose own prices fall since 1.15 (industry
output 1935 ÷ 1900: 0.91 on 1.15.2, F285). The quarter is sized on the recipes: prices low enough that t0 sheds workers once t2 is
significant and t1 once t3 is (F285 §6: 0.85–1.0 of base for most goods when t3 takes over). The early rise of industry prices to about
1870, in vanilla and the mod alike, is left for now. PI and PP (until 2026-11-22 two terms of the loss, their level pegged to 0.8 of
vanilla's) are minor readings. Prices are not the outcome: on mod 1.1.1 T0, PI and PP read at or near their aims while a backward industry in its own market keeps
117% of its workers over a decade, as in vanilla, which is why the old plants' fate is a term of its own (§10.121).
For mod 1.2 the world's U\* still gives way to world GDP where the two conflict (§10.114).
**Outside the loss by ruling** (§10.121): research pace, misplaced capital and the rubber shortage, read beside it (§3.3); and play
time, not read at all during the 1.2 iterations (§10.123, §3.4). Misplaced
capital may get an AI-value pass of its own close to finalising the 1.2 balance, after the main iterations, with no extra leeway on the world-GDP aim
for what that pass adds: the 0.90–1.00 band, below vanilla because a focused player can exploit the mod's economy better, is the room (§10.121.2).

**Minor readings** (reported, flagged when far out, no weight in the loss): productive workers per capita (W) of the world and the
shortlist ÷ vanilla; the shortlist's GDP ÷ vanilla; the pool ÷ GDP (H) ÷ vanilla; war-goods
prices (PM); and the path of world GDP — a dip around 1890–1910 is expected, because countries hold technologies before they have built
the rungs where vanilla just switches (§10.82), but the 1886 point outside **0.79–1.01** of vanilla (centred on 0.90, 2σ of the 1.0
canon's own spread, §10.96.1) says something has likely broken.

**The reading gate** (§10.83.8) stays as a way of reading: U\* "at the aim" in a POOR world is not a result, since a world that never
industrialised keeps its peasants by identity. Quote U\* with world GDP beside it whenever world GDP is far from its aim. Per-country
SHARES stand as evidence; per-country LEVELS move with territory and are weak.

**The loss** (the iterator's objective; THE loss of the mod 1.2 calibration, §10.123): L = Σ w · d, where d is the distance from the
aim in units of that line's own spread between runs, with the weights of the table. The spreads are fixed constants: the standard
deviation over mod 1.1.1's 15 runs on game 1.15.1 (F271 + F272), re-fitted only by a recorded decision. The industry-price line's distance is how far its 1935 ÷ 1900 sits above 0.75, its spread 0.04227 fitted the same way
(§10.128). A falling-decade aim's distance
is the positive part of the mean decade-to-decade change of its logarithm in units of its spread, added to its level distance; T3's is
−ln(T3 ÷ (T0 + T1 + T2)) in units of its spread. The barrier's value is printed for every run, so books that both end past it still
compare on that line. At these weights world GDP still wins below its floor (§10.114): each −0.10 under 0.90 costs +1.44 against −0.90
from the U\* and capital terms on mod 1.1.1's seed axis. ⚠ It describes a book's residual; at n=2–3 it does not rank (§2.9).

**Retired by §10.120** (records, and still what `criteria.mjs` prints until it is changed): the hard band on world GDP and the hard line
on the 1836–1845 start (now minor readings); the shortlist's pooled-U\* 10% line and the capital-abundance thresholds (replaced by the
barrier); the closed-major term on Germany and its lucky-seed consensus (§10.100; Germany's two aims and the barrier cover it); the ratio
aims on U\*, W, H and the shortlist's GDP; §10.113's separate flag on a pool above 3 GDP; the soft boundaries as a grade of their own.
Three older open questions dissolve with them: the shortlist's U\* aim against its W aim, GDP per capita or total for the shortlist, and
the four fixes to the old loss.

**Superseded as criteria before that** (their scripts stay as diagnostics): the 2026-09-15 capital-abundance flag (`capital_flags.mjs`),
§10.79's hoarding tests, §10.82's workers ceilings and plateau test (`majors_workers.mjs`, `major_series.mjs`), F114's target bands (still
the divergence test of the 2+1 rule, `alignment_check.mjs`) and the 1.3× GDP stop.

## 3.3 Readings beside the register, by goal tier

Not loss terms; each is read in every batch report. Grouped by the goal tier they serve (§3.0, §10.145).

**Goal tier 1: readings of the three principal goals outside the loss**

- **The old rung beside its replacement** — per industry, workers on a rung two or more tiers behind the best rung their own country staffs
  (`old_rungs_by_industry.mjs`, the ledger's tables); the obsolescence census by regime, in-market vs trade (`trade_obsolescence.mjs`). This separates
  the ladder failing to retire a rung from a country that runs nothing newer; it does not see a backward country under another country's better
  plant in the same market, which the in-market backward-industry test reads (now a loss term, §3.2, §10.121.1). O_shed (per industry, the share
  of the old rung's century-peak workers shed by the end, F136), once proposed in place of T0, is parked until after 1.2 (§10.120 point 4,
  §10.121.1).
- **Input-price red flags** (§10.94, a standing check on every batch and probe): HIGH = ≥ 1.70 × base at every reading of a ≥ 2-year stretch; SWING = a
  ≥ 0.5 × base range within 3 years on < 10 units/week of supply (a shortage in disguise); every industrially consumed good except the local goods
  (electricity, transportation, services); the eleven tags' major markets. Headline: **problem market-years** (of 800) and **chronic markets** (≥ 20
  years), with a 3–15-sentence summary written with the `redflag-summary` skill (`redflag_metrics.mjs`; listing kept in `redflags_full.html`, not on the
  page). No flag is dismissed for want of demand: an industry that cannot start because its inputs are dear shows exactly that. SWING is common in
  vanilla itself — read it against vanilla's line. Trace a flag before describing it: who buys, how much, by which method, in how many
  readings, and what vanilla's same market shows on the same dates (F215: "tooling workshops short of oil in Germany" was seven Assembly Lines
  levels at one reading of four, in a market with no oil economy).
- **The first-run decomposition** after each arm's first run: GDP = population × productive workers per capita × GDP per productive worker, world and
  pool (`first_run_decomp.mjs`).

**Goal tier 2: the other balance goals** (play time: §3.4)

- **Misplaced capital** (§2.4, F206/F207) — `tools/testbed/ledger/misplaced_capital.mjs`; the yardstick of every AI-value change.
- **Technology** — the majors' technology gain against vanilla (`tech_census.mjs`; its anchor-year shares are readings without an aim, §10.162), timing against the narrative onsets
  (`tech_timing.mjs`), reliance on the research entries.
- **Automation under labour shortage** (§10.140, the user 2026-11-28; until the 1.2 config-tuning arc ends and on every game update): in the tracked
  countries under 5% U*, the wage the buildings pay beside U*, each labour-saving method's profit gain a level at that wage and its market's prices,
  and the share of eligible levels running it. Almost every such method should pay clearly. The reader is `tools/testbed/ledger/automation_pays.mjs`
  (built 2026-12-09, with the adoption shares below); F313 was the first reading (under the profit-only method AI 7–60% of eligible factory levels
  automate at 0–1% U*, against 91–100% with vanilla's method AI). On `1.2.d6` (n = 6) the best method pays on 10% of eligible levels in the
  tracked countries under 5% U* (23% with the staffing gain), the median break-even wage ×1.85 of the actual; vanilla 1.15.3 reads 10% and ×2.45.
  **Its two adoption shares** (the user, 2026-12-02), in every batch report, world and shortlist, by sector (farms, plantations, mining with oil,
  manufacturing; logging and fishing apart) and in total, by decade: the share of eligible levels running a **transport method** (one that cuts the
  workforce and adds transportation demand) and an **automation method** (any other workforce-cutting method outside the main group, taking coal,
  electricity, oil, tools and/or engines). Eligible = the owner holds the technology of at least one such method in the group; methods classified
  from the game files (a mod arm from its own built method files); levels from the summaries' `pms`. Read by `automation_pays.mjs` (its first
  section; the name `automation_share.mjs` was never used).

- **The 1836 start stays vanilla** (§1.4, §10.146; a goal-tier-2 goal since 2026-12-07) — its four measures in §10.132's order, each
  tripping on importance: (a) world GDP within ±3% / ±4% / ±5% of vanilla's median at 1837 / 1841 / 1846 (its trips printed and not counted for now, §10.170 item 3); (b) no new shortage in a major
  market in 1836–1845 (a market and good the arm's runs spend at least half their yearly readings short in, sell ÷ buy under 0.5, where
  vanilla's median is at most a fifth; a one-run arm: short in four-fifths, no vanilla run in more than a tenth; the good at least 0.5% of
  the market's buy-order value and its buy orders worth at least £1,000 a week at base prices, §10.146.7), read from telemetry's yearly GW lines over 19 markets — the eleven tags' and, since 2026-12-07, China's
  and seven more large ones (`WIDE_FEED_EXTRA_TAGS`); (c) a good's combined 1837–1838 output only where at least 1% of the world's goods
  output value is at stake; (d) the 1836 map (two states owned otherwise in every run where vanilla is unanimous; five for one run) and
  world population within ±2% (L13 holds the map at build time). Read against vanilla on the same game version by
  `tools/testbed/ledger/start_fidelity.mjs`, in the first-run report and the ledger's scorecard; the thresholds are a proposal (F329).

**Moved to goal tier 3** (§3.6, 2026-12-07): the dams' slot breaches (`dam_slots.mjs`, H63) and the supply ships (`supply_ships.mjs`, H06),
both read against vanilla with the rest of the build-health register.

## 3.4 Play speed

The budget: **the century's play time within +10% of vanilla's**. The grade is the **raw total a player waits through** (the main median, below);
the pop-matched per-unit cost is a diagnostic beside it, never the verdict — shrinking what the engine simulates is a legitimate way to meet the budget.

- **Same-days vanilla only.** Vanilla on the same game version played ×1.06–1.08 slower per unit of world in October than in August (F248), so a play
  time is not comparable across months: the reference is `VANILLA_WALL_REF` (the most recent same-harness vanilla, `lib_runs.mjs`). ⭐ Even inside
  one batch the machine moved: the alternating batch's two sessions read the canon at ×1.11 and ×0.996 of the vanilla beside it, both arms faster in the
  second (F249). So a mod-only reading is DIRECTIONAL, and a reliable wall clock is a comparison within a session against an alternating control (user,
  2026-10-25).
- **Three run clusters** (user-ruled 2026-10-07): (1) normal; (2) inexplicably slowed — a slowdown episode with no listed bug observed; (3) a LISTED
  vanilla bug directly observed in the run's saves. Main reports use clusters 1 + 2 combined; cluster 3 is reported as a count and the bug's name. The
  list holds one bug: **the fleet path loop** (a fleet recalled for repairs whose travel path the engine keeps extending; ≥ 200 path moves and ≥ 125k
  distance, gone once the slowdown ends — F218). No tick pattern is accepted as proof of a listed bug. On game 1.15 the loop is absent
  (F270: none in 81 kept or quarantined saves). Save summaries before v23 cannot see fleet paths on 1.15 (landmine L52, fixed in the
  reader 2026-12-18 with its detector `Test-LmL52`): `wall_clusters.mjs` now classes such a run's episodes as unobservable, never "no
  listed bug observed"; summaries from v23 on see them.
- **During the 1.2 balance iterations play time is not read** (user-ruled 2026-11-20, §10.123): an iterative run is not alternated against
  a same-days vanilla, and the cost is reasonably predictable. The budget is covered in the polishing touches, on an alternating batch.
- `tools/testbed/ledger/wall_clusters.mjs` reads it; slowdown episodes and the save quarantine that keeps saves for debug-mode inspection, the machine
  monitor and the per-tick profile are in `TESTBED_OPERATIONS.md`.

## 3.5 References, pools and which runs count

- **Vanilla references** (`tools/testbed/ledger/lib_runs.mjs`).
  - **Today:** since 2026-12-08, `VANILLA_REF` = `VANILLA_WALL_REF` = **vanilla 1.15.3's eight centuries**
    (`20261207_120618_g1153-vanilla8`, F330; save summary v22, the 19-tag yearly market feed). Runs pool only within one game version, and
    this is the default for every reading. The batch alternated with no mod arm, so a mod run's wall clock against it is directional (§3.4).
  - **Older references** keep their game version's name, for re-reading a session on the game it ran on:
    - `VANILLA_REF_1_15_2` / `VANILLA_WALL_REF_1_15_2` (F274's eight, the reference from 2026-11-20 to 12-08);
    - `VANILLA_REF_1_15_1` (n=16: F271's ten, run 22 of `20261109_005943`, F272's five);
    - `VANILLA_REF_1_13_11` (n=56: the summer n=18 + the October n=6 + F249's n=16 + the n=48 batch's n=16), with
      `VANILLA_WALL_REF_1_13_11` (F264's vanilla n=16).
  - `config/measured_base_wages.json` is the same eight 1.15.3 runs' wages since 2026-12-08.
- **The instrumented tags are eleven:** GBR · FRA · USA · PRU · NGF · GER · NET · BEL · UNL · RUS · JAP. `tools/testbed/ledger/lib_markets.mjs` is the ONE
  definition of the shortlist pool, the majors, the per-country members and the price-tracked markets. UNL (the United Netherlands) replaces NET and
  BEL where it forms. A market is named after its leader's adjective, so prices are keyed by TAG and resolved per run.
- **A state's market is one series across its tag changes** (GER continues NGF continues PRU; UNL continues NET; the French Commune's market continues
  France's); civil-war revolt states are NOT merged. PI/PP are read on the intersection of the arm's and vanilla's market SERIES, and the basis is
  printed.
- **Disclose the baseline.** Prefer the higher-n references; a result that needs a market only the eleven-tag runs carry (German, Belgian prices) says
  so where the number is quoted.
- **Only usable runs count** — a run that reached its own `until` date with no `abandoned_reason` (L17; `lib_runs.usableRuns`, the only definition).
  A run count in a session's name is not evidence. Runs pool across sessions only within one config FAMILY (same structure; `configFamilies`).
- Pre-v12 save summaries may have lost a country record to a civil war or revolt (L38): check with `summary_drops.mjs`.


## 3.6 Goal tier 3: build health

Things the mod is not about, read against vanilla so that a severe break is named at once (the 1.2 books' shipyards and navy went weeks
unseen, F315, F318, F325). **Silent unless violated** (§10.145): a clean batch shows one line, a violated metric its own numbers. The register
is **`HEALTH_REGISTER.md`** (each metric's measure, reading years and rule, and the metrics still to add), its reader
`tools/testbed/ledger/health.mjs`; save summary v22 carries the army and the navy by unit type for it (TESTBED_METRICS). The reference is
vanilla on the current game version, an older version standing in while the current one has few runs. Each metric has its own rule; a rule
changes only with the hold-out test re-run (each vanilla run as a one-run arm against the others: one false alarm in eight today) and the
back-test of F328. Read in the first-run report of every batch and in the ledger's scorecard as one line (`fill_ledger.sh` runs it). Never a loss term.

---

# Part 4 — The canon: what ships and where it stands

## 4.1 What it is

**Since 2026-12-24 `config/mod_config.json` + `config/tech_tree_options.json` are verbatim copies of the book `1.2.d18`
(`config/mod_config.1.2.d18.json` + twin)**: sha256 prefix **`bcab08cd9291ab2a1990`** (tree twin `097027ed1900e7c68a24`), canonised before its
runs (§10.175). It is `1.2.d17.1` below with two changes:
- irrigated bananas make 55 fruit, a fix of a vanilla bug (§10.174, the book `1.2.d17.2`);
- Kuromi's AI 8.0 → 8.1 (`external/kuromi_ai_8.1`, layout `b2b5d3a86f2d9610`). Our method AI's employment term 0 is kept over his 0.15, and
  the six §10.158 amendments are retired because 8.1 carries vanilla 1.15.3 itself.

By field diff nothing else moves but `_debug_version` and records. Made by `tools/make_external_release_config.mjs` on `1.2.d17.2`. Measured by
ten centuries (F376, F378: world GDP 0.98× vanilla 1.15.3 on the median, runs 0.67–1.33, none past the barrier, no hoard, loss 8.74) and loaded
without any DLC (F377). The user declared it balance-ready on 2026-12-25 (§10.177).

**It is mod 1.2.0, on the Workshop since 2026-12-25** (game 1.15.3; tag `v1.2.0` on `e54bf69b`, the release build). The release build is the book
itself, with no book swapped in; against the measured debug build it adds the deposits' names in ten languages and Pumping Engines' description, and
leaves out the logging. The Workshop's change note and both discussion posts were read back the same day and match the drafts word for word:
`CHANGELOG_WORKSHOP/1.2.0.txt` and `release_notes/published/`. `mod/` is that release build; the next default build turns
it back into a debug build. The deployed copy is, since 2026-12-30 on the user's word, the debug build of the book `1.2.1.d2`
(§10.180: `1.2.1.d1` + `ui.method_controls`, the buildings list; not canon), mirrored from the alternate folder `mod_1.2.1.d2`, not from `mod/`;
rebuilt 2027-01-02 18:31 with §10.180.10 (Primary's click and shift-click, "Unlock" on the whole view, every line unlocked at the start) and §10.180.11 (the automotive line alone starts locked).

**From 2026-12-23 to 12-24 `config/mod_config.json` + `config/tech_tree_options.json` were verbatim copies of the book `1.2.d17.1`
(`config/mod_config.1.2.d17.1.json` + twin)**: sha256 prefix **`1214c4f13afcd4b5d04b`** (tree twin `097027ed1900e7c68a24`, `1.2.d16`'s), canonised before
any full run (§10.173). It is `1.2.d16` below with two changes, so that no building consumes a good it makes:
- the engine works' own three automation lines cost tools in place of engines, at the same value (`power_lines_tools_in`; F370, F371);
- the urban centre's arcades burn 1 coal in place of 1 electricity (`pm_goods.pm_arcades`), so they no longer need electricity in the state.

By field diff nothing else moves but `_debug_version` and records. Not measured by full runs (F371 probed the first change). `mod/` and the deployed
copy are its debug build (2026-12-23 12:06, "Version 1.2.d17.1"; every linter and the preflight pass), deployed on the user's word the same day
after the 1.2.d16 Egypt playthrough's manual save was overwritten by a harness feed (landmine L62, BUGS_AND_FIXES 2026-12-23).

**From 2026-12-22 (evening) to 12-23 `config/mod_config.json` + `config/tech_tree_options.json` were verbatim copies of the book `1.2.d16`
(`config/mod_config.1.2.d16.json` + twin)**: sha256 prefix **`265b1cb3014108d2ab08`** (tree twin `097027ed1900e7c68a24`), canonised after its
runs (§10.171, §10.172). It is `1.2.d15` below with two changes against the old factories:
- the cost slope between tiers C 2.2 → 1.9: t2 14% and t3 25% cheaper, t0 16% dearer, t1 unchanged;
- inputs × 1.1 on the t0 and t1 rungs of textile, furniture, glass, tooling, motor, arms, artillery and munition (`_ab.in_low`).

By field diff nothing else moves but derived figures and records. Measured by F369 and F372 (n = 6: world GDP 0.94× vanilla 1.15.3 on the median, runs 1.11 / 1.00 / 1.14 / 0.89 / 0.80 / 0.68,
on the 0.90–1.00 aim; none past the barrier, no hoard; the leaders' t0 and t1 factory workers 2.9M in 1936 against 4.4M). `mod/` and the
deployed copy were its debug build (2026-12-22 22:09, "Version 1.2.d16"; every linter and the preflight pass).

**Earlier on 2026-12-22 `config/mod_config.json` + `config/tech_tree_options.json` were verbatim copies of the book `1.2.d15`
(`config/mod_config.1.2.d15.json` + twin)**: sha256 prefix **`8c962a26cc64905ec271`** (tree twin `7cc0e3f137915155d439`), canonised after its
runs (§10.170). It is `1.2.d10` below with four rulings on top:
- every economic building dearer (§10.160.3 and .5, the book `1.2.d13`);
- the luxury rework (§10.167, `1.2.d14`);
- fertilizer's input lift 1.0 and paper's 1.1 (§10.168);
- the AI-value pass against misplaced capital (§10.169).

By field diff nothing else moves but records. Measured by F364 (n = 4: world GDP 0.87× vanilla 1.15.3, runs 0.75–1.04, none past the barrier, no
hoard, misplaced capital 25.0%) against its control `1.2.d14.1` (F365). Dry-built, linted and through preflight as the canon; never deployed
(the deployed copy was `1.2.d14`'s debug build until `1.2.d16`'s).

**From 2026-12-18 (late afternoon) to 12-22 `config/mod_config.json` + `config/tech_tree_options.json` were verbatim copies of the book `1.2.d10`
(`config/mod_config.1.2.d10.json` + twin)**: sha256 prefix **`7f3ca69c79e5f4da7e1a`** (tree twin `c7698b333811876d2d49`). It is `1.2.d8d.1`
below without the tech rework (§10.159, `node tools/make_no_tech_rework_config.mjs --base config/mod_config.1.2.d8d.1.json --name 1.2.d10`,
record `_no_tech_rework_variant`): no `research_events` (the research journal entries, the finish boost, the entry-weight rule),
`research_levers` (the innovation cut), `ai_schooling`, `tech_ai_weights` (the five 1.13.11 weights take vanilla 1.15.3's) or
`tech_ai_weight_bespoke` (shift work × 1.2), and none of the six `vanilla_value_overrides` that cut the flat research adds to a third.
By field diff nothing else moves but `_debug_version` and the record; the tree twin is the base's. Loaded by a five-year syntax probe
(F352: no error class of ours), dry-built and linted; not measured. The user had named it `1.2.d9`, a name the Kuromi-ish recreation
already held.

**Earlier on 2026-12-18 (afternoon) `config/mod_config.json` + `config/tech_tree_options.json` were verbatim copies of the book `1.2.d8d.1`
(`config/mod_config.1.2.d8d.1.json` + twin)**: sha256 prefix **`24dff733472584ec6a6c`** (tree twin `c7698b333811876d2d49`). It is
`1.2.d8d` below with six amendments of Kuromi's text applied in the build (§10.158, `external_ai.amend`, `tools/external_ai_amendments.mjs`):
vanilla 1.15.2's subject value and Russia's ecumenical-question state value in his default strategy, and vanilla's Factory Councils term
added after his `max_regressiveness` in the conservative, progressive, nationalist and Meiji strategies. By field diff nothing else moves
but `_debug_version`. Loaded by a five-year syntax probe (F350: no new error class), dry-built and linted; not measured. His copy is read
from `external/kuromi_ai_8.0/` in the repository; how his text follows updates is ON_GAME_UPDATE §2.1.1.

**Earlier still on 2026-12-18 `config/mod_config.json` + `config/tech_tree_options.json` were verbatim copies of the book `1.2.d8d`
(`config/mod_config.1.2.d8d.json` + twin)**: sha256 prefix **`dc62356f78139a6817c3`**, with the tree twin `c7698b333811876d2d49` (`1.2.d8`'s).
It was canonised on Kuromi's permission (§10.157). The book is `1.2.d8` below with Kuromi's AI 8.0 merged in as F344's Kuromi\*:
- `external_ai` takes his files from the frozen copy `C:/claude-code/kuromi_ai_8.0` (layout `4cf0608476f1e579`) through `emit_external_ai.mjs`,
  with the tiers winning where he contradicts them, all of his method AI but our employment term, and nothing else changed;
- his construction target: one point per £500 of income above £5,000, and the pool-size term at £500 a point.

By field diff nothing else moves but records. The book is dry-built and linted (2026-12-18). F344 measured it as Kuromi\* (n = 3): world GDP
1.35× vanilla 1.15.3, two of three runs past the barrier on Britain. ⚠ His 8.0 is written for game 1.15.0, and his full copy of
`00_default_strategy.txt` masks vanilla 1.15.2's two changes to that file (§10.157), carried in by `1.2.d8d.1` (§10.158).

**From 2026-12-13 to 12-18 `config/mod_config.json` + `config/tech_tree_options.json` were verbatim copies of the book `1.2.d8`
(`config/mod_config.1.2.d8.json` + twin)** — sha256 prefix **`6299b8ac09adf02b9695`** (the tree twin `c7698b333811876d2d49`, `1.2.d7`'s),
canonised before its runs (§10.153): `1.2.d7` below with companies' additional industries (`extension_building_types`) listed highest rung
first, deposits included, and the AI's charter refresh: when an AI country first gains the technology of a manufacturing rung above its
industry's first, `industry_charter.possible` fails for 90 days for its companies whose additional industries are that one industry, so the
engine drops their charter and the AI grants it again on the newest rung (F342; `company_extension_order: "top_first"`, `charter_refresh`,
`node tools/make_charter_config.mjs --base config/mod_config.1.2.d7.json --name 1.2.d8`; by field diff nothing else but records). Dry-built
and linted (2026-12-13); `mod/` and the deployed copy stay `1.2.d6`'s debug build for the user's playtest. Not measured.

**From 2026-12-12 to 12-13 `config/mod_config.json` + `config/tech_tree_options.json` were verbatim copies of the book `1.2.d7`
(`config/mod_config.1.2.d7.json` + twin)** — sha256 prefix **`3f60249ec643d633385f`** (the tree twin `c7698b333811876d2d49`, `1.2.d6`'s), canonised before its runs
(§10.152): `1.2.d6` below with one input multiplier per automation type (`automation_inputs.by_type`, F340): every goods input of the farm
tools, steam threshers, steam and diesel tractors, barbed wire and electric fencing × 0.75; of the automatic power looms, mechanized looms,
automated bakery, bottle blowers, refrigerated storage and rail cars, flash freezing, log carts, rail transport and tanker cars × 0.5; of the
assembly lines, chainsaws, steam donkey, water-tube boiler and rotary valve engine × 0.25 (`node tools/make_automation_inputs_config.mjs --base
config/mod_config.1.2.d6.json --name 1.2.d7 --by-type …`; by field diff nothing else but records). Built and linted (2026-12-12); `mod/` and the
deployed copy stay `1.2.d6`'s debug build for the user's playtest. Not measured.

**From 2026-12-08 to 12-12 the canon was the book `1.2.d6`
(`config/mod_config.1.2.d6.json` + twin)** — sha256 prefix **`2223aa4623747fc5eec1`** (the tree twin `c7698b333811876d2d49`), canonised before its runs
(§10.149), generated and built on game 1.15.3: `1.2.d5.2`'s book below with the sail fleets' steam switch (§10.148: the sail fishing and whaling rungs
switch to vanilla's steam methods on the owner's `gantry_cranes`, and the steam rungs return to vanilla's recipe, 100 fish and 40 oil + 20 meat) and
mod 1.1.3's two levers carried in (§10.144: the shipyard's AI base desire 3000, the industrial and modern ports' AI base value 20,000)
(`node tools/make_book12.mjs --prefix d6 --name 1.2.d6 … --shipyard-ai 3000 --port-weight 20000 --sail-steam 1`, `1.2.d5.2`'s other flags). By
field diff nothing else moves but records and `tech_ai_weights`' label (vanilla 1.15.3 moves no weight). `mod/` and the deployed copy are its
debug build (2026-12-08 10:35, "Version 1.2.d6"; every linter and the preflight pass), replacing the 1.1.3 release build. Not measured.

**From 2026-11-29 to 12-08 the canon was the book `1.2.d5.2`
(`config/mod_config.1.2.d5.2.json` + twin)** — sha256 prefix **`2e0771b630ce587d463c`** (the tree twin `af6d9128fe618becf266`), canonised before its runs
(§10.141): `1.2.d5.1`'s book below with the shipyard's AI base desire 1000 → 2000 (`node tools/make_book12.mjs --prefix d52 --name 1.2.d5.2 … --shipyard-ai
2000`, `1.2.d5.1`'s other flags; one more `vanilla_value_overrides` entry; by field diff nothing else but records and `_debug_version`). Shipyards are
exempt and their AI value is set to get them built (§10.92.1): the tiered books built a fifth to a half of vanilla's, and Britain's supply ships ran
short (F315 and its addendum). `mod/` and the deployed copy are its debug build (2026-11-29 17:32). Not measured.

**From 2026-11-28 (evening) to 11-29 the canon was the book `1.2.d5.1`
(`config/mod_config.1.2.d5.1.json` + twin)** — sha256 prefix **`4cef9fda261ad3a3680a`** (the tree twin `1cbd94108867b8809e41`), canonised before its runs
(§10.139.3): `1.2.d5`'s book below regenerated under its own name (`node tools/make_book12.mjs --prefix d51 --name 1.2.d5.1` with `1.2.d5`'s other flags;
by field diff only records and `_debug_version`), built with `emit_secondaries.mjs` fixed: the engines of 17 factory power lines are in their
`building_modifiers`, so those methods charge engines in place of their tools as §10.116 rules (from `m12-first` to `1.2.d5` they charged neither;
landmine L59, BUGS_AND_FIXES 2026-11-28). Measured by six centuries (F314, session `20261128_183605_g1152-1.2.d5.1-n6`: world GDP 0.94× vanilla 1.15.2,
none past the barrier, loss 10.10).

**Earlier on 2026-11-28 the canon was the book `1.2.d5`
(`config/mod_config.1.2.d5.json` + twin)** — sha256 prefix **`58eb825abd934cd2fb96`** (the tree twin `8a07ee31b81dbe65733b`), amended in place by §10.139.2
(2026-11-28) from `578ea3ca` (tree twin `f6e52f6726eb6b34fd2c`; §10.139 and §10.139.1, from the probed draft `d391a9e7`): `node tools/make_book12.mjs --prefix d5
--name 1.2.d5 --naval-lowered 1 --tech-pass 2 --A 2.35 --craft-cost-div 10 --deposit-cost-level 0.75 --country-effects 1 --pool-term 78 --cost-ratio 2.2
--cost1 1.5 --ai-ladder 413,1000,2420,5856 --pm-ai c20 --lighting d5 --agri-cost 400`. **§10.139.2** cools the economy for the profit-following method AI:
factories `cost1` 1.2 → 1.5 (× 1.25 on every manufacturing rung, crafts 33 → 41 points; on an 800-point industry 545 / 1,200 / 2,640 / 5,808), the sixteen
farms, ranches, vineyards and plantations at 400 points (vanilla 200; the build owns `02_agro.txt` and `04_plantations.txt` for it), and the method weights
only on the two passenger carriages, 20,000 each (none on lighting or public transport); by field diff against `578ea3ca` nothing else but records. With
§10.139:
street lighting that pays the urban centre — gas 0.1 coal → 5 services and −250 laborers, electric 0.5 coal → 10 services + 1 electricity with 50 engineers
and −500 laborers, arcades 1,500 laborers / 2,600 clerks / 1,000 shopkeepers (field diff against `1.2.d4`: `pm_goods`, `pm_employment`, `_lighting`,
`_debug_version` and labels). Not measured (the draft only by engine probes, F310 §3, §5). `mod/` and the deployed copy are its debug build (2026-11-28);
its fixed n = 6 (`20261128_151332_g1152-1.2.d5-n6`) was stopped after one finished century when the L59 defect was found (F313 §4).

**Earlier on 2026-11-27 the canon was the book `1.2.d4`
(`config/mod_config.1.2.d4.json` + twin)** — sha256 prefix **`2b5741a8502000c8f7ff`** (the tree twin `3098363de1a2256c5700`), canonised before its runs
(§10.138), `node tools/make_book12.mjs --prefix d4 --name 1.2.d4 --naval-lowered 1 --tech-pass 2 --A 2.35 --craft-cost-div 10 --deposit-cost-level 0.75
--country-effects 1 --pool-term 78 --cost-ratio 2.2 --cost1 1.2 --ai-ladder 413,1000,2420,5856 --pm-ai c`: the book below with the production-method AI of F309's
candidate C — NAI `PRODUCTION_METHOD_PRODUCED_VALUE_FACTOR` 0, `PRODUCTION_METHOD_EMPLOYMENT_CHANGE_FACTOR` 0, `PRODUCTION_METHOD_PROFIT_FACTOR` 1, and `pm_ai_value`:
50,000 on electric streetlights, motor carriages and steel passenger carriages, 20,000 on gas streetlights, trams and wooden carriages (field diff: nothing
else but `_pm_ai`, `_debug_version` and labels). Its batch: `20261127_114554_g1152-1.2.d4-n2` (a fixed n = 2, every save kept).

**From 2026-11-25 to 11-27 the canon was the book `1.2.d3`
(`config/mod_config.1.2.d3.json` + twin)** — sha256 prefix **`26524bbd8a9277d8f967`** (the tree twin `6b43caaf03f14afd`), canonised before its runs
(§10.137), `node tools/make_book12.mjs --prefix d3 --name 1.2.d3 --naval-lowered 1 --tech-pass 2 --A 2.35 --craft-cost-div 10
--deposit-cost-level 0.75 --country-effects 1 --pool-term 78
--cost-ratio 2.2 --cost1 1.2 --ai-ladder 413,1000,2420,5856`: the book below with cost slope C 2.2 and `cost1` 1.2 on every
manufacturing rung and the desire ladder 413 / 1000 / 2420 / 5856 (field diff: nothing else but `_debug_version` and labels). Measured by ten centuries
(F304's two and F305's eight, `20261125_102801_g1152-1.2.d3-n2` and `20261125_171121_g1152-1.2.d3-plus8`: world GDP 0.90× vanilla 1.15.2 on the median, runs 0.62–1.13, no run past the barrier).

**Earlier on 2026-11-25 the canon was the book `1.2.d2.1`
(`config/mod_config.1.2.d2.1.json` + twin)** — sha256 prefix **`cdd438f6f831506976fb`** (the tree twin `208a4ef0ebd38697`), canonised before its runs
(§10.136), `node tools/make_book12.mjs --prefix d21 --name 1.2.d2.1 --naval-lowered 1 --tech-pass 2 --A 2.35 --craft-cost-div 10
--deposit-cost-level 0.75 --country-effects 1 --pool-term 78`: the book below with the pool-size term in the AI's construction target (§10.135; field
diff: nothing else but `_debug_version` and labels), and, in the build, the dam slots back on the map (F298) and the state floor of the 1836
deposit levels (§10.136). Measured by three centuries (F301: world GDP 1.36×, one of three past the barrier).

**From 2026-11-24 to 11-25 the canon was the book `1.2.d2`
(`config/mod_config.1.2.d2.json` + twin)** — sha256 prefix **`102f924c6abf5155`** (the tree twin `f72917a24fd8c954`), canonised before its runs
(§10.133, §10.134), `node tools/make_book12.mjs --prefix d2 --name 1.2.d2 --naval-lowered 1 --tech-pass 2 --A 2.35 --craft-cost-div 10
--deposit-cost-level 0.75 --country-effects 1`: the book below with the gold rungs minting 500 a level and the gold explosives lines half
of vanilla's (field diff: nothing else but `_debug_version` and labels). Measured by four centuries of a batch of seven, stopped (F299).

**From 2026-11-23 to 11-24 the canon was the mod 1.2 book
`config/mod_config.g1152-canon12b.json` + twin** (`1.2.d1` in the debug numbering) — sha256 prefix **`2b4ec38a24535e0a`** (the tree twin `36f9a19ddfb3fdfd`), canonised
before its runs (§10.132), `node tools/make_book12.mjs --prefix c12b --name g1152-canon12b --naval-lowered 1 --tech-pass 2 --A 2.35
--craft-cost-div 10 --deposit-cost-level 0.75`: the book below with A 2.35, the crafts at 30 points and the five mines, gold, fishing and
whaling at 0.75× cost on every rung (field diff: nothing else). Measured by six centuries (F293, F294: world GDP 0.97× vanilla 1.15.2
at the median, runs 0.78–1.24; two of six past the barrier; loss 9.31 on the four intact). Its gold rungs
mint nothing (F296).

**From 2026-11-22 to 11-23 the canon was the mod 1.2 book `config/mod_config.g1152-canon12.json` + twin** — sha256 prefix **`3978ad1917b0f9ea`** (the tree twin `0376680b3fae3f19`), canonised on
game 1.15.2 before its first runs (§10.131; commit `a04216fe`), `node tools/make_book12.mjs --prefix c12 --name g1152-canon12
--naval-lowered 1 --tech-pass 2`: every ruling of 2026-11-21/22 in one book — the 1.1.1 canon's chain with the motor ladder (Compound
Engines), C 2.0, the desire ladder 455 / 1000 / 2200 / 4840, the quarter, nine tiered deposits at cost step 1.3 with the 1836 pair
(logging untiered), the research mark and weight rules, tier-scaled and craft lines, engines on the power lines, the craft seeding fixes,
the world gate and irrigation's drives (§10.115–§10.126); naval technologies lowered only while their entry ticks (§10.127); the
technology pass (§10.129, §10.130); the administration and urban-centre entries held, every held follower a quarter (§10.131). Measured by
five centuries (F289: world GDP 0.61× vanilla 1.15.2; `20261122_142920_g1152-canon12-n3` and its continuations). The Workshop
carried mod 1.1.3 (the 1.1 book with a shipyard fix, below) until mod 1.2.0 on 2026-12-25. Its predecessors, unmeasured or measured as
non-canon books, are `m12b-first` (F283, F284), `m12c-first` and `m12d-first`. Parts 1–3 still describe mod 1.1.x where the 1.2 rulings
have not been folded in; the rulings in BALANCE_FRAMEWORK win (see the header).

**Mod 1.1.3 (game 1.15.3, on the Workshop from 2026-12-07 to 12-25; §10.144) is the book `config/mod_config.1.1.3.d1.json` + twin** — sha256
prefix **`d8becc5566a4ceb302fb`** (the tree twin `2928a5bf79758281`, the 1.1 canon's): the 1.15.1 canon below (`697d4869`) with the
shipyard's AI base desire 1000 → 3000 and the AI base value 20,000 on the Industrial Port and Modern Port methods
(`tools/make_fix_config.mjs`, its record `_fix_variant`), built on 1.15.3 by today's emitters (GAME_UPDATE_1_15_3 X41–X42: vanilla 1.15.3
moves nothing the 1.1 book stores; the power plant keeps 1.15.2's AI desire, §10.143). Measured by F326 and F327: three centuries against
two of vanilla 1.15.3, the world's fleet support 0.86–0.94× vanilla's, Britain's about half yet never short, world GDP 1.12× vanilla
1.15.3's, every run past the barrier on a hoard about twice vanilla's. The release build copied the book over `config/mod_config.json` for
one commit, `75481a6f` (tag `v1.1.3`); the canon returned to `1.2.d5.2` in the next. The change note as published is
`CHANGELOG_WORKSHOP/1.1.3.txt`: the user's edit says "AI-generated and then human-edited", and its testing section stands before "Not yet in
1.1.3". The known issues as published drop the draft's shipyard line (the user: importance × severity too low once the world is near
vanilla). `mod/` and the deployed copy were the 1.1.3 release build until `1.2.d6`'s debug build replaced them (2026-12-08).

**The 1.15.1 canon (mod 1.1.1 and 1.1.2; kept as the record) is the named book
`config/mod_config.g1151-canon-bz-dcu-ra-il-aw.json` + `config/tech_tree_options.g1151-canon-bz-dcu-ra-il-aw.json`** — sha256 prefix
**`697d4869aefc3225`** (the tree twin `2928a5bf79758281`), canonised 2026-11-12 on game 1.15.1 as **mod 1.1.1** (§10.111.1, §10.111.3;
GAME_UPDATE_1_15_1.md Q1, Q8): the 1.15 canon's chain replayed on 1.15.1 (`tools/replay_canon_chain.mjs --prefix g1151`, then the four recorded 1.15
steps, giving `g1151-canon-bz-dcu-ra-il`, `c1274f15`, never measured), then the AI-weights step (`tools/make_tech_ai_weights_config.mjs`, its
record `_tech_ai_weights_variant`; it reads the research entries from the base book's build). Its field diff against the 1.15 canon: the electrics
t2 rung's iron, copper and tools, following vanilla 1.15.1's telephone recipe, value-neutral, and `tech_ai_weights` (six technologies' 1.13.11
weights) — nothing else. Measured by F271 (10 + 10 centuries on 1.15.1, 2026-11-12 → 11-14) and F272 (five + five more). **Released on the
Workshop as mod 1.1.1** on 2026-11-15 (tag `v1.1.1` on `43bade2`; `CHANGELOG_WORKSHOP/1.1.1.txt`) and, **on game 1.15.2, as mod 1.1.2** on
2026-11-19 (§10.122, GAME_UPDATE_1_15_2.md): the same book, its chain replayed on 1.15.2 reproducing it but for two record labels the build does
not emit, so nothing was canonised; the release build is commit `5223be7` (tag `v1.1.2`), the change note as published
`CHANGELOG_WORKSHOP/1.1.2.txt` (the draft's word for word). `mod/` and the deployed copy are that release build; the next default build
turns them back into a debug build. Verify with `sha256sum config/mod_config.json`. Mod 1.1.2 on 1.15.2 is measured only by its smoke test
(F273, a syntax probe); a vanilla 1.15.2 reference batch comes next (§10.122).

**The 1.15 canon** (mod 1.1, game 1.15.0; canonised 2026-11-08, kept as the record) is `config/mod_config.g115c-canon-bz-dcu-ra-il.json`, sha256
**`a52b0acacd6b6b6e`** (tree twin `db96307af17c22ee`; §10.109.5; GAME_UPDATE_1_15.md Q1): the 1.0 canon's recorded chain replayed on game 1.15
(`tools/replay_canon_chain.mjs --prefix g115c`, proven to reproduce the 1.0 canon field for field on 1.13.11) + bronze artillery (§10.108.2) + dam
copper (§10.108) + copper in trade class C (§10.108.3) + game 1.15's two new flat research adds ×1/3 (§10.109.1) + the idea entries' 1.15 laws
(§10.109.3). Its field diff against the 1.0 canon: copper in the five rungs where vanilla 1.15 puts it, value for value; the two bronze variants;
copper's traded quantity 12; `dams.inputs_per_50`; two `vanilla_value_overrides`; two idea-entry labels and the monthly global effect — nothing
else. Measured by F268 (n=1 each) and by `20261109_005943` runs 1–20 (10 + 10 centuries on 1.15.0); its release build, mod 1.1.0, is commit
`8cbe4a0` (tag `v1.1.0`). The first 1.15 probe (F265, n=1 to 1856) ran its candidate before Q2/Q6/Q9, and without any DLC (F266).

**The 1.0 canon** (mod 1.0, game 1.13.11; canonised 2026-10-21, kept as the record) is `config/mod_config.jex-dam4s-rs-x25-m10ac-dpriv-wm99.json`,
sha256 **`9a05d36da42c1511`** (tree twin `04ac513168388956`): the polish rulings (§10.102), the R4 proofread's text and the urban-centre entries'
live figure (by field diff). F249 and F250 measured `728f2c7f84e6f467` (the same book but for those records); **F264 measured its build**
(48 centuries, 2026-10-30 → 11-08). Its release build is commit `796ce9f`, rebuilt after the player rename as `4186eff`, the Workshop
upload of 2026-10-30 (tag `v1.0.0`).

**The canon build** (since 2026-11-08 on game 1.15): the book above, built by today's emitters, which carry everything not in the book — the art
(`art/`: the square and the 16:9 thumbnail, three technology icons, three method icons; POLISH R2, R5, R10), vanilla's electricity gate on our
main methods (`required_input_goods = electricity`, POLISH B4; on 1.15 also on vanilla's own automated bakery, U28), the naval research entries
naming their ship types (BUGS_AND_FIXES 2026-10-27), the 1.15 journal-entry syntax (`outcome`, `activation_description`; U21, U27), vanilla's
journal-entry-conditional AI desire on every non-craft rung (§10.109.2, L47), and the crafts kept out of 1.15's new level counts and IP4's negotiation promise by native counts
(§10.109.4, §10.109.6, with an init tripwire on its premise; landmines L48 and L49 guard the class), and the research entries in a themed
journal group of their own, "Tech Advancements and Inventions" (1.15's `themed = yes`, GAME_UPDATE_1_15 U74), the canals and dam surveys in
another, "Great Works" (U77), and a lint that keeps the Tsar's educational reform draw vanilla's (U78). The electricity BUILD condition of §10.106 is NOT in it (deferred; a known issue). The
repository builds for game 1.15 only (GAME_UPDATE_1_15 U72).

**What it contains is everything §1.2 describes, built by the formula of §1.3 at the values given there.** The provenance records inside the book —
`_ab`, `_artisan`, `_merge`, `_*_variant`, `_canon_*`, `_polish_*` — carry the commands that regenerate it. The record inherited from
`canon4v-hai3` is `_canon_canon4v_hai3_inherited` (renamed 2026-10-27); `_canon_2026_10_16`, `_wm99_variant` and the `_polish_*` records name the 1.0
canon, copied by the replay (`_replay`); `_method_variants_variant`, `_dam_inputs_variant`, `_value_overrides_variant` and
`_research_conditions_variant` carry the 1.15 steps.

What §1.2 and §1.3 leave out:
- **Investment AI:** the private pool's cost divisor 0.000125; the investment-pool defines — too-large-pool factor 0.95, critical 1.0, excessive
  2.0, the queue cap 0.1, long / very long construction 160 / 240 weeks (§10.75, F158).
- **Research:** nothing stored since `1.2.d10` (§10.159: no `research_events`, `research_levers`, `ai_schooling`, `tech_ai_weights` or
  `tech_ai_weight_bespoke`, no innovation override); the minted technologies' `ai_weight` 1 is written by `emit_techs.mjs`.
- **Dams:** the four ruled classes and their slots (§10.89.13); staffing 10 laborers / 15 machinists / 10 engineers per 50 electricity;
  upkeep 1 tools + 0.5 engines + 0.75 copper per 50 electricity (§10.108; 1 tools + 1 engines in 1.0); the four dam types `must_have` in every
  administrative strategy.
- **Trade and defines:** the five-class traded-quantity table at ×1 (F159 §7), copper in class C (§10.108.3); `NEconomy.WORLD_MARKET_MONOPOLY_THRESHOLD = 0.99`.

## 4.2 Where it stands (2026-12-25)

- **The mod 1.2 book is built (2026-11-21, §10.125 and §10.126), not canon:** `config/mod_config.m12b-first.json` (+ twin), `node
  tools/make_book12.mjs --prefix m12b` on game 1.15.2 — the motor ladder with Compound Engines, C 2.0, the desire ladder 455 / 1000 / 2200 / 4840,
  the quarter, nine tiered deposits at cost step 1.3 (logging untiered, §10.126) with the 1836 pair, the research mark and weight rules, tier-scaled and craft lines, engines on the power lines, the craft seeding fixes, the
  world gate and irrigation's drives. Every linter and preflight pass; it is deployed for the user's check from the alternate build
  `mod_m12b` (`mod/` still holds the 1.1.2 release build). Its predecessor `m12-first` (logging tiered, no pair) is what the user's first
  check loaded. **Measured by five centuries** (F283, n = 1; F284, n = 4, read together, 2026-11-22): no run past the barrier, world GDP
  0.82× vanilla 1.15.2 (0.71–1.02), level to 1866–1880, then a dip to 0.64–0.83 in 1886–1916 and a recovery from about 1920; the world's U\*
  on its aims while the leaders scatter run to run; PI 1.00× (falling), the largest term of the loss; loss 14.51. The iterations start here.
  F285 re-read it (2026-11-22): the PI term (6.15) and the PP term (1.46) are all the level part pegged to vanilla, which §10.128 rules out
  (on its own path m12b's PI falls 19% over 1900–1935, vanilla 1.15.2's 15%); and the ledger's tier lines count the nine deposits as
  manufacturing (new levels below the best tier 46% published, 26–28.5% on manufacturing alone). The ledger is refilled on its four complete
  runs (claude.ai/artifact/JDdqJ13XanbEZvwmtA4W6y): the deposits in a section of their own, prices by goods class, and the loss under
  §10.128's price term, 12.34 (industry prices 0.89 of their 1900 level against the 0.75 aim, 6.49 of it).
  **Its successor `m12c-first`** (2026-11-22, sha256 `e355eeb1823040bd`, `make_book12.mjs --prefix m12c --naval-lowered 1`) adds only
  §10.127 (naval technologies lowered only while their entry ticks); built as the alternate `mod_m12c`, not measured, not deployed.
  **The technology pass** (the user, 2026-11-22; F286, F287; §10.129, §10.130) **is built as `m12d-first`** (sha256 `2e25dfe4c09dd51f`,
  `make_book12.mjs --prefix m12d --naval-lowered 1 --tech-pass 1`, the alternate `mod_m12d`): the research-entry references the 1.2
  book broke (railways, flash freezing, navigation, combustion engine's sources), pumpjacks on rotary valve engine in place of dynamite,
  mining workers as a source for nitroglycerin and dynamite, the military industries' marks × 0.25, the financial entries and
  macroeconomics held, shift work's AI weight × 1.2. Not measured, not deployed.
  **The canon since 2026-12-24: `1.2.d18`** (`bcab08cd`, §10.175) = `1.2.d17.1` with irrigated bananas at 55 fruit and Kuromi's AI 8.1 (our method AI's employment term kept, the §10.158 amendments retired); **released as mod 1.2.0 on 2026-12-25**. Measured by ten centuries (F376, F378: world GDP 0.98× on the median, runs 0.67–1.33, the dip 0.78 in 1906; none past the barrier, no hoard; U\* of the world 65% in 1913 and 48% at the end, the USA 2%, Britain 5%, Germany 30%; industry prices 0.83 of 1900; loss 8.74). **Open:** the old factories are not pushed out (a backward industry in its own market keeps 114% of its workers over a decade, tier-1 workers still rise); the USA runs out of labour; the runs scatter widely; universities at about half of vanilla's in 1846–86 and sulfur output at 0.2–0.3× in the middle decades, neither ruled.
  **From 2026-12-23 to 12-24: `1.2.d17.1`** (`1214c4f1`, §10.173) = `1.2.d16` with the engine works' own power lines on tools and the arcades on coal: no building consumes a good it makes. Not measured by full runs; `1.2.d16`'s open points below stand.
  **From 2026-12-22 (evening) to 12-23: `1.2.d16`** (`265b1cb3`, §10.172) = `1.2.d15` with cost slope C 1.9 and inputs × 1.1 on the t0 and t1 rungs of eight industries; measured by six centuries (F369, F372: world GDP 0.94× on the median, runs 0.68–1.14, none past the barrier, no hoard; U\* of the world 64% in 1913 and 49% at the end; industry prices 0.87 of 1900). **Open:** the runs scatter widely; one country a run builds old plants again after 1930 (F370: for engines the AI over-forecasts works that consume their own engines, a defect of our automation lines, fixed in the test book `1.2.d17`, F371, not canon); t3 small-arms works that pay at the price floor.
  **Earlier on 2026-12-22: `1.2.d15`** (`8c962a26`, §10.170) = `1.2.d10` + dearer economic buildings, the luxury rework, the two input lifts and the AI-value pass; measured by four centuries (F364: world GDP 0.87×, runs 0.75–1.04, none past the barrier, no hoard; U\* of the world 63% in 1913 and 47% at the end; industry prices 0.88 of 1900). **Open: t1 stays late** (F367: its plants are profitable, and 85% of what the leaders add after 1900 is built by countries holding t2's technology); the pass against it is built as `1.2.d16` (§10.171, F368: cost slope C 1.9, inputs × 1.1 on the t0 and t1 rungs of eight industries) and measured by F369 (n = 3: the leaders' t0 and t1 factory workers 2.9M in 1936 against 4.4M; world GDP 1.11×, runs 1.11 / 1.00 / 1.14, none past the barrier; one country a run builds old plants again after 1930; t3 small-arms works pay at the price floor and flood the world). Fertilizer and explosives stay short and are accepted (F366).
  **From 2026-12-18 (late afternoon) to 12-22: `1.2.d10`** (`7f3ca69c`, §10.159) = `1.2.d8d.1` without the tech rework (no research entries, vanilla innovation, universities and research adds, vanilla 1.15.3's AI weights, no finish boost or AI schooling); loaded by F352's probe, measured by two centuries (F353: world GDP 1.34×, runs 1.21 and 1.47, both past the barrier with hoards in Britain and the USA). Its cooling `1.2.d11` (`cost1` 2.25, not canon) ends the hoards and overshoots (F357, n = 3: world GDP 0.81×, runs 0.81 / 0.95 / 0.78; U\* of the world 63% in 1913 and 52% at the end). `1.2.d12` (every economic building × 1.2 over `1.2.d10`, not canon) cools too little (F360, n = 3: world GDP 1.16×, runs 1.16 / 1.07 / 1.19; none past the barrier, a leader's pool above 1 GDP in each run's January 1936; U\* of the world 58% in 1913 and 41% at the end). `1.2.d13` (§10.160.5, not canon), deployed for the user's playtest on 2026-12-19, cools slightly too much (F361, n = 4: world GDP 0.86× on the median, runs 1.02 / 0.91 / 0.79 / 0.80; none past the barrier, no hoard; U\* of the world 65% in 1913 and 50% at the end; industry prices 0.90 of 1900).
  **Earlier that afternoon: `1.2.d8d.1`** (`24dff733`, §10.158) = `1.2.d8d` with vanilla 1.15.2's masked changes carried under Kuromi's text by six build-time amendments; loaded by F350's probe, not measured.
  **Earlier on 2026-12-18: `1.2.d8d`** (`dc62356f`, §10.157) = `1.2.d8` with Kuromi's AI 8.0 merged (F344's Kuromi\*: world GDP 1.35×, two of three past the barrier, n = 3).
  **From 2026-12-13 to 12-18: `1.2.d8`** (`6299b8ac`, §10.153) = `1.2.d7` with companies' additional industries highest rung first and the AI's charter refresh (F342). Not measured.
  **From 2026-12-12 to 12-13: `1.2.d7`** (`3f60249e`, §10.152) = `1.2.d6` with one input multiplier per automation type (F340). Measured by one century (F341, n = 1: world GDP 0.91×).
  **From 2026-12-08 to 12-12: `1.2.d6`** (`2223aa46`, §10.149) = `1.2.d5.2` with the sail fleets' steam switch (§10.148) and mod 1.1.3's shipyard desire 3000 and port weights, built on game 1.15.3. Not measured.
  **From 2026-11-29 to 12-08: `1.2.d5.2`** (`2e0771b6`, §10.141) = `1.2.d5.1` with the shipyard's AI base desire 2000 (F315: the tiered books build a fifth to a half of vanilla's shipyards and Britain's supply ships run short). Not measured.
  **From the evening of 2026-11-28 to 11-29: `1.2.d5.1`** (`4cef9fda`, §10.139.3) = `1.2.d5` amended, built with the power lines' engines in their `building_modifiers` (L59); its n = 6 plays. Not measured. `1.2.d5`'s build has one century (F313 §4: world GDP 0.79×, not past the barrier, n = 1).
  **Earlier on 2026-11-28: `1.2.d5` amended** (`58eb825a`, §10.139.2, after F310–F312): factories `cost1` 1.5, agriculture at 400 points, the method weights on the two carriages alone (20,000 each) — the cooling for the profit-following AI, which put `1.2.d4` past the barrier in both runs at 1.36× vanilla and vanilla itself past it in all four at 1.18× (F311). Not measured.
  **Before it, from 2026-11-27, `1.2.d5`** (`578ea3ca`, §10.139, its coal cut by §10.139.1; the probed draft `d391a9e7`) = `1.2.d4` with street lighting that pays the urban centre (F309 §8: a lit city earns about nothing on its
  extra services, so lighting pays through its coal and staff: gas 0.1 coal and −250 laborers, electric 0.5 coal, 50 engineers and −500 laborers, arcades 1,500 laborers and 2,600 clerks). Not measured.
  **Earlier on 2026-11-27 the canon was `1.2.d4`** (`2b5741a8`, §10.138) = `1.2.d3` with the production-method AI of F309's candidate C (profit only; `ai_value` 50,000 / 20,000 on the latest
  street-lighting, public-transport and passenger-train methods); two centuries playing (`20261127_114554_g1152-1.2.d4-n2`, every save kept). Not measured.
  **The canon from 2026-11-25 to 11-27: `1.2.d3`** (`26524bbd`, §10.137) = `1.2.d2.1` cooled by capital cost (C 2.2, `cost1` 1.2, the desire ladder that goes with C), on F303: the deposits earn
  vanilla's return per point and are not what overheats, the excess is factory capital on tiers 2 and 3. Measured by ten centuries (F304's two, F305's eight): **world GDP 0.90× vanilla 1.15.2** on the median,
  the aim's floor, and the runs split (five at 0.95–1.13, one at 0.85, four at 0.62–0.69; vanilla's within 0.89–1.14; F304's two were both upper runs); world U\* 50.8% (aim 50%), no run past the barrier,
  no hoard; the USA 14%, Britain 2% and Germany 52% at the end, Britain under 5% for good in 6 of 10 runs (median 1926), the USA in 1; T3 37.5% of the tiered workers; loss 8.42.
  **Off: industry prices** 0.84 of 1900 (aim 0.75; vanilla 0.89), the British, American, French and German markets ×0.82 and the other four ×0.96; Germany's U\*; the leaders' U\* in 1913 (the USA 50%, Britain 24%, Germany 63%).
  Outside Britain, the USA, France, Germany and the Company's India the world sits at about 0.72× vanilla's GDP in every run (0.92× in the earlier 1.2 books); those five decide the total (1.59–1.91×
  vanilla's in the upper runs, 0.76–1.01× in the lower), the USA's growth and the map (the Company's India surviving, Germany forming) carrying the gap.
  **The canon before it, also of 2026-11-25: `1.2.d2.1`** (`cdd438f6`, §10.136) = `1.2.d2` + the pool-size term of §10.135, built with the dam slots back on the map
  (F298) and the state floor of the 1836 deposit levels; measured by three centuries (F301, 2026-11-25): **it overshoots** — world GDP 1.36× vanilla 1.15.2 (1.05, 1.36, 1.47), one
  run past the barrier (Britain 4.30), Britain and the USA out of labour in every run; tier 3 holds half the tiered workers and industry prices are 0.78 of 1900 (aim 0.75);
  0 dam slot breaches. The dams and the pool term came in together and cannot be told apart. Extraction in it references vanilla well (F303); the next step was ruled as §10.137.
  **The canon from 2026-11-24 to 11-25: `1.2.d2`** (`102f924c`, §10.133, §10.134) = `g1152-canon12b` + gold minting (500 a level on every rung); its
  seven centuries were begun and the user stopped them on 2026-11-24 (F298's dam defect): four finished and are read (F298, F299: world GDP 1.17×, runs 0.82–1.31, one past the
  barrier), the fifth stopped in 1887.
  ⚠ **Every mod 1.2 build before `1.2.d2.1` has dams without slots (F298, found 2026-11-24; fixed in `1.2.d2.1`, landmine L58):** the deposit emitter overwrites the map files the dam
  emitter wrote, so 435–1,559 dam levels stand in 1936 on 181 slots and take 6–27% of all construction points of 1900–35. Every 1.2 reading
  above and below (F283–F297) and the sizes of §10.132 stand on it; `dam_slots.mjs` (§3.3) was not run on those batches.
  **The canon from 2026-11-23 to 11-24: `g1152-canon12b`** (`2b4ec38a`, §10.132) = `g1152-canon12` + A 2.35, the crafts at 30 points, the five
  mines, gold, fishing and whaling at 0.75× cost; measured by six centuries (F293's two, then F294's four: world GDP 0.97× at the median,
  0.78–1.24; two of six past the barrier (Britain at 1.13×, the USA at 0.78×); loss 9.31 on the four intact against
  `g1152-canon12`'s 25.23; **its gold rungs mint nothing, fixed in `1.2.d2`, F296**; on those four Britain's U\* 3.3% at the end, Germany's 64.5%; no tech-era-5 military technology in any run). It followed F289 (`g1152-canon12`'s five centuries: world GDP 0.61×
  vanilla 1.15.2), F290 (what separates it from `m12b-first`), F291–F292 (oil, left as it is).
  **The canon from 2026-11-22 to 11-23: `g1152-canon12`** (`3978ad19`, §10.131) = `m12d-first` + identification documents 18 → 90 and mass
  surveillance 30 → 220 administration levels, elevator 80 → 130 and paved roads 160 → 310 levels of the largest urban centre, every
  held follower a quarter (macroeconomics' 100 → 50). Measured by five centuries (F289).

- **Game 1.15.2** (installed 2026-11-19; mod 1.1.2, the same canon, released the same day): the mod is measured only by the smoke test
  (F273: it loads and runs; two error classes were ours, the BOM fixed as landmine L53). **Vanilla 1.15.2's eight centuries** (F274,
  2026-11-19 → 11-20) are the new reference: its world ends at 0.89× vanilla 1.15.1's (£4.68bn against 5.28; 0.83× 1.15.0's), less
  depeasanted (world U\* 36.8% against 30.0%, the shortlist 9.2% against 4.5%) and hoarding less (the shortlist's pool 0.41 of GDP against
  0.76); companies, prices, the map and trade show no change that explains it. Every mod reading below is game 1.15.1's or older. Next (the
  user, 2026-11-19): the mod 1.2 iterations, on the then-current game version.
- **F272 adds five + five** centuries of mod 1.1.1 against vanilla 1.15.1 (beside fifteen of Production Method Rework, a third-party
  mod): over all fifteen, world GDP 1.19 × vanilla's, world U\* 33.4% against 30.1%, the shortlist's 4.8% against 4.8%, play × 1.063.
- **The 1.15.1 canon** (mod 1.1.1, `697d4869`, since 2026-11-12): ten alternating centuries against ten of vanilla 1.15.1, vanilla first
  (F271; session `20261112_113429_g1151-alt-vanilla10-canon10`, ended 2026-11-14 20:36; vanilla n=11 for the economy with run 22 of
  `20261109_005943`; the report is the ledger artifact `6X7XzLmkgDmk3hEQDkJwxj`).
  - **Every run of both arms crosses the register's 1.13-based runoff line**, so the ruled consensus is empty and the report reads the
    median of all ten (`criteria.mjs --consensus all`, not the ruled form).
  - **The canon against vanilla 1.15.1, all ten runs:** world GDP 1.18× (1.02–1.36), the path bottoming at 0.87× in 1886 and over by 1896;
    W 0.92× (world) and 0.95× (shortlist); U* 34.2% against 30.1% (world) and **3.6% against 4.8% (shortlist: more employed than vanilla,
    where on 1.15.0 it was less)**; PI 0.88×, falling; PP 0.66×; T0 at 1935 0.14 of its 1900s level; T3 32.8% of tiered workers.
  - **Vanilla 1.15.1 ends at 0.91× vanilla 1.15.0's world GDP** (ahead of it in 1876–86, behind from 1896), while the mod's world is the same
    size in £ on both versions: the ratio's rise from 1.07× to 1.18× is vanilla's fall.
  - **Readings:** play ×1.087 (176.6 against 162.5 minutes); misplaced capital 22.9% against 17.1%; red flags 140.5 against 167 problem
    market-years; backward industries kept 117.3% of their workers over a decade in-market against vanilla's 117.4% (on 1.15.0 103.7%
    against 123.8%); Britain 163.7 technologies against 168.1, and no tech-era-5 military technology in any mod run.
  - **Infrastructure subsidies (Q10):** on 1.15.0 every railway, port, power-plant and dam level was subsidised, in both arms; on 1.15.1 a
    few percent of railway and power-plant levels, a fifth to a quarter of port levels and almost no dam levels are, in both arms alike.
- **The 1.15 canon on game 1.15.0** (mod 1.1): ten alternating centuries against ten of vanilla 1.15.0 (F269; `20261109_005943` runs 1–20, the
  48-run batch cut short by the 1.15.1 update; the report is the ledger artifact `YZzc1yM9aa8gSzxWevfDh1`).
  - **Every vanilla run and six of ten mod runs cross the register's 1.13-based runoff line** (pooled U* under 10%; vanilla's pooled U* is
    2.6%), and the broken mod runs are its six richest worlds, so the consensus reads only the four poorer intact runs.
  - **The canon against vanilla 1.15.0:** world GDP 0.98× on the consensus, 1.07× over all ten (0.91–1.32); the path bottoms at 0.84× in 1906
    (1886: 0.94); W 0.85× (world) and 0.87× (shortlist); U* 39.9% against 30.0% (world) and 15.5% against 2.6% (shortlist; 7.7% over all ten);
    PI 0.91× (not falling every decade), PP 0.96×; T0 at 1935 0.20 of its 1900s level; T3 27.3% of tiered workers; loss 6.43.
  - **Readings:** play ×1.044 (189.2 against 181.3 minutes); misplaced capital 23.4% against vanilla's 18.9%; red flags 190 against 163.5
    problem market-years; Britain 165 technologies against 170 (military 44 against 54).
  - **Re-basing the register's absolute lines** on a 1.15 reference is unruled (GAME_UPDATE_1_15 Q12 / U60); vanilla 1.15 ends at 1.29× vanilla
    1.13's world GDP.
- **The 1.15 canon's first century** (game 1.15.0, 2026-11-08) ran beside one vanilla 1.15 century the same evening (F268, session
  `20261108_163746_g115-alt-canon1-vanilla1`; directional, n=1 each).
  - **Vanilla 1.15 against 1.13:** world GDP 1.18×; the shortlist's U* 4.1% against 19%, so vanilla 1.15 itself reads "broken by runoff" on the
    register's absolute 10% line; literacy and the early shortlist hoard sit outside the 1.13 seed spread.
  - **The canon against that vanilla:** world GDP 1.11× (the 1886 point 0.84), W 0.87×, pooled U* 5.3%, pool H 0.91×, PI 0.84 falling,
    PP 0.82, T0 ≈ 0, T3 31.7% of tiered workers; misplaced capital 19.7% against 14.9%; play ×1.11 (inflated by the agent's own load);
    "broken" on the same absolute line.
  - **Re-basing the register's absolute lines** on a 1.15 vanilla reference is unruled (GAME_UPDATE_1_15 Q12 / U60). The earlier 1.15 probe
    (F265, to 1856) played its mod run without any DLC (L50, F266). Everything below is **the 1.0 canon on game 1.13.11**, the last full
    measurement.
- **The 1.0 canon's century** (F264: the n=48 alternating batch, 48 canon centuries against vanilla's n=56, the canon build `9a05d36d`; session
  `20261030_233342_alt-canon48-vanilla16`; F249's 16 centuries of `728f2c7f` read the same within the seed spread):
  - **44 intact, 4 broken by runoff** (the shortlist's pooled U\* under 10% in three, Britain in capital abundance 1920–28 in one; F249 had
    none of 16, which this rate gives about one time in four); consensus loss 6.98.
  - **World GDP 1.04×**, above the 0.90–1.00 aim and inside the soft band (per run 0.71–1.41). The path sits at 0.93–0.95 over 1886–1916
    (the 1886 line holds at 0.93) and is level with vanilla by 1926.
  - **The pool:** W 0.88×; U\* 24.6% against vanilla's 19.1% (1.29×, under the ≥ 2× aim); H 0.24 against 0.42.
  - **Prices and tiers:** PI 0.93, falling decade over decade; PP 0.87. T0 is falling (1935 = 0.43 × the 1900s); T3 holds 25.1% of tiered workers.
  - **Germany:** fully employed in the lucky seed, without hoarding (G 0.88).
  - **Misplaced capital** 18.5% of the century's new capital against the same session's vanilla 14.0% (a reference, not like for like: the
    ladder offers more ways to invest badly); the whole excess is in the tiered industries (F262, F264). New plants built below the best tier their owner runs: 27.9% (the corrected count, F262).
  - **Auto-downsizing** (§10.107): 1.77× vanilla's lost levels a run for the same jobs (27.6M against 27.7M) and 1.22× its construction
    points; half the canon's lost levels are crafts, the excess points on t0–t2 factory rungs.
  - **Technology:** the majors hold about vanilla's count (Britain 160.0 against 161.6; military 41.8 against 51.2).
  - **Red flags:** 136.5 problem market-years a run, against this session's vanilla's 120.5; the excess is paper (government administration's
    demand) and before 1900.
- **The price path and competition** (§2.1):
  - **The war and heavy chains:** the ladder retires the old rung there (arms, artillery, explosives and steel shed most of their old rung's peak
    workers, F136; a backward heavy or war industry under a far better rung in its own market keeps 68% of its workers over a decade, vanilla 107%).
  - **The consumer chains:** the main good's price does fall in £ (F249: 1930s pool output index textile 0.73, furniture 0.71, against vanilla's
    0.90 and 0.91; inputs flat), and the frontier is built until it earns the average return of new capital. The old t1 textile and furniture rungs
    live on their luxury line: a secondary is sized on t2 and makes the same amount per level on every rung (F249 §4d; tier-scaled secondary lines are planned for mod 1.2).
  - **Competition where neither arm can switch:** a backward industry under a far better rung in its own market shrinks in the canon (92% of its
    workers kept over a decade) and grows in vanilla (120%). Through trade the pressure is weak in both (109% against 116%; F249 §4a, F264).
- **Play speed** (§3.4): ×1.045 of the same session's vanilla (182.1 against 174.2 minutes a century, clusters 1 + 2), inside the +10% budget;
  by decade the canon is dearest in the 1930s (×1.10 per in-game year). F249's two sessions read ×1.11 and ×0.996 (×1.010 pooled) because the
  machine sped up for both arms, so a mod-only reading is directional.
- **Known open problems:**
  - the old rung in the consumer chains (its luxury line);
  - Britain near capital abundance (U\* under 5% for 5–17 years in 30 of 48 runs, mostly at small hoards; in capital abundance in one);
  - broken seeds: one in three to four in earlier books (F166, F227, F247), 4 of 48 in F264 (none in F249's 16);
  - misplaced capital is still fairly high: 18.5% of the century's new capital over F264's 48 runs, 22% in 1926–36, and 19.7% in F268's one
    1.15 run. Vanilla's 14.0% (F264's session) and 14.9% (F268) are a reference, not like for like: the mod's ladder offers more ways to
    invest badly than vanilla's method switch does, and the whole excess is in the tiered industries;
  - military technology behind vanilla's count (planned for mod 1.2, with the user's AI-weight approach);
  - **game 1.15** (mod 1.1; installed 2026-11-08, 1.15.0): the pass is `GAME_UPDATE_1_15.md`, its phase-5 questions walked with the user one
    at a time (Q0–Q4, Q6, Q7, Q9–Q11 ruled 2026-11-08; the canon moved to 1.15 with Q1). The hiring and wage rebalance moves the premise of
    §2.1 (its ~0.66× line is game 1.13.11's until measured); rakaly melts a 1.15 save whole but for one unnamed key and a stop at its last
    token, which `save_state_summary.mjs` tolerates and the other readers avoid with `--unknown-key ignore` (U07, Q3; TESTBED_METRICS §7), so
    the register reads 1.15 runs; the vanilla references are all 1.13.11 until a 1.15 vanilla batch (Q12).

  **Superseded for the plan by ROADMAP "The plan for December 2026" (§10.142).** The live list is `BACKLOG.md`. The releases ahead (§10.115 since 2026-11-16, ROADMAP "What is ahead"): **mod 1.2 is the extraction
  overhaul** (tiered deposits), its numbers settled by experiments after the three-arm batch (1836–1855 runs first, then centuries); its date
  is "December" (2026), no details (§10.119 item 14). **Its century arms start at cost slope C 2.0** (§10.117, 2026-11-17: mod 1.1.1 is overheated against the mod's own
  aims; a start for iteration, not a target). Where §10.110.1's older 1.2 and 1.3 items go is ruled item by item in §10.119. **The engine rebalance is
  part of the same 1.2 book** (§10.116 as amended, in the 1.2 book by §10.116.3, 2026-11-17: energy paid where engines run, a t1 rung
  Compound Engines on the technology shown as "Pumping Engines", irrigation on steam and then a clearly superior diesel step, never a
  choice of fuel); nothing is built. **Its short runs are played on the exact book of its centuries** (§10.118).
  **`NEXT_BOOK_SPEC.md` combines §10.115–§10.117 in build order** for the session that builds the 1.2 book after the three-arm batch.

## 4.3 Lineage

One line per canon; the reasons are in the § named. The files of every former canon are kept as records.

| from → to | book | what changed | § |
|---|---|---|---|
| …→ 2026-09-05 | six-rung `solver2f` (`config/mod_config.six_rung.json`) | inverse-solved six-tier book; retired, CLOSED for good 2026-09-16 (UI bloat, not economics) | 10.65.9, 10.80 |
| 2026-09-03 | `canon-4rung` (declared beside the six-rung canon) | first four-rung book; frozen record | 10.69 |
| 09-05 → 09-06 | `canon4v` | four rungs built from vanilla alone | 10.72, 10.74 |
| 09-06 → 09-18 | `canon4v-hai3` | ai_value 1000 × 3^tier, investment-pool defines; regenerated under the tier rule 09-13 | 10.75, 10.78 |
| 09-18 → 09-20 | `canon-c19-in12` | A 2.2 / B 1.5, cost × 1.9^tier, in0 1.2, 24-month bar | 10.84 |
| 09-20 → 09-23 | `canon-c19-in12-elec` | + the urban-centre electricity override | 10.43.0 |
| 09-23 → 09-25 | `canon-slide-b158` | anchor slide on eight industries, mild spending set, B 1.58; finish boost from 09-24 | F158, F160 |
| 09-25 → 09-27 | `canon-b164-trade` | B 1.64, per-good trade weights ×1 | 10.88 |
| 09-27 → 09-29 | `canon-dams` | dam megaprojects, power plant ×4 | 10.89 |
| 09-29 → 10-12 | `canon-dams-family-nolog` | family survey / build rules | 10.89.12 |
| 10-12 → 10-13 | `jex-dam4s-rs` | the artmerge arm (crafts + merges, t1 anchors) + research rework + resource-slot dams + script-placed entries | 10.99 |
| 10-13 → 10-16 | `jex-dam4s-rs-x25` | one innovation parameter x = 25 | 10.101.1 |
| 10-16 | `jex-dam4s-rs-x25-dpriv` | + private dam construction | 10.89.14 |
| 10-16 → 10-21 | `jex-dam4s-rs-x25-m10ac-dpriv` | engines unlifted, conditional merge-host desire | 10.101, 10.91.2 |
| 10-21 → 11-08 | `jex-dam4s-rs-x25-m10ac-dpriv-wm99` | world-market monopoly threshold 0.99; the polish rulings — **mod 1.0** (game 1.13) | 10.102 |
| 11-08 → 11-12 | `g115c-canon-bz-dcu-ra-il` | the 1.0 chain replayed on game 1.15 (copper in five rungs, as vanilla) + bronze artillery + dam copper + copper trade class C + 1.15's research adds ×1/3 + the idea entries' 1.15 laws — **mod 1.1** (game 1.15.0) | 10.108, 10.109 |
| 11-12 → 11-22 | `g1151-canon-bz-dcu-ra-il-aw` | the same chain replayed on game 1.15.1: the telephone rung follows vanilla's new recipe (value-neutral); the AI research weights of six technologies with research entries back to 1.13.11's — **mod 1.1.1** (game 1.15.1), **mod 1.1.2** (game 1.15.2) | 10.111, 10.122 |
| 11-22 → 11-23 | `g1152-canon12` | the mod 1.2 book: tiered deposits, the motor ladder, C 2.0, the 1.2 rulings, the technology pass, the administration and urban-centre holds — canonised before its first runs (game 1.15.2); measured by F289 (world GDP 0.61×) | 10.115–10.131 |
| 11-23 → 11-24 | `g1152-canon12b` (`1.2.d1`) | A 2.35; the crafts at 30 points; the five mines, gold, fishing and whaling at 0.75× cost — canonised before its runs; measured by F293 and F294 (n = 6: world GDP 0.97×, two of six past the barrier) | 10.132 |
| 11-24 → 11-25 | `1.2.d2` | the gold rungs mint 500 a level (nothing in the 1.2 books before it), the gold explosives lines half of vanilla's — canonised before its runs; debug builds numbered from here | 10.133, 10.134 |
| 11-25 | `1.2.d2.1` | the pool-size term in the AI's construction target; in the build the dam slots back on the map and the state floor of the 1836 deposit levels — canonised before its runs; measured by F301 (n = 3: world GDP 1.36×, one of three past the barrier) | 10.135, 10.136 |
| 11-25 → 11-27 | `1.2.d3` | cost slope C 2.2 and `cost1` 1.2 on every manufacturing rung, desire 413 / 1000 / 2420 / 5856 — canonised before its runs; measured by F304 and F305 (n = 10: world GDP 0.90× on the median, runs 0.62–1.13, none past the barrier) | 10.137 |
| 11-27 | `1.2.d4` | the production-method AI: profit only (produced value and employment 0) and `ai_value` 50,000 / 20,000 on the latest street-lighting, public-transport and passenger-train methods — canonised before its runs (F308, F309) | 10.138 |
| 11-27 → 11-28 | `1.2.d5` | street lighting that pays the urban centre: gas 0.1 coal and −250 laborers, electric 0.5 coal, 50 engineers and −500 laborers, arcades 1,500 laborers / 2,600 clerks — canonised before its runs (F309 §8); amended 11-28 (`58eb825a`): factories `cost1` 1.5, agriculture 400 points, method weights only on the two carriages (20,000) | 10.139, 10.139.2 |
| 11-28 → 11-29 | `1.2.d5.1` | `1.2.d5`'s book, built with the engines of 17 factory power lines in their `building_modifiers` (every 1.2 build before it charged them neither tools nor engines, L59) — canonised before its runs; measured by F314 (n = 6: world GDP 0.94×, none past the barrier) | 10.139.3 |
| 11-29 → 12-08 | `1.2.d5.2` | the shipyard's AI base desire 1000 → 2000 (`vanilla_value_overrides`) — canonised before its runs | 10.141 |
| 12-08 → 12-12 | `1.2.d6` | the sail fleets' steam switch (the sail fishing and whaling rungs switch to vanilla's steam methods, the steam rungs on vanilla's recipe); mod 1.1.3's shipyard desire 3000 and port weights 20,000; built on game 1.15.3 — canonised before its runs | 10.148, 10.149 |
| 12-12 → 12-13 | `1.2.d7` | one input multiplier per automation type, × 0.75 / 0.5 / 0.25 (F340); railways re-referenced to the canon — canonised before its runs; one century (F341) | 10.152 |
| 12-13 → 12-18 | `1.2.d8` | companies' additional industries highest rung first; the AI's charter refresh on a new manufacturing rung (F342) — canonised before its runs; measured by F344 (the canon arm, 0.93×) | 10.153 |
| 12-18 | `1.2.d8d` | Kuromi's AI 8.0 merged (Kuromi\*), on his permission — measured by F344 before canonisation (n = 3: world GDP 1.35×, two of three past the barrier) | 10.157 |
| 12-18 | `1.2.d8d.1` | vanilla 1.15.2's changes that Kuromi's frozen text masked, carried in by six build-time amendments (`external_ai.amend`): the subject value and Russia's ecumenical question taken from vanilla, the Factory Councils term added to four strategies' `max_regressiveness` — canonised after a syntax probe (F350), not measured | 10.158 |
| 12-18 → 12-22 | `1.2.d10` | the tech rework removed: no research journal entries, vanilla innovation, universities and flat research adds, vanilla 1.15.3's AI weights on the five frozen at 1.13.11, no finish boost, AI schooling or shift work × 1.2; the tier-gating tree kept — canonised after a syntax probe (F352), measured by F353 (n = 2: world GDP 1.34×, both past the barrier) | 10.159 |
| 12-22 | `1.2.d15` | every economic building dearer (`1.2.d13`), the crafts' luxury methods and the merged lines sized on t2 (`1.2.d14`), fertilizer's lift 1.0 and paper's 1.1, the AI-value pass — canonised after its runs (F364, n = 4: world GDP 0.87×, none past the barrier) | 10.160, 10.167–10.170 |
| 12-22 → 12-23 | `1.2.d16` | cost slope C 2.2 → 1.9 (t2 −14%, t3 −25%, t0 +16%), inputs × 1.1 on the t0 and t1 rungs of eight industries — canonised after its first three runs; measured by F369 and F372 (n = 6: world GDP 0.94×, runs 0.68–1.14, none past the barrier) | 10.171, 10.172 |
| 12-23 → 12-24 | `1.2.d17.1` | no building consumes a good it makes: the engine works' own power lines on tools (`1.2.d17`), the arcades' 1 electricity → 1 coal — canonised before any full run | 10.173 |
| 12-24 → | `1.2.d18` | irrigated bananas 55 fruit (`1.2.d17.2`); Kuromi's AI 8.1, the six §10.158 amendments retired — canonised before its runs; measured by F376 and F378 (n = 10: world GDP 0.98×, runs 0.67–1.33, none past the barrier) — **mod 1.2.0** (game 1.15.3) | 10.174, 10.175, 10.177 |

⚠ **Returning to the pre-artmerge family would need the performance changes reimplemented** — those books carry neither tick-cost fix (resource-slot
dams, `dams.layout = resource4`; trigger-placed research entries, `research_events.placement = script`; F220/F221).

## 4.4 Changing the canon

- **Canonisation declares an approach the main line; it is not a quality stamp** (the user, 2026-11-08: *"The non-canon arms are for
  hypotheses-testing branches which can be genuinely retracted if don't work. Canonisation is the declaration that the approach is main, not a
  quality stamp."*). Ruled changes are canonised before the batch that measures them; a hypothesis that may be retracted runs as a non-canon arm.
- A canonisation is a user ruling. The named copy is written first, the change proven by **field diff** against the previous canon (only the intended
  keys move), then copied verbatim over `config/mod_config.json` + twin, built, linted and deployed; record the sha256 and the ruling in BALANCE_FRAMEWORK
  and BACKLOG.
- **Debug builds are numbered `major.minor.dN`** (§10.134; today `1.2.d18`): the number is the book's name (`config/mod_config.1.2.d2.json`, the
  record `_debug_version`), and every doc, schedule, finding and reply refers to the book by it. **The user decides the number:** ask before
  numbering a book; an extremely minor change may take a fourth number (`1.2.d2.1`) or none. Books before `1.2.d2` keep their names
  (`1.2.d1` is read as `g1152-canon12b`).
- A named book is the record of what was MEASURED: never overwrite it to carry a later change — make a new name.
- Regenerate a book through its recorded chain (`_ab.command`, the `_*_variant` records), never by hand edits. `make_ab_config.mjs` and the `make_*_config.mjs`
  makers are catalogued in `REPO_GUIDE.md`. ⚠ Almost every intermediate book of the canon's chain is gitignored, so a full regeneration starts from
  the structure: `TIER4_SUFFIX=tier4-e1 node tools/make_tier4_config.mjs --derive motor`, then `make_tier4_techs.mjs`, then the recorded commands in
  order. A change made from an intermediate copy can pick up a stale tree twin — prove the result by field diff.
- ⚠ **While a batch runs**, nothing may be canonised into the named copy it measures, and no emitter, `build.ps1` or `tools/testbed/**` file may be
  edited in the checkout it runs from — the scheduler rebuilds the mod before every run (§5.1 rule 7). The alternating batch's freeze ended on
  2026-10-26 (F249).

---

# Part 5 — Rules, notes and caveats

## 5.1 Hard rules

**Game content**
1. **Never unlock DLC content** — Paradox prohibits it. Every DLC's gameplay ships in the base game folder behind `has_dlc_feature` triggers and the
   `dlc = dlcNNN` field of events. A vanilla file the mod copies keeps every gate; a building, method or company generated from a vanilla template keeps
   the template's gates (`unlocking_principles` included); any script of ours that fires or grants DLC content carries that content's DLC condition.
   `tools/check_dlc_gates.mjs` fails the build if a shipped vanilla-path file loses a gate (L39).
2. **Edit the config, never the generated files.** Everything under `mod/common`, `mod/localization`, `ui/data.js`, `ui/vanilla.js`, `ui/presets.js`
   is overwritten every build. The only hand-maintained file in `mod/` is `.metadata/metadata.json`.

**Measurement**
3. **A run's configuration is unambiguous before it launches.** State back, and get agreement on: which ARM (`{kind: control}` = vanilla + telemetry
   and nothing else, ever; `{kind: config, config: <path>}` = which book, named by its debug version, §4.4; an overlay is not a control; `{kind: external, mod: <path>}` = someone
   else's mod from a frozen copy + telemetry, never a control and never read against the register), **which book a new config branches from**
   (never assume — a wrong base cost a whole century batch, F234), the span, n, the metrics and what is compared against what. A probe of how the
   ENGINE behaves belongs on vanilla + telemetry (our content would confound it); a short reading of how OUR economy behaves belongs on the
   book its full runs play, as the first leg of a full run (a checkpoint leg). In the harness "probe" now means a syntax or performance probe only. Write the
   arm and the prediction in the schedule's `_why`, and name the arm in every finding it produces. **A short run is played on the exact book
   of its full runs** (§10.118, user-ruled 2026-11-17): there is no "shorter-run book". Only a probe of syntax or of performance may use
   another build, and a probe is never economy data. The scheduler is to refuse anything else (the gate is on branch `same-book-machinery`
   until the three-arm batch ends; until it is merged this sentence is the only guard).
4. **Never launch a game run without the user's explicit go-ahead,** and ask for the whole batch, branches included, in ONE request, quoting the cost as
   `<count> × <span>` with a time (a 1836→1936 run is ~3–3.5 h: the canon 182 min and the same days' vanilla 174 min on 1.13.11, F264). Permission for
   one batch is not permission for the next. **An allotted window is a standing go-ahead** for probes and short tests inside it: run the measurement
   instead of asking; a window never ends sooner than 12 hours after the last reply, a status request does not end it, and no long test starts with
   under 3 hours of it left. A config's economy is judged on full runs, never on early decades
   offered in their place (§10.147 item 11); probes, checkpoint legs on the same book (§10.118) and the 2+1 stop watcher stand.
5. **All measurement goes through `tools/testbed/run_schedule.ps1`** (never `build.ps1` directly for test data), launched only through
   **`tools/testbed/launch_detached.ps1`** called directly from the PowerShell tool
   (`& 'tools\testbed\launch_detached.ps1' -File 'tools\testbed\run_schedule.ps1' -ArgumentList '-Schedule','<spec>' -NoExit`) — never
   `Start-Process`, never wrapped in `powershell -File` (L30) — and confirm the session folder appears within a minute.
6. **Smoke-check every run about 5 minutes after it starts:** our init marker in `debug.log`, the game version, the run's OWN error lines (wrap-safe,
   by position, against the vanilla noise catalogue, each class judged by what it refers to and never cleared by its file path, §2.12), the clock advancing, the construction mix (`tools/testbed/batch_heartbeat.sh <stamp>`). Run the
   background waiter (`wait_for_session.ps1`) after every launch — never relaunch on DEAD alone, a long harvest looks dead — and on a 2+1 batch arm the
   stop watcher and confirm its `stop_watch.log` exists. Watch live files with short reads only. Details: `TESTBED_OPERATIONS.md` §3–§5.
7. **Never edit `build.ps1`, `telemetry_lib.ps1`, an emitter, a setup's config or anything under `tools/testbed/` in the checkout a batch runs from** —
   the mod is rebuilt before every run, so an edit splits the arms (L10). Queue it until `SCHEDULE DONE`; run `preflight.ps1 -RepoOnly` before
   committing any testbed script while a batch plays.
8. **Every session that ran gets a `VERDICT.md`** (with the session) and a row in the committed `tools/testbed/SESSION_VERDICTS.md` before the
   handover is written. **Sessions are never deleted** — gitignored is not backed up, and a session is a historical observation that no re-run
   reproduces. **Saves: only each run's latest is kept** (§10.142 item 8, 2026-12-06, amending the earlier rule that kept every save archive);
   any other deletion, and anything short of disk, is asked first.
9. **Record every batch in `FINDINGS.md`** in the same pass: claim and effect size, arms / n / span / session, the numbers in full, the confidence and
   an explicit "what it does NOT say". Check the next F-number at the moment of writing.

**Repo and docs**
10. **Keep the docs in sync with reality, in the same pass as the change** — behaviour, structure, numbers, conventions. A new coupling to a vanilla
    file or number goes into `ON_GAME_UPDATE.md`. The one exception: a proposal the user is still weighing may lag briefly, with the divergence called out.
11. **Commit with explicit paths; never `git add -A` / `git add .`.** Other sessions write in this repo (FINDINGS above all); check `git status --short`
    before committing and account for every staged path. Never amend or force-push shared history to clean up. Work goes straight to `main`;
    every Workshop release is an annotated tag `vX.Y.Z` on the commit of its release build (`v1.0.0`, `v1.1.0`, `v1.1.1`); a release branch is cut only
    when a released version needs a fix around newer work on `main`, and never checked out in the checkout a batch builds from (rule 7). Findings —
    a FINDINGS entry or addendum, its VERDICT and SESSION_VERDICTS rows and the docs that go with them — are committed and pushed without asking
    (the user, 2026-12-03), unless they need discussing first; so are findings another session wrote and left uncommitted.
12. **Write prose with the Write/Edit tools, never through bash** — backticks are command substitution and Windows paths lose their backslashes, with
    exit code 0. Read a doc back after editing it.
13. **Ask when a decision is the user's.** Rulings are the user's; a recommendation of yours is recorded as a proposal until ruled. A ruling the user
    names that the docs lack (or hold only as a proposal) is asked about in the same turn, before any long build or wait: other sessions sometimes
    rule in conversation without committing the record, and a late question costs idle machine hours.

## 5.2 The documents — what goes where

| doc | holds | write there when |
|---|---|---|
| `CLAUDE.md` (this) | goals, principles, metrics, the canon, hard rules | a ruling changes a principle, the canon moves, a hard rule is added |
| `GLOSSARY.md` | every term and letter, one meaning each | a quantity needs a name (same pass) |
| `BALANCE_FRAMEWORK.md` | every balance ruling, §-numbered, with its reasoning — the source of truth; a status index at the top | the user rules on design or measurement (and add its index row) |
| `FINDINGS.md` | measured results, F-numbered, numbers in full; an index in number order at the top | a batch or probe establishes something (and add its index row) |
| `ROADMAP.md` | the plan, step by step | the plan changes |
| `BACKLOG.md` | every open item, one line each, with status and pointer | an item is found, changes status or closes |
| `POLISH_1_0.md` | the 1.0 polish register | polish items and their rulings |
| `REPO_GUIDE.md` | every file and tool: what it is, how to run it, its traps | a file or tool is added, changed or retired |
| `TESTBED_OPERATIONS.md` | how batches are planned, launched, watched, judged, recorded; the wall-clock procedure | the procedure changes |
| `TESTBED_LANDMINES.md` | defects where nothing fails, each with a detector | a run surfaces a new one (register + detector + proof it trips) |
| `TESTBED_METRICS.md` | what telemetry and the save summaries can and cannot log | a metric is added or verified |
| `MODDING_NOTES.md` | engine and tooling behaviour | an engine gotcha is found |
| `ON_GAME_UPDATE.md` | the game-update skill's reference: every coupling to a vanilla file or number, what to re-run after a patch, the version log, the premises / relative-rulings / authored tables (§5) | a new coupling |
| `NEXT_BOOK_SPEC.md` | the build specification of the next book: the rulings of §10.115 (tiered deposits) and §10.116 (the engine rebalance) in build order, worked numbers, variations, open questions with their assumed defaults; it rules nothing | a ruling on the next book lands in BALANCE_FRAMEWORK (same pass); retired once the book is built |
| `GAME_UPDATE_<version>.md` | the version's update register: one line per change the update raises, with its class, what of ours it touches, the decision and its status (the game-update skill) | through each update pass; closed at release |
| `BUGS_AND_FIXES.md` | root causes of non-obvious bugs, newest first under a dated index | a bug is fixed whose cause would surprise the next reader |
| `*_ARCHIVE.md` (BALANCE_FRAMEWORK, FINDINGS, BUGS_AND_FIXES, `tools/testbed/SESSION_VERDICTS`) | the superseded sections and entries of the records, verbatim under their own numbers; a stub stays in the live file | never written to except to archive a block the user agrees is fully superseded |
| `TIER_REFERENCE_AUDIT.md`, `MISSING_BUILDING_CONDITIONS.md` | vanilla references the tier split affects; dropped building conditionals | a new case is found (catalogue, do not fix inline) |
| `VANILLA_CONFIG_AUDIT.md` (+ `vanilla_config_audit_1.15.2/`) | the game 1.15.2 configuration audit: vanilla settings likely to destroy value with no modelled gain, ranked, with proposed tests | a flag is tested or ruled (point to the F-number or §) |
| `HEALTH_REGISTER.md` | goal tier 3, the build-health register: every metric with its measure, reading years and violation rule, the rule kinds, the metrics still to add, how a rule changes | a Tier 3 metric or rule is added, changed or ruled (same pass as `health.mjs`) |
| `tools/testbed/SESSION_VERDICTS.md` | one committed line per session's verdict | every session |
| `KNOWN_ISSUES.md` | the public list of issues a player would notice in the current release, mechanical and balance; a new line is short, two or three sentences, and the figures stay in its § or finding (the user, 2026-12-24) | a noticeable issue is deferred or accepted (same pass), or a release fixes one; a measured balance shortfall goes here (its Balance section), never into BACKLOG as a work item — BACKLOG holds features, fixes and decisions (the user, 2026-11-18) |
| `CHANGELOG.md`, `CHANGELOG_WORKSHOP/<version>.txt` | each release's changes: the full entry, and the Workshop change note as published (Steam BBCode, under 8,000 bytes as Steam counts them; REPO_GUIDE) | a release is prepared; a published note is never rewritten |
| `release_notes/<version>/` | every public text of a release as drafted: the Workshop change note, the Workshop over-vanilla and known-issues posts, the forum post (both changelogs) and the forum known issues — the `release` skill's procedure | a release is prepared (the `release` skill) |
| `README.md` | building and editing the mod (players come from the Steam Workshop): what it changes, the vanilla files it replaces, the build, the editor | the build, the editor or the replaced files change |

**Not committed, by design:** the **handover** (a baton for the next session: the user's next tasks in order, their motivating measurements and the
traps; replaced wholesale; nothing durable may live only there), the **status board** (an Artifact rebuilt unprompted whenever the picture moves —
start from `tools/status_board.template.html`; tally, open work, waiting on the user, verified working, closed; outcomes in plain words, never bare
references), and the **published UI snapshot** (once published, regenerate with `tools/bundle_ui.mjs` and republish to the same URL after any change
to what it shows; stamp `yyyy-mm-dd, HH:MM UTC`; say in the reply that it was regenerated).

## 5.3 Building the mod

```
powershell -ExecutionPolicy Bypass -File tools\build.ps1            # build mod/ from config/mod_config.json and deploy it
powershell -ExecutionPolicy Bypass -File tools\build.ps1 -DryRun    # full build into a throwaway folder, linted, deleted; never deploys
powershell -ExecutionPolicy Bypass -File tools\build.ps1 -SaveTo x -Config config\mod_config.<book>.json   # build an alternate book into mod_x/
powershell -ExecutionPolicy Bypass -File tools\build.ps1 -Release   # the player build: no logging but a version manifest line, no "Recipe BE", no build stamp
```
Other flags: `-NoDeploy`, `-NoLint`, `-ControlOnly` (vanilla + telemetry; requires `-SaveTo`/`-DryRun`), `-Overlay`, `-Telemetry <spec>`, `-NoPreflight`
(only for a broken detector). Node ≥ 24 is required; `VIC3_GAME` overrides the game path. The build order and every emitter are in `REPO_GUIDE.md`.
- **Two build kinds** (POLISH_1_0.md H8): every build is a DEBUG build (the mod's logging, "Recipe BE" in the names, "(built …)" in the mod name;
  telemetry only when asked) unless `-Release` is passed. A release build refuses telemetry, and `tools/strip_release_logging.mjs` removes every
  `debug_log` line the build wrote into its own files after the last emitter, throwing on a form it does not know. The version and the player
  description live in `mod/.metadata/metadata.json`. Measurement runs always use debug builds.

- **What a build does:** regenerates every `mod/common` and `mod/localization` file from the config, converts the 1836 start, emits the technology tree,
  research entries, secondaries, companies, dams, goods, references and overrides, then runs the linters and the landmine preflight. Any of these throws
  and stops the build: the solvency linter (L18), the tech-content linter, the start-conversion linter (L13), the tier-rule linter (L31), the
  production-method combination linter (`lint_pm_combos.mjs`, §5.4), the DLC-gate check (L39), the reference scan (L40), the vanilla-name
  lint, the protected-vanilla lint (`lint_protected_vanilla.mjs`: vanilla AI draws we must not touch), the emit trace and the map-slot lint (L58: no
  emitter writes over another's file unread; every slot of the book is on the built map), `Invoke-ModChecks` and
  `preflight.ps1`. `lint.sh` prints LINT PASSED (break-even vs ladder) and NEGATIVE-GOODS CHECK PASSED; its result is printed, not enforced.
- **An alternate config needs its tree twin** `config/tech_tree_options.<suffix>.json`, or the build dies in `emit_techs.mjs` (L20). Never "fix" this by
  falling back to the canonical tree.
- **The config is stored minified**; edit it with the balance editor or JSON-aware tooling. It holds ACTUAL per-throughput volumes. `target_be` is a
  derived drift guard (the output price, % of base, at which the rung's base recipe under its most basic secondaries covers inputs + wages), not a design
  input. An industry-level `disabled: true` hands the industry back to vanilla; every reader loop must skip disabled industries (L27).
- **Deployment** is a real copy (`robocopy /MIR`) of `mod/` to `Documents\Paradox Interactive\Victoria 3\mod\pm_tech_rehaul` — a junction does not work.
  Restart the Paradox launcher to rescan; a debug build's mod name carries `(built yyyy-MM-dd HH:mm)`, its game version without brackets (§10.136) and, on a
  numbered book, its debug version ("Version 1.2.d3").
- **An interface change is pressed in the running game before it is deployed or reported** (the user, 2026-12-30: *"please check for
  yourself, 'physically' click there and see it working"*): every behaviour a report names is one Claude pressed after the last edit that
  touches it, on a test build (`-SaveTo`, never over the deployed copy), by the procedure of MODDING_NOTES "Interface files" and "The
  buildings panel, taken apart". A headless probe proves the scripts and never opens a panel. What could not be pressed is named, with the reason.
- **After an in-game load, read `error.log`** (MODDING_NOTES); the linters check economics, not engine errors. **Read it at the main menu too, before any
  save is loaded:** its notes on script (a variable read that nothing sets, one set that nothing reads) are written at start-up only, and a
  load from the in-game menu starts the file again (F388, F389: the method controls' start-of-click loop had carried such notes since
  §10.180.3, unseen). The build emits a self-diagnostic on_action
  that logs `PM_TECH_REHAUL: init OK … (build <ts>)` to `debug.log` at game start; add a `PM_TECH_REHAUL WARN` tripwire there when a change could break
  something no linter sees.
- **The landmine register** (`TESTBED_LANDMINES.md` + `tools/preflight.ps1`) enumerates defects where nothing fails — each with an ID and a detector that
  `preflight.ps1` walks in every build and before every batch. A new one: register entry first, then `Test-Lm<ID>`, then prove the tripwire trips by
  breaking it on purpose. A comment in the right place is not a guardrail, and a detector outperforms a hand pass.

## 5.4 Content rules — what bites when changing the mod

- **The production-method combination rule is HARD** (§10.93, `tools/lint_pm_combos.mjs`, throws): no legal combination of one method per group takes
  any input good, output good or profession's employment below −0.011; no building can consume a good it makes, with no exemption (§10.173); no DEAD method (one gated on main methods its building lacks — the game still
  SHOWS it, greyed, at its own numbers); no 1836 history block naming a method its building lacks (the engine rejects the whole block); no secondary
  beside a main method the pair-by-pair review (`tools/lib_secondary_compat.mjs`) marked incompatible; no labour-saving method on a craft rung; no group
  offering only "off"; a mandated automation is the only choice beside its main method; a method that consumes electricity requires it
  (`required_input_goods = electricity`, vanilla's rule), and no other method does. The method gate stops a method being chosen, not a
  building being built: a building with a group in which every method requires electricity is printed as a known issue until the build
  condition of §10.106 (`emit_electricity_gate.mjs`, deferred: not in mod 1.2, no release named) comes back.
- **Never mark a PM-gated copy `is_hidden_when_unavailable`** — the player can then never select it.
- **`create_building` is gated on the STATE OWNER's technology and fails silently** — whoever `add_ownership` names (L14; check at 1836.2.1, not a year
  later). A building with no `ownership_type` cannot be built in a foreign state.
- **No legacy-save contingencies** (§10.147 item 7): setup runs at the campaign start only; no guard variables or periodic checks to retrofit
  saves begun on an older build, unless the user asks. Say that such saves lack the change.
- **Own a vanilla file only when changing it**, and assert every transform's match count (a no-op must throw). A mod `effect` block on a VANILLA on_action
  replaces vanilla's (L22). An out-of-range define is rejected at load and the key keeps vanilla's value (L33); some vanilla defines are dead — the engine
  does not read them (F241); `game_defines` refuses the known dead ones.
- **AI subsidies are set only through the strategies' `subsidies` blocks** (a scripted `set_subsidized` is partly lifted by the AI within a month, F317, and one re-set against the AI's wish freezes its government-building decisions, F320); the builder owns
  `01_admin_strategies.txt` only when the book sets a policy.
- **Companies** (§10.64): every tiered rung is added to every company that has the industry; `building_<key>_throughput_add` modifier types are
  hand-enumerated in vanilla and must be declared for each new key (`emit_companies.mjs`). Craft and merged keys stay out.
- **Vanilla script that names a tiered industry** (a rung-0 key, a moved method, a throughput modifier) is rewritten to the ruled rung set by
  `emit_vanilla_refs.mjs` (`TIER_REFERENCE_AUDIT.md`); the build scan throws on an unhandled reference (L40). A new class of affected reference is
  catalogued in the `MISSING_*`/audit docs, not fixed inline.
- **A merged rung is not a building type.** It carries `method_of: <host key>`: the build emits no building for it, its main method joins the host's
  main group gated by its own technology, and the host carries the midpoint cost and the conditional desire. Every emitter follows (secondaries,
  research counts by `has_active_production_method`, companies keep merged keys out, the 1836 converter throws on a block landing on one). ⚠ The save
  summaries cannot tell the two rungs apart by building type: a merged rung's levels are the host's `pms` entries for its method
  (`tools/testbed/ledger/merge_methods.mjs`). The register's T0–T3 split hosts by method; the old-rung census readers still count by building type.
- **A craft rung** is a 500-worker rung (`workforce_mult` 0.1 on a 5,000-head staffing block) in `bg_pmr_crafts`: per-worker readers must count it so
  (a level is 500 heads, not 5,000); its minted secondaries' employment is scaled with it, and labour-saving methods are never carried on it.
- **Localization is generated for all 11 languages** (an untranslated key shows as a raw placeholder). Tiered building and method names reuse vanilla's
  own translations; genuinely new names stay English. No ASCII `'` in any text a progress bar displays (the tooltip pastes it into a single-quoted
  argument).
- **Building names** read `Tier N. <vanilla building> (<vanilla method>). Recipe BE <n>%` — N is the rung's tier, never its position (an industry
  legitimately starts at Tier 2); the break-even is goods-only, at base prices, under the most basic secondaries. Crafts read `Tier 0 craft. …`; a merged
  building is named by its tier span and building alone with one break-even per main method (`Tier 1-2. Paper Mills. Recipe BE 63%/47%`). Every main
  production-method group is titled "Base" (vanilla's own `$pm_base$`). Without the break-even: a rung's short name `<key>_pmr_short` names its
  method (research entries); a building's `<key>_pmr_bname` names the building, a merged host by its span (company and throughput modifiers, GAME_UPDATE_1_15 U76).
  The tiered deposits are named by the ground they reach, without the method, English in every language ("Tier 2. Deep Coal Mines"; §10.163,
  `$groundNames` in `build.ps1`).
- **The 1836 start** is converted by `tools/convert_history.ps1`; a book's manual overrides live in the file its `start_exceptions_file` names
  (`force_tier`, `force_industry_tier`, `remove`, optional `owner`, naming rungs by `era`). The canon names `config/start_exceptions.vanilla.json`, an
  EMPTY rule set — its start is vanilla's, converted; the 22-rule `config/start_exceptions.json` is the six-rung book's; `config/start_baseline.json`'s `unmapped` list is the patch-drift alarm.
  Rebuild after every game update.
- Engine and tooling behaviour (load order, localization, metadata, the research-bar tooltip, what script content costs the tick, PowerShell 5.1 traps):
  `MODDING_NOTES.md`. After a game patch: `ON_GAME_UPDATE.md`.

## 5.5 Measuring — how a run works, and the short procedure

**How a run works** (each tool in `REPO_GUIDE.md` §4):
- **Schedule → build.** `tools/testbed/run_schedule.ps1` reads an ordered schedule (`tools/testbed/schedules/*.json`). For every run it rebuilds
  the mod from that setup's book with `build.ps1`, adds the telemetry script (`tools/telemetry_lib.ps1`, the one generator; a control arm is that
  script and nothing else) and a per-run token, and records what was built in `build_state.json`.
- **The game.** `run_observer.ps1` enables that mod (`content_load.json`) and starts `victoria3.exe -handsoff -run_until=<date>`: an observer
  game from the 1836 bookmark that plays to the date and quits by itself, with no launcher and no player. A crash is resumed from the run's own
  autosaves (the resume feeder, L32).
- **Instrument 1 — telemetry, the process.** The mod's own script writes token-stamped lines to `debug.log`: market order books and prices at
  the dump dates (and every 1 July for the red flags), events, research-entry completions, and every level a producing building loses
  while understaffed (the monthly downsizing poll, on by default; TESTBED_METRICS §2.4¾). The game's logs are a small rotating ring shared by
  every run, so the observer mirrors them continuously into `logs_live/` (the authoritative copy) and harvests `markets.tsv` and `events.tsv`.
- **Instrument 2 — the saves, the state.** Autosaves (yearly in a century batch) are copied into `saves/` as they appear and melted with
  `rakaly` into one summary per save in `save_summaries/`: per country GDP, population by profession, buildings by type (levels, staffing,
  profit, active methods), budgets, companies, trade, laws, per-state labour (TESTBED_METRICS §7½). A save is deleted once its summary
  verifies, so the summary is then the record; each run's newest save is kept, and a slowdown episode's saves are quarantined for debug-mode
  inspection (TESTBED_OPERATIONS §7.6).
- **Which answers what.** The register's GDP, W, U\*, H and T0–T3 come from the save summaries; PI, PP and the order books from `markets.tsv`;
  research entries and events from the logs; play time from the observer's tick lines in `run.log`.
- **Beside the run:** the background waiter (wakes the agent: DONE / RUNNING / DEAD / STALLED / FROZEN — the in-game date stuck, L41), the stop watcher (2+1 batches: drops `STOP`
  after a broken run), the machine-load monitor (started by the scheduler, `machine_load.tsv`), the heartbeat script.
- **After the run:** `preflight.ps1 -Session` walks the post-run landmines, `criteria.mjs` reads the register, `fill_ledger.sh` builds the
  report. The session folder's layout is TESTBED_OPERATIONS §8.6.

**The short procedure.** Full procedure: **`TESTBED_OPERATIONS.md`** (§1 before a batch · §2 arms and schedules · §3 launching · §4 the smoke check and the error-noise
catalogue · §5 while it runs · §6 deciding between configs · §7 the wall clock · §8 after a batch · §9 changing the harness). Engine behaviour of
headless runs: MODDING_NOTES §"Automated headless runs".

1. **Plan:** agree the mode, arm, base book, span, n, metrics and comparison (§5.1 rule 3); write the predictions into the schedule (§2.8); get the go-ahead.
2. **Two modes** (TESTBED_OPERATIONS §0): **iterative** — choosing between configs, each its own schedule through the **2+1 quick config test** (two runs, a
   third only where the two diverge), never alternated, a run that breaks a hard register line ends the config (the stop watcher); and **fixed-setup** — a
   predetermined measurement batch (usually the canon against vanilla), alternating run by run so the WALL CLOCK compares the same days, every run played, two
   first-run reports and the ledger at full n. A choice between two exclusive designs is iterative work: build both books, try a cheaper discriminator first
   (a probe, a recipe model, a pooled lever axis), run both through 2+1 only if nothing cheaper decides, and record the loser.
3. **Launch** detached, start the waiter, arm the stop watcher where it applies, and smoke-check at ~5 minutes (§5.1 rules 5–6).
4. **While it runs:** touch nothing it rebuilds from (§5.1 rule 7). Reading its files is fine. Keys in its console: `p` pause · `r` resume · `s` stop after
   this run · `x` stop now; `tools/testbed/STOP` and `tools/testbed/NO_NEW_RUNS` are the file twins. A crashed run resumes from its own autosaves.
5. **After:** read the register (`criteria.mjs`), fill the ledger (`tools/testbed/ledger/fill_ledger.sh`, README beside it), write the red-flag summary,
   the wall-clock clusters, the VERDICT.md, the SESSION_VERDICTS row and the finding.

⚠ `error.log` is a shared ring with vanilla's own noise (navy-model laws on landlocked countries, interest-group leaders, invalid country handles,
loc-string data errors, battle sizes …): count against the vanilla baseline and filter by the run's own POSITION in the file.
`grep -c zzz_pm_rehaul` finds the lines naming a file we emit, and that is all it finds: an owned vanilla file sits under vanilla's path, and a
vanilla script can reach what we changed, so no class is cleared by its path (§2.12). The catalogue is in `TESTBED_OPERATIONS.md` §4.

## 5.6 Analysing and reporting

- Quote **profit in £** (§2.10) and ratios with both terms (§2.11); say which **baseline** and which **markets** a number rests on (§3.5).
- World GDP is the **displayed** figure; GDP at base prices is a secondary reading only (§10.90). The displayed GDP is `52 × weekly value added`
  of a country's GOODS PRODUCERS on its own soil at its own MARKET's prices (F45, F257): construction, the military and administration are final
  demand, not subtracted; ownership moves nothing; pops and trade are on neither side. Two offsets make it track ALL buildings' base-priced
  value added within 0.94–1.08 over a century (F178 §9.4); the mod's lower prices take ~5% off world GDP from 1920 on (F257). Never calibrate on gross output: its ratio to GDP drifts ×48 → ×37 across the century.
- A payback in years needs a £ per construction point, and that depends on the construction method: wooden 1000 · iron frame 720 · steel 540 · arc
  welded 527 (F53). Say which rate a payback uses.
- Read quantities, not prices, where a good sits at the band edge (§2.7).
- **Name the kind of test before choosing what to report** (§10.147 item 2): the loss and the mod's aims only for close material mod configs; an
  AI-lever test (on vanilla or any book) is judged by GDP and how deep and early labour runs out, never by the loss — provided it breaks
  nothing else (GDP bought by starving the army, the navy or administration is no better AI, even when every country does it alike: read
  the build-health register beside it); a vanilla-based arm by
  quantities against vanilla. Labour exhaustion or a hoard with no alternative is a material-config defect, never the AI's (item 3).
- **Every batch summary carries world GDP, U\* and the hoard, per arm**, whatever the batch was for (the user, 2026-12-07: *"Why don't you report
  GDP, U\*, hoarding? Do so."*): world GDP ÷ the same-version vanilla; U\* of the world, the USA, Britain and Germany at 1913 and the end; the
  leaders' pool ÷ GDP and the shortlist's hoard above half its GDP. Past the barrier, read them with `criteria.mjs --consensus all` and a per-run
  table.
- **Every batch report walks goal tiers 2 and 3** (§3.0, §10.146; the user, 2026-12-08): each measure that trips (the 1836 start,
  `health.mjs`'s build health, the other goal-tier-2 readings) is listed with its numbers and a proposed outcome — fix, re-reference or
  accept at a recorded size — for the user to rule, and the ruling is recorded where the measure lives. A one-line "violations" entry in
  the scorecard is not the report. The procedure: TESTBED_OPERATIONS §8.2.
- **U\* is quoted as an absolute percentage with vanilla beside it** ("41.1% (vanilla 21.3%)"), never as the register's ×-vanilla ratio.
- **A band is two-sided**: a reading above its upper bound is a miss ("above the band"), never "met"; a one-sided target says so.
- **`target_be` is the "base-price break-even"** in prose (the field's name aside): derived from the recipe, never a target.
- **Naval logistics is a symptom**, never a cause or a lever (§10.147 item 6): report it beside the supply-ship pool, look for causes in shipyards,
  their desire, the military industries and ship technology.
- The standard batch report is **the ledger** (`tools/testbed/ledger/`), published as an Artifact per batch and copied into the session as `REPORT.html`.
  Its form is CANONISED (user, 2026-10-29); the reference example is F249's report, which the user shares externally — never republish a
  shared report's link: a refill or a later form publishes a new artifact. It is written to be read from outside the project (§10.104.1): a preface (observer runs, no player), the batch's description, then **one
  scorecard table** (`fill_scorecard.mjs`) in four columns — line, this batch / vanilla, aim, verdict — grouped by goal: the criteria register's
  lines (§10.104), the readings it lacks, the year each tracked country went under 5% U\* (§10.104.2), play time, the red-flag headline, the backward-industry test, misplaced capital (mod only) and the
  technology census; the register's loss sits in the footer. Then the play-time block, two charts (building-input prices by decade, world GDP run
  by run), and the World and Shortlist views with the old-plant table on both. Cut only what repeats another panel at the same grain; finer detail
  goes in a collapsed section. `fill_verify.mjs` refuses a page where anything runs past the right edge (a real browser, 1000 and 390 px).
- A verdict names what is void, what still reads, and how far; it traces the knock-ons of a defect (war, conquest and research redirect everything) and
  reads the trajectory, not only the endpoint. A retrospective verdict says so.

## 5.7 The balance editor

`balance-ui.cmd` (or `tools/ui.ps1`) serves `ui/builder.html` at localhost:8777; `balance-snapshot.cmd` writes a self-contained snapshot. Three pages:
the balance sheet, the tech tree, the mod-changes page (a read-only view of everything the build emits beyond recipes). The full description — files,
the model the sheet implements, presets, and the UI principles — is in `REPO_GUIDE.md` (the UI section); the user-facing one in `README.md`. Rules
to keep when changing it:

- ⚠ **On a generated book — the canon included — do not edit recipes, costs or `ai_value` in the sheet and do not press Build now / Export over
  `config/mod_config.json`.** The canon must stay a verbatim copy of its named book, and `lint_tier_eras.mjs` (L31) recomputes every rung from the
  book's `_ab` / `_artisan` / `_merge` records, so a hand edit fails the next build. A save from the sheet is never byte-identical to the loaded book
  even with no edit (it adds `input_ratio` to every tier). Change a book through its generator chain (§4.4); use the sheet to read and to explore.
- On the canon the sheet still has known gaps (it does not read `craft` or `method_of`, so a merged rung shows as its own row; the solver-2 book and
  the six-rung preset rows are offered; the tech-tree page shows the six-rung candidate trees) — listed in `BACKLOG.md` §F.
- `ui/econ.js` is THE economic model, shared with the Node solvers; `builder.html` still carries a fork of ~260 of its lines — change both or neither.
- The served sheet opens on the LIVE `config/mod_config.json` (over `/api/config`); `ui/data.js` is a build-time copy for the snapshot and `file://`.
- The sheet is two things: the RECIPE BOOK (what the build emits — written only by the four red buttons) and the SCENARIO (counts, pops, wages, prices,
  PM selections — session-only, never emitted). Scenario presets write no recipes.
- One layout for every building (tiered or not, economic or not); a cell is blank only when the building lacks the thing. Columns align left unless a
  label → value pair needs right alignment.
- A preset is a one-off overwrite: nothing may claim the user is "in" a preset; derived badges are recomputed, never tracked.

## 5.8 Repository map

```
CLAUDE.md, GLOSSARY.md, README.md, BALANCE_FRAMEWORK.md, FINDINGS.md, ROADMAP.md, BACKLOG.md, POLISH_1_0.md,
REPO_GUIDE.md, TESTBED_OPERATIONS.md, TESTBED_LANDMINES.md, TESTBED_METRICS.md, MODDING_NOTES.md, ON_GAME_UPDATE.md,
BUGS_AND_FIXES.md, TIER_REFERENCE_AUDIT.md, MISSING_*.md, NEXT_BOOK_SPEC.md,
VANILLA_CONFIG_AUDIT.md (+ vanilla_config_audit_1.15.2/)                     the documents (§5.2)
balance-ui.cmd, balance-snapshot.cmd                         one-click editor launcher and snapshot
config/      mod_config.json (the canon) + tech_tree_options.json (its tree twin); every named book mod_config.<name>.json with its twin;
             start rules, measured reference data (1836 professions, wages, pop identity, trade/SoL), the dam tables
tools/       build.ps1 (the builder) and preflight.ps1; the book generators (make_tier4_config, make_tier4_techs, make_ab_config, make_*_config);
             the emitters (emit_*.mjs) and linters (lint_*.mjs, lint.sh); analysis tools; goods_prices.tsv (THE price table)
tools/testbed/          the harness: run_schedule.ps1 (the only entry point), run_observer.ps1, launch_detached.ps1, the waiter, the stop
                        watcher, the save harvest and quarantine, savegame readers; schedules/ (batch specs); sessions/ (results — gitignored,
                        never deleted); SESSION_VERDICTS.md
tools/testbed/ledger/   the batch report and every reader: criteria.mjs, lib_runs.mjs, lib_markets.mjs, misplaced_capital.mjs, wall_clusters.mjs …
tools/research_model/   the research simulation (§10.96)
ui/          the balance editor (builder.html, econ.js, techtree.html; data.js / vanilla.js / presets.js / icons.js generated)
ui2/         the editor pointed at a retired four-rung derivation (record)
mod/         THE DEPLOYABLE MOD — generated; only .metadata/metadata.json is hand-maintained
external/    byte-exact copies of third-party mods a book merges (Kuromi's AI 8.0, in the canon since 1.2.d8d); never edited (external/README.md)
art/         the mod's own pictures: thumbnail.png (square, the mod root), thumbnail_launcher.png (16:9, .metadata/), invention_icons/ and production_method_icons/ *.png (emitted as DDS); source/ the originals
```
Every file and tool is described in **`REPO_GUIDE.md`**.

## 5.9 The commands used most

Run from the repo root. `<group>` = a session, a comma list of sessions, or `<session>/runNNN_<setup>` folders, optionally `:<setup>`.

| task | command |
|---|---|
| build / dry-run / alternate book | `powershell -ExecutionPolicy Bypass -File tools\build.ps1 [-DryRun \| -SaveTo <name>] [-Config config\mod_config.<book>.json]` |
| walk the landmines | `powershell -File tools\preflight.ps1 [-RepoOnly] [-Config <book>] [-Session tools\testbed\sessions\<stamp>]` |
| launch a batch | `& 'tools\testbed\launch_detached.ps1' -File 'tools\testbed\run_schedule.ps1' -ArgumentList '-Schedule','tools\testbed\schedules\<spec>.json' -NoExit` |
| wait for it (background) | `powershell -File tools\testbed\wait_for_session.ps1 -Session tools\testbed\sessions\<stamp> -MaxMinutes 30` |
| arm the stop watcher (2+1) | `& 'tools\testbed\launch_detached.ps1' -File 'tools\testbed\stop_watch.ps1' -ArgumentList '-Session','<session-name>','-Poll','30' -Hidden` |
| smoke-check / heartbeat | `bash tools/testbed/batch_heartbeat.sh <session-name>` |
| the register | `node tools/testbed/ledger/criteria.mjs --arm <group> [--arm …]` |
| the ledger (batch report) | `bash tools/testbed/ledger/fill_ledger.sh <group> <setup> <book> <outName>` (then the prose, `fill_assemble`, `fill_verify` — ledger README) |
| misplaced capital | `node tools/testbed/ledger/misplaced_capital.mjs --batch <label>:<session>[:<setup>]` |
| build health (goal tier 3) | `node tools/testbed/ledger/health.mjs --arm <label>=<group> [--all] [--holdout]` (silent unless violated; HEALTH_REGISTER.md) |
| the 1836 start (goal tier 2) | `node tools/testbed/ledger/start_fidelity.mjs --arm <label>=<group> [--ref <same-version vanilla>] [--all]` (silent unless it trips; §10.146) |
| wall clock in clusters | `node tools/testbed/ledger/wall_clusters.mjs <label>=<group> [...] [--runs]` |
| red-flag headline | `node tools/testbed/ledger/redflag_metrics.mjs <outDir>` (summary with the `redflag-summary` skill) |
| technology census | `node tools/testbed/ledger/tech_census.mjs <label>=<group> ...` |
| first-run decomposition | `node tools/testbed/ledger/first_run_decomp.mjs --arm <group> --van <sessions>` |
| old rungs per industry | `node tools/testbed/ledger/old_rungs_by_industry.mjs <year> <label>=<group> [...]` |
| one good's order book (quantities) | `node tools/testbed/ledger/good_market.mjs --good <good> --arm <session>:<setup> [--arm …]` |
| merged-rung levels by method | `node tools/testbed/ledger/merge_methods.mjs --session <stamp> [--setup <name>]` |
| stitch a continued campaign | `node tools/testbed/stitch_session.mjs <continuation session> <new session name>` |
| the "profit" button's local model | `node tools/profit_button_model.mjs --case <case folder> [--json case_rus.json] [--check] [--trace]` (§10.180.3; the cases are the `20261231_manual_*` session folders) |
| design a ladder / a recipe | `node tools/ladder_options.mjs --book "name:out=2.2,in=1.64,cost=1.9,in0=1.2"` · `node tools/era0_solvency.mjs` · `node tools/full_recipe_profit.mjs --mod mod_<name> --config <book> --economy GBR@1920` |
| verify a release build (mod/ + deployed) | `node tools/verify_release_build.mjs --version <v>` (the `release` skill) |
| check a release's public texts | `node tools/check_release_notes.mjs release_notes/<v>` |
| generate a book | the recorded `_ab.command` (`node tools/make_ab_config.mjs …`) and the `make_*_config.mjs` makers in their recorded order (§4.4) |

## 5.10 Environment

- The user's machine is Windows: Steam Victoria 3, PowerShell 5.1, Node ≥ 24 (`C:\Program Files\nodejs`); the repo path contains a space. The game, the
  build's deployment and every batch run there.
- A cloud session (Linux, no game) can edit docs, configs and tools, and read anything committed — but session folders (`tools/testbed/sessions/`) are
  gitignored and exist only on the user's machine, and a commit pushed here reaches the batch checkout only when the user pulls.
- `rakaly` melts saves (`rakaly melt --format vic3 --unknown-key stringify -c <save.v3>`); the save summaries are the second instrument beside telemetry
  (`TESTBED_METRICS.md` §7–§7½).
