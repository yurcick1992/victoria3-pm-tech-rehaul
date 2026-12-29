#!/usr/bin/env node
// ONE-BUTTON PRODUCTION METHOD CONTROLS (the user, 2026-12-29, BALANCE_FRAMEWORK §10.180). Config `ui.method_controls: true` (absent = nothing).
//
//   node tools/emit_method_controls.mjs <modDir> [configPath]
//
// STAGE ONE of the buildings-list rework: the scripts every button runs, the scripted GUIs that call them, their texts, and a toolbar on
// vanilla's buildings panel. The collapsed list (one line per industry) is stage two and uses the same scripts.
//
// A LINE is what the list will show as one entry: an industry of the book with all its tiers (crafts included; a merged rung is a method of
// its host, not a building), the grain farms as one family, the plantations as another (§10.180 option C), and each other economic building
// of the groups in SINGLE below. Government, military, subsistence, monuments, canals, dams, trade centres, manor houses and financial
// districts get no line and are never touched: their methods are policy, not production choices.
//
// A METHOD GROUP of a line's building is classed from the files the game will load (the built mod over the game):
//   skipped     ownership; a social choice (CHOICE below: slavery and working conditions, clergy, serfdom ...); a group with one method
//   main        the building's first group
//   automation  any other group that holds a labour-saving method (tools/lib_automation_methods.mjs, the build's one definition)
//   secondary   every other group
// THE ACTIONS, each as a scripted effect `pmr_mc_<action>_<line>` in a country's scope, walking its states:
//   latest      every classed group to the furthest method the state can activate (`can_activate_production_method`), main group first
//   auto_all / auto_none    the automation groups to the furthest / the first method
//   sec_all / sec_none      the secondary groups to the furthest / the first method
//   profit      every classed group whose methods are goods and jobs only (PURE below) to the method with the best estimate:
//               Σ goods × the state's price (base × (1 + state_goods_pricier)) − the wage of the jobs the method adds, at the building's own
//               average earnings. An ESTIMATE: no throughput bonus, no effect of the switch on prices. The engine's own prediction is not
//               reachable from script or from the interface (§10.180). A group with a method that carries anything else (infrastructure,
//               minting, convoys, a state or country modifier) is left alone: its worth is not its goods.
// `pmr_mc_<action>_all` runs the action on every line the country has not locked (variable `pmr_mc_lock_<line>`); a line's own action
// ignores its lock. Nothing runs on a pulse: every script here runs on a click (§10.180: no periodic script for a player convenience).
//
// `ui.method_controls_selftest: "<TAG>"` adds a one-shot on_action that runs the actions for that country on the first monthly pulse from
// 1836.2.1 and logs `PMR_MC|...` lines to debug.log: the probe of the script side. build.ps1 refuses it in a release build.

import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isLabourSaving } from './lib_automation_methods.mjs';

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..');
const GAME = process.env.VIC3_GAME || 'C:/Program Files (x86)/Steam/steamapps/common/Victoria 3/game';
const MOD = process.argv[2];
if (!MOD) { console.error('usage: node emit_method_controls.mjs <modDir> [configPath]'); process.exit(1); }
const CFG = JSON.parse(readFileSync(process.argv[3] || join(REPO, 'config', 'mod_config.json'), 'utf8'));
if (!CFG.ui || !CFG.ui.method_controls) { console.log('emit_method_controls: ui.method_controls absent - no method controls'); process.exit(0); }
const SELFTEST = CFG.ui.method_controls_selftest || null;
if (SELFTEST && !/^[A-Z]{3}$/.test(SELFTEST)) throw new Error(`emit_method_controls: ui.method_controls_selftest must be a country tag (got ${SELFTEST})`);

