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
//   latest      every classed group to the furthest method the state can activate (`can_activate_production_method`), main group first
//   auto_all / auto_none    the automation groups to the furthest / the first method
//   sec_all / sec_none      the secondary groups to the furthest / the first method
//   profit      in a building that makes goods, every classed group whose methods are goods and jobs only (PURE below) to the method with
//               the best estimate: Σ goods × the state's price (base × (1 + state_goods_pricier)) − the wage of the jobs the method adds
//               (Σ jobs × wage weight × the building's wage per unit of weight, from its average earnings; a building that pays nothing
//               yet takes its line's wage in the state, else in the country). So a group that only changes who is employed is chosen by
//               its wage bill. An ESTIMATE: no throughput bonus, no effect of the switch on prices. The engine's own prediction is not
//               reachable from script or from the interface (§10.180). A group with a method that carries anything else (infrastructure,
//               minting, convoys, a state or country modifier) is left alone: its worth is not its goods.
// A building is acted on when the state holds it at any level, a PLANNED one included (level 0, its first level in the queue).
// `pmr_mc_<action>_all_<all|development|rural|urban>` runs the action on every line of that view the country has not locked (the toolbar
// calls the one of the view the panel shows); a line's own action ignores its lock. "Lock all" and "unlock all" act by view the same way
// (`pmr_mc_lock_all_<view>`). Nothing runs on a pulse: every script here runs on a click (§10.180: no periodic script for a player convenience).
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
// The nomenclature is config/building_lines.json (the user's, 2026-12-30): every building of the build is in exactly one line, and a line
// never holds buildings of two of vanilla's views (development / rural / urban), or it would be cut in two by the view filter.
const CHOICE = /ownership|exploitation|working_conditions|urban_clergy|serfdom|home_workshops|principle_|academia|professionalism|religious_administration|base_building_skyscraper/;
const groupOf = k => (/\bbuilding_group\s*=\s*(\w+)/.exec(BLD[k]) || [])[1];
const BGR = layered('common/building_groups');
const viewOf = k => {   // vanilla's view of a building: the `category` of its group or of the nearest parent that has one
  let g = groupOf(k);
  for (let n = 0; n < 10 && g; n++) {
    const c = (/\bcategory\s*=\s*(\w+)/.exec(BGR[g] || '') || [])[1];
    if (c) return c;
    g = (/\bparent_group\s*=\s*(\w+)/.exec(BGR[g] || '') || [])[1];
  }
  return null;   // a group outside every view (vanilla's hidden monuments)
};
const VIEWS = ['development', 'rural', 'urban'];
const NOM = JSON.parse(readFileSync(join(REPO, 'config', 'building_lines.json'), 'utf8')).lines;
const industryKeys = new Map(CFG.industries.filter(i => !i.disabled).map(i => [i.id, [...new Set((i.tiers || []).filter(t => !t.method_of).map(t => t.key))]]));
const lines = [], lineOf = new Map();
const claim = (l, k, how) => {
  if (!BLD[k]) throw new Error(`emit_method_controls: the line ${l.id} names ${k} (${how}), which is no building in ${MOD}`);
  if (lineOf.has(k)) throw new Error(`emit_method_controls: ${k} is in two lines (${lineOf.get(k)} and ${l.id})`);
  lineOf.set(k, l.id); l.b.push(k);
};
for (const n of NOM) {
  if (/^all(_|$)/.test(n.id)) throw new Error(`emit_method_controls: the line id ${n.id} would collide with the names of the buttons above the list`);
  if (!/^[a-z][a-z0-9_]*$/.test(n.id)) throw new Error(`emit_method_controls: the line id ${n.id} cannot go into a script name`);
  if (lines.some(x => x.id === n.id)) throw new Error(`emit_method_controls: the line ${n.id} is defined twice in config/building_lines.json`);
  lines.push({ id: n.id, b: [], nom: n, locked0: !!n.default_locked });
}
// explicit buildings first, then industries, then groups: a later selector never takes what an earlier one claimed
for (const l of lines) for (const k of l.nom.buildings || []) claim(l, k, 'buildings');
for (const l of lines) for (const id of l.nom.industries || []) {
  if (!industryKeys.has(id)) throw new Error(`emit_method_controls: the line ${l.id} names the industry ${id}, which the book does not have`);
  for (const k of industryKeys.get(id)) claim(l, k, `industry ${id}`);
}
for (const l of lines) for (const k of Object.keys(BLD)) if (!lineOf.has(k) && (l.nom.groups || []).includes(groupOf(k))) claim(l, k, 'groups');
{
  const orphan = Object.keys(BLD).filter(k => !lineOf.has(k));
  if (orphan.length) throw new Error(`emit_method_controls: ${orphan.length} building(s) in no line of config/building_lines.json: ${orphan.join(' ')}`);
  for (const l of lines) {
    if (!l.b.length) throw new Error(`emit_method_controls: the line ${l.id} holds no building of this build`);
    const views = [...new Set(l.b.map(viewOf).filter(Boolean))];
    if (views.length !== 1 || !VIEWS.includes(views[0])) throw new Error(`emit_method_controls: the line ${l.id} holds buildings of ${views.length} views (${l.b.map(k => `${k.replace('building_', '')}:${viewOf(k)}`).join(' ')}); a line stays inside one view`);
    l.view = views[0];
  }
}
const dbOrder = new Map(Object.keys(BLD).map((k, i) => [k, i]));
for (const l of lines) l.b.sort((a, b) => dbOrder.get(a) - dbOrder.get(b));

