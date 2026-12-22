// ⭐⭐ THE A/B LADDER — user-ruled 2026-09-02 (BALANCE_FRAMEWORK §10.68). Derives a four-rung book from
// the tier4 STRUCTURE (rungs, eras, techs, employment, keys) and VANILLA'S OWN lowest-tier recipe.
//
// ⭐⭐⭐ KEYED ON THE RUNG'S ERA, NEVER ON ITS INDEX — THE ERA RULE (user-ruled 2026-09-13, BALANCE_FRAMEWORK
//   §10.78; the header of tools/lib_tier4_spec.mjs). "Late tiers are uniformly more effective than earlier
//   ones" is a statement about ERAS: every e2 rung in the book — steel's open hearth, textile's mechanized
//   workshops AND automotive's first rung — carries the same multipliers over its industry's vanilla base.
//   Until 2026-09-13 this tool keyed on k = era − the industry's FIRST rung's era, so a late industry's first
//   rung (automotive e2, electrics, synthetics, munition) was priced as an 1836 rung: vanilla's recipe at
//   vanilla's margin, the ×lift on its inputs, the anchor cost — a quarter of its era peers' value added per
//   level in every measured batch (FINDINGS F111). tools/lint_tier_eras.mjs re-checks every emitted book.
//
//   e = the rung's era (t.era, 0..3)                      (automotive: e2 and e3, exactly as labelled)
//   output_qty(e)   = vanilla lowest-tier output × A^e
//   input VALUE(e)  = vanilla lowest-tier input value × lift × B^e, spread over the rung's OWN vanilla
//                     method's input mix (walking down to the nearest lower vanilla rung for an
//                     invented rung) — so the value ladder is B^e while electricity/oil/tools/dye
//                     still enter where vanilla's own method brings them in; `lift` (--in0) is the
//                     ladder's anchor and reaches every rung, or era 0 alone under --in0-only
//   building_cost   = vanilla construction anchor × A^e     ("capacity-priced": a construction
//                     point buys the same OUTPUT at every rung; under the engine's 15–25%-of-revenue
//                     margin band profit ∝ revenue, so payback is flat across rungs); or the anchor
//                     flat at every rung under --cost-flat (§10.61)
//   ai_value        = AI_BASE × A^e, or the explicit --ai-ladder list by era
//   target_be       restated from the recipe (the lint_profitability drift guard, same rule as
//                     make_tier4_config --apply-solve)
//   ai_defines      PRODUCTION_BUILDING_AUTONOMOUS_INVESTMENT_CONSTRUCTION_COST_DIVISOR_SCALING set
//                     so the dearest rung carries the divisor vanilla gives its dearest production
//                     building (÷1.8 at 800 points): s = 0.001 × 800 / max cost. The vanilla 0.001
//                     would divide a 12,500-point rung by 13.5 and hand the private pool back to the
//                     cheap old rungs (the 1.92-ladder arm's failure mode).
//
// An ERA-0 rung is vanilla's recipe (× the lift), vanilla's cost and vanilla's employment; an industry with no era-0
// rung has no vanilla-priced rung at all — its first rung is priced at ITS era.
// Secondary methods are NOT written here — tools/emit_secondaries.mjs rescales them at build time
// against whatever main recipe the config carries, reductions by their own good's ratio.
//
// usage: node tools/make_ab_config.mjs --A 2.5 --B 2.5 --suffix ab1 [--base config/mod_config.tier4.json]
//        [--ai-base 1000] [--divisor <s>] [--ai-steep glass,tooling:3] [--ai-defines K=V,K=V]
//        [--in0 1.2] [--in0-only] [--cost-flat | --cost-ratio 1.6 | --cost-ladder 1.9,3.083,6.859] [--ai-ladder 1000,2000,3000,4000]
//        [--in-ladder 1.5,2.6,4.7]   (the input ladder as an explicit per-era list, in place of B^e — see its own header)
//        [--down-step 1.5] [--in1-pop 1.4]   (below the anchor ÷s on output and input; the pop-good industries' anchor-and-below lift — 2026-10-01)
//        [--bar-months 24] [--variant "name|base|ruled_by|delta"]        (writes config/mod_config.<suffix>.json + tech_tree_options twin)
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import { tierEmployment, wageUnits, eraReferenceWage } from './lib_wage_model.mjs';
import { readVanilla } from './lib_vanilla_ladder.mjs';
import { basicTotals, basicEmployment } from './lib_secondary_compat.mjs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const REPO = join(dirname(fileURLToPath(import.meta.url)), '..');
const GAME = process.env.VIC3_GAME || 'C:/Program Files (x86)/Steam/steamapps/common/Victoria 3/game';
const arg = (k, d) => { const i = process.argv.indexOf(k); return i >= 0 ? process.argv[i + 1] : d; };
const A = +arg('--A'), B = +arg('--B'), SFX = arg('--suffix'), BASE = arg('--base', 'config/mod_config.tier4.json');
const AI_BASE = +arg('--ai-base', 1000);
// --in0 <mult> (user-ruled 2026-09-10, FINDINGS F108): rung 0's INPUT VALUE × mult — the 1836 tier deliberately LESS profitable
//   than vanilla so it dies when the ladder arrives; the ladder stays anchored on the lifted rung 0 (rung k inputs = I0 × mult × B^k)
//   unless --in0-only is given (then only rung 0 is lifted and rungs 1+ keep the vanilla-anchored ladder). 1 = the old rule.
const IN0 = +arg('--in0', 1); if (!(IN0 > 0)) throw new Error('--in0 <mult> must be > 0');
const IN0_ONLY = process.argv.includes('--in0-only');
// ⭐⭐ --in0-level <margin> (user-ruled 2026-09-18: "I would still prefer flatter but uniform (between industries) ladder"):
//   a PER-INDUSTRY lift, chosen so every industry's NOTIONAL era-0 rung lands on the SAME margin at base prices, in place of
//   the one scalar --in0. The scalar is why the ladder's LEVEL is not uniform today: it multiplies vanilla's own recipes,
//   whose margins differ wildly (glass +25%, textile +5%, steel -19%, arms +41%, the art academy +108%), so ONE r means a
//   different thing in every industry and a uniform compression drives the thin chains negative while the fat ones stay fat
//   (ROADMAP step 8 P1 / step 9 §3). With the level made uniform, r alone sets the ladder everywhere.
//   lift_i = O0 x (1 - wage_pct) / (I0 x (1 + m0)) — the algebra of margin = O / (I x lift / (1 - wp)) - 1 = m0.
//   ⚠ It is the NOTIONAL era-0 that is levelled, not the industry's first RUNG: O0/I0 come from the first rung's vanilla
//   method and every rung is priced at A^era / B^era from there, so an industry that starts at e2 (automotive, electrics)
//   is levelled on the same basis as one that starts at e0. That is the era rule (F111) and this must not break it.
//   ⚠ EXCLUSIVE with --in0 and with --tiers-for, which set the same numbers by hand.
// ⭐⭐ --in0-stage <raw>,<s1>,<s2> (user-ruled 2026-09-19): the era-0 penalty GRADED BY HOW MANUFACTURED THE INDUSTRY'S OWN INPUTS ARE.
//   "Let's experiment on different in0 depending on how manufactured its inputs are. The 'higher manufactured' they are, the smaller the in0
//   penalty should be. An input which input is itself manufactured gives squared effects. For the purpose of this, dyes, silk and electricity
//   are raw."  THE MECHANISM it corrects: a uniform penalty COMPOUNDS down the chain — an industry eating a manufactured good pays its own
//   penalty AND the price rise its supplier's penalty caused, so a second-stage industry carries roughly the square of a first-stage one.
//   Motor is the measured proof (F143 §3a): its era-0 rung is already at a 0% base margin, engines are bid to 175% of base against vanilla's
//   148%, and it builds half vanilla's levels — a uniform rise would tax every chain that buys engines.
//   ⚠ THIS IS A RULE, NOT PER-INDUSTRY TUNING, which is what separates it from the CLOSED --in0-level axis: a good's STAGE is derived from the
//   recipe book (raw = 0; a good our own ladder makes = 1 + the value-weighted mean stage of ITS first rung's inputs), an industry's stage is
//   the value-weighted mean stage of its own first rung's inputs, and the lift is interpolated on that between the three given values.
//   RAW BY RULING: dye, silk, electricity — our ladder makes them but the goods also come from plantations and from vanilla's own power plants.
const IN0_STAGE = (() => { const v = arg('--in0-stage', ''); if (!v) return null;
  const a = v.split(',').map(Number); if (a.length !== 3 || a.some(x => !(x > 0))) throw new Error('--in0-stage <raw>,<stage1>,<stage2>, all > 0');
  return a; })();
