#!/usr/bin/env node
// ONE PICTOGRAM PER INDUSTRY ON THE COMPANY SCREENS (asked by the user 2026-12-29). Config `ui.company_pictograms: true` (absent = nothing), first
// book 1.2.1.d1 (BALANCE_FRAMEWORK §10.179).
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
// The hover box of such a pictogram is that name and nothing else (the user, 2026-12-29: "use just 'coal mines' or 'steel mills'"). It is a box type
// of our own, made from vanilla's FancyTooltip_BuildingType: vanilla never overrides a block twice, so its name could not be replaced from outside.
// A tier unlocked by Industry Rights is always shown, with its own levels only: that charter covers one tier (F381).
// The hover box of a whole company (many screens show it) is vanilla's FancyTooltip_Company / FancyTooltip_CompanyType, defined in the 13,000-line
// gui/custom_tooltip.gui. That file is not owned: gui/000_pmr_company_types.gui defines the two under the same names, and the game keeps the first
// definition it reads (Better Politics Mod and GDP Ownership Display rely on the same). Its "in N Industries" counted tiers, so the phrase goes.
// Left as vanilla: monopolies, the charter menus, the per-building graphs.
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
if (!CFG.ui || !CFG.ui.company_pictograms) { console.log('emit_company_gui: ui.company_pictograms absent - vanilla\'s company screens, one pictogram a tier'); process.exit(0); }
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
  ' PMR_COMPANY_NAME_ONE: "[BuildingType.GetNameNoFormatting]"',
  ` PMR_COMPANY_NAME_ALL: "[${Lt('ind')}]"`,
];
for (const k of keys) {
  const v = tag.get(k) || { rep: 'n', n: 1, l: [k, k, k] };
  loc.push(` ${k}_pmr_rep: "${v.rep}"`, ` ${k}_pmr_n: "${v.n}"`, ...v.l.map((x, i) => ` ${k}_pmr_l${i + 2}: "${x}"`));
}
// what stands before and after the counted phrase in vanilla's sentence, and what replaces the three together
const COUNT_PHRASE = {
  english: [' in ', '', ''], german: [' in ', '', ''], french: [' de ', '', ''], russian: [' ', '', ''], spanish: [' en ', '', ''], braz_por: [' em ', '', ''],
  polish: [' wykorzystywanych przez ', ')', ''], japanese: ['の', 'において', 'において'], korean: ['의 ', ' 내', ' 내'], turkish: [' ', '', ''], simp_chinese: ['', '', ''],
};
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
  // the sentence over a foundable company's pictograms, without its count of "industries" (it counts tiers): vanilla's text, one phrase cut
  const line = /^ *DATA_COMPANY_TYPE_NAME_FORMAT_TOOLTIP:\d* "(.*)"/m.exec(strip(readFileSync(join(GAME, 'localization', lang, `customized_tooltips_l_${lang}.yml`), 'utf8')))?.[1];
  const cut = COUNT_PHRASE[lang];
  if (!line || !cut) throw new Error(`emit_company_gui: no ${line ? 'phrase rule' : 'DATA_COMPANY_TYPE_NAME_FORMAT_TOOLTIP'} for ${lang}`);
  const size = '[GetDataModelSize(CompanyType.AccessBuildingTypes(GetPlayer.Self))|0]';
  const s = line.indexOf(size), sel = line.indexOf('[SelectLocalization(EqualTo_int32(GetDataModelSize('), selEnd = line.indexOf(')]', sel) + 2;
  if (s < 0 || sel < 0) throw new Error(`emit_company_gui: the count is not in ${lang}'s sentence any more`);
  const a = Math.min(s, sel) === s ? s - '#v '.length : sel, b = Math.max(s + size.length + '#!'.length, selEnd);
  const [before, after, put] = cut;
  if (!line.slice(0, a).endsWith(before) || !line.slice(b).startsWith(after)) throw new Error(`emit_company_gui: ${lang}'s sentence reads differently around the count: ${line}`);
  const out = line.slice(0, a - before.length) + put + line.slice(b + after.length);
  if (out.includes('GetDataModelSize')) throw new Error(`emit_company_gui: a count is left in ${lang}`);
  const rp = join(MOD, 'localization', lang, 'replace', `zzz_pm_rehaul_company_gui_l_${lang}.yml`);
  mkdirSync(dirname(rp), { recursive: true });
  writeFileSync(rp, `\uFEFFl_${lang}:\n DATA_COMPANY_TYPE_NAME_FORMAT_TOOLTIP: "${out}"\n`, 'utf8');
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
const inHome = i => `${B(i)}.GetNumLevelsInCountryRaw(Company.GetCountry.Self)`;
const picked = `[Or(Or(${[1, 2].map(i => `CompaniesPanel.IsBuildingFilterSelected(${B(i)}.Self)`).join(', ')}), Or(${[3, 4].map(i => `CompaniesPanel.IsBuildingFilterSelected(${B(i)}.Self)`).join(', ')}))]`;
// the hover box: the industry's name
const NAME = `[SelectLocalization(${N(1)}, 'PMR_COMPANY_NAME_ONE', 'PMR_COMPANY_NAME_ALL')]`;

