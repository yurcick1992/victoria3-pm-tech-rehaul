// harvest_px_log.mjs - collect what a probe build logged (the PMR_PX| and PMR_MC| lines of tools/emit_method_controls.mjs "THE PROBE")
// from the game's rotating debug logs into <case>/px_log.txt, the file tools/profit_button_model.mjs reads. Append-only and
// deduplicated, so run it after every second logging event: the ring is short and the log is buffered (MODDING_NOTES "Running a script
// on a loaded campaign").
//
//   node tools/testbed/harvest_px_log.mjs --case <folder> [--since HH:MM:SS]
//     --since   only lines logged at or after that time of day (the log's own clock): the ring still holds an earlier save's lines,
//               and two saves' dumps use the same labels
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
const i = process.argv.indexOf('--case'); const CASE = i > 0 ? process.argv[i + 1] : null;
if (!CASE) { console.error('usage: node tools/testbed/harvest_px_log.mjs --case <folder>'); process.exit(1); }
const j = process.argv.indexOf('--since'); const SINCE = j > 0 ? process.argv[j + 1] : null;
const L = `${process.env.USERPROFILE}/Documents/Paradox Interactive/Victoria 3/logs/`;
mkdirSync(CASE, { recursive: true });
const OUT = join(CASE, 'px_log.txt');
const have = existsSync(OUT) ? readFileSync(OUT, 'utf8').split('\n').filter(Boolean) : [];
const seen = new Set(have); let add = 0;
for (const f of ['debug.5.log', 'debug.4.log', 'debug.3.log', 'debug.2.log', 'debug.1.log', 'debug.log']) {
  if (!existsSync(L + f)) continue;
  for (const l of readFileSync(L + f, 'utf8').split(/\r?\n/)) { if (!l.includes('PMR_PX|') && !l.includes('PMR_MC|')) continue; if (SINCE && l.slice(1, 9) < SINCE) continue; if (!seen.has(l)) { seen.add(l); have.push(l); add++; } }
}
writeFileSync(OUT, have.join('\n') + '\n');
const c = {};
for (const l of have) { const m = /PMR_(PX|MC)\|([A-Z]+)\|([A-Za-z0-9_ ]*)/.exec(l); if (!m) continue; const k = m[1] === 'MC' ? `MC ${m[2]}` : `${m[2]} ${m[3]}`; c[k] = (c[k] || 0) + 1; }
console.log(`harvest_px_log: ${add} new line(s), ${have.length} in ${OUT}`);
console.log('  ' + Object.entries(c).map(([k, n]) => `${k}: ${n}`).join(' · '));
const begins = have.filter(l => /PMR_PX\|BEGIN\|/.test(l)).length, ends = have.filter(l => /PMR_PX\|END\|/.test(l)).length;
if (begins !== ends) console.log(`  ⚠ ${begins} dumps begun, ${ends} ended: a dump is still in the game's buffer (fire one more logging event) or fell out of the ring`);