// ---------------------------------------------------------------- what the game will load
const rd = p => readFileSync(p, 'utf8').replace(/^\uFEFF/, '');
function blocks(s) {   // top-level `key = { ... }` blocks, comments dropped
  const out = {}; let cur = null, depth = 0, buf = [];
  for (const l of s.split(/\r?\n/)) {
    const c = l.split('#')[0];
    if (depth === 0) {
      const m = /^([a-zA-Z_][a-zA-Z_0-9-]*)\s*=\s*\{/.exec(c);
      if (!m) continue;
      cur = m[1]; buf = [c]; depth = (c.match(/\{/g) || []).length - (c.match(/\}/g) || []).length;
      if (depth === 0) { out[cur] = buf.join('\n'); cur = null; }
    } else {
      buf.push(c); depth += (c.match(/\{/g) || []).length - (c.match(/\}/g) || []).length;
      if (depth <= 0) { out[cur] = buf.join('\n'); cur = null; depth = 0; }
    }
  }
  return out;
}
function layered(d) {   // the game's files, a mod file of the same name replacing the game's, every other mod file added
  const files = {};
  for (const root of [GAME, MOD]) if (existsSync(join(root, d))) for (const f of readdirSync(join(root, d))) if (f.endsWith('.txt')) files[f] = join(root, d, f);
  const o = {};
  for (const f of Object.keys(files).sort()) Object.assign(o, blocks(rd(files[f])));
  return o;
}
const listOf = (b, k) => { const m = new RegExp('\\b' + k + '\\s*=\\s*\\{([\\s\\S]*?)\\}').exec(b || ''); return m ? (m[1].match(/[A-Za-z_0-9-]+/g) || []) : []; };
const sub = (txt, key) => {
  const m = new RegExp('\\b' + key + '\\s*=\\s*\\{').exec(txt); if (!m) return '';
  let i = m.index + m[0].length, d = 1; const st = i;
  while (i < txt.length && d > 0) { if (txt[i] === '{') d++; else if (txt[i] === '}') d--; i++; }
  return txt.slice(st, i - 1);
};
const BLD = layered('common/buildings'), PMG = layered('common/production_method_groups'), PMB = layered('common/production_methods');
const GOODS = layered('common/goods'), POPS = layered('common/pop_types');
const price = g => { const m = /\bcost\s*=\s*([\d.]+)/.exec(GOODS[g] || ''); if (!m) throw new Error(`emit_method_controls: no base price for the good ${g}`); return +m[1]; };
const wageWeight = p => { const m = /\bwage_weight\s*=\s*([\d.]+)/.exec(POPS[p] || ''); if (!m) throw new Error(`emit_method_controls: no wage weight for the profession ${p}`); return +m[1]; };

// a side effect, not what the method is for: it does not stop the profit estimate
const SIDE = /^(state_pollution_generation_add|building_[a-z_]+_mortality_mult|building_[a-z_]+_job_attractiveness_mult|state_harvest_condition_[a-z_]+_impact_mult)$/;
const extra = new Set();
const PM = {};
function pm(k) {
  if (PM[k]) return PM[k];
  const raw = PMB[k];
  if (raw == null) throw new Error(`emit_method_controls: the method ${k} is in a group but in no production method file`);
  const bm = sub(raw, 'building_modifiers');
  const gin = {}, gout = {}, burn = {}, emp = {}; let pure = true, head = 0;
  for (const m of bm.matchAll(/([a-z_0-9]+)\s*=\s*(-?[\d.]+)/g)) {
    let g;
    if ((g = /^goods_input_([a-z_]+)_add$/.exec(m[1]))) gin[g[1]] = (gin[g[1]] || 0) + +m[2];
    else if ((g = /^goods_output_([a-z_]+)_add$/.exec(m[1]))) { if (+m[2] < 0) burn[g[1]] = (burn[g[1]] || 0) - +m[2]; else gout[g[1]] = (gout[g[1]] || 0) + +m[2]; }
    else if ((g = /^building_employment_([a-z_]+)_add$/.exec(m[1]))) { emp[g[1]] = (emp[g[1]] || 0) + +m[2]; head += +m[2]; }
    else { if (!SIDE.test(m[1])) pure = false; extra.add(m[1]); }
  }
  for (const other of ['country_modifiers', 'state_modifiers']) for (const m of sub(raw, other).matchAll(/([a-z_0-9]+)\s*=\s*-?[\d.]+/g)) { if (!SIDE.test(m[1])) pure = false; extra.add(m[1]); }
  return (PM[k] = { k, gin, gout, burn, emp, head, pure });
}

// ---------------------------------------------------------------- the lines
const FAMILY = { bg_staple_crops: 'grain_farms', bg_plantations: 'plantations' };
const SINGLE = new Set(['bg_ranching', 'bg_agriculture', 'bg_logging', 'bg_rubber', 'bg_private_infrastructure', 'bg_power', 'bg_service', 'bg_ship_construction']);
const CHOICE = /ownership|exploitation|working_conditions|urban_clergy|serfdom|home_workshops|principle_|academia|professionalism|religious_administration/;
const groupOf = k => (/\bbuilding_group\s*=\s*(\w+)/.exec(BLD[k]) || [])[1];

const lines = [], lineOf = new Map();
const addLine = (id, keys) => {
  if (!/^[a-z][a-z0-9_]*$/.test(id)) throw new Error(`emit_method_controls: the line id ${id} cannot go into a script name`);
  let l = lines.find(x => x.id === id);
  if (!l) lines.push(l = { id, b: [] });
  for (const k of keys) {
    if (!BLD[k]) throw new Error(`emit_method_controls: the line ${id} names ${k}, which is no building in ${MOD}`);
    if (lineOf.has(k)) throw new Error(`emit_method_controls: ${k} is in two lines (${lineOf.get(k)} and ${id})`);
    lineOf.set(k, id); l.b.push(k);
  }
};
for (const ind of CFG.industries) {
  if (ind.disabled) continue;
  addLine(ind.id, [...new Set((ind.tiers || []).filter(t => !t.method_of).map(t => t.key))]);
}
for (const k of Object.keys(BLD)) {
  if (lineOf.has(k)) continue;
  const bg = groupOf(k);
  if (FAMILY[bg]) addLine(FAMILY[bg], [k]);
  else if (SINGLE.has(bg)) addLine(k.replace(/^building_/, ''), [k]);
}

// the classed groups of a building: [{ g, cls, pms: [method keys in the group's order], pure }]
function groupsOf(bk) {
  const out = []; let first = true;
  for (const g of listOf(BLD[bk], 'production_method_groups')) {
    if (!PMG[g]) throw new Error(`emit_method_controls: ${bk} names the group ${g}, which the game will not load`);
    const pms = listOf(PMG[g], 'production_methods');
    const isFirst = first; first = false;
    if (CHOICE.test(g) || pms.length < 2) continue;
    const info = pms.map(pm);
    const cls = isFirst ? 'main' : info.some(i => isLabourSaving(i)) ? 'automation' : 'secondary';
    out.push({ g, cls, pms, pure: info.every(i => i.pure) });
  }
  return out;
}
const G = new Map();
for (const l of lines) for (const k of l.b) G.set(k, groupsOf(k));

// ---------------------------------------------------------------- the scripts
const T = n => '\t'.repeat(n);
const sel = (b, m) => `{ building_type = ${b} production_method = ${m} }`;
// ⚠ can_activate_production_method is FALSE for the method that is already active (the probe 20261229_232441: every group's active method
// was missing from its own set): it means "can switch to". A method is AVAILABLE when it is active or can be switched to.
const avail = (b, m) => `OR = { is_production_method_active = ${sel(b, m)} can_activate_production_method = ${sel(b, m)} }`;
const num = x => { const s = (+x.toFixed(4)).toString(); return s === '-0' ? '0' : s; };

// to the furthest method the state can activate (to: 'last'), or to the first (to: 'first')
function ladder(b, g, to, ind) {
  const order = to === 'last' ? [...g.pms].reverse().slice(0, -1) : [g.pms[0]];
  return order.map((m, i) =>
    `${T(ind)}${i ? 'else_if' : 'if'} = { limit = { ${avail(b, m)} } if = { limit = { NOT = { is_production_method_active = ${sel(b, m)} } } activate_production_method = ${sel(b, m)} } }`
  ).join('\n');
}
// the estimate of one method's weekly worth per level, as a script value's body, in a state's scope
function score(b, m, mean) {
  const i = pm(m), parts = [];
  const net = {};
  for (const [g, q] of Object.entries(i.gout)) net[g] = (net[g] || 0) + q;
  for (const [g, q] of Object.entries(i.gin)) net[g] = (net[g] || 0) - q;
  for (const [g, q] of Object.entries(i.burn)) net[g] = (net[g] || 0) - q;
  for (const [g, q] of Object.entries(net)) {
    if (Math.abs(q) < 1e-9) continue;
    const k = num(q * price(g));
    parts.push(`if = { limit = { exists = sg:${g} } add = { value = sg:${g}.state_goods_pricier add = 1 multiply = ${k} } } else = { add = ${k} }`);
  }
  let w = 0;
  for (const [p, n] of Object.entries(i.emp)) w += n * wageWeight(p);
  if (Math.abs(w) > 1e-9) parts.push(`subtract = { value = b:${b}.earnings multiply = ${num(w / mean / 52)} }`);
  return parts;
}
// the average wage weight of the building's staff under its first main method: turns "earnings per employee" into a wage per weight
function meanWeight(b) {
  const first = listOf(BLD[b], 'production_method_groups').map(g => listOf(PMG[g], 'production_methods')[0]).filter(Boolean);
  let heads = 0, weight = 0;
  for (const m of first) for (const [p, n] of Object.entries(pm(m).emp)) { heads += n; weight += n * wageWeight(p); }
  return heads > 0 && weight > 0 ? weight / heads : 1;
}
function profit(b, g, ind, log) {
  const mean = meanWeight(b), o = [];
  o.push(`${T(ind)}set_local_variable = { name = pmr_best value = -100000000 }`, `${T(ind)}set_local_variable = { name = pmr_pick value = -1 }`);
  g.pms.forEach((m, i) => {
    const parts = score(b, m, mean);
    o.push(`${T(ind)}if = { limit = { ${avail(b, m)} }`);
    o.push(`${T(ind + 1)}set_local_variable = { name = pmr_s value = { value = 0${parts.length ? ' ' + parts.join(' ') : ''} } }`);
    // a tie leaves the building as it is: the active method gets a hair more
    o.push(`${T(ind + 1)}if = { limit = { is_production_method_active = ${sel(b, m)} } change_local_variable = { name = pmr_s add = 0.01 } }`);
    if (log) o.push(`${T(ind + 1)}set_variable = { name = pmr_mc_dbg value = local_var:pmr_s }`,
      `${T(ind + 1)}debug_log = "PMR_MC|SCORE|[THIS.GetState.GetNameNoFormatting]|${b}|${g.g}|${m}|[THIS.GetState.MakeScope.Var('pmr_mc_dbg').GetValue|2]"`);
    o.push(`${T(ind + 1)}if = { limit = { local_var:pmr_s > local_var:pmr_best } set_local_variable = { name = pmr_best value = local_var:pmr_s } set_local_variable = { name = pmr_pick value = ${i} } }`);
    o.push(`${T(ind)}}`);
  });
  g.pms.forEach((m, i) => o.push(`${T(ind)}if = { limit = { local_var:pmr_pick = ${i} NOT = { is_production_method_active = ${sel(b, m)} } } activate_production_method = ${sel(b, m)} }`));
  return o.join('\n');
}
const ACTIONS = {
  latest: (b, g) => ladder(b, g, 'last', 3),
  auto_all: (b, g) => g.cls === 'automation' ? ladder(b, g, 'last', 3) : null,
  auto_none: (b, g) => g.cls === 'automation' ? ladder(b, g, 'first', 3) : null,
  sec_all: (b, g) => g.cls === 'secondary' ? ladder(b, g, 'last', 3) : null,
  sec_none: (b, g) => g.cls === 'secondary' ? ladder(b, g, 'first', 3) : null,
  profit: (b, g) => g.pure ? profit(b, g, 3, false) : null,
};
const stats = Object.fromEntries(Object.keys(ACTIONS).map(a => [a, 0]));
function lineEffect(name, l, fn, count) {
  const body = [];
  for (const b of l.b) {
    const gs = G.get(b).map(g => fn(b, g)).filter(Boolean);
    if (!gs.length) continue;
    if (count) stats[count] += gs.length;
    body.push(`${T(2)}if = { limit = { has_building = ${b} }\n${gs.join('\n')}\n${T(2)}}`);
  }
  if (!body.length) return `${name} = { }`;   // the line has nothing of this kind: the button does nothing, and says so in its text
  return `${name} = {\n${T(1)}every_scope_state = {\n${T(2)}limit = { OR = { ${l.b.map(b => `has_building = ${b}`).join(' ')} } }\n${body.join('\n')}\n${T(1)}}\n}`;
}
const HEAD = `# AUTO-GENERATED by tools/emit_method_controls.mjs - do not edit by hand. The one-button production method controls (BALANCE_FRAMEWORK 10.180).\n`;
const eff = [HEAD], sgui = [HEAD];
for (const a of Object.keys(ACTIONS)) {
  for (const l of lines) {
    eff.push(lineEffect(`pmr_mc_${a}_${l.id}`, l, ACTIONS[a], a));
    sgui.push(`pmr_mc_${a}_${l.id} = { scope = country effect = { pmr_mc_${a}_${l.id} = yes } }`);
  }
  eff.push(`pmr_mc_${a}_all = {\n${lines.map(l => `${T(1)}if = { limit = { NOT = { has_variable = pmr_mc_lock_${l.id} } } pmr_mc_${a}_${l.id} = yes }`).join('\n')}\n}`);
  sgui.push(`pmr_mc_${a}_all = { scope = country effect = { pmr_mc_${a}_all = yes } }`);
}
for (const l of lines) sgui.push(`pmr_mc_lock_${l.id} = { scope = country effect = { if = { limit = { has_variable = pmr_mc_lock_${l.id} } remove_variable = pmr_mc_lock_${l.id} } else = { set_variable = pmr_mc_lock_${l.id} } } }`);
sgui.push(`pmr_mc_lock_all = { scope = country effect = {\n${lines.map(l => `${T(1)}set_variable = pmr_mc_lock_${l.id}`).join('\n')}\n} }`);
sgui.push(`pmr_mc_unlock_all = { scope = country effect = {\n${lines.map(l => `${T(1)}remove_variable = pmr_mc_lock_${l.id}`).join('\n')}\n} }`);

const put = (rel, text) => { const p = join(MOD, rel); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, '\uFEFF' + text, 'utf8'); };
put('common/scripted_effects/zzz_pm_rehaul_method_controls.txt', eff.join('\n\n') + '\n');
put('common/scripted_guis/zzz_pm_rehaul_method_controls.txt', sgui.join('\n') + '\n');

