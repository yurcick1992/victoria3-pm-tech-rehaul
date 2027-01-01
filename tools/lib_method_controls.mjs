// What the one-button method controls know about a build: its buildings, method groups and methods, the lines of the buildings list
// and each group's class. ONE reading for tools/emit_method_controls.mjs (which writes the buttons' scripts) and for
// tools/profit_button_model.mjs (which plays the "profit" button on logged game data), so the model tests the generator's own rules.
//
//   const D = methodData({ game, mod, cfg, repo })
//
// The files are the ones the game will load: the built mod over the game (a mod file of the same name replaces the game's).

import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { isLabourSaving } from './lib_automation_methods.mjs';

export const rd = p => readFileSync(p, 'utf8').replace(/^\uFEFF/, '');
export function blocks(s) {   // top-level `key = { ... }` blocks, comments dropped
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
export const listOf = (b, k) => { const m = new RegExp('\\b' + k + '\\s*=\\s*\\{([\\s\\S]*?)\\}').exec(b || ''); return m ? (m[1].match(/[A-Za-z_0-9-]+/g) || []) : []; };
export const sub = (txt, key) => {
  const m = new RegExp('\\b' + key + '\\s*=\\s*\\{').exec(txt); if (!m) return '';
  let i = m.index + m[0].length, d = 1; const st = i;
  while (i < txt.length && d > 0) { if (txt[i] === '{') d++; else if (txt[i] === '}') d--; i++; }
  return txt.slice(st, i - 1);
};

// a side effect, not what the method is for: it does not stop the profit estimate
const SIDE = /^(state_pollution_generation_add|building_[a-z_]+_mortality_mult|building_[a-z_]+_job_attractiveness_mult|state_harvest_condition_[a-z_]+_impact_mult)$/;
// a social choice (who owns, who is employed): no "furthest" method
const CHOICE = /ownership|exploitation|working_conditions|urban_clergy|serfdom|home_workshops|principle_|academia|professionalism|religious_administration|base_building_skyscraper/;
export const VIEWS = ['development', 'rural', 'urban'];

export function methodData({ game, mod, cfg, repo }) {
  const who = 'emit_method_controls';
  function layered(d) {   // the game's files, a mod file of the same name replacing the game's, every other mod file added
    const files = {};
    for (const root of [game, mod]) if (existsSync(join(root, d))) for (const f of readdirSync(join(root, d))) if (f.endsWith('.txt')) files[f] = join(root, d, f);
    const o = {};
    for (const f of Object.keys(files).sort()) Object.assign(o, blocks(rd(files[f])));
    return o;
  }
  const BLD = layered('common/buildings'), PMG = layered('common/production_method_groups'), PMB = layered('common/production_methods');
  const GOODS = layered('common/goods'), POPS = layered('common/pop_types');
  const price = g => { const m = /\bcost\s*=\s*([\d.]+)/.exec(GOODS[g] || ''); if (!m) throw new Error(`${who}: no base price for the good ${g}`); return +m[1]; };
  const wageWeight = p => { const m = /\bwage_weight\s*=\s*([\d.]+)/.exec(POPS[p] || ''); if (!m) throw new Error(`${who}: no wage weight for the profession ${p}`); return +m[1]; };
  // a LOCAL good is priced on its state's own supply and demand alone (services, transportation, electricity)
  const isLocal = g => /\blocal\s*=\s*yes\b/.test(GOODS[g] || '');

  const extra = new Set();
  const PM = {};
  function pm(k) {
    if (PM[k]) return PM[k];
    const raw = PMB[k];
    if (raw == null) throw new Error(`${who}: the method ${k} is in a group but in no production method file`);
    const bm = sub(raw, 'building_modifiers');
    const gin = {}, gout = {}, burn = {}, emp = {}; let pure = true, head = 0, infra = 0, infraOnly = true;
    for (const m of bm.matchAll(/([a-z_0-9]+)\s*=\s*(-?[\d.]+)/g)) {
      let g;
      if ((g = /^goods_input_([a-z_]+)_add$/.exec(m[1]))) gin[g[1]] = (gin[g[1]] || 0) + +m[2];
      else if ((g = /^goods_output_([a-z_]+)_add$/.exec(m[1]))) { if (+m[2] < 0) burn[g[1]] = (burn[g[1]] || 0) - +m[2]; else gout[g[1]] = (gout[g[1]] || 0) + +m[2]; }
      else if ((g = /^building_employment_([a-z_]+)_add$/.exec(m[1]))) { emp[g[1]] = (emp[g[1]] || 0) + +m[2]; head += +m[2]; }
      else { if (!SIDE.test(m[1])) { pure = false; infraOnly = false; } extra.add(m[1]); }
    }
    // INFRASTRUCTURE is the one thing beside goods and jobs the method controls know the worth of (BALANCE_FRAMEWORK 10.180.5): a method whose
    // only other modifier is state_infrastructure_add is `infraOnly`, and `infra` is what one level of it adds to the state
    for (const other of ['country_modifiers', 'state_modifiers']) for (const m of sub(raw, other).matchAll(/([a-z_0-9]+)\s*=\s*(-?[\d.]+)/g)) {
      if (SIDE.test(m[1])) { extra.add(m[1]); continue; }
      pure = false; extra.add(m[1]);
      if (other === 'state_modifiers' && m[1] === 'state_infrastructure_add') infra += +m[2]; else infraOnly = false; }
    return (PM[k] = { k, gin, gout, burn, emp, head, pure, infra, infraOnly: infraOnly && !pure });
  }

  // ---------------------------------------------------------------- the lines
  // The nomenclature is config/building_lines.json (the user's, 2026-12-30): every building of the build is in exactly one line, and a line
  // never holds buildings of two of vanilla's views (development / rural / urban), or it would be cut in two by the view filter.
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
  const NOM = JSON.parse(readFileSync(join(repo, 'config', 'building_lines.json'), 'utf8')).lines;
  const industryKeys = new Map(cfg.industries.filter(i => !i.disabled).map(i => [i.id, [...new Set((i.tiers || []).filter(t => !t.method_of).map(t => t.key))]]));
  const lines = [], lineOf = new Map();
  const claim = (l, k, how) => {
    if (!BLD[k]) throw new Error(`${who}: the line ${l.id} names ${k} (${how}), which is no building in ${mod}`);
    if (lineOf.has(k)) throw new Error(`${who}: ${k} is in two lines (${lineOf.get(k)} and ${l.id})`);
    lineOf.set(k, l.id); l.b.push(k);
  };
  for (const n of NOM) {
    if (/^all(_|$)/.test(n.id)) throw new Error(`${who}: the line id ${n.id} would collide with the names of the buttons above the list`);
    if (!/^[a-z][a-z0-9_]*$/.test(n.id)) throw new Error(`${who}: the line id ${n.id} cannot go into a script name`);
    if (lines.some(x => x.id === n.id)) throw new Error(`${who}: the line ${n.id} is defined twice in config/building_lines.json`);
    lines.push({ id: n.id, b: [], nom: n, locked0: !!n.default_locked });
  }
  // explicit buildings first, then industries, then groups: a later selector never takes what an earlier one claimed
  for (const l of lines) for (const k of l.nom.buildings || []) claim(l, k, 'buildings');
  for (const l of lines) for (const id of l.nom.industries || []) {
    if (!industryKeys.has(id)) throw new Error(`${who}: the line ${l.id} names the industry ${id}, which the book does not have`);
    for (const k of industryKeys.get(id)) claim(l, k, `industry ${id}`);
  }
  for (const l of lines) for (const k of Object.keys(BLD)) if (!lineOf.has(k) && (l.nom.groups || []).includes(groupOf(k))) claim(l, k, 'groups');
  {
    const orphan = Object.keys(BLD).filter(k => !lineOf.has(k));
    if (orphan.length) throw new Error(`${who}: ${orphan.length} building(s) in no line of config/building_lines.json: ${orphan.join(' ')}`);
    for (const l of lines) {
      if (!l.b.length) throw new Error(`${who}: the line ${l.id} holds no building of this build`);
      const views = [...new Set(l.b.map(viewOf).filter(Boolean))];
      if (views.length !== 1 || !VIEWS.includes(views[0])) throw new Error(`${who}: the line ${l.id} holds buildings of ${views.length} views (${l.b.map(k => `${k.replace('building_', '')}:${viewOf(k)}`).join(' ')}); a line stays inside one view`);
      l.view = views[0];
    }
  }
  const dbOrder = new Map(Object.keys(BLD).map((k, i) => [k, i]));
  for (const l of lines) l.b.sort((a, b) => dbOrder.get(a) - dbOrder.get(b));

  // the classed groups of a building: [{ g, cls, pms: [method keys in the group's order], pure }]
  function groupsOf(bk) {
    const out = []; let first = true;
    for (const g of listOf(BLD[bk], 'production_method_groups')) {
      if (!PMG[g]) throw new Error(`${who}: ${bk} names the group ${g}, which the game will not load`);
      const pms = listOf(PMG[g], 'production_methods');
      const isFirst = first; first = false;
      if (pms.length < 2) continue;
      const info = pms.map(pm), pure = info.every(i => i.pure);
      // a social choice (who owns, who is employed) has no "furthest" method: only "profit" may touch it, and only where its methods are
      // goods and jobs and nothing else (the arts academy's patronage, the urban clergy, the home workshops)
      if (CHOICE.test(g)) { if (pure) out.push({ g, cls: 'choice', pms, pure }); continue; }
      const cls = isFirst ? 'main' : info.some(i => isLabourSaving(i)) ? 'automation' : 'secondary';
      // an INFRASTRUCTURE group: its methods are goods, jobs and infrastructure and nothing else, and they differ in infrastructure
      const infra = !pure && info.every(i => i.pure || i.infraOnly) && new Set(info.map(i => i.infra)).size > 1;
      out.push({ g, cls, pms, pure, infra });
    }
    return out;
  }
  const G = new Map();
  for (const l of lines) for (const k of l.b) G.set(k, groupsOf(k));
  // every group of a building with its methods, classed or not (a one-method group still makes and buys goods)
  const allGroups = bk => listOf(BLD[bk], 'production_method_groups').map(g => ({ g, pms: listOf(PMG[g], 'production_methods') }));
  // a building that makes goods: only such a building has a profit for "profit" to raise
  const makesGoods = bk => listOf(BLD[bk], 'production_method_groups').some(g => listOf(PMG[g], 'production_methods').some(m => Object.keys(pm(m).gout).length > 0));
  // the groups "profit" may switch in a building
  const profitGroups = bk => makesGoods(bk) ? G.get(bk).filter(g => g.pure) : [];
  // the groups whose methods add infrastructure (railways, ports, street lighting): "profit" switches them only to close a state's
  // infrastructure deficit (BALANCE_FRAMEWORK 10.180.5)
  const infraGroups = bk => makesGoods(bk) ? G.get(bk).filter(g => g.infra) : [];

  // ---------------------------------------------------------------- A GOOD'S OWN OUTPUT BONUS (goods_output_<good>_mult)
  // Not throughput: it multiplies one good's output and leaves the inputs alone, so a recipe alone misjudges the good (F386: hardwood).
  // multGoods: the goods the game defines the modifier type for. Where the files give a bonus: technologies (a country's) and state
  // traits (a state region's); events and journal entries give more through timed modifiers, which only the running game knows.
  const defs = [game, mod].map(r => join(r, 'common/modifier_type_definitions')).filter(existsSync).flatMap(d => readdirSync(d).filter(f => f.endsWith('.txt')).map(f => rd(join(d, f)))).join('\n');
  const multGoods = Object.keys(GOODS).filter(g => new RegExp('^goods_output_' + g + '_mult\\s*=', 'm').test(defs));
  const bonusOf = raw => { const o = {}; for (const m of (raw || '').matchAll(/\bgoods_output_([a-z_]+)_mult\s*=\s*(-?[\d.]+)/g)) o[m[1]] = (o[m[1]] || 0) + +m[2]; return o; };
  const pick = src => Object.fromEntries(Object.entries(src).map(([k, raw]) => [k, bonusOf(raw)]).filter(([, o]) => Object.keys(o).length));
  const techBonus = pick(layered('common/technology/technologies')), traitBonus = pick(layered('common/state_traits'));
  const regionTraits = Object.fromEntries(Object.entries(layered('map_data/state_regions')).map(([k, raw]) => [k, listOf(raw, 'traits')]));
  // the bonus the files give a good in a state region of a country holding the technologies `techs` (a Set)
  const fileBonus = (good, region, techs) => { let x = 0; for (const [t, o] of Object.entries(techBonus)) if (techs.has(t)) x += o[good] || 0; for (const t of regionTraits[region] || []) x += traitBonus[t]?.[good] || 0; return x; };

  return { BLD, PMG, PMB, GOODS, POPS, price, wageWeight, isLocal, pm, extra, lines, lineOf, G, allGroups, makesGoods, profitGroups, infraGroups, groupOf, viewOf, industryKeys, multGoods, techBonus, traitBonus, regionTraits, fileBonus };
}
