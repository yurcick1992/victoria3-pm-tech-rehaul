#!/usr/bin/env node
// ⭐⭐ NO VANILLA PRODUCTION METHOD MAY VANISH BECAUSE OF OUR NUMBERS (the user, 2026-12-20; landmine L61), run by preflight on every built mod.
//
//   node tools/lint_lost_methods.mjs [modDir] [config]        (defaults: mod, config/mod_config.json)
//
// WHY. emit_secondaries.mjs leaves a line off a main method under which it would take a good below zero. Where that happened beside EVERY main
// method the line has, the method was gone from the game and the build log said so in one line of thirty: Elastics, in every 1.2 book from
// m12-first (2026-11-21) to 1.2.d13, though BALANCE_FRAMEWORK §10.119 ruled it on the t2-3 textile mill. The user: "Such trips should highlight
// to the user that something need changing, not completely remove a valid vanilla PM because we tuned the numbers so that it's never valid."
//
// WHAT. Every method some vanilla building offers must be offered by some building of the built mod: under its own key, as a rung's main method
// (`vanilla_pm` and its aliases), or as a minted copy (its key + "_…"; the longest vanilla key wins, so pm_cannery_fish_… is not pm_cannery).
//   LOST  → exit 1, unless the book says why it is gone (`lost_methods_ruled: { "<pm>": "<§ and reason>" }`).
//   A book already measured with the loss is listed in config/lost_methods_known.json: printed as an OPEN DEFECT on every build, not failed, so
//   the canon still builds. A book not on that list fails. Never add a new book to it.
//   PARTLY LOST → printed as a warning: a line the tiered industries offer, but not beside a main method where vanilla offers it and the
//   compatibility review (lib_secondary_compat.mjs) allows it. Crafts are left out: what they carry is ruled (§10.91.1, §10.119 item 2).
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname, isAbsolute } from 'node:path';
import { fileURLToPath } from 'node:url';
import { REVIEWED, notBeside, mandatedFor, vanillaMainOfTier } from './lib_secondary_compat.mjs';

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..');
const GAME = process.env.VIC3_GAME || 'C:/Program Files (x86)/Steam/steamapps/common/Victoria 3/game';
const at = p => isAbsolute(p) ? p : join(REPO, p);
const MOD = at(process.argv[2] || 'mod'), CFGP = at(process.argv[3] || process.env.MOD_CONFIG || 'config/mod_config.json');
if (!existsSync(join(MOD, 'common'))) { console.error('lint_lost_methods: no built mod at ' + MOD); process.exit(2); }
const rd = p => readFileSync(p, 'utf8').replace(/^\uFEFF/, '').replace(/#[^\n]*/g, '');
const cfg = JSON.parse(readFileSync(CFGP, 'utf8').replace(/^\uFEFF/, ''));

function blocks(t, into) {
  const re = /^([A-Za-z_][\w-]*)\s*=\s*\{/gm; let m;
  while ((m = re.exec(t))) { let i = re.lastIndex, d = 1; while (i < t.length && d) { if (t[i] === '{') d++; else if (t[i] === '}') d--; i++; } into[m[1]] = t.slice(re.lastIndex, i - 1); re.lastIndex = i; }
}
const files = root => { const d = join(root); return existsSync(d) ? readdirSync(d).filter(f => f.endsWith('.txt')) : []; };
// the game's folder, with the mod's files over it (a same-named file replaces the vanilla one; then later files win by key)
function load(sub, mod) {
  const out = {}, over = new Set(mod ? files(join(mod, sub)) : []);
  for (const f of files(join(GAME, sub))) if (!over.has(f)) blocks(rd(join(GAME, sub, f)), out);
  for (const f of over) blocks(rd(join(mod, sub, f)), out);
  return out;
}
const list = (b, k) => ((new RegExp(k + '\\s*=\\s*\\{([^}]*)\\}').exec(b || '') || [])[1] || '').match(/[\w-]+/g) || [];
const world = mod => { const B = load('common/buildings', mod), G = load('common/production_method_groups', mod), P = load('common/production_methods', mod);
  const offered = {}; for (const b in B) offered[b] = list(B[b], 'production_method_groups').flatMap(g => list(G[g], 'production_methods'));
  return { offered, P }; };
const van = world(null), our = world(MOD);
const vanAll = new Set(Object.values(van.offered).flat()), ourAll = new Set(Object.values(our.offered).flat());
if (vanAll.size < 300 || !ourAll.size) { console.error(`lint_lost_methods: read ${vanAll.size} vanilla and ${ourAll.size} built methods - the reader is broken`); process.exit(2); }

const keys = [...vanAll].sort((a, b) => b.length - a.length);
const sourceOf = p => vanAll.has(p) ? p : keys.find(k => p.startsWith(k + '_')) || null;
const inds = (cfg.industries || []).filter(i => !i.disabled), kept = new Set([...ourAll].map(sourceOf).filter(Boolean));
for (const i of inds) for (const t of i.tiers || []) if (ourAll.has(t.pm_key)) for (const v of [t.vanilla_pm, ...(t.vanilla_pm_aliases || [])]) if (v) kept.add(v);
// an "off" method (Traditional Looms …) is a texture and nothing else: a group whose lines are all mandated (§10.93) needs none
const isOff = p => van.P[p] != null && !/=/.test(van.P[p].replace(/texture\s*=\s*"[^"]*"/g, ''));
const groupOf = {}; for (const [g, b] of Object.entries(load('common/production_method_groups', null))) for (const p of list(b, 'production_methods')) groupOf[p] ??= g;
const lost = [...vanAll].filter(p => !kept.has(p) && !isOff(p)).sort();

// partly lost: a reviewed line the industry offers somewhere, missing beside a main method where vanilla and the review allow it
const partly = [];
for (const i of inds) { const R = REVIEWED[i.id]; if (!R) continue;
  for (const t of i.tiers || []) { if (t.craft) continue; const main = vanillaMainOfTier(i, t), host = our.offered[t.method_of || t.key] || [];
    for (const p of R.secondaries) { const man = mandatedFor(main);
      if (lost.includes(p) || notBeside(main, p) || (man && man !== p && groupOf[man] === groupOf[p])) continue;   // a mandated automation is the only choice of its group
      const g = list(van.P[p], 'unlocking_production_methods'); if (g.length && !g.includes(main)) continue;
      const here = host.some(q => sourceOf(q) === p && (() => { const u = list(our.P[q], 'unlocking_production_methods'); return !u.length || u.includes(t.pm_key); })());
      if (!here) partly.push(`${p} beside ${t.name} (tier ${t.era})`); } } }

const KP = join(REPO, 'config/lost_methods_known.json'), known = existsSync(KP) ? JSON.parse(readFileSync(KP, 'utf8')) : {};
const ver = cfg._debug_version || '(no debug version)', ruled = cfg.lost_methods_ruled || {}; let bad = 0;
for (const p of lost) {
  if (ruled[p]) { console.log(`  gone by ruling: ${p} - ${ruled[p]}`); continue; }
  const k = known[p];
  if (k && k.books.includes(ver)) { console.log(`WARN: OPEN DEFECT - the vanilla method ${p} is offered nowhere in this build (${ver}): ${k.why}`); continue; }
  console.log(`ERROR: the vanilla method ${p} is offered nowhere in this build. Our numbers or a rule removed it: change the recipe, or bring the case to the user and record the ruling in the book's lost_methods_ruled.`); bad++;
}
for (const s of partly) console.log(`WARN: vanilla offers ${s}; this build does not`);
console.log(`lint_lost_methods: ${vanAll.size} vanilla methods, ${lost.length} offered nowhere (${bad} unexplained), ${partly.length} missing beside one main method`);
process.exit(bad ? 1 : 0);