// ---------------------------------------------------------------- the self-test (a probe build only)
if (SELFTEST) {
  const has = id => lines.find(l => l.id === id) || (() => { throw new Error(`emit_method_controls: the self-test needs the line ${id}`); })();
  const watched = ['textile', 'furniture', 'grain_farms'].map(has);
  const dump = step => watched.flatMap(l => l.b.map(b => {
    const rows = G.get(b).flatMap(g => g.pms.flatMap(m => [
      `${T(4)}if = { limit = { is_production_method_active = ${sel(b, m)} } debug_log = "PMR_MC|ON|${step}|[THIS.GetState.GetNameNoFormatting]|${b}|${g.g}|${g.cls}|${m}" }`,
      `${T(4)}if = { limit = { ${avail(b, m)} } debug_log = "PMR_MC|CAN|${step}|[THIS.GetState.GetNameNoFormatting]|${b}|${g.g}|${g.cls}|${m}" }`,
    ]));
    return rows.length ? `${T(3)}if = { limit = { has_building = ${b} }\n${rows.join('\n')}\n${T(3)}}` : null;
  }).filter(Boolean)).join('\n');
  const every = body => `${T(2)}every_scope_state = {\n${body}\n${T(2)}}`;
  const tex = has('textile');
  const dbgProfit = watched.map(l => lineEffect(`pmr_mc_selftest_profit_${l.id}`, l, (b, g) => g.pure ? profit(b, g, 3, true) : null, null)).join('\n\n');
  const priced = ['fabric', 'clothes', 'tools', 'coal'];
  const prices = every(`${T(3)}if = { limit = { OR = { ${tex.b.map(b => `has_building = ${b}`).join(' ')} } }\n` + priced.map(g =>
    `${T(4)}if = { limit = { exists = sg:${g} } set_variable = { name = pmr_mc_dbg value = sg:${g}.state_goods_pricier } debug_log = "PMR_MC|PRICE|[THIS.GetState.GetNameNoFormatting]|${g}|[THIS.GetState.MakeScope.Var('pmr_mc_dbg').GetValue|3]" }\n` +
    `${T(4)}else = { debug_log = "PMR_MC|PRICE|[THIS.GetState.GetNameNoFormatting]|${g}|none" }`).join('\n') + '\n' +
    tex.b.map(b => `${T(4)}if = { limit = { has_building = ${b} } set_variable = { name = pmr_mc_dbg value = b:${b}.earnings } debug_log = "PMR_MC|EARN|[THIS.GetState.GetNameNoFormatting]|${b}|[THIS.GetState.MakeScope.Var('pmr_mc_dbg').GetValue|2]" }`).join('\n') +
    `\n${T(3)}}`);
  put('common/scripted_effects/zzz_pm_rehaul_method_controls_selftest.txt', HEAD + '# THE SELF-TEST (a probe build): never in a release.\n\n' + dbgProfit + '\n');
  put('common/on_actions/zzz_pm_rehaul_method_controls_selftest.txt', HEAD + `# THE SELF-TEST (a probe build): never in a release.

on_monthly_pulse_country = { on_actions = { pmr_mc_selftest } }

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
${every(dump('before'))}
${prices}
		pmr_mc_latest_textile = yes
${every(dump('latest_textile'))}
		pmr_mc_sec_none_textile = yes
		pmr_mc_auto_none_textile = yes
${every(dump('none_textile'))}
		pmr_mc_selftest_profit_textile = yes
${every(dump('profit_textile'))}
		set_variable = pmr_mc_lock_textile
		pmr_mc_latest_all = yes
${every(dump('latest_all_textile_locked'))}
		remove_variable = pmr_mc_lock_textile
		debug_log = "PMR_MC|MARK|scores_for_profit_all"
${watched.map(l => `		pmr_mc_selftest_profit_${l.id} = yes`).join('\n')}
		pmr_mc_profit_all = yes
${every(dump('profit_all'))}
		every_scope_state = { limit = { has_variable = pmr_mc_dbg } remove_variable = pmr_mc_dbg }
		debug_log = "PMR_MC|END"
	}
}
`);
}

