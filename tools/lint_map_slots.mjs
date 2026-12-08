// ⭐ DOES THE BUILT MAP CARRY EVERY SLOT THE BOOK PUTS ON IT, AND NOTHING ELSE? (landmine L58, FINDINGS F298: the dams' slots were erased from every
//   mod 1.2 build, and the engine built dams without a cap.)
//   node tools/lint_map_slots.mjs <modRoot> [configPath]
// On the BUILT map_data/state_regions (a mod file replaces the vanilla file of its name):
//   1. every resource4 dam project's region carries `building_dam_<class> = <levels>` once, and no other region carries a dam slot;
//   2. every deposit entry of vanilla's is there once per rung, each at least the rung's share (book `_deposits`), with the same slots but where a
//      floor bound (printed);
//   3. with those entries taken out, every state region is vanilla's, line for line (an oil block's undiscovered amount apart).
// Exits 1 on a defect. A book with neither dams on slots nor deposits ships no map and says so.
import { readFileSync, readdirSync, existsSync } from 'node:fs'; import { join } from 'node:path';
import { deriveAll, resourceLayout } from './lib_dams.mjs';
const GAME = process.env.VIC3_GAME || 'C:/Program Files (x86)/Steam/steamapps/common/Victoria 3/game';
const [MOD, CFG = 'config/mod_config.json'] = process.argv.slice(2);
if (!MOD) { console.error('usage: lint_map_slots.mjs <modRoot> [configPath]'); process.exit(2); }
const rd = p => readFileSync(p, 'utf8').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
const cfg = JSON.parse(rd(CFG)), err = [], note = [];
const dams = new Map();
if (cfg.dams?.enabled !== false && cfg.dams?.layout === 'resource4') { const { P, projects } = deriveAll(cfg); for (const p of resourceLayout(P, projects).projects) dams.set(p.state, [`building_dam_${p.dcls}`, p.stages]); }
const dep = {}; if (cfg._deposits) for (const i of cfg.industries.filter(i => i.deposit && !i.disabled)) dep[i.tiers[0].key] = { rungs: i.tiers.filter(t => !t.method_of).map(t => t.key), mult: +cfg._deposits.industries[i.id].slot_mult };
const ours = new Set([...Object.values(dep).flatMap(x => x.rungs)]), vanKeys = new Set(Object.keys(dep));
if (!dams.size && !ours.size) { console.log('MAP SLOTS: the book puts no slots on the map'); process.exit(0); }
const blocks = t => { const o = {}; for (const m of t.matchAll(/^(STATE_[A-Z0-9_]+)\s*=\s*\{[\s\S]*?\n\}/gm)) o[m[1]] = m[0]; return o; };
const VAN = {}, BUILT = {};
for (const f of readdirSync(join(GAME, 'map_data/state_regions')).filter(f => f.endsWith('.txt'))) {
  const mp = join(MOD, 'map_data/state_regions', f);
  Object.assign(VAN, blocks(rd(join(GAME, 'map_data/state_regions', f)))); Object.assign(BUILT, blocks(rd(existsSync(mp) ? mp : join(GAME, 'map_data/state_regions', f))));
}
const capped = b => { const o = {}; for (const m of b.matchAll(/capped_resources\s*=\s*\{([^}]*)\}/g)) for (const x of m[1].matchAll(/(building_[a-z0-9_]+)\s*=\s*(\d+)/g)) (o[x[1]] ||= []).push(+x[2]); return o; };
let nd = 0, ne = 0, nf = 0;
for (const [s, v] of Object.entries(VAN)) {
  const b = BUILT[s]; if (!b) { err.push(`${s} is missing from the built map`); continue; }
  const cb = capped(b), cv = capped(v), D = dams.get(s);
  const damKeys = Object.keys(cb).filter(k => k.startsWith('building_dam_'));
  if (D) { if (damKeys.length !== 1 || damKeys[0] !== D[0] || cb[D[0]].length !== 1 || cb[D[0]][0] !== D[1]) err.push(`${s}: want ${D[0]} = ${D[1]}, the build has ${damKeys.map(k => k + ' = ' + cb[k].join('/')).join(', ') || 'no dam slot'}`); else nd++; }
  else if (damKeys.length) err.push(`${s}: a dam slot where the book has no project (${damKeys.join(', ')})`);
  for (const [k, N] of Object.entries(cv)) { if (!dep[k]) continue; const per = Math.max(1, Math.ceil(N[0] * dep[k].mult / dep[k].rungs.length - 1e-9));
    for (const r of dep[k].rungs) { const got = cb[r] || []; ne++;
      if (got.length !== 1 || got[0] < per) err.push(`${s}: ${r} has ${got.join('/') || 'no'} slots, the rung's share is ${per}`); else if (got[0] > per) { nf++; note.push(`${s} ${r} ${per} -> ${got[0]}`); } } }
  for (const r of ours) if (cb[r] && !Object.entries(dep).some(([k, x]) => cv[k] && x.rungs.includes(r))) err.push(`${s}: ${r} where vanilla has no such deposit`);
  const strip = t => t.split('\n').filter(l => { const m = /^\s*(building_[a-z0-9_]+)\s*=\s*\d+\s*$/.exec(l); return !(m && (m[1].startsWith('building_dam_') || ours.has(m[1]) || vanKeys.has(m[1]))); }).join('\n')
    .replace(/resource\s*=\s*\{[^{}]*\}/g, r => { const ty = (/type\s*=\s*"([a-z_]+)"/.exec(r) || [])[1]; return dep[ty] ? r.replace(/undiscovered_amount\s*=\s*\d+/, 'undiscovered_amount = N') : r; })
    .replace(/\s*capped_resources\s*=\s*\{\s*\}/g, '').replace(/[ \t]+/g, ' ').replace(/\n\s*\n/g, '\n');
  if (strip(b) !== strip(v)) err.push(`${s}: the region differs from vanilla's beyond the slots`);
}
for (const s of dams.keys()) if (!VAN[s]) err.push(`${s}: a dam project on no vanilla state region`);
for (const e of err.slice(0, 40)) console.log('  ERROR ' + e);
if (err.length) { console.log(`MAP SLOTS FAILED (L58): ${err.length} defect(s)`); process.exit(1); }
console.log(`MAP SLOTS OK (L58): ${nd} dam project(s) and ${ne} deposit entries on the map, ${nf} above the share by a floor${note.length ? ' (' + note.join('; ') + ')' : ''}; every other line is vanilla's`);
