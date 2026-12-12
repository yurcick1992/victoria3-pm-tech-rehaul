// ⭐⭐ THE VANILLA-REFERENCE FIX — every vanilla script position that names a tiered industry, rewritten to the rung set the
//   user ruled for it (POLISH_1_0.md §2, TIER_REFERENCE_AUDIT.md §5.1 and PART 2, all rulings of 2026-10-21).
//
// WHY. The tier split keeps each industry's VANILLA building key on rung 0 (a 500-worker craft in six light industries) and gives
//   every later rung its own key and a renamed main method (`pm_main_<ind>_<method>`); the per-rung secondaries are minted under new
//   names too (emit_secondaries' `top` rule). So vanilla's `is_building_type = building_art_academy`, `has_building = …`,
//   `has_active_production_method = pm_realist_art`, `is_production_method_active = { … pm_mechanized_looms }` and
//   `building_<key>_throughput_add` now see rung 0 only — or nothing at all: the art journals never complete (realism, camera, film
//   and mass propaganda progress lost), Belle Époque never activates, the industry ban demolishes only rung 0, the industrialisation
//   and prohibition chains are dead, the power-bloc military-industry principles boost muskets and cannons. 22 blocks DEAD, 49 NARROW,
//   5 SHIFT, ~48 throughput modifiers on rung 0 (the audit's §0).
//
// HOW. (A) ADDITIVE helpers, generated from the config: per industry `pmr_is_<ind>[_<set>]` (building scope), `pmr_has_<ind>[_<set>]`
//   and `pmr_has_active_<ind>` (state or country), per vanilla main method `pmr_runs_<pm>` / `pmr_state_runs_<pm>`, per renamed
//   secondary `pmr_runs_sec_<pm>` / `pmr_state_runs_sec_<pm>`; a set is `all`, `nc` (crafts out), `e<k>plus`, `e<k>`, `e<a>_e<b>`,
//   a merged rung being its host running its method. Plus the negotiation-promise effects, one state script value and the additive
//   Montenegro check. Only the helpers a transform actually uses are written.
//   (B) WHOLE-FILE TRANSFORMS of the vanilla files that carry a reference, regenerated from the LIVE game text every build (or from
//   the build's own copy where an earlier emitter already wrote that path): hand-written snippets for what a token rule cannot say,
//   then token rules per industry with the ruled set (file default, overridden per top-level block), then the throughput lines one per
//   ruled rung key. EVERY count is asserted: a snippet's matches and each file's token rewrites — a patch that moves a line makes the
//   build THROW instead of shipping stale script (a rebuild obligation, not a freeze — ON_GAME_UPDATE.md).
//   (C) GUARDS: every `has_dlc_feature` and `dlc =` line of a copied file must survive (Paradox forbids unlocking DLC content — the
//   user, 2026-10-21); braces must balance; and a scan of the whole game tree THROWS on any reference to a tiered vanilla key, a
//   vanilla main method or a renamed vanilla secondary left in a file nobody owns, unless the ACCEPTED list below names the file and
//   says why.
//
// Run by build.ps1 AFTER emit_secondaries.mjs (it reads the minted secondary names from the EMITTED mod) and emit_craft_start.mjs, and
//   BEFORE emit_value_overrides.mjs (which edits some of these copies in place).
//   node tools/emit_vanilla_refs.mjs <modDir> [config]
// After a game patch a count assertion may THROW: re-read the audit row, then `REFS_LEARN=1 node tools/emit_vanilla_refs.mjs <modDir>`
//   prints every file's token and throughput counts beside the spec's, without dying, so the new counts can be checked and recorded.
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync } from 'node:fs';
import { join, dirname, relative, sep } from 'node:path';

const MOD = process.argv[2] || 'mod';
const CFGP = process.argv[3] || process.env.MOD_CONFIG || 'config/mod_config.json';
const GAME = process.env.VIC3_GAME || 'C:/Program Files (x86)/Steam/steamapps/common/Victoria 3/game';
const BOM = '\uFEFF';
const rd = p => readFileSync(p, 'utf8');
const unbom = s => s.replace(/^\uFEFF/, '');
const cfg = JSON.parse(unbom(rd(CFGP)));
const die = m => { throw new Error('emit_vanilla_refs: ' + m); };
const san = s => s.replace(/-/g, '_');

// ------------------------------------------------------------------------------------------------ the model
const IND = {};            // id -> { id, rungs, buildings: Map bkey -> rungs, r0, craft }
const R0 = new Map();      // the vanilla key kept by rung 0 -> industry id (industries with more than one rung only)
const MAIN = new Map();    // vanilla main method -> { ind, rung } (every industry, single-rung ones included: their methods are renamed too)
for (const ind of cfg.industries || []) {
  if (ind.disabled) continue;
  const rungs = (ind.tiers || []).map(t => ({ key: t.key, era: +t.era, craft: !!t.craft, pm: t.pm_key, vpm: t.vanilla_pm || null,
    bkey: t.method_of || t.key, merged: !!t.method_of })).sort((a, b) => a.era - b.era);
  if (!rungs.length) continue;
  const buildings = new Map();
  for (const r of rungs) { if (!buildings.has(r.bkey)) buildings.set(r.bkey, []); buildings.get(r.bkey).push(r); }
  const r0 = rungs.find(r => !r.merged);
  IND[ind.id] = { id: ind.id, rungs, buildings, r0: r0.key, craft: rungs.some(r => r.craft) };
  if (rungs.length > 1) R0.set(r0.key, ind.id);
  for (const r of rungs) if (r.vpm) MAIN.set(r.vpm, { ind: ind.id, rung: r });
}
if (!R0.size) die('no tiered industry in ' + CFGP);
const HAS_CRAFTS = Object.values(IND).some(i => i.craft);