// ---------------------------------------------------------------- the texts
// English in every language until the localization pass (ROADMAP "The localization pass").
const TEXT = {
  PMR_MC_LABEL: 'Methods',
  PMR_MC_BTN_PROFIT: 'Profit', PMR_MC_BTN_LATEST: 'Latest', PMR_MC_BTN_AUTO_ALL: 'Auto +', PMR_MC_BTN_AUTO_NONE: 'Auto -',
  PMR_MC_BTN_SEC_ALL: 'Extra +', PMR_MC_BTN_SEC_NONE: 'Extra -', PMR_MC_BTN_LOCK_ALL: 'Lock', PMR_MC_BTN_UNLOCK_ALL: 'Unlock',
  PMR_MC_TT_PROFIT_ALL: '#header Most profitable methods#!\\nIn every industry that is not locked, each building switches to the methods estimated to earn most at its state\'s current prices and wages.\\n\\nAn estimate: it leaves out throughput bonuses and what the switch itself does to prices. Methods whose worth is not their goods (railways, ports, power for the city) are left alone.',
  PMR_MC_TT_LATEST_ALL: '#header Latest methods#!\\nIn every industry that is not locked, each building switches to the latest method it can use in every group: main method, extra outputs and automation.',
  PMR_MC_TT_AUTO_ALL_ALL: '#header Full automation#!\\nIn every industry that is not locked, each building switches to the most labour-saving methods it can use.',
  PMR_MC_TT_AUTO_NONE_ALL: '#header No automation#!\\nIn every industry that is not locked, each building switches its labour-saving methods off.',
  PMR_MC_TT_SEC_ALL_ALL: '#header All extra outputs#!\\nIn every industry that is not locked, each building switches its secondary lines (luxuries, canning, dynamite and the like) to the furthest method it can use.',
  PMR_MC_TT_SEC_NONE_ALL: '#header No extra outputs#!\\nIn every industry that is not locked, each building switches its secondary lines off.',
  PMR_MC_TT_LOCK_ALL: '#header Lock all#!\\nLocks every industry: the buttons of this row leave a locked industry as it is.',
  PMR_MC_TT_UNLOCK_ALL: '#header Unlock all#!\\nUnlocks every industry.',
};
Object.assign(TEXT, {
  PMR_MC_H_PROFIT: '£', PMR_MC_H_LATEST: '>>', PMR_MC_H_AUTO: 'A', PMR_MC_H_SEC: 'E', PMR_MC_H_BUILD: '+',
  PMR_MC_TT_OPEN:'#header [Localize(Concatenate(BuildingType.GetKey, \'_pmr_mcn\'))]#!\\nClick to show or hide this line\'s buildings.',
  PMR_MC_TT_PROFIT: '#header Most profitable methods#!\\nEvery building of this line switches to the methods estimated to earn most at its state\'s current prices and wages. An estimate: it leaves out throughput bonuses and what the switch itself does to prices.',
  PMR_MC_TT_LATEST: '#header Latest methods#!\\nEvery building of this line switches to the latest method it can use in every group.',
  PMR_MC_TT_AUTO: '#header Automation#!\\n#bold Click#!: every building of this line switches to the most labour-saving methods it can use.\\n#bold Right-click#!: automation off.',
  PMR_MC_TT_SEC: '#header Extra outputs#!\\n#bold Click#!: every building of this line switches its secondary lines to the furthest method it can use.\\n#bold Right-click#!: secondary lines off.',
  PMR_MC_TT_LOCK: '#header Lock#!\\nA locked line is left as it is by the buttons above the list. Its own buttons still work.',
  PMR_MC_TT_BUILD: '#header Build#!\\nBuild or expand the newest plant of this line that you have the technology for.',
});

