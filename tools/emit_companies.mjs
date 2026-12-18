#!/usr/bin/env node
// COMPANY CHAIN EXTENSION (ROADMAP step 5, user-ruled 2026-08-23: "add all industry tiers to all
// companies that have the industry").
//
// Vanilla company types reference a tiered industry only through its first rung (FINDINGS F77: 21 of
// 48 referenced building keys are ours, every one the chain's first rung, across building_types,
// extension_building_types, every prosperity throughput bonus, every is_building_type formation test
// and every ai_construction_targets entry). The tier split therefore locked companies out of 65.7% of
// the tiered sector and pointed all three of their economic pulls (prosperity throughput, the code-side
// +10%/+30% owned-share bonus, the x2-x3 investment-AI construction multipliers) at exactly the rung
// the mod wants retired (F77.1: 86% of the 38.5%-vs-9.0% company-share gap is this lock-out).
//
// THE TRANSFORM: read the vanilla company_types files LIVE (a patch flows through on rebuild), and for
// every reference to a tiered chain expand it to the WHOLE chain:
//   - building_types / extension_building_types token lists: insert every tier key at the anchor's spot
//   - is_building_type = <anchor> / has_building = <anchor>: wrap in OR = { ... } over the chain
//     (vanilla's own multi-type idiom; nested OR is legal trigger script)
//   - prosperity_modifier building_<anchor>_<suffix> = X: one line per tier, same value - the bonus
//     follows the industry, not the rung, which is exactly what it meant in vanilla where one building
//     WAS the industry
//   - ai_construction_targets <anchor> = { ... }: duplicate the entry per tier (an entry for a
//     still-locked building is inert - the construction system gates on the state owner's tech)
// Only files that actually change are emitted (whole-file replacement by path shadowing, same as the
// production-method files). Tech safety needs nothing here: tier buildings carry unlocking_technologies
// and the engine's own formation gate ("must have the technology to construct at least one of the
// buildings this company specializes in") requires only ONE listed type - so listing the chain keeps
// every company formable from its lowest existing rung while ownership follows the country up the
// ladder. The investor-tech foreign-investment edge is ACCEPTED by the same ruling.
//
// SHIPYARD IS ONE INDUSTRY IN VANILLA AND TWO IN THE CONFIG (clippers + steamers, split by output
// good): a vanilla company naming building_shipyard means "shipbuilding", so it gets BOTH chains -
// otherwise every shipbuilding company dies with the clipper ladder (extinct by design, s10.30).
//
// MODIFIER TYPES ARE HAND-ENUMERATED IN VANILLA, NOT AUTO-GENERATED (proven: United Fruit uses the
// plantation GROUP modifier because building_banana_plantation_throughput_add does not exist). So every
// building_<tierkey>_<suffix> this emitter writes into a prosperity_modifier gets a declared modifier
// type (body copied verbatim from the anchor's vanilla definition) plus loc in all 11 languages
// (the anchor's own vanilla line per language, with the $building_<anchor>$ reference re-pointed at the
// tier key where the language uses one; reused verbatim where it hardcodes the industry name - still
// industry-correct).
//
// Every transform asserts its match count and the emitter THROWS on a no-op or on a mapped key left
// behind in an unhandled context - a silent pass-through here is a company quietly locked to one rung.

import { readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..');
const GAME = process.env.VIC3_GAME || 'C:/Program Files (x86)/Steam/steamapps/common/Victoria 3/game';
const MOD = process.argv[2];
if (!MOD) { console.error('usage: node emit_companies.mjs <modDir> [configPath]'); process.exit(1); }
const CFGPATH = process.argv[3] || join(REPO, 'config', 'mod_config.json');
const CFG = JSON.parse(readFileSync(CFGPATH, 'utf8'));
// A PERFORMANCE PROBE SWITCH (2026-10-08): `company_chain: false` emits nothing, so vanilla's company files stand (companies then see
// only the rung-0 / craft keys, as before ROADMAP step 5). For isolating the extension's tick cost; no book ships with it.
if (CFG.company_chain === false) { console.log('companies: chain extension OFF (company_chain: false) - nothing emitted, vanilla company files stand'); process.exit(0); }

const BOM = '\uFEFF';
const stripBom = s => s.replace(/^\uFEFF/, '');
const W = (rel, text) => { const p = join(MOD, rel); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, BOM + text, 'utf8'); };

// ---------------------------------------------------------------- chains from the config
const chains = new Map();            // industry id -> ordered tier keys
for (const ind of CFG.industries) {
  if (ind.disabled) continue;
  chains.set(ind.id, ind.tiers.map(t => t.key));
}
// shipyard = clippers + steamers, one vanilla industry
const combinedShipyard = [...(chains.get('shipyard') || []), ...(chains.get('shipyard_steam') || [])];

