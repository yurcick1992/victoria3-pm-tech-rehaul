#!/usr/bin/env node
// ONE PICTOGRAM PER INDUSTRY ON THE COMPANY SCREENS (asked by the user 2026-12-29). STATUS: A TEST - not called by build.ps1, not in any book.
//
// emit_companies.mjs lists every tier of an industry in every company that has it, and all tiers share vanilla's icon, so a company with
// four steel mills showed the same picture four times. This emitter copies vanilla's gui/companies_panel.gui and gui/company_panel.gui and
// shows an industry's FIRST tier only, with the levels of all its tiers summed. Display only: what a company may build is untouched.
//
//   node tools/emit_company_gui.mjs <modDir> [configPath]
//
// How the interface knows a repeat: every building key gets localization tags, read with Localize(Concatenate(BuildingType.GetKey, '_pmr_...')):
//   _pmr_rep  y / n            y = a later tier of an industry whose first tier stands for it
//   _pmr_n    1..4             how many tiers the pictogram stands for
//   _pmr_l2.._pmr_l4           the other tiers' building keys. Unused slots repeat the building's own key, so an "any of them" test over all
//                              four is always right; an exact sum must read only the first _pmr_n of them.
//   _pmr_ind                   (first tiers only) vanilla's own name of the industry, in each language: "Fishing Wharves"
// The hover box of such a pictogram carries that name and lists the tiers with their levels, in place of the first tier's name and recipe.
// A tier unlocked by Industry Rights is always shown, with its own levels only: that charter covers one tier (F381).
// Left as vanilla: monopolies, the charter menus, the per-building graphs, and the tooltips (gui/custom_tooltip.gui is not owned; it uses
// vanilla's company_building_item types, which stay untouched here - this file adds types of its own).
//
// Every edit asserts that it matches exactly once: a patch that moves these blocks stops the emitter.

import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..');
const GAME = process.env.VIC3_GAME || 'C:/Program Files (x86)/Steam/steamapps/common/Victoria 3/game';
const MOD = process.argv[2];
if (!MOD) { console.error('usage: node emit_company_gui.mjs <modDir> [configPath]'); process.exit(1); }
const CFG = JSON.parse(readFileSync(process.argv[3] || join(REPO, 'config', 'mod_config.json'), 'utf8'));
const strip = s => s.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');

// ---------------------------------------------------------------- the tiers
const tag = new Map();   // key -> { rep, n, l: [k2,k3,k4] }
for (const ind of CFG.industries) {
  if (ind.disabled) continue;
  const b = (ind.tiers || []).filter(t => !t.craft && !t.method_of).map(t => t.key);
  if (b.length < 2) continue;
  if (b.length > 4) throw new Error(`emit_company_gui: ${ind.id} has ${b.length} building tiers; the tags hold 4`);
  tag.set(b[0], { rep: 'n', n: b.length, l: [1, 2, 3].map(i => b[i] || b[0]), all: ind.tiers.map(t => t.key), id: ind.id });
  for (const k of b.slice(1)) tag.set(k, { rep: 'y', n: 1, l: [k, k, k] });
}