// THE TAGS THE LIST READS, one set per building key, read with Localize(Concatenate(BuildingType.GetKey, '_pmr_mc...')):
//   _pmr_mc             the line's id, or "none"
//   _pmr_mcn            the line's name: vanilla's own name of the industry, of the building, or of the family's building group
//   _pmr_mcp1..MAXP     the line's buildings that stand BEFORE this one in the list (database order); _pmr_mcu1.. "y" where the slot is used
//   _pmr_mcb1..MAXB     all the line's buildings; _pmr_mcx1.. "y" where used; _pmr_mcl1.. the tier label of a tiered line's building ("T1-2")
//   _pmr_mcc            "y" where the header shows a chip per building (the tiered lines), "n" where it shows the total alone (families)
// An unused slot repeats the building's own key, so that GetBuildingType never meets a name that is no building; its "used" tag says "n".
const MAXP = 8, MAXB = 9;
const dbOrder = new Map(Object.keys(BLD).map((k, i) => [k, i]));
for (const l of lines) {
  l.b.sort((a, b) => dbOrder.get(a) - dbOrder.get(b));
  if (l.b.length > MAXB) throw new Error(`emit_method_controls: the line ${l.id} has ${l.b.length} buildings; the tags hold ${MAXB}`);
}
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
const tiered = l => l.b.length > 1 && l.b.every(k => tierOf.has(k));
const tags = [];
for (const k of Object.keys(BLD)) {
  const l = lines.find(x => x.id === lineOf.get(k));
  const before = l ? l.b.slice(0, l.b.indexOf(k)) : [], all = l ? l.b : [];
  tags.push(` ${k}_pmr_mc:0 "${l ? l.id : 'none'}"`, ` ${k}_pmr_mcc:0 "${l && tiered(l) ? 'y' : 'n'}"`);
  for (let j = 1; j <= MAXP; j++) tags.push(` ${k}_pmr_mcp${j}:0 "${before[j - 1] || k}"`, ` ${k}_pmr_mcu${j}:0 "${before[j - 1] ? 'y' : 'n'}"`);
  for (let j = 1; j <= MAXB; j++) tags.push(` ${k}_pmr_mcb${j}:0 "${all[j - 1] || k}"`, ` ${k}_pmr_mcx${j}:0 "${all[j - 1] ? 'y' : 'n'}"`, ` ${k}_pmr_mcl${j}:0 "${(all[j - 1] && tierOf.get(all[j - 1])) || ''}"`);
}
const famOf = Object.fromEntries(Object.entries(FAMILY).map(([bg, id]) => [id, bg]));
for (const lang of CFG.languages) {
  const van = new Map([...rd(join(GAME, 'localization', lang, `buildings_l_${lang}.yml`)).replace(/\r\n/g, '\n').matchAll(/^ *((?:building|bg)_\w+):\d* "(.*)"/gm)].map(m => [m[1], m[2]]));
  const names = [];
  for (const l of lines) {
    let name;
    if (famOf[l.id]) name = van.get(famOf[l.id]);
    else { const own = l.b.filter(x => van.has(x)); if (own.length === 1) name = van.get(own[0]); }
    if (!name) throw new Error(`emit_method_controls: no single vanilla name for the line ${l.id} in ${lang}`);
    for (const k of l.b) names.push(` ${k}_pmr_mcn:0 "${name}"`);
  }
  put(`localization/${lang}/zzz_pm_rehaul_method_controls_l_${lang}.yml`,
    `l_${lang}:\n${Object.entries(TEXT).map(([k, v]) => ` ${k}:0 "${v}"`).join('\n')}\n${tags.join('\n')}\n${names.join('\n')}\n`);
}

