// Paired reading of the audit's continuation legs: per save (the schedule's _save), every arm against its matched control leg.
// World GDP and world U* by year; building levels added since the parent's save, by sector, world-wide, with their realised profit;
// military spending (the building budget's army/navy lines if present) and the barracks levels.
//   node r_legs.mjs <session> <control setup> [<mod build dir for building groups>]
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { join } from 'node:path';
const ROOT = 'C:/claude-code/victoria 3 PM and tech rehaul';
const L = await import('file:///' + encodeURI(ROOT + '/tools/testbed/ledger/lib_sumidx.mjs'));
const GAME = 'C:/claude-code/vic3_game_1.15.2/game';
const [SESS, CTRL, MODDIR] = process.argv.slice(2);
const strip = s => s.replace(/^\uFEFF/, '');
// building -> building_group -> top-level class (parent chain)
const grpParent = {}, bGroup = {};
const scanGroups = d => { if (!existsSync(d)) return; for (const f of readdirSync(d).filter(x => x.endsWith('.txt'))) { let cur = null, depth = 0;
  for (const line of strip(readFileSync(join(d, f), 'utf8')).split(/\r?\n/)) { const s = line.replace(/#.*/, ''); const m = /^(bg_[a-z_0-9]+)\s*=\s*\{/.exec(s); if (depth === 0 && m) cur = m[1];
    const p = /^\s*parent_group\s*=\s*(bg_[a-z_0-9]+)/.exec(s); if (cur && depth === 1 && p) grpParent[cur] = p[1];
    depth += (s.match(/\{/g) || []).length - (s.match(/\}/g) || []).length; if (depth === 0) cur = null; } } };
const scanBuildings = d => { if (!existsSync(d)) return; for (const f of readdirSync(d).filter(x => x.endsWith('.txt'))) { let cur = null, depth = 0, als = [];
  for (const line of strip(readFileSync(join(d, f), 'utf8')).split(/\r?\n/)) { const s = line.replace(/#.*/, ''); const m = /^(building_[a-z_0-9]+)\s*=\s*\{/.exec(s); if (depth === 0 && m) { cur = m[1]; als = []; }
    const a = /^\s*aliases\s*=\s*\{([^}]*)\}/.exec(s); if (cur && depth === 1 && a) { als = a[1].trim().split(/\s+/); if (bGroup[cur]) for (const x of als) bGroup[x] = bGroup[cur]; }
    const g = /^\s*building_group\s*=\s*(bg_[a-z_0-9]+)/.exec(s); if (cur && depth === 1 && g) { bGroup[cur] = g[1]; for (const x of als) bGroup[x] = g[1]; }
    depth += (s.match(/\{/g) || []).length - (s.match(/\}/g) || []).length; if (depth === 0) cur = null; } } };
scanGroups(join(GAME, 'common/building_groups')); scanBuildings(join(GAME, 'common/buildings'));
if (MODDIR) { scanGroups(join(MODDIR, 'common/building_groups')); scanBuildings(join(MODDIR, 'common/buildings')); }
const UNK = new Set(); const top = b => { if (/^building_(regional_)?company_/.test(b)) return 'company HQs'; let g = bGroup[b]; if (!g) { UNK.add(b); return 'unknown'; } const chain = [g]; while (grpParent[g]) { g = grpParent[g]; chain.push(g); }
  const c = chain.join(' ');
  if (/bg_pmr_crafts/.test(c)) return 'crafts'; if (/bg_military_industry/.test(c)) return 'military industry'; if (/bg_heavy_industry/.test(c)) return 'heavy industry';
  if (/bg_light_industry/.test(c)) return 'light industry'; if (/bg_agriculture|bg_plantations|bg_ranching/.test(c)) return 'agriculture';
  if (/bg_mining|bg_logging|bg_fishing|bg_whaling|bg_oil|bg_rubber|bg_extraction|bg_gold/.test(c)) return 'extraction';
  if (/bg_infrastructure|bg_power|bg_transportation|bg_trade/.test(c)) return 'infrastructure'; if (/bg_military|bg_government|bg_public|bg_monuments/.test(c)) return 'government/military';
  if (/bg_subsistence/.test(c)) return 'subsistence'; if (/bg_urban/.test(c)) return 'urban'; return chain[chain.length - 1]; };
const sd = join(L.SESSIONS, SESS); const sched = JSON.parse(readFileSync(join(sd, 'schedule.json'), 'utf8'));
const summ = p => JSON.parse(gunzipSync(readFileSync(p)));
const world = s => { let g = 0, wf = 0, u = 0, mil = 0; const lv = {}, pr = {}, bar = { lv: 0 };
  for (const c of Object.values(s.countries)) { g += +c.gdp || 0; const w = Object.values(c.workforce_by_profession || {}).reduce((a, b) => a + b, 0); wf += w;
    u += (c.workforce_by_profession?.peasants || 0) + (+c.pop_statistics?.population_unemployed_workforce || 0);
    for (const [b, v] of Object.entries(c.buildings || {})) { const k = top(b); lv[k] = (lv[k] || 0) + (v.levels || 0); pr[k] = (pr[k] || 0) + (v.profit || 0); }
    bar.lv += c.buildings?.building_barrack?.levels || 0; }
  return { g, u: wf ? u / wf : 0, lv, pr, bar }; };
const legs = [];
for (const rd of readdirSync(sd).filter(x => /^run\d+_/.test(x)).sort()) {
  const r = sched.runs[+/^run(\d+)/.exec(rd)[1] - 1]; const idx = L.indexRun(join(sd, rd)); if (Object.keys(idx).length < 1) continue;
  const parentIdx = L.indexRun(join(L.SESSIONS, r.parent)); const startY = +String(r.continue_save).split('__')[2].slice(0, 4);
  const p0 = parentIdx[`${startY}.1.1`]; const ys = {};
  for (const [d, p] of Object.entries(idx)) if (/\.1\.1$/.test(d)) ys[+d.split('.')[0]] = world(summ(p));
  legs.push({ rd, save: r._save, setup: rd.replace(/^run\d+_/, ''), start: startY, base: p0 ? world(summ(p0)) : null, ys });
}
const bySave = {}; for (const l of legs) (bySave[l.save] ??= []).push(l);
for (const [sv, ls] of Object.entries(bySave)) {
  const c = ls.find(l => l.setup === CTRL); if (!c) { console.log(`\n== ${sv}: no control leg '${CTRL}'`); continue; }
  const yrs = Object.keys(c.ys).map(Number).sort((a, b) => a - b);
  console.log(`\n== ${sv}  control ${CTRL}: world GDP £bn ${yrs.map(y => `${y} ${(c.ys[y].g / 1e9).toFixed(3)}`).join(', ')}; U* ${yrs.map(y => (100 * c.ys[y].u).toFixed(1)).join(' / ')}`);
  for (const l of ls) { if (l === c) continue;
    console.log(`  ${l.setup.padEnd(8)} GDP vs control ${yrs.map(y => l.ys[y] ? `${y} ${(100 * (l.ys[y].g / c.ys[y].g - 1)).toFixed(2)}%` : `${y} -`).join(', ')}; U* ${yrs.map(y => l.ys[y] ? (100 * l.ys[y].u).toFixed(1) : '-').join(' / ')}`); }
  const yl = yrs[yrs.length - 1];
  if (c.base) { const classes = [...new Set(ls.flatMap(l => Object.keys(l.ys[yl]?.lv || {})))].sort();
    console.log(`  levels added ${c.start} -> ${yl} by sector (control, then each arm's difference from it); realised profit a level a week at ${yl}:`);
    for (const k of classes) { const dc = (c.ys[yl].lv[k] || 0) - (c.base.lv[k] || 0); const ppl = (c.ys[yl].pr[k] || 0) / Math.max(1, c.ys[yl].lv[k] || 0);
      console.log(`    ${k.padEnd(20)} control +${String(dc).padStart(6)}  (£${ppl.toFixed(0)}/lv/wk)  ` + ls.filter(l => l !== c && l.ys[yl]).map(l => `${l.setup} ${((l.ys[yl].lv[k] || 0) - (c.ys[yl].lv[k] || 0) >= 0 ? '+' : '')}${(l.ys[yl].lv[k] || 0) - (c.ys[yl].lv[k] || 0)}`).join('  ')); }
    console.log(`    barracks levels: control ${c.ys[yl].bar.lv} (start ${c.base.bar.lv}); ` + ls.filter(l => l !== c && l.ys[yl]).map(l => `${l.setup} ${l.ys[yl].bar.lv}`).join(', ')); }
}
if (process.env.DEBUG) console.log('UNKNOWN:', [...UNK].join(' '));