// ⭐⭐ --in0-supplier <k> (user-ruled 2026-09-19, FINDINGS F146 §2): the SUPPLIER-SIDE half of the graded penalty.
//   "I also do like the idea that 'rawness score' (that leads to higher in0) is reduced a bit not only for the manufacturers with manufactured
//   inputs, but also for their suppliers."  --in0-stage relieves an industry for what it BUYS; this relieves it for what it SELLS, and it is the
//   only thing that reaches STEEL — steel eats iron and coal, so no input-keyed rule touches it, and F145 measured steel as the binding
//   constraint of the whole chain (demand 0.97 of vanilla, supply three quarters, 18% of its prices at the +75% ceiling IN THE SHIPPED CANON).
//   THE SCORE: w(g) = the share of good g's 1836 demand that OUR OWN LADDER buys back — the emitted 1836 history (Sigma levels x the rung's own
//   recipe) over the measured 1836 market demand of config/measured_1836.json. Then effective stage = input stage + k x w(the industry's own
//   output good), capped at 2, and the lift is interpolated on THAT. At 1836: steel 1.00, explosives 1.00, dye 0.77, tools 0.12, fertilizer 0.10,
//   paper 0.02, and 0.00 for every pop-fed and army-fed good — so the relief lands on the chain and nowhere else.
//   ⚠ DERIVED FROM 1836 BY RULING ("At this moment, derive from 1836, and we'll balance the late game later. Since A/B, we still should have
//   improvement at higher eras"). The weights are violently era-dependent — at 1910 the same measure reads steel 0.31, explosives 0.04, engines
//   0.04 — because vanilla's own railways, ports and construction grow into the same goods. The lift anchors every rung, so this is an anchor-time
//   number doing a century-long job, knowingly, until the late game is balanced separately.
//   ⚠ It needs the 1836 LEVELS, which exist only in the emitted history, so mod/common/history/buildings must have been built. It THROWS if not.
const IN0_SUPPLIER = (() => { const v = arg('--in0-supplier', ''); if (!v) return null; const k = +v;
  if (!(k >= 0)) throw new Error('--in0-supplier <k>, k >= 0'); return k; })();
// --in0-supplier-mode binary | share (default BINARY, user 2026-09-19: "I thought the 'being an input of a manufacturer' is a binary state").
//   BINARY: w = 1 if ANY tiered rung at ANY era consumes this industry's output good, else 0. A property of the recipe book alone — no levels, no
//     market data, no era choice, and therefore none of the 1836-vs-1910 instability the share version carries.
//   SHARE: w = the share of the good's 1836 demand our own ladder buys back (levels x recipe over the measured market demand). Proportionate, but
//     it answers "how much do MY OWN ladder's buildings take" when the question is "is my output an intermediate good", and a good sold to vanilla's
//     construction sectors and farms is just as intermediate. Kept for A/B.
const IN0_SUPPLIER_MODE = (() => { const v = arg('--in0-supplier-mode', 'map');
  if (!['map', 'any', 'share'].includes(v)) throw new Error('--in0-supplier-mode map|any|share'); return v; })();
const IN0_LEVEL = (() => { const v = arg('--in0-level', ''); if (v === '') return null; const m = +v;
  if (!Number.isFinite(m) || m <= -1) throw new Error('--in0-level <margin> must be a number > -1 (0.05 = +5%)');
  if (IN0 !== 1) throw new Error('--in0-level and --in0 both set the era-0 input level; give one');
  if (IN0_STAGE) throw new Error('--in0-level and --in0-stage both set the era-0 input level; give one');
  if (IN0_SUPPLIER != null) throw new Error('--in0-level and --in0-supplier are different rules; give one');
  return m; })();
// --cost-flat (user-ruled 2026-09-10, F108 §6: the stall rate follows the cost ladder's steepness): building_cost = the vanilla
//   anchor at EVERY rung — the §10.61 flat book — instead of anchor × A^k.
const COST_FLAT = process.argv.includes('--cost-flat');
// --cost-ratio C (user-directed 2026-09-14, the cost-slope tests — F113/F114 bracket the slope: flat cost at A ≥ 1.9 doubles the
//   world and kills rung 0, ×A^era at A 2.2 keeps the world at 0.65–0.92× with rung 0 alive): building_cost = anchor × C^era with C
//   between 1 (flat) and A (capacity-priced). The lint (tools/lint_tier_eras.mjs, L31) reads it from `_ab.cost_ratio`.
const COST_RATIO = (() => { const v = arg('--cost-ratio', ''); if (!v) return null; if (!(+v >= 1)) throw new Error('--cost-ratio <C> must be >= 1'); if (COST_FLAT) throw new Error('--cost-ratio and --cost-flat are exclusive'); return +v; })();
// --cost-ladder m1,m2,m3 (2026-09-16, the PER-ERA cost list): building_cost = anchor × m_era with m_0 = 1 and one explicit multiplier
//   per era above it (the found slope's own ladder is 1.9,3.61,6.859) — so ONE era's cost can move on its own (the 1900 dip is the e2
//   rung's price, F117: canon-c19-e2soft) or a changed A/B can be GAIN-MATCHED per era, the frontier's value added per construction
//   point held at the found book's (FINDINGS F127: canon-b18-gm). Exclusive with --cost-flat and --cost-ratio; recorded as
//   `_ab.cost_ladder`, which tools/lint_tier_eras.mjs (L31) reads when it recomputes cost.
const COST_LADDER = (() => { const v = arg('--cost-ladder', ''); if (!v) return null; if (COST_FLAT || COST_RATIO != null) throw new Error('--cost-ladder is exclusive with --cost-flat and --cost-ratio'); const a = v.split(',').map(Number); if (a.length < 3 || a.some(x => !(x > 0))) throw new Error('--cost-ladder m1,m2,m3 (one multiplier per era ABOVE era 0, era 1 first; era 0 is always 1)'); return [1, ...a]; })();
// ⭐⭐ --cost1 <k> (user-ruled 2026-10-14, "C 1.8 and cost1 1.2"): ONE multiplier on EVERY rung's building_cost — the cost
//   counterpart of the input lift. It sets how capital-hungry the whole ladder is and leaves its SLOPE to --cost-ratio, so the two
//   are separate dials (raising C alone makes e3 relatively dearer, the opposite of what the e3-vs-e2 payback complaint asks).
//   It multiplies the anchor, so the non-craft e0 rungs move with it (an e0 left cheaper would reward rebuilding the old rung) and the
//   craft rungs follow through make_artisan_config's ÷50 (a few points). Output, inputs, ai_value and target_be are untouched.
//   Recorded as `_ab.cost1` ONLY WHEN SET, so every earlier book regenerates byte for byte; tools/lint_tier_eras.mjs (L31) reads it.
const COST1 = (() => { const v = arg('--cost1', ''); if (v === '') return null; const k = +v; if (!(k > 0)) throw new Error('--cost1 <k> must be > 0'); return k; })();
// ⭐⭐ --in-ladder m1,m2,m3 (2026-09-20) — THE INPUT LADDER AS AN EXPLICIT PER-ERA LIST, the exact counterpart of
//   --cost-ladder, and the axis the user's 2026-09-19 ruling OPENED: *"vanilla values + uniform ladders and penalties
//   stay, although ladders can be more complex than anchor*A^era"*. It replaces `B^k` with `m_k` — still UNIFORM across
//   industries (every industry gets the same list), so it does not reopen the per-industry axis the same ruling closed.
//   WHY IT EXISTS: BALANCE_FRAMEWORK §10.86.4 / FINDINGS F141 measured that an ACCELERATING input ladder is the only
//   lever that cuts the FRONTIER's margin without touching F97's death test — the test is a ratio of VALUE ADDED
//   between rungs two apart, and raising the top rung's inputs moves the numerator and denominator together, where a
//   lower A moves only the numerator. Measured on `ladder_options` at GBR@1905: 1/1.5/2.6/4.7 takes the median margin
//   1 / 62 / 148 / 284% → 1 / 62 / 118 / 187% with the death test unchanged at 16/17 and the 1836 anchor untouched.
//   ⚠ BELOW THE ANCHOR (k < 0, i.e. a rung under --anchor-for's origin) the list has no entry, so it is extended
//   GEOMETRICALLY from its own FIRST STEP: m_k = m_1^k. For a geometric ladder that is exactly B^k, so a slid
//   industry's lowest rung is treated identically either way. Recorded as `_ab.in_ladder`, which L31 reads.
const IN_LADDER = (() => { const v = arg('--in-ladder', ''); if (!v) return null; const a = v.split(',').map(Number); if (a.length < 3 || a.some(x => !(x > 0))) throw new Error('--in-ladder m1,m2,m3 (one multiplier per era ABOVE era 0, era 1 first; era 0 is always 1)'); return [1, ...a]; })();
// the input multiplier at ladder index k — the ONE definition, shared by the generator and quoted to L31 through `_ab`.
const inMul = k => IN_LADDER
  ? (k >= 0 ? IN_LADDER[k] : Math.pow(IN_LADDER[1], k))
  : Math.pow(B, k);