// ⭐ CRAFT RUNGS ARE OUT OF EVERY COMPANY (BALANCE_FRAMEWORK §10.91.1, user-ruled 2026-09-30: "Companies, by themselves or with
// mandates, should not be able to build 'artisanship' t0s"). A company has no building AI of its own — it is assigned the
// investment-pool construction of its LISTED types — so removing a `craft: true` key from every list, formation test, prosperity
// line and construction target blocks both routes, and the hardcoded formation gate (levels of listed types in one state) can no
// longer be met by 500-worker craft levels. ⚠ The craft key IS the vanilla building key, so the vanilla reference itself is
// rewritten to the e1+ keys, never left in place. A company whose industry exists only as crafts in a country cannot form there
// until the e1 rung is built — intended. The prosperity lines' exclusion was RULED on its own on 2026-11-08 (the user, asked whether a
// company's bonus should still reach its industry's craft: "Leave crafts out"; §10.91.1 item 7, GAME_UPDATE_1_15 U76).
// ⭐ A MERGED RUNG (`method_of`, §10.91.2) is excluded the same way for a different reason: it is a main METHOD of its host
// building, not a building, so its key names no building type in game. The host stays in every list, which covers both methods.
const EXCLUDE = new Set();
for (const ind of CFG.industries) { if (ind.disabled) continue; for (const t of ind.tiers || []) if (t.craft || t.method_of) EXCLUDE.add(t.key); }
// the deposit rungs' keys (the mod 1.2 book): a resource-potential trigger naming one stays as written (the catch-all below)
const DEPOSIT_KEYS = new Set(CFG.industries.filter(i => i.deposit && !i.disabled).flatMap(i => (i.tiers || []).map(t => t.key)));

// expand: any tier key -> the full chain a vanilla reference to it should become (craft and merged keys filtered out)
const expand = new Map();
for (const [id, keys] of chains) {
  const target = ((id === 'shipyard' || id === 'shipyard_steam') ? combinedShipyard : keys).filter(k => !EXCLUDE.has(k));
  if (!target.length) throw new Error(`emit_companies: no rung of ${id} is a building of its own (all craft or merged) — a company reference to it would name nothing`);
  for (const k of keys) expand.set(k, target);
}
// ⭐⭐ A COMPANY TARGETS ITS BEST UNLOCKED RUNG, NOT EVERY RUNG (2026-09-02). Duplicating an
// `ai_construction_targets` entry per tier gave every flavoured company a STANDING target of
// `level = 5` of its rung-0 building beside its targets for the newer rungs — so the AI kept
// rebuilding the obsolete rung in the company's home state for the whole century. Measured on the
// flat-cost four-rung arm at 1936: 38% of the shortlist's rung-0 levels were company-held (textile
// 55%, steel 73%, motor 71%), a third to a half of the standing rung-0 buildings had been
// ESTABLISHED after 1920, and the rung-0 headcount never fell. Each duplicated entry below the top
// rung therefore carries `owner = { NOT = { has_technology_researched = <next rung's tech> } }`
// inside its state_trigger: the target is live only until the country can build the next rung.
// ⚠⚠ OPT-IN ONLY (`company_target_gate: true` in the config), DEFAULT OFF since the first run that
// carried it (ab1, session 20260902_095339, n=1): the shortlist ended with 17 companies against 26 in
// both the vanilla baseline and the equally small 1.92-ladder arm, NET/BEL/PRU with no company at all
// where both references had them, regional HQs 20 against 74 — while the rung-0 headcount it was meant
// to cut ROSE 0.73M→1.17M. The user's own pre-declared criterion ("if companies won't form or expand,
// the cure is worse than the disease") applies; the mechanism is unproven either way at n=1, so the
// gate stays available for a controlled test and ships in nothing by default.
// ⭐ THE ORDER OF A COMPANY'S ADDITIONAL INDUSTRIES (BALANCE_FRAMEWORK §10.153, user-ruled 2026-12-13): an AI company's Industry Rights
// charter takes the FIRST entry of its extension_building_types that its owner can build, and never revisits it (FINDINGS F342: 197 of
// 197 datable vanilla picks). Listing a chain lowest rung first therefore put every AI charter on an industry's oldest building rung.
// `company_extension_order: "top_first"` (from the book 1.2.d8) writes each tiered chain highest tier first inside
// extension_building_types, deposits included; vanilla's order BETWEEN industries and the companies' own building_types are untouched.
// Absent (every book before 1.2.d8) = the old order, lowest first.
const EXT_ORDER = CFG.company_extension_order ?? 'lowest_first';
if (!['lowest_first', 'top_first'].includes(EXT_ORDER)) throw new Error(`emit_companies: company_extension_order "${EXT_ORDER}" is not lowest_first or top_first`);
const keyEra = new Map();
for (const ind of CFG.industries) { if (ind.disabled) continue; for (const t of ind.tiers || []) keyEra.set(t.key, t.era ?? 0); }
const extLists = new Map();           // company -> its final extension_building_types tokens (every company with a list, emitted or not)

const GATE = CFG.company_target_gate === true;
const nextTech = new Map();          // tier key -> the technology of the rung above it
if (GATE) for (const ind of CFG.industries) {
  if (ind.disabled) continue;
  const tiers = [...ind.tiers].sort((a, b) => (a.era ?? 0) - (b.era ?? 0));
  for (let i = 0; i + 1 < tiers.length; i++) if (tiers[i + 1].tech) nextTech.set(tiers[i].key, tiers[i + 1].tech);
}

