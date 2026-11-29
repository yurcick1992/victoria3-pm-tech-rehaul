// Supply ships per country from a melted Vic3 1.15 save (one JSON line out).
//   country_manager: supply_ships (the country's pool, "retained in a pool unless currently needed"), supply_ship_construction_level
//   military_formation_manager: per formation country, type (fleet/army), supply_ships (assigned), supply, delivered_supply
//   ship_manager: ships per fleet; ship_construction_manager.queue_database: per country queue, supply ships queued
//   node melt_supply.mjs <melted.txt> <label> [TAG ...]   (default tags: the eleven instrumented ones)
import { createReadStream } from 'node:fs'; import { createInterface } from 'node:readline';
const [IN, LABEL, ...TAGS0] = process.argv.slice(2);
const TAGS = TAGS0.length ? TAGS0 : ['GBR', 'FRA', 'USA', 'PRU', 'NGF', 'GER', 'NET', 'BEL', 'UNL', 'RUS', 'JAP'];
const want = new Set(['country_manager', 'military_formation_manager', 'ship_manager', 'ship_construction_manager']);
let sec = null, cur = null, date = null, inQueueDb = false, inSupplyList = false;
const C = {}, F = {}, shipsPer = {}, Q = {};
const flush = () => { if (!cur) return;
  if (sec === 'country_manager' && cur.definition) C[cur.id] = cur;
  else if (sec === 'military_formation_manager' && cur.country) F[cur.id] = cur;
  else if (sec === 'ship_manager' && cur.fleet) shipsPer[cur.fleet] = (shipsPer[cur.fleet] || 0) + 1;
  else if (sec === 'ship_construction_manager' && inQueueDb && cur.country) Q[cur.country] = (Q[cur.country] || 0) + (cur.sq || 0);
  cur = null; };
const rl = createInterface({ input: createReadStream(IN, { encoding: 'utf8' }), crlfDelay: Infinity });
for await (const line of rl) {
  if (!date) { const d = /^date=([0-9.]+)/.exec(line); if (d) date = d[1]; }
  const m0 = /^([a-z_]+)=\{/.exec(line); if (m0) { flush(); sec = want.has(m0[1]) ? m0[1] : null; inQueueDb = false; continue; }
  if (!sec) continue;
  if (sec === 'ship_construction_manager' && /^\tqueue_database=\{/.test(line)) { flush(); inQueueDb = true; continue; }
  const m2 = /^\t\t(\d+)=\{/.exec(line); if (m2) { flush(); cur = { id: m2[1] }; inSupplyList = false; continue; }
  if (!cur) continue;
  if (sec === 'ship_construction_manager' && inQueueDb) {
    if (/^\t\t\t\tsupply_ships=\{/.test(line)) { inSupplyList = true; continue; }
    if (inSupplyList) { if (/^\t\t\t\t\}/.test(line)) { inSupplyList = false; continue; } cur.sq = (cur.sq || 0) + (line.trim().split(/\s+/).filter(Boolean).length); continue; }
  }
  const m3 = /^\t\t\t([a-z_]+)=("?)([^"{}]*)\2\s*$/.exec(line); if (m3) cur[m3[1]] = m3[3];
}
flush();
const out = { label: LABEL, date, countries: {} };
const byTag = {}; for (const c of Object.values(C)) byTag[c.definition] = c;
for (const tag of TAGS) { const c = byTag[tag]; if (!c) continue;
  const fs_ = Object.values(F).filter(f => f.country === c.id);
  const fleets = fs_.filter(f => f.type === 'fleet'), armies = fs_.filter(f => f.type === 'army');
  const sum = (a, k) => a.reduce((s, f) => s + (+f[k] || 0), 0);
  out.countries[tag] = { pool: +c.supply_ships || 0, level: c.supply_ship_construction_level || null, queued: Q[c.id] || 0,
    fleets: fleets.length, ships: fleets.reduce((s, f) => s + (shipsPer[f.id] || 0), 0),
    fleet_assigned: sum(fleets, 'supply_ships'), army_assigned: sum(armies, 'supply_ships'),
    fleet_supply: sum(fleets, 'supply'), fleet_delivered: sum(fleets, 'delivered_supply'),
    fleets_unsupplied: fleets.filter(f => (+f.supply_ships || 0) === 0).length };
}
console.log(JSON.stringify(out));