// --ai-ladder v0,v1,v2,v3 (user-ruled 2026-09-10): ai_value BY ERA INDEX (t.era, 0-based), an explicit list — "upward but not
//   exponential", e.g. 1000,2000,3000,4000 — instead of AI_BASE × A^era. --ai-steep still overrides for the industries it names.
const AI_LADDER = (() => { const v = arg('--ai-ladder', ''); if (!v) return null; const a = v.split(',').map(Number); if (a.length < 4 || a.some(x => !(x > 0))) throw new Error('--ai-ladder v0,v1,v2,v3 (one value per era, era 0 first)'); return a; })();
// --ai-steep <ind,ind,...>:<ratio>  — user-ruled 2026-09-02 (ab3): the named industries take ai_value = AI_BASE × ratio^era
// instead of AI_BASE × A^era, so their 1830s desire is unchanged and their later rungs out-bid the generic ladder.
// Built for glass and tooling, whose e2 rungs the AI under-built in both ab2 seeds while their goods sat at 150–175%
// and 120–170% of base (FINDINGS F98 §4).
const STEEP = (() => { const v = arg('--ai-steep', ''); if (!v) return null; const [list, r] = v.split(':'); if (!(+r > 1)) throw new Error('--ai-steep <ind,ind>:<ratio>'); return { inds: new Set(list.split(',')), ratio: +r }; })();
// --A-for <ind>:<ratio>[,<ind>:<ratio>]  — user-directed 2026-09-04 (the art-academy stress test): the named industries take
// their OWN output ratio per rung — output × Ai^k, building_cost × Ai^k (still capacity-priced), ai_value AI_BASE × Ai^era
// unless --ai-steep names them — while every other industry keeps A. Built for `art_academy:3` (rung 3 = 27× rung 0:
// replicated, IP-style entertainment scales like nothing labour-bound does); B is NOT per-industry.
// ⚠ Pin --divisor when using it: the auto divisor is 0.001 × 800 / max cost, and a 3^k academy raises the max cost for
//   EVERY building's private-pool scoring — the canon's 0.000125 (max cost 6,400) is what "everything else the same" means.
const A_FOR = (() => { const v = arg('--A-for', ''); const o = {}; if (!v) return o; for (const part of v.split(',')) { const [id, r] = part.split(':'); if (!id || !(+r > 1)) throw new Error('--A-for <ind>:<ratio>[,<ind>:<ratio>]'); o[id.trim()] = +r; } return o; })();
// --tiers-for <ind>:out=1,2,7,16;in=1,1.5,3,4.5;cost=1,2,6,9  — user-directed 2026-09-04 (the art-academy ladder, take 2): ONE
// industry's rungs get EXPLICIT multipliers over its rung 0 — output × out[k], input VALUE × in[k] (over the rung's own
// vanilla mix, as B does), building_cost × cost[k] — instead of A^k / B^k / A^k. Every array has one entry per rung, rung 0
// first (its entries are 1). ai_value keeps the era rule. Overrides --A-for for that industry.
const TIERS_FOR = (() => { const v = arg('--tiers-for', ''); const o = {}; if (!v) return o; for (const part of v.split(/\s*\|\s*/)) { const [id, spec] = part.split(':'); if (!id || !spec) throw new Error('--tiers-for <ind>:out=..;in=..;cost=..'); const m = {}; for (const kv of spec.split(';')) { const [k, list] = kv.split('='); m[k.trim()] = list.split(',').map(Number); } for (const k of ['out', 'in', 'cost']) if (!m[k] || m[k].some(x => !(x > 0))) throw new Error(`--tiers-for ${id}: ${k}=<positive per-rung multipliers> required`); o[id.trim()] = m; } return o; })();
// ⭐⭐ --anchor-for <ind>:<era>[,<ind>:<era>]  — user-proposed 2026-09-19 (FINDINGS F148 §9): THE LADDER'S ANCHOR RUNG, i.e. the
//   ORIGIN OF THE EXPONENT. By default an industry's ladder is anchored on its FIRST rung and a rung of era e takes A^e / B^e over
//   that rung's vanilla method. This names a different rung as the ×1: era e then takes A^(e−a) / B^(e−a) over the ANCHOR rung's
//   own vanilla method, so rungs BELOW the anchor are divided down (A^−1, B^−1) and rungs above step up from there.
//   The user's words: *"e1 is the anchor, with the in1 applied to inputs (same as in0 penalty in principle). Then, t2 output is
//   anchor × A. Not A². Tier0 output is anchor / A. Same for inputs."*
//   WHY: the 1836 map does not stand on e0 in every industry. Tooling's mass is on **e2** (50 of its 95 levels, the only material
//   e2 presence anywhere on the map), so its e2 rung — gated on `mechanical_tools`, a GAME-ERA-2 technology vanilla hands the
//   leaders at the start — is priced as a 1905 rung at A² = 4.84× its own vanilla method's output. That is tooling's +54% share of
//   F137's anchor error and, through its output, its 369%-of-base reservation price for steel (F148 §2).
//   ⚠ IT MOVES OUTPUT AND INPUT VALUE ONLY. building_cost and ai_value stay functions of the ABSOLUTE era, because the narrative
//   era is what says "this is a 1905 building" (§10.78 rule 3) and both are separately-swept levers (C 1.6…2.2, ai 3^era); folding
//   them in would make the arm unreadable. The consequence is a real and named confound — capital per unit of output moves for the
//   shifted industry (tooling at anchor e2: +82% at e2) — which barely bites over 21 months, where almost nothing is built, and
//   would bite over a century.
//   ⚠ It is a pure LEVEL shift: every ratio BETWEEN rungs is untouched, so F97's death test is identical under every anchor.
const ANCHOR_FOR = (() => { const v = arg('--anchor-for', ''); const o = {}; if (!v) return o;
  for (const part of v.split(',')) { const [id, e] = part.split(':');
    if (!id || !Number.isInteger(+e) || +e < 0) throw new Error('--anchor-for <ind>:<era>[,<ind>:<era>] — era is a non-negative integer');
    o[id.trim()] = +e; } return o; })();
// ⭐⭐ --in0-anchored <mult> (user-ruled 2026-09-19, after the mixed-anchor sweep): A SECOND LIFT, FOR THE SLID INDUSTRIES ONLY.
//   An industry named in --anchor-for takes THIS lift on its anchor rung's input value; every other industry takes the scalar
//   --in0. Both are uniform — the set is the anchor map itself, derived, not a per-industry table — so this is a rule of the
//   same kind as --in0-stage, not the CLOSED --in0-level axis.
//   WHY (measured, sessions 20260919_190944 / _193440 / _201023): on the eight-industry e1 anchor map the two design goals
//   pull apart on the single in0 axis. At 1.2 the industrial chain is the healthiest ever measured — steel's share of price
//   readings at the +75% ceiling 5% against the canon's 18% and vanilla's 0%, steel production ABOVE vanilla's, engines at a
//   17% ceiling share against vanilla's 23% — but textile's e0 rung is comfortable at 84% staffing and a 32% realised margin.
//   At 1.3–1.4 the e0 rungs land where the design wants them (30–68% staffing at ~23%) and the chain BREAKS: engines fall
//   162 → 46 → 15 and steel's ceiling share rises 5% → 32% → 40%. The cause is that steel and motor are NOT slid — they are
//   the whole 1836 supply of steel and engines, the two thinnest recipes in the book (canon e0 margins −19% and 0%), and a
//   uniform lift raises their own break-evens (steel 123 → 133 → 143% of base) at the same time as it raises the demand on
//   them. Lifting only the slid set removes the first half and keeps the second, which is what this flag is for.
//   ⚠ It does NOT make the slid set free: a slid industry's higher lift still raises what it BUYS (tooling e2's steel goes
//   31.5 → 36.8 a level at 1.4), so the demand-side pressure on steel remains. Which half dominates is the measurement.
const IN0_ANCHORED = (() => { const v = arg('--in0-anchored', ''); if (v === '') return null; const m = +v;
  if (!(m > 0)) throw new Error('--in0-anchored <mult> must be > 0'); return m; })();
