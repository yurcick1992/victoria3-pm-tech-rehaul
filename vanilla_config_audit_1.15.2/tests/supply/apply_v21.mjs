// Save summary v21: supply ships (the user, 2026-11-29: "Please track this explicitly"; FINDINGS F315). Exact replacements, each asserted once.
import { readFileSync, writeFileSync } from 'node:fs';
const F = 'C:/claude-code/victoria 3 PM and tech rehaul/tools/testbed/save_state_summary.mjs';
let t = readFileSync(F, 'utf8'); const crlf = t.includes('\r\n'); if (crlf) t = t.replace(/\r\n/g, '\n');
const swap = (a, b) => { const n = t.split(a).length - 1; if (n !== 1) throw new Error(`expected 1 match, found ${n}: ${a.slice(0, 100)}`); t = t.replace(a, () => b); };
swap(`export const SAVE_SUMMARY_VERSION = 20;
`, `export const SAVE_SUMMARY_VERSION = 21;
// v21 (2026-11-29): + SUPPLY SHIPS (FINDINGS F315; the user: "Please track this explicitly"). Per country \`supply_ships\` = the country's
//   AVAILABLE pool (its own depth-3 \`supply_ships=\`, the ships "retained in a pool unless currently needed"; assigned ships leave it, so the
//   formations' assignments can exceed it; null when the save holds no such field) and \`supply_ship_construction_level\` (very_low / low / high;
//   null = the save holds none, the default level). Per country \`formations\` and \`world.formations\` + \`supply_assigned_fleets\` /
//   \`supply_assigned_armies\` (Σ the formations' own \`supply_ships=\`) and \`fleets_without_supply\` (fleets with none assigned). Everything
//   else as v20. Proven on 1936 saves against the reader of F315 (the configuration audit's scratchpad melt_supply.mjs), field for field.
`);
swap(`              is_main_tag: false, civil_war: false, last_civil_war_date: null, last_bankruptcy_date: null,
`, `              is_main_tag: false, civil_war: false, last_civil_war_date: null, last_bankruptcy_date: null,
              supply_ships: null, supply_ship_construction_level: null,                             // v21
`);
swap(`        else if ((x = /^last_bankruptcy_date=([\\d.]+)$/.exec(t))) cur.last_bankruptcy_date = x[1];
      }
      const p0 = path[0];`, `        else if ((x = /^last_bankruptcy_date=([\\d.]+)$/.exec(t))) cur.last_bankruptcy_date = x[1];
        else if ((x = /^supply_ships=(\\d+)$/.exec(t))) cur.supply_ships = +x[1];                                    // v21
        else if ((x = /^supply_ship_construction_level=([a-z_]+)$/.exec(t))) cur.supply_ship_construction_level = x[1]; // v21
      }
      const p0 = path[0];`);
swap(`      fm = { id: +t.slice(0, -2), country: null, type: null, created: null, recalled: false, loiter: null, mission: false,
             target: null, ttype: null, moves: 0, cur: null, dist: 0, cost: 0, prog: 0, fs: 0, ns: 0, nodes: 0, top2: null };`,
`      fm = { id: +t.slice(0, -2), country: null, type: null, created: null, recalled: false, loiter: null, mission: false,
             target: null, ttype: null, moves: 0, cur: null, dist: 0, cost: 0, prog: 0, fs: 0, ns: 0, nodes: 0, top2: null, supply: 0 };`);
swap(`          else if ((x = /^loiter_reason=([a-z_]+)$/.exec(t))) fm.loiter = x[1];
`, `          else if ((x = /^loiter_reason=([a-z_]+)$/.exec(t))) fm.loiter = x[1];
          else if ((x = /^supply_ships=(\\d+)$/.exec(t))) fm.supply = +x[1];                                         // v21
`);
swap(`const fmZero = () => ({ formations: 0, fleets: 0, armies: 0, moving: 0, recalled: 0, recalled_moving: 0, loops: 0, moves: 0, dist: 0, dist_k2: 0, max_moves: 0, max_dist: 0 });
const fmAdd = (a, f) => {
  a.formations++; if (f.type === 'fleet') a.fleets++; else if (f.type === 'army') a.armies++;`,
`const fmZero = () => ({ formations: 0, fleets: 0, armies: 0, moving: 0, recalled: 0, recalled_moving: 0, loops: 0, moves: 0, dist: 0, dist_k2: 0, max_moves: 0, max_dist: 0,
  supply_assigned_fleets: 0, supply_assigned_armies: 0, fleets_without_supply: 0 });                                       // v21
const fmAdd = (a, f) => {
  a.formations++; if (f.type === 'fleet') a.fleets++; else if (f.type === 'army') a.armies++;
  if (f.type === 'fleet') { a.supply_assigned_fleets += f.supply; if (!f.supply) a.fleets_without_supply++; } else if (f.type === 'army') a.supply_assigned_armies += f.supply; // v21`);
swap(`    last_bankruptcy_date: c.last_bankruptcy_date,
`, `    last_bankruptcy_date: c.last_bankruptcy_date,
    supply_ships: c.supply_ships, supply_ship_construction_level: c.supply_ship_construction_level,  // v21
`);
writeFileSync(F, crlf ? t.replace(/\n/g, '\r\n') : t);
console.log('save_state_summary.mjs: v21 applied (6 replacements)');