// every building key of the game with this mod on it (a mod file replaces vanilla's of the same name)
const files = new Map();
for (const root of [GAME, MOD]) {
  const d = join(root, 'common', 'buildings');
  if (existsSync(d)) for (const f of readdirSync(d)) if (f.endsWith('.txt')) files.set(f, join(d, f));
}
const keys = new Set();
for (const p of files.values()) for (const m of strip(readFileSync(p, 'utf8')).matchAll(/^(building_\w+)\s*=\s*\{/gm)) keys.add(m[1]);
const lost = [...tag.keys()].filter(k => !keys.has(k));
if (lost.length) throw new Error(`emit_company_gui: tier(s) with no building in ${MOD}: ${lost.join(', ')}`);

// the industries companies have (for the filter), from the emitted lists; and the premise that a list with any tier has the first one
const inLists = new Set();
const cdir = join(MOD, 'common', 'company_types');
let lists = 0;
for (const f of readdirSync(cdir).filter(x => x.endsWith('.txt'))) {
  const t = strip(readFileSync(join(cdir, f), 'utf8')).replace(/#[^\n]*/g, '');
  for (const m of t.matchAll(/\b(?:extension_)?building_types\s*=\s*\{([^}]*)\}/g)) {
    lists++;
    const l = m[1].trim().split(/\s+/).filter(Boolean);
    for (const k of l) {
      if (!keys.has(k)) throw new Error(`emit_company_gui: ${f} lists ${k}, which is no building`);
      if (tag.get(k)?.rep !== 'y') { inLists.add(k); continue; }
      const first = [...tag].find(([, v]) => v.rep === 'n' && v.l.includes(k))[0];
      if (!l.includes(first)) throw new Error(`emit_company_gui: a list in ${f} has ${k} without its first tier ${first}: the industry would not be shown`);
    }
  }
}
if (!lists) throw new Error(`emit_company_gui: no company lists in ${cdir}`);
const filterKeys = [...keys].filter(k => inLists.has(k));

// ---------------------------------------------------------------- localization: tags (and one English line) in every language
const Lt = s => `Localize(Concatenate(BuildingType.GetKey, '_pmr_${s}'))`;
const Bt = i => (i === 1 ? 'BuildingType' : `GetBuildingType(${Lt('l' + i)})`);
const loc = [
  ' PMR_COMPANY_EVERY_TIER: "Every tier of this industry:"',
  ' PMR_COMPANY_TIER_HINT: "Point at a tier for its details"',
  ' PMR_COMPANY_NAME_ONE: "[BuildingType.GetNameNoFormatting]"',
  ` PMR_COMPANY_NAME_ALL: "[${Lt('ind')}]"`,
];
for (const i of [1, 2, 3, 4]) {
  loc.push(` PMR_COMPANY_TIER_OWNED_${i}: "[${Bt(i)}.GetName]: #v [${Bt(i)}.GetNumLevelsOwnedByCompanyFormatted(Company.Self)]#!"`,
    ` PMR_COMPANY_TIER_COUNTRY_${i}: "[${Bt(i)}.GetName]: #v [${Bt(i)}.GetNumLevelsInCountryFormatted(GetPlayer.Self)]#!"`);
}
for (const k of keys) {
  const v = tag.get(k) || { rep: 'n', n: 1, l: [k, k, k] };
  loc.push(` ${k}_pmr_rep: "${v.rep}"`, ` ${k}_pmr_n: "${v.n}"`, ...v.l.map((x, i) => ` ${k}_pmr_l${i + 2}: "${x}"`));
}
for (const lang of CFG.languages) {
  const p = join(MOD, 'localization', lang, `zzz_pm_rehaul_company_gui_l_${lang}.yml`);
  mkdirSync(dirname(p), { recursive: true });
  // vanilla's name of each industry in this language: the one tier key that is a vanilla building
  const van = new Map([...strip(readFileSync(join(GAME, 'localization', lang, `buildings_l_${lang}.yml`), 'utf8')).matchAll(/^ *(building_\w+):\d* "(.*)"/gm)].map(m => [m[1], m[2]]));
  const names = [];
  for (const [k, v] of tag) if (v.rep === 'n') {
    const own = v.all.filter(x => van.has(x));
    if (own.length !== 1) throw new Error(`emit_company_gui: ${v.id} has ${own.length} vanilla names in ${lang}, expected 1`);
    names.push(` ${k}_pmr_ind: "${van.get(own[0])}"`);
  }
  writeFileSync(p, `\uFEFFl_${lang}:\n${[...loc, ...names].join('\n')}\n`, 'utf8');
}

// ---------------------------------------------------------------- the expressions
const L = Lt, B = Bt;
const isRep = `EqualTo_string(${L('rep')}, 'y')`;
const SHOW = `[Not(${isRep})]`;                                                              // a company type: nothing is unlocked yet
const SHOW_CO = `[Or(Not(${isRep}), Company.HasAdditionalIndustry(BuildingType.Self))]`;     // a company: the tier its charter unlocked
const N = n => `EqualTo_string(${L('n')}, '${n}')`;
const sum = (n, fn) => { let e = fn(1); for (let i = 2; i <= n; i++) e = `Add_int32(${e}, ${fn(i)})`; return e; };
const owned = i => `${B(i)}.GetNumLevelsOwnedByCompanyRaw(Company.Self)`;
const inCountry = i => `${B(i)}.GetNumLevelsInCountryRaw(GetPlayer.Self)`;
const picked = `[Or(Or(${[1, 2].map(i => `CompaniesPanel.IsBuildingFilterSelected(${B(i)}.Self)`).join(', ')}), Or(${[3, 4].map(i => `CompaniesPanel.IsBuildingFilterSelected(${B(i)}.Self)`).join(', ')}))]`;
// the hover box: the industry's name, and its tiers with their levels (`what`: OWNED by the company, or in the player's COUNTRY)
const NAME = `[SelectLocalization(${N(1)}, 'PMR_COMPANY_NAME_ONE', 'PMR_COMPANY_NAME_ALL')]`;
const atLeast = i => (i < 4 ? `Not(${[...Array(i - 1).keys()].reduce((e, x) => (e ? `Or(${e}, ${N(x + 1)})` : N(x + 1)), '')})` : N(4));
const tierLine = (T, what) => `${T}custom_tooltip_textbox = {\n${T}\tvisible = "[Not(${N(1)})]"\n${T}\ttext = "PMR_COMPANY_EVERY_TIER"\n${T}}\n` +
  [1, 2, 3, 4].map(i => `${T}custom_tooltip_textbox = {\n${T}\tvisible = "[${atLeast(Math.max(i, 2))}]"\n${T}\ttext = "PMR_COMPANY_TIER_${what}_${i}"\n${T}}\n`).join('') +
  `${T}custom_tooltip_newline = {\n${T}\tvisible = "[Not(${N(1)})]"\n${T}}\n`;
const tipHead = T => `${T}blockoverride "name" {\n${T}\ttext = "${NAME}"\n${T}}\n${T}blockoverride "text" {\n${T}\ttext = "[SelectLocalization(${N(1)}, 'DATA_BUILDING_TYPE_NAME_TOOLTIP', 'PMR_COMPANY_TIER_HINT')]"\n${T}}\n`;

const ownTypes = `
	### PM & TECH REHAUL: one pictogram per industry (tools/emit_company_gui.mjs)
	type pmr_company_type_building_item = button {
		texture = "[BuildingType.GetIcon]"
		onrightclick = "[RightClickMenuManager.ShowForBuildingType(BuildingType.AccessSelf)]"
		effectname = "NoHighlight"
		distribute_visual_state = no
		inherit_visual_state = no
		alpha = "[TransparentIfZero_int32(${sum(4, inCountry)})]"
		size = { 50 50 }
${[1, 2, 3, 4].map(n => `
		textbox = {
			visible = "[${N(n)}]"
			${n === 1 ? `text = "[BuildingType.GetNumLevelsInCountryFormatted(GetPlayer.Self)]"` : `raw_text = "[${sum(n, inCountry)}]"`}
			autoresize = yes
			position = { 5 -2 }
			parentanchor = bottom
			align = right|nobaseline
		}
`).join('')}
		tooltipwidget = {
			FancyTooltip_BuildingType = {
${tipHead('\t\t\t\t')}				blockoverride "tooltip_content_before" {
${tierLine('\t\t\t\t\t', 'COUNTRY')}				}
			}
		}
	}

	type pmr_company_card_building_item = button {
		texture = "[BuildingType.GetIcon]"
		onrightclick = "[RightClickMenuManager.ShowForBuildingType(BuildingType.AccessSelf)]"
		effectname = "NoHighlight"
		distribute_visual_state = no
		inherit_visual_state = no
		alpha = "[TransparentIfZero_int32(${sum(4, owned)})]"
		size = { 30 30 }
${[1, 2, 3, 4].map(n => `
		textbox = {
			visible = "[${N(n)}]"
			autoresize = yes
			position = { 4 0 }
			parentanchor = bottom
			align = right|nobaseline
			max_width = 26
			elide = right
			fontsize_min = 12
			raw_text = "[${n === 1 ? 'BuildingType.GetNumLevelsOwnedByCompanyFormatted(Company.Self)' : sum(n, owned)}]"
		}
`).join('')}
		tooltipwidget = {
			FancyTooltip_BuildingType = {
${tipHead('\t\t\t\t')}				blockoverride "tooltip_content_before" {
${tierLine('\t\t\t\t\t', 'OWNED')}				}
			}
		}
	}

	type pmr_company_filter_item = widget {
		size = { 40 40 }

		button = {
			size = { 38 38 }
			parentanchor = center
			using = tooltip_se
			tooltip = "${NAME}"
			texture = "[BuildingType.GetIcon]"

			click_modifiers = {
				ondefault = "[CompaniesPanel.SetBuildingFilter(BuildingType.Self)]"
				onshift = "[CompaniesPanel.ToggleBuildingFilter(BuildingType.Self)]"
			}
		}

		icon = {
			visible = "[CompaniesPanel.IsBuildingFilterSelected(BuildingType.Self)]"
			using = highlighted_square_selection
		}
	}

`;

// ---------------------------------------------------------------- the edits
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// `pattern` lines are matched with any indentation; exactly `want` matches or the emitter stops
function edit(text, what, pattern, repl, want = 1) {
  const re = pattern instanceof RegExp ? pattern : new RegExp(pattern.trim().split('\n').map(l => '[ \\t]*' + esc(l.trim()) + '[ \\t]*').join('\\n(?:[ \\t]*\\n)*') + '\\n', 'g');
  const n = [...text.matchAll(re)].length;
  if (n !== want) throw new Error(`emit_company_gui: "${what}" matched ${n} time(s), expected ${want}: vanilla's file moved - re-read it before touching this emitter`);
  return text.replace(re, typeof repl === 'function' ? repl : () => repl);
}
// the `{ … }` block that starts at the first match of `head` after `from`; returns [start, end)
function block(text, head, from = 0) {
  const s = text.indexOf(head, from);
  if (s < 0) throw new Error(`emit_company_gui: block "${head}" not found`);
  let d = 0, i = text.indexOf('{', s);
  for (; i < text.length; i++) { if (text[i] === '{') d++; else if (text[i] === '}' && --d === 0) return [s, i + 1]; }
  throw new Error(`emit_company_gui: block "${head}" does not close`);
}
const read = f => strip(readFileSync(join(GAME, 'gui', f), 'utf8'));
const write = (f, t) => {
  const o = (t.match(/\{/g) || []).length, c = (t.match(/\}/g) || []).length;
  if (o !== c) throw new Error(`emit_company_gui: ${f} has ${o} { and ${c} }`);
  const p = join(MOD, 'gui', f); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, '\uFEFF' + t, 'utf8');
};