// ---------------------------------------------------------------- the toolbar on vanilla's buildings panel
// Vanilla's bulk-actions line is a TYPE, used by the side panel and the registry. This file sorts first and defines the type again with the
// method toolbar under vanilla's own line: the game keeps the first definition of a type (as gui/000_pmr_company_types.gui relies on), so
// the 4,256-line gui/building_browser_panel.gui is not owned. Vanilla's own line is copied from the game under a name of ours, and the
// copy must find exactly one definition.
const vgui = rd(join(GAME, 'gui', 'building_browser_panel.gui')).replace(/\r\n/g, '\n');
const at = vgui.split('\ttype building_browser_bulk_actions_line = building_browser_filter_line {');
if (at.length !== 2) throw new Error(`emit_method_controls: vanilla's bulk-actions line is defined ${at.length - 1} times in gui/building_browser_panel.gui (expected 1)`);
let depth = 1, i = 0;
for (; i < at[1].length && depth > 0; i++) { if (at[1][i] === '{') depth++; else if (at[1][i] === '}') depth--; }
const vanillaLine = at[1].slice(0, i - 1);
if (!vanillaLine.includes('building_browser_bulk_toggles') || !vanillaLine.includes('"bulk_line_size"')) throw new Error('emit_method_controls: vanilla\'s bulk-actions line no longer holds its toggles or its size block');
const exec = name => `"[GetScriptedGui('${name}').Execute( GuiScope.SetRoot( GetPlayer.MakeScope ).End )]"`;
const btn = (label, name, tt, w) => `\t\tbutton = {
\t\t\tusing = default_button
\t\t\tsize = { ${w} 28 }
\t\t\ttext = "${label}"
\t\t\tusing = fontsize_small
\t\t\talign = center|nobaseline
\t\t\tonclick = ${exec(name)}
\t\t\ttooltip = "${tt}"
\t\t\tusing = tooltip_ne
\t\t}`;
// ---------------------------------------------------------------- the list: one line per industry
// Vanilla's list has one item per building type (`buildings_production_method_item`, gui/production_methods.gui). The type is defined again
// here, first: vanilla's own item is copied under a name of ours, and the new item is a header over it.
//   HEADER  shown on the line's first building the player has levels of: the line's name, its levels, the method buttons, the lock.
//   ROW     vanilla's item, shown when the building has no line, when the player has none of it (a foreign building), or when the line is open.
// The open state is interface state (the game's variable system), not game state.
const vpm = rd(join(GAME, 'gui', 'production_methods.gui')).replace(/\r\n/g, '\n');
const at2 = vpm.split('\ttype buildings_production_method_item = flowcontainer {');
if (at2.length !== 2) throw new Error(`emit_method_controls: vanilla's list item is defined ${at2.length - 1} times in gui/production_methods.gui (expected 1)`);
depth = 1; i = 0;
for (; i < at2[1].length && depth > 0; i++) { if (at2[1][i] === '{') depth++; else if (at2[1][i] === '}') depth--; }
const vanillaItem = at2[1].slice(0, i - 1);
for (const need of ['block "visible"', 'block "datacontext"', 'BuildingBrowserBuildingTypeItem.GetBuildings', 'expanded_list']) {
  if (!vanillaItem.includes(need)) throw new Error(`emit_method_controls: vanilla's list item no longer holds ${need}`);
}
const atVars = vpm.split('\n').filter(l => /^@\w+\s*=/.test(l)).map(l => l.split('#')[0].trimEnd());
if (!atVars.some(l => l.startsWith('@panel_width_plus_14 '))) throw new Error('emit_method_controls: gui/production_methods.gui no longer defines @panel_width_plus_14');