// the classed groups of a building: [{ g, cls, pms: [method keys in the group's order], pure }]
function groupsOf(bk) {
  const out = []; let first = true;
  for (const g of listOf(BLD[bk], 'production_method_groups')) {
    if (!PMG[g]) throw new Error(`emit_method_controls: ${bk} names the group ${g}, which the game will not load`);
    const pms = listOf(PMG[g], 'production_methods');
    const isFirst = first; first = false;
    if (pms.length < 2) continue;
    const info = pms.map(pm), pure = info.every(i => i.pure);
    // a social choice (who owns, who is employed) has no "furthest" method: only "profit" may touch it, and only where its methods are
    // goods and jobs and nothing else (the arts academy's patronage, the urban clergy, the home workshops)
    if (CHOICE.test(g)) { if (pure) out.push({ g, cls: 'choice', pms, pure }); continue; }
    const cls = isFirst ? 'main' : info.some(i => isLabourSaving(i)) ? 'automation' : 'secondary';
    out.push({ g, cls, pms, pure });
  }
  return out;
}
const G = new Map();
for (const l of lines) for (const k of l.b) G.set(k, groupsOf(k));
// a building that makes goods: only such a building has a profit for "profit" to raise
const makesGoods = bk => listOf(BLD[bk], 'production_method_groups').some(g => listOf(PMG[g], 'production_methods').some(m => Object.keys(pm(m).gout).length > 0));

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
function ladder(b, g, to, ind) {
  const order = to === 'last' ? [...g.pms].reverse().slice(0, -1) : [g.pms[0]];
  return order.map((m, i) =>
    `${T(ind)}${i ? 'else_if' : 'if'} = { limit = { ${avail(b, m)} } if = { limit = { NOT = { is_production_method_active = ${sel(b, m)} } } activate_production_method = ${sel(b, m)} } }`
  ).join('\n');
}
// the estimate of one method's weekly worth per level, as a script value's body, in a state's scope
function score(b, m) {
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
  if (Math.abs(w) > 1e-9) parts.push(`subtract = { value = local_var:pmr_w multiply = ${num(w / 52)} }`);
  return parts;
}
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
}`;
}
const callWage = b => { waged.add(b); return `pmr_mc_wage_${b} = yes`; };
const wageSum = (l, s, n, ind) => l.b.map(b => `${T(ind)}if = { limit = { ${present(b)} } ${callWage(b)} if = { limit = { local_var:pmr_w1 > 0 } change_local_variable = { name = ${s} add = local_var:pmr_w1 } change_local_variable = { name = ${n} add = 1 } } }`).join('\n');
const wageOwn = b => `${T(3)}${callWage(b)}\n${T(3)}set_local_variable = { name = pmr_w value = local_var:pmr_wst }\n${T(3)}if = { limit = { local_var:pmr_w1 > 0 } set_local_variable = { name = pmr_w value = local_var:pmr_w1 } }`;
function profit(b, g, ind, log) {
  const o = [];
  o.push(`${T(ind)}set_local_variable = { name = pmr_best value = -100000000 }`, `${T(ind)}set_local_variable = { name = pmr_pick value = -1 }`);
  if (log) o.push(`${T(ind)}set_variable = { name = pmr_mc_dbg value = local_var:pmr_w }`,
    `${T(ind)}debug_log = "PMR_MC|W|[THIS.GetState.GetNameNoFormatting]|${b}|${g.g}|[THIS.GetState.MakeScope.Var('pmr_mc_dbg').GetValue|3]"`);
  g.pms.forEach((m, i) => {
    const parts = score(b, m);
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
  latest: (b, g) => g.cls !== 'choice' ? ladder(b, g, 'last', 3) : null,
  auto_all: (b, g) => g.cls === 'automation' ? ladder(b, g, 'last', 3) : null,
  auto_none: (b, g) => g.cls === 'automation' ? ladder(b, g, 'first', 3) : null,
  sec_all: (b, g) => g.cls === 'secondary' ? ladder(b, g, 'last', 3) : null,
  sec_none: (b, g) => g.cls === 'secondary' ? ladder(b, g, 'first', 3) : null,
  profit: (b, g) => g.pure && makesGoods(b) ? profit(b, g, 3, false) : null,
};
const WAGED = new Set(['profit']);
const stats = Object.fromEntries(Object.keys(ACTIONS).map(a => [a, 0]));
const does = new Set();   // `${action}_${line id}` where the action has something to switch: every other button is drawn disabled
function lineEffect(name, l, fn, count, withWage) {
  const body = [], used = [];
  for (const b of l.b) {
    const gs = G.get(b).map(g => fn(b, g)).filter(Boolean);
    if (!gs.length) continue;
    if (count) stats[count] += gs.length;
    used.push(b);
    body.push(`${T(2)}if = { limit = { ${present(b)} }\n${withWage ? wageOwn(b) + '\n' : ''}${gs.join('\n')}\n${T(2)}}`);
  }
  if (!body.length) return `${name} = { }`;   // the line has nothing of this kind: its button is drawn disabled
  if (count) does.add(`${count}_${l.id}`);
  const states = bs => `${T(2)}limit = { OR = { ${bs.map(present).join(' ')} } }`;
  if (!withWage) return `${name} = {\n${T(1)}every_scope_state = {\n${states(used)}\n${body.join('\n')}\n${T(1)}}\n}`;
  const zero = (ind, ...vs) => vs.map(v => `${T(ind)}set_local_variable = { name = ${v} value = 0 }`).join('\n');
  const mean = (ind, out, s, n) => `${T(ind)}if = { limit = { local_var:${n} > 0 } set_local_variable = { name = ${out} value = { value = local_var:${s} divide = local_var:${n} } } }`;
  return `${name} = {
${zero(1, 'pmr_wcs', 'pmr_wcn', 'pmr_wc')}
${T(1)}every_scope_state = {
${states(l.b)}
${wageSum(l, 'pmr_wcs', 'pmr_wcn', 2)}
${T(1)}}
${mean(1, 'pmr_wc', 'pmr_wcs', 'pmr_wcn')}
${T(1)}every_scope_state = {
${states(used)}
${zero(2, 'pmr_wss', 'pmr_wsn')}
${wageSum(l, 'pmr_wss', 'pmr_wsn', 2)}
${T(2)}set_local_variable = { name = pmr_wst value = local_var:pmr_wc }
${mean(2, 'pmr_wst', 'pmr_wss', 'pmr_wsn')}
${body.join('\n')}
${T(1)}}
}`;
}
// THE LOCK is a country variable. A line that starts unlocked is locked while `pmr_mc_lock_<line>` is set; a line that starts locked
// (config/building_lines.json `default_locked`) is locked until `pmr_mc_free_<line>` is set. So no script has to run at the campaign start.
const isLocked = l => l.locked0 ? `NOT = { has_variable = pmr_mc_free_${l.id} }` : `has_variable = pmr_mc_lock_${l.id}`;
const doLock = l => l.locked0 ? `remove_variable = pmr_mc_free_${l.id}` : `set_variable = pmr_mc_lock_${l.id}`;
const doUnlock = l => l.locked0 ? `set_variable = pmr_mc_free_${l.id}` : `remove_variable = pmr_mc_lock_${l.id}`;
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
    eff.push(`pmr_mc_${a}_all_${v} = {\n${ls.map(l => `${T(1)}if = { limit = { NOT = { ${isLocked(l)} } } pmr_mc_${a}_${l.id} = yes }`).join('\n')}\n}`);
    sgui.push(`pmr_mc_${a}_all_${v} = { scope = country effect = { pmr_mc_${a}_all_${v} = yes } }`);
  }
}
for (const l of lines) sgui.push(`pmr_mc_lock_${l.id} = { scope = country effect = { if = { limit = { ${isLocked(l)} } ${doUnlock(l)} } else = { ${doLock(l)} } } }`);
// "lock all" and "unlock all" act on the lines of the view the panel shows (vanilla's development / rural / urban filter), or on every line
for (const v of ['all', ...VIEWS]) {
  const ls = lines.filter(l => v === 'all' || l.view === v);
  sgui.push(`pmr_mc_lock_all_${v} = { scope = country effect = {\n${ls.map(l => `${T(1)}${doLock(l)}`).join('\n')}\n} }`);
  // a line that starts locked is unlocked by its own button only: 'unlock all' must not hand the construction sectors to 'latest'
  sgui.push(`pmr_mc_unlock_all_${v} = { scope = country effect = {\n${ls.filter(l => !l.locked0).map(l => `${T(1)}${doUnlock(l)}`).join('\n')}\n} }`);
}

const put = (rel, text) => { const p = join(MOD, rel); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, '\uFEFF' + text, 'utf8'); };
const flush = () => put('common/scripted_effects/zzz_pm_rehaul_method_controls.txt', eff.join('\n\n') + '\n\n' + [...waged].map(wageEffect).join('\n\n') + '\n');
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
${every(dump('profit_textile'))}
		set_variable = pmr_mc_lock_textile
		pmr_mc_latest_all_all = yes
${every(dump('latest_all_textile_locked'))}
		remove_variable = pmr_mc_lock_textile
		debug_log = "PMR_MC|MARK|scores_for_profit_all"
${watched.map(l => `		pmr_mc_selftest_profit_${l.id} = yes`).join('\n')}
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

// ---------------------------------------------------------------- the texts
// English in every language until the localization pass (ROADMAP "The localization pass").
// a planned building (no finished level) is out of reach of every button (F383) and stays so by ruling (BALANCE_FRAMEWORK 10.180.2)
const NOT_PLANNED = '\\n\\nA building with no finished level yet is not switched: set its methods on its own row.';
const TEXT0 = {
  PMR_MC_LABEL: 'Methods',
  PMR_MC_BTN_PROFIT: 'Profit', PMR_MC_BTN_LATEST: 'Latest', PMR_MC_BTN_AUTO_ALL: 'Auto +', PMR_MC_BTN_AUTO_NONE: 'Auto -',
  PMR_MC_BTN_SEC_ALL: 'Extra +', PMR_MC_BTN_SEC_NONE: 'Extra -', PMR_MC_BTN_LOCK_ALL: 'Lock', PMR_MC_BTN_UNLOCK_ALL: 'Unlock',
  PMR_MC_TT_PROFIT_ALL: '#header Most profitable methods#!\\nIn every line of the view you are in (all buildings, development, rural or urban) that is not locked, each building switches to the methods estimated to earn most at its state\'s current prices and wages.\\n\\nAn estimate: it leaves out throughput bonuses and what the switch itself does to prices. A building that pays no wages yet is priced at the wages of its line in the state, or in the country. Methods whose worth is not their goods (railways, ports, power for the city) and buildings that make no goods are left alone.',
  PMR_MC_TT_LATEST_ALL: '#header Latest methods#!\\nIn every line of the view you are in (all buildings, development, rural or urban) that is not locked, each building switches to the latest method it can use in every group: main method, extra outputs and automation.',
  PMR_MC_TT_AUTO_ALL_ALL: '#header Full automation#!\\nIn every line of the view you are in (all buildings, development, rural or urban) that is not locked, each building switches to the most labour-saving methods it can use.',
  PMR_MC_TT_AUTO_NONE_ALL: '#header No automation#!\\nIn every line of the view you are in (all buildings, development, rural or urban) that is not locked, each building switches its labour-saving methods off.',
  PMR_MC_TT_SEC_ALL_ALL: '#header All extra outputs#!\\nIn every line of the view you are in (all buildings, development, rural or urban) that is not locked, each building switches its secondary lines (luxuries, canning, dynamite and the like) to the furthest method it can use.',
  PMR_MC_TT_SEC_NONE_ALL: '#header No extra outputs#!\\nIn every line of the view you are in (all buildings, development, rural or urban) that is not locked, each building switches its secondary lines off.',
  PMR_MC_TT_LOCK_ALL: '#header Lock all#!\\nLocks every line of the view you are in (all buildings, development, rural or urban): the buttons of this row leave a locked line as it is.',
  PMR_MC_TT_UNLOCK_ALL: '#header Unlock all#!\\nUnlocks every line of the view you are in (all buildings, development, rural or urban), except the lines that start locked (government, military, construction, great projects, ownership, subsistence): those are unlocked by their own button only.',
  PMR_MC_H_PROFIT: '£', PMR_MC_H_LATEST: '>>', PMR_MC_H_AUTO: 'A', PMR_MC_H_SEC: 'E', PMR_MC_H_BUILD: '+',
  PMR_MC_TT_OPEN: 'Click to show or hide this line\'s buildings.',
  PMR_MC_TT_PROFIT: '#header Most profitable methods#!\\nEvery building of this line switches to the methods estimated to earn most at its state\'s current prices and wages: what it makes, what it buys and whom it employs. An estimate: it leaves out throughput bonuses and what the switch itself does to prices.',
  PMR_MC_TT_LATEST: '#header Latest methods#!\\nEvery building of this line switches to the latest method it can use in every group.',
  PMR_MC_TT_AUTO: '#header Automation#!\\n#bold Click#!: every building of this line switches to the most labour-saving methods it can use.\\n#bold Right-click#!: automation off.',
  PMR_MC_TT_SEC: '#header Extra outputs#!\\n#bold Click#!: every building of this line switches its secondary lines to the furthest method it can use.\\n#bold Right-click#!: secondary lines off.',
  PMR_MC_TT_LOCK: '#header Lock#!\\nA locked line is left as it is by the buttons above the list. Its own buttons still work.',
  PMR_MC_TT_BUILD: '#header Build#!\\nBuild or expand the newest plant of this line that you have the technology for.',
  PMR_MC_TT_NOTHING: 'Nothing of this kind to switch on this line.',
};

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
const btn = (label, onclick, tt, w) => `\t\tbutton = {
\t\t\tusing = default_button
\t\t\tsize = { ${w} 28 }
\t\t\ttext = "${label}"
\t\t\tusing = fontsize_small
\t\t\talign = center|nobaseline
\t\t\tonclick = ${onclick}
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
  const mini = (a, label, tt, right) => {
    const on = does.has(`${a}_${l.id}`), onR = right && does.has(`${right}_${l.id}`);
    return `						pmr_mc_mini = {
							text = "${label}"
${on ? `							onclick = ${exec(`pmr_mc_${a}_${l.id}`)}` : '							enabled = no'}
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

${mini('profit', 'PMR_MC_H_PROFIT', 'PMR_MC_TT_PROFIT')}
${mini('latest', 'PMR_MC_H_LATEST', 'PMR_MC_TT_LATEST')}
${mini('auto_all', 'PMR_MC_H_AUTO', 'PMR_MC_TT_AUTO', 'auto_none')}
${mini('sec_all', 'PMR_MC_H_SEC', 'PMR_MC_TT_SEC', 'sec_none')}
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
  btn('PMR_MC_BTN_PROFIT', execView('pmr_mc_profit_all'), 'PMR_MC_TT_PROFIT_ALL', 62),
  btn('PMR_MC_BTN_LATEST', execView('pmr_mc_latest_all'), 'PMR_MC_TT_LATEST_ALL', 62),
  btn('PMR_MC_BTN_AUTO_ALL', execView('pmr_mc_auto_all_all'), 'PMR_MC_TT_AUTO_ALL_ALL', 58),
  btn('PMR_MC_BTN_AUTO_NONE', execView('pmr_mc_auto_none_all'), 'PMR_MC_TT_AUTO_NONE_ALL', 58),
  btn('PMR_MC_BTN_SEC_ALL', execView('pmr_mc_sec_all_all'), 'PMR_MC_TT_SEC_ALL_ALL', 62),
  btn('PMR_MC_BTN_SEC_NONE', execView('pmr_mc_sec_none_all'), 'PMR_MC_TT_SEC_NONE_ALL', 62),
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