// ⭐⭐ --anchor-cost (user-ruled 2026-09-20, "go with C^era"): building_cost FOLLOWS the anchor, i.e. a slid rung pays
//   `anchor × C^(era − a)` — the same exponent its OUTPUT and INPUT already use — instead of staying on the absolute era.
//   WHY (the century run 20260919_224153, n=3, all three BROKEN BY STALL at world GDP 0.55 / 0.65 / 0.64×): `--anchor-for`
//   alone halves what a rung produces and leaves its price alone, so capital per unit of output DOUBLES for the slid set —
//   measured at 1935, slid e3 ran 0.42 construction points per £ of realised value added against the unslid 0.21 and the
//   canon's own 0.21. Each building makes half the value, so GDP per building halves, so construction, tax and the
//   investment pool are all proportionally smaller (pool £331M against the canon's £2,365M at the same 0.61 construction
//   levels per £M of GDP), so fewer buildings are built, and JOBS ∝ BUILDINGS because employment per level is vanilla's and
//   untouched. The result was productivity 1.28× vanilla and productive workers per capita 0.53×.
//   ⚠ IT IS NOT A MARGIN FIX AND MUST NOT BE SOLD AS ONE: the slid group's realised margins were already HIGH (e2 90%,
//   e3 51% against the unslid 41% and 30%), so profitability was never the constraint. Cost enters neither output nor
//   inputs, so this cannot move the 1836 anchor error, the base-price margin ladder or F97's death test.
//   ⚠ Payback, computed STATICALLY on the prices that run recorded (an UPPER BOUND — a cheaper building gets built more,
//   which moves supply and shrinks the profit in the denominator): the slid frontier goes from 9.5 to 5.0 years at 1935,
//   with automotive and electrics at 2.9–3.4. That is faster than anything in the book bar the art academy, and the
//   runaway risk is real — the register's hard ceiling is 1.38× and the canon sits at 1.09× with this capital efficiency.
//   ⚠ ai_value deliberately does NOT slide with it, so this stays one lever. A slid e3 keeping ai_value 27,000 while
//   costing 2,166 is unusually attractive; that is a thing to watch in the result, not to pre-empt.
const ANCHOR_COST = process.argv.includes('--anchor-cost');
// ⭐⭐ --down-step <s> (user-ruled 2026-10-01, FINDINGS F197 §3: "Agreed on e1/1.5 instead of e1/A; e1/B"): BELOW the anchor (k < 0) a rung's
//   OUTPUT and INPUT VALUE are both divided by s per step — the anchor's margin is kept, the rung is just smaller — in place of A^k and B^k (or
//   the in-ladder's geometric extension). WHY: with every industry anchored at e1, the geometric step down (÷A on output, ÷B on inputs) cuts
//   each e0 rung's margin by A÷B and leaves the thin 1836 e0 recipes value-destroying at base — steel −£3.8, explosives −£1.6, fertilizer
//   −£0.7 a worker-year, F149 §4's all-17 failure (steel at the band ceiling in 60% of readings). s = 1.5 is vanilla's own method step (F97 §6,
//   A ≈ B ≈ 1.5), so the e0 rungs land at 0.80–1.20 of their own vanilla method's output. Cost is untouched (it follows --anchor-cost's C^k).
//   Recorded as `_ab.down_step`, which tools/lint_tier_eras.mjs (L31) reads.
const DOWN_STEP = (() => { const v = arg('--down-step', ''); if (v === '') return null; const s = +v; if (!(s > 1)) throw new Error('--down-step <s> must be > 1'); return s; })();
// ⭐⭐ --in1-pop <mult> (user-ruled 2026-10-01, F197 §3: "the pop-good penalty"): the ANCHOR rung and every rung BELOW it (k ≤ 0) of an industry
//   whose output good is bought by POPS — any good named in a pop need, read live from common/pop_needs — carry this input lift instead of the
//   scalar --in0; the rungs ABOVE the anchor keep the scalar's ladder (I × in0 × B^k), so the frontier is untouched and only the old rungs pay.
//   WHY: an old rung dies when its realised value added per worker falls under the engine's hiring floor (F197 §1-2), and a pop good's price
//   cannot fall far (F97, F136) — the consumer chains' old rungs have to be made dearer to run instead. Intermediates (steel, engines, tools,
//   fertilizer, explosives, dye) keep the scalar, which protects the chain F149 §2-3 and F143 §3a found breaking under a uniform rise. A rule
//   derived from the game's own need table, not a per-industry table. Recorded as `_ab.in1_pop` + `_ab.in1_pop_industries` (L31 reads both).
const IN1_POP = (() => { const v = arg('--in1-pop', ''); if (v === '') return null; const m = +v; if (!(m > 0)) throw new Error('--in1-pop <mult> must be > 0'); return m; })();
// ⭐⭐ --in0-for <ind>:<mult>[,<ind>:<mult>] (user-ruled 2026-10-13, BALANCE_FRAMEWORK §10.101): the named industry's WHOLE LADDER carries this
//   input lift in place of the scalar --in0 — one number per industry line, every rung, never a per-rung recipe. It partly reopens the axis the
//   2026-09-19 ruling closed (the user: that ruling "was a result of our failure to balance it automatically with a solver, it might have been an
//   overkill … as few specific rulings as possible, and better to have a reduced in1 for an industry line than a very bespoke recipe for one rung").
//   First use: motor:1 — the engine ladder unlifted (FINDINGS F232: the engine red flags). Recorded as `_ab.in0_for` ONLY WHEN SET, so every
//   earlier book regenerates byte for byte; tools/lint_tier_eras.mjs (L31) reads it.
// --in-low <ind,ind,…>:<mult> (user-ruled 2026-12-22, BALANCE_FRAMEWORK §10.171): the named industries' OLD rungs — the anchor and every rung below
//   it (k <= 0) — take `mult` times the input value on top of whatever lift they carry; the rungs above are untouched. One multiplier for all of
//   them, so it is a step in the ladder's shape and never a per-rung recipe. A craft rung is not on the A/B ladder (make_artisan_config replaces its
//   recipe), so it does not move. Recorded as `_ab.in_low` ONLY WHEN SET, so every earlier book regenerates byte-identical; L31 recomputes it.
const IN_LOW = (() => { const v = arg('--in-low', ''); if (v === '') return null; const m = /^([a-z_]+(?:,[a-z_]+)*):([0-9.]+)$/.exec(v);
  if (!m || !(+m[2] > 0)) throw new Error('--in-low <ind,ind,…>:<mult > 0>'); return { mult: +m[2], industries: m[1].split(',') }; })();
const IN0_FOR = (() => { const v = arg('--in0-for', ''); if (v === '') return null; const o = {};
  for (const p of v.split(',')) { const [id, m] = p.split(':'); if (!id || !(+m > 0)) throw new Error('--in0-for <industry>:<mult>[,…], mult > 0'); o[id] = +m; }
  return o; })();
// ⭐⭐ --mix-scale <vanilla_pm>:<good>:<mult>[,…] (the mod 1.2 book, BALANCE_FRAMEWORK §10.116 ruling 3, "the quarter"): in the named vanilla
//   method's input MIX the good is scaled by mult BEFORE the rung's input value is spread over the mix — so the rung's input VALUE is the
//   formula's, unchanged, and the good's share of it falls (Electric Engines' electricity 20 → 5, Diesel Engines' oil 50 → 12.5; the rest of
//   its value goes to the mix's other goods pro rata). A new exception to CLAUDE.md §1.3's "split over the rung's own vanilla mix".
//   Recorded as `_ab.mix_scale` ONLY WHEN SET, so every earlier book regenerates byte for byte; tools/lint_tier_eras.mjs (L31) reads it.
const MIX_SCALE = (() => { const v = arg('--mix-scale', ''); if (v === '') return null; const o = {};
  for (const p of v.split(',')) { const [pm, g, m] = p.split(':'); if (!pm || !g || !(+m > 0)) throw new Error('--mix-scale <vanilla_pm>:<good>:<mult>[,…], mult > 0'); (o[pm] ||= {})[g] = +m; }
  return o; })();
// --bar-months N (2026-09-13): research_events.industry_bar_months — the 24-month bar of canon-je24 and every book since
//   (§10.76) used to be a hand edit after generation; a book is regenerable by ONE command or it is not regenerable.
const BAR_MONTHS = (() => { const v = arg('--bar-months', ''); if (!v) return null; if (!(+v > 0)) throw new Error('--bar-months <months>'); return +v; })();
// --variant "name|base|ruled_by|delta" (2026-09-13): the `_variant` record the measured books carried by hand — what this
//   book is a variant OF and in what; the exact regenerating command is recorded beside it automatically.
const VARIANT = (() => { const v = arg('--variant', ''); if (!v) return null; const [name, base, ruled_by, delta] = v.split('|').map(s => s.trim()); if (!name) throw new Error('--variant "name|base|ruled_by|delta"'); return { name, base: base || null, ruled_by: ruled_by || null, delta: delta || null }; })();
// ⚠ --B is required UNLESS --in-ladder supplies the input ladder outright; recording a B the book does not use
//   would be a stamp that lies, so `_ab.B` is null in that case and `_ab.in_ladder` carries the truth.
if (!(A > 1) || (!IN_LADDER && !(B > 0)) || !SFX) throw new Error('usage: --A <n> (--B <n> | --in-ladder m1,m2,m3) --suffix <name>');