const Lk = s => `Localize(Concatenate(BuildingType.GetKey, '_pmr_mc${s}'))`;
const BTk = s => `GetBuildingType(${Lk(s)})`;
const lv = bt => `${bt}.GetNumLevelsInCountryRaw(GetPlayer.Self)`;
const pos = x => `GreaterThan_int32(${x}, '(int32)0')`;
const yes = s => `EqualTo_string(${Lk(s)}, 'y')`;
const any = xs => xs.reduce((a, b) => `Or(${a}, ${b})`);
const range = n => Array.from({ length: n }, (_, j) => j + 1);
const LINE = Lk('');
const covered = `Not(EqualTo_string(${LINE}, 'none'))`;
const own = pos(lv('BuildingType'));
const anyBefore = any(range(MAXP).map(j => `And(${yes('u' + j)}, ${pos(lv(BTk('p' + j)))})`));
const HEADER = `And(${covered}, And(${own}, Not(${anyBefore})))`;
const OPEN = `GetVariableSystem.Exists(Concatenate('pmr_mc_open_', ${LINE}))`;
const ROW = `Or(Not(${covered}), Or(Not(${own}), ${OPEN}))`;
const TOTAL = range(MAXB).map(j => `Select_int32(${yes('x' + j)}, ${lv(BTk('b' + j))}, '(int32)0')`).reduce((a, b) => `Add_int32(${a}, ${b})`);
const CHIPS = 4;   // a tiered line has at most four buildings
for (const l of lines) if (tiered(l) && l.b.length > CHIPS) throw new Error(`emit_method_controls: the tiered line ${l.id} has ${l.b.length} buildings; the header draws ${CHIPS} chips`);
const lineExec = a => `"[GetScriptedGui(Concatenate('pmr_mc_${a}_', ${LINE})).Execute( GuiScope.SetRoot( GetPlayer.MakeScope ).End )]"`;
const LOCKED = `GetPlayer.MakeScope.Var(Concatenate('pmr_mc_lock_', ${LINE})).IsSet`;
// the build button: the newest building of the line the player has the technology for (a tiered line, or a line of one building)
const canBuild = j => `And(${yes('x' + j)}, And(${BTk('b' + j)}.HasRequiredTechnologiesInCountry(GetPlayer.Self), Or(${BTk('b' + j)}.IsBuildable, ${BTk('b' + j)}.IsExpandable)))`;
const buildable = `Or(${yes('c')}, Not(${yes('x2')}))`;
const plus = range(CHIPS).map(j => {
  const later = range(CHIPS).filter(k => k > j).map(canBuild);
  const mine = later.length ? `And(${canBuild(j)}, Not(${any(later)}))` : canBuild(j);
  return `			pmr_mc_mini = {
				visible = "[And(${buildable}, ${mine})]"
				text = "PMR_MC_H_BUILD"
				onclick = "[${BTk('b' + j)}.ActivateExpansionLens]"
				tooltip = "PMR_MC_TT_BUILD"
				using = select_button_sound
			}`;
}).join('\n');
const chips = range(CHIPS).map(j => `			textbox = {
				visible = "[And(${yes('c')}, And(${yes('x' + j)}, ${pos(lv(BTk('b' + j)))}))]"
				raw_text = "[${Lk('l' + j)}] #v [${lv(BTk('b' + j))}]#!"
				autoresize = yes
				align = left|nobaseline
				parentanchor = vcenter
				using = fontsize_small
				alwaystransparent = yes
			}`).join('\n');