// vanilla plural aliases (building_textile_mills etc.) -> real key, defensive: the census found none
// used in company files, but a patch could start using one
const aliasToReal = new Map();
{
  const bdir = join(GAME, 'common/buildings');
  for (const f of readdirSync(bdir)) {
    if (!f.endsWith('.txt')) continue;
    const txt = stripBom(readFileSync(join(bdir, f), 'utf8'));
    const re = /^(building_[a-z_0-9]+)\s*=\s*\{/gm;
    const pos = []; let m;
    while ((m = re.exec(txt))) pos.push([m[1], m.index]);
    for (let i = 0; i < pos.length; i++) {
      const seg = txt.slice(pos[i][1], i + 1 < pos.length ? pos[i + 1][1] : txt.length);
      const am = /aliases\s*=\s*\{([^}]*)\}/.exec(seg);
      if (am) for (const a of am[1].trim().split(/\s+/)) if (a) aliasToReal.set(a, pos[i][0]);
    }
  }
}
const resolveKey = tok => expand.has(tok) ? tok : (aliasToReal.has(tok) && expand.has(aliasToReal.get(tok)) ? aliasToReal.get(tok) : null);

// prosperity lines: building_<base>_<suffix> where <base> is a mapped key. Longest-match so that
// building_power_plant_throughput_add resolves base=building_power_plant, suffix=throughput_add.
const mappedKeysByLen = [...expand.keys()].sort((a, b) => b.length - a.length);
function splitModifierToken(tok) {
  for (const k of mappedKeysByLen)
    if (tok.startsWith(k + '_')) return { base: k, suffix: tok.slice(k.length + 1) };
  return null;
}