const ownTypes = () => `
${industryBox()}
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
			pmr_FancyTooltip_Industry = {}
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
			pmr_FancyTooltip_Industry = {}
		}
	}

	type pmr_company_building_item = button {
		texture = "[BuildingType.GetIcon]"
		onrightclick = "[RightClickMenuManager.ShowForBuildingType(BuildingType.AccessSelf)]"
		effectname = "NoHighlight"
		distribute_visual_state = no
		inherit_visual_state = no
		alpha = "[TransparentIfZero_int32(${sum(4, owned)})]"
		size = { 50 50 }
${[1, 2, 3, 4].map(n => `
		textbox = {
			visible = "[And(${N(n)}, NotEqualTo_int32(${sum(n, owned)}, '(int32)0'))]"
			autoresize = yes
			position = { 5 -2 }
			parentanchor = bottom
			align = right|nobaseline
			max_width = 50
			elide = right
			fontsize_min = 12
			raw_text = "${n === 1 ? '[BuildingType.GetNumLevelsOwnedByCompanyFormatted(Company.Self)]/[BuildingType.GetNumLevelsInCountryFormatted(Company.GetCountry.Self)]' : `[${sum(n, owned)}]/[${sum(n, inHome)}]`}"
		}
`).join('')}
		tooltipwidget = {
			pmr_FancyTooltip_Industry = {}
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

// vanilla's box for a building, with the name replaced and, on a pictogram that stands for several tiers, everything under it hidden
function industryBox() {
  const src = read('custom_tooltip.gui');
  const [s, e] = block(src, 'type FancyTooltip_BuildingType = FancyTooltipWidgetType {');
  const one = N(1), T = '\t\t\t';
  let b = src.slice(s, e).replace('type FancyTooltip_BuildingType =', 'type pmr_FancyTooltip_Industry =');
  b = edit(b, 'the building box, its name', 'text = "[BuildingType.GetNameNoFormatting]"', `${T}text = "${NAME}"\n`);
  b = edit(b, 'the building box, its text', 'text = "DATA_BUILDING_TYPE_NAME_TOOLTIP"', `${T}text = "DATA_BUILDING_TYPE_NAME_TOOLTIP"\n${T}visible = "[${one}]"\n`);
  b = edit(b, 'the building box, its kind', 'text = "TOOLTIP_TYPE_BUILDING_TYPE"', `${T}text = "TOOLTIP_TYPE_BUILDING_TYPE"\n${T}visible = "[${one}]"\n`);
  b = edit(b, 'the building box, its description', 'visible = "[Not(StringIsEmpty(BuildingType.GetDesc))]"', `${T}\tvisible = "[And(${one}, Not(StringIsEmpty(BuildingType.GetDesc)))]"\n`, 2);
  b = edit(b, 'the building box, its button', 'visible = yes', `${T}visible = "[${one}]"\n`);
  return '\t### PM & TECH REHAUL: the hover box of such a pictogram\n\t' + b + '\n';
}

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
  it = edit(it, 'own company card, the tooltip', 'FancyTooltip_BuildingType = {', '\t\t\t\t\t\t\t\t\t\t\t\t\t\tpmr_FancyTooltip_Industry = {\n');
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
cp = edit(cp, 'the type list', /^\ttype company_type_building_item = button \{\n/gm, m => ownTypes().replace(/^\n+/, '') + m);
write('companies_panel.gui', cp);

// ---- 000_pmr_company_types.gui: the hover boxes of a whole company, under vanilla's names (see the header)
{
  const src = read('custom_tooltip.gui');
  const take = name => { const [s, e] = block(src, `type ${name} = FancyTooltipWidgetType {`); return src.slice(s, e); };
  const row = (dm, item, T, own, show) => [`
spacing = 5
datamodel = "[${dm}]"
item = {
${item} = {}`, `${T}ignoreinvisible = yes
${T}spacing = 5
${T}datamodel = "[${dm}]"

${T}item = {
${T}	${own} = {
${T}		visible = "${show}"
${T}	}
`];
  const co1 = edit(take('FancyTooltip_Company'), 'company hover box, the pictograms', ...row('Company.GetBuildingTypes', 'company_building_item', '\t\t\t\t\t', 'pmr_company_building_item', SHOW_CO));
  let ty = take('FancyTooltip_CompanyType');
  for (const dm of ['CompanyType.AccessBuildingTypes(GetPlayer.Self)', 'CompanyType.GetPotentialBuildingTypes(GetPlayer.Self)'])
    ty = edit(ty, `foundable company hover box, ${dm}`, ...row(dm, 'company_type_building_item', '\t\t\t\t', 'pmr_company_type_building_item', SHOW));
  const body = co1 + '\n\n\t' + ty;
  const consts = [...new Set([...body.matchAll(/@(\w+)/g)].map(m => m[1]))].map(c => {
    const m = new RegExp(`^@${c} *= *([^\\s#]+)`, 'm').exec(src);
    if (!m) throw new Error(`emit_company_gui: custom_tooltip.gui no longer defines @${c}`);
    return `@${c} = ${m[1]}\n`;
  });
  write('000_pmr_company_types.gui', `# PM & TECH REHAUL (tools/emit_company_gui.mjs): vanilla's hover boxes of a company, one pictogram per industry. The file name sorts first on\n` +
    `# purpose: the game keeps the first definition of a type.\n${consts.join('')}\ntypes pmr_company_tooltips {\n\t${body}\n}\n`);
}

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
  const it = edit(co.slice(s, e), "the company page's tooltip", 'FancyTooltip_BuildingType = {', '\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\tpmr_FancyTooltip_Industry = {\n');
  co = co.slice(0, s) + it + co.slice(e);
}
write('company_panel.gui', co);

const reps = [...tag.values()].filter(v => v.rep === 'y').length;
console.log(`emit_company_gui: ${tag.size - reps} industries on one pictogram each, ${reps} later tiers hidden; ${keys.size} buildings tagged in ${CFG.languages.length} languages; ` +
  `filter ${filterKeys.length} buttons; ${lists} company lists checked; gui/companies_panel.gui, gui/company_panel.gui and gui/000_pmr_company_types.gui written`);