// the minted secondaries: source vanilla method -> copies, read from the EMITTED mod (emit_secondaries' loc names each copy after its source)
const SEC = new Map();
{
  const pmFile = join(MOD, 'common/production_methods/zzz_pm_rehaul_secondaries.txt');
  const locFile = join(MOD, 'localization/english/replace/zzz_pm_rehaul_secondaries_l_english.yml');
  if (!existsSync(pmFile) || !existsSync(locFile)) die(`no emitted secondaries in ${MOD} — run after emit_secondaries.mjs`);
  const defined = new Set([...unbom(rd(pmFile)).matchAll(/^(pm_[\w-]+)\s*=\s*\{/gm)].map(m => m[1]));
  for (const m of unbom(rd(locFile)).matchAll(/^ (pm_[\w-]+):\d* "\$(pm_[\w-]+)\$/gm)) {
    if (m[1] === m[2] || !defined.has(m[1])) continue;
    if (!SEC.has(m[2])) SEC.set(m[2], []);
    SEC.get(m[2]).push(m[1]);
  }
  for (const v of SEC.values()) v.sort();
}

// ------------------------------------------------------------------------------------------------ the helpers (registered on use)
const TRIG = new Map(), EFF = new Map(), VAL = new Map();
const reg = (map, name, make) => { if (!map.has(name)) map.set(name, make()); return name; };
const ind = x => IND[x] || die(`unknown industry ${x}`);
function rungSet(x, mode) {
  const I = ind(x); let m;
  let s;
  if (mode === 'all') s = I.rungs;
  else if (mode === 'nc') s = I.rungs.filter(r => !r.craft);
  else if ((m = /^e(\d)plus$/.exec(mode))) s = I.rungs.filter(r => r.era >= +m[1]);
  else if ((m = /^e(\d)$/.exec(mode))) s = I.rungs.filter(r => r.era === +m[1]);
  else if ((m = /^e(\d)_e(\d)$/.exec(mode))) s = I.rungs.filter(r => r.era >= +m[1] && r.era <= +m[2]);
  else die(`unknown rung set '${mode}' for ${x}`);
  if (!s.length) die(`rung set '${mode}' of ${x} is empty`);
  return s;
}
// building-scope terms for a rung set: a whole building where every main method it runs is in the set, else building + method
function bTerms(x, set) {
  const I = ind(x), terms = [], whole = [];
  for (const [bk, rs] of I.buildings) {
    const inSet = rs.filter(r => set.includes(r));
    if (!inSet.length) continue;
    if (inSet.length === rs.length) { terms.push(`is_building_type = ${bk}`); whole.push(bk); }
    else for (const r of inSet) terms.push(`AND = { is_building_type = ${bk} has_active_production_method = ${r.pm} }`);
  }
  return { terms, whole, partial: terms.length !== whole.length };
}
const orBody = terms => terms.length === 1 ? `\t${terms[0]}\n` : `\tOR = {\n${terms.map(t => '\t\t' + t + '\n').join('')}\t}\n`;
const sfx = mode => mode === 'all' ? '' : '_' + mode;
function isH(x, mode) {
  return reg(TRIG, `pmr_is_${x}${sfx(mode)}`, () => orBody(bTerms(x, rungSet(x, mode)).terms));
}
function hasH(x, mode) {
  return reg(TRIG, `pmr_has_${x}${sfx(mode)}`, () => {
    const b = bTerms(x, rungSet(x, mode));
    return b.partial ? `\tany_scope_building = {\n\t\t${isH(x, mode)} = yes\n\t}\n` : orBody(b.whole.map(k => `has_building = ${k}`));
  });
}
function hasActiveH(x, mode) {
  return reg(TRIG, `pmr_has_active_${x}${sfx(mode)}`, () => {
    const b = bTerms(x, rungSet(x, mode));
    if (b.partial) die(`has_active_building over a method-specific set (${x} ${mode}) is not supported`);
    return orBody(b.whole.map(k => `has_active_building = ${k}`));
  });
}
function runsMainH(vpm) {
  const e = MAIN.get(vpm) || die(`${vpm} is not a main method of a tiered industry`);
  return reg(TRIG, `pmr_runs_${san(vpm)}`, () => {
    const rs = ind(e.ind).buildings.get(e.rung.bkey);
    return orBody([rs.length === 1 ? `is_building_type = ${e.rung.bkey}` : `AND = { is_building_type = ${e.rung.bkey} has_active_production_method = ${e.rung.pm} }`]);
  });
}
function stateRunsMainH(vpm) {
  const e = MAIN.get(vpm) || die(`${vpm} is not a main method`);
  return reg(TRIG, `pmr_state_runs_${san(vpm)}`, () => {
    const rs = ind(e.ind).buildings.get(e.rung.bkey);
    return rs.length === 1 ? `\thas_building = ${e.rung.bkey}\n` : `\tany_scope_building = {\n\t\t${runsMainH(vpm)} = yes\n\t}\n`;
  });
}
function runsSecH(src) {
  const c = SEC.get(src) || die(`${src} has no minted copy in ${MOD} — the secondary's name changed?`);
  return reg(TRIG, `pmr_runs_sec_${san(src)}`, () => orBody(c.map(k => `has_active_production_method = ${k}`)));
}
function stateRunsSecH(src) {
  return reg(TRIG, `pmr_state_runs_sec_${san(src)}`, () => `\tany_scope_building = {\n\t\t${runsSecH(src)} = yes\n\t}\n`);
}
// a set of vanilla methods (main or secondary) read out of a vanilla block -> one building-scope OR (a main method counts its whole host)
function methodsH(name, pms) {
  return reg(TRIG, name, () => {
    const terms = [];
    for (const p of [...new Set(pms)]) {
      if (SEC.has(p)) for (const k of SEC.get(p)) terms.push(`has_active_production_method = ${k}`);
      else if (MAIN.has(p)) terms.push(`is_building_type = ${MAIN.get(p).rung.bkey}`);
      else die(`${name}: ${p} is neither a renamed secondary nor a main method of a tiered industry`);
    }
    return orBody([...new Set(terms)]);
  });
}
// the negotiation promises (A34, HIGHEST): the most advanced rung of the industry the owner already holds
function promiseH(x) {
  const keys = [...ind(x).buildings.keys()];
  const desc = keys.slice().reverse();
  const can = reg(TRIG, `pmr_can_promise_${x}`, () => orBody(keys.map(k => `bt:${k} = { building_can_be_promised = yes }`)));
  const eff = reg(EFF, `pmr_promise_highest_${x}`, () => desc.map((k, i) =>
    `\t${i ? 'else_if' : 'if'} = {\n\t\tlimit = { bt:${k} = { building_can_be_promised = yes } }\n\t\tset_variable = {\n\t\t\tname = promised_building_type\n\t\t\tvalue = bt:${k}\n\t\t}\n\t}\n`).join(''));
  return { can, eff };
}

// ------------------------------------------------------------------------------------------------ text utilities
// the index just past the brace block opening at `open` (text[open] === '{'), braces in comments and strings ignored
function blockEnd(t, open) {
  let d = 0, i = open, q = false;
  for (; i < t.length; i++) {
    const c = t[i];
    if (q) { if (c === '"') q = false; continue; }
    if (c === '"') { q = true; continue; }
    if (c === '#') { const nl = t.indexOf('\n', i); i = nl < 0 ? t.length : nl; continue; }
    if (c === '{') d++;
    else if (c === '}') { d--; if (d === 0) return i + 1; }
  }
  die('unbalanced block');
}
// top-level blocks: [{ name, start, open, end }]
function topBlocks(t) {
  const out = []; let i = 0;
  const re = /^([A-Za-z_][\w.:-]*)\s*=\s*\{/gm;
  let m;
  while ((m = re.exec(t))) {
    if (m.index < i) continue;
    const open = m.index + m[0].length - 1, end = blockEnd(t, open);
    out.push({ name: m[1], start: m.index, open, end });
    re.lastIndex = end; i = end;
  }
  return out;
}
const lineOf = (t, idx) => t.slice(t.lastIndexOf('\n', idx - 1) + 1, idx);
const inComment = (t, idx) => lineOf(t, idx).includes('#');
const countDlc = t => ({ feat: (t.match(/has_dlc_feature\s*=/g) || []).length, dlc: (t.match(/^\s*dlc\s*=/gm) || []).length });
function braceBalance(t) {
  let d = 0, q = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) { if (c === '"') q = false; continue; }
    if (c === '"') { q = true; continue; }
    if (c === '#') { const nl = t.indexOf('\n', i); i = nl < 0 ? t.length : nl; continue; }
    if (c === '{') d++; else if (c === '}') { d--; if (d < 0) return d; }
  }
  return d;
}

// ------------------------------------------------------------------------------------------------ the rulings, file by file
// mode: the rung set per industry for the file's token rules (default 'all'; 'keep' leaves that industry's keys alone);
// byBlock: per top-level block (event, trigger, modifier), overriding mode; tp: per modifier block, the rung set of its throughput
// lines (default 'all', 'keep' = rung 0 only, as vanilla wrote it); n: the token rewrites the file must take, exactly.
// ⭐ THE GREAT WORKS JOURNAL GROUP (2026-11-08, the user: "I'd rather add a category and then add canals to it together with dams"): vanilla's
//   four canal entries and our dam surveys sit in vanilla's unthemed je_group_technology, so the journal lists them loose (under "Additional
//   journal entries" and the generic concluded block). A themed group of their own (game 1.15's `themed = yes`), defined here so it exists in
//   every book (emit_dams.mjs names the same key for the surveys). Purely visual: no vanilla script reads a journal entry's group; the group
//   keeps je_group_technology's `context = country` and, like it, no `updates_strategic_region_stances`. Its file sorts before the research
//   group's (zzz_pm_rehaul_great… < zzz_pm_rehaul_research…), which places it above the long research block if the journal keeps definition order.
const WORKS_GROUP = 'je_group_pmr_great_works', WORKS_NAME = 'Great Works';
const CRAFT_INDS = Object.values(IND).filter(i => i.craft).map(i => i.id);
const ncAll = Object.fromEntries(CRAFT_INDS.map(x => [x, 'nc']));
const SPEC = {
  // ---------------------------------------------------------------- tier 1: gameplay and research pacing
  'common/decisions/grand_exhibition_decision.txt': { n: 1 },                                   // A4: any academy rung at level 10
  'common/journal_entries/00_art_jes.txt': {                                                   // A5–A8, F1 (c)
    snips: [
      // je_realism complete: one realist (e1) academy >= 90% staffed — the share clause goes (F1 c)
      { re: /any_scope_building\s*=\s*\{\s*filter\s*=\s*\{\s*is_building_type\s*=\s*building_art_academy\s*\}\s*occupancy\s*>=\s*0\.9\s*has_active_production_method\s*=\s*pm_realist_art\s*percent\s*=\s*1\s*\}/g,
        to: () => `any_scope_building = {\n\t\t\t${runsMainH('pm_realist_art')} = yes\n\t\t\toccupancy >= 0.9\n\t\t}`, n: 1 },
      // je_camera / je_film complete: the "> 75% of academies" clause goes; the level-5 academy of the rung stays (F1 c)
      { re: /\n[ \t]*any_scope_building\s*=\s*\{\s*filter\s*=\s*\{\s*is_building_type\s*=\s*building_art_academy\s*\}\s*percent\s*>\s*0\.75\s*has_active_production_method\s*=\s*pm_(?:photographic|film)_art\s*occupancy\s*>\s*0\.75\s*\}/g,
        to: '', n: 2 },
    // 1.15: 12 (1.13.11: 9). The outcome rework gave je_romanticism a level target (2 + the largest traditional-art academy's level,
    // read in `immediate` by has_active_production_method = pm_traditional_art) and two branches of its completion test, each naming the
    // academy and pm_traditional_art: three more tokens of the same class, rewritten to the t0 rung like the one 1.13 had.
    ], n: 12 },
  'common/journal_entries/00_belle_epoque.txt': { n: 4 },                                      // A9 (e2+ through the method rule), A10
  'common/journal_entries/00_liberalism.txt': { n: 1 },                                        // A11
  'common/journal_entries/00_player_objectives_economic_dominance.txt': { n: 4 },              // A12, A13
  'common/journal_entries/00_prohibition_laws.txt': { n: 1 },                                  // A14 (the stills through is_distillery)
  'common/journal_entries/00_trade_route_event_missions.txt': { n: 1 },                        // A15
  'common/journal_entries/03_russia.txt': { n: 1 },                                            // A16
  'common/journal_entries/00_canals.txt': {                                                    // the Great Works group (above), 2026-11-08
    snips: [{ re: /\bgroup\s*=\s*je_group_technology\b/g, to: () => `group = ${WORKS_GROUP}`, n: 4 }], n: 0 },
  'common/journal_entries/06_economic_regeneration.txt': {                                     // G3: light industry, crafts out
    crafts: true,
    snips: [{ re: /state_has_building_group_levels\s*=\s*\{\s*type\s*=\s*bg_light_industry\s*value\s*>=\s*(\d+)\s*\}/g,
      to: (_, v) => `${reg(VAL, 'pmr_light_industry_levels_nc', lightLevelsNc)} >= ${v}`, n: 4 }], n: 0 },
  // ---- game 1.15's three new level counts, crafts out (G4–G6; GAME_UPDATE_1_15.md Q11, BALANCE_FRAMEWORK §10.109.4), native counts
  'common/script_values/ip5_je_values.txt': {                                                  // G4: the five-year plan's light-industry goal
    crafts: true,
    snips: [{ within: 'five_year_plan_light_industry_levels_value', re: /value\s*=\s*"country_has_building_group_levels\(bg_light_industry\)"/g,
      to: () => `value = ${reg(VAL, 'pmr_country_light_industry_levels_nc', countryLightLevelsNc)}`, n: 1 }], n: 0 },
  'common/journal_entries/00_communism.txt': {                                                 // G4: the plan's light-industry baseline
    crafts: true,
    snips: [{ re: /value\s*=\s*"root\.country_has_building_group_levels\(bg_light_industry\)"/g,
      to: () => `value = {\n\t\t\t\t\tvalue = "root.country_has_building_group_levels(bg_light_industry)"\n\t\t\t\t\tsubtract = "root.country_has_building_group_levels(${CRAFT_BG})"\n\t\t\t\t}`, n: 1 }], n: 0 },
  'common/journal_entries/08_tsarpoints.txt': {                                                // G5: the Tsar's favourite-industry mission
    crafts: true,
    snips: [
      { re: /value\s*=\s*"root\.country_has_building_group_levels\(var:tp_fav_industry_group\)"/g,      // the baseline (journal-entry scope)
        to: () => `value = {\n\t\t\t\t\tvalue = "root.country_has_building_group_levels(var:tp_fav_industry_group)"\n\t\t\t\t\tif = {\n\t\t\t\t\t\tlimit = { root.var:tp_fav_industry_group ?= bg:bg_light_industry }\n\t\t\t\t\t\tsubtract = "root.country_has_building_group_levels(${CRAFT_BG})"\n\t\t\t\t\t}\n\t\t\t\t}`, n: 1 },
      { re: /country_has_building_group_levels\s*=\s*\{\s*type\s*=\s*var:tp_fav_industry_group\s*value\s*>=\s*(scope:journal_entry\.var:tp_fav_industry_target)\s*\}/g,
        to: (_, tgt) => `${reg(VAL, 'pmr_tp_fav_industry_levels_nc', tpFavLevelsNc)} >= ${tgt}`, n: 1 },   // the goal (country scope)
    ], n: 0 },
  'common/scripted_effects/00_ai_decree_effects.txt': {                                        // G6: the AI's manufacturing-decree states
    crafts: true,
    snips: [{ re: /"state_has_building_group_levels\(bg_manufacturing\)"/g,
      to: () => reg(VAL, 'pmr_manufacturing_levels_nc', manufacturingLevelsNc), n: 2 }], n: 0 },
  // ---- G7: an interest group's negotiation promise to expand a building group (IP4; since 1.13, missed by the 1.0 audit; found for
  //      GAME_UPDATE_1_15 Q10 / landmine L48): crafts out when the promised group is light industry, native counts as G4–G6
  'common/script_values/negotiation_values.txt': {                                            // G7: the existing levels and the target
    crafts: true,
    snips: [{ re: /add\s*=\s*"owner\.country_has_building_group_levels\(scope:ig_for_calc\.var:promised_building_group\)"/g,
      to: () => `add = { value = "owner.country_has_building_group_levels(scope:ig_for_calc.var:promised_building_group)"  if = { limit = { scope:ig_for_calc.var:promised_building_group ?= bg:bg_light_industry }  subtract = "owner.country_has_building_group_levels(${CRAFT_BG})" } }`, n: 2 }], n: 0 },
  'common/journal_entries/00_negotiation_quests_je.txt': {                                    // G7: the promise's completion
    crafts: true,
    snips: [{ re: /country_has_building_group_levels\s*=\s*\{\s*type\s*=\s*scope:ig\.var:promised_building_group\s*value\s*>=\s*(scope:ig\.var:building_group_level_increase)\s*\}/g,
      to: (_, tgt) => `scope:ig.building_group_levels_existing >= ${tgt}`, n: 1 }], n: 0 },
  // ---- G8: game 1.15.3's power-plant AI desire ("private construction favors power plants in industrialized, populous states"): the
  //      state's manufacturing levels × 100 × population (≤ 2M) ÷ 1M, ≤ 8,000. HELD OUT (BALANCE_FRAMEWORK §10.143, the user 2026-12-06):
  //      the power plant keeps vanilla 1.15.2's desire (our plant costs 4 × vanilla's, §10.89.1, and the dams compete with it). The term
  //      also counted the crafts (landmine L48, GAME_UPDATE_1_15_3.md X20); with it gone nothing is left to take them out of.
  //      The file is the build's own copy (build.ps1 writes the owned urban-centre buildings first); emit_ai_value_adds runs after.
  'common/buildings/06_urban_center.txt': {
    snips: [{ within: 'building_power_plant',
      re: /(\n[ \t]*)#[ \t]*Favor industrialized and populous states[^\n]*\n[ \t]*add\s*=\s*\{\s*value\s*=\s*"state_has_building_group_levels\(bg_manufacturing\)"\s*multiply\s*=\s*100\s*multiply\s*=\s*\{\s*value\s*=\s*state_population\s*divide\s*=\s*1000000\s*max\s*=\s*2\s*\}\s*max\s*=\s*8000\s*\}/g,
      to: (_, nl) => `${nl}# PM & Tech Rehaul: vanilla 1.15.3's term favouring industrialized, populous states is held out - the power plant keeps 1.15.2's desire (BALANCE_FRAMEWORK §10.143)`, n: 1 }], n: 0 },
  'common/laws/01_economic_system.txt': {                                                      // A17: the ban demolishes EVERY rung
    snips: [{ re: /if\s*=\s*\{\s*limit\s*=\s*\{\s*has_building\s*=\s*(building_[a-z_0-9]+)\s*\}\s*remove_building\s*=\s*\1\s*\}/g,
      to: (whole, k) => {
        if (!R0.has(k)) return whole;
        const keys = [...ind(R0.get(k)).buildings.keys()];
        const pad = '\t\t\t\t';
        return keys.map((b, i) => `${i ? '\n' + pad : ''}if = {\n${pad}\tlimit = {\n${pad}\t\thas_building = ${b}\n${pad}\t}\n${pad}\tremove_building = ${b}\n${pad}}`).join('');
      }, n: 15, counted: k => R0.has(k), nTiered: 10 }],
    // the expansion writes rung 0's own if-block back: the token rules leave the file alone
    mode: Object.fromEntries([...R0.values()].map(x => [x, 'keep'])), n: 0 },
  'common/scripted_triggers/00_scripted_triggers.txt': {                                       // A25–A31, F10
    snips: [
      { block: 'has_industrialized_pm', body: () => `\tany_scope_building = {\n\t\t${methodsH('pmr_is_industrialized_building', vanillaPms('common/scripted_triggers/00_scripted_triggers.txt', 'has_industrialized_pm'))} = yes\n\t}\n` },
      { block: 'using_watertube_boiler', body: () => `\tany_scope_building = {\n\t\t${methodsH('pmr_runs_watertube_boiler', vanillaPms('common/scripted_triggers/00_scripted_triggers.txt', 'using_watertube_boiler'))} = yes\n\t}\n` },
    ],
    // has_industry_building (caller economy_laws.6, "Industry Suffers": crafts IN, the user) stays every rung; is_industry_building
    // (callers revolution_events_03 .3/.4 and election_other_parties .1: factories, crafts OUT) takes the non-craft rungs (F10).
    // is_production_building has no vanilla caller (A30: ANY-C if rewritten).
    byBlock: { is_industry_building: ncAll, is_production_building: ncAll }, n: 40 },
  'common/scripted_effects/00_scripted_effects.txt': {                                         // A25: the building that runs the method
    snips: [{ within: 'save_industrialized_pm_building_and_state', sub: 'limit', body: () => `\t\t\t${methodsH('pmr_is_industrialized_building', vanillaPms('common/scripted_triggers/00_scripted_triggers.txt', 'has_industrialized_pm'))} = yes\n\t\t` }],
    n: 0 },
  'common/ai_strategies/00_default_strategy.txt': { mode: { textile: 'nc', furniture: 'nc' }, n: 3 },   // A2: the rungs that eat dye, silk, hardwood
  // ---------------------------------------------------------------- tier 2: flavour and narrowing
  'common/scripted_buttons/00_balkan_wars_buttons.txt': { n: 6 },                              // A19
  'common/scripted_buttons/03_paraguay_scripted_buttons.txt': { n: 2 },                        // A20 (the created mill stays e0)
  'common/scripted_buttons/05_serbia_buttons.txt': { n: 1 },                                   // A21: any paper rung, the craft included
  'common/scripted_buttons/06_vernacular_buttons.txt': {                                       // A22, A23 (food factory rungs, level 3), A24, G1
    mode: { food: 'nc' }, crafts: true,
    snips: [{ re: /is_building_group\s*=\s*bg_light_industry(\s+)level\s*>=\s*(\d+)/g,
      to: (_, ws, v) => `is_building_group = bg_light_industry${ws}NOT = { is_building_group = bg_pmr_crafts }${ws}level >= ${v}`, n: 4 }],
    n: 6 },
  'common/scripted_effects/00_victoria_scripted_effects.txt': {                                // A33
    n: 1 },
  // G2 since game 1.15: the July-Monarchy progress moved from fra_weekly_pulse_orleanist_progress (removed from scripted_effects) into
  // the divided_monarchists_orleanist_progress_bar, whose "from factories" term tests profitable manufacturing twice (the limit and the
  // level sum). Both are that bar's — the file names bg_manufacturing nowhere else — so the snippet runs on the whole file (the bar's
  // definition line is indented by one space, which topBlocks does not read as top level).
  'common/scripted_progress_bars/00_victoria_progress_bars.txt': {                             // G2
    crafts: true,
    snips: [{ re: /is_building_group\s*=\s*bg_manufacturing(\s+)weekly_profit\s*>\s*0/g,
      to: (_, ws) => `is_building_group = bg_manufacturing${ws}NOT = { is_building_group = bg_pmr_crafts }${ws}weekly_profit > 0`, n: 2 }],
    n: 0 },
  // ---------------------------------------------------------------- game 1.15: the Russian content (State and Revolution, ip5) — A79–A84
  // A79 the literature-golden-age bars: a country's academy levels >= N is one test per rung (A4's reading: any rung alone at the level);
  // a main-method share (rlit_art_academy_pm with a realist / photographic / film method) loses its share clause as F1 (c) ruled for the
  // art journal entries — old academies never empty, so "over half the academies on film" is out of reach — and reads "an academy runs it"
  'common/scripted_progress_bars/00_rlit_progress_bars.txt': {                                 // A79
    snips: [
      { re: /country_has_building_type_levels\s*=\s*\{\s*target\s*=\s*bt:building_art_academy\s*value\s*>=\s*(\d+)\s*\}/g,
        to: (_, v) => `${reg(TRIG, 'pmr_country_art_academy_levels', () => orBody(bTerms('art_academy', rungSet('art_academy', 'all')).whole
          .map(k => `country_has_building_type_levels = { target = bt:${k} value >= $V$ }`)))} = { V = ${v} }`, n: 2 },
      { re: /rlit_art_academy_pm\s*=\s*\{\s*PM\s*=\s*(pm_(?:realist|photographic|film)_art)\s*\}/g,
        to: (_, pm) => `any_scope_building = { ${runsMainH(pm)} = yes }`, n: 3 },
    ], n: 0 },
  // A80 the share trigger itself: its filter covers every academy rung, so the calls with a secondary method (patronage, independent
  // artists — on every rung) keep their meaning, share included
  'common/scripted_triggers/00_rlit_scripted_triggers.txt': { n: 1 },                           // A80
  'common/scripted_buttons/08_tsarpoints_buttons.txt': { n: 1 },                                // A81: a munition plant of level 3, any rung
  'events/rlit_cluster1_golden_age.txt': { n: 8 },                                              // A82: a random academy / paper mill, any rung
  // A85 the same in the crossroads cluster; its four create_building = { building = building_art_academy } (a theatre founding an
  // academy where none stands) stay on rung 0, as A35's ad hoc steel mill does — the one rung no state owner lacks the technology for
  'events/rlit_cluster2_crossroads.txt': { n: 11 },                                             // A85
  'events/russia_events/ip5_russian_events_03.txt': { n: 7 },                                    // A86: the Peredvizhniki on the realist rung
  'common/static_modifiers/00_ip5_06_modifiers.txt': { tpn: 2 },                               // A83: Hromada's academy throughput, every rung
  'common/static_modifiers/00_rlit_static_modifiers.txt': { tpn: 3 },                          // A84: academy and paper throughput, every rung
  'common/scripted_effects/04_negotiation_scripted_effects.txt': {                             // A34: the highest rung held
    snips: ['art_academy', 'artillery', 'munition', 'arms'].flatMap(x => {
      const k = ind(x).r0;
      return [
        { re: new RegExp(`bt:${k}\\s*=\\s*\\{\\s*building_can_be_promised\\s*=\\s*yes\\s*\\}`, 'g'), to: () => `${promiseH(x).can} = yes`, n: 1 },
        { re: new RegExp(`set_variable\\s*=\\s*\\{\\s*name\\s*=\\s*promised_building_type\\s*value\\s*=\\s*bt:${k}\\s*\\}`, 'g'), to: () => `${promiseH(x).eff} = yes`, n: 1 },
      ];
    }), n: 0 },
  'common/amendments/00_amendments_enactment_04.txt': { tpn: 1 },                                      // D1
  'common/power_bloc_principles/00_power_bloc_principles.txt': { tpn: 9 },                             // D2–D4: every arms, artillery, automotive rung
  'common/static_modifiers/00_ip3_02_modifiers.txt': { tpn: 2 },                                       // D6, D7
  'common/static_modifiers/00_ip3_03_modifiers.txt': { tpn: 3 },                                       // D8–D10
  'common/static_modifiers/00_ip3_04_modifiers.txt': { tpn: 3 },                                       // D11–D13
  'common/static_modifiers/00_ip4_03_modifiers.txt': { tpn: 1 },                                       // D14
  'common/static_modifiers/00_ip4_04_modifiers.txt': { tpn: 1 },                                       // D15
  'common/static_modifiers/02_event_modifiers.txt': { tpn: 10, tp: {                                    // D16–D26
    modifier_bg_diminished_rum_production: { food: 'nc' },                                     // D16: the distilling host, not the bakeries
    plastic_production_modifier: { glass: 'e3' },                                              // D18: the plastics rung the event requires
    elevator_goods_production_modifier: { glass: 'nc' },                                       // D24: steel every rung, glass e1+
    realist_art: { art_academy: 'e1' },                                                        // D25
    romantic_building_modifier: { art_academy: 'keep' },                                       // D26: e0 (traditional art)
  } },
  'common/static_modifiers/104_modifiers.txt': { tpn: 3 },                                             // D27–D29
  'common/static_modifiers/105_modifiers.txt': { tpn: 1, tp: { banned_degenerate_art: { art_academy: 'keep' } } },   // D30; D31 has no vanilla user
  'common/static_modifiers/agitators_4_modifiers.txt': { tpn: 4, tp: {                                 // D33–D36
    modifier_haute_couture_competition: { textile: 'nc' },                                     // D33: textile factory rungs only (the user)
    modifier_trad_arts_bonus: { art_academy: 'e0_e2' },                                        // D34: not film
  } },
  'common/static_modifiers/agitators_4_revolution_modifiers.txt': { tpn: 1 },                          // D37: every paper rung, the craft included
  'common/static_modifiers/brazil_2_modifiers.txt': { tpn: 2 },                                        // D38, D39
  'common/static_modifiers/content_1_modifiers.txt': { tpn: 1, tp: { steam_engine_production: { motor: 'keep' } } }, // D40 steam engines only; D41
  'common/static_modifiers/content_2_modifiers.txt': { tpn: 1, tp: { high_distribution_news_cycle: { paper: 'nc' } } }, // D42: e1+
  'common/static_modifiers/content_3_modifiers.txt': { tpn: 4, tp: { wartime_production_act: { arms: 'keep', artillery: 'keep' } } }, // D43 no user; D44–D45 every rung (the user)
  'common/static_modifiers/content_4_modifiers.txt': { tpn: 2 },                                       // D46
  'common/static_modifiers/japan_single_fire_events_modifiers.txt': { tpn: 1 },                        // D47: every food rung, the craft included
  'common/static_modifiers/montenegrin_modifiers.txt': { tpn: 2 },                                     // D48, D49
  'events/assassination_events.txt': { n: 2 },                                                 // A36
  'events/balkans_events/03_ip3_austria_events.txt': { n: 2 },                                 // A37
  'events/balkans_events/montenegro_events.txt': {                                             // A18: the first arms factory of any rung
    snips: [{ re: /b:building_arms_industry\s*=\s*\{\s*save_scope_as\s*=\s*arms\s*\}/g,
      to: () => `random_scope_building = {\n\t\t\t\tlimit = { ${isH('arms', 'all')} = yes }\n\t\t\t\tsave_scope_as = arms\n\t\t\t}`, n: 1 }],
    n: 3 },
  'events/balkans_events/national_awakening.txt': { n: 3 },                                    // A38
  'events/belle_epoque_events.txt': {                                                          // A39–A43
    byBlock: { 'belle_epoque_events.6': { art_academy: 'e0_e2' }, 'belle_epoque_events.14': { textile: 'nc' } }, n: 9 },
  'events/brazil/amazonas.txt': { n: 1 },                                                      // A44 (the created academy stays e0)
  'events/brazil/paraguay.txt': { n: 1 },                                                      // A20
  'events/decree_events.txt': { n: 2 },                                                        // A45
  'events/decree_events_02.txt': { mode: ncAll, n: 52 },                                       // A46: crafts out, vanilla's list kept
  'events/fascism_events.txt': { n: 3 },                                                       // A47
  'events/iberia_events/ip4_anarchism_events.txt': { n: 1 },                                   // A48
  'events/ig_suppression_events.txt': { n: 1 },                                                // A49
  'events/industrial_accidents_events.txt': {                                                  // A50–A53
    snips: [
      // .1 Triangle Shirtwaist: a garment factory with mechanised looms = textile e2+ (the sewing-machine host)
      { re: /has_building\s*=\s*building_textile_mill\s*NOT\s*=\s*\{\s*is_production_method_active\s*=\s*\{\s*building_type\s*=\s*building_textile_mill\s*production_method\s*=\s*pm_traditional_looms\s*\}\s*\}/g,
        to: () => `${hasH('textile', 'e2plus')} = yes`, n: 2 },
      // .4 the Great Molasses Flood: a food building running a still
      { re: /has_building\s*=\s*building_food_industry\s*NOT\s*=\s*\{\s*is_production_method_active\s*=\s*\{\s*building_type\s*=\s*building_food_industry\s*production_method\s*=\s*pm_disabled_distillery\s*\}\s*\}/g,
        to: 'has_distillery = yes', n: 2 },
    ],
    mode: { textile: 'nc' }, n: 2 },                                                           // .2 the dyeworks: textile e1+
  'events/japan_events/ep2_japan_events_03.txt': { mode: { art_academy: 'keep' }, n: 2 },     // A54: e0 only
  'events/krakatoa_events.txt': { n: 3 },                                                      // A55
  'events/law_events/citizenship_laws.txt': { n: 2 },                                          // A56
  'events/law_events/economy_laws.txt': { n: 2 },                                              // A57 (light industry through has_industry_building)
  'events/liberalism.txt': { n: 3 },                                                           // A11
  'events/pm_events.txt': { n: 6 },                                                            // A59, A60
  'events/tech_events/camera_film_pm_events.txt': { n: 4 },                                    // A65, A66
  'events/tech_events/military_tech_events.txt': {                                             // A67: rifles or newer
    snips: [{ re: /OR\s*=\s*\{\s*has_active_production_method\s*=\s*pm_rifles\s*has_active_production_method\s*=\s*pm_repeaters\s*has_active_production_method\s*=\s*pm_bolt_action_rifles\s*\}/g,
      to: () => `${isH('arms', 'e1plus')} = yes`, n: 3 }], n: 3 },
  'events/tech_events/production_tech_events.txt': {                                           // A68–A74
    snips: [
      // .200 Plastic Production: one level-5 plastics (e3) glassworks — the share clause goes (F1 c)
      { re: /any_scope_building\s*=\s*\{\s*filter\s*=\s*\{\s*is_building_type\s*=\s*building_glassworks\s*\}\s*percent\s*>=\s*0\.5\s*occupancy\s*>\s*0\.75\s*weekly_profit\s*>\s*10\s*cash_reserves_ratio\s*>\s*0\.25\s*weekly_profit\s*>\s*0\s*level\s*>=\s*5\s*has_active_production_method\s*=\s*pm_houseware_plastics\s*\}/g,
        to: () => `any_scope_building = {\n\t\t\t${runsMainH('pm_houseware_plastics')} = yes\n\t\t\tlevel >= 5\n\t\t}`, n: 1 },
    ],
    byBlock: { 'production_tech_events.200': { glass: 'e3' }, 'production_tech_events.700': { motor: 'keep' } }, n: 13 },
  'events/tech_events/society_tech_events.txt': {                                              // A75–A77
    snips: [{ re: /order_by\s*=\s*b:building_art_academy\.level/g, to: () => `order_by = b:${MAIN.get('pm_realist_art').rung.bkey}.level`, n: 1 }],
    byBlock: { 'society_tech_events.104': { glass: 'nc' } }, n: 9 },
  'events/tech_events/war_crimes_events.txt': { n: 2 },                                        // A78
  'events/trade_route_events.txt': { n: 1 },                                                   // A15
};

// the ACCEPTED list: files that still name a tiered vanilla key / main method / renamed secondary, and why that is right
const ACCEPTED = {
  'common/achievements/mp1_charters_of_commerce_achievements.txt': 'A1: achievements are off with any mod',
  'common/customizable_localization/99_ru_custom_loc.txt': 'Russian grammatical forms of the rung-0 names; cosmetic (higher rungs take the default form)',
  'common/customizable_localization/99_ru_custom_loc_V3.txt': 'game 1.15: the same Russian grammatical forms of the rung-0 names (the V3 set); cosmetic',
  'common/scripted_effects/00_victoria_on_actions_effects.txt': "A18/F11 since game 1.15: vanilla's Montenegro check moved here from 00_code_on_actions.txt; it stays, and the additive check in zzz_pm_rehaul_vanilla_refs.txt covers every other arms rung",
  'common/modifier_type_definitions/01_building_modifier_types.txt': "vanilla's own declarations of the rung-0 modifier types",
  'common/scripted_triggers/00_gfx_route_graphics_triggers.txt': 'A32: map train visuals; cosmetic',
  'common/on_actions/00_code_on_actions.txt': "A18/F11: vanilla's Montenegro check stays (7,963 lines); the additive check in zzz_pm_rehaul_vanilla_refs.txt covers every other arms rung",
  'common/static_modifiers/00_ep2_03_modifiers.txt': 'D5: ukiyo-e is traditional art, rung 0 by ruling',
  'events/agitators_events/land_ownership_law_events.txt': 'A35: "an ad hoc steel mill" starts the e0 rung on purpose',
  'common/ai_strategies/01_admin_strategies.txt': 'R2.3: the tooling and explosives subsidies are the config\'s building_subsidies (the coordinator\'s step), not this emitter\'s',
  // the mod 1.2 book's deposit rungs (§10.125):
  'common/modifier_type_definitions/99_todo_sort_into_other_files.txt': "vanilla's own declaration of building_fishing_wharf_throughput_add (the rungs' types are declared by emit_companies.mjs)",
  'common/objective_subgoals/00_subgoals_tutorial.txt': "the tutorial's 'switch a logging camp to saw mills' suggestion: can_activate_production_method reads false once saw mills is a rung of its own, so the tutorial offers its other suggestions (one alternative of an else_if chain)",
};

// ------------------------------------------------------------------------------------------------ helper bodies needing the game
// ⭐ CRAFTS OUT BY NATIVE COUNTS, NEVER A SCRIPT LOOP (GAME_UPDATE_1_15.md Q11, BALANCE_FRAMEWORK §10.109.4; the user, 2026-11-08, on
//   performance). The engine's group-level counters include child groups — vanilla's own AI decrees count bg_manufacturing and bg_extraction,
//   which hold no building directly — and every craft sits in ONE child group of light industry (CRAFT_BG, bg_pmr_crafts). So "crafts out"
//   is the parent group's count minus the craft group's: two engine lookups, vanilla's cost. (Until 2026-11-08 G3 summed levels in an
//   every_scope_building loop.) The init on_action checks the child-group premise once a game in debug builds (build.ps1, PM_TECH_REHAUL WARN).
const CRAFT_BGS = [...new Set((cfg.industries || []).filter(i => !i.disabled).flatMap(i => (i.tiers || []).filter(t => t.craft).map(t => t.building_group)))];
if (CRAFT_BGS.length > 1 || CRAFT_BGS.some(b => !b)) die(`the crafts sit in ${CRAFT_BGS.length} building groups (${CRAFT_BGS.join(', ')}) - the native craft-out counts assume one`);
const CRAFT_BG = CRAFT_BGS[0] || null;
const minusCrafts = (fn, group) => `\tvalue = "${fn}(${group})"\n\tsubtract = "${fn}(${CRAFT_BG})"\n`;
function lightLevelsNc() { return minusCrafts('state_has_building_group_levels', 'bg_light_industry'); }               // state (G3)
function manufacturingLevelsNc() { return minusCrafts('state_has_building_group_levels', 'bg_manufacturing'); }        // state (G6)
function countryLightLevelsNc() { return minusCrafts('country_has_building_group_levels', 'bg_light_industry'); }      // country (G4)
function tpFavLevelsNc() {                                                                                             // country (G5)
  return `\tvalue = "country_has_building_group_levels(var:tp_fav_industry_group)"\n\tif = {\n\t\tlimit = { var:tp_fav_industry_group ?= bg:bg_light_industry }\n\t\tsubtract = "country_has_building_group_levels(${CRAFT_BG})"\n\t}\n`;
}
// the build's own copy where an earlier emitter wrote this path (theirs, regenerated from vanilla), else the live game text; never a copy
// this emitter wrote itself (a re-run over the same folder would transform twice)
const HEAD = '# PM & Tech Rehaul: regenerated from vanilla every build by tools/emit_vanilla_refs.mjs';
const srcOf = rel => {
  const p = join(MOD, rel);
  return existsSync(p) && !unbom(rd(p)).startsWith(HEAD) ? p : join(GAME, rel);
};
function vanillaPms(rel, block) {
  const t = unbom(rd(join(GAME, rel)));
  const b = topBlocks(t).find(x => x.name === block) || die(`${rel}: no top-level ${block}`);
  const pms = [...t.slice(b.open, b.end).matchAll(/production_method\s*=\s*(pm_[\w-]+)/g)].map(m => m[1]);
  if (!pms.length) die(`${rel} ${block}: no production_method left to read — the vanilla block changed`);
  return pms;
}

// ------------------------------------------------------------------------------------------------ the transform
const stats = { files: 0, tokens: 0, snips: 0, tp: 0, collisions: [] };
const TP_KEYS = new Set();
// ⭐ THE DEPOSIT RUNGS (the mod 1.2 book; ruled 2026-11-21, §10.125: "a reference to a deposit's vanilla key reaches every rung of it"). A
//   deposit's rewrites are counted APART from the audited factory counts (`spec.n` / `spec.tpn` stay the audit's), printed per file, and a
//   file that names a deposit key in a rewritable form is transformed whether or not the audit lists it (`depositOnly`: its factory
//   references, if any, are left exactly as the audit left them). Two deposit-only line rules, both "every rung": an AI preference line
//   (`building_coal_mine = wants_to_have`, the resource strategy's subsidies) becomes one line per rung, and the terrain's mine count
//   (`if = { limit = { exists = state.b:<deposit> } add = state.b:<deposit>.level }`) one block per rung. LEFT AS WRITTEN, because the first
//   rung keeps slots wherever vanilla has the deposit (emit_deposit_slots.mjs) so the form means what it meant: has_potential_resource,
//   num_potential_resources(…), force_resource_discovery, `type = <deposit>` (remaining_undepleted, an achievement), a building group's
//   default_building, and the tutorial's `b:building_logging_camp` link.
const DEP_IDS = new Set((cfg.industries || []).filter(i => i.deposit && !i.disabled).map(i => i.id));
const isDepKey = k => R0.has(k) && DEP_IDS.has(R0.get(k));
const DEP_KEEP_LINE = /has_potential_resource\s*=|num_potential_resources\s*\(|force_resource_discovery\s*=|^\s*type\s*=|default_building\s*=|\bb:building_[a-z_0-9]+\s*=\s*\{\s*save_scope_as\s*=\s*tutorial_building_target/;
const depStats = { files: [], keptForms: 0 };
const AI_PREF = /^(\s*)(building_[a-z_0-9]+)(\s*=\s*)(must_have|wants_to_have|nice_to_have|should_have|dont_want)(\s*)$/;
function transform(rel, spec) {
  // a file an external AI mod replaces (config `external_ai`, tools/emit_external_ai.mjs wrote its text into the build first): its own
  //   counts, declared in the book (`external_ai.ref_counts[rel]` = { n, tpn }), stand for the audit's - asserted exactly as those are
  const xo = cfg.external_ai?.ref_counts?.[rel];
  if (xo) { if (!existsSync(join(MOD, rel))) die(`${rel}: external_ai.ref_counts names it, but the build holds no external copy of it`); spec = { ...spec, ...xo }; console.log(`emit_vanilla_refs: ${rel} is ${cfg.external_ai.name}'s - its counts (n ${xo.n ?? spec.n}, tpn ${xo.tpn ?? spec.tpn ?? 0}) from the book`); }
  const src = srcOf(rel);
  if (src.startsWith(join(MOD))) stats.collisions.push(rel);
  if (!existsSync(src)) die(`${rel}: no such file in the game`);
  const raw = rd(src), hadBom = raw.startsWith(BOM);
  let t = unbom(raw);
  const before = countDlc(t);
  if (spec.crafts && !HAS_CRAFTS) spec = { ...spec, snips: [] };
  let depN = 0, depTp = 0, depTok = 0;   // a deposit's rewrites: all (depN), of them the token rules' (depTok), and its throughput lines
  // the deposit-only line rules (every rung): the terrain's per-deposit mine count, and an AI preference line
  if (DEP_IDS.size) {
    t = t.replace(/(\n[ \t]*)if\s*=\s*\{\s*limit\s*=\s*\{\s*exists\s*=\s*state\.b:(building_[a-z_0-9]+)\s*\}\s*add\s*=\s*state\.b:\2\.level\s*\}/g, (whole, nl, k, off) => {
      if (!isDepKey(k) || inComment(t, off + nl.length)) return whole;
      depN++;
      return ind(R0.get(k)).rungs.filter(r => !r.merged).map(r => `${nl}if = { limit = { exists = state.b:${r.key} } add = state.b:${r.key}.level }`).join('');
    });
    t = t.split('\n').map(l => { const h = l.indexOf('#'); const code = h < 0 ? l : l.slice(0, h), rest = h < 0 ? '' : l.slice(h);
      const m = AI_PREF.exec(code); if (!m || !isDepKey(m[2])) return l;
      depN++; return ind(R0.get(m[2])).rungs.filter(r => !r.merged).map(r => `${m[1]}${r.key}${m[3]}${m[4]}`).join('\n') + (rest ? ' ' + rest : ''); }).join('\n');
  }
  // 1. snippets
  for (const s of spec.snips || []) {
    if (s.block) {
      const b = topBlocks(t).filter(x => x.name === s.block);
      if (b.length !== 1) die(`${rel}: top-level ${s.block} found ${b.length}×`);
      t = t.slice(0, b[0].open + 1) + '\n' + s.body() + t.slice(b[0].end - 1);
      stats.snips++; continue;
    }
    if (s.within && s.sub) {
      const b = topBlocks(t).filter(x => x.name === s.within);
      if (b.length !== 1) die(`${rel}: top-level ${s.within} found ${b.length}×`);
      const m = new RegExp(`\\b${s.sub}\\s*=\\s*\\{`).exec(t.slice(b[0].open, b[0].end));
      if (!m) die(`${rel}: no ${s.sub} block in ${s.within}`);
      const open = b[0].open + m.index + m[0].length - 1, end = blockEnd(t, open);
      t = t.slice(0, open + 1) + '\n' + s.body() + t.slice(end - 1);
      stats.snips++; continue;
    }
    let lo = 0, hi = t.length;
    if (s.within) {
      const b = topBlocks(t).filter(x => x.name === s.within);
      if (b.length !== 1) die(`${rel}: top-level ${s.within} found ${b.length}×`);
      lo = b[0].open; hi = b[0].end;
    }
    let n = 0, nTiered = 0;
    const seg = t.slice(lo, hi).replace(s.re, (...a) => {
      const off = a[a.length - 2];
      if (inComment(t, lo + off)) return a[0];
      n++; if (s.counted && s.counted(a[1])) nTiered++;
      return typeof s.to === 'function' ? s.to(...a) : s.to;
    });
    if (n !== s.n) die(`${rel}: snippet ${s.re} matched ${n}×, expected ${s.n} — the vanilla text moved`);
    if (s.nTiered != null && nTiered !== s.nTiered) die(`${rel}: snippet ${s.re} hit ${nTiered} tiered industries, expected ${s.nTiered}`);
    t = t.slice(0, lo) + seg + t.slice(hi);
    stats.snips++;
  }
  // 2. multi-line method tests: is_production_method_active = { building_type = … production_method = … } (state scope)
  let n = 0, tpc = 0;
  t = t.replace(/is_production_method_active\s*=\s*\{\s*building_type\s*=\s*(building_[a-z_0-9]+)\s*production_method\s*=\s*(pm_[\w-]+)\s*\}/g, (whole, bt, pm, off) => {
    if (inComment(t, off)) return whole;
    if (SEC.has(pm)) { n++; return `${stateRunsSecH(pm)} = yes`; }
    if (MAIN.has(pm)) { n++; return `${stateRunsMainH(pm)} = yes`; }
    return whole;
  });
  // 3. token rules, line by line (comments untouched), with the ruled set per industry
  const blocks = topBlocks(t);
  const lines = t.split('\n');
  let pos = 0, bi = 0;
  const tpUsed = new Set();
  for (let i = 0; i < lines.length; i++) {
    while (bi < blocks.length && blocks[bi].end <= pos) bi++;
    const blk = (bi < blocks.length && blocks[bi].start <= pos) ? blocks[bi].name : null;
    const line = lines[i];
    const h = line.indexOf('#');
    let code = h < 0 ? line : line.slice(0, h);
    const rest = h < 0 ? '' : line.slice(h);
    const modeOf = x => (spec.depositOnly && !DEP_IDS.has(x)) ? 'keep' : (spec.byBlock && blk && spec.byBlock[blk] && spec.byBlock[blk][x]) || (spec.mode && spec.mode[x]) || 'all';
    // throughput lines: one line per ruled rung key
    const tm = /^(\s*)(building_[a-z_0-9]+)_throughput_add(\s*=\s*)(\S+)\s*$/.exec(code);
    if (!tm) for (const m of code.matchAll(/\b(building_[a-z_0-9]+)_throughput_add\b/g))
      if (R0.has(m[1])) die(`${rel}:${i + 1}: ${m[1]}_throughput_add in a line form the throughput rule cannot rewrite: "${line.trim()}"`);
    if (tm && R0.has(tm[2])) {
      const x = R0.get(tm[2]);
      const rule = (spec.depositOnly && !DEP_IDS.has(x)) ? 'keep' : (spec.tp && blk && spec.tp[blk] && spec.tp[blk][x]) || 'all';
      if (DEP_IDS.has(x) && rule !== 'keep') depTp++;
      if (spec.tp && blk && spec.tp[blk]) tpUsed.add(blk);
      if (rule !== 'keep') {
        const keys = bTerms(x, rungSet(x, rule)).whole;
        if (bTerms(x, rungSet(x, rule)).partial) die(`${rel} ${blk}: a throughput set cannot name a method (${x} ${rule})`);
        for (const k of keys) TP_KEYS.add(k);
        lines[i] = keys.map(k => `${tm[1]}${k}_throughput_add${tm[3]}${tm[4]}`).join('\n') + (rest ? ' ' + rest : '');
        stats.tp++; tpc++;
      }
      pos += line.length + 1; continue;
    }
    code = code.replace(/\b(is_building_type|has_building|has_active_building)(\s*=\s*)(building_[a-z_0-9]+)\b/g, (whole, op, eq, k) => {
      if (!R0.has(k)) return whole;
      const x = R0.get(k), mode = modeOf(x);
      if (mode === 'keep') return whole;
      n++; if (DEP_IDS.has(x)) { depN++; depTok++; }
      const name = op === 'is_building_type' ? isH(x, mode) : op === 'has_building' ? hasH(x, mode) : hasActiveH(x, mode);
      return `${name} = yes`;
    });
    code = code.replace(/\bhas_active_production_method(\s*=\s*)(pm_[\w-]+)/g, (whole, eq, pm) => {
      if (SEC.has(pm)) { n++; return `${runsSecH(pm)} = yes`; }
      if (MAIN.has(pm)) { const x = MAIN.get(pm).ind; if (modeOf(x) === 'keep') return whole; n++; if (DEP_IDS.has(x)) { depN++; depTok++; } return `${runsMainH(pm)} = yes`; }
      return whole;
    });
    lines[i] = code + rest;
    pos += line.length + 1;
  }
  t = lines.join('\n');
  for (const b of Object.keys(spec.tp || {})) if (!tpUsed.has(b)) die(`${rel}: throughput rule for ${b} matched no line — the vanilla modifier moved`);
  // residue: a b:/bt: link to a rung-0 key means a form the rules missed (a throughput line in an odd form dies in the loop above)
  for (const m of t.matchAll(/\b(?:b|bt):(building_[a-z_0-9]+)\b/g))
    if (R0.has(m[1]) && !inComment(t, m.index)) {
      // a deposit's link in a form that stays right on the first rung (DEP_KEEP_LINE) is left; anything else still needs a snippet
      const ls = t.lastIndexOf('\n', m.index) + 1, le = t.indexOf('\n', m.index); const line = t.slice(ls, le < 0 ? t.length : le);
      if (isDepKey(m[1]) && DEP_KEEP_LINE.test(line)) { depStats.keptForms++; continue; }
      // the per-rung mine count this emitter wrote above (the first rung's line names the vanilla key, as it should)
      if (isDepKey(m[1]) && /exists\s*=\s*state\.b:(building_[a-z_0-9]+)\s*\}\s*add\s*=\s*state\.b:\1\.level/.test(line)) continue;
      die(`${rel}: ${m[0]} left — a link to rung 0 needs a snippet`);
    }
  if (process.env.REFS_LEARN) console.log(`  learn: ${rel} n=${n} (spec ${spec.n}) tpn=${tpc} (spec ${spec.tpn}) deposits n=${depN} tp=${depTp}`);
  else if (tpc - depTp !== (spec.tpn || 0)) die(`${rel}: ${tpc - depTp} factory throughput line(s) expanded, expected ${spec.tpn || 0} — a vanilla modifier was added or moved; rule it (TIER_REFERENCE_AUDIT.md table D) and update the count`);
  else if (n - depTok !== (spec.n || 0)) die(`${rel}: ${n - depTok} factory token rewrite(s), expected ${spec.n} — the vanilla text changed; re-read the audit row and update the count`);
  if (depN || depTp) depStats.files.push(`${rel} (${depN} rewrite(s), ${depTp} throughput line(s))`);
  if (spec.depositOnly && !depN && !depTp) die(`${rel}: transformed for its deposit references and none was rewritten`);
  stats.tokens += n;
  // guards: DLC gates survive, braces balance, nothing tiered left in a form the rules missed
  const after = countDlc(t);
  if (after.feat !== before.feat || after.dlc !== before.dlc) die(`${rel}: DLC gates changed (has_dlc_feature ${before.feat} -> ${after.feat}, dlc = ${before.dlc} -> ${after.dlc}) — never unlock DLC content`);
  if (braceBalance(t) !== 0) die(`${rel}: brace imbalance after the transform`);
  const head = `# PM & Tech Rehaul: regenerated from vanilla every build by tools/emit_vanilla_refs.mjs (the tier-reference fix, TIER_REFERENCE_AUDIT.md). Do not hand-edit.\n`;
  W(rel, (hadBom ? BOM : '') + head + t);
  stats.files++;
  return n;
}
const W = (rel, text) => { const p = join(MOD, rel); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, text); };

const perFile = {};
// ⭐ the deposit files: every game file outside the audit that names a deposit key (or a deposit's vanilla main method) in a REWRITABLE form
//   is transformed deposit-only; the Russian name forms and vanilla's modifier declarations stay as the audit accepted them
const DEP_SPEC = {};
if (DEP_IDS.size) {
  const DEP_SKIP = /^(common\/(history|production_methods|production_method_groups|buildings|company_types|customizable_localization|modifier_type_definitions)|localization|gfx|map_data|dlc|tests)\//;
  const depKeys = [...R0.keys()].filter(isDepKey), depMains = [...MAIN].filter(([, v]) => DEP_IDS.has(v.ind)).map(([k]) => k);
  const kre = depKeys.join('|'), mre = depMains.join('|');
  const rewritable = new RegExp(`\\b(is_building_type|has_building|has_active_building)\\s*=\\s*(${kre})\\b|\\b(${kre})_throughput_add\\b|^\\s*(${kre})\\s*=\\s*(must_have|wants_to_have|nice_to_have|should_have|dont_want)\\s*$|exists\\s*=\\s*state\\.b:(${kre})\\b` + (mre ? `|has_active_production_method\\s*=\\s*(${mre})\\b` : ''), 'm');
  const walk0 = d => readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk0(join(d, e.name)) : [join(d, e.name)]);
  for (const root of ['common', 'events']) for (const f of walk0(join(GAME, root)).filter(x => x.endsWith('.txt'))) {
    const rel = relative(GAME, f).split(sep).join('/');
    if (SPEC[rel] || DEP_SKIP.test(rel)) continue;
    // a book with an external AI reads the build's own copy where the build holds one: the external text may have dropped vanilla's
    //   references (Kuromi's administrative strategies, spliced into 01_admin_strategies.txt, name no deposit)
    const fx = cfg.external_ai && existsSync(join(MOD, rel)) ? join(MOD, rel) : f;
    const code = unbom(rd(fx)).split('\n').map(l => l.replace(/#.*/, '')).join('\n');
    if (code.split('\n').some(l => rewritable.test(l))) DEP_SPEC[rel] = { depositOnly: true };
  }
}
for (const [rel, spec] of Object.entries(SPEC)) perFile[rel] = transform(rel, spec);
for (const [rel, spec] of Object.entries(DEP_SPEC)) perFile[rel] = transform(rel, spec);
if (DEP_IDS.size) console.log(`emit_vanilla_refs: deposit references (every rung) in ${depStats.files.length} file(s), ${Object.keys(DEP_SPEC).length} of them outside the audit: ${depStats.files.join('; ')}`);

// ------------------------------------------------------------------------------------------------ additive files
const GEN = '# GENERATED by tools/emit_vanilla_refs.mjs from the config — the tier-reference fix (TIER_REFERENCE_AUDIT.md). Do not hand-edit.\n';
// the Great Works journal group (WORKS_GROUP above): a new key in a file of its own, vanilla's 00_journal_entries.txt untouched
{
  const illu = 'gfx/interface/illustrations/journal/je_group_illu_technology.dds';
  if (!existsSync(join(GAME, illu))) die(`vanilla has no ${illu} - the Great Works group illustration moved`);
  W('common/journal_entry_groups/zzz_pm_rehaul_great_works_groups.txt', BOM + GEN +
    `${WORKS_GROUP} = {\n\tcontext = country\n\tillustration = "${illu}"\n\tthemed = yes\n}\n`);
}
const emitMap = (map, rel, note) => {
  if (!map.size) return;
  const body = [...map].sort((a, b) => a[0] < b[0] ? -1 : 1).map(([k, v]) => `${k} = {\n${v}}\n`).join('\n');
  if (braceBalance(body) !== 0) die(`${rel}: brace imbalance`);
  W(rel, BOM + GEN + note + '\n' + body);
};
emitMap(EFF, 'common/scripted_effects/zzz_pm_rehaul_industry_effects.txt',
  '# The negotiation promises (A34): the most advanced rung of the industry the IG\'s country already holds.\n');
emitMap(VAL, 'common/script_values/zzz_pm_rehaul_industry_values.txt',
  '# Building-group levels with the crafts left out, as two native counts (the group minus the craft group; never a loop, GAME_UPDATE_1_15 Q11):\n' +
  '# G3 je_spa_economic_regeneration (state), G4 the five-year plan (country), G5 the Tsar\'s favourite industry (country), G6 the AI decree states (state).\n');

// the Montenegro "True Aim" event (A18/F11): vanilla's monthly check sees only the musket rung; this fires it for any other arms rung,
// with the event's own DLC gate (dlc014, National Awakening = ip3_content) carried explicitly. Registered through on_actions (L22).
W('common/on_actions/zzz_pm_rehaul_vanilla_refs.txt', BOM + GEN +
`# A18: mon_state_formation.13 for Montenegro's first arms factory of ANY rung. Vanilla's own check (00_code_on_actions.txt, musket rung
# only) is untouched; this one fires only where vanilla's would not, so the event is never queued twice.
on_monthly_pulse_country = {
\ton_actions = {
\t\tpmr_mon_first_arms_factory
\t}
}

pmr_mon_first_arms_factory = {
\ttrigger = {
\t\thas_dlc_feature = ip3_content
\t\texists = c:MON
\t\tTHIS = c:MON
\t\tNOT = { has_variable = mon_state_formation_13_fired }
\t\tany_scope_state = { ${hasActiveH('arms', 'all')} = yes }
\t\tNOT = { any_scope_state = { has_active_building = ${ind('arms').r0} } }
\t}
\teffect = {
\t\ttrigger_event = { id = mon_state_formation.13 popup = yes }
\t}
}
`);
// the triggers, last: the on_action above registers one too
emitMap(TRIG, 'common/scripted_triggers/zzz_pm_rehaul_industry_triggers.txt',
  '# Building scope: pmr_is_<industry>[_<set>], pmr_runs_<vanilla main method>, pmr_runs_sec_<vanilla secondary>, pmr_can_promise_*.\n' +
  '# State or country scope: pmr_has_<industry>[_<set>], pmr_has_active_<industry>, pmr_state_runs_*. A set is all, nc (crafts out), e<k>plus,\n' +
  '# e<k> or e<a>_e<b> by the rung\'s tier (the config field is still era); a merged rung is its host building running its main method.\n');

// ------------------------------------------------------------------------------------------------ throughput modifier types
// vanilla hand-enumerates building_<key>_throughput_add; emit_companies declares the ones company prosperity names. Declare the rest.
const declared = new Set();
const vanillaDef = new Map();
for (const [d, isGame] of [[join(GAME, 'common/modifier_type_definitions'), true], [join(MOD, 'common/modifier_type_definitions'), false]])
  if (existsSync(d)) for (const f of readdirSync(d).filter(x => x.endsWith('.txt'))) {
    if (f === 'zzz_pm_rehaul_vanilla_refs_modifiers.txt') continue;
    const t = unbom(rd(join(d, f)));
    for (const b of topBlocks(t)) { declared.add(b.name); if (isGame) vanillaDef.set(b.name, t.slice(b.start, b.end)); }
  }
const newTypes = [...TP_KEYS].filter(k => !declared.has(`${k}_throughput_add`)).sort();
if (newTypes.length) {
  const out = ['# GENERATED by tools/emit_vanilla_refs.mjs - the throughput modifier types of the rung keys the vanilla modifiers now name and', '# nothing else declares (vanilla hand-enumerates building_<key>_throughput_add). Body copied from the rung-0 type.', ''];
  for (const k of newTypes) {
    const r0 = ind(Object.values(IND).find(i => i.buildings.has(k)).id).r0;
    const def = vanillaDef.get(`${r0}_throughput_add`) || die(`no vanilla modifier type ${r0}_throughput_add to copy for ${k}`);
    out.push(def.replace(`${r0}_throughput_add`, `${k}_throughput_add`), '');
  }
  W('common/modifier_type_definitions/zzz_pm_rehaul_vanilla_refs_modifiers.txt', BOM + out.join('\n'));
}
// loc, in every configured language: the rung-0 type's own vanilla line, its building reference re-pointed at the rung's short name
const LANGS = cfg.languages || ['english'];
for (const lang of LANGS) {
  let van = '';
  try { van = unbom(rd(join(GAME, `localization/${lang}/modifiers_l_${lang}.yml`))); } catch { van = ''; }
  const out = [`l_${lang}:`];
  for (const k of newTypes) {
    const r0 = ind(Object.values(IND).find(i => i.buildings.has(k)).id).r0;
    for (const suff of ['', '_desc']) {
      const m = new RegExp(`^\\s*(${r0}_throughput_add${suff}):(\\S*)\\s*(".*")\\s*$`, 'm').exec(van);
      if (!m) continue;
      // the BUILDING's short name (`<key>_pmr_bname`, build.ps1, 2026-11-08): a merged host's throughput reaches both its tiers
      out.push(` ${k}_throughput_add${suff}:${m[2]} ${m[3].replaceAll(`$${r0}$`, () => `$${k}_pmr_bname$`)}`);
    }
  }
  if (VAL.has('pmr_light_industry_levels_nc')) out.push(` pmr_light_industry_levels_nc:0 "Light industry levels (crafts excluded)"`);
  if (VAL.has('pmr_country_light_industry_levels_nc')) out.push(` pmr_country_light_industry_levels_nc:0 "Light industry levels (crafts excluded)"`);
  if (VAL.has('pmr_tp_fav_industry_levels_nc')) out.push(` pmr_tp_fav_industry_levels_nc:0 "Levels of the favored industry (crafts excluded)"`);
  if (VAL.has('pmr_manufacturing_levels_nc')) out.push(` pmr_manufacturing_levels_nc:0 "Manufacturing levels (crafts excluded)"`);
  out.push(` ${WORKS_GROUP}:0 "${WORKS_NAME}"`);   // a new name: English in every language, like our other new names
  out.push(...rlitBarLoc(lang));
  W(`localization/${lang}/replace/zzz_pm_rehaul_vanilla_refs_l_${lang}.yml`, BOM + out.join('\n') + '\n');
}

// A79's text (2026-12-12): the literature bars' condition lines are hand-written vanilla loc, not trigger tooltips. Where a line names
// the academy by [GetBuildingType('building_art_academy').GetName] it renders our t0 rung's full name ("Tier 0. Arts Academy (Traditional
// Art). Recipe BE 45%") for a condition that covers every rung: the line keeps its vanilla wording with the building's vanilla name. The
// modern-art line describes the share clause A79 dropped ("over 50% of academies have realist, photographic or film art"): it is reworded
// to what the bar tests — an academy of one of those rungs — in English in every language, like our other new text, with the rungs'
// translated short names.
function rlitBarLoc(lang) {
  const SAME = ['rlit_bar_censorship_traditional_patronage', 'rlit_bar_censorship_independent_artists', 'rlit_bar_prestige_independent_artists',
    'rlit_bar_censorship_art_academies', 'rlit_bar_prestige_art_academies'];
  const MODERN = 'rlit_bar_prestige_modern_art';
  let van = '', bld = '';
  try { van = unbom(rd(join(GAME, `localization/${lang}/rlit_l_${lang}.yml`))); } catch { die(`no vanilla rlit_l_${lang}.yml — the literature bars' loc moved?`); }
  try { bld = unbom(rd(join(GAME, `localization/${lang}/buildings_l_${lang}.yml`))); } catch { die(`no vanilla buildings_l_${lang}.yml`); }
  const line = k => { const m = new RegExp(`^\\s*${k}:\\d*\\s*"(.*)"\\s*$`, 'm').exec(van); return m ? m[1] : die(`${lang}: no vanilla ${k}`); };
  const nm = /^\s*building_art_academy:\d*\s*"(.*)"\s*$/m.exec(bld) || die(`${lang}: no vanilla building_art_academy name`);
  const NAME_RE = /\[GetBuildingType\('building_art_academy'\)\.GetName(\|l)?\]/g;
  const out = [], kept = [];
  for (const k of SAME) {
    const v = line(k);
    if (!NAME_RE.test(v)) { kept.push(k); continue; }   // the line names the academy in its own words (Russian): vanilla's stands
    NAME_RE.lastIndex = 0;
    out.push(` ${k}:0 "${v.replace(NAME_RE, (_, l) => l ? nm[1].toLowerCase() : nm[1])}"`);
  }
  line(MODERN);
  const shorts = ['pm_realist_art', 'pm_photographic_art', 'pm_film_art']
    .map(pm => `#b $${(MAIN.get(pm) || die(`${pm} is not a main method`)).rung.key}_pmr_short$#!`);
  out.push(` ${MODERN}:0 "has at least one ${shorts[0]}, ${shorts[1]} or ${shorts[2]}"`);
  console.log(`  rlit bar loc (${lang}): ${out.length} lines${kept.length ? `; vanilla's kept (no GetName): ${kept.join(', ')}` : ''}`);
  return out;
}

// ------------------------------------------------------------------------------------------------ the scan (§5.1 D)
// every reference left in the game tree must sit in a file the mod ships at that path (this emitter's, or another's) or on ACCEPTED.
const KEYS = new Set(R0.keys()), MAINS = new Set(MAIN.keys()), SECS = new Set(SEC.keys());
const SKIP = /^(common\/(history|production_methods|production_method_groups|buildings|company_types)|localization|gfx|map_data|dlc|tests)\//;
const walk = d => readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]);
const left = [];
const acceptedHit = new Set();
for (const root of ['common', 'events']) for (const f of walk(join(GAME, root)).filter(x => x.endsWith('.txt'))) {
  const rel = relative(GAME, f).split(sep).join('/');
  if (SKIP.test(rel) || existsSync(join(MOD, rel))) continue;
  const hits = [];
  unbom(rd(f)).split('\n').forEach((l, i) => {
    const c = l.replace(/#.*/, '');
    for (const m of c.matchAll(/\b(building_[a-z_0-9]+|pm_[\w-]+)\b/g)) {
      const tok = m[1];
      // a deposit key in a form that stays right on the first rung (has_potential_resource, num_potential_resources, …) is no hit
      if (isDepKey(tok) && DEP_KEEP_LINE.test(c)) { depStats.keptForms++; continue; }
      const k = KEYS.has(tok) ? 'key' : [...KEYS].some(x => tok.startsWith(x + '_') && !Object.values(IND).some(I => I.buildings.has(tok))) ? 'modifier' : MAINS.has(tok) ? 'main method' : SECS.has(tok) ? 'secondary' : null;
      if (k) hits.push(`${i + 1} ${k} ${tok}`);
    }
  });
  if (!hits.length) continue;
  if (ACCEPTED[rel]) { acceptedHit.add(rel); continue; }
  left.push(`${rel}: ${hits.slice(0, 6).join(' | ')}${hits.length > 6 ? ` (+${hits.length - 6})` : ''}`);
}
if (left.length) die(`${left.length} file(s) still reference a tiered industry and are neither transformed nor ACCEPTED:\n  ` + left.join('\n  '));
for (const a of Object.keys(ACCEPTED)) if (!acceptedHit.has(a) && !existsSync(join(MOD, a))) console.log(`  note: ACCEPTED ${a} no longer references a tiered industry — drop it from the list`);

if (DEP_IDS.size) console.log(`emit_vanilla_refs: ${depStats.keptForms} deposit reference(s) left on the first rung by form (resource potential, forced discovery, building-group default, the tutorial's link)`);
console.log(`emit_vanilla_refs: ${stats.files} vanilla file(s) transformed, ${stats.tokens} token rewrite(s), ${stats.snips} snippet(s), ` +
  `${stats.tp} throughput line(s) expanded; ${TRIG.size} trigger(s), ${EFF.size} effect(s), ${VAL.size} script value(s), ${newTypes.length} new modifier type(s); ` +
  `${acceptedHit.size} ACCEPTED file(s) left as vanilla wrote them` + (stats.collisions.length ? `; transformed the build's own copy of ${stats.collisions.join(', ')}` : '') + '.');