// ---------------------------------------------------------------- vanilla modifier type definitions
// name -> full block text, for existence checks and body copying
const vanillaModDefs = new Map();
{
  const mdir = join(GAME, 'common/modifier_type_definitions');
  for (const f of readdirSync(mdir)) {
    if (!f.endsWith('.txt')) continue;
    const txt = stripBom(readFileSync(join(mdir, f), 'utf8'));
    const re = /^([a-z_0-9]+)\s*=\s*\{/gm; let m;
    while ((m = re.exec(txt))) {
      let d = 0, i = txt.indexOf('{', m.index);
      let j = i;
      for (; j < txt.length; j++) { if (txt[j] === '{') d++; else if (txt[j] === '}') { d--; if (d === 0) break; } }
      vanillaModDefs.set(m[1], txt.slice(m.index, j + 1));
    }
  }
}

// ---------------------------------------------------------------- transform the company files
const CDIR = join(GAME, 'common/company_types');
const counts = { listTokens: 0, orWraps: 0, prosperity: 0, aiTargets: 0, files: 0, companies: new Set() };
const neededModTypes = new Map();     // new modifier name -> { base, suffix, tierKey }
const LIST_BLOCKS = new Set(['building_types', 'extension_building_types']);
// Every company key of vanilla's files, read independently of the brace walk below: the top-level `<key> = {` openers, the key being
// anything but whitespace, `=`, braces, `#` or quotes. A company name the transform records is checked against this set before a script
// reference is written from it (the charter refresh's company_type: keys, BUGS_AND_FIXES 2026-12-13).
const companyKeys = new Set();
for (const f of readdirSync(CDIR)) {
  if (!f.endsWith('.txt')) continue;
  const txt = stripBom(readFileSync(join(CDIR, f), 'utf8')).replace(/#[^\n]*/g, '');
  let depth = 0;
  for (const m of txt.matchAll(/([^\s=#{}"]+)\s*=\s*\{|\{|\}/g)) {
    if (m[0] === '}') depth--;
    else { if (m[1] && depth === 0) companyKeys.add(m[1]); depth++; }
  }
  if (depth !== 0) throw new Error(`emit_companies: unbalanced braces in vanilla company_types/${f} (depth ${depth} at end)`);
}
// PMR_BREAK_COMPANY_KEY=<key> drops one key from the set: the proof that the check in the charter refresh trips (CLAUDE.md §2.12)
if (process.env.PMR_BREAK_COMPANY_KEY) companyKeys.delete(process.env.PMR_BREAK_COMPANY_KEY);

for (const f of readdirSync(CDIR).sort()) {
  if (!f.endsWith('.txt')) continue;
  const raw = stripBom(readFileSync(join(CDIR, f), 'utf8'));
  const lines = raw.split(/\r?\n/);
  const out = [];
  const handled = new Set();          // out indices of `building = <rung>` lines a levels-in-region OR wrote (the catch-all accepts them)
  let changed = false;
  const stack = [];                   // open block names, innermost last
  let curCompany = null;

  const pushPops = code => {          // update stack from one line's braces
    // walk the comment-stripped code, tracking `name = {` openers
    // The name class is the engine's key alphabet, hyphen included: without `-` vanilla's company_russo-baltic_wagon_factory was read as
    // baltic_wagon_factory and the charter refresh named a company that does not exist (BUGS_AND_FIXES 2026-12-13). companyKeys above
    // reads the same files by another rule, and the refresh checks every company it names against it.
    let mm; const openerRe = /([A-Za-z_0-9.:\-]+)\s*=\s*\{|\{|\}/g;
    while ((mm = openerRe.exec(code))) {
      if (mm[0] === '}') stack.pop();
      else if (mm[0] === '{') stack.push('(anon)');
      else { stack.push(mm[1]); if (stack.length === 1) curCompany = mm[1]; }
    }
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const code = line.split('#')[0];
    const indent = (line.match(/^\s*/) || [''])[0];
    const ctx = stack[stack.length - 1];

    // -- token-list blocks: capture whole block, expand tokens ------------------------------------
    const lb = /^\s*(building_types|extension_building_types)\s*=\s*\{\s*$/.exec(code);
    if (lb) {
      const blockLines = [line];
      let d = 1, j = i;
      while (d > 0) { j++; const c = lines[j].split('#')[0]; d += (c.match(/\{/g) || []).length - (c.match(/\}/g) || []).length; blockLines.push(lines[j]); }
      // STRIP # COMMENTS BEFORE TOKENISING. Vanilla annotates entries in place --
      //   `building_automotive_industry # Produced the Char 2C` -- and joining the raw lines turned
      //   every comment word into a list entry, with the `#` left alone on its own line where it
      //   comments out nothing. The engine then read Produced/the/Char/2C as company types and
      //   logged `Invalid base building type` for each (8 per build; BUGS_AND_FIXES 2026-08-30).
      //   The brace walk above already strips comments; this line did not.
      const tokens = blockLines.slice(1, -1).map(l => l.split('#')[0]).join(' ').split(/\s+/).filter(Boolean);
      for (const t of tokens) if (!/^building_[a-z0-9_]+$/.test(t))
        throw new Error(`emit_companies: token "${t}" in a ${lb[1]} list of ${curCompany} (${f}) is not a building key - a comment or stray token leaked into the list.`);
      const seen = new Set(tokens.map(t => resolveKey(t) || t));
      let outTokens = [];
      let expanded = false;
      for (const t of tokens) {
        const k = resolveKey(t);
        if (k && EXCLUDE.has(k)) { expanded = true; counts.craftDropped = (counts.craftDropped || 0) + 1; }   // a craft or merged key itself leaves the list
        else outTokens.push(t);
        if (k) for (const c of expand.get(k)) if (!seen.has(c)) { seen.add(c); outTokens.push(c); expanded = true; counts.listTokens++; }
      }
      if (lb[1] === 'extension_building_types' && EXT_ORDER === 'top_first') {
        // each tiered chain highest tier first, at the spot of its first rung in the list; untiered entries and the order between
        // industries stay where they were (§10.153). A chain is recognised by membership of one expand() set.
        const top = [], placed = new Set();
        for (const t of outTokens) {
          if (placed.has(t)) continue;
          const k = resolveKey(t);
          if (!k) { top.push(t); placed.add(t); continue; }
          const chain = expand.get(k).filter(c => outTokens.includes(c));
          const sorted = [...chain].sort((a, b) => (keyEra.get(b) ?? 0) - (keyEra.get(a) ?? 0));
          for (const c of sorted) if (!placed.has(c)) { top.push(c); placed.add(c); }
        }
        if (top.length !== outTokens.length) throw new Error(`emit_companies: top_first reordering of ${curCompany}'s extension list changed its length (${outTokens.length} -> ${top.length})`);
        if (top.join(' ') !== outTokens.join(' ')) { counts.topFirstLists = (counts.topFirstLists || 0) + 1; expanded = true; }
        outTokens = top;
      }
      if (lb[1] === 'extension_building_types') extLists.set(curCompany, outTokens);
      out.push(blockLines[0]);
      for (const t of outTokens) out.push(indent + '\t' + t);
      out.push(blockLines[blockLines.length - 1]);
      if (expanded) { changed = true; counts.companies.add(f + ':' + curCompany); }
      i = j;
      continue;
    }

    // -- is_building_type / has_building: OR-wrap over the chain ----------------------------------
    const bt = /^\s*(is_building_type|has_building)\s*=\s*([a-z_0-9]+)\s*$/.exec(code);
    if (bt) {
      const k = resolveKey(bt[2]);
      if (k && expand.get(k).length > 1) {
        out.push(indent + 'OR = {');
        for (const c of expand.get(k)) out.push(indent + '\t' + bt[1] + ' = ' + c);
        out.push(indent + '}');
        changed = true; counts.orWraps++; counts.companies.add(f + ':' + curCompany);
        continue;
      }
      // an excluded key whose chain is down to ONE building of its own: the test names that rung instead
      if (k && EXCLUDE.has(k)) {
        out.push(indent + bt[1] + ' = ' + expand.get(k)[0]);
        changed = true; counts.craftDropped = (counts.craftDropped || 0) + 1; counts.companies.add(f + ':' + curCompany);
        continue;
      }
    }

    // -- has_building_levels_in_state_region = { … building = <anchor> … } (game 1.15: the companies' `possible` tests moved from
    //    any_scope_building / is_building_type to this trigger): one copy of the block per rung, in an OR — the same per-rung reading
    //    the is_building_type wrap gives (each rung alone must hold the levels), so a 1.15 company forms exactly where a 1.13 one did.
    const lv = /^\s*has_building_levels_in_state_region\s*=\s*\{\s*$/.exec(code);
    if (lv) {
      const blockLines = [line];
      let d = 1, j = i;
      while (d > 0) { j++; const c = lines[j].split('#')[0]; d += (c.match(/\{/g) || []).length - (c.match(/\}/g) || []).length; blockLines.push(lines[j]); }
      const bl = blockLines.findIndex(l => /^\s*building\s*=\s*building_[a-z_0-9]+\s*$/.test(l.split('#')[0]));
      const k = bl >= 0 ? resolveKey(/building_[a-z_0-9]+/.exec(blockLines[bl].split('#')[0])[0]) : null;
      if (k) {
        const chain = expand.get(k);
        const wrap = chain.length > 1;
        if (wrap) out.push(indent + 'OR = {');
        for (const c of chain) {
          for (let b = 0; b < blockLines.length; b++) {
            const l = b === bl ? blockLines[b].replace(/building_[a-z_0-9]+/, c) : blockLines[b];
            out.push(wrap ? '\t' + l : l);
            if (b === bl) handled.add(out.length - 1);
          }
        }
        if (wrap) out.push(indent + '}');
        changed = true; counts.levelsWraps = (counts.levelsWraps || 0) + 1; counts.companies.add(f + ':' + curCompany);
        i = j;
        continue;
      }
    }

    // -- prosperity_modifier: expand building_<base>_<suffix> lines -------------------------------
    if (ctx === 'prosperity_modifier') {
      const pm = /^\s*(building_[a-z_0-9]+)\s*=\s*(-?[0-9.]+)\s*$/.exec(code);
      if (pm) {
        const split = splitModifierToken(pm[1]);
        if (split) {
          for (const c of expand.get(split.base)) {
            out.push(indent + 'building_' + c.replace(/^building_/, '') + '_' + split.suffix + ' = ' + pm[2]);
            const name = c + '_' + split.suffix;
            if (!vanillaModDefs.has(name)) neededModTypes.set(name, { base: split.base, suffix: split.suffix, tierKey: c });
          }
          changed = true; counts.prosperity++; counts.companies.add(f + ':' + curCompany);
          continue;
        }
      }
    }

    // -- ai_construction_targets: duplicate mapped entries per tier -------------------------------
    if (ctx === 'ai_construction_targets') {
      const tg = /^\s*(building_[a-z_0-9]+)\s*=\s*\{\s*$/.exec(code);
      if (tg) {
        const k = resolveKey(tg[1]);
        if (k) {
          const blockLines = [line];
          let d = 1, j = i;
          while (d > 0) { j++; const c = lines[j].split('#')[0]; d += (c.match(/\{/g) || []).length - (c.match(/\}/g) || []).length; blockLines.push(lines[j]); }
          for (const c of expand.get(k)) {
            const body = blockLines.slice(1);
            const nt = nextTech.get(c);
            if (nt) {                                       // below the top rung: live only until the next rung unlocks
              const clause = `owner = { NOT = { has_technology_researched = ${nt} } }`;
              const st = body.findIndex(l => /^\s*state_trigger\s*=\s*\{/.test(l.split('#')[0]));
              if (st >= 0) body.splice(st + 1, 0, body[st].replace(/state_trigger.*$/, '\t' + clause));
              else body.splice(body.length - 1, 0, body[body.length - 1].replace(/\}.*$/, '\tstate_trigger = { ' + clause + ' }'));
              counts.gatedTargets = (counts.gatedTargets || 0) + 1;
            }
            out.push(blockLines[0].replace(tg[1], c));
            for (const l of body) out.push(l);
          }
          changed = true; counts.aiTargets += expand.get(k).length - 1; counts.companies.add(f + ':' + curCompany);
          i = j;
          continue;
        }
      }
    }

    out.push(line);
    pushPops(code);
  }

  // catch-all: no mapped bare key may survive in a context the rules above did not handle
  const emitted = out.join('\n');
  for (let i2 = 0, ls = emitted.split('\n'); i2 < ls.length; i2++) {
    const c = ls[i2].split('#')[0];
    for (const m2 of c.matchAll(/building_[a-z_0-9]+/g)) {
      const tok = m2[0];
      if (!resolveKey(tok)) continue;
      const ok = handled.has(i2) ||                                             // a rung line of a levels-in-region OR (1.15)
        /^\s*(is_building_type|has_building)\s*=/.test(c) ||          // wrapped or single-tier chains
        // a state's resource potential, named by a deposit's vanilla key (the mod 1.2 book): the first rung keeps slots in every region where
        // vanilla has the deposit (emit_deposit_slots.mjs), so the trigger means what it meant — left as written
        (/^\s*has_potential_resource\s*=\s*building_[a-z_0-9]+\s*$/.test(c) && DEPOSIT_KEYS.has(tok)) ||
        /^\s*building_[a-z_0-9]+\s*=\s*\{/.test(c) ||                          // ai_construction_targets entry
        /^\s*building_[a-z_0-9]+\s*$/.test(c);                                 // token list member
      if (!ok) throw new Error(`emit_companies: unhandled reference to ${tok} at ${f}:${i2 + 1}: "${ls[i2].trim()}"`);
    }
    // ⚠ no craft or merged key may survive in ANY form — a bare token, a trigger, a target or a building_<key>_<suffix> prosperity line
    if (EXCLUDE.size) for (const m2 of c.matchAll(/building_[a-z_0-9]+/g)) {
      // a token that IS a building key is judged as a key (building_textile_mill_dye_workshops is the e1 rung, not a modifier of the
      // craft key); only a non-key token is split into <key>_<suffix>
      const tok = m2[0], key = resolveKey(tok), sp = key ? null : splitModifierToken(tok);
      const bad = key ? EXCLUDE.has(key) : (sp && EXCLUDE.has(sp.base));
      if (bad) throw new Error(`emit_companies: craft or merged key ${key || sp.base} survives at ${f}:${i2 + 1}: "${ls[i2].trim()}" — companies must not build or form off craft rungs, and a merged rung is no building`);
    }
  }
  { // brace balance
    const c = emitted.split('\n').map(l => l.split('#')[0]).join('\n');
    const bal = (c.match(/\{/g) || []).length - (c.match(/\}/g) || []).length;
    if (bal !== 0) throw new Error(`emit_companies: brace imbalance (${bal}) in generated ${f}`);
  }
  if (changed) { W(`common/company_types/${f}`, emitted); counts.files++; }
}

if (!counts.files) throw new Error('emit_companies: transformed ZERO company files - the vanilla layout must have changed; fix the transform rather than shipping the lock-out.');
if (!counts.listTokens || !counts.orWraps || !counts.prosperity) throw new Error(`emit_companies: a transform matched nothing (listTokens=${counts.listTokens} orWraps=${counts.orWraps} prosperity=${counts.prosperity}) - fix it rather than shipping a silent no-op.`);

// ---------------------------------------------------------------- modifier type definitions
if (neededModTypes.size) {
  const blocks = [
    '# GENERATED by tools/emit_companies.mjs - modifier types for the tier buildings the company',
    '# prosperity bonuses now name. Vanilla hand-enumerates building_<key>_<suffix> modifier types',
    '# (they are NOT auto-generated per building), so every invented tier key needs its own; the body',
    '# is copied verbatim from the anchor rung\'s vanilla definition.',
    ''
  ];
  for (const [name, info] of [...neededModTypes].sort((a, b) => a[0] < b[0] ? -1 : 1)) {
    const anchorDef = vanillaModDefs.get(info.base + '_' + info.suffix);
    if (!anchorDef) throw new Error(`emit_companies: vanilla has no modifier type ${info.base}_${info.suffix} to copy for ${name}`);
    blocks.push(anchorDef.replace(info.base + '_' + info.suffix, name), '');
  }
  W('common/modifier_type_definitions/zzz_pm_rehaul_company_modifiers.txt', blocks.join('\n'));
}

// ---------------------------------------------------------------- localization
// Per language: the anchor modifier's own vanilla line, key renamed, $building_<anchor>$ re-pointed at
// the tier key where the language uses the reference (Russian et al. hardcode the industry name - the
// anchor line is reused verbatim there, which is still industry-correct wording).
const LANGS = CFG.languages || ['english'];
let locKeys = 0;
for (const lang of LANGS) {
  let van;
  try { van = stripBom(readFileSync(join(GAME, `localization/${lang}/modifiers_l_${lang}.yml`), 'utf8')); }
  catch { van = ''; }
  const lines = [`l_${lang}:`];
  for (const [name, info] of [...neededModTypes].sort((a, b) => a[0] < b[0] ? -1 : 1)) {
    for (const suff of ['', '_desc']) {
      const src = new RegExp(`^\\s*(${info.base}_${info.suffix}${suff}):(\\S*)\\s*(".*")\\s*$`, 'm').exec(van);
      if (!src) continue;
      // the rung's SHORT name (2026-10-21, polish): `<key>_pmr_short` (build.ps1, per language) reads "Arms Industries (Bolt Action Rifles)",
      //   where the building key would print the whole in-game name "Tier 3. Arms Industries (Bolt Action Rifles). Recipe BE 24%"
      // ⭐ the BUILDING's short name since 2026-11-08 (`<key>_pmr_bname`, build.ps1): a merged host's bonus reaches both its tiers, so it
      //   reads "Tier 2-3. Textile Mills", not its own method's "Tier 2. Textile Mills (Sewing Machines)" (the Erste Brünner tooltip)
      const text = src[3].replaceAll(`$${info.base}$`, () => `$${info.tierKey}_pmr_bname$`);
      lines.push(` ${name}${suff}:${src[2]} ${text}`);
      if (lang === 'english') locKeys++;
    }
  }
  W(`localization/${lang}/replace/zzz_pm_rehaul_companies_l_${lang}.yml`, lines.join('\n') + '\n');
}

// ---------------------------------------------------------------- the AI's charter refresh (BALANCE_FRAMEWORK §10.153, book 1.2.d8)
// A granted charter is never revisited (F342), so a top-first list reaches only NEW grants. The one native lever is the charter
// type's `possible`, which the engine re-checks against charters already held: failing, it removes them (the probe 20261213_135135,
// 21 -> 0 within a quarter), and the AI grants again on its first available entry (18 of 21, 13 within the next quarter), every
// company-held level kept. No script effect grants or revokes a charter and no trigger reads the building a charter names, so:
//   - the hook is `on_acquired_technology` (no pulse): when an AI country first acquires the technology of a manufacturing rung ABOVE
//     its industry's first building rung, it carries pmr_chr_<industry> (and the guard pmr_chr_any) for `days`;
//   - industry_charter.possible fails, while that lasts, for the country's companies whose additional industries are that ONE industry
//     (their charter, if any, can only be on it, so the refresh can only move it up); a company listing several industries is left
//     alone (its charter cannot be told apart, and a refresh could switch industry instead of upgrading);
//   - deposits are left out; players are left out (is_player = no in both the hook and the trigger);
//   - technologies held at game start are marked without a refresh (on_game_started_after_lobby).
// Cost: per technology acquired, one has_variable + has_technology_researched pair per refresh technology; the possible trigger reads one
// owner variable first and stops there outside a country's refresh window.
const CR = CFG.charter_refresh;
if (CR !== undefined && CR !== null) {
  const extra = Object.keys(CR).filter(k => !['days', 'industries'].includes(k));
  if (extra.length) throw new Error(`emit_companies: charter_refresh has unknown field(s) ${extra.join(', ')}`);
  if (!Number.isInteger(CR.days) || CR.days < 1 || CR.days > 365) throw new Error(`emit_companies: charter_refresh.days must be an integer 1-365 (got ${CR.days})`);
  if (CR.industries !== 'manufacturing') throw new Error(`emit_companies: charter_refresh.industries must be "manufacturing" (got ${CR.industries})`);
  // building key -> industry id (building rungs only), and the refresh technologies per manufacturing industry
  const keyInd = new Map(), manuf = new Set(), techInds = new Map();
  for (const ind of CFG.industries) {
    if (ind.disabled) continue;
    const b = (ind.tiers || []).filter(t => !t.craft && !t.method_of);
    for (const t of b) keyInd.set(t.key, ind.id);
    if (ind.deposit || !b.length) continue;
    manuf.add(ind.id);
    const first = Math.min(...b.map(t => t.era ?? 0));
    for (const t of b) if ((t.era ?? 0) > first) {
      if (!t.tech) throw new Error(`emit_companies: charter_refresh: rung ${t.key} above ${ind.id}'s first has no technology`);
      if (!techInds.has(t.tech)) techInds.set(t.tech, new Set());
      techInds.get(t.tech).add(ind.id);
    }
  }
  // the companies whose additional industries are exactly one manufacturing industry
  const cos = new Map(); const multi = [], other = [];
  for (const [co, toks] of extLists) {
    const inds = new Set(toks.map(t => keyInd.get(resolveKey(t) || t) || 'untiered'));
    if (inds.size === 1 && manuf.has([...inds][0])) { const i = [...inds][0]; if (!cos.has(i)) cos.set(i, []); cos.get(i).push(co); }
    else if ([...inds].some(i => i !== 'untiered')) ([...inds].some(i => manuf.has(i)) ? multi : other).push(co);
  }
  for (const v of cos.values()) v.sort();
  // every company the refresh will name must be one vanilla defines (a hand-regex key, checked against the independent read above)
  const unknownCos = [...cos.values()].flat().filter(c => !companyKeys.has(c));
  if (unknownCos.length) throw new Error(`emit_companies: charter_refresh would name ${unknownCos.length} company key(s) vanilla does not define: ` +
    `${unknownCos.join(', ')} - the company parser misread a key (BUGS_AND_FIXES 2026-12-13); fix the reader, not this check`);
  // technologies whose industries have no single-industry company refresh nothing: declined, and printed
  const declinedTechs = [];
  for (const [tech, inds] of [...techInds]) { for (const i of [...inds]) if (!cos.has(i)) inds.delete(i); if (!inds.size) { techInds.delete(tech); declinedTechs.push(tech); } }
  if (!techInds.size) throw new Error('emit_companies: charter_refresh found no technology with a single-industry company to refresh - nothing to emit');
  const T = '\t';
  // 1) industry_charter.possible, in a copy of vanilla's charter types (owned only by a book that sets charter_refresh)
  const crel = 'common/company_charter_types/00_company_charter_types.txt';
  let ctext = stripBom(readFileSync(join(GAME, crel), 'utf8'));
  const im = /^industry_charter\s*=\s*\{/m.exec(ctext);
  if (!im) throw new Error(`emit_companies: charter_refresh: no industry_charter in vanilla ${crel}`);
  let d = 0, e = ctext.indexOf('{', im.index);
  for (; e < ctext.length; e++) { if (ctext[e] === '{') d++; else if (ctext[e] === '}' && --d === 0) break; }
  const body = ctext.slice(im.index, e + 1);
  if (/(^|\s)possible\s*=/.test(body.replace(/#[^\n]*/g, ''))) throw new Error('emit_companies: charter_refresh: vanilla industry_charter now has a possible block of its own - merge it into the refresh trigger rather than replacing it');
  const tl = /\n(\s*)type\s*=\s*industry[^\n]*\n/.exec(body);
  if (!tl) throw new Error('emit_companies: charter_refresh: industry_charter has no `type = industry` line');
  const ind = tl[1];
  const ors = [...cos.keys()].filter(i => [...techInds.values()].some(s => s.has(i))).sort().map(i =>
    `${ind}${T}${T}${T}${T}AND = {\n${ind}${T}${T}${T}${T}${T}owner ?= { has_variable = pmr_chr_${i} }\n${ind}${T}${T}${T}${T}${T}OR = {\n` +
    cos.get(i).map(c => `${ind}${T}${T}${T}${T}${T}${T}is_company_type = company_type:${c}`).join('\n') + `\n${ind}${T}${T}${T}${T}${T}}\n${ind}${T}${T}${T}${T}}`).join('\n');
  const possible = `${ind}possible = { # PM & Tech Rehaul §10.153: the AI's charter refresh (tools/emit_companies.mjs)\n${ind}${T}NOT = {\n${ind}${T}${T}AND = {\n` +
    `${ind}${T}${T}${T}owner ?= { is_player = no has_variable = pmr_chr_any }\n${ind}${T}${T}${T}OR = {\n${ors}\n${ind}${T}${T}${T}}\n${ind}${T}${T}}\n${ind}${T}}\n${ind}}\n`;
  const nbody = body.slice(0, tl.index + tl[0].length) + '\n' + possible + body.slice(tl.index + tl[0].length);
  ctext = ctext.slice(0, im.index) + nbody + ctext.slice(e + 1);
  if ((ctext.match(/§10\.153: the AI's charter refresh/g) || []).length !== 1) throw new Error('emit_companies: charter_refresh: the possible block was not inserted exactly once');
  W(crel, `# PM & Tech Rehaul: vanilla's file with one possible block added to industry_charter (§10.153, tools/emit_companies.mjs)\n` + ctext);
  // 2) the hook
  const techs = [...techInds.keys()].sort();
  const marks = techs.map(t => `${T}${T}${T}if = { limit = { has_technology_researched = ${t} } set_variable = pmr_chs_${t} }`).join('\n');
  const fires = techs.map(t => {
    const is = [...techInds.get(t)].sort();
    return `${T}${T}if = {\n${T}${T}${T}limit = { NOT = { has_variable = pmr_chs_${t} } has_technology_researched = ${t} }\n${T}${T}${T}set_variable = pmr_chs_${t}\n` +
      `${T}${T}${T}if = {\n${T}${T}${T}${T}limit = { is_player = no }\n` +
      is.map(i => `${T}${T}${T}${T}set_variable = { name = pmr_chr_${i} value = yes days = ${CR.days} }`).join('\n') + '\n' +
      `${T}${T}${T}${T}set_variable = { name = pmr_chr_any value = yes days = ${CR.days} }\n` +
      `${T}${T}${T}${T}debug_log = "PMR_CHARTER_REFRESH|${is.join(',')}|${t}|[THIS.GetCountry.GetNameNoFormatting]|[TimeKeeper.GetCurrentDate.GetString]"\n` +
      `${T}${T}${T}}\n${T}${T}}`;
  }).join('\n');
  W('common/on_actions/zzz_pm_rehaul_charter_refresh.txt',
    `# AUTO-GENERATED by tools/emit_companies.mjs - do not edit by hand. BALANCE_FRAMEWORK §10.153: the AI's charter refresh.\n` +
    `# Named on_actions only (L22). ${techs.length} technologies, ${CR.days} days.\n` +
    `on_acquired_technology = {\n${T}on_actions = { pmr_charter_refresh }\n}\n\non_game_started_after_lobby = {\n${T}on_actions = { pmr_charter_refresh_start }\n}\n\n` +
    `pmr_charter_refresh_start = {\n${T}effect = {\n${T}${T}every_country = {\n${marks}\n${T}${T}}\n` +
    `${T}${T}debug_log = "PMR_CHARTER_REFRESH|START|${techs.length} technologies marked where held|[TimeKeeper.GetCurrentDate.GetString]"\n${T}}\n}\n\n` +
    `pmr_charter_refresh = {\n${T}effect = {\n${fires}\n${T}}\n}\n`);
  const nCo = [...cos.entries()].filter(([i]) => [...techInds.values()].some(s => s.has(i))).reduce((a, [, v]) => a + v.length, 0);
  console.log(`emit_companies: charter refresh (${CR.days} days, AI only): ${techs.length} technologies over ${[...new Set([...techInds.values()].flatMap(s => [...s]))].length} industries, ` +
    `${nCo} single-industry companies; left alone: ${multi.length} companies listing several industries with a manufacturing one, ${other.length} with deposits only` +
    (declinedTechs.length ? `; declined (no single-industry company): ${declinedTechs.sort().join(' ')}` : ''));
}

console.log(`emit_companies: ${counts.files} company files rewritten, ${counts.companies.size} companies touched; ` +
  (EXT_ORDER === 'top_first' ? `extension lists top-first: ${counts.topFirstLists || 0} reordered; ` : '') +
  `+${counts.listTokens} list tokens, ${counts.orWraps} OR-wrapped triggers, ${counts.levelsWraps || 0} levels-in-region tests per rung, ${counts.prosperity} prosperity lines expanded, ` +
  `+${counts.aiTargets} ai_construction_targets entries (${counts.gatedTargets || 0} gated to the best unlocked rung); ${neededModTypes.size} new modifier types, ${locKeys} en loc keys x ${LANGS.length} languages.` +
  (EXCLUDE.size ? ` Craft and merged rungs kept out of every company: ${EXCLUDE.size} key(s), ${counts.craftDropped || 0} reference(s) dropped or re-pointed.` : ''));
