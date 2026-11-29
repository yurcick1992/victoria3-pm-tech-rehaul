# Brief: the "weird config" audit of Victoria 3 (game 1.15.2)

You are one of several auditors, each reading one slice of the game's configuration. READ ONLY: do not edit anything in the repository
or the game folders. Write exactly one output file (named in your task) in
`C:\Users\User\AppData\Local\Temp\claude\8d67a24e417e0478\3ecec124-8d4f-4df7-b5ec-ace7bd258375\scratchpad\cfgaudit\`.

## Where things are
- Game 1.15.2 (the current version): `C:\claude-code\vic3_game_1.15.2\game\` — `common/defines/00_defines.txt`, `common/defines/00_ai.txt`,
  `common/ai_strategies/`, `common/buildings/`, `common/production_methods/`, `common/production_method_groups/`, `common/combat_unit_types/`,
  `common/ship_types/`, `common/mobilization_options/`, `common/script_values/`, `common/laws/`, etc.
- Older snapshots for comparison (a value Paradox changed recently is worth noting, with both values):
  `C:\claude-code\vic3_game_1.13.11\game\` and `C:\claude-code\vic3_game_1.15.1\game\`.
- The mod's repository (read-only for you): `C:\claude-code\victoria 3 PM and tech rehaul\`. Its `FINDINGS.md` (huge — grep it, never read
  it whole) and `MODDING_NOTES.md` record measurements; grep a key's name there to see whether the project already measured it, and cite
  the F-number if so. The mod already overrides these defines: NAI `PRODUCTION_BUILDING_AUTONOMOUS_INVESTMENT_CONSTRUCTION_COST_DIVISOR_SCALING`,
  `MONEY_SPENDING_CONSTRUCTION_TOO_LARGE_INVESTMENT_POOL_FACTOR`, `MONEY_SPENDING_CONSTRUCTION_CRITICAL_THRESHOLD`,
  `MONEY_SPENDING_CONSTRUCTION_EXCESSIVE_THRESHOLD`, `CONSTRUCTION_MAX_NUM_PRODUCTION_BUILDING_CONSTRUCTIONS_SCALED`,
  `PRODUCTION_BUILDING_LONG_CONSTRUCTION_TIME_THRESHOLD`, `PRODUCTION_BUILDING_VERY_LONG_CONSTRUCTION_TIME_THRESHOLD`,
  `PRODUCTION_METHOD_PROFIT_FACTOR`, `PRODUCTION_METHOD_PRODUCED_VALUE_FACTOR`, `PRODUCTION_METHOD_EMPLOYMENT_CHANGE_FACTOR`; NEconomy
  `WORLD_MARKET_MONOPOLY_THRESHOLD`. Still audit them as vanilla values, and say that the mod overrides them.
- Engine facts already known: the engine's define registry (string pool of victoria3.exe) has a few keys vanilla's files do not set, running
  on a built-in default: NPolitics.NUM_REVOLUTIONARY_LAW_CHANGES, NPops.ACCEPTANCE_FROM_PRIMARY_CULTURE, NPops.ACCEPTANCE_FROM_STATE_RELIGION,
  NPops.DISCRIMINATION_BASE, NPops.MASS_MIGRATION_MIN_POP_FRACTION_TO_MOVE, NEconomy.WORLD_MARKET_MONOPOLY_THRESHOLD. Every key in the files
  is registered (none dead) except NNavy.FLAGSHIP_DECORATION_LOCATOR (graphics).

## Why this audit exists
The project is an economic-realism mod. It just found that vanilla's production-method AI defines were quietly destroying value: the AI
scored a production method by `1000 + 1 × profit + 0.25 × produced value at BASE prices`, then multiplied or divided the score by
`1 + 2.0 × the share of labour the change adds or saves` (× 3 more in states with no free labour). Measured (FINDINGS F308, F311): with
the produced-value and employment terms set to 0, the AI's method changes were better by profit 85% of the time, world GDP rose 4–10% in
one year and 12–16% in five, and a whole century of vanilla ran at 1.18× vanilla's world GDP. The employment term made the AI buy
labour-saving automation that lost money; the produced-value term rewarded gross output at base prices instead of profit at realised ones.
Nothing in the game gained from it. The user now wants every other such setting found.

## The rubric: what counts as "weird"
The detector is a judgement, not a formula, but it must be sensitive enough that it would flag the vanilla PM set above
(`PRODUCTION_METHOD_PRODUCED_VALUE_FACTOR` 0.25, `PRODUCTION_METHOD_EMPLOYMENT_CHANGE_FACTOR` 2.0, its `NO_AVAILABLE_LABOR_MULT` 3.0, and
probably the favoured-goods terms and the base-value-keyed stickiness beside them). Flag an entry when it is likely to **lower GDP or worsen
a country's (or building's, or pop's) finances with no obvious immediate gain** that the game itself models. Codes:

- **W1 Objective mismatch** — an AI scoring term that rewards something other than money / real output (gross output, employment, "favoured"
  goods, a fixed preference for one option) strongly enough to override profit or cost, where nothing in the game makes that other thing pay.
- **W2 Double counting** — a term that re-weights something another term already prices (labour saved is already in profit through wages).
- **W3 Base-price reasoning** — a score or threshold keyed on base prices or base value where realised prices are what decide the outcome.
- **W4 Stuck in a losing state** — hysteresis, stickiness, cooldowns or thresholds large enough that an agent keeps a money-losing state
  (a losing building, a losing method, a deficit, a dear loan, idle capacity, an over-large army) long after it stops paying.
- **W5 Money handling** — reserve, spending, tax, wage, debt or subsidy settings that make the AI hoard cash it could invest, run avoidable
  deficits, borrow dear, starve productive spending, subsidise losers, or over-spend on government / military buildings beyond what its
  situation needs.
- **W6 Military choices** — the AI picking a weaker or dearer unit type, ship, mobilisation option or army size than its situation calls for,
  with no market / supply reason (e.g. a unit order where the "last defined" type is not the best, an option whose cost far exceeds its value).
- **W7 Neighbour inconsistency** — a value an order of magnitude off its siblings with no reason, a comment that contradicts the value, a unit
  mismatch (weekly vs yearly, fraction vs percent), a threshold that can never or always trigger, a define that a sibling makes redundant.
- **W8 Value-destroying mechanic (design, not AI)** — a non-AI rule that destroys output or money for every country with no gameplay
  purpose (not a cost that buys something, not pacing). Flag these separately and label them DESIGN; the bar is higher.

**Not weird:** a cost that buys something the game models (an administration method costs money and gives bureaucracy; a barracks costs money
and gives security; a law that loses GDP but gains legitimacy or is ideology); randomisation for variety; pacing limits whose purpose is tick
cost or gameplay feel (say so if one is also clearly value-destroying); graphics, UI, audio, text. When the reason for a value is not obvious
but plausible, say so and grade the confidence low rather than not flagging.

## How to work
1. Read EVERY line of your slice. Group related keys (they usually sit together under a comment); for each group understand what the engine
   does with it from the comments, the key names, how the neighbours combine (sum, product, threshold, divisor), and what it is applied to.
2. For each group decide: fine, or flagged. For a flagged key reason through the arithmetic with realistic magnitudes (e.g. what score a
   typical building gets from the profit term against the flagged term) — a flag needs a mechanism, not a feeling.
3. Compare flagged values against 1.13.11 and 1.15.1 (grep the same key). Grep FINDINGS.md / MODDING_NOTES.md for the key.
4. Be honest about uncertainty: the comments are Paradox's own and sometimes wrong; the engine's actual formula is unknown for many keys.

## Output file format (markdown)
```
# Slice <X>: <what it covers>
Lines / files read: <exact ranges; confirm full coverage>

## Flags (most likely to matter first)
### <NAMESPACE.KEY> = <value>  (<file>:<line>)   [W-codes]  severity: large / medium / small / unknown · confidence: high / medium / low
- What it does: …
- Interacts with: <neighbour keys and how they combine>
- Why weird: <the mechanism, with an arithmetic example>
- Expected effect of the vanilla value: <direction, on GDP / finances / military strength, rough size if arguable>
- Older versions: 1.13.11 = …, 1.15.1 = … (or "same")
- Project evidence: <F-numbers or "none found">
- A less weird value and the cheapest probe: <e.g. "0; a defines-only continuation from a kept 1890 save, two years, paired against
  vanilla's defines, read world GDP and the decisions changed">

## Borderline (noted, not flagged)
- <KEY> = <value>: one or two lines why it nearly qualified.

## Coverage (every group of keys in the slice)
| lines | keys (first … last, count) | what the group does | verdict |
```
Keep the coverage table complete but terse (one row per group). The flags are what matter: reason them well.

Your final reply to the orchestrator: the output file's path, then a compact list of your flags (key = value, W-codes, severity, confidence,
one line of why), then the borderline list in one line each. No more than ~60 lines.
