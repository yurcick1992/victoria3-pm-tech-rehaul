// save_state_summary.mjs — ONE MELTED GAMESTATE -> ONE SUMMARY JSON.  The state-of-process instrument.
//
//   node tools/testbed/save_state_summary.mjs <melt.txt|-> --out summary.json [--provenance p.json]
//   tools\vendor\rakaly\rakaly.exe melt --format vic3 --unknown-key stringify -c save.v3 | node ... - --out s.json
//
// ⭐⭐ WHY THIS EXISTS, AND THE PRINCIPLE IT INVERTS (ROADMAP step 3.5).
// For anything that is a *level* rather than an *event*, a melted savegame beats a log flood: it is
// complete, internally consistent, unaffected by the log ring, and carries things telemetry cannot reach
// at all (per-building SUBSIDY spend, technologies held, ownership, cash reserves).
// ⚠ But the repo's usual rule — "the summary is a CACHE, the raw log is the record" — is INVERTED here:
// the saves are reaped, so THIS FILE BECOMES THE RECORD.  Anything not captured at melt time is gone and
// the only remedy is re-running a campaign, which is a different world.  Hence:
//   · the schema is GENEROUS BY DEFAULT — everything cheap goes in, not just what today's question needs;
//   · anything deliberately NOT captured is named in NOT_CAPTURED below, as a decision rather than a gap;
//   · the last save of each run is kept permanently as the escape hatch.
//
// ⚠ SAVE_SUMMARY_VERSION is BUMP-NEVER-RENUMBER, like TELEMETRY_VERSION.  A summary that does not carry
// one is not comparable to anything.
//
// ⚠ THE MELT IS ~7x THE SAVE (57 MB -> 391 MB) AND EVERYTHING HERE STREAMS.  Measured 2026-08-11 on a
// 1935 gamestate: rakaly melt 2 s, this reader ~4 s, so the consumer is several times FASTER than a
// quarterly autosave producer (one save every 15-35 s of wall clock).  The queue drains; the handover's
// feared 90 s melt was wrong by a factor of 45.
//
// ⭐ POP OBJECT COUNT (v2).  A pop object is a RECORD, not a number of people, and it is the natural scale
// parameter for how much work a tick is — the leading candidate for regressing engine speed on something
// better than the coarse "mod vs vanilla" factor (user, 2026-08-11).  Measured on a 1936 vanilla
// gamestate: 163 266 objects world-wide, RUS 13 123 · USA 11 983 · GBR 8 643.
//
// ⚠ **`workplace` IS ONE OF THE DIMENSIONS** (user, 2026-08-11: *"for an iron mine in Midlands and a coal
// mine in Midlands, there will be two English Protestant Labourer pops"*).  An earlier comment here said
// the opposite — that employment lived only on the building side — from a field census truncated at
// `head -16` of a sorted list, with `workplace` sitting at rank 17.  Measured properly: the field is on
// 70 % of records, and grouping by (state, culture, religion, profession) alone leaves **163 266 records
// in only 45 615 keys**, 55 % of them holding more than one.
// ⚠ But workplace does not close the gap either: the 5-tuple gives 132 599 distinct keys against 163 266
// records, and the largest single group — 170 Protestant laborer pops in one state — has NO workplace at
// all.  Non-employed pops split on something not yet identified.
// ⇒ So this counts RECORDS and claims nothing about the identity tuple.  That is the honest quantity and
// it is the one the regression wants anyway.
// ⚠ It is counted with a FOUR-CHARACTER TEST, not a regex — a record opener is `\t\t<digit>` — which is
// what keeps it affordable: ~1.9 s over the 7.2 M lines of the pop table, against ~4 s for everything
// else in this reader put together.
// ⚠⚠ AND IT IS WHY THE SCHEMA IS GENEROUS BY DEFAULT.  This field was added AFTER a batch had already
// reaped its saves, so runs 1-3 of 20260811_094048 have it at exactly ONE date each — their kept save —
// and can never have it anywhere else.  That is the inversion this file's header warns about, landing on
// the first question the schema did not anticipate.  When in doubt, capture it.
//
// ⚠ THE POP TABLE IS OTHERWISE NOT SCANNED (it is 8 M of the melt's 16 M lines).  Each country record
// already carries `pop_statistics.population_by_profession`, indexed by pop type.  That index is
// ALPHABETICAL over `common/pop_types/*.txt` — VERIFIED, not assumed: summed world-wide the two sources
// agree to 0.03 % on all 15 professions (see FINDINGS / the --verify-pops mode, which re-does the full
// labelled scan and prints the comparison).  The reader THROWS if the game ships a different number of
// pop types than the save's own count prefix, so a patch that adds one cannot silently shift every index.
import { createReadStream, writeFileSync, readFileSync, readdirSync, existsSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { join, basename, dirname } from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

// v2 (2026-08-11) adds POP OBJECT COUNTS.  v3, same day, splits them into TOTAL and NON-EMPTY — user
// ruling, so a later regression can ask which of the two actually predicts tick speed.
// v10 (2026-09-23): + TRADE. Per state `trade_capacity` / `trade_capacity_usage`; per country `trade` =
// { capacity, usage, goods: { <good>: { imp, exp } } } summed over its states from each state record's
// `trade.goods.<goods index>.value` (the TRADE CAPACITY spent on that good, signed + export / − import, which
// sums exactly to the state's usage); `world.trade_goods` the same summed world-wide; and
// `world.world_market_price` = { <good>: { last, mean52 } } from `market_manager.world_market.price_trend`.
// ⚠ That trend is a 52-slot RING BUFFER, one slot per WEEK (`index` = weeks since 1836.1.1), so the latest
// price is values[(index − 1) mod 52], NOT the last element — measured on two saves 13 weeks apart, where
// exactly slots 9..21 were rewritten in place. FINDINGS F159 §1. Both goods indices are POSITIONAL in
// common/goods/00_goods.txt and are resolved through GOODS, which is read from the game.
// v11 (2026-09-24): + TRADE POLICY. Per country `laws` (every ACTIVE law, from the top-level `laws.database`, whose
// records carry `law`, `country` (a country_manager id) and `active=yes`), `trade_policy` (the active law of
// lawgroup_trade_policy, the group read LIVE from common/laws) and `tariffs` = { import: {good: level}, export: {good: level} }
// from the country record's own `import_tariffs` / `export_tariffs` (goods index → `level=`, one of max_tariffs /
// high_tariffs / low_tariffs / no_tariffs_or_subventions / low_subventions / …; a good with no entry has no set level).
// Written for FINDINGS F161's open question: is it tariffs or trade capacity that keeps an importer's price ~×1.4 the
// world average? ⚠ A state's TRADE ADVANTAGE and its LOCAL goods prices are NOT persisted (searched, 2026-09-24).
// ⭐⭐ v12 (2026-09-30): ONE ENTRY PER COUNTRY RECORD — COUNTRIES SHARING A DEFINITION NO LONGER OVERWRITE EACH OTHER.
// A revolution creates a country with its parent's DEFINITION (the "Revolutionary Empire of Japan" is definition JAP): the
// rebel record carries `civil_war=yes` and no `is_main_tag`, the legitimate one `is_main_tag=yes` — and a revolt that ends
// in a separate country leaves a second record of the definition for good (a main + a non-main with no civil war, or two
// mains). Up to v11 `countries` was keyed by the definition alone, so whichever record came LATER in the save's slot order
// replaced the other — the main side as often as the other one. 1866.1.1 of run001_artisan6 in 20260930_181601: PRU and JAP
// read their REBELS' 3.6M / 8.9M people where the main sides hold 12.2M / 29.7M; vanilla n=16 seed 7 read a second, 2.4–4.5M
// Prussia as `countries.PRU` in every summary from 1871 to 1936. `world.gdp` / `world.population`, summed over that map,
// lost every dropped record (−2.5% of GDP, −45M people at that 1866 date). `world.buildings` was always complete (it sums
// over country ids), which is what lets a pre-v12 summary be CHECKED for a drop: Σ countries' levels falls short of the
// world's (tools/testbed/ledger/summary_drops.mjs). Now:
//   · the main-tag record keeps the plain TAG key; every other record sharing its definition is keyed TAG@<country id>. A
//     record alone on its definition keeps TAG whatever its flag. A group with two mains (or none) gives the plain TAG to its
//     most populous main (else record) and names the group on stderr — see the KEY block for why nobody-gets-it is worse;
//   · each entry carries `tag` (the definition — read it rather than parsing the key), `civil_war` (`civil_war=yes`) and
//     `last_civil_war_date` (the save's own field, verbatim; whether it marks a war's start or end is NOT verified);
//   · `world.gdp` / `world.population` sum over EVERY country record, not over the keyed map;
//   · every other reference to a country uses the same key — `overlord`, `states.<id>.country`, the `top_producers` rows —
//     and each state's TRADE is added to its OWN owner's entry (v10/v11 added a dropped side's trade capacity to the entry
//     that survived under its tag, so that entry's `trade` summed both sides).
// Readers: a key is opaque. `c.tag ?? key.split('@')[0]` is the definition in every version; a pool member is the plain
// TAG, i.e. the MAIN record — a rebel side, or a country a revolt left behind, is a country of its own. FINDINGS F186,
// landmine L38. ⚠ A pre-v12 summary cannot be repaired (its save is reaped); summary_drops.mjs says which ones are hit.
export const SAVE_SUMMARY_VERSION = 23;
// v23 (2026-12-18): THE FORMATIONS' TRAVEL PATHS READ ON GAME 1.15 (landmine L52). A move is counted by structure (a bare `{` at depth 6 of
//   `travel_progress`), its node read from `to_node=` or 1.15's `slava_token_25775=`, the path's length from `distance=` or 1.15's
//   `__unknown_0xd04=`. Every 1.15 summary before v23 reads 0 moving formations and 0 moves: its fleet-path fields are blind, not zero
//   (`wall_clusters.mjs`' "no listed bug observed" on such a run is not an observation). Still blind on 1.15: the two supply paths
//   (`full_supply_path` / `naval_supply_path` melt as `slava_token_25776` / `25779`, which is which not established), so `fs` / `ns` and
//   `supply_moves` read 0 there. Everything else as v22.
// v22 (2026-12-07): + THE ARMY AND THE NAVY BY UNIT TYPE (the build-health register, BALANCE_FRAMEWORK §10.145; FINDINGS F318 read the same
//   from kept saves). Per country `military` = { battalions, manpower, mobilised, units: { <combat unit type without its prefix>: n }, ships,
//   ship_hp, ship_classes: { <ship type without its prefix>: n } } (absent = no battalion and no ship); `world.military` the same world-wide +
//   `unowned_classes` (the ships of fleets with no owner — in 1936 about half of all ship records, nearly all supply ships in a pool — kept
//   out of every count, so `ships` is F318's "ships in fleets"). Battalions from `new_combat_unit_manager`; a ship's class from its `version` through `ship_templates_manager`, its owner
//   through its fleet's country. Everything else as v21.
// v21 (2026-11-29): + SUPPLY SHIPS (FINDINGS F315; the user: "Please track this explicitly"). Per country `supply_ships` = the country's
//   AVAILABLE pool (its own depth-3 `supply_ships=`, the ships "retained in a pool unless currently needed"; assigned ships leave it, so the
//   formations' assignments can exceed it; null when the save holds no such field) and `supply_ship_construction_level` (very_low / low / high;
//   null = the save holds none, the default level). Per country `formations` and `world.formations` + `supply_assigned_fleets` /
//   `supply_assigned_armies` (Σ the formations' own `supply_ships=`) and `fleets_without_supply` (fleets with none assigned). Everything
//   else as v20. Proven on 1936 saves against the reader of F315 (the configuration audit's scratchpad melt_supply.mjs), field for field.
// v20 (2026-11-08): the subject pacts read live from the game's common/subject_types (+ `protectorate`), so `overlord` now also names a
//   crown-land and a chartered-company overlord (F268: Hungary under Austria read as independent). Readers of `overlord` on v19 and earlier
//   miss those two kinds; nothing else changed.
// v19 (2026-10-18): + WAR GOALS AND TREATY PORTS (FINDINGS F243, the treaty-port desire probes). `world.war_goals` = { "<type>[:<article>]":
// { initial, added } } over every goal of the ACTIVE plays in `war_goal_manager.database` (initial = `initial_war_goal=yes`, the goal the play
// opened with); an enforced treaty article carries its article, so a 1.13 treaty-port demand is `enforce_treaty_article:treaty_port`.
// `world.treaty_port_goals` = [{ holder, target, initial }] for those demands (country keys), and `world.treaty_ports` = [{ giver, taker, state }]
// from `treaty_article_manager` (the treaty-port articles in force). A save holds only active plays: a snapshot. Everything else as v18.
// v18 (2026-10-10): + RESEARCH (the tech rework, BALANCE_FRAMEWORK §10.96: a research model needs the flows, not only the stock). Per country:
// `innovation` / `max_innovation` / `population_incorporated`, read from the AI's own snapshot `ai.database.<n>.spending_variables` (the country
// record carries none of them; the cap reproduces exactly as 50 + 150 × literacy, so it is a cross-check; ⚠ a SNAPSHOT from the AI's last update,
// not a weekly mean); `spreading` = `currently_spreading_technologies`, at most one per tree (none in a tree the country leads); `progress_unheld`
// = {tech: points} from `progressed_technologies` for technologies NOT held (the save also keeps stale entries for held ones, dropped here), the
// points of every source pooled (research, spread, journal-entry grants). Tech spread itself is in no save. Everything else byte-identical to v17.
// v17 (2026-10-09): + THE DAM SLOT CHECK (user-asked with the four-class dam book, dams on the engine's resource slots): the dam types
// `building_dam_*` join the per-state resource-capped buildings (`states.<id>.res`), and every QUEUED dam level is recorded per state
// as `states.<id>.dam_q = { <type>: { <builder country key>: n } }` (government and private queues together; the builder is the
// queue's owner) — so built + queued against the state region's slots, and who builds where, read per state per year
// (tools/testbed/ledger/dam_slots.mjs). Everything else byte-identical to v16.
// v16 (2026-10-06): + MILITARY FORMATIONS AND THEIR TRAVEL PATHS (user-asked, for the fleet-loop slowdowns — FINDINGS F218 §8: a fleet recalled for
// repairs can shuttle near its port for decades while the engine appends every leg to one travel path, and the tick cost grows with it; until v16
// nothing per-year recorded a fleet, so only a save that happened to be kept from inside an episode could confirm one). Per country `formations`
// {formations, fleets, armies, moving, recalled, recalled_moving, loops, moves, dist, dist_k2, max_moves, max_dist} (absent = none); and
// `world.formations` = the same world-wide + `by_bucket` (owner id mod 4 — the inferred sub-tick key) + `hist_moves` + `supply_moves` + `worst`,
// the ≤ 40 longest paths (15 by length, 15 by moves, every loop) with owner, recall flag, repair target, distinct nodes, the top-2 nodes' share
// of the moves and the ships. Collected for a LATER correlation with the per-tick log (tick_profile.mjs), not analysed by anything yet.
// v15 (2026-10-02): + per STATE `lab` {peas, unemp} — the workforce of its peasants and of its other pops with no workplace — and `res`
// {building type: [levels, staffing, profit]} for every resource-capped type (mines, logging, fishing, whaling, oil, rubber, farms, plantations,
// ranches, orchards, vineyards; subsistence left out). The user's rule for a VALID investment option (2026-10-02): free deposits or arable land in
// the state AND at least 25k peasants + unemployed there — per state, so a fringe, unpopulated state's free slots cannot pose as an opportunity.
// The caps themselves are static (common/map_data/state_regions) and are read by the analysis, not stored here.
// v14 (2026-10-01): + per country `ig_by_workplace` — IG members (and members × exp(wealth/5)) by the pops' workplace class, and `world.ig_order`
// (user: "tracking only" — does the Petite Bourgeoisie fall with the crafts and re-rise with the urban centres' shopkeepers? FINDINGS F192–F193).
// v13 (2026-10-01): + per country `interest_groups` {ig_def: {clout, ps, rad, loy}} — the IG clout the craft redesign is meant to move
// (the Petite Bourgeoisie; user-asked 2026-10-01). Absent in a pre-v13 summary; ledger/ig_clout.mjs back-fills from kept saves (clout_trend).
// v9 (2026-09-20): + THE BUILDING'S OWN LEDGER per building type per country — goods_sales and goods_cost (revenue and inputs at MARKET prices, so no price-multiplier repair is needed) and salary_w = sum(salary_rate x staffing) (the building's OWN wage rate, not the country's base_wage) and taxes. Wages are then EXACT: goods_sales - goods_cost - profit, verified against the game's own building panel to 0.38%. FINDINGS F152 section 9; it retires the inference F150/F152 needed.
// v7 (2026-08-21): + OWNERSHIP — per-building-type `company_levels` (levels held through an `identity={building=}` owner whose own type is building_company_* OR building_regional_company_*), the `companies` register (type, prosperity, charters, regional HQs, resolved to a country via the HQ building), and `ownership_levels` (host-side levels by owner class: state/foreign_country/financial_district/manor_house/company/company_regional/other_building). ROADMAP step 5a: per-year company data cannot be back-filled, and the long vanilla batch is its baseline. Absent field = zero WITHIN v7+; pre-v7 summaries simply cannot answer it.
// v6 (2026-08-18): + per-building-type VALUE ADDED (va_out/va_in), PRICED at base cost, so a tiered-sector GDP is derivable (F74)
// v5 (2026-08-16): + per-country construction-queue composition (government/private: n, left, speed, by_type)

// What we knowingly leave out, and why.  Read this before concluding the summary "lost" something.
const NOT_CAPTURED = {
  market_order_book: 'NOT PERSISTED IN A SAVE AT ALL — the market database holds only `owner`. Buy/sell orders stay on log telemetry, permanently.',
  per_state_goods_flows: 'aggregated to COUNTRY and to BUILDING TYPE here. The per-STATE table is ~23k rows per save and is only needed by the pop-need work, which runs off `melted_building_goods.mjs` against a kept save.',
  pop_need_purchase_weights: 'per (state, culture, need, good) — tens of thousands of rows. `melted_pop_need_weights.mjs` reads it from a kept save.',
  cultures_and_obsessions: '`melted_cultures.mjs` reads it from a kept save; runtime state, but not per-quarter interesting.',
  technology_acquisition_DATES: 'a save shows what is HELD, never when it arrived. Stays on telemetry (`tech_log`) — the two are complementary, not redundant.',
  formation_paths_in_full: 'v16 keeps per-formation PATH STATISTICS (moves, length, distinct nodes, top-2 node share) for the ≤ 40 worst paths and sums for the rest; the node sequences themselves (13 lines a move, 59k lines for one 4,556-move loop) are not kept. fleet_loops.mjs reads them from a kept save.',
  trade_advantage_and_local_prices:'NOT PERSISTED — a state\'s trade advantage (which sets its import/export price off the world price) and its local goods prices are nowhere in a 1.13.11 save (searched 2026-09-24). A rung\'s realised price is goods_sales ÷ va_out per building type instead.',
};

const args = process.argv.slice(2);
const argOf = (n, d) => { const i = args.indexOf(n); return i >= 0 && args[i + 1] ? args[i + 1] : d; };
const SRC = args.filter(a => !a.startsWith('--'))[0];
const OUT = argOf('--out', '');
const GAME = argOf('--game', process.env.VIC3_GAME || 'C:/Program Files (x86)/Steam/steamapps/common/Victoria 3/game');
// ⭐ THE SAVE'S GAME VERSION MUST BE THE GAME FOLDER'S (GAME_UPDATE_1_15 U08): goods, pop types and interest groups are keyed BY POSITION, and
//   game 1.15 inserted copper at goods index 27 — a 1.13.11 save read against 1.15's tables puts 26 goods one place off with no other error.
//   The folder's version: the launcher settings beside it (an install) or the SNAPSHOT.txt of a kept copy. Compared on major.minor.
const GAME_VERSION = (() => {
  try { const j = JSON.parse(readFileSync(join(GAME, '..', 'launcher', 'launcher-settings.json'), 'utf8')); if (j.rawVersion) return j.rawVersion; } catch {}
  try { const m = /game (\d+\.\d+(?:\.\d+)?)/.exec(readFileSync(join(GAME, '..', 'SNAPSHOT.txt'), 'utf8')); if (m) return m[1]; } catch {}
  return null;
})();
const majMin = v => (v || '').split('.').slice(0, 2).join('.');
let saveVersion = null;
const PROV = argOf('--provenance', '');          // extra JSON merged into .provenance
const VERIFY_POPS = args.includes('--verify-pops');
// --buildings (2026-12-03, F321 addendum 2): also write `bld_rows` (every building: id, type, state, levels, staffing, salary rate, ledger,
// active methods, goods in / out) and `state_wf` (each state's whole workforce, the denominator of its free-labour fraction). Off by
// default: the per-building table is ~20k rows a save, for the per-state readers that work from a kept save, never the harvest.
const BUILDINGS = args.includes('--buildings');
// ⭐ TOP PRODUCERS PER GOOD, IN EVERY SUMMARY — 20 by user ruling (2026-08-11), "at least top-10, or
// better, 20". It is already per-good and already written to every save's summary; this only widens the
// list. `local` goods (electricity, transportation, services) are kept rather than skipped: they cost
// nothing extra here because the table is built from building outputs aggregated to countries, and the
// awkwardness of `local` is a DEMAND-side property (§10.37), not a production one.
// ⚠ The 319 summaries already on disk were written at 15. Widening does not rewrite them, and cannot —
// their saves are reaped.
const TOPN = +argOf('--top', '20');
if (!SRC) { console.error('usage: save_state_summary.mjs <melt.txt|-> --out summary.json'); process.exit(1); }

const strip = s => s.replace(/^\uFEFF/, '');
// ---- reference tables read LIVE from the game, so a patch cannot leave this quietly wrong.
const GOODS = [];
// ⭐ AND THEIR BASE PRICES. A building's `input_goods`/`output_goods` `value=` is a QUANTITY IN UNITS,
// not money — melted_building_goods.mjs validated that reading against telemetry to ~8% mean. Value
// added is a MONETARY quantity (F45: GDP = 52 × (outputs − inputs) at market prices), so the units must
// be priced before they mean anything. Reading them at BASE price reproduces the save's own `gdp` field
// to 0.3% (F74), which is what makes va_* trustworthy.
// ⚠ BASE price, not realised: the market order book is not persisted in a save, so a realised price
// cannot be recovered. That is a stated approximation, and it is why va_* must not be quoted as the
// engine's own GDP to more than about a percent.
const GOODS_PRICE = {};
for (const f of readdirSync(join(GAME, 'common/goods')).filter(x => x.endsWith('.txt')).sort()) {
  const src = strip(readFileSync(join(GAME, 'common/goods', f), 'utf8'));
  let cur = null;
  for (const line of src.split(/\r?\n/)) {
    const l = line.replace(/#.*$/, '');
    let m;
    if ((m = /^([a-z][a-z_]*)\s*=\s*\{/.exec(l))) { cur = m[1]; GOODS.push(cur); }
    else if (cur && (m = /^\s*cost\s*=\s*([\d.]+)/.exec(l))) GOODS_PRICE[cur] = +m[1];
  }
}
if (Object.keys(GOODS_PRICE).length < GOODS.length * 0.9)
  throw new Error(`only ${Object.keys(GOODS_PRICE).length} of ${GOODS.length} goods carry a cost — the price key moved`);
const POP_TYPES = readdirSync(join(GAME, 'common/pop_types')).filter(x => x.endsWith('.txt')).sort()
  .map(x => x.replace(/\.txt$/, ''));
if (!GOODS.length || !POP_TYPES.length) throw new Error(`game reference tables empty — is --game right? (${GAME})`);
// v14: a pop's `interest_group_support_array` indexes the IG definitions in ALPHABETICAL FILE ORDER of common/interest_groups (FINDINGS F192)
const IG_ORDER = readdirSync(join(GAME, 'common/interest_groups')).filter(x => /^00_[a-z_]+\.txt$/.test(x)).sort().map(x => 'ig_' + x.slice(3, -4));
if (IG_ORDER.length !== 8) throw new Error(`interest group files read as [${IG_ORDER}] — expected 8; the pop IG-support index mapping is no longer safe`);
// v14: the workplace classes the IG membership is split by. LIGHT6 = the six light industries' vanilla keys: a craft rung in a craft book, the
// e0 rung in a four-rung book, the WHOLE industry in vanilla — a reader must know which book it reads.
const LIGHT6 = new Set(['building_food_industry', 'building_textile_mill', 'building_furniture_manufactory', 'building_glassworks', 'building_tooling_workshop', 'building_paper_mill']);
const WP_CLASS = ty => ty == null ? 'other' : LIGHT6.has(ty) ? 'light6' : ty === 'building_urban_center' ? 'urban_center' : ty === 'building_trade_center' ? 'trade_center'
  : /^building_(financial_district|manor_house|company_|regional_company_)/.test(ty) ? 'owner' : 'other';
// v11: law → law group, read live, so `trade_policy` follows the game's own grouping (six laws in 1.13.11)
const LAW_GROUP = {};
for (const f of readdirSync(join(GAME, 'common/laws')).filter(x => x.endsWith('.txt')).sort()) {
  let cur = null;
  for (const line of strip(readFileSync(join(GAME, 'common/laws', f), 'utf8')).split(/\r?\n/)) {
    const l = line.replace(/#.*$/, ''); let m;
    if ((m = /^([a-z][a-z_0-9]*)\s*=\s*\{/.exec(l))) cur = m[1];
    else if (cur && (m = /^\s*group\s*=\s*([a-z_0-9]+)/.exec(l))) LAW_GROUP[cur] = m[1];
  }
}
if (!Object.values(LAW_GROUP).includes('lawgroup_trade_policy')) throw new Error('no law of lawgroup_trade_policy found in common/laws — the group moved');

// ⭐ THE SUBJECT PACTS, READ LIVE (v20, 2026-11-08, F268): a save names a subject pact by its action, `subject_type_<x>` → action="<x>". The
//   hard-coded list missed `crown_land` (Hungary under Austria from 1836 in vanilla 1.15, read as independent until 1851) and `chartered_company`;
//   both exist on 1.13.11 too. `protectorate` stays: the saves still record it though no subject type of that name exists.
const SUBJECT = (() => {
  const dir = join(GAME, 'common/subject_types'); const out = new Set(['protectorate']);
  for (const f of readdirSync(dir).filter(x => x.endsWith('.txt'))) for (const m of readFileSync(join(dir, f), 'utf8').matchAll(/^subject_type_([a-z_]+)\s*=\s*\{/gm)) out.add(m[1]);
  if (out.size < 8) throw new Error(`common/subject_types gave only ${out.size - 1} subject types (${[...out].join(', ')}) - the folder moved or changed shape`);
  return out;
})();
const TREND_KEYS = new Map([['gdp', 'gdp'], ['prestige', 'prestige'], ['literacy', 'literacy'], ['avgsoltrend', 'avg_sol']]);
// Sections we actually walk.  Everything else is skipped in O(1) per line: a top-level section always
// closes with a `}` in COLUMN 0, so skipping never needs brace arithmetic.
const WANT = new Set(['country_manager', 'states', 'technology', 'pacts', 'building_manager', 'building_ownership_manager', 'companies', 'market_manager', 'laws', 'interest_groups',
                      'military_formation_manager', 'ship_manager', 'ai', 'war_goal_manager', 'treaty_article_manager',   // v16; ai v18; war goals + treaty articles v19
                      'new_combat_unit_manager', 'ship_templates_manager']);                                              // v22

// ---------------------------------------------------------------- collectors
let saveDate = '';
let gameRules = null;
const stateCountry = new Map(), stateRegion = new Map();
const stateInfra = new Map(), stateInfraUse = new Map();   // v8: state id -> float
const C = new Map();                       // country id -> record
const techByCountry = new Map();           // country id -> {acquired:[], researching, progressed:n}
const overlord = new Map(), ownMarket = new Set();
const bldByCountry = new Map();            // "cid|building" -> {n,levels,subsidised,subsidised_levels,profit,cash,staffing}
const goodsOut = new Map(), goodsIn = new Map();   // "cid|good" -> qty
const prestigeOut = new Map();                     // "cid|good" -> prestige qty of the output flow (v8)
const bldState = new Map();                // building id -> state id      (for the ownership pass)
const bldType = new Map();                 // building id -> type          (for the COMPANY passes, v7)
const ownedAbroad = new Map(), foreignOwned = new Map();  // cid -> levels
// v7: EVERY ownership record, resolution DEFERRED to the end — the roadmap's own warning: the owner's
// type is a new lookup, and silently attributing to "(unknown)" at read time is the failure mode.
// ⚠ A building-identity owner is USUALLY NOT A COMPANY (financial districts are ~17.4k such records in
// the canon melt, manor houses ~6.2k, companies ~4.8k) — the owner's TYPE decides, at the end.
// ⚠ COMPANY-HELD INCLUDES REGIONAL HQs: a company owns through its main HQ (`building_company_*`) AND
// its charter regional HQs (`building_regional_company_*`) — measured on the canon-n7 1936 endpoint:
// 40,466 + 5,190 levels. The pre-v7 deep-dive tool counted the main HQ alone (F77.1's shipped shares
// are on that narrower basis); both instruments now use the two-prefix definition.
const bldOwnRecs = [];                     // {ownerCountry|null, owner: building id|null, building: building id, levels}
const companyRecs = [];                    // {type, hq: building id, prosperity, prosperous, charters, regional_hqs}
let popTypeCountSeen = 0;

const add = (m, k, v) => m.set(k, (m.get(k) || 0) + v);

// ⭐ A `.v3` IS ACCEPTED DIRECTLY AND MELTED IN-PROCESS, STREAMING.  This is the roadmap's "stream the
// melt" win, and it is what makes a worker pool trivial: one `node save_state_summary.mjs <save.v3>` per
// save, no shell pipe to arrange, and the 391 MB plaintext intermediate never touches disk (a quarterly
// century would otherwise write ~150 GB through it for nothing).
let rakalyDone = Promise.resolve();
// ⭐ A MELT THAT STOPS IN A TRAILING SECTION THIS READER NEVER READS (GAME_UPDATE_1_15 U07): rakaly 0.8.19 compiles 1.13's tokens and stops on
//   1.15 saves with a bare token error (`0d04`) inside `state_has_building_group_levels`, the save's LAST section — after pops, countries,
//   states, markets, buildings and companies, which all melt. That one case is accepted, and only when every section in WANT and `pops` was
//   read; any other non-zero exit (a save truncated by a crash stops somewhere earlier) still throws. The summary records it in provenance.
const MELT_TAIL_TOLERATED = new Set(['state_has_building_group_levels']);
let meltTailErr = null, lastTop = null; const seenTop = new Set();
function meltStream(savePath) {
  const here = dirname(fileURLToPath(import.meta.url));
  const rak = argOf('--rakaly', join(here, '..', 'vendor', 'rakaly', 'rakaly.exe'));
  if (!existsSync(rak)) throw new Error(`rakaly not found at ${rak} — see TESTBED_METRICS §7`);
  const p = spawn(rak, ['melt', '--format', 'vic3', '--unknown-key', 'stringify', '-c', savePath],
    { stdio: ['ignore', 'pipe', 'pipe'] });
  let err = '';
  p.stderr.on('data', d => { err += d; });
  // ⚠ A TRUNCATED SAVE MUST NOT PRODUCE A SUMMARY.  A CTD mid-autosave leaves a .v3 that exists, is
  // newest and has a plausible size; rakaly then fails part-way and the parse would still have "read"
  // a prefix.  So the melt's exit status is AWAITED before anything is written, and a non-zero exit
  // throws — the harvester must never reap a save whose summary is a partial read of it.
  rakalyDone = new Promise((res, rej) => {
    p.on('error', rej);
    p.on('close', code => code === 0 ? res() : /^[0-9a-f]{4}$/.test(err.trim()) ? (meltTailErr = `rakaly exited ${code} on ${basename(savePath)}: ${err.trim()}`, res())
      : rej(new Error(`rakaly exited ${code} on ${basename(savePath)}: ${err.trim().slice(0, 400)}`)));
  });
  p.stdout.setEncoding('utf8');
  return p.stdout;
}
const IS_SAVE = /\.v3$/i.test(SRC);
const rl = createInterface({
  input: SRC === '-' ? process.stdin : IS_SAVE ? meltStream(SRC) : createReadStream(SRC, { encoding: 'utf8' }),
  crlfDelay: Infinity,
});

// pop-object counting (v2/v3): accumulate by state, resolve to countries at the end — `pops` comes
// BEFORE `states` in the file, so the owner is not knowable at read time.
// ⭐ v3 keeps TOTAL and NON-EMPTY separately, per user ruling 2026-08-11, expressly so a future
// regression can ask which of them actually predicts tick speed.  They differ by about a fifth.
const popObjByState = new Map();          // state -> { n, live }
let popObjTotal = 0, popObjLive = 0, popCurState = -1, popCurPeople = 0;
// v14: IG MEMBERS BY WORKPLACE (user-asked 2026-10-01 — "tracking only": does the Petite Bourgeoisie fall with the crafts and re-rise with the
// urban centres' and trade centres' shopkeepers?). Per pop: its type, workforce, wealth, workplace (the building's FULL id) and its politically
// engaged IG members (`interest_group_support_array`, millions, FINDINGS F192), tallied by (state, workplace) and classed once the building
// table is read (it follows the pop table).
let popType = '', popWf = 0, popWealth = 0, popWp = -1, popSup = null, popSupNext = false;
const igByStateWp = new Map();             // `${state}|${wp}` -> { mem: [8], wm: [8], wf, shop }
// v15: the labour a state could hire from — peasants' workforce, and the workforce of its other pops with no workplace
const stateLab = new Map(); const stateWfAll = new Map(); const BROWS = [];                // state -> { peas, unemp }
// v15: per state, the resource-capped building types (their levels sit against the state region's static caps)
const RES_TYPE = k => !k.includes('subsistence') && /^building_dam_|_mine$|logging_camp|fishing_wharf|whaling_station|oil_rig|rubber_plantation|_farm$|_plantation$|_ranch$|orchards?$|vineyard$/.test(k);
const stateRes = new Map();                // state -> { type: [levels, staffing, profit] }
const stateDamQ = new Map();               // v17: state -> { dam type: { builder country id: queued levels } }
const closePop = () => {
  if (popCurState >= 0) {
    let e = popObjByState.get(popCurState);
    if (!e) popObjByState.set(popCurState, e = { n: 0, live: 0 });
    e.n++; if (popCurPeople) e.live++;
    if (popWf > 0) stateWfAll.set(popCurState, (stateWfAll.get(popCurState) || 0) + popWf);
    if (popWf > 0 && (popType === 'peasants' || popWp < 0)) {                                     // v15
      let l = stateLab.get(popCurState); if (!l) stateLab.set(popCurState, l = { peas: 0, unemp: 0 });
      if (popType === 'peasants') l.peas += popWf; else l.unemp += popWf;
    }
    if (popWf > 0 || popSup) {
      const k = `${popCurState}|${popWp}`;
      let g = igByStateWp.get(k);
      if (!g) igByStateWp.set(k, g = { mem: new Float64Array(8), wm: new Float64Array(8), wf: 0, shop: 0 });
      g.wf += popWf; if (popType === 'shopkeepers') g.shop += popWf;
      if (popSup) { const wt = Math.exp(popWealth / 5); for (let i = 0; i < 8; i++) { g.mem[i] += popSup[i]; g.wm[i] += popSup[i] * wt; } }
    }
  }
  popCurState = -1; popCurPeople = 0; popType = ''; popWf = 0; popWealth = 0; popWp = -1; popSup = null; popSupNext = false;
};

let mode = 'top', depth = 0;
// country_manager state
let cid = null, cur = null, path = [];       // path = block names by depth inside a country record
let budgetCat = null, budgetSide = null, trendKey = null, trendVals = null, trendIdx = null, inValues = false;
let qEl = null;                              // in-flight construction-queue element (v5)
// states
let sid = null;
// v10 trade: per-state capacity / usage / signed capacity per good, and the world-market price ring buffer
let inStTrade = false, stTradeGood = null;
const stateTradeCap = new Map(), stateTradeUse = new Map(), stateTradeGoods = new Map();
let wmIn = false, wmCh = null, wmIdx = null, wmNextVals = false;
const wmPrice = {};
const wmTake = vals => {
  if (wmCh === null || wmIdx === null || !vals.length) return;
  const g = GOODS[wmCh] ?? ('idx' + wmCh), n = vals.length;
  wmPrice[g] = { last: +vals[((wmIdx - 1) % n + n) % n].toFixed(3), mean52: +(vals.reduce((a, x) => a + x, 0) / n).toFixed(3) };
};
// v11 laws: country_manager id -> [active law keys]
const lawsByCountry = new Map(); let lawRec = null;
// technology
let tid = null, tcur = null, inAcq = false, inProg = false, inSpread = false, pTech = null;
// v18: the AI's snapshot (innovation, cap, incorporated population) per country id
const aiByCountry = new Map(); let aiSV = null;
// v19: war goals of the active plays, and the treaty-port articles in force
const wgRecs = []; let wg = null;
const tpRecs = []; let ta = null;
// pacts
let pFirst = null, pSecond = null, pAct = null, pT = false;
// buildings
let b = null, side = '', inGoods = false, curGood = null, inPrestige = false, inPms = false;
// ownership
let o = null, inIdent = false;
// companies (v7)
let co = null, coList = null;
// v13 — INTEREST GROUPS. One record per (country, IG definition) in `interest_groups.database`; the scalars sit at depth 3,
// the pop list and the trend blocks (clout_trend holds ~10 years weekly — read by ledger/ig_clout.mjs from a kept save) deeper.
const igRecs = [];                         // {country: country_manager id, def, clout, ps, rad, loy}
let ig = null;
// v16 — MILITARY FORMATIONS AND THEIR TRAVEL PATHS (the fleet-loop slowdowns, FINDINGS F218 §8). One record per formation in
// `military_formation_manager.database`: scalars at depth 3; `travel_progress={ path={ target_node … moves={ { to_node= … distance= cost= } … }
// cost= distance= } current_move= … total_distance_progress= }` — a move's `to_node` sits at depth 7, the PATH's own cost/distance at depth 5,
// the progress fields at depth 4. The two supply paths have the same shape and stay short (≤ 24 moves in a 1902 melt holding two 4,500-move
// loops), so only their move counts are kept. Ships (`ship_manager`, after the formations) give each fleet its ship count and hit points.
const fmRecs = [];                         // compact per-formation records, owner resolved at the end
let fm = null, fmBlk = null, fmNodes = null;
let sh = null;
const shipsByFleet = new Map();            // fleet formation id -> { n, hp, hpMin, names: first ship's name list }
// v22 — THE ARMY AND THE NAVY BY UNIT TYPE (the build-health register, BALANCE_FRAMEWORK §10.145; FINDINGS F318 read them from kept saves).
// A battalion is a record of `new_combat_unit_manager.database` (type, owner country, manpower, mobilisation); a ship's class is its `version`
// resolved through `ship_templates_manager` (a template's `versions={ … }` lists the version ids it owns, its `type` the class).
const unitsByCountry = new Map();          // country id -> { n, manpower, mobilised, types: { type: n } }
let cu = null;
const shipRecs = [];                       // [fleet id, version id, hit points] per ship
const shipClassOfVersion = new Map();      // version id -> ship type
let tpl = null, tplBlk = null;
const closeFm = () => {
  if (fmNodes && fmNodes.size) {
    const top = [...fmNodes.values()].sort((a, z) => z - a);
    fm.nodes = fmNodes.size; fm.top2 = (top[0] + (top[1] || 0)) / fm.moves;
  }
  fmRecs.push(fm); fm = null; fmBlk = null; fmNodes = null;
};

const numsOf = t => { const out = []; for (const m of t.matchAll(/-?\d+(?:\.\d+)?/g)) out.push(+m[0]); return out; };

for await (const line of rl) {
  // ⭐ THE GAME RULES ARE PART OF WHAT A RUN MEANS, and nothing captured them (user ruling 2026-08-12).
  // `pop_consolidation` above all: it is the player's own fidelity-versus-performance dial, it decides
  // how many POP RECORDS the world holds, and pop records — not people — are what the engine iterates.
  // A session that quietly ran on a different setting would be incomparable in exactly the way an
  // unnoticed patch is, and just as invisible.
  // ⚠ Every run before 2026-08-12 was guaranteed `moderate_consolidation` (the game's default); the two
  // sessions of that day were checked and are byte-identical across all fifteen rules.
  // ⚠ COST: the settings line sits at ~line 45 of the melt, nested inside the header block this reader
  // otherwise skips — so it cannot be caught in the `top` branch. Guarded on `gameRules === null`, which
  // is a single null comparison per line once it has been found, and this loop is hot (~7.2 M lines).
  if (gameRules === null && line.charCodeAt(0) === 9 && line.indexOf('"achievements_allowed"') > 0) {
    gameRules = (line.match(/"[a-z_]+"/g) || []).map(x => x.slice(1, -1));
  }
  if (saveVersion === null && line.charCodeAt(0) === 9 && line.startsWith('\tversion="')) {
    saveVersion = line.slice(10, line.indexOf('"', 10));
    if (GAME_VERSION && majMin(saveVersion) !== majMin(GAME_VERSION))
      throw new Error(`save is game ${saveVersion}, the tables are read from game ${GAME_VERSION} (${GAME}) — goods and pop types are keyed by position; pass --game (or VIC3_GAME) for the save's own version (GAME_UPDATE_1_15 U08)`);
  }
  if (mode === 'top') {
    if (line.charCodeAt(0) === 125) continue;                       // stray '}' — cannot happen at top
    if (!saveDate) { const d = /^date=(\d+\.\d+\.\d+)/.exec(line); if (d) { saveDate = d[1]; continue; } }
    const s = /^([a-z_]+)=\{$/.exec(line);
    if (!s) continue;
    lastTop = s[1]; seenTop.add(s[1]);
    if (s[1] === 'pops') { mode = 'pops'; continue; }
    if (WANT.has(s[1])) { mode = s[1]; depth = 1; }
    else mode = 'skip';
    continue;
  }
  if (mode === 'skip') { if (line.charCodeAt(0) === 125) mode = 'top'; continue; }
  // ⚠ FOUR CHARACTER COMPARISONS, NO REGEX AND NO trim().  This block sees ~7.2 M lines — half the melt —
  // so anything per-line that allocates would dominate the whole reader.  As written it costs ~1.9 s
  // against ~4 s for everything else.  A record opens with `\t\t<digit>`; `location=` is the only field
  // read, and only until it is found.
  if (mode === 'pops') {
    if (line.charCodeAt(0) === 125) { closePop(); mode = 'top'; continue; }
    const c0 = line.charCodeAt(0), c1 = line.charCodeAt(1), c2 = line.charCodeAt(2);
    // ⚠ THE TRAILING `{` IS LOAD-BEARING. The pop database also holds `<id>=none` — freed slots — and a
    // test that only checks "starts with two tabs and a digit" counts those as pops. Measured on a 1936
    // vanilla gamestate: 158 636 real records against 4 630 `=none` slots, so the loose test over-counted
    // by 2.9 % and reported an object that has no fields at all.
    if (c0 === 9 && c1 === 9 && c2 >= 48 && c2 <= 57 && line.charCodeAt(line.length - 1) === 123) {
      closePop(); popObjTotal++;
    } else if (c0 === 9 && c1 === 9 && c2 === 9) {
      // Only three initials can matter, so the string comparisons run on a small minority of lines.
      const c3 = line.charCodeAt(3);
      if (c3 === 108) { if (popCurState < 0 && line.startsWith('\t\t\tlocation=')) popCurState = +line.slice(12); }
      else if (c3 === 119) {
        if (line.startsWith('\t\t\tworkforce=')) { popWf = +line.slice(13); if (!popCurPeople && popWf > 0) { popCurPeople = 1; popObjLive++; } }
        else if (line.startsWith('\t\t\twealth=')) popWealth = +line.slice(10);                  // v14
        else if (line.startsWith('\t\t\tworkplace=')) popWp = +line.slice(13);                   // v14: the FULL building id
      }
      else if (c3 === 100) { if (!popCurPeople && line.startsWith('\t\t\tdependents=') && +line.slice(14) > 0) { popCurPeople = 1; popObjLive++; } }
      else if (c3 === 116) { if (line.startsWith('\t\t\ttype="')) popType = line.slice(9, -1); }   // v14
      else if (c3 === 9) {                                                                            // v14: 4+ tabs — only the IG support array
        if (popSupNext && line.charCodeAt(4) === 9) {
          popSupNext = false; popSup = new Float64Array(8);
          const parts = line.trim().split(' ');
          for (let i = 1; i < parts.length; i++) { const e = parts[i].indexOf('='); popSup[+parts[i].slice(0, e)] = +parts[i].slice(e + 1); }
        } else if (line.charCodeAt(4) === 105 && line === '\t\t\t\tinterest_group_support_array={') popSupNext = true;
      }
    }
    continue;
  }

  const t = line.trim();
  let opens = 0, closes = 0;
  for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); if (c === 123) opens++; else if (c === 125) closes++; }

  if (mode === 'country_manager') {
    const m = /^(\d+)=\{$/.exec(t);
    if (m && depth === 2) {
      cid = +m[1];
      cur = { id: cid, tag: null, market: null, government: null, country_type: null, capital: null,
              is_main_tag: false, civil_war: false, last_civil_war_date: null, last_bankruptcy_date: null,
              supply_ships: null, supply_ship_construction_level: null,                             // v21
              gdp: null, prestige: null, literacy: null, avg_sol: null,
              money: null, credit: null, investment_pool: null, base_wage: null, average_productivity: null,
              weekly_expenses: null, weekly_income: null,
              building_budget: { expense: null, income: null, expenses: {}, incomes: {} },
              subsidies: {}, subventions: {},
              strata: {}, professions: {}, workforce_by_profession: {},
              pop_stats: {}, tariffs: { import: {}, export: {} }, tariffGood: null,
              queues: { government: { n: 0, left: 0, speed: 0, by_type: {} }, private: { n: 0, left: 0, speed: 0, by_type: {} } } };
      C.set(cid, cur); path = []; budgetCat = budgetSide = trendKey = null; inValues = false; qEl = null;
    } else if (cur) {
      const blk = /^([a-z_]+)=\{$/.exec(t);
      if (blk) path[depth - 3] = blk[1];
      // --- depth-3 scalars: a country's OWN fields.  The depth guard is load-bearing (a nested `market=`
      //     anywhere inside the record would otherwise win — that bug once merged three markets into one).
      if (depth === 3) {
        let x;
        if ((x = /^definition="([A-Z_0-9]+)"$/.exec(t))) cur.tag ??= x[1];
        else if ((x = /^market=(\d+)$/.exec(t))) cur.market ??= +x[1];
        else if ((x = /^government="([a-z_]+)"$/.exec(t))) cur.government ??= x[1];
        else if ((x = /^country_type="?([a-z_]+)"?$/.exec(t))) cur.country_type ??= x[1];
        else if ((x = /^capital=(\d+)$/.exec(t))) cur.capital ??= +x[1];
        else if (t === 'is_main_tag=yes') cur.is_main_tag = true;
        else if (t === 'civil_war=yes') cur.civil_war = true;                                   // v12
        else if ((x = /^last_civil_war_date=([\d.]+)$/.exec(t))) cur.last_civil_war_date = x[1]; // v12
        else if ((x = /^last_bankruptcy_date=([\d.]+)$/.exec(t))) cur.last_bankruptcy_date = x[1];
        else if ((x = /^supply_ships=(\d+)$/.exec(t))) cur.supply_ships = +x[1];                                    // v21
        else if ((x = /^supply_ship_construction_level=([a-z_]+)$/.exec(t))) cur.supply_ship_construction_level = x[1]; // v21
      }
      const p0 = path[0];
      // --- trends: {sample_rate, count, channels={ 0={date,index,values={ ... }}}}.  The CURRENT value is
      //     slot (index − 1) mod n of the values array (the last slot until the ring wraps); one channel on all four of these.
      // ⚠ The commit must be tested against the depth AFTER this line's braces, not before it: the block's
      //   own closing brace is read at depth 4 and only then drops to 3, so a pre-update test never fires
      //   and every trend came back null.  `trendVals` is also reset on ENTRY, or prestige would inherit
      //   gdp's last number whenever a country happened to carry no prestige samples.
      // ⚠⚠ (2026-10-28) THE VALUES ARRAY IS A RING once it is full: a country alive since 1836 fills its 5,214 weekly slots by about
      //   1936.1.1, and from then on the channel's `index` keeps counting while new samples overwrite slot 0, 1, 2 … The CURRENT
      //   value is slot (index − 1) mod n, which equals the last slot only until the ring wraps. Reading the last slot froze every
      //   old country's GDP at its early-January-1936 value in any later save (the price-band probe, F257: the world read +6% where it
      //   was +25.5%). BUGS_AND_FIXES 2026-10-28.
      if (TREND_KEYS.has(p0)) {
        if (depth === 3 && blk) { trendKey = p0; trendVals = null; trendIdx = null; inValues = false; }
        let mi;
        if (t === 'values={') { inValues = true; trendVals = []; }
        else if (inValues) {
          if (t.startsWith('}')) inValues = false;
          else trendVals.push(...numsOf(t));
        }
        else if ((mi = /^index=(\d+)$/.exec(t))) trendIdx = +mi[1];
        if (trendKey && depth + opens - closes <= 3) {
          if (trendVals && trendVals.length) {
            const n = trendVals.length, k = trendIdx != null ? ((trendIdx - 1) % n + n) % n : n - 1;
            cur[TREND_KEYS.get(trendKey)] = trendVals[k];
          }
          trendKey = null; trendVals = null; trendIdx = null; inValues = false;
        }
      }
      if (p0 === 'budget') {
        let x;
        if (depth === 4) {
          if ((x = /^money=([\-\d.]+)$/.exec(t))) cur.money = +x[1];
          else if ((x = /^credit=([\-\d.]+)$/.exec(t))) cur.credit = +x[1];
          else if ((x = /^investment_pool=([\-\d.]+)$/.exec(t))) cur.investment_pool = +x[1];
          else if ((x = /^base_wage=([\-\d.]+)$/.exec(t))) cur.base_wage = +x[1];
          else if ((x = /^average_productivity=([\-\d.]+)$/.exec(t))) cur.average_productivity = +x[1];
        }
        if (path[1] === 'weekly_expenses' && /^[\d.\- ]+$/.test(t) && t) cur.weekly_expenses = numsOf(t);
        if (path[1] === 'weekly_income' && /^[\d.\- ]+$/.test(t) && t) cur.weekly_income = numsOf(t);
        if (path[1] === 'country_building_budget') {
          if (depth === 5) {
            if ((x = /^expense=([\-\d.]+)$/.exec(t))) cur.building_budget.expense = +x[1];
            else if ((x = /^income=([\-\d.]+)$/.exec(t))) cur.building_budget.income = +x[1];
          }
          if (path[2] === 'expenses' || path[2] === 'incomes') {
            budgetSide = path[2];
            if (depth === 6 && blk) budgetCat = blk[1];
            // ⭐ THE SUBSIDY LINE, ITEMISED BY BUILDING.  The handover expected this to need deriving from
            // a subsidised flag and a shortfall; the save books it directly, per building type, per country.
            const kv = /^(building_[a-z_0-9]+)=([\-\d.]+)$/.exec(t);
            if (kv && budgetCat) {
              const bag = cur.building_budget[budgetSide];
              (bag[budgetCat] ??= {})[kv[1]] = (bag[budgetCat][kv[1]] || 0) + +kv[2];
            }
          }
        }
      }
      // ⭐ THE CONSTRUCTION QUEUE, PER ELEMENT (v5, 2026-08-16 — the save persists what script cannot
      // see at all: each queued element's building type, target state, work left and current speed).
      // Elements are ANONYMOUS `{ … }` blocks holding a nested identity={ } — the element is closed by
      // ITS OWN depth, never by the first `}` (the identity block's close bit the standalone probe).
      if (p0 === 'government_queue' || p0 === 'private_queue') {
        const q = cur.queues[p0 === 'government_queue' ? 'government' : 'private'];
        if (!qEl && t === '{') qEl = { d: 1 };
        else if (qEl) {
          let x;
          if ((x = /^type="([a-z_0-9]+)"$/.exec(t))) qEl.type = x[1];
          else if ((x = /^construction_left=([\d.]+)$/.exec(t))) qEl.left = +x[1];
          else if ((x = /^construction_speed=([\d.]+)$/.exec(t))) qEl.speed = +x[1];
          else if (qEl.d === 1 && (x = /^state=(\d+)$/.exec(t))) qEl.state = +x[1];          // v17
          qEl.d += opens - closes;
          if (qEl.d <= 0) {
            if (qEl.type) {
              q.n++; q.left += qEl.left || 0; q.speed += qEl.speed || 0;
              const b = q.by_type[qEl.type] = q.by_type[qEl.type] || { n: 0, left: 0 };
              b.n++; b.left += qEl.left || 0;
              if (qEl.state != null && qEl.type.startsWith('building_dam_')) {                       // v17
                let sq = stateDamQ.get(qEl.state); if (!sq) stateDamQ.set(qEl.state, sq = {});
                const by = sq[qEl.type] ??= {}; by[cid] = (by[cid] || 0) + 1;
              }
            }
            qEl = null;
          }
        }
      }
      if (p0 === 'pop_statistics') {
        let x;
        if ((x = /^(population_[a-z_]+|total_wealth|military_political_strength)=([\-\d.]+)$/.exec(t)) && depth === 4)
          cur.pop_stats[x[1]] = +x[2];
        if (path[1] === 'population_by_strata' && /\d+=/.test(t)) {
          const n = numsOf(t); // leading count then k=v pairs
          for (const mm of t.matchAll(/(\d+)=([\d.]+)/g)) cur.strata[['lower', 'middle', 'upper'][+mm[1]] ?? mm[1]] = +mm[2];
          void n;
        }
        if ((path[1] === 'population_by_profession' || path[1] === 'population_workforce_by_profession') && /\d+=/.test(t)) {
          const cnt = +(/^(\d+)\s/.exec(t)?.[1] ?? 0);
          if (cnt) popTypeCountSeen = Math.max(popTypeCountSeen, cnt);
          const dst = path[1] === 'population_by_profession' ? cur.professions : cur.workforce_by_profession;
          for (const mm of t.matchAll(/(\d+)=([\d.]+)/g)) {
            const name = POP_TYPES[+mm[1]] ?? ('idx' + mm[1]);
            dst[name] = (dst[name] || 0) + +mm[2];
          }
        }
      }
      // v11: per-good tariff levels — `import_tariffs={ <goods index>={ level=… previous=… last_change=… } … }`
      if (p0 === 'import_tariffs' || p0 === 'export_tariffs') {
        let x;
        if (depth === 4 && (x = /^(\d+)=\{$/.exec(t))) cur.tariffGood = GOODS[+x[1]] ?? ('idx' + x[1]);
        else if (depth === 5 && cur.tariffGood && (x = /^level=([a-z_]+)$/.exec(t)))
          cur.tariffs[p0 === 'import_tariffs' ? 'import' : 'export'][cur.tariffGood] = x[1];
      }
    }
    depth += opens - closes;
    if (depth <= 1 && closes) { /* left a country record */ }
    if (depth <= 0) { mode = 'top'; cid = null; cur = null; }
    continue;
  }
  // v11: laws={ database={ <n>={ law="law_x" country=<country_manager id> active=yes … } } } — only ACTIVE laws are kept
  if (mode === 'laws') {
    if (depth === 2 && /^\d+=\{$/.test(t)) lawRec = {};
    else if (lawRec && depth === 3) {
      let x;
      if ((x = /^law="([a-z_0-9]+)"$/.exec(t))) lawRec.law = x[1];
      else if ((x = /^country=(\d+)$/.exec(t))) lawRec.country = +x[1];
      else if (t === 'active=yes') lawRec.active = true;
    }
    depth += opens - closes;
    if (lawRec && depth <= 2) {
      if (lawRec.active && lawRec.law && lawRec.country != null) {
        if (!lawsByCountry.has(lawRec.country)) lawsByCountry.set(lawRec.country, []);
        lawsByCountry.get(lawRec.country).push(lawRec.law);
      }
      lawRec = null;
    }
    if (depth <= 0) mode = 'top';
    continue;
  }

  if (mode === 'states') {
    const m = /^(\d+)=\{$/.exec(t);
    if (m && depth === 2) sid = +m[1];
    else if (sid !== null && depth === 3) {
      let x;
      if ((x = /^country=(\d+)$/.exec(t))) stateCountry.set(sid, +x[1]);
      else if ((x = /^region="([A-Z_0-9]+)"$/.exec(t))) stateRegion.set(sid, x[1]);
      else if ((x = /^infrastructure=([\-\d.]+)$/.exec(t))) stateInfra.set(sid, +x[1]);
      else if ((x = /^infrastructure_usage=([\-\d.]+)$/.exec(t))) stateInfraUse.set(sid, +x[1]);
      else if ((x = /^trade_capacity=([\-\d.]+)$/.exec(t))) stateTradeCap.set(sid, +x[1]);
      else if ((x = /^trade_capacity_usage=([\-\d.]+)$/.exec(t))) stateTradeUse.set(sid, +x[1]);
      else if (t === 'trade={') { inStTrade = true; stTradeGood = null; }
    } else if (inStTrade && sid !== null) {
      // trade={ goods={ <goods index>={ value=<signed capacity> prestige_goods={ … } } } }
      let x;
      if (depth === 5 && (x = /^(\d+)=\{$/.exec(t))) stTradeGood = GOODS[+x[1]] ?? ('idx' + x[1]);
      else if (depth === 6 && stTradeGood && (x = /^value=(-?[\d.]+)$/.exec(t))) {
        const g = stateTradeGoods.get(sid) || {}; g[stTradeGood] = (g[stTradeGood] || 0) + +x[1]; stateTradeGoods.set(sid, g);
      }
    }
    depth += opens - closes;
    if (inStTrade && depth <= 3) inStTrade = false;
    if (depth <= 0) { mode = 'top'; sid = null; }
    continue;
  }

  if (mode === 'market_manager') {
    // v10: world_market.price_trend.channels.<goods index> = { date index values={ 52 weekly slots } } — a RING
    // BUFFER, the latest slot at (index − 1) mod 52 (see the version note at the top).
    if (depth === 1 && t === 'world_market={') wmIn = true;
    else if (wmIn) {
      let x;
      if (depth === 4 && (x = /^(\d+)=\{$/.exec(t))) { wmCh = +x[1]; wmIdx = null; wmNextVals = false; }
      else if (depth === 5 && wmCh !== null && (x = /^index=(\d+)$/.exec(t))) wmIdx = +x[1];
      else if (depth === 5 && t.startsWith('values={')) {
        const rest = t.slice(8).replace('}', ' ');
        if (/\d/.test(rest)) wmTake(numsOf(rest)); else wmNextVals = true;
      } else if (wmNextVals && depth === 6) { wmNextVals = false; wmTake(numsOf(t)); }
    }
    depth += opens - closes;
    if (wmIn && depth <= 1) wmIn = false;
    if (depth <= 0) mode = 'top';
    continue;
  }

  if (mode === 'technology') {
    const m = /^(\d+)=\{$/.exec(t);
    if (m && depth === 2) { tid = +m[1]; tcur = { country: null, acquired: [], researching: null, in_progress: 0, progress: {}, spreading: [] }; inAcq = inProg = inSpread = false; pTech = null; }
    else if (tcur) {
      let x;
      if ((x = /^country=(\d+)$/.exec(t))) tcur.country = +x[1];
      else if ((x = /^research_technology="([a-z_0-9\-]+)"$/.exec(t))) tcur.researching = x[1];
      else if (t === 'acquired_technologies={') inAcq = true;
      else if (t === 'progressed_technologies={') inProg = true;
      else if (t.startsWith('currently_spreading_technologies={')) {   // v18 — names inline or on the following line(s)
        for (const q of t.matchAll(/"([a-z_0-9\-]+)"/g)) tcur.spreading.push(q[1]);
        inSpread = !t.endsWith('}');
      } else if (inSpread) {
        for (const q of t.matchAll(/"([a-z_0-9\-]+)"/g)) tcur.spreading.push(q[1]);
        if (t.endsWith('}')) inSpread = false;
      }
      else if (inAcq) {
        if (t.startsWith('}')) inAcq = false;
        else for (const q of t.matchAll(/"([a-z_0-9\-]+)"/g)) tcur.acquired.push(q[1]);
      } else if (inProg) {
        if (t === '}' && depth === 3) inProg = false;
        else if ((x = /^technology="([a-z_0-9\-]+)"$/.exec(t))) { tcur.in_progress++; pTech = x[1]; }
        else if (pTech && (x = /^progress=(-?[\d.]+)$/.exec(t))) { tcur.progress[pTech] = +x[1]; pTech = null; }
      }
    }
    depth += opens - closes;
    if (tcur && depth <= 2) { if (tcur.country != null) techByCountry.set(tcur.country, tcur); tcur = null; tid = null; }
    if (depth <= 0) { mode = 'top'; }
    continue;
  }

  if (mode === 'ai') {   // v18 — ai={ database={ <n>={ … spending_variables={ country= innovation= max_innovation= … } } } }
    if (depth === 3 && t === 'spending_variables={') aiSV = {};
    else if (aiSV && depth === 4) {
      const x = /^(country|innovation|max_innovation|population_incorporated)=(-?[\d.]+)$/.exec(t);
      if (x) aiSV[x[1]] = +x[2];
    }
    depth += opens - closes;
    if (aiSV && depth <= 3) { if (aiSV.country != null) aiByCountry.set(aiSV.country, aiSV); aiSV = null; }
    if (depth <= 0) mode = 'top';
    continue;
  }

  if (mode === 'pacts') {
    if (t === 'targets={') pT = true;
    else if (pT) {
      let x;
      if ((x = /^first=(\d+)$/.exec(t))) pFirst = +x[1];
      if ((x = /^second=(\d+)$/.exec(t))) pSecond = +x[1];
      if (t === '}') pT = false;
    }
    const a = /^action="([a-z_]+)"$/.exec(t); if (a) pAct = a[1];
    if (t === '}' && depth === 3) {
      if (SUBJECT.has(pAct) && pFirst !== null && pSecond !== null) overlord.set(pSecond, pFirst);
      if (pAct === 'grant_own_market' && pSecond !== null) ownMarket.add(pSecond);
      pFirst = pSecond = pAct = null;
    }
    depth += opens - closes; if (depth <= 0) mode = 'top';
    continue;
  }

  if (mode === 'building_manager') {
    const m = /^(\d+)=\{$/.exec(t);
    if (m && depth === 2) { b = { id: +m[1], type: null, state: null, levels: 0, subsidized: false, cash: 0, profit: 0, staffing: 0, out: [], in: [], pms: [], pout: [] }; side = ''; inGoods = false; inPms = false; }
    else if (b) {
      let x;
      if ((x = /^building="([a-z_0-9]+)"$/.exec(t))) b.type = x[1];
      else if ((x = /^state=(\d+)$/.exec(t))) b.state = +x[1];
      else if ((x = /^levels=(\d+)$/.exec(t))) b.levels = +x[1];
      else if (t === 'subsidized=yes') b.subsidized = true;
      else if ((x = /^cash_reserves=([\-\d.]+)$/.exec(t))) b.cash = +x[1];
      else if ((x = /^profit_after_reserves=([\-\d.]+)$/.exec(t))) b.profit = +x[1];
      else if ((x = /^staffing=([\-\d.]+)$/.exec(t))) b.staffing = +x[1];
      // v9 — the building's OWN ledger, which we had been inferring (F152 §9).
      else if ((x = /^goods_sales=([\-\d.]+)$/.exec(t))) b.sales = +x[1];
      else if ((x = /^goods_cost=([\-\d.]+)$/.exec(t))) b.cost = +x[1];
      else if ((x = /^salary_rate=([\-\d.]+)$/.exec(t))) b.rate = +x[1];
      else if ((x = /^income_taxes=([\-\d.]+)$/.exec(t))) b.tax = +x[1];
      else if (t === 'input_goods={') side = 'in';
      else if (t === 'output_goods={') side = 'out';
      else if (t === 'goods={' && side) inGoods = true;
      else if (inGoods) {
        const gm = /^(\d+)=\{$/.exec(t);
        if (gm) { curGood = GOODS[+gm[1]] ?? ('idx' + gm[1]); inPrestige = false; }
        else if (t === 'prestige_goods={') inPrestige = true;
        else if (inPrestige) {
          // v8: the tuple is per-prestige-variant quantities of this flow; its SUM is the prestige
          // quantity — the reading melted_building_goods.mjs validated. Output side only, matching it.
          if (t === '}') inPrestige = false;
          else if (side === 'out' && curGood && /^[\d.\- ]+$/.test(t)) {
            const v = t.split(/\s+/).reduce((a, y) => a + (+y || 0), 0);
            if (v) b.pout.push([curGood, v]);
          }
        }
        else { const vm = /^value=([\-\d.]+)$/.exec(t); if (vm && curGood) b[side].push([curGood, +vm[1]]); }
      }
      // v8: the ACTIVE PM list — always a multiline block of quoted keys (15,201/15,201 records on a
      // 1936 vanilla melt). It follows the goods blocks, so `inGoods` is already false here.
      else if (t === 'production_methods={') inPms = true;
      else if (inPms) {
        if (t.startsWith('}')) inPms = false;
        else for (const q of t.matchAll(/"([a-z_0-9\-]+)"/g)) b.pms.push(q[1]);
      }
    }
    const nd = depth + opens - closes;
    if (side && nd <= 3) { side = ''; inGoods = false; curGood = null; inPrestige = false; }
    if (b && nd <= 2) {                                   // record closed — attribute it
      if (b.type && b.state !== null) {
        if (BUILDINGS) BROWS.push({ id: b.id, type: b.type, state: b.state, levels: b.levels, staffing: b.staffing, rate: b.rate || 0, sales: b.sales || 0, cost: b.cost || 0, profit: b.profit, pms: b.pms, in: b.in, out: b.out });
        bldState.set(b.id, b.state);
        bldType.set(b.id, b.type);
        if (RES_TYPE(b.type)) {                                                                  // v15: per state
          let sr = stateRes.get(b.state); if (!sr) stateRes.set(b.state, sr = {});
          const a = sr[b.type] ??= [0, 0, 0]; a[0] += b.levels; a[1] += b.staffing; a[2] += b.profit;
        }
        const ci = stateCountry.get(b.state);
        if (ci != null) {
          const k = ci + '|' + b.type;
          let r = bldByCountry.get(k);
          if (!r) bldByCountry.set(k, r = { n: 0, levels: 0, subsidised: 0, subsidised_levels: 0, profit: 0, cash: 0, staffing: 0, va_out: 0, va_in: 0, goods_sales: 0, goods_cost: 0, taxes: 0, salary_w: 0, pms: {} });
          r.n++; r.levels += b.levels; r.profit += b.profit; r.cash += b.cash; r.staffing += b.staffing;
          // ⭐⭐ v9: THE BUILDING'S OWN LEDGER — `goods_sales` and `goods_cost` are revenue and inputs at MARKET
          // prices, and `salary_rate` is the building's OWN wage rate. Until v9 the summary carried only the
          // base-priced `va_out`/`va_in` we compute ourselves, which is why F150 needed a price-multiplier repair
          // and F152 fitted two coefficients to guess a wage. With these three, the wage bill is exact:
          //     wages = goods_sales − goods_cost − profit        (verified against the game's own building panel,
          //                                                        East Anglia furniture, 1836.2.1, to 0.38%)
          // `salary_w` is Σ(rate × staffing) so a levels-weighted mean rate is salary_w ÷ staffing.
          r.goods_sales += b.sales || 0; r.goods_cost += b.cost || 0; r.taxes += b.tax || 0;
          r.salary_w += (b.rate || 0) * (b.staffing || 0);
          // VALUE ADDED per building TYPE. The melt stores goods as monetary `value=`, so no price lookup is
          // needed; GDP is 52 x (output - input) at market prices (F45). The per-COUNTRY per-GOOD rollup
          // below already consumed these; this keeps the same numbers split by building type, which is what
          // a tiered-sector GDP needs and what the ledger could not previously scope.
          for (const [g, v] of b.out) r.va_out += v * (GOODS_PRICE[g] || 0);
          for (const [g, v] of b.in)  r.va_in  += v * (GOODS_PRICE[g] || 0);
          // v8: active-PM adoption in LEVELS — each active PM (base and secondary alike) is credited the
          // building's whole level count, so within one PMG the per-PM values of a type sum to that
          // type's levels and adoption shares read directly. Do not sum ACROSS a type's PMGs.
          for (const pm of b.pms) r.pms[pm] = (r.pms[pm] || 0) + b.levels;
          for (const [g, v] of b.pout) add(prestigeOut, ci + '|' + g, v);
          if (b.subsidized) { r.subsidised++; r.subsidised_levels += b.levels; }
          for (const [g, v] of b.out) add(goodsOut, ci + '|' + g, v);
          for (const [g, v] of b.in) add(goodsIn, ci + '|' + g, v);
        }
      }
      b = null;
    }
    depth = nd; if (depth <= 0) mode = 'top';
    continue;
  }

  if (mode === 'building_ownership_manager') {
    const m = /^(\d+)=\{$/.exec(t);
    if (m && depth === 2) { o = { levels: 0, ownerCountry: null, ownerBld: null, building: null }; inIdent = false; }
    else if (o) {
      let x;
      if (t === 'identity={') inIdent = true;
      else if (inIdent) {
        if ((x = /^country=(\d+)$/.exec(t))) o.ownerCountry = +x[1];
        else if ((x = /^building=(\d+)$/.exec(t))) o.ownerBld = +x[1];   // v7: a BUILDING owns (company HQ / financial district / manor house)
        if (t === '}') inIdent = false;
      }
      else if ((x = /^levels=(\d+)$/.exec(t))) o.levels = +x[1];
      else if ((x = /^building=(\d+)$/.exec(t))) o.building = +x[1];
    }
    const nd = depth + opens - closes;
    if (o && nd <= 2) {
      if (o.ownerCountry != null && o.building != null) {
        const host = stateCountry.get(bldState.get(o.building));
        if (host != null && host !== o.ownerCountry) {
          add(ownedAbroad, o.ownerCountry, o.levels);
          add(foreignOwned, host, o.levels);
        }
      }
      if (o.building != null && (o.ownerCountry != null || o.ownerBld != null))
        bldOwnRecs.push({ ownerCountry: o.ownerCountry, owner: o.ownerBld, building: o.building, levels: o.levels });
      o = null;
    }
    depth = nd; if (depth <= 0) mode = 'top';
    continue;
  }

  // v7 — THE COMPANIES REGISTER. Small database (order 10^2 records by 1936); each record's scalars sit
  // at depth 3 and the bulk is trend blocks this reader skips by depth. A company carries no country tag
  // readable here (`country=` is a typed handle, not a country_manager id), so it is resolved at the end
  // through its HQ building -> state -> country, the same maps the ownership pass uses.
  if (mode === 'companies') {
    const m = /^(\d+)=\{$/.exec(t);
    if (m && depth === 2) { co = { type: null, hq: null, prosperity: null, prosperous: false, charters: 0, regional_hqs: 0 }; coList = null; }
    else if (co) {
      let x;
      if (coList) { if (t.startsWith('}')) coList = null; else co[coList] += numsOf(t).length; }
      else if (depth === 3) {
        if ((x = /^company_type="([a-z_0-9]+)"$/.exec(t))) co.type = x[1];
        else if ((x = /^building=(\d+)$/.exec(t))) co.hq = +x[1];
        else if ((x = /^prosperity=([\d.]+)$/.exec(t))) co.prosperity = +x[1];
        else if (t === 'prosperous=yes') co.prosperous = true;
        else if (t === 'company_charters={') coList = 'charters';
        else if (t === 'regional_hqs={') coList = 'regional_hqs';
      }
    }
    const nd = depth + opens - closes;
    if (co && nd <= 2) { if (co.type) companyRecs.push(co); co = null; coList = null; }
    depth = nd; if (depth <= 0) mode = 'top';
    continue;
  }

  // v13 — INTEREST GROUPS (see igRecs). Only depth-3 scalars are read; everything deeper is skipped by depth.
  // v19 — WAR GOALS. A record at depth 2; type / holder / initial_war_goal at 3; the target's country at 4 (`target={ country= … }`);
  // an enforced article's name at 5 (`target={ options={ article= … } }`).
  if (mode === 'war_goal_manager') {
    if (depth === 2 && opens && /^\d+=\{$/.test(t)) wg = { t: null, art: null, init: false, holder: null, target: null };
    else if (wg && !opens) {
      let x;
      if (depth === 3) {
        if ((x = /^type="([a-z_]+)"$/.exec(t))) wg.t = x[1];
        else if (t === 'initial_war_goal=yes') wg.init = true;
        else if ((x = /^holder=(\d+)$/.exec(t))) wg.holder = +x[1];
      } else if (depth === 4 && (x = /^country=(\d+)$/.exec(t))) wg.target = +x[1];
      else if (depth === 5 && (x = /^article="([a-z_]+)"$/.exec(t))) wg.art = x[1];
    }
    const nd = depth + opens - closes;
    if (wg && nd <= 2) { if (wg.t) wgRecs.push(wg); wg = null; }
    depth = nd; if (depth <= 0) mode = 'top';
    continue;
  }
  // v19 — TREATY ARTICLES: only the treaty ports are kept. article / source_country (the giver) / target_country (the taker) at depth 3,
  // the ceded state at 5 (`inputs={ { state= … } }`).
  if (mode === 'treaty_article_manager') {
    if (depth === 2 && opens && /^\d+=\{$/.test(t)) ta = { art: null, src: null, tgt: null, state: null };
    else if (ta && !opens) {
      let x;
      if (depth === 3) {
        if ((x = /^article="([a-z_]+)"$/.exec(t))) ta.art = x[1];
        else if ((x = /^source_country=(\d+)$/.exec(t))) ta.src = +x[1];
        else if ((x = /^target_country=(\d+)$/.exec(t))) ta.tgt = +x[1];
      } else if (depth === 5 && (x = /^state=(\d+)$/.exec(t))) ta.state = +x[1];
    }
    const nd = depth + opens - closes;
    if (ta && nd <= 2) { if (ta.art === 'treaty_port') tpRecs.push(ta); ta = null; }
    depth = nd; if (depth <= 0) mode = 'top';
    continue;
  }

  if (mode === 'interest_groups') {
    if (depth === 2 && /^\d+=\{$/.test(t)) ig = { country: null, def: null, clout: 0, ps: 0, rad: 0, loy: 0 };
    else if (ig && depth === 3 && !opens) {
      let x;
      if ((x = /^country=(\d+)$/.exec(t))) ig.country = +x[1];
      else if ((x = /^definition="([a-z_0-9]+)"$/.exec(t))) ig.def = x[1];
      else if ((x = /^clout=([-\d.e]+)$/.exec(t))) ig.clout = +x[1];
      else if ((x = /^political_strength=([-\d.e]+)$/.exec(t))) ig.ps = +x[1];
      else if ((x = /^radicals_political_strength=([-\d.e]+)$/.exec(t))) ig.rad = +x[1];
      else if ((x = /^loyalists_political_strength=([-\d.e]+)$/.exec(t))) ig.loy = +x[1];
    }
    const nd = depth + opens - closes;
    if (ig && nd <= 2) { if (ig.def && ig.country != null) igRecs.push(ig); ig = null; }
    depth = nd; if (depth <= 0) mode = 'top';
    continue;
  }

  // v16 — FORMATIONS (see fmRecs). A loop's path is the bulk of this section (~13 lines a move, 59k lines for one 4,556-move loop), so the
  // per-line work inside a path is one depth test and one startsWith.
  if (mode === 'military_formation_manager') {
    if (depth === 2 && opens && /^\d+=\{$/.test(t)) {
      if (fm) closeFm();
      fm = { id: +t.slice(0, -2), country: null, type: null, created: null, recalled: false, loiter: null, mission: false,
             target: null, ttype: null, moves: 0, cur: null, dist: 0, cost: 0, prog: 0, fs: 0, ns: 0, nodes: 0, top2: null, supply: 0 };
      fmBlk = null; fmNodes = null;
    } else if (fm) {
      if (depth === 3) {
        if (opens) {
          fmBlk = t === 'travel_progress={' ? 'tp' : t === 'full_supply_path={' ? 'fs' : t === 'naval_supply_path={' ? 'ns' : t === 'target_location={' ? 'tl' : null;
          if (t.startsWith('naval_mission=')) fm.mission = true;
        } else {
          let x;
          if ((x = /^country=(\d+)$/.exec(t))) fm.country = +x[1];
          else if ((x = /^type=([a-z_]+)$/.exec(t))) fm.type = x[1];
          else if ((x = /^creation_date=([\d.]+)$/.exec(t))) fm.created = x[1];
          else if (t === 'is_recalled_for_repairs=yes') fm.recalled = true;
          else if ((x = /^loiter_reason=([a-z_]+)$/.exec(t))) fm.loiter = x[1];
          else if ((x = /^supply_ships=(\d+)$/.exec(t))) fm.supply = +x[1];                                         // v21
          else if (t.startsWith('naval_mission=')) fm.mission = true;
        }
      } else if (fmBlk === 'tp') {
        // v23 (landmine L52): a move is counted by STRUCTURE — a bare `{` at depth 6, the only opener at that depth inside a travel path —
        // because game 1.15 re-tokenised the move's keys and rakaly's 1.13 token table melts them as `slava_token_25775` (the node, 1.13's
        // `to_node`) and `__unknown_0xd04` (the distance). Counting by `to_node=` read 0 moves in every 1.15 save, with no warning.
        if (depth === 6 && opens && t === '{') fm.moves++;
        else if (depth === 7) {
          if (t.startsWith('to_node=') || t.startsWith('slava_token_25775=')) { const n = +t.slice(t.indexOf('=') + 1); (fmNodes ??= new Map()).set(n, (fmNodes.get(n) || 0) + 1); }
        } else if (depth === 5) {
          if (t.startsWith('distance=')) fm.dist = +t.slice(9);
          else if (t.startsWith('__unknown_0xd04=')) fm.dist = +t.slice(16);
          else if (t.startsWith('cost=')) fm.cost = +t.slice(5);
        } else if (depth === 4) {
          if (t.startsWith('current_move=')) fm.cur = +t.slice(13);
          else if (t.startsWith('total_distance_progress=')) fm.prog = +t.slice(24);
        }
      } else if (fmBlk === 'fs' || fmBlk === 'ns') {
        if (depth === 7 && t.startsWith('to_node=')) fm[fmBlk]++;
      } else if (fmBlk === 'tl' && depth === 4) {
        if (t.startsWith('identity=')) fm.target = +t.slice(9);
        else if (t.startsWith('type=')) fm.ttype = t.slice(5);
      }
    }
    const nd = depth + opens - closes;
    if (fm && nd <= 2) closeFm();
    depth = nd; if (depth <= 0) mode = 'top';
    continue;
  }

  // v16 — SHIPS: per fleet, the ship count, hit points and the first ship's name list (its `definition`, e.g. ship_names_historical_dutch_cruisers —
  // the only hint of the ship class a ship record carries).
  if (mode === 'ship_manager') {
    if (depth === 2 && opens && /^\d+=\{$/.test(t)) sh = { fleet: null, hp: null, name: null };
    else if (sh) {
      if (depth === 3 && !opens) {
        if (t.startsWith('fleet=')) sh.fleet = +t.slice(6);
        else if (t.startsWith('hit_points=')) sh.hp = +t.slice(11);
      } else if (depth === 5 && !sh.name && t.startsWith('definition="')) sh.name = t.slice(12, -1);
    }
    const nd = depth + opens - closes;
    if (sh && depth === 3 && !opens && t.startsWith('version=')) sh.version = +t.slice(8);                        // v22
    if (sh && nd <= 2) {
      if (sh.fleet != null) shipRecs.push([sh.fleet, sh.version ?? null, sh.hp ?? 0]);                             // v22
      if (sh.fleet != null) {
        const e = shipsByFleet.get(sh.fleet) ?? shipsByFleet.set(sh.fleet, { n: 0, hp: 0, hpMin: Infinity, names: sh.name }).get(sh.fleet);
        e.n++; if (sh.hp != null) { e.hp += sh.hp; e.hpMin = Math.min(e.hpMin, sh.hp); }
      }
      sh = null;
    }
    depth = nd; if (depth <= 0) mode = 'top';
    continue;
  }

  // v22 — BATTALIONS: one record per combat unit; `type`, `country`, `current_manpower`, `mobilization` at depth 3.
  if (mode === 'new_combat_unit_manager') {
    if (depth === 2 && opens && /^\d+=\{$/.test(t)) cu = { type: null, country: null, mp: 0, mob: false };
    else if (cu && depth === 3 && !opens) {
      if (t.startsWith('type="')) cu.type = t.slice(6, -1).replace(/^combat_unit_type_/, '');
      else if (t.startsWith('country=')) cu.country = +t.slice(8);
      else if (t.startsWith('current_manpower=')) cu.mp = +t.slice(17);
      else if (t.startsWith('mobilization=')) cu.mob = +t.slice(13) > 0;
    }
    const nd = depth + opens - closes;
    if (cu && nd <= 2) {
      if (cu.country != null && cu.type) {
        const u = unitsByCountry.get(cu.country) ?? unitsByCountry.set(cu.country, { n: 0, manpower: 0, mobilised: 0, types: {} }).get(cu.country);
        u.n++; u.manpower += cu.mp; if (cu.mob) u.mobilised++; u.types[cu.type] = (u.types[cu.type] || 0) + 1;
      }
      cu = null;
    }
    depth = nd; if (depth <= 0) mode = 'top';
    continue;
  }

  // v22 — SHIP TEMPLATES: version id -> ship class.
  if (mode === 'ship_templates_manager') {
    if (depth === 2 && opens && /^\d+=\{$/.test(t)) { tpl = { type: null, versions: [] }; tplBlk = null; }
    else if (tpl) {
      if (depth === 3 && opens) tplBlk = t === 'versions={' ? 'v' : null;
      else if (depth === 3 && t.startsWith('type="')) tpl.type = t.slice(6, -1).replace(/^ship_type_/, '');
      else if (depth === 4 && tplBlk === 'v') tpl.versions.push(...numsOf(t));
    }
    const nd = depth + opens - closes;
    if (tpl && nd <= 3) tplBlk = null;
    if (tpl && nd <= 2) { if (tpl.type) for (const v of tpl.versions) shipClassOfVersion.set(v, tpl.type); tpl = null; }
    depth = nd; if (depth <= 0) mode = 'top';
    continue;
  }
}

// ---------------------------------------------------------------- integrity gates (fail loud)
await rakalyDone;                       // a melt that failed must not yield a summary — see meltStream
if (meltTailErr) {
  const missing = [...WANT, 'pops'].filter(k => !seenTop.has(k));
  if (!MELT_TAIL_TOLERATED.has(lastTop) || missing.length)
    throw new Error(`${meltTailErr} — stopped in section '${lastTop}'${missing.length ? ', before ' + missing.join(', ') : ''}: not the tolerated trailing section, so the save may be truncated`);
  console.error(`note: ${meltTailErr} in the trailing section '${lastTop}', after every section this reader reads (GAME_UPDATE_1_15 U07) - summary kept`);
}
if (!gameRules) console.error('WARN: no game_rules settings line found in the header');
if (!saveDate) throw new Error('no top-level `date=` found — is this a melted vic3 gamestate?');
if (!C.size) throw new Error('no countries parsed — the save layout has moved');
// ⚠ A patch that adds or removes a pop type shifts EVERY profession index.  The save states its own
// count; if the game disagrees with it, stop rather than mislabel.
if (popTypeCountSeen && popTypeCountSeen !== POP_TYPES.length)
  throw new Error(`pop type count mismatch: save says ${popTypeCountSeen}, game/common/pop_types has ${POP_TYPES.length} (${POP_TYPES.join(',')}) — the profession index mapping is no longer safe`);

// ---------------------------------------------------------------- assemble
// ⭐⭐ v12: THE OUTPUT KEY OF EVERY COUNTRY RECORD, decided once, here, and used by EVERY reference below (the `countries`
// map, `overlord`, `states.<id>.country`, `top_producers`, the trade attribution). Keying by the definition alone let
// records sharing a definition overwrite each other — see the v12 note at the top. A definition held by one record keeps
// its TAG; held by several, the single `is_main_tag` record keeps it and the others become TAG@<country id>.
// ⚠ SHARING IS NOT ONLY A LIVE CIVIL WAR (census of the 23 saves re-summarised for FINDINGS F186): of 221 groups, 192 are
//   one main + a `civil_war` side, 20 a main + a non-main country with NO civil war — a revolt that ended in a separate
//   country, often for decades (vanilla n=16 seed 7: a second PRU, 2.4–4.5M people, beside the 16M main one from 1871 to
//   1936, and it held `countries.PRU` in every one of those summaries) — and 6 have TWO `is_main_tag` records.
// ⚠ TWO MAINS (or none): the MOST POPULOUS of the mains (else of all) keeps the plain TAG and the group is named on
//   stderr. A rule that gave nobody the plain TAG would make `countries.TAG` vanish, and a pool member reading it would
//   silently drop out of the pool — the failure lib_markets.mjs was written against. Population, not GDP, because a
//   decentralized remnant can hold people and no GDP.
const KEY = new Map();                     // country id -> key in `countries`
let splitRecords = 0;
{
  const byTag = new Map();
  for (const [id, c] of C) if (c.tag) (byTag.get(c.tag) ?? byTag.set(c.tag, []).get(c.tag)).push(id);
  const popOf = id => Object.values(C.get(id).professions).reduce((a, x) => a + x, 0);
  for (const [tag, ids] of byTag) {
    if (ids.length === 1) { KEY.set(ids[0], tag); continue; }
    const mains = ids.filter(id => C.get(id).is_main_tag);
    let plain = mains.length === 1 ? mains[0] : null;
    if (plain === null) {
      const cand = mains.length ? mains : ids;
      plain = cand.reduce((b, id) => (popOf(id) > popOf(b) || (popOf(id) === popOf(b) && id < b)) ? id : b);
      console.error(`WARN: definition ${tag} has ${ids.length} country records and ${mains.length} with is_main_tag — the most populous${mains.length ? ' main' : ''} (id ${plain}) keeps ${tag}, the rest ${tag}@<id>`);
    }
    for (const id of ids) {
      KEY.set(id, id === plain ? tag : `${tag}@${id}`);
      if (id !== plain) splitRecords++;
    }
  }
}
const keyOf = id => KEY.get(id) ?? null;
const untagged = [...C.values()].filter(c => !c.tag);
if (untagged.length) console.error(`WARN: ${untagged.length} country record(s) carry no definition — counted in world.gdp/population, absent from countries (ids ${untagged.map(c => c.id).join(',')})`);
// ⚠ MARKET MEMBERSHIP: a save gives every country its own `market` object and records no membership list,
// so grouping by the raw id splits a market that contains subjects.  We report BOTH the raw market id and
// the subject/overlord relation, and leave the merge to the reader — `melted_building_goods.mjs` measured
// the naive merge to be WORSE against telemetry, so this file must not bake one in.
// pop objects were tallied by STATE (the pop table precedes the state table); resolve to owners now.
// ⚠ A state with no owner contributes to the world total and to no country — reported, never dropped.
const popObjByCountry = new Map();
let popObjOrphan = 0, popObjOrphanLive = 0;
for (const [st, e] of popObjByState) {
  const ci = stateCountry.get(st);
  if (ci == null) { popObjOrphan += e.n; popObjOrphanLive += e.live; continue; }
  let r = popObjByCountry.get(ci);
  if (!r) popObjByCountry.set(ci, r = { n: 0, live: 0 });
  r.n += e.n; r.live += e.live;
}
// v14: IG members by workplace class, per owner country (a pop with no workplace is `unemployed` — peasants and dependants-only pops included)
const igWpByCountry = new Map();
let igWpUnclassed = 0;
for (const [k, g] of igByStateWp) {
  const bar = k.indexOf('|'), st = +k.slice(0, bar), wp = +k.slice(bar + 1);
  const ci = stateCountry.get(st); if (ci == null) continue;
  const ty = wp >= 0 ? bldType.get(wp) : null;
  if (wp >= 0 && ty == null) igWpUnclassed += g.wf;
  const cls = wp < 0 ? 'unemployed' : WP_CLASS(ty);
  const m = igWpByCountry.get(ci) ?? igWpByCountry.set(ci, {}).get(ci);
  const a = m[cls] ??= { mem: new Array(8).fill(0), wm: new Array(8).fill(0), wf: 0, shop: 0 };
  for (let i = 0; i < 8; i++) { a.mem[i] += g.mem[i]; a.wm[i] += g.wm[i]; }
  a.wf += g.wf; a.shop += g.shop;
}
for (const m of igWpByCountry.values()) for (const a of Object.values(m)) { a.mem = a.mem.map(v => +v.toFixed(5)); a.wm = a.wm.map(v => +v.toFixed(4)); a.wf = Math.round(a.wf); a.shop = Math.round(a.shop); }
if (igWpUnclassed) console.error(`WARN: ${Math.round(igWpUnclassed)} workforce in workplaces absent from the building table — classed 'other'`);

// v7 — OWNERSHIP, resolved now that every map is complete (parse order is not assumed).
// An ownership record whose identity is a BUILDING is company-held iff that owner building's own type
// is `building_company_*` / `building_regional_company_*` — financial districts and manor houses own
// through the same mechanism and are the majority, so the owner's TYPE is the whole filter. Attribution
// is to the HOST country (the owned building's state's owner), the same convention as `buildings`
// itself, so Δ(total) − Δ(company-held) is a like-for-like join. LEVELS, not buildings: a building's
// levels split across owners.
// The same walk classes EVERY record into the ownership-STRUCTURE rollup (who owns this country's
// buildings: its own state, a foreign state, capitalists, aristocrats, companies, the building itself)
// — per-year capital structure, which the §10.45 profession wedge previously had to be derived from a
// single hand-kept campaign.
const OWN_CLASS = ot =>
  ot == null ? 'unresolved_owner'
  : (ot.startsWith('building_regional_company_') || ot === 'building_company_regional_headquarter') ? 'company_regional'
  : ot.startsWith('building_company_') ? 'company'
  : ot === 'building_financial_district' ? 'financial_district'
  : ot === 'building_manor_house' ? 'manor_house'
  : 'other_building';
const companyLvByKey = new Map();          // "cid|type" -> levels (company + company_regional)
const ownClassByCountry = new Map();       // cid -> {class -> levels}
let companyOwnerUnknown = 0, companyLvOrphan = 0;
for (const r of bldOwnRecs) {
  const ci = stateCountry.get(bldState.get(r.building));
  const cls = r.ownerCountry != null ? (r.ownerCountry === ci ? 'state' : 'foreign_country') : OWN_CLASS(bldType.get(r.owner));
  if (ci != null) {
    let bag = ownClassByCountry.get(ci); if (!bag) ownClassByCountry.set(ci, bag = {});
    bag[cls] = (bag[cls] || 0) + r.levels;
  }
  if (cls !== 'company' && cls !== 'company_regional') { if (cls === 'unresolved_owner') companyOwnerUnknown += r.levels; continue; }
  const ty = bldType.get(r.building);
  if (!ty || ci == null) { companyLvOrphan += r.levels; continue; }
  add(companyLvByKey, ci + '|' + ty, r.levels);
}
for (const [k, lv] of companyLvByKey) {
  const r = bldByCountry.get(k);
  if (r) r.company_levels = lv; else companyLvOrphan += lv;
}
// the companies register, resolved to a country through the HQ building (its own `country=` is a typed
// handle, not a country_manager id — do not decode it, the HQ route uses maps already verified above)
const companiesByCountry = new Map();
let companiesUnresolved = 0;
for (const c of companyRecs) {
  const ci = stateCountry.get(bldState.get(c.hq));
  if (ci == null) { companiesUnresolved++; continue; }
  let a = companiesByCountry.get(ci); if (!a) companiesByCountry.set(ci, a = []);
  a.push({ type: c.type, prosperity: c.prosperity, prosperous: c.prosperous, charters: c.charters, regional_hqs: c.regional_hqs });
}

const igByCountry = new Map();
for (const g of igRecs) {
  const m = igByCountry.get(g.country) ?? igByCountry.set(g.country, {}).get(g.country);
  m[g.def] = { clout: +g.clout.toFixed(5), ps: Math.round(g.ps), rad: Math.round(g.rad), loy: Math.round(g.loy) };
}
if (!igRecs.length) console.error('WARN: no interest_groups records parsed — the save layout may have moved');

// v16 — FORMATIONS, aggregated. `moves` = the travel path's move count, `dist` = the path's own length (its `distance`; for a loop it equals
// the distance sailed along it, `total_distance_progress`, because the formation sits at the path's end), `dist_k2` = Σ (dist / 1000)² — kept
// because the cost looked SUPERLINEAR in distance (F218 §3/§8: ~150k → +20–30 s a year, ~470k → +100–200 s). A LOOP = recalled for repairs
// with ≥ 200 path moves (F218's line). `bucket` = owner id mod 4 — the sub-tick the owner's work lands in is an INFERENCE (F218 §8: 1 → hour 6,
// 0 → 12, 2 → hour 0 only, 3 → 18 presumed), so the record stores the bucket and leaves the hour to the reader.
const fmZero = () => ({ formations: 0, fleets: 0, armies: 0, moving: 0, recalled: 0, recalled_moving: 0, loops: 0, moves: 0, dist: 0, dist_k2: 0, max_moves: 0, max_dist: 0,
  supply_assigned_fleets: 0, supply_assigned_armies: 0, fleets_without_supply: 0 });                                       // v21
const fmAdd = (a, f) => {
  a.formations++; if (f.type === 'fleet') a.fleets++; else if (f.type === 'army') a.armies++;
  if (f.type === 'fleet') { a.supply_assigned_fleets += f.supply; if (!f.supply) a.fleets_without_supply++; } else if (f.type === 'army') a.supply_assigned_armies += f.supply; // v21
  if (f.recalled) a.recalled++;
  if (f.moves) { a.moving++; if (f.recalled) a.recalled_moving++; a.moves += f.moves; a.dist += f.dist; a.dist_k2 += (f.dist / 1000) ** 2;
    a.max_moves = Math.max(a.max_moves, f.moves); a.max_dist = Math.max(a.max_dist, f.dist); }
  if (f.recalled && f.moves >= 200) a.loops++;
};
const fmRound = a => { a.dist = Math.round(a.dist); a.dist_k2 = +a.dist_k2.toFixed(1); a.max_dist = Math.round(a.max_dist); return a; };
const fmByCountry = new Map();
const fmWorld = fmZero(), fmByBucket = [0, 1, 2, 3].map(fmZero);
const fmHist = { '1-9': 0, '10-49': 0, '50-199': 0, '200-999': 0, '1000-4999': 0, '5000+': 0 };
let fmSupplyFull = 0, fmSupplyNaval = 0, fmNoOwner = 0;
for (const f of fmRecs) {
  fmAdd(fmWorld, f);
  if (f.country != null) { fmAdd(fmByCountry.get(f.country) ?? fmByCountry.set(f.country, fmZero()).get(f.country), f); fmAdd(fmByBucket[f.country % 4], f); }
  else fmNoOwner++;
  fmSupplyFull += f.fs; fmSupplyNaval += f.ns;
  if (f.moves) fmHist[f.moves < 10 ? '1-9' : f.moves < 50 ? '10-49' : f.moves < 200 ? '50-199' : f.moves < 1000 ? '200-999' : f.moves < 5000 ? '1000-4999' : '5000+']++;
}
for (const a of fmByCountry.values()) fmRound(a);
// v22: the army and the navy by unit type, per country and world-wide. A ship's owner is its fleet's country; a ship whose version resolves to
// no template is counted under `unknown` (F318: 0.8 ships a run in 1936).
const milZero = () => ({ battalions: 0, manpower: 0, mobilised: 0, units: {}, ships: 0, ship_hp: 0, ship_classes: {} });
const milByCountry = new Map(), milWorld = milZero();
const milOf = id => milByCountry.get(id) ?? milByCountry.set(id, milZero()).get(id);
for (const [id, u] of unitsByCountry) for (const m of [milOf(id), milWorld]) {
  m.battalions += u.n; m.manpower += u.manpower; m.mobilised += u.mobilised;
  for (const [k, n] of Object.entries(u.types)) m.units[k] = (m.units[k] || 0) + n;
}
const fleetCountry = new Map(fmRecs.map(f => [f.id, f.country]));
// ⚠ A ship whose fleet has no owner (1,034 of 2,080 in a 1936 save, 1,032 of them supply ships — a pool, not a fleet at sea) is kept OUT of
// every count and listed by class in `world.military.unowned_classes`; the owned counts reproduce F318's "ships in fleets".
const unownedClasses = {};
for (const [fleet, ver, hp] of shipRecs) {
  const cls = shipClassOfVersion.get(ver) ?? 'unknown', owner = fleetCountry.get(fleet);
  if (owner == null) { unownedClasses[cls] = (unownedClasses[cls] || 0) + 1; continue; }
  for (const m of [milOf(owner), milWorld]) { m.ships++; m.ship_hp += hp; m.ship_classes[cls] = (m.ship_classes[cls] || 0) + 1; }
}
for (const m of [...milByCountry.values(), milWorld]) { m.manpower = Math.round(m.manpower); m.ship_hp = Math.round(m.ship_hp); }
if (!unitsByCountry.size) console.error('WARN: no new_combat_unit_manager records parsed — the save layout may have moved');
if (shipRecs.length && !shipClassOfVersion.size) console.error('WARN: ships parsed but no ship_templates_manager versions — the save layout may have moved');
if (!fmRecs.length) console.error('WARN: no military_formation_manager records parsed — the save layout may have moved');
// the WORST OFFENDERS: the 15 longest travel paths by distance and the 15 by move count, plus every loop, capped at 40 — each with what
// a later reader needs to tell a repair loop from an ordinary long voyage: the recall flag, the repair target (and whether that state still
// exists), the number of DISTINCT nodes the path visits and the share of its moves going to its two commonest nodes (a loop shuttles between
// two or three nodes: 4,556 moves over 3 nodes, top-2 share 0.91), and its ships
const fmWorst = (() => {
  const moving = fmRecs.filter(f => f.moves), fmIds = new Set(fmRecs.map(f => f.id));
  // ⚠ `target_location` is TYPED (state / military_formation / front / prov); a fleet recalled for repairs can target a FORMATION, which F218
  //   first read as a state id. `target_gone` is answered for the two types this save can resolve, null otherwise.
  const gone = f => f.target == null ? null : f.ttype === 'state' ? !stateRegion.has(f.target) : f.ttype === 'military_formation' ? !fmIds.has(f.target) : null;
  const pick = new Map();
  for (const f of [...moving].sort((a, z) => z.dist - a.dist).slice(0, 15)) pick.set(f.id, f);
  for (const f of [...moving].sort((a, z) => z.moves - a.moves).slice(0, 15)) pick.set(f.id, f);
  for (const f of moving) if (f.recalled && f.moves >= 200) pick.set(f.id, f);
  return [...pick.values()].sort((a, z) => z.dist - a.dist).slice(0, 40).map(f => {
    const s = shipsByFleet.get(f.id);
    return { id: f.id, owner: f.country != null ? keyOf(f.country) : null, owner_id: f.country, bucket: f.country != null ? f.country % 4 : null,
      type: f.type, recalled: f.recalled, created: f.created,
      target_type: f.ttype, target: f.target,
      target_region: f.ttype === 'state' && f.target != null ? (stateRegion.get(f.target) ?? null) : null,
      target_gone: gone(f),
      moves: f.moves, current_move: f.cur, dist: Math.round(f.dist), cost: Math.round(f.cost), progress: Math.round(f.prog),
      nodes: f.nodes, top2_share: f.top2 == null ? null : +f.top2.toFixed(3),
      loiter: f.loiter, naval_mission: f.mission,
      ships: s ? s.n : 0, ship_hp_mean: s && s.n ? Math.round(s.hp / s.n) : null, ship_hp_min: s && s.hpMin !== Infinity ? Math.round(s.hpMin) : null,
      ship_names: s ? s.names : null };
  });
})();
const countries = {};
for (const [id, c] of C) {
  if (!c.tag) continue;
  const tech = techByCountry.get(id);
  const sums = side => Object.fromEntries(Object.entries(c.building_budget[side]).map(([k, v]) => [k, +Object.values(v).reduce((a, x) => a + x, 0).toFixed(2)]));
  const blds = {}; for (const [k, r] of bldByCountry) { const [ci, ty] = k.split('|'); if (+ci === id) blds[ty] = r; }
  const gout = {}, gin = {}, pout = {};
  for (const [k, v] of goodsOut) { const i = k.indexOf('|'); if (+k.slice(0, i) === id && v) gout[k.slice(i + 1)] = +v.toFixed(2); }
  for (const [k, v] of goodsIn) { const i = k.indexOf('|'); if (+k.slice(0, i) === id && v) gin[k.slice(i + 1)] = +v.toFixed(2); }
  for (const [k, v] of prestigeOut) { const i = k.indexOf('|'); if (+k.slice(0, i) === id && v) pout[k.slice(i + 1)] = +v.toFixed(2); }
  countries[keyOf(id)] = {
    id, tag: c.tag, market: c.market, government: c.government, country_type: c.country_type, is_main_tag: c.is_main_tag,
    civil_war: c.civil_war, last_civil_war_date: c.last_civil_war_date,                  // v12
    overlord: overlord.has(id) ? keyOf(overlord.get(id)) : null,
    own_market_pact: ownMarket.has(id) || null,
    gdp: c.gdp, prestige: c.prestige, literacy: c.literacy, avg_sol: c.avg_sol,
    money: c.money, credit: c.credit, investment_pool: c.investment_pool,
    base_wage: c.base_wage, average_productivity: c.average_productivity,
    last_bankruptcy_date: c.last_bankruptcy_date,
    supply_ships: c.supply_ships, supply_ship_construction_level: c.supply_ship_construction_level,  // v21
    weekly_expenses: c.weekly_expenses, weekly_income: c.weekly_income,
    building_budget: {
      expense: c.building_budget.expense, income: c.building_budget.income,
      expense_by_category: sums('expenses'), income_by_category: sums('incomes'),
      // the two lines this instrument was built for — per BUILDING TYPE, per country, per quarter
      subsidies: c.building_budget.expenses.subsidies ?? {},
      subventions: c.building_budget.expenses.subventions ?? {},
    },
    strata: c.strata, professions: c.professions, workforce_by_profession: c.workforce_by_profession,
    pop_statistics: c.pop_stats,
    technologies: tech ? tech.acquired.length : 0,
    researching: tech?.researching ?? null,
    technologies_held: tech ? tech.acquired : [],
    // v18: research flows (see the version note)
    innovation: aiByCountry.get(id)?.innovation ?? null,
    max_innovation: aiByCountry.get(id)?.max_innovation ?? null,
    population_incorporated: aiByCountry.get(id)?.population_incorporated ?? null,
    spreading: tech ? tech.spreading : [],
    progress_unheld: tech ? Object.fromEntries(Object.entries(tech.progress).filter(([k]) => !tech.acquired.includes(k))) : {},
    // v11: active laws, the trade-policy law, and per-good tariff levels (import / export)
    laws: lawsByCountry.get(id) ?? [],
    trade_policy: (lawsByCountry.get(id) ?? []).find(l => LAW_GROUP[l] === 'lawgroup_trade_policy') ?? null,
    tariffs: c.tariffs,
    pop_objects: popObjByCountry.get(id)?.n ?? 0,
    pop_objects_live: popObjByCountry.get(id)?.live ?? 0,
    foreign_owned_levels: foreignOwned.get(id) ?? 0,
    owned_abroad_levels: ownedAbroad.get(id) ?? 0,
    // v7: the companies this country hosts (HQ-resolved). Company-HELD levels sit inside each
    // buildings[type] record as `company_levels` (absent = 0 within v7+), and `ownership_levels` is
    // the host-side ownership STRUCTURE — levels of buildings in this country by owner class.
    companies: companiesByCountry.get(id) ?? [],
    ownership_levels: ownClassByCountry.get(id) ?? {},
    buildings: blds, goods_out: gout, goods_in: gin,
    // v8: prestige quantity of each output flow (absent good = 0 within v8+)
    prestige_out: pout,
    // v13: interest groups — clout (the IG's share of the country's political strength, 0–1) and political strength,
    // total / radical / loyalist, per IG definition
    interest_groups: igByCountry.get(id) ?? {},
    // v14: IG MEMBERS by the pops' workplace class (light6 / urban_center / trade_center / owner / other / unemployed): `mem` the politically
    // engaged members in millions and `wm` the same × exp(wealth/5) (the clout weight, F192), both as 8-arrays in `world.ig_order`;
    // `wf` the class's workforce, `shop` its shopkeeper workforce. A class's share of an IG's clout ≈ its wm ÷ Σ wm × the IG's clout.
    ig_by_workplace: igWpByCountry.get(id) ?? {},
    // v16: this country's military formations and their travel paths (counts, Σ moves, Σ path length, Σ (length/1000)², loops) — absent = none
    ...(fmByCountry.has(id) ? { formations: fmByCountry.get(id) } : {}),
    // v22: battalions (count, manpower, mobilised, by unit type) and ships (count, hit points, by class) — absent = neither
    ...(milByCountry.has(id) ? { military: milByCountry.get(id) } : {}),
    // v5: queue COMPOSITION per country — n elements, total work left (points), total speed
    // (points/wk), and per-building-type breakdown. Retired the CQ telemetry (§9).
    queues: {
      government: { n: c.queues.government.n, left: +c.queues.government.left.toFixed(1), speed: +c.queues.government.speed.toFixed(1), by_type: Object.fromEntries(Object.entries(c.queues.government.by_type).map(([k, v]) => [k, { n: v.n, left: +v.left.toFixed(1) }])) },
      private: { n: c.queues.private.n, left: +c.queues.private.left.toFixed(1), speed: +c.queues.private.speed.toFixed(1), by_type: Object.fromEntries(Object.entries(c.queues.private.by_type).map(([k, v]) => [k, { n: v.n, left: +v.left.toFixed(1) }])) },
    },
  };
}

// ⭐ TOP PRODUCERS BY GOOD — the mod's central claim ("efficient producers drive inefficient ones out")
// as one readable table.  Quantities kept, not just the ordering: a near-monopoly and a three-way tie are
// the same ranking and completely different economies.
const byGood = new Map();
for (const [k, v] of goodsOut) {
  const i = k.indexOf('|'); const key = keyOf(+k.slice(0, i)); if (!key || !v) continue;
  const g = k.slice(i + 1); (byGood.get(g) ?? byGood.set(g, []).get(g)).push([key, +v.toFixed(1)]);
}
const top_producers = {};
for (const [g, rows] of [...byGood].sort()) {
  rows.sort((a, x) => x[1] - a[1]);
  top_producers[g] = { world: +rows.reduce((a, r) => a + r[1], 0).toFixed(1), top: rows.slice(0, TOPN) };
}

// ⭐ TOTAL vs NON-EMPTY, kept apart on purpose.  A pop record with no workforce and no dependants is
// stored by the engine and hidden by the interface: 17.4 % of them in a vanilla 1936 gamestate, and
// half the records in some states.  Which of the two predicts a tick's cost is an open question, so
// the summary refuses to choose (user ruling, 2026-08-11).
const world = { buildings: {}, gdp: 0, population: 0, game_rules: gameRules, ig_order: IG_ORDER,
                pop_objects: popObjTotal, pop_objects_live: popObjLive,
                pop_objects_empty: popObjTotal - popObjLive,
                pop_objects_unowned: popObjOrphan, pop_objects_unowned_live: popObjOrphanLive };
for (const [, r] of bldByCountry) { void r; }
for (const [k, r] of bldByCountry) {
  const ty = k.slice(k.indexOf('|') + 1);
  const w = world.buildings[ty] ??= { n: 0, levels: 0, subsidised_levels: 0, va_out: 0, va_in: 0, company_levels: 0, pms: {} };
  w.n += r.n; w.levels += r.levels; w.subsidised_levels += r.subsidised_levels;
  w.va_out += r.va_out || 0; w.va_in += r.va_in || 0;
  w.company_levels += r.company_levels || 0;
  for (const [pm, lv] of Object.entries(r.pms || {})) w.pms[pm] = (w.pms[pm] || 0) + lv;
}
// v7 world counters. The two orphan figures are DIAGNOSTIC and expected small — a non-zero value means
// levels/companies that could not be attributed to any country (unowned state, unresolvable owner id;
// the canon-n7 endpoint reads 270 levels on 97 records whose owner id resolves to no building).
world.companies = companyRecs.length;
world.company_levels_unattributed = companyLvOrphan + companyOwnerUnknown;
world.companies_unresolved = companiesUnresolved;
world.ownership_levels = {};
for (const bag of ownClassByCountry.values())
  for (const [cls, lv] of Object.entries(bag)) world.ownership_levels[cls] = (world.ownership_levels[cls] || 0) + lv;
// ⚠ v12: over EVERY country record (C), never over `countries` — summing the keyed map is how v≤11 lost a civil war's
// dropped side from both totals. The two agree now that the map holds every record, and the preflight re-derives it (L38).
for (const c of C.values()) { world.gdp += c.gdp || 0; world.population += Object.values(c.professions).reduce((a, x) => a + x, 0); }
world.gdp = Math.round(world.gdp); world.population = Math.round(world.population);

// v10 TRADE — per country (summed over the states it owns) and world-wide. `imp`/`exp` are TRADE CAPACITY
// units, not goods: volume = capacity × traded_quantity × (1 + the state's trade-centre quantity multiplier).
world.trade = { capacity: 0, usage: 0 };
world.trade_goods = {};
const r2 = x => +x.toFixed(2);
for (const s of new Set([...stateTradeCap.keys(), ...stateTradeGoods.keys()])) {
  // v12: the state's OWN owner entry — by key, not by definition (v10/v11 put a dropped side's states on its survivor)
  const id = stateCountry.get(s), key = id != null ? keyOf(id) : null;
  const c = key ? countries[key] : null;
  const cap = stateTradeCap.get(s) || 0, use = stateTradeUse.get(s) || 0;
  world.trade.capacity += cap; world.trade.usage += use;
  if (c) { c.trade ??= { capacity: 0, usage: 0, goods: {} }; c.trade.capacity += cap; c.trade.usage += use; }
  for (const [g, v] of Object.entries(stateTradeGoods.get(s) || {})) {
    const k = v < 0 ? 'imp' : 'exp', a = Math.abs(v);
    const w = world.trade_goods[g] ??= { imp: 0, exp: 0 }; w[k] += a;
    if (c) { const e = c.trade.goods[g] ??= { imp: 0, exp: 0 }; e[k] += a; }
  }
}
for (const c of Object.values(countries)) if (c.trade) { c.trade.capacity = r2(c.trade.capacity); c.trade.usage = r2(c.trade.usage); }
world.trade.capacity = r2(world.trade.capacity); world.trade.usage = r2(world.trade.usage);
world.world_market_price = wmPrice;
// v19: war goals by type (initial / added), the treaty-port demands among them, and the treaty ports in force
{
  const wgOut = {}, tpGoals = [];
  for (const g of wgRecs) {
    const k = g.t + (g.art ? ':' + g.art : '');
    (wgOut[k] ??= { initial: 0, added: 0 })[g.init ? 'initial' : 'added']++;
    if (g.art === 'treaty_port') tpGoals.push({ holder: keyOf(g.holder), target: keyOf(g.target), initial: g.init });
  }
  world.war_goals = wgOut;
  world.treaty_port_goals = tpGoals;
  world.treaty_ports = tpRecs.map(a => ({ giver: keyOf(a.src), taker: keyOf(a.tgt), state: a.state }));
}
// v16: formations world-wide, by owner bucket (id mod 4), the travel-path move histogram, the supply paths' move totals and the worst offenders
world.formations = { ...fmRound(fmWorld), unowned: fmNoOwner, by_bucket: fmByBucket.map(fmRound), hist_moves: fmHist,
                     supply_moves: { full: fmSupplyFull, naval: fmSupplyNaval }, worst: fmWorst };
// v22: the army and the navy world-wide, by unit type and ship class (ships of fleets with an owner); the ownerless fleets' ships by class beside
world.military = { ...milWorld, unowned_classes: unownedClasses };

const out = {
  save_summary_version: SAVE_SUMMARY_VERSION,
  provenance: {
    source: basename(SRC === '-' ? (argOf('--source-name', 'stdin')) : SRC),
    date: saveDate,
    generated_utc: new Date().toISOString(),
    reader: 'tools/testbed/save_state_summary.mjs',
    ...(meltTailErr ? { melt_tail_error: `${meltTailErr} in '${lastTop}'` } : {}),
    // ⚠ `strip` is not decoration. PowerShell 5.1's `Out-File -Encoding utf8` writes a BOM, so a
    // provenance file authored by hand rather than by the scheduler's BOM-less WriteAllText makes
    // JSON.parse throw — and it throws AFTER the whole melt has been parsed, so the save is never
    // summarised and (correctly) never reaped. Caught on a dry run; it would have cost a batch.
    ...(PROV && existsSync(PROV) ? JSON.parse(strip(readFileSync(PROV, 'utf8'))) : {}),
  },
  not_captured: NOT_CAPTURED,
  world,
  countries,
  // v8: every state, keyed by its save-internal id (stable within a campaign; `region` is the durable
  // key across campaigns). `country` is the owner's KEY in `countries` (v12; its tag before), null for an unowned state.
  states: Object.fromEntries([...new Set([...stateCountry.keys(), ...stateRegion.keys(), ...stateInfra.keys(), ...stateDamQ.keys()])].sort((a, z) => a - z).map(s => [s, {
    country: (id => id != null ? (keyOf(id) ?? null) : null)(stateCountry.get(s)),
    region: stateRegion.get(s) ?? null,
    infrastructure: stateInfra.get(s) ?? null,
    infrastructure_usage: stateInfraUse.get(s) ?? null,
    // v10: absent key in the save = 0 (the engine elides a zero usage), so both are written as numbers
    ...(stateTradeCap.has(s) ? { trade_capacity: stateTradeCap.get(s), trade_capacity_usage: stateTradeUse.get(s) || 0 } : {}),
    // v15: the hireable labour (workforce) and the resource-capped buildings [levels, staffing, profit]
    lab: (l => l ? { peas: Math.round(l.peas), unemp: Math.round(l.unemp) } : { peas: 0, unemp: 0 })(stateLab.get(s)),
    ...(stateRes.has(s) ? { res: Object.fromEntries(Object.entries(stateRes.get(s)).map(([k, a]) => [k, [a[0], +a[1].toFixed(3), +a[2].toFixed(1)]])) } : {}),
    // v17: queued dam levels per type and builder (the queue's owner, by its key in `countries`)
    ...(stateDamQ.has(s) ? { dam_q: Object.fromEntries(Object.entries(stateDamQ.get(s)).map(([k, by]) => [k, Object.fromEntries(Object.entries(by).map(([id, n]) => [keyOf(+id) ?? ('id' + id), n]))])) } : {}),
  }])),
  top_producers,
  ...(BUILDINGS ? { bld_rows: BROWS, state_wf: Object.fromEntries([...stateWfAll].map(([s, w]) => [s, Math.round(w)])) } : {}),
};

// ⚠ GZIP WHEN THE NAME SAYS SO.  A quarterly century is ~400 summaries per run and this schema is
// deliberately generous (2.2 MB raw), so a 6-run batch would stand at ~5 GB of JSON.  gzip takes it to
// ~10 % at no loss; `harvest_saves.ps1` therefore writes `.json.gz`.  Plain `.json` still works and is
// what you want when poking at a single save by hand.
const json = JSON.stringify(out);
if (OUT) {
  let bytes = Buffer.from(json, 'utf8');
  if (/\.gz$/i.test(OUT)) bytes = (await import('node:zlib')).gzipSync(bytes, { level: 6 });
  writeFileSync(OUT, bytes);
  console.error(`${saveDate} · ${Object.keys(countries).length} countries${splitRecords ? ` (${splitRecords} keyed TAG@id)` : ''} · ${Object.keys(top_producers).length} goods · ${(json.length / 1024).toFixed(0)} KB raw / ${(bytes.length / 1024).toFixed(0)} KB written -> ${OUT}`);
} else process.stdout.write(json);

// ---------------------------------------------------------------- optional corroboration
// ⚠ The profession index mapping is a MEASURED result, not a convention.  This mode re-derives the same
// numbers the expensive way (the labelled pop table) so the cheap path can be re-checked after a patch.
if (VERIFY_POPS && SRC !== '-' && !IS_SAVE) {
  const byType = new Map();
  let sec = false, d2 = 0, p = null;
  const flush = () => { if (p && p.type) { const s = (p.w || 0) + (p.d || 0); if (s > 0) add(byType, p.type, s); } p = null; };
  const rl2 = createInterface({ input: createReadStream(SRC, { encoding: 'utf8' }), crlfDelay: Infinity });
  for await (const line of rl2) {
    const t = line.trim();
    if (!sec) { if (t === 'pops={') { sec = true; d2 = 1; } continue; }
    let o2 = 0, c2 = 0; for (let i = 0; i < t.length; i++) { const ch = t.charCodeAt(i); if (ch === 123) o2++; else if (ch === 125) c2++; }
    const m = /^(\d+)=\{$/.exec(t);
    if (m && d2 === 2) { flush(); p = { type: null, w: 0, d: 0 }; }
    else if (p) {
      let x;
      if ((x = /^type="([a-z_]+)"$/.exec(t))) p.type = x[1];
      else if ((x = /^workforce=(\d+)$/.exec(t))) p.w = +x[1];
      else if ((x = /^dependents=(\d+)$/.exec(t))) p.d = +x[1];
    }
    d2 += o2 - c2; if (d2 <= 0) { flush(); break; }
  }
  const fromCountries = new Map();
  for (const c of Object.values(countries)) for (const [k, v] of Object.entries(c.professions)) add(fromCountries, k, v);
  console.error('\nVERIFY-POPS — labelled pop table vs the country records\' population_by_profession');
  let worst = 0;
  for (const ty of POP_TYPES) {
    const a = byType.get(ty) || 0, bq = fromCountries.get(ty) || 0;
    const err = a ? Math.abs(bq - a) / a * 100 : (bq ? 100 : 0); worst = Math.max(worst, err);
    console.error(`  ${ty.padEnd(12)} ${Math.round(a).toLocaleString('en-US').padStart(14)} ${Math.round(bq).toLocaleString('en-US').padStart(14)}  ${err.toFixed(3)}%`);
  }
  console.error(`  worst divergence ${worst.toFixed(3)}%  ${worst < 1 ? '— mapping CONFIRMED' : '— ⚠ MAPPING SUSPECT, do not trust the profession columns'}`);
}
