// ⭐ DOES AN EMITTER WRITE OVER A FILE IT NEVER READ, THAT AN EARLIER EMITTER OF THE SAME BUILD WROTE? (landmine L58, FINDINGS F298: emit_deposit_slots
//   wrote vanilla's state regions over emit_dams' slots, and every 1.2 century to 2026-11-24 played dams without a cap.)
//   node tools/lint_emit_trace.mjs <trace log> <mod dir>
// Reads the log of tools/emit_trace.mjs (and build.ps1's own WriteText lines): a write by B of a file last written by A fails unless B read the file
// after A's write. Reading it is taken as editing it in place: a reader that ignores what it read is not seen (lint_map_slots.mjs reads the map itself).
// Exits 1 on a defect; prints how many files it saw, and fails if it saw none (a detector that never ran is not a pass).
import { readFileSync } from 'node:fs'; import path from 'node:path';
const [LOG, MOD] = process.argv.slice(2);
if (!LOG || !MOD) { console.error('usage: lint_emit_trace.mjs <trace log> <mod dir>'); process.exit(2); }
const norm = p => path.resolve(p).replace(/\\/g, '/').toLowerCase(), root = norm(MOD) + '/';
const last = new Map(), readers = new Map(), bad = []; let writes = 0, shared = 0;
for (const l of readFileSync(LOG, 'utf8').split(/\r?\n/)) {
  const [k, who, p0] = l.split('\t'); if (!p0) continue; const p = norm(p0); if (!p.startsWith(root)) continue;
  if (k === 'X') { for (const f of [...last.keys()]) if (f === p || f.startsWith(p + '/')) { last.delete(f); readers.delete(f); } continue; }
  if (k === 'R') { if (!readers.has(p)) readers.set(p, new Set()); readers.get(p).add(who); continue; }
  writes++; const prev = last.get(p);
  if (prev && prev !== who) { shared++; if (!readers.get(p)?.has(who)) bad.push(`${who} writes over ${p.slice(root.length)} (written by ${prev} earlier in this build) without reading it`); }
  last.set(p, who); readers.set(p, new Set([who]));
}
for (const b of bad) console.log('  ERROR ' + b);
if (!writes) { console.log(`EMIT TRACE FAILED: no write into ${MOD} in ${LOG} - the trace did not run`); process.exit(1); }
if (bad.length) { console.log(`EMIT TRACE FAILED (L58): ${bad.length} file(s) overwritten unread`); process.exit(1); }
console.log(`EMIT TRACE OK (L58): ${last.size} file(s) written, ${shared} hand-over(s) between emitters, every one read before it was written`);
