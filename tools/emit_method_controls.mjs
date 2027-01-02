#!/usr/bin/env node
// ONE-BUTTON PRODUCTION METHOD CONTROLS (the user, 2026-12-29, BALANCE_FRAMEWORK §10.180). Config `ui.method_controls: true` (absent = nothing).
//
//   node tools/emit_method_controls.mjs <modDir> [configPath]
//
// It writes the scripts every button runs, the scripted GUIs that call them, their texts, a toolbar under vanilla's bulk-actions line, and
// the side panel's list with one block per line.
//
// A LINE is one entry of the list: config/building_lines.json (the nomenclature, the user's of 2026-12-30). Every building of the build is
// in exactly one line; a line holds an industry of the book with all its tiers (crafts included; a merged rung is a method of its host, not
// a building), a family (the staple crops, the plantations, infrastructure, the military ...) or one building; a line never crosses
// vanilla's views. Government, military, construction, great projects, ownership and subsistence START LOCKED: the buttons above the list
// leave them alone until the player unlocks the line with its own button.
//
// A METHOD GROUP of a line's building is classed from the files the game will load (the built mod over the game):
//   skipped     a group with one method; a social choice (CHOICE below: ownership, slavery and working conditions, clergy, serfdom ...) whose
//               methods carry more than goods and jobs
//   choice      a social choice whose methods are goods and jobs only (the arts academy's patronage, the urban clergy, the home workshops):
//               no "furthest" method, so only "profit" touches it
//   main        the building's first group
//   automation  any other group that holds a labour-saving method (tools/lib_automation_methods.mjs, the build's one definition)
//   secondary   every other group
// THE ACTIONS, each as a scripted effect `pmr_mc_<action>_<line>` in a country's scope, walking its states:
// THE FOUR BUTTONS (the user, 2027-01-01; BALANCE_FRAMEWORK 10.180.8): primary, profit, secondary and luxury, automation and transportation.
//   latest_safe the "primary" button's click: the MAIN group as far up as a switch leaves no good short (THE SAFE STEP below; the user,
//               2027-01-02, BALANCE_FRAMEWORK 10.180.10)
//   latest      its shift-click: the MAIN group to the furthest method the state can activate (`can_activate_production_method`)
//   auto_safe / sec_safe    a click: the automation / the secondary groups as far up as a switch leaves no good short (THE SAFE STEP below)
//   auto_all / sec_all      a shift-click: the same groups to the furthest method, whatever that does to supply
//   auto_none / sec_none    a right-click: the same groups to the first method
//   profit      in a building that makes goods, every classed group whose methods are goods and jobs only (PURE below) to the method with
//               which the building earns most AT THE PRICES AFTER THE SWITCH (BALANCE_FRAMEWORK 10.180.3; "THE PROFIT ESTIMATE" below):
//               the building's own size and staff, every good it makes or buys at the state's price once the switch is in the state's
//               and the market's supply and demand, less its wage bill. One pass, the smallest line first (10.180.6), each switch remembered for
//               the choices after it; a gain under 1% of the building's weekly profit is refused. tools/profit_button_model.mjs plays
//               the same rule on logged game data. A group with a method that carries anything else (infrastructure, minting, convoys,
//               a state or country modifier) is left alone: its worth is not its goods. ONE EXCEPTION (BALANCE_FRAMEWORK 10.180.5): a
//               group whose methods differ in infrastructure and carry nothing else (railways, ports, street lighting) is switched
//               where the state uses more infrastructure than it has, to the method that adds the most, unless a good it buys more
//               of would then be short; never by what it earns. What a press switches is remembered for one day (variables the game
//               expires), so a second press the same day builds on the first.
// A building is acted on when the state holds it at any level, a PLANNED one included (level 0, its first level in the queue).
// `pmr_mc_<action>_all_<all|development|rural|urban>` runs the action on every line of that view the country has not locked (the toolbar
// calls the one of the view the panel shows); a line's own action ignores its lock. "Lock all" and "unlock all" act by view the same way
// (`pmr_mc_lock_all_<view>`). Nothing runs on a pulse: every script here runs on a click (§10.180: no periodic script for a player convenience).
//
// `ui.method_controls_probe: true` adds the PROBE OF A LOADED CAMPAIGN ("THE PROBE" below): hidden events to fire from the console that log
// what a script reads of prices and buildings and press "profit" with every score logged. build.ps1 refuses it in a release build.
//
// `ui.method_controls_selftest: "<TAG>"` adds a one-shot on_action that runs the actions for that country on the first monthly pulse from
// 1836.2.1 and logs `PMR_MC|...` lines to debug.log: the probe of the script side. build.ps1 refuses it in a release build.

import { writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { methodData, rd, listOf, VIEWS } from './lib_method_controls.mjs';

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..');
const GAME = process.env.VIC3_GAME || 'C:/Program Files (x86)/Steam/steamapps/common/Victoria 3/game';
const MOD = process.argv[2];
if (!MOD) { console.error('usage: node emit_method_controls.mjs <modDir> [configPath]'); process.exit(1); }
const CFG = JSON.parse(rd(process.argv[3] || join(REPO, 'config', 'mod_config.json')));
if (!CFG.ui || !CFG.ui.method_controls) { console.log('emit_method_controls: ui.method_controls absent - no method controls'); process.exit(0); }
const SELFTEST = CFG.ui.method_controls_selftest || null;
const PROBE = !!CFG.ui.method_controls_probe;
// THE AIM of the "profit" button: 'profit' (each building's profit, BALANCE_FRAMEWORK 10.180.3-.6) or 'gdp' (the country's value added at
// the market's prices, 10.180.7: a test variant, `ui.method_controls_aim: "gdp"`). Everything else is the same pass.
// A third, 'country' (a test variant too): the profit aim, and what the switch's price change does to the country's other buildings.
const AIM = ['gdp', 'country'].includes(CFG.ui.method_controls_aim) ? CFG.ui.method_controls_aim : 'profit';
const NETS = AIM !== 'profit';   // the aim counts the country's other buildings: their net sales are counted at the start of a click
if (SELFTEST && !/^[A-Z]{3}$/.test(SELFTEST)) throw new Error(`emit_method_controls: ui.method_controls_selftest must be a country tag (got ${SELFTEST})`);

// ---------------------------------------------------------------- what the game will load
// The buildings, groups, methods, lines and each group's class are read by tools/lib_method_controls.mjs, the one reading the model of the
// "profit" button (tools/profit_button_model.mjs) shares.
const { BLD, PMG, PMB, GOODS, price, wageWeight, isLocal, pm, extra, lines, lineOf, G, makesGoods, multGoods } = methodData({ game: GAME, mod: MOD, cfg: CFG, repo: REPO });

// ---------------------------------------------------------------- the scripts
const T = n => '\t'.repeat(n);
const sel = (b, m) => `{ building_type = ${b} production_method = ${m} }`;
// ⚠ can_activate_production_method is FALSE for the method that is already active (the probe 20261229_232441: every group's active method
// was missing from its own set): it means "can switch to". A method is AVAILABLE when it is active or can be switched to.
const avail = (b, m) => `OR = { is_production_method_active = ${sel(b, m)} can_activate_production_method = ${sel(b, m)} }`;
const num = x => { const s = (+x.toFixed(4)).toString(); return s === '-0' ? '0' : s; };
// A building IS THERE for a button when the state holds it with at least one level. A PLANNED building (level 0, its first level in the
// queue) is out of reach of every script: any_scope_building and `exists = b:<type>` see it and can_activate_production_method answers for
// it, but activate_production_method leaves its methods as they are, in the state's scope and in the country's, with no error (the probes
// 20261230_213623 and 20261230_214143; BALANCE_FRAMEWORK 10.180.2). The self-test keeps asking, so a game version that changes it shows.
const present = b => `has_building = ${b}`;

// to the furthest method the state can activate (to: 'last'), or to the first (to: 'first')
// A METHOD THAT REQUIRES A GOOD (`required_input_goods`, electricity in every case today) is not "the furthest the state can use" where the
// state makes none of it: can_activate_production_method says yes there, and the game then takes the method away again within days (and
// at once when another method of the building is switched). Found by pressing, 2027-01-01: "primary" put electric trains on 13 railways
// of states with no electricity. Such a method counts as usable only where it is already active or the state produces the good.
// TWO EXCEPTIONS TO "THE FURTHEST METHOD" (the user, 2027-01-01; BALANCE_FRAMEWORK 10.180.9), for "primary" and for the secondary button
// (its click, its shift-click); "profit" and the right-clicks are not touched:
//   NO BRONZE         the bronze guns of the two early artillery rungs are a sideways choice listed last: "primary" never switches to them
//   ORCHARDS ON TOP   on the staple farms the orchard (the method that makes fruit) is the furthest secondary line whatever the list's
//                     order, and sugar beets ("really niche and usually value-destroying") are never switched TO; a farm on sugar
//                     beets counts as below the orchard and is raised to it
const STAPLE = new Set((lines.find(l => l.id === 'staple_crops') || { b: [] }).b);
const isOrchard = m => (pm(m).gout.fruit || 0) > 0;
const never = (b, g, m) => (g.cls === 'main' && /^pm_main_artillery_bronze_/.test(m)) || (g.cls === 'secondary' && STAPLE.has(b) && m === 'pm_sugar_beets');
// the group as the buttons climb it: on a staple farm's secondary group the orchards last
const climb = (b, g) => (g.cls === 'secondary' && STAPLE.has(b) && g.pms.some(isOrchard)) ? { ...g, pms: [...g.pms.filter(m => !isOrchard(m)), ...g.pms.filter(isOrchard)] } : g;
const required = m => [...(PMB[m] || '').matchAll(/\brequired_input_goods\s*=\s*([a-z_]+)/g)].map(x => x[1]);
const usable = (b, m) => { const r = required(m); return r.length ? `OR = { is_production_method_active = ${sel(b, m)} AND = { can_activate_production_method = ${sel(b, m)} ${r.map(g => `exists = sg:${g} sg:${g} = { state_goods_production > 0 }`).join(' ')} } }` : avail(b, m); };
function ladder(b, g0, to, ind) {
  const g = to === 'last' ? climb(b, g0) : g0;
  const order = to === 'last' ? [...g.pms].reverse().slice(0, -1).filter(m => !never(b, g, m)) : [g.pms[0]];
  return order.map((m, i) =>
    `${T(ind)}${i ? 'else_if' : 'if'} = { limit = { ${to === 'last' ? usable(b, m) : avail(b, m)} } if = { limit = { NOT = { is_production_method_active = ${sel(b, m)} } } activate_production_method = ${sel(b, m)} } }`
  ).join('\n');
}
// ---------------------------------------------------------------- THE "PROFIT" ESTIMATE
// BALANCE_FRAMEWORK 10.180.3 (the user, 2026-12-31), F385. The same arithmetic as tools/profit_button_model.mjs, which plays it on logged
// game data: change the two together.
// A method is worth THE BUILDING'S WEEKLY PROFIT WITH IT AT THE PRICES AFTER THE SWITCH:
//   the building's size   level x throughput (every job filled), the throughput read off its earnings (earnings x heads / 52 over the value added of
//                         one level at the state's prices; the building's own throughput modifier where that cannot be read)
//   its staff             every method, the active one too, with ALL ITS JOBS FILLED (the user, 2026-12-31: the end-state workforce,
//                         assuming full employment; neither a labour shortage nor a change of wages is counted), at today's wage
//   each good it makes or buys   the state's price after: the state's production and consumption (yesterday's figures: script cannot see
//                         a switch made this click, MODDING_NOTES) plus what this press has already switched, plus this switch, through the
//                         game's own formula - 0.75 x (buy - sell) / min(buy, sell), clamped to +-0.75, a mix of the market's and the
//                         state's own by market access x its price impact; a local good on the state's own alone; gold at its fixed price
//   its wage bill         the jobs with the method x the wage per unit of wage weight (below)
// ONE PASS, the choices remembered: the lines from the smallest by the country's workers in them, in a line the states from the smallest
// (10.180.6; `smallestFirst`, `ordered_scope_state`), then the line's buildings and their groups; a candidate that would leave a good short
// (demand above twice its supply after the switch) is out. A switch adds its supply and demand to the
// state's (state variables pmr_ds_<good> / pmr_db_<good>) and to the market's (local variables pmr_ms_<good> / pmr_mb_<good>) for every
// later choice of the same click. No second pass (the user): a building decided early is not asked again when later switches move its
// prices. What a press leaves (the state's and the market's added supply and demand, the size and wage a building was switched at, the
// state's potential supply, the infrastructure gained) LIVES ONE DAY, in variables the game removes (BALANCE_FRAMEWORK 10.180.5): a second
// press the same day sees the first; from the next day the game's own figures carry the switches. No script ticks for it.
// A gain under 1% of the building's weekly profit (and under 1 pound) is refused: the building stays as it is.
// TWO THINGS A RECIPE DOES NOT SHOW ARE COUNTED (the user, 2027-01-01; F386):
//   A GOOD'S OWN OUTPUT BONUS  goods_output_<good>_mult, whatever gives it (a technology: hardwood; a state trait; an event's modifier),
//                         read on the building (local_var:pmr_ob_<good> = 1 + the bonus): the output of that good alone is multiplied.
//   AN ELECTRICITY OR TRANSPORTATION SHORTAGE  the only shortage counted (no other input's, by ruling). The game cuts a building's
//                         output when the supply of an input is under half its demand: by the short input's share of the building's
//                         input value (base prices) x (1 - supply / half the demand), at least 5%, at most 50%; by 75% where there is
//                         no supply at all (F386's buildings; the defines GOODS_SHORTAGE_PENALTY_*). The supply counted is the larger
//                         of the state's own after the switch and what its power plants, dams, railways and urban centre WOULD make on
//                         the best method each can use (var:pmr_pot_<good>, every job filled): a shortage the state can cure by a
//                         switch of those is not counted. No further recursion: what those methods cost is not asked.
const MARGIN = 0.01;
const CUT_GOODS = ['electricity', 'transportation'].filter(g => GOODS[g]);
const canBuy = (b, g) => allGroups(b).some(x => x.pms.some(m => (flowsOf(m).i[g] || 0) > 0));
const canMake = (b, g) => allGroups(b).some(x => x.pms.some(m => (flowsOf(m).o[g] || 0) > 0));
const cutGoods = b => CUT_GOODS.filter(g => canBuy(b, g));
const inputValue = f => Object.entries(f.i).reduce((s, [g, q]) => s + q * price(g), 0);
const flowsOf = m => { const i = pm(m), o = {}, n = {}; let w = 0;
  for (const [g, q] of Object.entries(i.gout)) o[g] = (o[g] || 0) + q;
  for (const [g, q] of Object.entries(i.burn)) o[g] = (o[g] || 0) - q;
  for (const [g, q] of Object.entries(i.gin)) n[g] = (n[g] || 0) + q;
  for (const [p, k] of Object.entries(i.emp)) w += k * wageWeight(p);
  return { o, i: n, h: i.head, w }; };
const allGroups = b => listOf(BLD[b], 'production_method_groups').map(g => ({ g, pms: listOf(PMG[g], 'production_methods') }));
const goodsOf = b => [...new Set(allGroups(b).flatMap(g => g.pms.flatMap(m => { const f = flowsOf(m); return [...Object.keys(f.o), ...Object.keys(f.i)]; })))].sort();
// a good's kind for the candidate helpers: f at a fixed price (gold), l a local good, t a traded good
const goodKind = g => /\bfixed_price\s*=\s*yes\b/.test(GOODS[g] || '') ? 'f' : isLocal(g) ? 'l' : 't';
// the buildings "profit" can switch, and the goods such a building makes or buys. Only their variables are ever set, so only they are
// read: the game notes in error.log every variable a script reads that no script can set.
const canSwitch = b => makesGoods(b) && (G.get(b) || []).some(g => g.pure || g.infra);
const SWITCH_GOODS = () => [...new Set(Object.keys(BLD).filter(canSwitch).flatMap(goodsOf))].sort();
const setL = (n, v) => `set_local_variable = { name = ${n} value = ${v} }`;
const addL = (n, v) => `change_local_variable = { name = ${n} add = ${v} }`;
// what a building is under its active methods, in a state's scope: heads and weighted heads per level, its flows of every good per level,
// its level, occupancy, throughput and size
const reads = new Set();
function readEffect(b) {
  const T_B = goodsOf(b), CG = cutGoods(b); const o0 = {}, i0 = {}; let h0 = 0, w0 = 0; const ifs = [];
  for (const g of allGroups(b)) {
    if (g.pms.length === 1) { const f = flowsOf(g.pms[0]); h0 += f.h; w0 += f.w; for (const [k, q] of Object.entries(f.o)) o0[k] = (o0[k] || 0) + q; for (const [k, q] of Object.entries(f.i)) i0[k] = (i0[k] || 0) + q; continue; }
    for (const m of g.pms) { const f = flowsOf(m); const parts = [];
      if (f.h) parts.push(addL('pmr_hh', num(f.h))); if (f.w) parts.push(addL('pmr_wh', num(f.w)));
      for (const [k, q] of Object.entries(f.o)) if (q) parts.push(addL(`pmr_o_${k}`, num(q)));
      for (const [k, q] of Object.entries(f.i)) if (q) parts.push(addL(`pmr_i_${k}`, num(q)));
      if (parts.length) ifs.push(`${T(1)}if = { limit = { is_production_method_active = ${sel(b, m)} } ${parts.join(' ')} }`); }
  }
  const priced = g => goodKind(g) === 'f' ? `multiply = ${num(price(g))}` : `multiply = ${num(price(g))} if = { limit = { exists = sg:${g} } multiply = { value = sg:${g}.state_goods_pricier add = 1 } }`;
  return `pmr_mc_read_${b} = {
${T(1)}${setL('pmr_hh', num(h0))} ${setL('pmr_wh', num(w0))}
${T_B.map(g => `${T(1)}${setL(`pmr_o_${g}`, num(o0[g] || 0))} ${setL(`pmr_i_${g}`, num(i0[g] || 0))}`).join('\n')}
${ifs.join('\n')}
${T(1)}${setL('pmr_lv', `b:${b}.level`)}
${T(1)}${setL('pmr_occ', '1')}
${T(1)}# each good's own output bonus, the input value of one level at base prices, and no output cut until one is found
${T(1)}${T_B.map(g => setL(`pmr_ob_${g}`, multGoods.includes(g) && canMake(b, g) ? `{ value = 1 add = b:${b}.modifier:goods_output_${g}_mult min = 0 }` : '1')).join(' ')}
${T(1)}set_local_variable = { name = pmr_iv0 value = { value = 0 ${T_B.map(g => `add = { value = local_var:pmr_i_${g} multiply = ${num(price(g))} }`).join(' ')} } }
${T(1)}${setL('pmr_f0', '1')} ${setL('pmr_f1', '1')} ${setL('pmr_fa', '1')}${CG.length ? `
${T(1)}# the output cut the building suffers today (yesterday's supply and demand of electricity and transportation, no switch counted)
${T(1)}${setL('pmr_sc0', 'local_var:pmr_lv')} ${setL('pmr_sc1', 'local_var:pmr_lv')} ${CG.map(g => `${setL(`pmr_co_${g}`, '0')} ${setL(`pmr_ci_${g}`, '0')}`).join(' ')}
${T(1)}${setL('pmr_nopot', '1')} ${setL('pmr_shv', '0')} ${setL('pmr_shz', '0')} ${CG.map(g => `pmr_mc_sh = { G = ${g} P = ${num(price(g))} O = 0 I = 0 }`).join(' ')} ${setL('pmr_iv', 'local_var:pmr_iv0')} pmr_mc_cut = yes ${setL('pmr_fa', 'local_var:pmr_fc')}` : ''}
${T(1)}# the value added of one level at the state's prices, and its turnover at base prices
${T(1)}set_local_variable = { name = pmr_va value = { value = 0
${T_B.map(g => `${T(2)}add = { value = local_var:pmr_o_${g} multiply = local_var:pmr_ob_${g} multiply = local_var:pmr_fa subtract = local_var:pmr_i_${g} ${priced(g)} }`).join('\n')}
${T(1)}} }
${T(1)}set_local_variable = { name = pmr_gr value = { value = 0
${T_B.map(g => `${T(2)}add = { value = local_var:pmr_o_${g} add = local_var:pmr_i_${g} multiply = ${num(price(g) * 0.05)} }`).join('\n')}
${T(1)}} }
${T(1)}${setL('pmr_thr', `{ value = 1 add = b:${b}.modifier:building_throughput_add }`)}
${T(1)}if = { limit = { b:${b} = { earnings > 0 } local_var:pmr_va > 0 local_var:pmr_va > local_var:pmr_gr local_var:pmr_hh > 0 }
${T(2)}${setL('pmr_thr', `{ value = b:${b}.earnings multiply = local_var:pmr_hh divide = 52 divide = local_var:pmr_va min = 0.5 max = 4 }`)}
${T(1)}}
${canSwitch(b) ? `${T(1)}# switched earlier today: yesterday's earnings no longer fit its methods, so the size it was switched at stands
${T(1)}if = { limit = { has_variable = pmr_t_${b} } ${setL('pmr_thr', `var:pmr_t_${b}`)} }
` : ''}${T(1)}${setL('pmr_sc0', '{ value = local_var:pmr_lv multiply = local_var:pmr_occ multiply = local_var:pmr_thr }')}${CG.length ? `
${T(1)}# the output cut of the building as it stands, the way every candidate is judged (the state's potential supply counted)
${T(1)}${setL('pmr_sc1', 'local_var:pmr_sc0')} ${setL('pmr_nopot', '0')} ${setL('pmr_shv', '0')} ${setL('pmr_shz', '0')} ${CG.map(g => `pmr_mc_sh = { G = ${g} P = ${num(price(g))} O = 0 I = 0 }`).join(' ')} pmr_mc_cut = yes ${setL('pmr_f0', 'local_var:pmr_fc')}` : ''}
}`;
}
const callRead = b => { reads.add(b); return `pmr_mc_read_${b} = yes`; };
// a building's workers, counted cheaply (10.180.6): level x occupancy x the heads of one level on each group's first method
const headsNom = b => allGroups(b).reduce((t, g) => t + flowsOf(g.pms[0]).h, 0);
// the pieces every "profit" script calls: the price formula, one good of one candidate (tradeable / local / fixed price), keeping the
// best candidate's figures, applying a switch, and the start and end of a click
const ALLGOODS = Object.keys(GOODS);
const HELPERS = () => {
  const SG = SWITCH_GOODS();
  // THE COUNTRY'S PROFIT (the 'country' aim): the change of the good's price (a traded good's in the market, a local good's in the state) on
  // what the country's OTHER goods producers sell of it, net of what they buy. local_var:pmr_s, pmr_b and pmr_f hold the figures after the switch.
  const ext = nn => AIM !== 'country' ? '' : `
${T(1)}if = { limit = { OR = { NOT = { local_var:pmr_cs_$G$ = 0 } NOT = { local_var:pmr_cb_$G$ = 0 } } }
${T(2)}${nn}
${T(2)}${setL('pmr_fa1', 'local_var:pmr_f')} ${addL('pmr_s', '{ value = local_var:pmr_cs_$G$ multiply = -1 }')} ${addL('pmr_b', '{ value = local_var:pmr_cb_$G$ multiply = -1 }')}
${T(2)}pmr_mc_pf = yes
${T(2)}${addL('pmr_sc', '{ value = local_var:pmr_fa1 subtract = local_var:pmr_f multiply = $P$ multiply = { value = local_var:pmr_nn subtract = { value = local_var:pmr_o_$G$ multiply = local_var:pmr_ob_$G$ multiply = local_var:pmr_f0 subtract = local_var:pmr_i_$G$ multiply = local_var:pmr_sc0 } } }')}
${T(1)}}`;
  const cand = kind => `pmr_mc_g${kind} = {
${T(1)}# the building's flows of the good per level with the candidate, which itself makes $O$ and buys $I$ of it
${T(1)}${setL('pmr_q1', '{ value = local_var:pmr_o_$G$ subtract = local_var:pmr_co_$G$ add = $O$ }')}
${T(1)}${setL('pmr_r1', '{ value = local_var:pmr_i_$G$ subtract = local_var:pmr_ci_$G$ add = $I$ }')}
${T(1)}# what the switch adds to supply and to demand
${T(1)}${setL('pmr_cs_$G$', '{ value = local_var:pmr_q1 multiply = local_var:pmr_f1 multiply = local_var:pmr_sc1 subtract = { value = local_var:pmr_o_$G$ multiply = local_var:pmr_f0 multiply = local_var:pmr_sc0 } multiply = local_var:pmr_ob_$G$ }')}
${T(1)}${setL('pmr_cb_$G$', '{ value = local_var:pmr_r1 multiply = local_var:pmr_sc1 subtract = { value = local_var:pmr_i_$G$ multiply = local_var:pmr_sc0 } }')}
${T(1)}${setL('pmr_cq_$G$', 'local_var:pmr_q1')} ${setL('pmr_cr_$G$', 'local_var:pmr_r1')}
${kind === 'f' ? `${T(1)}${setL('pmr_p', '1')}` : `${T(1)}# the state's own supply and demand after: yesterday's, what this click has switched so far, this switch
${T(1)}${setL('pmr_s', 'local_var:pmr_cs_$G$')} ${setL('pmr_b', 'local_var:pmr_cb_$G$')}
${T(1)}if = { limit = { exists = sg:$G$ } ${addL('pmr_s', 'sg:$G$.state_goods_production')} ${addL('pmr_b', 'sg:$G$.state_goods_consumption')} }
${T(1)}if = { limit = { has_variable = pmr_ds_$G$ } ${addL('pmr_s', 'var:pmr_ds_$G$')} }
${T(1)}if = { limit = { has_variable = pmr_db_$G$ } ${addL('pmr_b', 'var:pmr_db_$G$')} }
${T(1)}pmr_mc_pf = yes
${kind === 'l' ? `${T(1)}${setL('pmr_p', '{ value = local_var:pmr_f add = 1 }')}
${T(1)}# NO SWITCH INTO A SHORTAGE (BALANCE_FRAMEWORK 10.180.6): a good the candidate buys more of, or makes less of, must keep its demand
${T(1)}# within twice its supply after the switch - here the state's own (a local good)
${T(1)}if = { limit = { OR = { local_var:pmr_cb_$G$ > 0 local_var:pmr_cs_$G$ < 0 } }
${T(2)}${setL('pmr_s2', '{ value = local_var:pmr_s multiply = 2 }')}
${T(2)}if = { limit = { local_var:pmr_s2 < local_var:pmr_b } ${setL('pmr_short', '1')} }
${T(1)}}${ext(`${setL('pmr_nn', '0')} if = { limit = { has_variable = pmr_ns_$G$ } ${setL('pmr_nn', 'var:pmr_ns_$G$')} }`)}` : `${T(1)}${setL('pmr_p', 'local_var:pmr_f')}
${T(1)}# the market's after, and the mix of the two by market access x its price impact
${T(1)}${setL('pmr_s', '{ value = local_var:pmr_ms_$G$ add = local_var:pmr_cs_$G$ }')} ${setL('pmr_b', '{ value = local_var:pmr_mb_$G$ add = local_var:pmr_cb_$G$ }')}
${T(1)}pmr_mc_pf = yes
${T(1)}${setL('pmr_p', '{ value = local_var:pmr_f subtract = local_var:pmr_p multiply = local_var:pmr_k add = local_var:pmr_p add = 1 }')}
${T(1)}# no switch into a shortage: the market's sell orders after the switch under half its buy orders
${T(1)}if = { limit = { OR = { local_var:pmr_cb_$G$ > 0 local_var:pmr_cs_$G$ < 0 } }
${T(2)}${setL('pmr_s2', '{ value = local_var:pmr_s multiply = 2 }')}
${T(2)}if = { limit = { local_var:pmr_s2 < local_var:pmr_b } ${setL('pmr_short', '1')} }
${T(1)}}${ext(setL('pmr_nn', 'local_var:pmr_n_$G$'))}`}`}
${T(1)}${addL('pmr_sc', '{ value = local_var:pmr_q1 multiply = local_var:pmr_ob_$G$ multiply = local_var:pmr_f1 subtract = local_var:pmr_r1 multiply = local_var:pmr_sc1 multiply = local_var:pmr_p multiply = $P$ }')}
}`;
  // THE GDP AIM (BALANCE_FRAMEWORK 10.180.7): the same helpers with another worth. The displayed GDP is the value added of the buildings
  // that make goods at the MARKET's prices (a local good at its state's). A candidate is worth the building's value added at those prices
  // after the switch, every job filled, plus the change of each moved good's price x the net amount of it the country's other goods
  // producers sell (local_var:pmr_n_<good> for a traded good, the state's var:pmr_ns_<good> for a local one; pmr_mc_gdp_init counts them).
  const candG = kind => `pmr_mc_g${kind} = {
${T(1)}# the building's flows of the good per level with the candidate, which itself makes $O$ and buys $I$ of it
${T(1)}${setL('pmr_q1', '{ value = local_var:pmr_o_$G$ subtract = local_var:pmr_co_$G$ add = $O$ }')}
${T(1)}${setL('pmr_r1', '{ value = local_var:pmr_i_$G$ subtract = local_var:pmr_ci_$G$ add = $I$ }')}
${T(1)}# what the switch adds to supply and to demand
${T(1)}${setL('pmr_cs_$G$', '{ value = local_var:pmr_q1 multiply = local_var:pmr_f1 multiply = local_var:pmr_sc1 subtract = { value = local_var:pmr_o_$G$ multiply = local_var:pmr_f0 multiply = local_var:pmr_sc0 } multiply = local_var:pmr_ob_$G$ }')}
${T(1)}${setL('pmr_cb_$G$', '{ value = local_var:pmr_r1 multiply = local_var:pmr_sc1 subtract = { value = local_var:pmr_i_$G$ multiply = local_var:pmr_sc0 } }')}
${T(1)}${setL('pmr_cq_$G$', 'local_var:pmr_q1')} ${setL('pmr_cr_$G$', 'local_var:pmr_r1')}
${kind === 'f' ? `${T(1)}${setL('pmr_p', '1')}` : `${kind === 'l' ? `${T(1)}# the state's own supply and demand after: yesterday's, what this day's presses have switched, this switch
${T(1)}${setL('pmr_s', 'local_var:pmr_cs_$G$')} ${setL('pmr_b', 'local_var:pmr_cb_$G$')}
${T(1)}if = { limit = { exists = sg:$G$ } ${addL('pmr_s', 'sg:$G$.state_goods_production')} ${addL('pmr_b', 'sg:$G$.state_goods_consumption')} }
${T(1)}if = { limit = { has_variable = pmr_ds_$G$ } ${addL('pmr_s', 'var:pmr_ds_$G$')} }
${T(1)}if = { limit = { has_variable = pmr_db_$G$ } ${addL('pmr_b', 'var:pmr_db_$G$')} }
${T(1)}${setL('pmr_nn', '0')} if = { limit = { has_variable = pmr_ns_$G$ } ${setL('pmr_nn', 'var:pmr_ns_$G$')} }` : `${T(1)}# the market's sell and buy orders after
${T(1)}${setL('pmr_s', '{ value = local_var:pmr_ms_$G$ add = local_var:pmr_cs_$G$ }')} ${setL('pmr_b', '{ value = local_var:pmr_mb_$G$ add = local_var:pmr_cb_$G$ }')}
${T(1)}${setL('pmr_nn', 'local_var:pmr_n_$G$')}`}
${T(1)}pmr_mc_pf = yes
${T(1)}${setL('pmr_p', '{ value = local_var:pmr_f add = 1 }')}
${T(1)}# no switch into a shortage (10.180.6): demand within twice the supply after the switch
${T(1)}if = { limit = { OR = { local_var:pmr_cb_$G$ > 0 local_var:pmr_cs_$G$ < 0 } }
${T(2)}${setL('pmr_s2', '{ value = local_var:pmr_s multiply = 2 }')}
${T(2)}if = { limit = { local_var:pmr_s2 < local_var:pmr_b } ${setL('pmr_short', '1')} }
${T(1)}}
${T(1)}# the price the switch moves, on what the country's OTHER goods producers sell of the good, net of what they buy
${T(1)}if = { limit = { OR = { NOT = { local_var:pmr_cs_$G$ = 0 } NOT = { local_var:pmr_cb_$G$ = 0 } } }
${T(2)}${setL('pmr_fa1', 'local_var:pmr_f')} ${addL('pmr_s', '{ value = local_var:pmr_cs_$G$ multiply = -1 }')} ${addL('pmr_b', '{ value = local_var:pmr_cb_$G$ multiply = -1 }')}
${T(2)}pmr_mc_pf = yes
${T(2)}${addL('pmr_sc', '{ value = local_var:pmr_fa1 subtract = local_var:pmr_f multiply = $P$ multiply = { value = local_var:pmr_nn subtract = { value = local_var:pmr_o_$G$ multiply = local_var:pmr_ob_$G$ multiply = local_var:pmr_f0 subtract = local_var:pmr_i_$G$ multiply = local_var:pmr_sc0 } } }')}
${T(1)}}`}
${T(1)}${addL('pmr_sc', '{ value = local_var:pmr_q1 multiply = local_var:pmr_ob_$G$ multiply = local_var:pmr_f1 subtract = local_var:pmr_r1 multiply = local_var:pmr_sc1 multiply = local_var:pmr_p multiply = $P$ }')}
}`;
  // a switch made under the GDP aim also moves the net sales the later candidates are judged on
  const applyG = !NETS ? '' : `
# the GDP and the country aims: the switch is made - the same, and the country's (a traded good) or the state's (a local good) net sales of it move
pmr_mc_applyt = { pmr_mc_apply = { G = $G$ } ${addL('pmr_n_$G$', '{ value = local_var:pmr_xs_$G$ subtract = local_var:pmr_xb_$G$ }')} }
pmr_mc_applyl = { pmr_mc_apply = { G = $G$ } if = { limit = { has_variable = pmr_ns_$G$ } set_variable = { name = pmr_ns_$G$ value = { value = var:pmr_ns_$G$ add = local_var:pmr_xs_$G$ subtract = local_var:pmr_xb_$G$ } days = 1 } } }

# THE GDP AND THE COUNTRY AIMS, THE START OF A CLICK (a country's scope, once): what the country's buildings that make goods sell of every good a switch
# can move, net of what they buy - a traded good over the country (local_var:pmr_n_<good>), a local good in each state (var:pmr_ns_<good>,
# one day). Each building as it stands: its methods, its level, its staff, its throughput and the output cut it suffers today.
pmr_mc_gdp_init = {
${T(1)}if = { limit = { NOT = { has_local_variable = pmr_gdp_on } }
${T(2)}${setL('pmr_gdp_on', '1')}
${T(2)}${SG.filter(g => goodKind(g) === 't').map(g => setL(`pmr_n_${g}`, '0')).join(' ')}
${T(2)}every_scope_state = {
${T(3)}${SG.filter(g => goodKind(g) === 'l').map(g => setL(`pmr_a_${g}`, '0')).join(' ')}
${Object.keys(BLD).filter(makesGoods).map(b => { const gs = goodsOf(b).filter(g => SG.includes(g) && goodKind(g) !== 'f'); return gs.length ? `${T(3)}if = { limit = { ${present(b)} } ${callRead(b)} ${setL('pmr_sz', `{ value = local_var:pmr_lv multiply = b:${b}.occupancy multiply = local_var:pmr_thr }`)} ${gs.map(g => addL(goodKind(g) === 'l' ? `pmr_a_${g}` : `pmr_n_${g}`, `{ value = local_var:pmr_o_${g} multiply = local_var:pmr_ob_${g} multiply = local_var:pmr_fa subtract = local_var:pmr_i_${g} multiply = local_var:pmr_sz }`)).join(' ')} }` : null; }).filter(Boolean).join('\n')}
${SG.filter(g => goodKind(g) === 'l').map(g => `${T(3)}set_variable = { name = pmr_ns_${g} value = local_var:pmr_a_${g} days = 1 }`).join('\n')}
${T(2)}}
${T(1)}}
}
`;
  const C = AIM === 'gdp' ? candG : cand;
  return `# THE PRICE FORMULA: local_var:pmr_b (buy) and local_var:pmr_s (sell) into local_var:pmr_f = price / base - 1
pmr_mc_pf = {
${T(1)}${setL('pmr_f', '0')}
${T(1)}if = { limit = { local_var:pmr_b > 0 local_var:pmr_s > 0 }
${T(2)}if = { limit = { local_var:pmr_b >= local_var:pmr_s } ${setL('pmr_f', '{ value = local_var:pmr_b subtract = local_var:pmr_s divide = local_var:pmr_s max = 1 multiply = 0.75 }')} }
${T(2)}else = { ${setL('pmr_f', '{ value = local_var:pmr_b subtract = local_var:pmr_s divide = local_var:pmr_b min = -1 multiply = 0.75 }')} }
${T(1)}}
${T(1)}else_if = { limit = { local_var:pmr_b > 0 } ${setL('pmr_f', '0.75')} }
${T(1)}else_if = { limit = { local_var:pmr_s > 0 } ${setL('pmr_f', '-0.75')} }
}

# ONE GOOD OF ONE CANDIDATE METHOD (G the good, P its base price, O and I what the candidate makes and buys of it per level): a traded
# good, a local good, a good at a fixed price. Adds the good's worth to local_var:pmr_sc and leaves the candidate's figures in pmr_c*_<good>.
${C('t')}

${C('l')}

${C('f')}

# ONE GOOD THAT CUTS OUTPUT WHEN SHORT (electricity, transportation), for the building with a candidate that makes $O$ and buys $I$ of it
# per level: where the building would buy it, the supply after (the state's own, or what the state could make: var:pmr_pot_<good>)
# against the demand after. No supply: local_var:pmr_shz = 1; under half the demand: its depth x its input value into local_var:pmr_shv.
# local_var:pmr_nopot = 1: yesterday's figures alone (what the building suffers today).
pmr_mc_sh = {
${T(1)}${setL('pmr_r1', '{ value = local_var:pmr_i_$G$ subtract = local_var:pmr_ci_$G$ add = $I$ }')}
${T(1)}if = { limit = { local_var:pmr_r1 > 0 }
${T(2)}${setL('pmr_q1', '{ value = local_var:pmr_o_$G$ subtract = local_var:pmr_co_$G$ add = $O$ }')}
${T(2)}${setL('pmr_s', '{ value = local_var:pmr_q1 multiply = local_var:pmr_sc1 subtract = { value = local_var:pmr_o_$G$ multiply = local_var:pmr_sc0 } multiply = local_var:pmr_ob_$G$ }')}
${T(2)}${setL('pmr_b', '{ value = local_var:pmr_r1 multiply = local_var:pmr_sc1 subtract = { value = local_var:pmr_i_$G$ multiply = local_var:pmr_sc0 } }')}
${T(2)}if = { limit = { exists = sg:$G$ } ${addL('pmr_s', 'sg:$G$.state_goods_production')} ${addL('pmr_b', 'sg:$G$.state_goods_consumption')} }
${T(2)}if = { limit = { local_var:pmr_nopot = 0 }
${T(3)}if = { limit = { has_variable = pmr_ds_$G$ } ${addL('pmr_s', 'var:pmr_ds_$G$')} }
${T(3)}if = { limit = { has_variable = pmr_db_$G$ } ${addL('pmr_b', 'var:pmr_db_$G$')} }
${T(3)}if = { limit = { has_variable = pmr_pot_$G$ var:pmr_pot_$G$ > local_var:pmr_s } ${setL('pmr_s', 'var:pmr_pot_$G$')} }
${T(2)}}
${T(2)}${setL('pmr_s2', '{ value = local_var:pmr_s multiply = 2 }')}
${T(2)}if = { limit = { local_var:pmr_s <= 0 } ${setL('pmr_shz', '1')} }
${T(2)}else_if = { limit = { local_var:pmr_b > 0 local_var:pmr_s2 < local_var:pmr_b }
${T(3)}${addL('pmr_shv', '{ value = local_var:pmr_s multiply = -2 divide = local_var:pmr_b add = 1 multiply = local_var:pmr_r1 multiply = $P$ }')}
${T(2)}}
${T(1)}}
}

# THE OUTPUT CUT of what pmr_mc_sh found, on an input value of local_var:pmr_iv a level: local_var:pmr_fc = what is left of the output
pmr_mc_cut = {
${T(1)}${setL('pmr_fc', '1')}
${T(1)}if = { limit = { local_var:pmr_shz = 1 } ${setL('pmr_fc', '0.25')} }
${T(1)}else_if = { limit = { local_var:pmr_shv > 0 local_var:pmr_iv > 0 } ${setL('pmr_fc', '{ value = local_var:pmr_shv divide = local_var:pmr_iv min = 0.05 max = 0.5 multiply = -1 add = 1 }')} }
}

# WHAT THE STATE COULD MAKE of electricity and of transportation (a state's scope, once a click): every power plant, dam, railway and
# the urban centre on the best method it can use, every job filled, at the building's throughput; var:pmr_pot_<good>, removed at the end
pmr_mc_pot = {
${T(1)}if = { limit = { NOT = { has_variable = pmr_pot_${CUT_GOODS[0]} } }
${CUT_GOODS.map(g => `${T(2)}${setL('pmr_pq', '0')}\n` + Object.keys(BLD).filter(b => canMake(b, g)).map(b => {
  const gs = allGroups(b).map(x => x.pms.map(m => [m, flowsOf(m).o[g] || 0]).filter(([, q]) => q > 0).sort((p, q) => q[1] - p[1])).filter(x => x.length);
  return `${T(2)}if = { limit = { ${present(b)} }\n${T(3)}${setL('pmr_pb', '0')}\n` + gs.map(ms => ms.map(([m, q], i) => `${T(3)}${i ? 'else_if' : 'if'} = { limit = { ${avail(b, m)} } ${addL('pmr_pb', num(q))} }`).join('\n')).join('\n') +
    `\n${T(3)}${addL('pmr_pq', `{ value = local_var:pmr_pb multiply = b:${b}.level multiply = { value = 1 add = b:${b}.modifier:building_throughput_add }${multGoods.includes(g) ? ` multiply = { value = 1 add = b:${b}.modifier:goods_output_${g}_mult min = 0 }` : ''} }`)}\n${T(2)}}`; }).join('\n') +
  `\n${T(2)}set_variable = { name = pmr_pot_${g} value = local_var:pmr_pq days = 1 }`).join('\n')}
${T(1)}}
}

# the candidate is the best so far: keep its figures of the good
pmr_mc_keep = { ${setL('pmr_xs_$G$', 'local_var:pmr_cs_$G$')} ${setL('pmr_xb_$G$', 'local_var:pmr_cb_$G$')} ${setL('pmr_xq_$G$', 'local_var:pmr_cq_$G$')} ${setL('pmr_xr_$G$', 'local_var:pmr_cr_$G$')} }

# the switch is made: remember what it adds to the state's and the market's supply and demand, and the building's new flows
pmr_mc_apply = {
${T(1)}# (what a press leaves lives ONE DAY, in the state and - for the market - in the country: a second press the same day sees the first;
${T(1)}# the game's own figures carry the switch from the next day on, and the game removes the variables then. BALANCE_FRAMEWORK 10.180.5)
${T(1)}if = { limit = { NOT = { local_var:pmr_xs_$G$ = 0 } }
${T(2)}if = { limit = { has_variable = pmr_ds_$G$ } set_variable = { name = pmr_ds_$G$ value = { value = var:pmr_ds_$G$ add = local_var:pmr_xs_$G$ } days = 1 } } else = { set_variable = { name = pmr_ds_$G$ value = local_var:pmr_xs_$G$ days = 1 } }
${T(2)}owner = { if = { limit = { has_variable = pmr_dms_$G$ } set_variable = { name = pmr_dms_$G$ value = { value = var:pmr_dms_$G$ add = local_var:pmr_xs_$G$ } days = 1 } } else = { set_variable = { name = pmr_dms_$G$ value = local_var:pmr_xs_$G$ days = 1 } } }
${T(1)}}
${T(1)}if = { limit = { NOT = { local_var:pmr_xb_$G$ = 0 } }
${T(2)}if = { limit = { has_variable = pmr_db_$G$ } set_variable = { name = pmr_db_$G$ value = { value = var:pmr_db_$G$ add = local_var:pmr_xb_$G$ } days = 1 } } else = { set_variable = { name = pmr_db_$G$ value = local_var:pmr_xb_$G$ days = 1 } }
${T(2)}owner = { if = { limit = { has_variable = pmr_dmb_$G$ } set_variable = { name = pmr_dmb_$G$ value = { value = var:pmr_dmb_$G$ add = local_var:pmr_xb_$G$ } days = 1 } } else = { set_variable = { name = pmr_dmb_$G$ value = local_var:pmr_xb_$G$ days = 1 } } }
${T(1)}}
${T(1)}${addL('pmr_ms_$G$', 'local_var:pmr_xs_$G$')} ${addL('pmr_mb_$G$', 'local_var:pmr_xb_$G$')}
${T(1)}${setL('pmr_o_$G$', 'local_var:pmr_xq_$G$')} ${setL('pmr_i_$G$', 'local_var:pmr_xr_$G$')}
}
${applyG}
# THE START OF A CLICK (a country's scope, once): the market's sell and buy orders of every good a switch can move, and what this
# day's earlier presses added to them
pmr_mc_px_init = {
${T(1)}if = { limit = { NOT = { has_local_variable = pmr_px_on } }
${T(2)}${setL('pmr_px_on', '1')}
${T(2)}${setL('pmr_short', '0')}
${SG.map(g => `${T(2)}${setL(`pmr_ms_${g}`, '0')} ${setL(`pmr_mb_${g}`, '0')} if = { limit = { exists = market.mg:${g} } ${setL(`pmr_ms_${g}`, `market.mg:${g}.market_goods_sell_orders`)} ${setL(`pmr_mb_${g}`, `market.mg:${g}.market_goods_buy_orders`)} } if = { limit = { has_variable = pmr_dms_${g} } ${addL(`pmr_ms_${g}`, `var:pmr_dms_${g}`)} } if = { limit = { has_variable = pmr_dmb_${g} } ${addL(`pmr_mb_${g}`, `var:pmr_dmb_${g}`)} }`).join('\n')}
${T(1)}}
}

# FORGETTING WHAT THE DAY'S PRESSES LEFT (a country's scope). No button calls it: what a press leaves lives one day and the game
# removes it (BALANCE_FRAMEWORK 10.180.5). The probe and the self-test call it between presses that must not see each other.
pmr_mc_px_clean = {
${T(1)}every_scope_state = {
${SG.map(g => `${T(2)}if = { limit = { has_variable = pmr_ds_${g} } remove_variable = pmr_ds_${g} } if = { limit = { has_variable = pmr_db_${g} } remove_variable = pmr_db_${g} }`).join('\n')}
${CUT_GOODS.map(g => `${T(2)}if = { limit = { has_variable = pmr_pot_${g} } remove_variable = pmr_pot_${g} }`).join('\n')}
${T(2)}if = { limit = { has_variable = pmr_dinf } remove_variable = pmr_dinf }
${Object.keys(BLD).filter(canSwitch).map(b => `${T(2)}if = { limit = { has_variable = pmr_t_${b} } remove_variable = pmr_t_${b} } if = { limit = { has_variable = pmr_w_${b} } remove_variable = pmr_w_${b} }`).join('\n')}
${T(1)}}
${SG.map(g => `${T(1)}if = { limit = { has_variable = pmr_dms_${g} } remove_variable = pmr_dms_${g} } if = { limit = { has_variable = pmr_dmb_${g} } remove_variable = pmr_dmb_${g} }`).join('\n')}
}`;
};
// THE WAGE a method's jobs are priced at is local_var:pmr_w, pounds a year per unit of wage weight.
// ⚠ `earnings` is NOT the wage: it is the building's productivity, what it earns over its goods per employee a year (a mill at full staff
// that sells under its inputs reads 0; the probe 20261230_213623). The wages a building pays are what is left of that after its profit:
//   wages a week = earnings × staff ÷ 52 − weekly_profit,   staff = occupancy × level × the heads one level employs under the active methods
//   pmr_w = (earnings × heads − 52 × weekly_profit ÷ (occupancy × level)) ÷ weighted heads        (heads and weights of the ACTIVE methods)
// `pmr_mc_wage_<building>` (a state's scope, the building there) leaves it in local_var:pmr_w1, 0 where it cannot be read (staffed under a
// fifth, or nothing positive left). A building without a reading takes the average of its line's readings in the state, else in the
// country, else nothing (the estimate is then goods only).
const waged = new Set();   // the buildings whose wage effect some script calls
function wageEffect(b) {
  let h0 = 0, w0 = 0; const ifs = [];
  const hw = i => { let h = 0, w = 0; for (const [p, n] of Object.entries(i.emp)) { h += n; w += n * wageWeight(p); } return [h, w]; };
  for (const g of listOf(BLD[b], 'production_method_groups')) {
    const pms = listOf(PMG[g], 'production_methods').map(pm);
    if (pms.length === 1) { const [h, w] = hw(pms[0]); h0 += h; w0 += w; continue; }
    for (const i of pms) {
      const [h, w] = hw(i); if (!h && !w) continue;
      ifs.push(`${T(2)}if = { limit = { is_production_method_active = ${sel(b, i.k)} } change_local_variable = { name = pmr_hh add = ${num(h)} } change_local_variable = { name = pmr_wh add = ${num(w)} } }`);
    }
  }
  return `pmr_mc_wage_${b} = {
${T(1)}set_local_variable = { name = pmr_w1 value = 0 }
${T(1)}if = { limit = { b:${b} = { occupancy >= 0.2 level >= 1 } }
${T(2)}set_local_variable = { name = pmr_hh value = ${num(h0)} }
${T(2)}set_local_variable = { name = pmr_wh value = ${num(w0)} }
${ifs.join('\n')}
${T(2)}if = { limit = { local_var:pmr_wh > 0 }
${T(3)}set_local_variable = { name = pmr_w1 value = {
${T(4)}value = b:${b}.earnings multiply = local_var:pmr_hh
${T(4)}subtract = { value = b:${b}.weekly_profit multiply = 52 divide = b:${b}.occupancy divide = b:${b}.level }
${T(4)}divide = local_var:pmr_wh
${T(4)}min = 0
${T(3)}} }
${T(2)}}
${T(1)}}
${canSwitch(b) ? `${T(1)}# switched earlier today: the wage it was switched at stands (yesterday's earnings no longer fit its methods)
${T(1)}if = { limit = { has_variable = pmr_w_${b} } set_local_variable = { name = pmr_w1 value = var:pmr_w_${b} } }
` : ''}}`;
}
const callWage = b => { waged.add(b); return `pmr_mc_wage_${b} = yes`; };
const wageSum = (l, s, n, ind) => l.b.map(b => `${T(ind)}if = { limit = { ${present(b)} } ${callWage(b)} if = { limit = { local_var:pmr_w1 > 0 } change_local_variable = { name = ${s} add = local_var:pmr_w1 } change_local_variable = { name = ${n} add = 1 } } }`).join('\n');
const wageOwn = b => `${T(3)}${callWage(b)}\n${T(3)}set_local_variable = { name = pmr_w value = local_var:pmr_wst }\n${T(3)}if = { limit = { local_var:pmr_w1 > 0 } set_local_variable = { name = pmr_w value = local_var:pmr_w1 } }`;
// infra: THE INFRASTRUCTURE RULE (the user, 2027-01-01; BALANCE_FRAMEWORK 10.180.5) for a group whose methods add infrastructure
// (railways, ports, street lighting). "Profit" does not choose among them by what they earn: their worth is the infrastructure, and on
// goods and wages alone the less advanced railway method earns more in most states (F388). Where the state uses more infrastructure
// than it has (local_var:pmr_def > 0), the method that adds the most infrastructure is taken, unless a good it buys more of would be
// short after the switch (local_var:pmr_short, set by the goods' helpers); otherwise the group stays.
// NO SWITCH INTO A SHORTAGE, for every group (the user, 2027-01-01; BALANCE_FRAMEWORK 10.180.6): a candidate that would leave a good short
// (demand above twice the supply: the market's for a traded good, the state's own for a local one) is out; the best of the others is taken.
// max: THE SAFE STEP of the primary (10.180.10), the secondary and the automation buttons (the user, 2027-01-01; BALANCE_FRAMEWORK 10.180.8): the furthest method ABOVE
// the active one that leaves no good short (the same test, the same pass and the same one-day memory as "profit"); what it earns is not asked.
function profit(b, g0, ind, log, mode = false) {
  const infra = mode === true, max = mode === 'max';
  const g = max ? climb(b, g0) : g0;
  const T_B = goodsOf(b), CG = cutGoods(b), o = [];
  const F = g.pms.map(flowsOf), INF = g.pms.map(m => pm(m).infra);
  const call = (m, f) => T_B.map(k => `pmr_mc_g${goodKind(k)} = { G = ${k} P = ${num(price(k))} O = ${num(f.o[k] || 0)} I = ${num(f.i[k] || 0)} }`).join(' ');
  // the group's active method: its heads, weights and flows
  o.push(`${T(ind)}${setL('pmr_ah', '0')} ${setL('pmr_aw', '0')} ${setL('pmr_civ', '0')}${infra ? ` ${setL('pmr_ainf', '0')}` : ''} ${T_B.map(k => `${setL(`pmr_co_${k}`, '0')} ${setL(`pmr_ci_${k}`, '0')}`).join(' ')}`);
  g.pms.forEach((m, i) => { const f = F[i]; const parts = [setL('pmr_ah', num(f.h)), setL('pmr_aw', num(f.w)), setL('pmr_civ', num(inputValue(f)))]; if (infra) parts.push(setL('pmr_ainf', num(INF[i])));
    if (max) parts.push(setL('pmr_aidx', i));
    for (const k of T_B) { if (f.o[k]) parts.push(setL(`pmr_co_${k}`, num(f.o[k]))); if (f.i[k]) parts.push(setL(`pmr_ci_${k}`, num(f.i[k]))); }
    o.push(`${T(ind)}${i ? 'else_if' : 'if'} = { limit = { is_production_method_active = ${sel(b, m)} } ${parts.join(' ')} }`); });
  o.push(`${T(ind)}${setL('pmr_best', '-100000000')} ${setL('pmr_pick', '-1')} ${setL('pmr_cur', '0')}${infra ? ` ${setL('pmr_binf', 'local_var:pmr_ainf')}` : ''}`);
  if (max) o.splice(-1 - g.pms.length, 0, `${T(ind)}${setL('pmr_aidx', '999')}`);   // (no active method found: nothing is above it)
  g.pms.forEach((m, i) => {
    const f = F[i];
    if (max && (i === 0 || never(b, g, m))) return;   // the first method is above nothing; an excepted method is never switched to (10.180.9)
    if (infra && !(INF[i] > Math.min(...INF))) return;   // the method with the least infrastructure is never a way out of a deficit
    o.push(infra ? `${T(ind)}if = { limit = { local_var:pmr_def > 0 local_var:pmr_ainf < ${num(INF[i])} ${avail(b, m)} }` : max ? `${T(ind)}if = { limit = { local_var:pmr_aidx < ${i} ${avail(b, m)} }` : `${T(ind)}if = { limit = { ${avail(b, m)} }`);
    o.push(`${T(ind + 1)}${setL('pmr_h1', `{ value = local_var:pmr_hh subtract = local_var:pmr_ah add = ${num(f.h)} }`)} ${setL('pmr_w1m', `{ value = local_var:pmr_wh subtract = local_var:pmr_aw add = ${num(f.w)} }`)} ${setL('pmr_occ1', 'local_var:pmr_occ')}`);
    o.push(`${T(ind + 1)}${setL('pmr_sc1', '{ value = local_var:pmr_lv multiply = local_var:pmr_occ1 multiply = local_var:pmr_thr }')} ${setL('pmr_sc', '0')} ${setL('pmr_short', '0')}`);
    if (CG.length) o.push(`${T(ind + 1)}${setL('pmr_iv', `{ value = local_var:pmr_iv0 subtract = local_var:pmr_civ add = ${num(inputValue(f))} }`)} ${setL('pmr_shv', '0')} ${setL('pmr_shz', '0')} ${CG.map(k => `pmr_mc_sh = { G = ${k} P = ${num(price(k))} O = ${num(f.o[k] || 0)} I = ${num(f.i[k] || 0)} }`).join(' ')} pmr_mc_cut = yes ${setL('pmr_f1', 'local_var:pmr_fc')}`);
    o.push(`${T(ind + 1)}${call(m, f)}`);
    if (AIM !== 'gdp') o.push(`${T(ind + 1)}change_local_variable = { name = pmr_sc subtract = { value = local_var:pmr_w multiply = local_var:pmr_w1m divide = 52 multiply = local_var:pmr_lv multiply = local_var:pmr_occ1 } }`);
    o.push(`${T(ind + 1)}if = { limit = { is_production_method_active = ${sel(b, m)} } ${setL('pmr_cur', 'local_var:pmr_sc')} }`);
    if (log) o.push(`${T(ind + 1)}set_variable = { name = pmr_mc_dbg value = local_var:pmr_sc }`,
      `${T(ind + 1)}set_variable = { name = pmr_mc_dbg7 value = local_var:pmr_f1 }`,
      `${T(ind + 1)}debug_log = "PMR_MC|SCORE|[THIS.GetState.GetNameNoFormatting]|${b}|${g.g}|${m}|[THIS.GetState.MakeScope.Var('pmr_mc_dbg').GetValue|2]|[THIS.GetState.MakeScope.Var('pmr_mc_dbg7').GetValue|3]"`);
    o.push(`${T(ind + 1)}if = { limit = { ${infra ? `local_var:pmr_short = 0 local_var:pmr_binf < ${num(INF[i])}` : max ? 'local_var:pmr_short = 0' : 'local_var:pmr_short = 0 local_var:pmr_sc > local_var:pmr_best'} } ${infra ? setL('pmr_binf', num(INF[i])) : setL('pmr_best', 'local_var:pmr_sc')} ${setL('pmr_pick', i)} ${setL('pmr_xocc', 'local_var:pmr_occ1')} ${setL('pmr_xhh', 'local_var:pmr_h1')} ${setL('pmr_xwh', 'local_var:pmr_w1m')}${CG.length ? ` ${setL('pmr_xf', 'local_var:pmr_f1')} ${setL('pmr_xiv', 'local_var:pmr_iv')}` : ''} ${T_B.map(k => `pmr_mc_keep = { G = ${k} }`).join(' ')} }`);
    o.push(`${T(ind)}}`);
  });
  if (infra) {   // the method with the most infrastructure that makes nothing short: taken, whatever it earns
    o.push(`${T(ind)}${setL('pmr_gain', '{ value = local_var:pmr_binf subtract = local_var:pmr_ainf }')} ${setL('pmr_need', 'local_var:pmr_def')} ${setL('pmr_did', '0')}`);
    o.push(`${T(ind)}if = { limit = { local_var:pmr_pick >= 0 }`);
  } else if (max) {   // the furthest method above the active one that makes nothing short: taken, whatever it earns
    o.push(`${T(ind)}${setL('pmr_gain', '{ value = local_var:pmr_pick subtract = local_var:pmr_aidx }')} ${setL('pmr_need', '0')} ${setL('pmr_did', '0')}`);
    o.push(`${T(ind)}if = { limit = { local_var:pmr_pick >= 0 }`);
  } else {
  // a really tiny gain is refused: under 1% of what the building earns a week, or under a pound
  o.push(`${T(ind)}${setL('pmr_gain', '{ value = local_var:pmr_best subtract = local_var:pmr_cur }')} ${setL('pmr_need', AIM === 'gdp' ? `{ value = local_var:pmr_cur multiply = ${MARGIN} }` : `{ value = b:${b}.weekly_profit multiply = ${MARGIN} }`)} ${setL('pmr_did', '0')}`);
  o.push(`${T(ind)}if = { limit = { local_var:pmr_need < 0 } ${setL('pmr_need', '{ value = local_var:pmr_need multiply = -1 }')} }`);
  o.push(`${T(ind)}if = { limit = { local_var:pmr_need < 1 } ${setL('pmr_need', '1')} }`);
  o.push(`${T(ind)}if = { limit = { local_var:pmr_gain > local_var:pmr_need }`);
  }
  g.pms.forEach((m, i) => o.push(`${T(ind + 1)}if = { limit = { local_var:pmr_pick = ${i} NOT = { is_production_method_active = ${sel(b, m)} } } activate_production_method = ${sel(b, m)} ${setL('pmr_did', '1')} }`));
  o.push(`${T(ind)}}`);
  if (log) o.push(`${T(ind)}${['pmr_pick', 'pmr_gain', 'pmr_need', 'pmr_thr', 'pmr_did', 'pmr_w', 'pmr_occ'].map((v, n) => `set_variable = { name = pmr_mc_dbg${n || ''} value = local_var:${v} }`).join(' ')}`,
    `${T(ind)}debug_log = "PMR_MC|PICK|[THIS.GetState.GetNameNoFormatting]|${b}|${g.g}|${[0, 1, 2, 3, 4, 5, 6].map(n => `[THIS.GetState.MakeScope.Var('pmr_mc_dbg${n || ''}').GetValue|3]`).join('|')}"`);
  o.push(`${T(ind)}if = { limit = { local_var:pmr_did = 1 } ${T_B.map(k => `pmr_mc_apply${NETS && goodKind(k) !== 'f' ? goodKind(k) : ''} = { G = ${k} }`).join(' ')} ${setL('pmr_hh', 'local_var:pmr_xhh')} ${setL('pmr_wh', 'local_var:pmr_xwh')} ${setL('pmr_occ', 'local_var:pmr_xocc')}${CG.length ? ` ${setL('pmr_f0', 'local_var:pmr_xf')} ${setL('pmr_iv0', 'local_var:pmr_xiv')}` : ''} ${setL('pmr_sc0', '{ value = local_var:pmr_lv multiply = local_var:pmr_occ multiply = local_var:pmr_thr }')} set_variable = { name = pmr_t_${b} value = local_var:pmr_thr days = 1 } set_variable = { name = pmr_w_${b} value = local_var:pmr_w days = 1 }${infra ? ` ${setL('pmr_dig', '{ value = local_var:pmr_gain multiply = local_var:pmr_lv }')} ${addL('pmr_def', '{ value = local_var:pmr_dig multiply = -1 }')} if = { limit = { has_variable = pmr_dinf } set_variable = { name = pmr_dinf value = { value = var:pmr_dinf add = local_var:pmr_dig } days = 1 } } else = { set_variable = { name = pmr_dinf value = local_var:pmr_dig days = 1 } }` : ''} }`);
  return o.join('\n');
}
const ACTIONS = {
  // (a main group with nothing to climb to - the two early artillery rungs, iron and the excepted bronze - has no click either)
  latest_safe: (b, g) => g.cls === 'main' && ladder(b, g, 'last', 3) ? (canSwitch(b) ? profit(b, g, 3, false, 'max') : ladder(b, g, 'last', 3)) : null,
  latest: (b, g) => g.cls === 'main' ? ladder(b, g, 'last', 3) : null,
  // (a building the estimate cannot read - it makes no goods - is stepped to the furthest method by the safe step too: trade centres, a skyscraper)
  auto_safe: (b, g) => g.cls === 'automation' ? (canSwitch(b) ? profit(b, g, 3, false, 'max') : ladder(b, g, 'last', 3)) : null,
  sec_safe: (b, g) => g.cls === 'secondary' ? (canSwitch(b) ? profit(b, g, 3, false, 'max') : ladder(b, g, 'last', 3)) : null,
  auto_all: (b, g) => g.cls === 'automation' ? ladder(b, g, 'last', 3) : null,
  auto_none: (b, g) => g.cls === 'automation' ? ladder(b, g, 'first', 3) : null,
  sec_all: (b, g) => g.cls === 'secondary' ? ladder(b, g, 'last', 3) : null,
  sec_none: (b, g) => g.cls === 'secondary' ? ladder(b, g, 'first', 3) : null,
  profit: (b, g) => !makesGoods(b) ? null : g.pure ? profit(b, g, 3, false) : g.infra ? profit(b, g, 3, false, true) : null,
};
const WAGED = new Set(['profit', 'latest_safe', 'auto_safe', 'sec_safe']);   // the actions that run the pass of "profit": prices, the smallest first, the one-day memory
const stats = Object.fromEntries(Object.keys(ACTIONS).map(a => [a, 0]));
const does = new Set();   // `${action}_${line id}` where the action has something to switch: every other button is drawn disabled
function lineEffect(name, l, fn, count, withWage) {
  const body = [], used = [];
  for (const b of l.b) {
    const gs = G.get(b).map(g => fn(b, g)).filter(Boolean);
    if (!gs.length) continue;
    if (count) stats[count] += gs.length;
    used.push(b);
    body.push(`${T(2)}if = { limit = { ${present(b)} }\n${withWage && canSwitch(b) ? wageOwn(b) + '\n' + T(3) + callRead(b) + '\n' : ''}${gs.join('\n')}\n${T(2)}}`);
  }
  if (!body.length) return `${name} = { }`;   // the line has nothing of this kind: its button is drawn disabled
  if (count) does.add(`${count}_${l.id}`);
  const states = bs => `${T(2)}limit = { OR = { ${bs.map(present).join(' ')} } }`;
  if (!withWage) return `${name} = {\n${T(1)}every_scope_state = {\n${states(used)}\n${body.join('\n')}\n${T(1)}}\n}`;
  const zero = (ind, ...vs) => vs.map(v => `${T(ind)}set_local_variable = { name = ${v} value = 0 }`).join('\n');
  const mean = (ind, out, s, n) => `${T(ind)}if = { limit = { local_var:${n} > 0 } set_local_variable = { name = ${out} value = { value = local_var:${s} divide = local_var:${n} } } }`;
  return `${name} = {
${T(1)}pmr_mc_px_init = yes${NETS ? `\n${T(1)}pmr_mc_gdp_init = yes` : ''}
${zero(1, 'pmr_wcs', 'pmr_wcn', 'pmr_wc')}
${T(1)}every_scope_state = {
${states(l.b)}
${wageSum(l, 'pmr_wcs', 'pmr_wcn', 2)}
${T(1)}}
${mean(1, 'pmr_wc', 'pmr_wcs', 'pmr_wcn')}
${T(1)}# THE SMALLEST FIRST (10.180.6): the states by the line's workers there, thousands
${T(1)}ordered_scope_state = {
${states(used)}
${T(2)}order_by = { value = 0 ${l.b.map(b => `if = { limit = { ${present(b)} } subtract = { value = b:${b}.level multiply = b:${b}.occupancy multiply = ${num(headsNom(b) / 1000)} } }`).join(' ')} }
${T(2)}max = 100000 check_range_bounds = no
${zero(2, 'pmr_wss', 'pmr_wsn')}
${wageSum(l, 'pmr_wss', 'pmr_wsn', 2)}
${T(2)}set_local_variable = { name = pmr_wst value = local_var:pmr_wc }
${mean(2, 'pmr_wst', 'pmr_wss', 'pmr_wsn')}
${AIM === 'gdp' ? '' : `${T(2)}set_local_variable = { name = pmr_k value = { value = market_access multiply = modifier:state_market_access_price_impact } }`}${used.some(b => cutGoods(b).length) ? `\n${T(2)}pmr_mc_pot = yes` : ''}${used.some(b => G.get(b).some(g => g.infra)) ? `\n${T(2)}# the infrastructure the state is short of: its usage over what it has, less what this day's presses have added\n${T(2)}set_local_variable = { name = pmr_def value = { value = infrastructure_usage subtract = infrastructure } } if = { limit = { has_variable = pmr_dinf } change_local_variable = { name = pmr_def subtract = var:pmr_dinf } }` : ''}
${body.join('\n')}
${T(1)}}
}`;
}
// THE LOCK is a country variable. A line that starts unlocked is locked while `pmr_mc_lock_<line>` is set; a line that starts locked
// (config/building_lines.json `default_locked`) is locked until `pmr_mc_free_<line>` is set. So no script has to run at the campaign start.
const isLocked = l => l.locked0 ? `NOT = { has_variable = pmr_mc_free_${l.id} }` : `has_variable = pmr_mc_lock_${l.id}`;
const doLock = l => l.locked0 ? `remove_variable = pmr_mc_free_${l.id}` : `set_variable = pmr_mc_lock_${l.id}`;
const doUnlock = l => l.locked0 ? `set_variable = pmr_mc_free_${l.id}` : `remove_variable = pmr_mc_lock_${l.id}`;
// THE SMALLEST FIRST (the user, 2027-01-01; BALANCE_FRAMEWORK 10.180.6): "profit" on several lines takes them by the country's workers in
// them, the smallest first (so that a scarce good goes to as many as it can before the next switch would leave it short). The sizes
// (thousands of workers, a locked line -1) are counted once; then the smallest line not yet done is called, as many times as there are lines.
function smallestFirst(name, ls, call, extra = '', post = '') {
  const bs = ls.flatMap(l => l.b.map(b => [l, b]));
  return `${name} = {
${extra}${ls.map(l => `${T(1)}${setL(`pmr_ls_${l.id}`, '0')} if = { limit = { ${isLocked(l)} } ${setL(`pmr_ls_${l.id}`, '-1')} }`).join('\n')}
${T(1)}every_scope_state = {
${bs.map(([l, b]) => `${T(2)}if = { limit = { ${present(b)} local_var:pmr_ls_${l.id} >= 0 } ${addL(`pmr_ls_${l.id}`, `{ value = b:${b}.level multiply = b:${b}.occupancy multiply = ${num(headsNom(b) / 1000)} }`)} }`).join('\n')}
${T(1)}}
${T(1)}while = { count = ${ls.length}
${T(2)}${setL('pmr_lmin', '100000000')} ${setL('pmr_larg', '-1')}
${ls.map((l, i) => `${T(2)}if = { limit = { local_var:pmr_ls_${l.id} >= 0 local_var:pmr_ls_${l.id} < local_var:pmr_lmin } ${setL('pmr_lmin', `local_var:pmr_ls_${l.id}`)} ${setL('pmr_larg', i)} }`).join('\n')}
${ls.map((l, i) => `${T(2)}${i ? 'else_if' : 'if'} = { limit = { local_var:pmr_larg = ${i} } ${setL(`pmr_ls_${l.id}`, '-1')} ${call(l)} }`).join('\n')}
${T(1)}}
${post}}`;
}
const HEAD = `# AUTO-GENERATED by tools/emit_method_controls.mjs - do not edit by hand. The one-button production method controls (BALANCE_FRAMEWORK 10.180).\n`;
const eff = [HEAD], sgui = [HEAD];
for (const a of Object.keys(ACTIONS)) {
  for (const l of lines) {
    eff.push(lineEffect(`pmr_mc_${a}_${l.id}`, l, ACTIONS[a], a, WAGED.has(a)));
    sgui.push(`pmr_mc_${a}_${l.id} = { scope = country effect = { pmr_mc_${a}_${l.id} = yes } }`);
  }
  // a button above the list acts on the unlocked lines of the view the panel shows (vanilla's development / rural / urban filter), or on
  // every unlocked line when the panel shows all buildings (the user, 2026-12-30)
  for (const v of ['all', ...VIEWS]) {
    const ls = lines.filter(l => (v === 'all' || l.view === v) && does.has(`${a}_${l.id}`));
    eff.push(WAGED.has(a) ? smallestFirst(`pmr_mc_${a}_all_${v}`, ls, l => `pmr_mc_${a}_${l.id} = yes`, '') : `pmr_mc_${a}_all_${v} = {\n${ls.map(l => `${T(1)}if = { limit = { NOT = { ${isLocked(l)} } } pmr_mc_${a}_${l.id} = yes }`).join('\n')}\n}`);
    sgui.push(`pmr_mc_${a}_all_${v} = { scope = country effect = { pmr_mc_${a}_all_${v} = yes } }`);
  }
}
for (const l of lines) sgui.push(`pmr_mc_lock_${l.id} = { scope = country effect = { if = { limit = { ${isLocked(l)} } ${doUnlock(l)} } else = { ${doLock(l)} } } }`);
// "lock all" and "unlock all" act on the lines of the view the panel shows (vanilla's development / rural / urban filter), or on every line
for (const v of ['all', ...VIEWS]) {
  const ls = lines.filter(l => v === 'all' || l.view === v);
  sgui.push(`pmr_mc_lock_all_${v} = { scope = country effect = {\n${ls.map(l => `${T(1)}${doLock(l)}`).join('\n')}\n} }`);
  // the whole view, the lines that start locked included (the user, 2027-01-02: "the lock/unlock definitely should affect the whole view";
  // until then 'unlock all' skipped the lines that start locked, which read as a button that does not work)
  sgui.push(`pmr_mc_unlock_all_${v} = { scope = country effect = {\n${ls.map(l => `${T(1)}${doUnlock(l)}`).join('\n')}\n} }`);
}

