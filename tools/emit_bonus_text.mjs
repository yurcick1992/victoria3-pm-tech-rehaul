#!/usr/bin/env node
// ONE LINE PER INDUSTRY FOR A THROUGHPUT BONUS (asked by the user 2026-12-29: "Iron mines throughput +10%"). Config `ui.bonus_lines:
// "industry"` (absent = nothing), first book 1.2.1.d1 (BALANCE_FRAMEWORK §10.179). Runs after every other writer: it rewrites files they made.
//
//   node tools/emit_bonus_text.mjs <modDir> [configPath]
//
// A bonus to a tiered industry is written once per tier (building_<key>_throughput_add), so a company, a state trait or a power bloc printed up
// to four long lines saying the same thing. Text only, every bonus stays as it is:
//   - the later tiers' modifier types get `hidden = yes`. Vanilla 1.15.3 uses that field on three script_only types and documents it nowhere. Seen in
//     the game 2026-12-29 (Lowlands' t2 textile mills, Hudson's Bay Company's +5%): the bonus applies (every good at 1.464-1.470 of the recipe, the
//     total +47%), but its line is gone from the building's own throughput list too, which adds up to 42%;
//   - so the building's throughput box gets that line back ("+5% from Lowlands", vanilla's FULL_MODIFIER_ENTRY_DESC), read from the state's modifier;
//     pointing at a hidden type's value explains nothing ("+5% currently", its sources hidden too), so where the first tier's bonus has the same value,
//     which is nearly always, the line shows the first tier's: its box names the sources (Great Britain, Hudson's Bay Company);
//   - the first tier's type (never the craft's) is named after the industry, in vanilla's own words for it: "Iron Mines Throughput". Where the
//     industry also has a craft, which these bonuses leave out, "Non-craft Tooling Workshops Throughput".
// One line is true only where every tier gets the same value. The emitter walks all script for the blocks where that is not so (static modifiers of
// events, 8 on 1.15.3) and gives each its own words, through modifier types that only show text (`script_only`):
//   - none of the named tiers is the first: a line a tier, in the usual form ("+33% Tier 3. Glassworks (Houseware Plastics) Throughput");
//   - the first and not all: the industry's line, and under it "Only: Tier 0. Motor Industries (Steam Engines)", or "Not: Tier 3. ..." where shorter.
// Any other shape (unequal values, a block that is no static modifier) stops the build.

import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..');
const GAME = process.env.VIC3_GAME || 'C:/Program Files (x86)/Steam/steamapps/common/Victoria 3/game';
const MOD = process.argv[2];
if (!MOD) { console.error('usage: node emit_bonus_text.mjs <modDir> [configPath]'); process.exit(1); }
const CFG = JSON.parse(readFileSync(process.argv[3] || join(REPO, 'config', 'mod_config.json'), 'utf8'));
if (!CFG.ui || !CFG.ui.bonus_lines) { console.log('emit_bonus_text: ui.bonus_lines absent - one line a tier, as before'); process.exit(0); }
if (CFG.ui.bonus_lines !== 'industry') throw new Error(`emit_bonus_text: ui.bonus_lines must be "industry" (got ${CFG.ui.bonus_lines})`);
const strip = s => s.replace(/^\uFEFF/, '');
const die = m => { throw new Error(`emit_bonus_text: ${m}`); };
const SUF = '_throughput_add';

// ---------------------------------------------------------------- the industries
const inds = [];
for (const i of CFG.industries) {
  if (i.disabled) continue;
  const b = (i.tiers || []).filter(t => !t.craft && !t.method_of).map(t => t.key);
  if (b.length) inds.push({ id: i.id, tiers: b, craft: (i.tiers.find(t => t.craft) || {}).key, all: i.tiers.map(t => t.key) });
}

// "only these tiers" / "not these tiers"
const ONLY = {
  english: ['Only: ', 'Not: '], german: ['Nur: ', 'Nicht: '], french: ['Uniquement : ', 'Sauf : '], spanish: ['Solo: ', 'Excepto: '], braz_por: ['Apenas: ', 'Exceto: '],
  polish: ['Tylko: ', 'Oprócz: '], russian: ['Только: ', 'Кроме: '], turkish: ['Yalnızca: ', 'Hariç: '], japanese: ['対象：', '対象外：'], korean: ['대상: ', '제외: '], simp_chinese: ['仅限：', '不包括：'],
};
for (const l of CFG.languages) if (!ONLY[l]) die(`no word for "only" in ${l}`);