put('gui/000_pmr_method_controls.gui', `# PM & TECH REHAUL (tools/emit_method_controls.mjs): the method toolbar under vanilla's bulk-actions line and the list with one line per
# industry (BALANCE_FRAMEWORK 10.180). The file name sorts first on purpose: the game keeps the first definition of a type.
${atVars.join('\n')}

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
  btn('PMR_MC_BTN_PROFIT', 'pmr_mc_profit_all', 'PMR_MC_TT_PROFIT_ALL', 62),
  btn('PMR_MC_BTN_LATEST', 'pmr_mc_latest_all', 'PMR_MC_TT_LATEST_ALL', 62),
  btn('PMR_MC_BTN_AUTO_ALL', 'pmr_mc_auto_all_all', 'PMR_MC_TT_AUTO_ALL_ALL', 58),
  btn('PMR_MC_BTN_AUTO_NONE', 'pmr_mc_auto_none_all', 'PMR_MC_TT_AUTO_NONE_ALL', 58),
  btn('PMR_MC_BTN_SEC_ALL', 'pmr_mc_sec_all_all', 'PMR_MC_TT_SEC_ALL_ALL', 62),
  btn('PMR_MC_BTN_SEC_NONE', 'pmr_mc_sec_none_all', 'PMR_MC_TT_SEC_NONE_ALL', 62),
  btn('PMR_MC_BTN_LOCK_ALL', 'pmr_mc_lock_all', 'PMR_MC_TT_LOCK_ALL', 52),
  btn('PMR_MC_BTN_UNLOCK_ALL', 'pmr_mc_unlock_all', 'PMR_MC_TT_UNLOCK_ALL', 62),
].join('\n\n')}
	}

	type pmr_mc_mini = button {
		using = default_button
		size = { 28 28 }
		using = fontsize_small
		align = center|nobaseline
		using = tooltip_ne
	}

	type pmr_mc_vanilla_item = flowcontainer {${vanillaItem}}

	type buildings_production_method_item = flowcontainer {
		direction = vertical
		ignoreinvisible = yes

		block "visible" {
			visible = "[Not(IsDataModelEmpty(BuildingBrowserBuildingTypeItem.GetBuildings))]"
		}

		block "datacontext" {
			datacontext = "[BuildingBrowserBuildingTypeItem.GetBuildingType]"
		}

		pmr_mc_header = {
			visible = "[${HEADER}]"
		}

		container = {
			visible = "[${ROW}]"

			pmr_mc_vanilla_item = {}
		}
	}

	type pmr_mc_header = widget {
		size = { @panel_width_plus_14 44 }

		button = {
			size = { 100% 100% }
			using = default_button
			onclick = "[GetVariableSystem.Toggle(Concatenate('pmr_mc_open_', ${LINE}))]"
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
			texture = "[BuildingType.GetIcon]"
			size = { 36 36 }
			position = { 32 0 }
			parentanchor = left|vcenter
			alwaystransparent = yes
		}

		# the name over the levels: four tier chips beside a long name would run under the buttons
		flowcontainer = {
			position = { 74 0 }
			parentanchor = left|vcenter
			direction = vertical
			spacing = 1

			textbox = {
				raw_text = "#v [${Lk('n')}]#!"
				autoresize = yes
				maximumsize = { 280 -1 }
				elide = right
				align = left|nobaseline
				alwaystransparent = yes
			}

			flowcontainer = {
				spacing = 8
				ignoreinvisible = yes

				textbox = {
					visible = "[Not(${yes('c')})]"
					raw_text = "#v [${TOTAL}]#!"
					autoresize = yes
					align = left|nobaseline
					parentanchor = vcenter
					using = fontsize_small
					alwaystransparent = yes
				}
${chips}
			}
		}

		flowcontainer = {
			position = { -6 0 }
			parentanchor = right|vcenter
			spacing = 3

			pmr_mc_mini = {
				text = "PMR_MC_H_PROFIT"
				onclick = ${lineExec('profit')}
				tooltip = "PMR_MC_TT_PROFIT"
			}
			pmr_mc_mini = {
				text = "PMR_MC_H_LATEST"
				onclick = ${lineExec('latest')}
				tooltip = "PMR_MC_TT_LATEST"
			}
			pmr_mc_mini = {
				text = "PMR_MC_H_AUTO"
				onclick = ${lineExec('auto_all')}
				onrightclick = ${lineExec('auto_none')}
				tooltip = "PMR_MC_TT_AUTO"
			}
			pmr_mc_mini = {
				text = "PMR_MC_H_SEC"
				onclick = ${lineExec('sec_all')}
				onrightclick = ${lineExec('sec_none')}
				tooltip = "PMR_MC_TT_SEC"
			}
			pmr_mc_mini = {
				onclick = ${lineExec('lock')}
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
${plus}
		}
	}
}
`);

// ---------------------------------------------------------------- what was written, and what was left alone
const nB = lines.reduce((s, l) => s + l.b.length, 0);
console.log(`emit_method_controls: ${lines.length} lines over ${nB} buildings; group actions - ${Object.entries(stats).map(([a, n]) => `${a} ${n}`).join(', ')}`);
console.log('  lines: ' + lines.map(l => `${l.id}(${l.b.length})`).join(' '));
const impure = [...G].flatMap(([b, gs]) => gs.filter(g => !g.pure).map(g => `${b.replace('building_', '')}:${g.g.replace(/^pmg_/, '')}`));
console.log(`  "profit" leaves ${impure.length} group(s) alone (a method there carries more than goods and jobs): ${impure.join(' ')}`);
console.log('  modifiers other than goods and jobs on the lines\' methods: ' + [...extra].sort().join(' '));
const noLine = Object.keys(BLD).filter(k => !lineOf.has(k) && listOf(BLD[k], 'production_method_groups').some(g => listOf(PMG[g] || '', 'production_methods').length > 1));
console.log(`  no line, never touched (${noLine.length}): ${noLine.map(k => k.replace('building_', '')).join(' ')}`);
if (SELFTEST) console.log(`  ⚠ SELF-TEST for ${SELFTEST} emitted: a probe build, never a release`);