// ---- companies_panel.gui
let cp = read('companies_panel.gui');
// 1) the 30-pixel icons of a company's row: a plain row in the same 110 pixels, instead of the overlapping box
{
  if (cp.split('overlappingitembox = {').length !== 2) throw new Error('emit_company_gui: companies_panel.gui no longer has exactly one overlappingitembox');
  const [s, e] = block(cp, 'overlappingitembox = {');
  if (!cp.slice(s, e).includes('datamodel = "[Company.GetBuildingTypes]"')) throw new Error('emit_company_gui: the overlappingitembox no longer lists Company.GetBuildingTypes');
  cp = cp.slice(0, s) + `widget = {
								size = { 110 30 }
								parentanchor = vcenter

								flowcontainer = {
									direction = horizontal
									ignoreinvisible = yes
									spacing = -4
									datamodel = "[Company.GetBuildingTypes]"

									item = {
										pmr_company_card_building_item = {
											visible = "${SHOW_CO}"
										}
									}
								}
							}` + cp.slice(e);
}
// 2) the 50-pixel icons of an own company's card. A flowcontainer refuses the grid's `layoutanchor` (an error on loading, 2026-12-29); the
//    `expand` before it pushes it right. No wrap: at most three industries, the trade center and one charter tier
cp = edit(cp, 'own company card, the grid', `
dynamicgridbox = {
flipdirection = yes
layoutanchor = topright
datamodel_wrap = 5
datamodel = "[Company.GetBuildingTypes]"
item = {
icon = {
size = { 50 50 }`, `										flowcontainer = {
											direction = horizontal
											ignoreinvisible = yes
											datamodel = "[Company.GetBuildingTypes]"

											item = {
												icon = {
													visible = "${SHOW_CO}"
													size = { 50 50 }
`);
{
  const at = cp.lastIndexOf('datamodel = "[Company.GetBuildingTypes]"');
  const [s, e] = block(cp, 'item = {', at);
  let it = cp.slice(s, e);
  it = edit(it, 'own company card, the filter highlight', 'visible = "[CompaniesPanel.IsBuildingFilterSelected(BuildingType.Self)]"', `														visible = "${picked}"\n`);
  it = edit(it, 'own company card, the tooltip', 'blockoverride "tooltip_content_before" {', m => m + tierLine('\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t', 'OWNED'));
  it = edit(it, 'own company card, the tooltip head', 'FancyTooltip_BuildingType = {', m => m + tipHead('\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t'));
  cp = cp.slice(0, s) + it + cp.slice(e);
}
// 3) a company that can be founded: its industries, and its potential additional ones
for (const [what, dm] of [['industries', 'CompanyType.AccessBuildingTypes(GetPlayer.Self)'], ['additional industries', 'CompanyType.GetPotentialBuildingTypes(GetPlayer.Self)']]) {
  cp = edit(cp, `foundable company, ${what}`, `
direction = horizontal
spacing = 5
datamodel = "[${dm}]"
item = {
widget = {
size = { 50 50 }
company_type_building_item = {}
icon = {
visible = "[CompaniesPanel.IsBuildingFilterSelected(BuildingType.Self)]"`, `						direction = horizontal
						ignoreinvisible = yes
						spacing = 5
						datamodel = "[${dm}]"

						item = {
							widget = {
								visible = "${SHOW}"
								size = { 50 50 }
								pmr_company_type_building_item = {}

								icon = {
									visible = "${picked}"
`);
}
// 4) the building filter: one button per industry, ten a row, written out (hidden entries might still count towards a wrap)
{
  const at = cp.indexOf('datamodel = "[CompaniesPanel.GetAllBuildingTypes]"');
  if (at < 0 || cp.indexOf('GetAllBuildingTypes', at + 60) >= 0) throw new Error('emit_company_gui: the building filter list moved');
  const s0 = cp.lastIndexOf('flowcontainer = {', at);
  const [s, e] = block(cp, 'flowcontainer = {', s0);
  if (e < at || !cp.slice(s, e).includes('wrap_count = 10')) throw new Error('emit_company_gui: the building filter block is not the one expected');
  const T = '\t\t\t\t\t';
  const rows = [];
  for (let i = 0; i < filterKeys.length; i += 10) rows.push(`${T}\tflowcontainer = {\n${T}\t\tdirection = horizontal\n` +
    filterKeys.slice(i, i + 10).map(k => `${T}\t\tpmr_company_filter_item = { datacontext = "[GetBuildingType('${k}')]" }\n`).join('') + `${T}\t}\n`);
  cp = cp.slice(0, s) + `flowcontainer = {\n${T}\tdirection = vertical\n\n${rows.join('\n')}${T}}` + cp.slice(e);
}
// 5) our own types, beside vanilla's (custom_tooltip.gui keeps using vanilla's)
cp = edit(cp, 'the type list', /^\ttype company_type_building_item = button \{\n/gm, m => ownTypes.replace(/^\n/, '') + m);
write('companies_panel.gui', cp);

// ---- company_panel.gui: the company's own page
let co = read('company_panel.gui');
co = edit(co, "the company page's grid", `
dynamicgridbox = {
flipdirection = yes
datamodel_wrap = 4
datamodel = "[Company.GetBuildingTypes]"
item = {
icon = {
size = { 70 70 }`, `												flowcontainer = {
													direction = horizontal
													ignoreinvisible = yes
													datamodel = "[Company.GetBuildingTypes]"

													item = {
														icon = {
															visible = "${SHOW_CO}"
															size = { 70 70 }
`);
{
  const [s, e] = block(co, 'item = {', co.indexOf('datamodel = "[Company.GetBuildingTypes]"'));
  let it = edit(co.slice(s, e), "the company page's tooltip", 'blockoverride "tooltip_content_before" {', m => m + tierLine('\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t', 'OWNED'));
  it = edit(it, "the company page's tooltip head", 'FancyTooltip_BuildingType = {', m => m + tipHead('\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t'));
  co = co.slice(0, s) + it + co.slice(e);
}
write('company_panel.gui', co);

const reps = [...tag.values()].filter(v => v.rep === 'y').length;
console.log(`emit_company_gui: ${tag.size - reps} industries on one pictogram each, ${reps} later tiers hidden; ${keys.size} buildings tagged in ${CFG.languages.length} languages; ` +
  `filter ${filterKeys.length} buttons; ${lists} company lists checked; gui/companies_panel.gui and gui/company_panel.gui written`);