// ---------------------------------------------------------------- 1) hide the later tiers' lines
const ddir = join(MOD, 'common', 'modifier_type_definitions');
const later = new Set(inds.flatMap(i => i.tiers.slice(1)));
const hid = new Set();
for (const f of readdirSync(ddir).filter(x => x.endsWith('.txt'))) {
  const p = join(ddir, f), src = readFileSync(p, 'utf8');
  const out = src.replace(/^(building_\w+)_throughput_add\s*=\s*\{(\r?\n)/gm, (m, k, nl, at) => {
    if (!later.has(k)) return m;
    hid.add(k);
    return /^\s*hidden\s*=/.test(src.slice(at + m.length)) ? m : `${m}\thidden=yes${nl}`;
  });
  if (out !== src) writeFileSync(p, out, 'utf8');
}
// a tier no bonus names has no type (gold, oil): step 2 stops if script uses one that was not hidden

// ---------------------------------------------------------------- 2) where one line would not be true
const of = new Map(inds.filter(i => i.tiers.length > 1).flatMap(i => i.tiers.map(k => [k, i])));
const walk = d => (existsSync(d) ? readdirSync(d, { withFileTypes: true }).flatMap(e => (e.isDirectory() ? walk(join(d, e.name)) : e.name.endsWith('.txt') ? [join(d, e.name)] : [])) : []);
const files = new Map();
for (const r of [GAME, MOD]) for (const s of ['common', 'events']) for (const p of walk(join(r, s))) files.set(p.slice(r.length + 1).replace(/\\/g, '/'), { p, own: r === MOD });
let whole = 0;
const partial = [], inject = new Map(), shown = new Map();      // shown: text-only modifier type -> { num, name: lang => text }
const eraOf = new Map(CFG.industries.flatMap(i => (i.tiers || []).map(t => [t.key, t.era ?? 0])));
for (const [rel, { p, own }] of files) {
  if (rel.startsWith('common/modifier_type_definitions') || rel.startsWith('common/history')) continue;
  let raw = readFileSync(p, 'utf8');
  if (!raw.includes(SUF)) continue;
  if (own && /^\s*state_pmr_\w+ = .*# PMR text$/m.test(raw)) raw = raw.replace(/^\s*state_pmr_\w+ = .*# PMR text\r?\n/gm, '');   // a second run
  const t = raw.replace(/#[^\n]*/g, c => ' '.repeat(c.length));
  const st = [{ n: '', v: new Map() }], add = [];
  for (const m of t.matchAll(/([\w:.\-@]+)\s*\??=\s*\{|\{|\}|\b(building_\w+)_throughput_add\s*=\s*([-\w.@]+)/g)) {
    if (m[0].endsWith('{')) { st.push({ n: m[1] || '', v: new Map() }); continue; }
    if (m[0] !== '}') {
      const i = of.get(m[2]);
      if (i) { if (later.has(m[2]) && !hid.has(m[2])) die(`${rel} uses ${m[2]}${SUF}, which the mod declares nowhere`); const v = st.at(-1).v; if (!v.has(i)) v.set(i, new Map()); v.get(i).set(m[2], m[3]); }
      continue;
    }
    const b = st.pop(); if (!st.length) die(`${rel} has a } too many`);
    for (const [i, v] of b.v) {
      const same = new Set([...v.values()].map(Number)).size === 1;
      if (v.size === i.tiers.length && same) { whole++; continue; }
      const what = `${b.n} (${rel}): ${[...v].map(([k, x]) => `${k} ${x}`).join(', ')}`;
      if (!same || st.length !== 1 || !rel.startsWith('common/static_modifiers/')) die(`a bonus this rule has no words for - ${what}`);
      const got = i.tiers.filter(k => v.has(k)), not = i.tiers.filter(k => !v.has(k));
      if (!v.has(i.tiers[0])) {
        for (const k of got) {
          const ty = `state_pmr_${k.replace(/^building_/, '')}_text_add`;
          shown.set(ty, { num: true, name: lang => `$${k}_pmr_bname$ ${lang === 'english' ? '' : '– '}[concept_throughput]` });
          add.push([m.index, `${ty} = ${v.get(k)}`, b.n]);
        }
      } else {
        const neg = not.length < got.length, list = neg ? not : got;
        const ty = `state_pmr_${i.id}_${neg ? 'not' : 'only'}_${list.map(k => 't' + eraOf.get(k)).join('_')}_bool`;
        shown.set(ty, { num: false, name: lang => `${ONLY[lang][neg ? 1 : 0]}${list.map(k => `$${k}_pmr_bname$`).join(', ')}` });
        add.push([m.index, `${ty} = yes`, b.n]);
      }
      partial.push(`${what}  ->  ${add.at(-1)[1]}`);
    }
  }
  if (!add.length) continue;
  if (!own) { for (const [, line, name] of add) (inject.get(name) || inject.set(name, []).get(name)).push(line); continue; }
  const nl = raw.includes('\r\n') ? '\r\n' : '\n';
  for (const [at, line] of add.reverse()) {
    const ls = raw.lastIndexOf('\n', at) + 1;
    if (raw.slice(ls, at).trim()) die(`${rel}: a block that closes in the middle of a line`);
    raw = raw.slice(0, ls) + `\t${line} # PMR text${nl}` + raw.slice(ls);
  }
  writeFileSync(p, raw, 'utf8');
}
// a vanilla file the mod does not own keeps coming from the game: the line is injected into its entry
if (inject.size) {
  mkdirSync(join(MOD, 'common', 'static_modifiers'), { recursive: true });
  writeFileSync(join(MOD, 'common', 'static_modifiers', 'zzz_pm_rehaul_bonus_text.txt'), '\uFEFF# text only (tools/emit_bonus_text.mjs)\n' +
    [...inject].map(([n, l]) => `INJECT:${n} = {\n${l.map(x => `\t${x}\n`).join('')}}\n`).join('\n'), 'utf8');
}
writeFileSync(join(ddir, 'zzz_pm_rehaul_bonus_text_modifiers.txt'), '\uFEFF# text only: what a bonus to some of an industry\'s tiers reaches (tools/emit_bonus_text.mjs)\n' +
  [...shown].map(([k, v]) => `${k} = {\n\tscript_only = yes\n\tdecimals = 0\n\tcolor = ${v.num ? 'good\n\tpercent = yes' : 'neutral\n\tboolean = yes'}\n\tgame_data = {\n\t\tai_value = 0\n\t}\n}\n`).join('\n'), 'utf8');

// ---------------------------------------------------------------- 3) name the first tier's line after the industry
// "not the crafts", put after the industry's name (English takes it as a prefix)
const NOCRAFT = {
  braz_por: '(exceto artesanais)', french: '(hors artisanat)', german: '(ohne Handwerk)', japanese: '（手工業を除く）', korean: '(수공업 제외)',
  polish: '(bez rzemieślniczych)', russian: '(кроме ремесленных)', simp_chinese: '（手工业除外）', spanish: '(excepto artesanales)', turkish: '(zanaat hariç)',
};
const hidden = [...hid].sort();
const TIERS = hidden.map(k => `[AddLocalizationIf(ObjectsEqual(Building.GetBuildingType.Self, GetBuildingType('${k}').Self), 'PMR_THROUGHPUT_${k}')]`).join('');
const locLine = k => new RegExp(`^ *${k}:\\d* "(.*)"`, 'm');
const findLoc = (lang, k) => {
  const d = join(GAME, 'localization', lang);
  for (const f of readdirSync(d).filter(x => x.endsWith('.yml'))) { const m = locLine(k).exec(strip(readFileSync(join(d, f), 'utf8'))); if (m) return m[1]; }
  die(`vanilla has no ${k} in ${lang}`);
};
for (const lang of CFG.languages) {
  const van = f => strip(readFileSync(join(GAME, 'localization', lang, `${f}_l_${lang}.yml`), 'utf8'));
  const names = van('buildings'), mods = van('modifiers');
  const lines = [], ours = new Set();
  for (const i of inds) {
    const V = i.all.filter(k => locLine(k).test(names));
    if (V.length !== 1) die(`${i.id} has ${V.length} vanilla names in ${lang}, expected 1`);
    const name = locLine(V[0]).exec(names)[1];
    if (lang !== 'english' && i.craft && !NOCRAFT[lang]) die(`no word for "not the crafts" in ${lang}`);
    for (const s of [SUF, `${SUF}_desc`]) {
      const v = locLine(V[0] + s).exec(mods)?.[1];
      if (v === undefined) die(`vanilla has no ${V[0]}${s} in ${lang}`);
      const ref = `$${V[0]}$`;
      let t;
      if (lang === 'english') {
        const n = i.craft ? `Non-craft ${name}` : name;
        t = s === SUF ? `${n} [concept_throughput]` : v.split(ref).join(n);
      } else {
        const nc = i.craft ? (/^[（]/.test(NOCRAFT[lang]) ? '' : ' ') + NOCRAFT[lang] : '';
        t = v.includes(ref) ? v.split(ref).join(name + nc) : v + nc;    // some languages write the name out, declined
      }
      if (t.includes(ref)) die(`${lang} ${i.id}: the tier's own name is still in "${t}"`);
      lines.push(` ${i.tiers[0]}${s}: "${t}"`);
      ours.add(i.tiers[0] + s);
    }
  }
  for (const [k, v] of shown) lines.push(` ${k}: "${v.name(lang)}"`, ` ${k}_desc: "${v.name(lang)}"`);
  // the line a hidden bonus takes out of the building's own throughput box
  const ui = van('interfaces'), DESC = '[Building.GetThroughputDesc]';
  const entry = locLine('FULL_MODIFIER_ENTRY_DESC').exec(names + '\n' + mods + '\n' + ui)?.[1] ?? findLoc(lang, 'FULL_MODIFIER_ENTRY_DESC');
  if (!entry.includes('$VALUE$') || !entry.includes('$NAME$')) die(`${lang}: FULL_MODIFIER_ENTRY_DESC reads "${entry}"`);
  for (const k of ['THROUGHPUT_TOOLTIP_CONSTANT', 'THROUGHPUT_TOOLTIP_CHANGING']) {
    const v = locLine(k).exec(ui)?.[1];
    if (!v || v.split(DESC).length !== 2) die(`${lang}: ${k} no longer holds ${DESC} once`);
    lines.push(` ${k}: "${v.replace(DESC, () => '$PMR_THROUGHPUT_TIERS$' + DESC)}"`);
    ours.add(k);
  }
  lines.push(` PMR_THROUGHPUT_TIERS: "${TIERS}"`);
  const M = 'Building.GetState.GetModifier', from = k => entry.replace('$VALUE$', () => `[${M}.GetValueWithBreakdownFor('${k}${SUF}')]`).replace('$NAME$', () => '[Building.GetState.GetName]') + '\\n';
  const value = k => `${M}.GetValueFor('${k}${SUF}')`;
  for (const k of hidden) {
    const first = inds.find(i => i.tiers.includes(k)).tiers[0];
    lines.push(` PMR_THROUGHPUT_${k}: "[AddLocalizationIf(NotEqualTo_CFixedPoint(${value(k)}, '(CFixedPoint)0'), 'PMR_THROUGHPUT_LINE_${k}')]"`,
      ` PMR_THROUGHPUT_LINE_${k}: "[SelectLocalization(EqualTo_CFixedPoint(${value(k)}, ${value(first)}), 'PMR_THROUGHPUT_ALL_${first}', 'PMR_THROUGHPUT_OWN_${k}')]"`,
      ` PMR_THROUGHPUT_OWN_${k}: "${from(k)}"`);
  }
  for (const first of new Set(hidden.map(k => inds.find(i => i.tiers.includes(k)).tiers[0]))) lines.push(` PMR_THROUGHPUT_ALL_${first}: "${from(first)}"`);
  // one definition a key: the lines other emitters wrote for these keys go
  const own = `zzz_pm_rehaul_bonus_text_l_${lang}.yml`;
  for (const d of [join(MOD, 'localization', lang), join(MOD, 'localization', lang, 'replace')]) {
    if (!existsSync(d)) continue;
    for (const f of readdirSync(d).filter(x => x.endsWith('.yml') && x !== own)) {
      const p = join(d, f), src = readFileSync(p, 'utf8');
      const out = src.split('\n').filter(l => !ours.has(/^ *(\w+):/.exec(l)?.[1])).join('\n');
      if (out !== src) writeFileSync(p, out, 'utf8');
    }
  }
  mkdirSync(join(MOD, 'localization', lang, 'replace'), { recursive: true });
  writeFileSync(join(MOD, 'localization', lang, 'replace', own), `\uFEFFl_${lang}:\n${lines.join('\n')}\n`, 'utf8');
}

console.log(`emit_bonus_text: ${hid.size} later tiers' lines hidden, ${inds.length} industries named, ${CFG.languages.length} languages; ` +
  `${whole} bonuses give every tier the same value; ${partial.length} do not and say so:`);
for (const x of partial) console.log(`    ${x}`);