const put = (rel, text) => { const p = join(MOD, rel); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, '\uFEFF' + text, 'utf8'); };
// (a probe build names every button effect it runs in debug.log, so a click in the game shows which effect the interface called:
// a plain click, a shift-click and a right-click of one button are three effects)
const named = e => PROBE ? e.replace(/^(pmr_mc_([a-z0-9_]+)) = \{\n/, (m, n, x) => `${n} = {\n${T(1)}debug_log = "PMR_MC|RUN|${x}"\n`) : e;
const flush = () => put('common/scripted_effects/zzz_pm_rehaul_method_controls.txt', eff.map(named).join('\n\n') + '\n\n' + HELPERS() + '\n\n' + [...waged].map(wageEffect).join('\n\n') + '\n\n' + [...reads].map(readEffect).join('\n\n') + '\n');
flush();
put('common/scripted_guis/zzz_pm_rehaul_method_controls.txt', sgui.join('\n') + '\n');

// ---------------------------------------------------------------- the self-test (a probe build only)
if (SELFTEST) {
  const has = id => lines.find(l => l.id === id) || (() => { throw new Error(`emit_method_controls: the self-test needs the line ${id}`); })();
  const watched = ['textile', 'furniture', 'staple_crops'].map(has);
  if (watched.some(l => l.locked0)) throw new Error('emit_method_controls: the self-test watches lines that start unlocked');
  const dump = step => watched.flatMap(l => l.b.map(b => {
    const rows = G.get(b).flatMap(g => g.pms.flatMap(m => [
      `${T(4)}if = { limit = { is_production_method_active = ${sel(b, m)} } debug_log = "PMR_MC|ON|${step}|[THIS.GetState.GetNameNoFormatting]|${b}|${g.g}|${g.cls}|${m}" }`,
      `${T(4)}if = { limit = { ${avail(b, m)} } debug_log = "PMR_MC|CAN|${step}|[THIS.GetState.GetNameNoFormatting]|${b}|${g.g}|${g.cls}|${m}" }`,
    ]));
    return rows.length ? `${T(3)}if = { limit = { ${present(b)} }\n${rows.join('\n')}\n${T(3)}}` : null;
  }).filter(Boolean)).join('\n');
  const every = body => `${T(2)}every_scope_state = {\n${body}\n${T(2)}}`;
  const tex = has('textile');
  const dbgProfit = watched.map(l => lineEffect(`pmr_mc_selftest_profit_${l.id}`, l, (b, g) => g.pure && makesGoods(b) ? profit(b, g, 3, true) : null, null, true)).join('\n\n');
  const priced = ['fabric', 'clothes', 'tools', 'coal'];
  const prices = every(`${T(3)}if = { limit = { OR = { ${watched.flatMap(l => l.b).map(present).join(' ')} } }\n` + priced.map(g =>
    `${T(4)}if = { limit = { exists = sg:${g} } set_variable = { name = pmr_mc_dbg value = sg:${g}.state_goods_pricier } debug_log = "PMR_MC|PRICE|[THIS.GetState.GetNameNoFormatting]|${g}|[THIS.GetState.MakeScope.Var('pmr_mc_dbg').GetValue|3]" }\n` +
    `${T(4)}else = { debug_log = "PMR_MC|PRICE|[THIS.GetState.GetNameNoFormatting]|${g}|none" }`).join('\n') + '\n' +
    watched.flatMap(l => l.b).map(b => `${T(4)}if = { limit = { ${present(b)} } ${callWage(b)} ` +
      [['', `b:${b}.earnings`], ['2', `b:${b}.occupancy`], ['3', `b:${b}.weekly_profit`], ['4', `b:${b}.level`], ['5', 'local_var:pmr_w1']].map(([n, v]) => `set_variable = { name = pmr_mc_dbg${n} value = ${v} }`).join(' ') +
      ` debug_log = "PMR_MC|EARN|[THIS.GetState.GetNameNoFormatting]|${b}|earn|[THIS.GetState.MakeScope.Var('pmr_mc_dbg').GetValue|2]|occ|[THIS.GetState.MakeScope.Var('pmr_mc_dbg2').GetValue|2]|profit|[THIS.GetState.MakeScope.Var('pmr_mc_dbg3').GetValue|2]|level|[THIS.GetState.MakeScope.Var('pmr_mc_dbg4').GetValue|0]|wage|[THIS.GetState.MakeScope.Var('pmr_mc_dbg5').GetValue|3]" }`).join('\n') +
    `\n${T(3)}}`);
  const PB = tex.b.find(b => /dye_workshops/.test(b)) || tex.b[1];   // a tier-1 textile mill: Britain holds its technology in 1836
  const pbGroups = listOf(BLD[PB], 'production_method_groups').map(g => ({ g, pms: listOf(PMG[g], 'production_methods') }));
  const says = (step, what, trig) => `${T(3)}if = { limit = { ${trig} } debug_log = "PMR_MC|PLAN|${step}|${what}|yes" } else = { debug_log = "PMR_MC|PLAN|${step}|${what}|no" }`;
  const planned = step => `${T(2)}every_scope_state = {\n${T(3)}limit = { has_variable = pmr_mc_planned }\n` + [
    `${T(3)}debug_log = "PMR_MC|PLAN|${step}|state|[THIS.GetState.GetNameNoFormatting]"`,
    says(step, 'has_building', `has_building = ${PB}`),
    says(step, 'any_scope_building', `any_scope_building = { is_building_type = ${PB} }`),
    says(step, 'exists_b', `exists = b:${PB}`),
    says(step, 'level_ge_1', `any_scope_building = { is_building_type = ${PB} level >= 1 }`),
    says(step, 'under_construction', `any_scope_building = { is_building_type = ${PB} is_under_construction = yes }`),
    ...pbGroups.flatMap(g => g.pms.flatMap(m => [
      `${T(3)}if = { limit = { is_production_method_active = ${sel(PB, m)} } debug_log = "PMR_MC|PLAN|${step}|ON|${g.g}|${m}" }`,
      `${T(3)}if = { limit = { can_activate_production_method = ${sel(PB, m)} } debug_log = "PMR_MC|PLAN|${step}|CAN|${g.g}|${m}" }`,
    ])),
    `${T(3)}if = { limit = { exists = b:${PB} } set_variable = { name = pmr_mc_dbg value = b:${PB}.earnings } debug_log = "PMR_MC|PLAN|${step}|earnings|[THIS.GetState.MakeScope.Var('pmr_mc_dbg').GetValue|2]" }`,
  ].join('\n') + `\n${T(2)}}`;
  const wageDump = step => `${T(2)}set_variable = { name = pmr_mc_dbg value = local_var:pmr_wc }\n${T(2)}debug_log = "PMR_MC|WAGE|${step}|country|[THIS.GetCountry.MakeScope.Var('pmr_mc_dbg').GetValue|3]"`;
  put('common/scripted_effects/zzz_pm_rehaul_method_controls_selftest.txt', HEAD + '# THE SELF-TEST (a probe build): never in a release.\n\n' + dbgProfit + '\n');
  put('common/on_actions/zzz_pm_rehaul_method_controls_selftest.txt', HEAD + `# THE SELF-TEST (a probe build): never in a release.

on_monthly_pulse_country = { on_actions = { pmr_mc_selftest2 pmr_mc_selftest } }

pmr_mc_selftest = {
	trigger = {
		exists = c:${SELFTEST}
		this = c:${SELFTEST}
		game_date >= 1836.2.1
		NOT = { has_variable = pmr_mc_selftest_done }
	}
	effect = {
		set_variable = pmr_mc_selftest_done
		debug_log = "PMR_MC|BEGIN|[THIS.GetCountry.GetNameNoFormatting]|[TimeKeeper.GetCurrentDate.GetString]"
		random_scope_state = {
			limit = { is_incorporated = yes NOT = { has_building = ${PB} } NOT = { any_scope_building = { is_building_type = ${PB} } } }
			set_variable = pmr_mc_planned
			start_building_construction = ${PB}
		}
${planned('queued')}
${every(dump('before'))}
${prices}
		pmr_mc_latest_textile = yes
${every(dump('latest_textile'))}
		pmr_mc_sec_none_textile = yes
		pmr_mc_auto_none_textile = yes
${every(dump('none_textile'))}
		pmr_mc_selftest_profit_textile = yes
		pmr_mc_px_clean = yes
${every(dump('profit_textile'))}
		set_variable = pmr_mc_lock_textile
		pmr_mc_latest_all_all = yes
${every(dump('latest_all_textile_locked'))}
		remove_variable = pmr_mc_lock_textile
		debug_log = "PMR_MC|MARK|scores_for_profit_all"
${watched.map(l => `		pmr_mc_selftest_profit_${l.id} = yes`).join('\n')}
		pmr_mc_px_clean = yes
		pmr_mc_profit_all_all = yes
${every(dump('profit_all'))}
${wageDump('after_profit_all')}
${planned('after_actions')}
		# the buttons by view: everything off everywhere, then the rural view's "auto +" and "extra +"
		pmr_mc_auto_none_all_all = yes
		pmr_mc_sec_none_all_all = yes
${every(dump('none_all'))}
		pmr_mc_auto_all_all_rural = yes
		pmr_mc_sec_all_all_rural = yes
${every(dump('plus_rural'))}
		debug_log = "PMR_MC|END"
	}
}

# a month later: the planned plant again, the line's own buttons on it, and what stays
pmr_mc_selftest2 = {
	trigger = {
		exists = c:${SELFTEST}
		this = c:${SELFTEST}
		has_variable = pmr_mc_selftest_done
		NOT = { has_variable = pmr_mc_selftest2_done }
	}
	effect = {
		set_variable = pmr_mc_selftest2_done
		debug_log = "PMR_MC|BEGIN2|[TimeKeeper.GetCurrentDate.GetString]"
${planned('month2')}
		pmr_mc_latest_textile = yes
${planned('month2_latest')}
		pmr_mc_sec_none_textile = yes
		pmr_mc_auto_none_textile = yes
${planned('month2_none')}
		pmr_mc_selftest_profit_textile = yes
		pmr_mc_px_clean = yes
${wageDump('month2_profit')}
${planned('month2_profit')}
		# the same effect in the COUNTRY's scope: does it reach a planned building, and what does it do to the other states' mills
${pbGroups.filter(g => g.pms.length > 1).map(g => `		activate_production_method = ${sel(PB, g.pms[g.pms.length - 1])}`).join('\n')}
${planned('month2_country')}
${every(dump('month2_country'))}
		every_scope_state = { limit = { has_variable = pmr_mc_dbg } remove_variable = pmr_mc_dbg }
${['2', '3', '4', '5'].map(n => `		every_scope_state = { limit = { has_variable = pmr_mc_dbg${n} } remove_variable = pmr_mc_dbg${n} }`).join('\n')}
		if = { limit = { has_variable = pmr_mc_dbg } remove_variable = pmr_mc_dbg }
		debug_log = "PMR_MC|END2"
	}
}
`);
  flush();   // the self-test may call a wage effect no button calls
}

// ---------------------------------------------------------------- THE PROBE (a probe build only)
// For a campaign loaded in the game on a COPY of the build (MODDING_NOTES "Running a script on a loaded campaign"): the console's
// `event pmr_px.<n>` runs one of these for the played country, and tools/testbed/harvest_px_log.mjs collects the PMR_PX / PMR_MC lines
// into the case folder tools/profit_button_model.mjs reads.
//   pmr_px.1 .. .8     the prices: every state's market access, price impact, infrastructure and its usage (ST), whether the day's memory
//                      is there (MEM), production, consumption and price of every good, and
//                      the market's orders, under the labels a .. h
//   pmr_px.11 .. .18   the buildings: level, occupancy, earnings, weekly profit, throughput modifier, each good's own output bonus (OB) and
//                      active methods, labels a .. h
//   pmr_px.21          "profit" on every unlocked line (the button above the list, all buildings), every score and pick logged
//   pmr_px.22          the same press as the button makes it, nothing logged
//   pmr_px.23          forgets what the day's presses left (no button does: it lives one day), for presses that must not see each other
//   pmr_px.31          a good's own output bonus as the country's and each state's scope read it (the buildings' dump logs the building's)
if (PROBE) {
  const SV = n => `[THIS.GetState.MakeScope.Var('pmr_d${n}').GetValue|3]`, CV = n => `[THIS.GetCountry.MakeScope.Var('pmr_d${n}').GetValue|3]`;
  const setV = (n, v) => `set_variable = { name = pmr_d${n} value = ${v} }`;
  const prices = L => `debug_log = "PMR_PX|BEGIN|${L}|[THIS.GetCountry.GetNameNoFormatting]|[TimeKeeper.GetCurrentDate.GetString]"
every_scope_state = {
${T(1)}${setV(1, 'market_access')} ${setV(2, 'modifier:state_market_access_price_impact')}
${T(1)}${setV(3, 'infrastructure')} ${setV(4, 'infrastructure_usage')}
${T(1)}debug_log = "PMR_PX|ST|${L}|[THIS.GetState.GetNameNoFormatting]|${SV(1)}|${SV(2)}|${SV(3)}|${SV(4)}"
${T(1)}${setV(1, '0')} ${setV(2, '0')} ${setV(3, '0')} if = { limit = { has_variable = pmr_pot_${CUT_GOODS[0]} } ${setV(1, '1')} } if = { limit = { has_variable = pmr_dinf } ${setV(2, 'var:pmr_dinf')} } if = { limit = { OR = { ${SWITCH_GOODS().map(g => `has_variable = pmr_ds_${g} has_variable = pmr_db_${g}`).join(' ')} } } ${setV(3, '1')} }
${T(1)}debug_log = "PMR_PX|MEM|${L}|[THIS.GetState.GetNameNoFormatting]|${SV(1)}|${SV(2)}|${SV(3)}"
${ALLGOODS.map(g => `${T(1)}if = { limit = { exists = sg:${g} } ${setV(1, `sg:${g}.state_goods_production`)} ${setV(2, `sg:${g}.state_goods_consumption`)} ${setV(3, `sg:${g}.state_goods_pricier`)} debug_log = "PMR_PX|SG|${L}|[THIS.GetState.GetNameNoFormatting]|${g}|${SV(1)}|${SV(2)}|${SV(3)}" }`).join('\n')}
}
${ALLGOODS.map(g => `if = { limit = { exists = market.mg:${g} } ${setV(1, `market.mg:${g}.market_goods_buy_orders`)} ${setV(2, `market.mg:${g}.market_goods_sell_orders`)} ${setV(3, `market.mg:${g}.market_goods_pricier`)} debug_log = "PMR_PX|MG|${L}|${g}|${CV(1)}|${CV(2)}|${CV(3)}" }`).join('\n')}
debug_log = "PMR_PX|END|${L}"`;
  const buildings = L => `debug_log = "PMR_PX|BEGIN|${L}|[THIS.GetCountry.GetNameNoFormatting]|[TimeKeeper.GetCurrentDate.GetString]"
every_scope_state = {
${Object.keys(BLD).map(b => `${T(1)}if = { limit = { has_building = ${b} } ${setV(1, `b:${b}.level`)} ${setV(2, `b:${b}.occupancy`)} ${setV(3, `b:${b}.earnings`)} ${setV(4, `b:${b}.weekly_profit`)} ${setV(5, `b:${b}.modifier:building_throughput_add`)} debug_log = "PMR_PX|BD|${L}|[THIS.GetState.GetNameNoFormatting]|${b}|${SV(1)}|${SV(2)}|${SV(3)}|${SV(4)}|${SV(5)}"
` + multGoods.filter(g => canMake(b, g)).map(g => `${T(2)}${setV(6, `b:${b}.modifier:goods_output_${g}_mult`)} debug_log = "PMR_PX|OB|${L}|[THIS.GetState.GetNameNoFormatting]|${b}|${g}|${SV(6)}"\n`).join('') + allGroups(b).filter(g => g.pms.length > 1).flatMap(g => g.pms).map(m => `${T(2)}if = { limit = { is_production_method_active = ${sel(b, m)} } debug_log = "PMR_PX|PM|${L}|[THIS.GetState.GetNameNoFormatting]|${b}|${m}" }`).join('\n') + `\n${T(1)}}`).join('\n')}
}
debug_log = "PMR_PX|END|${L}"`;
  const LABELS = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
  const logged = lines.filter(l => !l.locked0 && does.has(`profit_${l.id}`));
  const effs = [];
  LABELS.forEach(L => { effs.push(`pmr_px_prices_${L} = {\n${prices(L)}\n}`); effs.push(`pmr_px_buildings_${L} = {\n${buildings(L)}\n}`); });
  for (const l of logged) effs.push(lineEffect(`pmr_px_profit_${l.id}`, l, (b, g) => !makesGoods(b) ? null : g.pure ? profit(b, g, 3, true) : g.infra ? profit(b, g, 3, true, true) : null, null, true));
  effs.push(smallestFirst('pmr_px_press', logged, l => `pmr_px_profit_${l.id} = yes`,
    `${T(1)}debug_log = "PMR_PX|PRESS|logged|[THIS.GetCountry.GetNameNoFormatting]|[TimeKeeper.GetCurrentDate.GetString]"\n${T(1)}debug_log = "PMR_MC|INFRA|${AIM === 'gdp' ? 'v6' : AIM === 'country' ? 'v7' : 'v5'}"\n`,
    `${T(1)}every_scope_state = { limit = { has_variable = pmr_pot_${CUT_GOODS[0]} } ${CUT_GOODS.map((g, i) => setV(i + 1, `var:pmr_pot_${g}`)).join(' ')} debug_log = "PMR_MC|POT|[THIS.GetState.GetNameNoFormatting]|${CUT_GOODS.map((g, i) => SV(i + 1)).join('|')}" }\n${T(1)}debug_log = "PMR_PX|PRESSED|logged"\n`));
  effs.push(`pmr_px_forget = {\n${T(1)}pmr_mc_px_clean = yes\n${T(1)}debug_log = "PMR_PX|FORGOT|[THIS.GetCountry.GetNameNoFormatting]|[TimeKeeper.GetCurrentDate.GetString]"\n}`);
  // where a good's own output bonus can be read: the state's scope and the country's beside the building's (pmr_px.31; its own effect, so that a scope the game refuses breaks nothing else)
  effs.push(`pmr_px_scopes = {\n${T(1)}debug_log = "PMR_PX|BEGIN|scopes|[THIS.GetCountry.GetNameNoFormatting]|[TimeKeeper.GetCurrentDate.GetString]"\n${multGoods.map(g => `${T(1)}${setV(1, `modifier:goods_output_${g}_mult`)} debug_log = "PMR_PX|OBC|${g}|${CV(1)}"`).join('\n')}\n${T(1)}every_scope_state = {\n${multGoods.map(g => `${T(2)}${setV(1, `modifier:goods_output_${g}_mult`)} debug_log = "PMR_PX|OBS|[THIS.GetState.GetNameNoFormatting]|${g}|${SV(1)}"`).join('\n')}\n${T(1)}}\n${T(1)}debug_log = "PMR_PX|END|scopes"\n}`);
  effs.push(`pmr_px_press_plain = {\n${T(1)}debug_log = "PMR_PX|PRESS|plain|[THIS.GetCountry.GetNameNoFormatting]|[TimeKeeper.GetCurrentDate.GetString]"\n${T(1)}pmr_mc_profit_all_all = yes\n}`);
  put('common/scripted_effects/zzz_pm_rehaul_method_controls_probe.txt', HEAD + '# THE PROBE (a probe build): never in a release.\n\n' + effs.join('\n\n') + '\n');
  const ev = (n, e) => `pmr_px.${n} = {\n${T(1)}type = country_event\n${T(1)}hidden = yes\n${T(1)}immediate = { ${e} = yes }\n}`;
  put('events/zzz_pm_rehaul_method_controls_probe.txt', HEAD + '# THE PROBE (a probe build): never in a release.\nnamespace = pmr_px\n\n' +
    [...LABELS.map((L, i) => ev(i + 1, `pmr_px_prices_${L}`)), ...LABELS.map((L, i) => ev(i + 11, `pmr_px_buildings_${L}`)), ev(21, 'pmr_px_press'), ev(22, 'pmr_px_press_plain'), ev(23, 'pmr_px_forget'), ev(31, 'pmr_px_scopes')].join('\n\n') + '\n');
  flush();   // the probe may call a wage or read effect no button calls
}

// ---------------------------------------------------------------- the texts
// English in every language until the localization pass (ROADMAP "The localization pass").
// a planned building (no finished level) is out of reach of every button (F383) and stays so by ruling (BALANCE_FRAMEWORK 10.180.2)
const NOT_PLANNED = '\\n\\nA building with no finished level yet is not switched: set its methods on its own row.';
const TEXT0 = {
  PMR_MC_LABEL: 'Methods',
  PMR_MC_BTN_PROFIT: 'Profit', PMR_MC_BTN_LATEST: 'Primary', PMR_MC_BTN_SEC: 'Secondary', PMR_MC_BTN_AUTO: 'Automation',
  PMR_MC_BTN_LOCK_ALL: 'Lock', PMR_MC_BTN_UNLOCK_ALL: 'Unlock',
  PMR_MC_TT_PROFIT_ALL: '#header Most profitable methods#!\\nIn every line of the view you are in (all buildings, development, rural or urban) that is not locked, each building switches to the methods with which it is estimated to earn most at the prices after the switch: its state\'s and its market\'s supply and demand with the building\'s new output and purchases, and with every switch this press has already made. One pass: the lines from the smallest by workers, in a line the states from the smallest.\\n\\nNo switch is made that would leave a good short (demand above twice its supply). A good\'s own output bonus is counted, and so is the output a building loses to a shortage of electricity or transportation.\\n\\nAn estimate: every method is valued with all its jobs filled at today\'s wages (a shortage of labour is not counted), a gain under 1% of the building\'s weekly profit is left alone, what buyers and other producers do next is not counted, and a building decided early in the pass is not asked again. A method that adds jobs starts short of hands: output, and GDP with it, can dip for some weeks until the jobs are filled.\\n\\nRailways, ports and street lighting are not chosen by what they earn: where a state uses more infrastructure than it has, the method that adds the most infrastructure is taken. Other methods whose worth is not their goods, and buildings that make no goods, are left alone.\\n\\nWhat a press switched is remembered for the rest of the day: a second press the same day builds on the first.',
  PMR_MC_TT_LATEST_ALL: '#header Latest primary methods#!\\nIn every line of the view you are in (all buildings, development, rural or urban) that is not locked:\\n\\n#bold Click#!: each building raises its main method as far as it can without leaving a good short: after the switch no good it buys more of, or makes less of, may have demand above twice its supply. The lines are taken from the smallest by workers, in a line the states from the smallest, and every switch this press has already made is counted. A method already further is not stepped down.\\n\\n#bold Shift-click#!: each building switches its main method to the latest one it can use, whatever that does to supply (a method that needs electricity only where the state makes some).\\n\\nSecondary lines and automation stay as they are. The bronze guns of the early artillery works are never chosen.',
  PMR_MC_TT_SEC_ALL: '#header Secondary and luxury methods#!\\nIn every line of the view you are in (all buildings, development, rural or urban) that is not locked:\\n\\n#bold Click#!: each building raises its secondary lines (luxuries, canning, dynamite and the like) as far as it can without leaving a good short: after the switch no good it buys more of, or makes less of, may have demand above twice its supply. The lines are taken from the smallest by workers, in a line the states from the smallest, and every switch this press has already made is counted. A line already further is not stepped down.\\n\\n#bold Shift-click#!: each building switches its secondary lines to the furthest method it can use, whatever that does to supply (a method that needs electricity only where the state makes some).\\n\\n#bold Right-click#!: secondary lines off.\\n\\nOn the staple farms the orchards count as the furthest line, and sugar beets are never switched to.',
  PMR_MC_TT_AUTO_ALL: '#header Automation and transportation#!\\nIn every line of the view you are in (all buildings, development, rural or urban) that is not locked:\\n\\n#bold Click#!: each building raises its labour-saving methods (automation, and transport by rail or road) as far as it can without leaving a good short: after the switch no good it buys more of may have demand above twice its supply. The lines are taken from the smallest by workers, in a line the states from the smallest, and every switch this press has already made is counted. A method already further is not stepped down.\\n\\n#bold Shift-click#!: each building switches to the most labour-saving methods it can use, whatever that does to supply (a method that needs electricity only where the state makes some).\\n\\n#bold Right-click#!: labour-saving methods off.',
  PMR_MC_TT_LOCK_ALL: '#header Lock all#!\\nLocks every line of the view you are in (all buildings, development, rural or urban): the buttons of this row leave a locked line as it is.',
  PMR_MC_TT_UNLOCK_ALL: '#header Unlock all#!\\nUnlocks every line of the view you are in (all buildings, development, rural or urban): the buttons of this row act on every line again.',
  PMR_MC_H_PROFIT: '£', PMR_MC_H_LATEST: '>>', PMR_MC_H_AUTO: 'A', PMR_MC_H_SEC: 'S', PMR_MC_H_BUILD: '+',
  PMR_MC_TT_OPEN: 'Click to show or hide this line\'s buildings.',
  PMR_MC_TT_PROFIT: '#header Most profitable methods#!\\nEvery building of this line switches to the methods with which it is estimated to earn most at the prices after the switch: what it makes, what it buys and whom it employs, with its state\'s and its market\'s supply and demand moved by the switch and by the switches this press has already made. Every method is valued with all its jobs filled at today\'s wages, with each good\'s own output bonus, and with the output lost to a shortage of electricity or transportation the state cannot cure by a switch of its power plants and railways (no other shortage is counted). A gain under 1% of the building\'s weekly profit is left alone; what buyers and other producers do next is not counted. A method that adds jobs starts short of hands, so output can dip until the jobs are filled. A railway, a port or street lighting is switched only where the state is short of infrastructure: to the method that adds the most. No switch is made that would leave a good short (demand above twice its supply); the states are taken from the smallest.',
  PMR_MC_TT_LATEST: '#header Latest primary methods#!\\n#bold Click#!: every building of this line raises its main method as far as it can without leaving a good short (demand above twice its supply after the switch); the states are taken from the smallest.\\n#bold Shift-click#!: to the latest main method it can use, whatever that does to supply (a method that needs electricity only where the state makes some).\\nSecondary lines and automation stay as they are. The bronze guns of the early artillery works are never chosen.',
  PMR_MC_TT_AUTO: '#header Automation and transportation#!\\n#bold Click#!: every building of this line raises its labour-saving methods as far as it can without leaving a good short (demand above twice its supply after the switch); the states are taken from the smallest.\\n#bold Shift-click#!: to the most labour-saving methods it can use, whatever that does to supply (a method that needs electricity only where the state makes some).\\n#bold Right-click#!: labour-saving methods off.',
  PMR_MC_TT_SEC: '#header Secondary and luxury methods#!\\n#bold Click#!: every building of this line raises its secondary lines as far as it can without leaving a good short (demand above twice its supply after the switch); the states are taken from the smallest.\\n#bold Shift-click#!: to the furthest method it can use, whatever that does to supply (a method that needs electricity only where the state makes some).\\n#bold Right-click#!: secondary lines off.\\nOn the staple farms the orchards count as the furthest line, and sugar beets are never switched to.',
  PMR_MC_TT_LOCK: '#header Lock#!\\nA locked line is left as it is by the buttons above the list. Its own buttons still work.',
  PMR_MC_TT_BUILD: '#header Build#!\\nBuild or expand the newest plant of this line that you have the technology for.',
  PMR_MC_TT_NOTHING: 'Nothing of this kind to switch on this line.',
};

// THE GDP AIM (a test variant, 10.180.7): the same button under another name
if (AIM === 'gdp') Object.assign(TEXT0, {
  PMR_MC_BTN_PROFIT: 'GDP', PMR_MC_H_PROFIT: 'G',
  PMR_MC_TT_PROFIT_ALL: '#header Methods for the highest GDP#!\\nIn every line of the view you are in (all buildings, development, rural or urban) that is not locked, each building switches to the methods with which the country\'s GDP is estimated to be highest: the building\'s value added at the market\'s prices after the switch, and what the switch\'s price change does to the country\'s other buildings that make or buy the same goods. One pass: the lines from the smallest by workers, in a line the states from the smallest; every switch this press has already made is counted.\\n\\nNo switch is made that would leave a good short (demand above twice its supply). A good\'s own output bonus is counted, and so is the output a building loses to a shortage of electricity or transportation.\\n\\nAn estimate: every method is valued with all its jobs filled, and wages are not a cost to it, so a method that saves labour is worth nothing here and one that adds jobs is taken whether or not the hands are there. A gain under 1% of the building\'s value added is left alone; what buyers and other producers do next is not counted.\\n\\nRailways, ports and street lighting are not chosen by this: where a state uses more infrastructure than it has, the method that adds the most infrastructure is taken. Other methods whose worth is not their goods, and buildings that make no goods, are left alone.\\n\\nWhat a press switched is remembered for the rest of the day: a second press the same day builds on the first.',
  PMR_MC_TT_PROFIT: '#header Methods for the highest GDP#!\\nEvery building of this line switches to the methods with which the country\'s GDP is estimated to be highest: the building\'s value added at the market\'s prices after the switch, and what the price change does to the country\'s other buildings. Every method is valued with all its jobs filled; wages are not a cost to it. No switch is made that would leave a good short (demand above twice its supply); the states are taken from the smallest. A railway, a port or street lighting is switched only where the state is short of infrastructure.',
});
if (AIM === 'country') for (const k of ['PMR_MC_TT_PROFIT_ALL', 'PMR_MC_TT_PROFIT']) TEXT0[k] += '\\n\\nA switch that moves a good\'s price is also charged or credited with what that does to the country\'s other buildings that make or buy the good.';
const TEXT = Object.fromEntries(Object.entries(TEXT0).map(([k, v]) => [k, /^PMR_MC_TT_(PROFIT|LATEST|AUTO|SEC)/.test(k) ? v + NOT_PLANNED : v]));

// ONE TAG PER BUILDING KEY: `<key>_pmr_mc` is the id of its line. A row of the list reads it with
// Localize(Concatenate(BuildingType.GetKey, '_pmr_mc')) to tell whether it belongs under the line's header.
const tags = Object.keys(BLD).map(k => ` ${k}_pmr_mc:0 "${lineOf.get(k)}"`);

const tierOf = new Map();   // building key -> "T1" / "T1-2"
for (const ind of CFG.industries) {
  if (ind.disabled) continue;
  for (const t of ind.tiers || []) {
    if (t.method_of) continue;
    const eras = (ind.tiers || []).filter(x => x.key === t.key || x.method_of === t.key).map(x => x.era);
    if (eras.some(e => !Number.isInteger(e))) throw new Error(`emit_method_controls: ${t.key} has a tier without a number`);
    const lo = Math.min(...eras), hi = Math.max(...eras);
    tierOf.set(t.key, lo === hi ? `T${lo}` : `T${lo}-${hi}`);
  }
}
// a line of one industry's tiers shows a chip per tier; every other line shows its total
const tiered = l => l.b.length > 1 && (l.nom.industries || []).length === 1 && !(l.nom.buildings || []).length && !(l.nom.groups || []).length;
const CHIPS = 4;
for (const l of lines) if (tiered(l) && l.b.length > CHIPS) throw new Error(`emit_method_controls: the tiered line ${l.id} has ${l.b.length} buildings; the header draws ${CHIPS} chips`);

for (const lang of CFG.languages) {
  const van = new Map([...rd(join(GAME, 'localization', lang, `buildings_l_${lang}.yml`)).replace(/\r\n/g, '\n').matchAll(/^ *((?:building|bg)_\w+):\d* "(.*)"/gm)].map(m => [m[1], m[2]]));
  const names = [];
  for (const l of lines) {
    let name;
    if (l.nom.name) name = l.nom.name;
    else if (l.nom.name_from) name = van.get(l.nom.name_from);
    else { const own = l.b.filter(x => van.has(x)); if (own.length === 1) name = van.get(own[0]); }
    if (!name) throw new Error(`emit_method_controls: no name for the line ${l.id} in ${lang} (give it name or name_from in config/building_lines.json)`);
    if (/["\\]/.test(name)) throw new Error(`emit_method_controls: the name of the line ${l.id} in ${lang} holds a quote or a backslash`);
    names.push(` PMR_MC_LN_${l.id}:0 "${name}"`);
  }
  put(`localization/${lang}/zzz_pm_rehaul_method_controls_l_${lang}.yml`,
    `l_${lang}:\n${Object.entries(TEXT).map(([k, v]) => ` ${k}:0 "${v}"`).join('\n')}\n${tags.join('\n')}\n${names.join('\n')}\n`);
}

// ---------------------------------------------------------------- the interface
// Two of vanilla's TYPES are defined again in a file that sorts first: the game keeps the first definition of a type (as
// gui/000_pmr_company_types.gui relies on), so the 4,256-line gui/building_browser_panel.gui is not owned. Each is copied from the installed
// game at build time and changed in one place, and every cut must find exactly one match.
//   building_browser_bulk_actions_line   vanilla's line (kept under a name of ours) with the method toolbar under it; the side panel and
//                                        the registry both draw it
//   compact_building_browser_panel       the side panel, with its flat list of building types replaced by the list of LINES
// Vanilla's own list item (buildings_production_method_item, gui/production_methods.gui) is used as it is for a line's rows, so the fleet
// panel, which draws the same item, is untouched.
const vgui = rd(join(GAME, 'gui', 'building_browser_panel.gui')).replace(/\r\n/g, '\n');
function typeBody(src, head, what) {   // the text between the braces of the one definition that starts with `head`
  const at = src.split(head);
  if (at.length !== 2) throw new Error(`emit_method_controls: ${what} is defined ${at.length - 1} times in gui/building_browser_panel.gui (expected 1)`);
  let depth = 1, i = 0;
  for (; i < at[1].length && depth > 0; i++) { if (at[1][i] === '{') depth++; else if (at[1][i] === '}') depth--; }
  if (depth) throw new Error(`emit_method_controls: ${what} does not close`);
  return at[1].slice(0, i - 1);
}
const vanillaLine = typeBody(vgui, '\ttype building_browser_bulk_actions_line = building_browser_filter_line {', 'vanilla\'s bulk-actions line');
if (!vanillaLine.includes('building_browser_bulk_toggles') || !vanillaLine.includes('"bulk_line_size"')) throw new Error('emit_method_controls: vanilla\'s bulk-actions line no longer holds its toggles or its size block');
let panel = typeBody(vgui, '\ttype compact_building_browser_panel = default_block_window_two_lines {', 'vanilla\'s side panel');
{
  const DM = 'datamodel = "[BuildingBrowserPanel.GetBuildingBrowserBuildingTypeItems]"';
  if (panel.split(DM).length !== 2) throw new Error(`emit_method_controls: vanilla's side panel lists its building types ${panel.split(DM).length - 1} times (expected 1)`);
  const at = panel.indexOf(DM), open = panel.lastIndexOf('flowcontainer = {', at);
  if (open < 0) throw new Error('emit_method_controls: the side panel\'s list is no flowcontainer');
  let depth = 0, i = open + 'flowcontainer = '.length;
  for (; i < panel.length; i++) { if (panel[i] === '{') depth++; else if (panel[i] === '}') { depth--; if (!depth) { i++; break; } } }
  const list = panel.slice(open, i);
  if (!list.includes(DM) || !list.includes('buildings_production_method_item = {') || list.split('datamodel =').length !== 2) throw new Error('emit_method_controls: the side panel\'s list is not the block expected (one datamodel, vanilla\'s item in it)');
  panel = panel.slice(0, open) + 'pmr_mc_list = {}' + panel.slice(i);
}
const atVars = vgui.split('\n').filter(l => /^@\w+\s*=/.test(l)).map(l => l.split('#')[0].trimEnd());
if (!atVars.some(l => l.startsWith('@panel_width_plus_14 '))) throw new Error('emit_method_controls: gui/building_browser_panel.gui no longer defines @panel_width_plus_14');

const scope = 'GuiScope.SetRoot( GetPlayer.MakeScope ).End';
const exec = name => `"[GetScriptedGui('${name}').Execute( ${scope} )]"`;
// (a shift-click is read through vanilla's `click_modifiers = { ondefault onshift }` block, as gui/companies_panel.gui does; a bare
// `onshift` beside `onclick` is ignored without a word, and the click runs `onclick`: found by pressing, 2027-01-01)
const btn = (label, onclick, tt, w, onshift = null, onright = null) => `\t\tbutton = {
\t\t\tusing = default_button
\t\t\tsize = { ${w} 28 }
\t\t\ttext = "${label}"
\t\t\tusing = fontsize_small
\t\t\talign = center|nobaseline
\t\t\t${onshift ? `click_modifiers = {\n\t\t\t\tondefault = ${onclick}\n\t\t\t\tonshift = ${onshift}\n\t\t\t}` : `onclick = ${onclick}`}${onright ? `\n\t\t\tonrightclick = ${onright}` : ''}
\t\t\ttooltip = "${tt}"
\t\t\tusing = tooltip_ne
\t\t}`;
// the view the panel is in, as the suffix of the scripted GUI that locks or unlocks its lines
const yesF = v => `BuildingBrowserPanel.IsFilterYes('is_${v}')`;
const VIEW_SUFFIX = VIEWS.reduceRight((rest, v) => `Select_CString(${yesF(v)}, '_${v}', ${rest})`, `'_all'`);
const execView = name => `"[GetScriptedGui(Concatenate('${name}', ${VIEW_SUFFIX})).Execute( ${scope} )]"`;

// ---- one line of the list
// THE HEADER is drawn while at least one of the line's buildings is in the list the panel's filters leave (its own country's or not): the
// rows below it are markers, one per building type of the panel's list, visible for the line's own types that have buildings, and the
// header counts them. A marker draws vanilla's row only while the line is open (an empty datamodel builds no widget), so a closed line
// costs one marker per building type and no row.
const any = xs => xs.reduce((a, b) => `Or(${a}, ${b})`);
const BT = k => `GetBuildingType('${k}')`;
const lv = k => `${BT(k)}.GetNumLevelsInCountryRaw(GetPlayer.Self)`;
const pos = x => `GreaterThan_int32(${x}, '(int32)0')`;
const MAXSUM = 16;   // a header adds up the levels of at most this many buildings; a longer line (the great projects) shows no number
function lineBlock(l) {
  const OPEN = `GetVariableSystem.Exists('pmr_mc_open_${l.id}')`;
  const LOCKED = l.locked0 ? `Not(GetPlayer.MakeScope.Var('pmr_mc_free_${l.id}').IsSet)` : `GetPlayer.MakeScope.Var('pmr_mc_lock_${l.id}').IsSet`;
  const others = VIEWS.filter(v => v !== l.view);
  const IN_VIEW = `Not(Or(${any(others.map(yesF))}, BuildingBrowserPanel.IsFilterNo('is_${l.view}')))`;
  const mini = (a, label, tt, right, shift) => {
    const on = does.has(`${a}_${l.id}`), onR = right && does.has(`${right}_${l.id}`), onS = on && shift && does.has(`${shift}_${l.id}`);
    return `						pmr_mc_mini = {
							text = "${label}"
${!on ? '							enabled = no' : onS ? `							click_modifiers = {\n								ondefault = ${exec(`pmr_mc_${a}_${l.id}`)}\n								onshift = ${exec(`pmr_mc_${shift}_${l.id}`)}\n							}` : `							onclick = ${exec(`pmr_mc_${a}_${l.id}`)}`}
${onR ? `							onrightclick = ${exec(`pmr_mc_${right}_${l.id}`)}\n` : ''}							tooltip = "${on ? tt : 'PMR_MC_TT_NOTHING'}"
						}`;
  };
  // the build button: the newest building of the line the player has the technology for (one industry's tiers, or a line of one building)
  const canBuild = k => `And(${BT(k)}.HasRequiredTechnologiesInCountry(GetPlayer.Self), Or(${BT(k)}.IsBuildable, ${BT(k)}.IsExpandable))`;
  const plus = (tiered(l) || l.b.length === 1) ? l.b.map((k, j) => {
    const later = l.b.slice(j + 1).map(canBuild);
    return `							pmr_mc_mini = {
								visible = "[${later.length ? `And(${canBuild(k)}, Not(${any(later)}))` : canBuild(k)}]"
								text = "PMR_MC_H_BUILD"
								onclick = "[${BT(k)}.ActivateExpansionLens]"
								tooltip = "PMR_MC_TT_BUILD"
								using = select_button_sound
							}`;
  }).join('\n') : '';
  const count = tiered(l) ? l.b.map(k => `							textbox = {
								visible = "[${pos(lv(k))}]"
								raw_text = "${tierOf.get(k)} #v [${lv(k)}]#!"
								using = pmr_mc_count
							}`).join('\n')
    : l.b.length <= MAXSUM ? `							textbox = {
								raw_text = "#v [${l.b.map(lv).reduce((a, b) => `Add_int32(${a}, ${b})`)}]#!"
								using = pmr_mc_count
							}` : '';
  return `			flowcontainer = {
				direction = vertical
				ignoreinvisible = yes
				visible = "[${IN_VIEW}]"

				flowcontainer = {
					visible = "[GreaterThan_int32(PdxGuiWidget.AccessParent.FindChild('pmr_mc_rows').CountVisibleChildren, '(int32)0')]"
					direction = vertical
					margin_bottom = 5

					widget = {
						size = { @panel_width_plus_14 44 }

						button = {
							size = { 100% 100% }
							using = default_button
							onclick = "[GetVariableSystem.Toggle('pmr_mc_open_${l.id}')]"
							tooltip = "PMR_MC_TT_OPEN"
							using = tooltip_ne
						}
						button = {
							using = expand_arrow
							visible = "[Not(${OPEN})]"
							position = { 4 0 }
							parentanchor = left|vcenter
							alwaystransparent = yes
						}
						button = {
							using = expand_arrow_expanded
							visible = "[${OPEN}]"
							position = { 4 0 }
							parentanchor = left|vcenter
							alwaystransparent = yes
						}
						icon = {
							texture = "[${BT(l.b[0])}.GetIcon]"
							size = { 36 36 }
							position = { 32 0 }
							parentanchor = left|vcenter
							alwaystransparent = yes
						}

						flowcontainer = {
							position = { 74 0 }
							parentanchor = left|vcenter
							direction = vertical
							spacing = 1

							textbox = {
								raw_text = "#v [Localize('PMR_MC_LN_${l.id}')]#!"
								autoresize = yes
								maximumsize = { 280 -1 }
								elide = right
								align = left|nobaseline
								alwaystransparent = yes
							}
							flowcontainer = {
								spacing = 8
								ignoreinvisible = yes
${count}
							}
						}

						# the buttons: always six slots, so that they line up from line to line (a line without a build button keeps its slot empty)
						flowcontainer = {
							position = { -6 0 }
							parentanchor = right|vcenter
							spacing = 3

${mini('latest_safe', 'PMR_MC_H_LATEST', 'PMR_MC_TT_LATEST', null, 'latest')}
${mini('profit', 'PMR_MC_H_PROFIT', 'PMR_MC_TT_PROFIT')}
${mini('sec_safe', 'PMR_MC_H_SEC', 'PMR_MC_TT_SEC', 'sec_none', 'sec_all')}
${mini('auto_safe', 'PMR_MC_H_AUTO', 'PMR_MC_TT_AUTO', 'auto_none', 'auto_all')}
						pmr_mc_mini = {
							onclick = ${exec(`pmr_mc_lock_${l.id}`)}
							tooltip = "PMR_MC_TT_LOCK"

							icon = {
								visible = "[${LOCKED}]"
								texture = "gfx/interface/buttons/button_icons/lock.dds"
								size = { 20 20 }
								parentanchor = center
								alwaystransparent = yes
							}
							icon = {
								visible = "[Not(${LOCKED})]"
								texture = "gfx/interface/buttons/button_icons/unlock.dds"
								size = { 20 20 }
								parentanchor = center
								alpha = 0.5
								alwaystransparent = yes
							}
						}
						widget = {
							size = { 28 28 }
${plus}
						}
						}
					}
				}

				flowcontainer = {
					name = "pmr_mc_rows"
					direction = vertical
					ignoreinvisible = yes
					datamodel = "[BuildingBrowserPanel.GetBuildingBrowserBuildingTypeItems]"

					item = {
						flowcontainer = {
							visible = "[And(EqualTo_string(Localize(Concatenate(BuildingBrowserBuildingTypeItem.GetBuildingType.GetKey, '_pmr_mc')), '${l.id}'), Not(IsDataModelEmpty(BuildingBrowserBuildingTypeItem.GetBuildings)))]"
							direction = vertical
							datamodel = "[DataModelFirst(BuildingBrowserBuildingTypeItem.GetBuildings, Select_int32(${OPEN}, '(int32)1', '(int32)0'))]"

							item = {
								flowcontainer = {
									margin_bottom = 5

									buildings_production_method_item = {}
								}
							}
						}
					}
				}
			}`;
}

put('gui/000_pmr_method_controls.gui', `# PM & TECH REHAUL (tools/emit_method_controls.mjs): the method toolbar under vanilla's bulk-actions line, and the side panel's list with one
# line per industry (BALANCE_FRAMEWORK 10.180, config/building_lines.json). The file name sorts first on purpose: the game keeps the first
# definition of a type.
${atVars.join('\n')}

template pmr_mc_count {
	autoresize = yes
	align = left|nobaseline
	parentanchor = vcenter
	using = fontsize_small
	alwaystransparent = yes
}

types pmr_method_controls {
	type pmr_mc_vanilla_bulk_actions_line = building_browser_filter_line {${vanillaLine}}

	type building_browser_bulk_actions_line = flowcontainer {
		direction = vertical
		spacing = 4

		pmr_mc_vanilla_bulk_actions_line = {}

		pmr_mc_toolbar = {
			parentanchor = hcenter
		}
	}

	type pmr_mc_toolbar = flowcontainer {
		spacing = 3
		margin_bottom = 4

		textbox = {
			text = "PMR_MC_LABEL"
			autoresize = yes
			align = left|nobaseline
			parentanchor = vcenter
			margin_right = 4
			using = fontsize_small
		}

${[
  btn('PMR_MC_BTN_LATEST', execView('pmr_mc_latest_safe_all'), 'PMR_MC_TT_LATEST_ALL', 66, execView('pmr_mc_latest_all')),
  btn('PMR_MC_BTN_PROFIT', execView('pmr_mc_profit_all'), 'PMR_MC_TT_PROFIT_ALL', 56),
  btn('PMR_MC_BTN_SEC', execView('pmr_mc_sec_safe_all'), 'PMR_MC_TT_SEC_ALL', 84, execView('pmr_mc_sec_all_all'), execView('pmr_mc_sec_none_all')),
  btn('PMR_MC_BTN_AUTO', execView('pmr_mc_auto_safe_all'), 'PMR_MC_TT_AUTO_ALL', 88, execView('pmr_mc_auto_all_all'), execView('pmr_mc_auto_none_all')),
  btn('PMR_MC_BTN_LOCK_ALL', execView('pmr_mc_lock_all'), 'PMR_MC_TT_LOCK_ALL', 52),
  btn('PMR_MC_BTN_UNLOCK_ALL', execView('pmr_mc_unlock_all'), 'PMR_MC_TT_UNLOCK_ALL', 62),
].join('\n\n')}
	}

	type pmr_mc_mini = button {
		using = default_button
		size = { 28 28 }
		using = fontsize_small
		align = center|nobaseline
		using = tooltip_ne
	}

	type compact_building_browser_panel = default_block_window_two_lines {${panel}}

	type pmr_mc_list = flowcontainer {
		direction = vertical
		ignoreinvisible = yes

${lines.map(lineBlock).join('\n\n')}
	}
}
`);

// ---------------------------------------------------------------- what was written, and what was left alone
const nB = lines.reduce((s, l) => s + l.b.length, 0);
console.log(`emit_method_controls: ${lines.length} lines over ${nB} buildings (every building of the build); group actions - ${Object.entries(stats).map(([a, n]) => `${a} ${n}`).join(', ')}`);
for (const v of VIEWS) console.log(`  ${v}: ` + lines.filter(l => l.view === v).map(l => `${l.id}(${l.b.length})${l.locked0 ? '*' : ''}`).join(' '));
console.log('  * starts locked');
const idle = lines.filter(l => !Object.keys(ACTIONS).some(a => does.has(`${a}_${l.id}`)));
console.log(`  lines with nothing to switch (their method buttons are drawn disabled): ${idle.map(l => l.id).join(' ') || 'none'}`);
const noGoods = lines.flatMap(l => l.b).filter(b => !makesGoods(b));
console.log(`  "profit" leaves ${noGoods.length} building(s) alone that make no goods: ${noGoods.map(b => b.replace('building_', '')).join(' ')}`);
const choices = [...new Set([...G].flatMap(([b, gs]) => makesGoods(b) ? gs.filter(g => g.cls === 'choice').map(g => g.g.replace(/^pmg_/, '')) : []))];
console.log(`  social choices "profit" may switch (goods and jobs only; every other button leaves them): ${choices.join(' ') || 'none'}`);
const impure = [...G].flatMap(([b, gs]) => gs.filter(g => !g.pure).map(g => `${b.replace('building_', '')}:${g.g.replace(/^pmg_/, '')}`));
console.log(`  "profit" leaves ${impure.length} group(s) alone (a method there carries more than goods and jobs): ${impure.join(' ')}`);
console.log('  modifiers other than goods and jobs on the lines\' methods: ' + [...extra].sort().join(' '));
if (SELFTEST) console.log(`  ⚠ SELF-TEST for ${SELFTEST} emitted: a probe build, never a release`);
if (PROBE) console.log('  ⚠ THE PROBE of a loaded campaign emitted (events pmr_px.1 .. .31): a probe build, never a release');