const PRICE = {};
for (const l of readFileSync(join(REPO, 'tools/goods_prices.tsv'), 'utf8').split(/\r?\n/)) {
  const m = l.trim().split(/\t|\s+/); if (m.length >= 2 && !isNaN(+m[1]) && +m[1] > 0) PRICE[m[0]] = +m[1];
}
const strip = s => s.replace(/^\uFEFF/, '').replace(/#.*$/mg, '');
const blocks = txt => { const out = {}; let depth = 0, name = null, buf = '';
  for (const l of strip(txt).split(/\r?\n/)) { if (depth === 0) { const m = l.match(/^\s*([A-Za-z0-9_\-]+)\s*=\s*\{/); if (m) { name = m[1]; buf = ''; } }
    if (name) buf += l + '\n';
    for (const ch of l) { if (ch === '{') depth++; else if (ch === '}') { depth--; if (depth === 0 && name) { out[name] = buf; name = null; } } } }
  return out; };
const PM = {};
for (const f of readdirSync(join(GAME, 'common/production_methods'))) Object.assign(PM, blocks(readFileSync(join(GAME, 'common/production_methods', f), 'utf8')));
const rec = pm => { const b = pm && PM[pm]; if (!b) return null; const io = { in: {}, out: {} };
  for (const m of b.matchAll(/goods_(input|output)_([a-z_]+)_add\s*=\s*(-?[\d.]+)/g)) io[m[1] === 'input' ? 'in' : 'out'][m[2]] = +m[3];
  return io; };
const val = o => Object.entries(o).reduce((s, [g, q]) => s + q * (PRICE[g] || 0), 0);
const ANCH = { construction_cost_low: 200, construction_cost_medium: 400, construction_cost_high: 600, construction_cost_very_high: 800 };
const r1 = x => Math.round(x * 10) / 10;
// the goods pops buy — every `goods = X` inside common/pop_needs (for --in1-pop), read live so a patch flows through
const POP_GOODS = new Set();
if (IN1_POP != null) {
  for (const f of readdirSync(join(GAME, 'common/pop_needs'))) for (const m of strip(readFileSync(join(GAME, 'common/pop_needs', f), 'utf8')).matchAll(/\bgoods\s*=\s*([a-z_]+)/g)) POP_GOODS.add(m[1]);
  if (!POP_GOODS.size) throw new Error('--in1-pop: no goods read from common/pop_needs');
  if (IN0_LEVEL != null || IN0_STAGE || IN0_ONLY || IN0_ANCHORED != null) throw new Error('--in1-pop with --in0-level / --in0-stage / --in0-only / --in0-anchored: each decides the old rungs\' lift; give one');
}
const IN1_POP_INDUSTRIES = [];

const cfg = JSON.parse(readFileSync(join(REPO, BASE), 'utf8'));
// ⭐ the config-side reference wage per era, and the live game the ART ACADEMY's ownership-PMG employment is read from
const BE_WAGE_FLAT = arg('--be-wage', 'economy') === 'flat';
const VLAD = BE_WAGE_FLAT ? null : readVanilla(GAME);
const eraWage = BE_WAGE_FLAT ? (() => 0) : eraReferenceWage(cfg.era_anchor_years);
const rows = []; let cmax = 0;
const LEVELLED = {};   // --in0-level / --in0-stage: the per-industry lift actually used, recorded in _ab
// ---- --in0-stage: the goods' manufacturing STAGE, derived from the recipe book itself
const RAW_BY_RULING = new Set(['dye', 'silk', 'electricity']);   // user-ruled 2026-09-19
const STAGE = {}, IND_STAGE = {};
if (IN0_STAGE) {
  const firstRec = {};   // output good -> the recipe of the industry's first rung
  for (const ind of cfg.industries) { if (ind.disabled) continue;
    const t = ind.tiers.slice().sort((a, b) => a.era - b.era)[0], r = rec(t.vanilla_pm);
    const og = t.output_good || ind.output_good;
    if (r && Object.keys(r.in).length && !RAW_BY_RULING.has(og)) firstRec[og] = r.in; }
  const meanStage = (inputs, depth) => { const tot = val(inputs); if (!(tot > 0)) return 0;
    let m = 0; for (const [g, q] of Object.entries(inputs)) m += q * (PRICE[g] || 0) / tot * stageOf(g, depth); return m; };
  const stageOf = (g, depth = 0) => { if (RAW_BY_RULING.has(g) || !firstRec[g]) return 0;
    if (depth > 8) throw new Error('--in0-stage: the recipe graph cycles at ' + g);
    if (STAGE[g] != null) return STAGE[g];
    const v = 1 + meanStage(firstRec[g], depth + 1); STAGE[g] = v; return v; };
  for (const g of Object.keys(firstRec)) stageOf(g);
  for (const ind of cfg.industries) { if (ind.disabled) continue;
    const t = ind.tiers.slice().sort((a, b) => a.era - b.era)[0], r = rec(t.vanilla_pm);
    IND_STAGE[ind.id] = r && Object.keys(r.in).length ? meanStage(r.in, 0) : 0; }
}
// ---- --in0-supplier: w(g), the share of g's 1836 demand our own ladder buys back
const DOWNSTREAM = {};
if (IN0_SUPPLIER != null) {
  if (!IN0_STAGE) throw new Error('--in0-supplier needs --in0-stage: it adds a term to the same stage scale');
  const H = join(REPO, 'mod/common/history/buildings');
  if (IN0_SUPPLIER_MODE === 'share' && !existsSync(H)) throw new Error('--in0-supplier-mode share needs the emitted 1836 history (mod/common/history/buildings) for the LEVELS; build once first, or use the default binary mode which needs neither');
  const LEV = {};
  for (const f of (IN0_SUPPLIER_MODE === 'share' && existsSync(H) ? readdirSync(H) : [])) { const t = readFileSync(join(H, f), 'utf8').replace(/^\uFEFF/, ''); let i = 0;
    while ((i = t.indexOf('create_building', i)) >= 0) { const j = t.indexOf('{', i); let d = 0, k = j;
      for (; k < t.length; k++) { if (t[k] === '{') d++; else if (t[k] === '}') { d--; if (!d) { k++; break; } } }
      const b = t.slice(j, k); const key = (b.match(/building\s*=\s*"([a-z_0-9]+)"/) || [])[1];
      if (key) { let lv = 0; for (const o of b.matchAll(/levels\s*=\s*(\d+)/g)) lv += +o[1]; LEV[key] = (LEV[key] || 0) + (lv || 1); }
      i = k; } }
  if (IN0_SUPPLIER_MODE === 'share' && !Object.keys(LEV).length) throw new Error('--in0-supplier-mode share: the emitted 1836 history yielded no buildings');
  // our ladder's own 1836 demand, from the BASE book's recipes (this generator is about to rewrite them, so the weight must not depend on its own output)
  const D = {};
  for (const ind of cfg.industries) { if (ind.disabled) continue;
    for (const t of ind.tiers) { const lv = LEV[t.key] || 0; if (!lv) continue;
      for (const [g, q] of Object.entries(t.inputs || {})) D[g] = (D[g] || 0) + lv * q; } }
  // the whole market's 1836 demand, measured
  const M = IN0_SUPPLIER_MODE === 'share' ? (JSON.parse(readFileSync(join(REPO, 'config/measured_1836.json'), 'utf8')).markets || {}) : {};
  const T = {};
  for (const mk of Object.values(M)) for (const [g, v] of Object.entries(mk.buy || {})) T[g] = (T[g] || 0) + (+v || 0);
  // ⭐ WHO CONSUMES EACH GOOD — 'map' counts only rungs STANDING ON THE 1836 MAP (user-ruled: "w(g) = 1 if any tiered rung present in 1836
  //   consumes its output good"), read from the committed config/start_baseline.json, which is a config artifact and not a build one.
  //   'any' counts a rung at any era. Either way the RAW_BY_RULING goods score 0 on this side too — the ruling is applied symmetrically,
  //   so a producer of dye, silk or electricity earns no supplier point for selling a good the ruling calls raw.
  const PRESENT = {};
  if (IN0_SUPPLIER_MODE === 'map') { const sum = JSON.parse(readFileSync(join(REPO, 'config/start_baseline.json'), 'utf8')).summary || {};
    if (!Object.keys(sum).length) throw new Error('--in0-supplier-mode map: config/start_baseline.json has no summary');
    for (const [id, v] of Object.entries(sum)) for (const [e, n] of Object.entries(v.tiers || {})) if (n > 0) (PRESENT[id] ||= new Set()).add(+String(e).replace('e', '')); }
  const CONSUMED = {};
  for (const ind of cfg.industries) { if (ind.disabled) continue;
    for (const t of ind.tiers) { if (IN0_SUPPLIER_MODE === 'map' && !(PRESENT[ind.id] || new Set()).has(t.era)) continue;
      for (const g of Object.keys(t.inputs || {})) (CONSUMED[g] ||= new Set()).add(ind.id); } }
  for (const ind of cfg.industries) { if (ind.disabled) continue;
    const og = ind.tiers.slice().sort((a, b) => a.era - b.era)[0].output_good || ind.output_good;
    const others = [...(CONSUMED[og] || [])].filter(x => x !== ind.id);
    DOWNSTREAM[ind.id] = RAW_BY_RULING.has(og) ? 0
      : IN0_SUPPLIER_MODE === 'share' ? (T[og] > 0 ? Math.max(0, Math.min(1, (D[og] || 0) / T[og])) : 0)
      : (others.length ? 1 : 0); }
}
// the lift an industry gets: linear interpolation on its EFFECTIVE stage between the three given values
const effStage = id => Math.max(0, Math.min(2, (IND_STAGE[id] || 0) + (IN0_SUPPLIER != null ? IN0_SUPPLIER * (DOWNSTREAM[id] || 0) : 0)));
const stageLift = id => { const m = effStage(id), i = Math.floor(m), f = m - i;
  return i >= 2 ? IN0_STAGE[2] : IN0_STAGE[i] + f * (IN0_STAGE[i + 1] - IN0_STAGE[i]); };
// ⭐ THE DEPOSIT RUNGS (`deposit: true`, make_deposit_config.mjs, the mod 1.2 book) are not on the A/B ladder: their recipes, costs and AI
//   desire are §10.115's (flat output, equal value added, vanilla's cost and desire), so this generator leaves them exactly as it finds them.
const DEPOSIT_SKIPPED = cfg.industries.filter(i => i.deposit && !i.disabled).map(i => i.id);
for (const ind of cfg.industries) {
  if (ind.disabled || ind.deposit) continue;
  ind.tiers.sort((a, b) => a.era - b.era);
  // --anchor-for: the rung that IS the ×1 of this industry's ladder (the exponent's origin); by default its first rung.
  //   ⭐ THE ANCHOR ERA MAY NAME A RUNG THE INDUSTRY DOES NOT HAVE (user-ruled 2026-09-19: "automotive and electrics are not
  //   anchored at e2. They are anchored at e1, despite it not existing"). The exponent's origin is the NAMED era either way;
  //   the anchor RECIPE is that rung's vanilla method where it exists, else the industry's first rung's — unchanged from the
  //   default. So the rule is uniformly "this industry's whole ladder slides to start at era a", not "anchor on whatever rung
  //   it happens to begin with", which is what makes it one rule rather than a per-industry re-keying.
  const aEra = ANCHOR_FOR[ind.id];
  const first = (aEra != null && ind.tiers.find(t => t.era === aEra)) || ind.tiers[0];
  // ⭐ an INSERTED anchor rung (make_tier4_config --insert, §10.116 ruling 4) has no vanilla method of its own: its anchor recipe is the rung
  //   below's vanilla method × anchor_scale, inputs and output alike (motor: steam × 1.5 — t1 makes 60 engines from 45 steel, and --down-step
  //   1.5 brings t0 back to vanilla's 40 from 30)
  const r0 = first.anchor_from ? (() => { const q = rec(first.anchor_from.vanilla_pm), s = +first.anchor_from.scale; if (!q || !(s > 0)) return null;
    return { in: Object.fromEntries(Object.entries(q.in).map(([g, x]) => [g, x * s])), out: Object.fromEntries(Object.entries(q.out).map(([g, x]) => [g, x * s])) }; })() : rec(first.vanilla_pm);
  // ⚠⚠ ORIGIN IS 0 UNLESS --anchor-for NAMES THIS INDUSTRY — never `first.era`. munition, synthetics, automotive and electrics
  //   have no e0 rung, and keying them on (era − their own first era) is exactly the rung-index bug F111 measured and the era
  //   rule (§10.78 rule 3) forbids: it priced automotive's e2 rung as an 1836 rung.
  const ORIGIN = aEra != null ? aEra : 0;
  if (!r0 || !Object.keys(r0.in).length) throw new Error(`${ind.id}: anchor rung ${first.key} has no vanilla recipe (${first.vanilla_pm})`);
  const outGood = first.output_good || ind.output_good;
  const out0 = r0.out[outGood]; if (!(out0 > 0)) throw new Error(`${ind.id}: vanilla ${first.vanilla_pm} makes no ${outGood}`);
  const I0 = val(r0.in), O0 = out0 * PRICE[outGood];
  const anchor = ANCH[(ind.building || {}).required_construction || ind.required_construction]; if (!anchor) throw new Error(`${ind.id}: no required_construction class`);
  const wp0 = ind.tiers[0].wage_pct != null ? +ind.tiers[0].wage_pct : 0.25;
  const LEVEL_LIFT = IN0_LEVEL != null ? O0 * (1 - wp0) / (I0 * (1 + IN0_LEVEL)) : IN0_STAGE ? stageLift(ind.id) : 1;
  const popGood = IN1_POP != null && POP_GOODS.has(outGood);
  if (popGood) IN1_POP_INDUSTRIES.push(ind.id);
  if (IN0_LEVEL != null || IN0_STAGE) LEVELLED[ind.id] = Math.round(LEVEL_LIFT * 1000) / 1000;
  ind.tiers.forEach((t, pos) => {
    // ⭐ THE KEY IS THE ERA. `pos` (the rung's index in the industry) is used for exactly one thing below: walking DOWN
    //   the industry's own rungs to find the nearest vanilla method whose input MIX this rung borrows. Every multiplier
    //   — output, input value, the lift, cost, ai_value — is a function of `e`.
    const e = t.era;
    if (!Number.isInteger(e) || e < 0) throw new Error(`${ind.id}: rung ${t.key} has no era`);
    // mix: the rung's own vanilla method, else the nearest lower vanilla rung's, else the first rung's
    let mixRec = null, mixPm = null;
    for (let j = pos; j >= 0; j--) { const q = rec(ind.tiers[j].vanilla_pm); if (q && Object.keys(q.in).length) { mixRec = q; mixPm = ind.tiers[j].vanilla_pm; break; } }
    // --mix-scale: the energy good of the named vanilla method's mix scaled before the value is spread (the quarter, §10.116 ruling 3)
    if (MIX_SCALE && MIX_SCALE[mixPm]) { const sc = MIX_SCALE[mixPm]; for (const g of Object.keys(sc)) if (mixRec.in[g] == null) throw new Error(`--mix-scale ${mixPm}:${g}: ${mixPm} takes no ${g}`);
      mixRec = { ...mixRec, in: Object.fromEntries(Object.entries(mixRec.in).map(([g, q]) => [g, q * (sc[g] ?? 1)])) }; }
    const mixVal = val(mixRec.in);
    const TF = TIERS_FOR[ind.id];   // explicit per-ERA multipliers (--tiers-for), else the A/B rule
    if (TF && (TF.out.length <= e || TF.in.length <= e || TF.cost.length <= e)) throw new Error(`--tiers-for ${ind.id}: its rungs reach e${e}, so out/in/cost need ${e + 1} multipliers each (indexed by ERA, era 0 first)`);
    // --in0-level: this industry's own lift, so its notional era-0 margin equals the ruled target; else the scalar --in0.
    // ⭐ the exponent's ORIGIN is the anchor rung's era (--anchor-for), 0 for every unshifted industry. It governs OUTPUT and
    //   INPUT VALUE only; building_cost and ai_value below stay functions of the absolute era `e`. See the flag's header.
    const k = e - ORIGIN;
    const baseLift = (IN0_ANCHORED != null && aEra != null) ? IN0_ANCHORED : IN0;   // --in0-anchored: the SLID set's own lift
    if (IN0_FOR && IN0_FOR[ind.id] != null && (IN0_LEVEL != null || IN0_STAGE || IN0_ONLY || (IN0_ANCHORED != null && aEra != null)))
      throw new Error(`--in0-for ${ind.id}: another flag also decides this industry's lift (--in0-level / --in0-stage / --in0-only / --in0-anchored); give one`);
    const lift0 = (IN0_FOR && IN0_FOR[ind.id] != null) ? IN0_FOR[ind.id] : (IN0_LEVEL != null || IN0_STAGE) ? LEVEL_LIFT : (IN0_ONLY ? (k === 0 ? baseLift : 1) : baseLift);
    // --in1-pop: the anchor and every rung below it of a pop-good industry carry the pop lift; the rungs above keep the scalar's ladder
    // ⭐ an industry's OWN lift (--in0-for) overrides the pop-good lift too (user-ruled 2026-10-13, §10.101: "an individual decision overrides a more general one")
    const lift = (IN0_FOR && IN0_FOR[ind.id] != null) ? lift0 : (popGood && k <= 0) ? IN1_POP : lift0;
    if (IN_LADDER && k >= IN_LADDER.length) throw new Error(`--in-ladder: ${ind.id} reaches ladder index ${k} (e${e}), the ladder has ${IN_LADDER.length - 1} multipliers above era 0`);
    // --down-step: below the anchor, output and input value both ÷ s per step (the anchor's margin kept)
    const down = (DOWN_STEP != null && k < 0) ? Math.pow(DOWN_STEP, k) : null;
    const low = IN_LOW && k <= 0 && IN_LOW.industries.includes(ind.id) ? IN_LOW.mult : 1;   // --in-low: the old rungs' dearer inputs (§10.171)
    if (low !== 1 && TF) throw new Error(`--in-low ${ind.id}: --tiers-for already decides this industry's inputs; give one`);
    const Ve = I0 * lift * low * (TF ? TF.in[e] : down != null ? down : inMul(k));
    const inputs = {};
    for (const [g, q] of Object.entries(mixRec.in)) { const share = q * (PRICE[g] || 0) / mixVal; const qty = r1(share * Ve / PRICE[g]); if (qty > 0) inputs[g] = qty; }
    const Ai = A_FOR[ind.id] || A;   // this industry's own output ratio (--A-for), else the book's A
    t.output_qty = r1(out0 * (TF ? TF.out[e] : down != null ? down : Math.pow(Ai, k)));
    t.inputs = inputs;
    delete t.input_ratio;
    if (COST_LADDER && e >= COST_LADDER.length) throw new Error(`--cost-ladder: ${ind.id} reaches e${e}, the ladder has ${COST_LADDER.length - 1} multipliers above era 0`);
    // --anchor-cost: the cost exponent follows the anchor, like output and input; otherwise it stays on the absolute era
    const ce = (ANCHOR_COST && aEra != null) ? k : e;
    t.building_cost = Math.round(anchor * (COST1 ?? 1) * (COST_FLAT ? 1 : (TF ? TF.cost[e] : COST_LADDER ? COST_LADDER[Math.min(ce, COST_LADDER.length - 1)] : Math.pow(COST_RATIO ?? Ai, ce))));   // --cost-flat: §10.61's flat book; --cost-ratio: anchor × C^era; --cost-ladder: anchor × m_era
    t.ai_value = (AI_LADDER && !(STEEP && STEEP.inds.has(ind.id))) ? Math.round(AI_LADDER[Math.min(e, AI_LADDER.length - 1)]) : Math.round(AI_BASE * Math.pow(STEEP && STEEP.inds.has(ind.id) ? STEEP.ratio : Ai, e));
    const Obase = t.output_qty * PRICE[outGood]; const Ibase = val(inputs); const wp = t.wage_pct != null ? +t.wage_pct : 0.25;
    // ⭐⭐ target_be IS WAGE-INCLUSIVE ON THE MEASURED WAGE, not a flat share of cost (user-ruled 2026-09-20, §10.87).
    // W = the reference wage at THIS RUNG'S OWN ERA ANCHOR YEAR × its profession-weighted employment, so an e0 rung is
    // priced at 1836 wages and an e3 rung at 1940's — which is what the era rule already says a rung's era means.
    // ⭐ It is what finally charges the ART ACADEMY properly: its jobs live in its ownership PMG, so `t.employment` is
    // empty and a share OF GOODS gave it almost nothing (its e2 reads 22 → 31, wage share 25% → 46%).
    // `--be-wage flat` restores the old `Ibase / ((1 − wage_pct) × Obase)`.
    // ⭐⭐ UNDER THE MOST BASIC SECONDARY METHOD AVAILABLE BESIDE THE MAIN ONE (user-ruled 2026-10-03, BALANCE_FRAMEWORK §10.93: "BE numbers should
    // mean 'under most basic of all secondary PMs available for the building'. Not 'main PM only'"): the basic secondaries' goods join the recipe's
    // and their jobs join the rung's (lib_secondary_compat basicTotals / basicEmployment). An "off" method adds nothing, so this moves only the rungs
    // whose basic method has goods or jobs — the three MANDATED automations (Sewing Machines, Electric Sewing Machines, Mass Production) — and leaves
    // the art academy where tierEmployment() already put it. restate_basic_be.mjs re-applies exactly this to a book generated before it.
    const bt = VLAD ? basicTotals(ind, t, VLAD) : { in: {}, out: {} };
    const Ib = Ibase + val(bt.in), Ob = Obase + val(bt.out);
    const Wbe = BE_WAGE_FLAT ? Ib * wp / (1 - wp) : eraWage(e) * wageUnits(basicEmployment(ind, t, VLAD));
    // ⭐ STORE IT AS THE RUNG'S OWN `wage_pct` — the wage fraction of TOTAL cost, which is exactly what that field has
    // always meant, only measured instead of assumed. Everything downstream already reads it (lint_profitability.awk,
    // lint_solvency's L18 gate, the balance UI's wages row), so the whole chain moves to the measured wage with no
    // second implementation and no new field. A book generated before this — or the six-rung one — carries no per-tier
    // value and falls back to the flat 0.25, which is why nothing older breaks.
    // ⚠ "Measured" only in the sense above: it is still NOT A REALISTIC WAGE FACTOR, only a very simplistic convention (user,
    // 2026-10-28) — one reference wage per tier, every country alike, at base prices. A realistic wage is lib_wage_model's
    // economyWage(tag, year) (CLAUDE.md §2.10); never quote this field as what a building pays.
    if (!BE_WAGE_FLAT) t.wage_pct = Math.round(Wbe / (Ib + Wbe) * 10000) / 10000;
    t.target_be = Math.round((Ib + Wbe) / Ob * 100);   // ≡ Ib / ((1 − wage_pct) × Ob) × 100 at that wage_pct
    cmax = Math.max(cmax, t.building_cost);
    rows.push({ ind: ind.id, era: e, key: t.key, out: t.output_qty, inputs, cost: t.building_cost, aiv: t.ai_value, be: t.target_be, va: Obase - Ibase, share: Ibase / Obase, emp: Object.values(t.employment || {}).reduce((s, x) => s + x, 0) || 5000 });
  });
}
if (BAR_MONTHS != null) { if (!cfg.research_events) throw new Error('--bar-months: the base carries no research_events block'); cfg.research_events.industry_bar_months = BAR_MONTHS; }
if (STEEP) for (const id of STEEP.inds) if (!cfg.industries.some(i => i.id === id)) throw new Error(`--ai-steep: unknown industry ${id}`);
for (const id of Object.keys(A_FOR)) if (!cfg.industries.some(i => i.id === id && !i.disabled)) throw new Error(`--A-for: unknown or disabled industry ${id}`);
for (const id of Object.keys(ANCHOR_FOR)) if (!cfg.industries.some(i => i.id === id && !i.disabled)) throw new Error(`--anchor-for: unknown or disabled industry ${id}`);
if (ANCHOR_COST && !Object.keys(ANCHOR_FOR).length) throw new Error('--anchor-cost needs --anchor-for: it makes the COST exponent follow the anchor, and nothing is anchored');
if (IN0_ANCHORED != null && !Object.keys(ANCHOR_FOR).length) throw new Error('--in0-anchored needs --anchor-for: it is the lift for the SLID set, and nothing is slid');
if (IN0_ANCHORED != null && (IN0_LEVEL != null || IN0_STAGE)) throw new Error('--in0-anchored with --in0-level / --in0-stage: both decide an industry\'s lift; give one');
if (Object.keys(ANCHOR_FOR).length) {
  // --tiers-for indexes its arrays BY ERA over the industry's own rung 0; an anchor shift moves what rung 0 means, so the two
  //   would silently disagree about the same industry. --in0-only's "era 0 alone" is honoured as "the ANCHOR rung alone" above,
  //   which is the faithful reading, but it has never been run that way — refuse rather than ship an unmeasured combination.
  for (const id of Object.keys(ANCHOR_FOR)) if (TIERS_FOR[id]) throw new Error(`--anchor-for and --tiers-for both set ${id}'s ladder; give one`);
  if (IN0_LEVEL != null || IN0_STAGE) throw new Error('--anchor-for with --in0-level / --in0-stage: both decide the anchor rung\'s input level; give one');
}
const s = +arg('--divisor', (0.001 * 800 / cmax).toPrecision(3));
cfg.ai_defines = { ...(cfg.ai_defines || {}), PRODUCTION_BUILDING_AUTONOMOUS_INVESTMENT_CONSTRUCTION_COST_DIVISOR_SCALING: s };
// --ai-defines K=V[,K=V...] (2026-09-05): further NAI defines merged into ai_defines — the investment-pool set of
//   canon4v-hai3 (BALANCE_FRAMEWORK §10.75) — so a book carrying them is regenerable by one command, not a hand edit.
const EXTRA_DEFINES = (() => { const v = arg('--ai-defines', ''); if (!v) return {}; const o = {}; for (const kv of v.split(',')) { const [k, x] = kv.split('='); if (!k || !Number.isFinite(+x)) throw new Error('--ai-defines K=V[,K=V]: bad entry ' + kv); o[k.trim()] = +x; } return o; })();
Object.assign(cfg.ai_defines, EXTRA_DEFINES);
cfg.company_target_gate = process.argv.includes('--company-gate');   // emit_companies opt-in; OFF by default (see its header)
cfg._ab = { A, B: IN_LADDER ? null : B, A_for: Object.keys(A_FOR).length ? A_FOR : null, tiers_for: Object.keys(TIERS_FOR).length ? TIERS_FOR : null, ai_base: AI_BASE, ai_steep: STEEP ? { industries: [...STEEP.inds], ratio: STEEP.ratio } : null, cost_divisor_scaling: s, company_target_gate: cfg.company_target_gate, base: BASE, generated: new Date().toISOString() };
cfg._ab.ai_defines_extra = Object.keys(EXTRA_DEFINES).length ? EXTRA_DEFINES : null;
cfg._ab.in0 = IN0; cfg._ab.in0_level = IN0_LEVEL; cfg._ab.in0_stage = IN0_STAGE; cfg._ab.in0_supplier = IN0_SUPPLIER; cfg._ab.in0_supplier_mode = IN0_SUPPLIER != null ? IN0_SUPPLIER_MODE : null; cfg._ab.downstream_weight = IN0_SUPPLIER != null ? DOWNSTREAM : null; cfg._ab.good_stage = IN0_STAGE ? STAGE : null; cfg._ab.industry_stage = IN0_STAGE ? IND_STAGE : null; cfg._ab.in0_per_industry = (IN0_LEVEL != null || IN0_STAGE) ? LEVELLED : null; cfg._ab.in0_only = IN0_ONLY; cfg._ab.cost_flat = COST_FLAT; cfg._ab.cost_ratio = COST_RATIO; cfg._ab.cost_ladder = COST_LADDER; cfg._ab.in_ladder = IN_LADDER; cfg._ab.ai_ladder = AI_LADDER; cfg._ab.bar_months = BAR_MONTHS;
// ⭐ the book records that it is era-keyed, and the command that made it — the era pass (2026-09-13) is what a
//   reader of an older book has to check for: a book without `keyed_by: 'era'` was keyed on the rung index
cfg._ab.in0_anchored = IN0_ANCHORED;
cfg._ab.down_step = DOWN_STEP;
cfg._ab.in1_pop = IN1_POP;
cfg._ab.in1_pop_industries = IN1_POP != null ? IN1_POP_INDUSTRIES : null;
cfg._ab.anchor_cost = ANCHOR_COST || null;
if (COST1 != null) cfg._ab.cost1 = COST1;
cfg._ab.anchor_for = Object.keys(ANCHOR_FOR).length ? ANCHOR_FOR : null;
if (IN_LOW) { for (const id of IN_LOW.industries) { const i = cfg.industries.find(x => x.id === id && !x.disabled); if (!i) throw new Error(`--in-low: unknown or disabled industry ${id}`);
  const o = ANCHOR_FOR && ANCHOR_FOR[id] != null ? +ANCHOR_FOR[id] : 0; if (!i.tiers.some(t => t.era <= o)) throw new Error(`--in-low ${id}: no rung at or below its anchor, so it would do nothing`); }
  cfg._ab.in_low = IN_LOW; }
if (IN0_FOR) { for (const id of Object.keys(IN0_FOR)) if (!cfg.industries.some(i => i.id === id && !i.disabled)) throw new Error(`--in0-for: unknown or disabled industry ${id}`); cfg._ab.in0_for = IN0_FOR; }
if (MIX_SCALE) {
  const used = new Set(cfg.industries.flatMap(i => (i.tiers || []).map(t => t.vanilla_pm)).filter(Boolean));
  for (const pm of Object.keys(MIX_SCALE)) if (!used.has(pm)) throw new Error(`--mix-scale ${pm}: no rung of this book stands on that vanilla method`);
  cfg._ab.mix_scale = MIX_SCALE;
}
if (DEPOSIT_SKIPPED.length) cfg._ab.deposits_skipped = DEPOSIT_SKIPPED;
cfg._ab.keyed_by = 'era'; cfg._ab.era_rule = '2026-09-13';
cfg._ab.command = 'node tools/make_ab_config.mjs ' + process.argv.slice(2).map(a => /[\s|"]/.test(a) ? JSON.stringify(a) : a).join(' ');
if (VARIANT) cfg._variant = { ...VARIANT, declared: new Date().toISOString().slice(0, 10), regenerate: cfg._ab.command };
else delete cfg._variant;
cfg._comment = `A/B LADDER (${SFX}) derived by tools/make_ab_config.mjs from ${BASE}, KEYED ON THE RUNG'S ERA (the era rule, 2026-09-13): a rung of era e has output = vanilla lowest-tier × ${A}^e, input value × ${IN0 !== 1 ? IN0 + (IN0_ONLY ? ' (era 0 only)' : '') + ' × ' : ''}${B}^e over the rung's own vanilla mix, building_cost = ${COST_FLAT ? 'the vanilla anchor, flat' : COST_LADDER ? `vanilla anchor × ${COST_LADDER.join('/')} by era` : `vanilla anchor × ${COST_RATIO ?? A}^e`}${COST1 != null ? ` × cost1 ${COST1}` : ''}, ai_value =${AI_LADDER ? AI_LADDER.join('/') + ' by era' : `${AI_BASE} × ${A}^e`}, cost-divisor scaling ${s}${STEEP ? `, ai_value ${AI_BASE} × ${STEEP.ratio}^e for ${[...STEEP.inds].join('/')}` : ''}${BAR_MONTHS != null ? `, research_events.industry_bar_months ${BAR_MONTHS}` : ''}. target_be restated as the drift guard.`;
writeFileSync(join(REPO, `config/mod_config.${SFX}.json`), JSON.stringify(cfg));
// the tree twin is the BASE's own (config/mod_config.X.json → config/tech_tree_options.X.json); a base with no twin of its own falls back to
// tier4's, which is what every book took before 2026-10-01 (all of them were built on config/mod_config.tier4.json, so nothing changes for them)
const TWIN_SRC = (() => { const m = /mod_config\.([^/\\]+)\.json$/.exec(BASE); const own = m ? join(REPO, `config/tech_tree_options.${m[1]}.json`) : null;
  return own && existsSync(own) ? own : join(REPO, 'config/tech_tree_options.tier4.json'); })();
writeFileSync(join(REPO, `config/tech_tree_options.${SFX}.json`), readFileSync(TWIN_SRC, 'utf8'));

console.log(`A/B LADDER ${SFX} — KEYED ON ERA: A=${A} B=${B} · era-0 inputs ×${IN0}${IN0_ONLY ? ' (era 0 only)' : ' (ladder anchored on it)'} · cost ${COST_FLAT ? 'FLAT (vanilla anchor every rung)' : COST_LADDER ? `anchor × ${COST_LADDER.join('/')} by era (--cost-ladder)` : COST_RATIO ? `anchor × ${COST_RATIO}^era (--cost-ratio)` : 'anchor × A^era'} · ai_value${AI_LADDER ? AI_LADDER.join('/') + ' by era' : AI_BASE + '×' + A + '^era'} · cost divisor scaling ${s} (top rung ${cmax} pts ÷${(1 + s * cmax).toFixed(2)}, 600-pt rung ÷${(1 + 600 * s).toFixed(2)}; vanilla 0.001 would give ÷${(1 + 0.001 * cmax).toFixed(1)})${BAR_MONTHS != null ? ` · industry bar ${BAR_MONTHS} months` : ''}`);
if (IN0_STAGE) { console.log('--in0-stage ' + IN0_STAGE.join(' / ') + ' (raw / stage 1 / stage 2), dye+silk+electricity RAW by ruling');
  console.log('  good stages: ' + Object.entries(STAGE).sort((a, b) => b[1] - a[1]).map(([g, v]) => g + ' ' + v.toFixed(2)).join(' · '));
  if (IN0_SUPPLIER != null) console.log('  --in0-supplier ' + IN0_SUPPLIER + ' (' + IN0_SUPPLIER_MODE + '): w(own output) -> ' + Object.entries(DOWNSTREAM).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).map(([i, v]) => i + ' ' + v.toFixed(2)).join(' · '));
  console.log('  industry input stage -> lift: ' + Object.entries(IND_STAGE).sort((a, b) => effStage(b[0]) - effStage(a[0])).map(([i, v]) => i + ' ' + v.toFixed(2) + (IN0_SUPPLIER != null ? '+' + (IN0_SUPPLIER * (DOWNSTREAM[i] || 0)).toFixed(2) : '') + '->x' + LEVELLED[i]).join(' · ')); }
console.log('industry     era  output      inputs                                                            cost    ai_value  BE%   VA/wk   VA/worker  in-share');
for (const r of rows) console.log(`${r.ind.padEnd(12)} e${r.era}  ${String(r.out).padStart(7)}  ${Object.entries(r.inputs).map(([g, q]) => g + ' ' + q).join(', ').padEnd(62)} ${String(r.cost).padStart(6)}  ${String(r.aiv).padStart(7)}  ${String(r.be).padStart(3)}  ${r.va.toFixed(0).padStart(6)}  ${(r.va / r.emp).toFixed(3).padStart(8)}  ${r.share.toFixed(2)}`);
console.log(`wrote config/mod_config.${SFX}.json + config/tech_tree_options.${SFX}.json`);
