// WHO READS AND WRITES WHICH FILE OF THE BUILD (landmine L58's general half, FINDINGS F298: one emitter rewrote from vanilla a file another
//   emitter had written, and nothing failed). A preload, not a tool: build.ps1 sets NODE_OPTIONS=--import <this file> and
//   PMR_EMIT_TRACE=<log> for the duration of a build, so every node emitter logs the files it reads and writes in the built mod:
//     R|W|X <tab> <emitter> <tab> <absolute path>      (X = deleted)
//   tools/lint_emit_trace.mjs reads the log. Without PMR_EMIT_TRACE it does nothing.
import fs from 'node:fs'; import path from 'node:path'; import { syncBuiltinESMExports } from 'node:module';
const LOG = process.env.PMR_EMIT_TRACE;
if (LOG && process.argv[1]) {
  const who = path.basename(process.argv[1]), append = fs.appendFileSync;
  const log = (kind, p) => { if (typeof p === 'string') append(LOG, `${kind}\t${who}\t${path.resolve(p)}\n`); };
  for (const [fn, kind] of [['readFileSync', 'R'], ['writeFileSync', 'W'], ['unlinkSync', 'X']]) {
    const orig = fs[fn]; fs[fn] = function (p, ...a) { if (p !== LOG) log(kind, p); return orig.call(this, p, ...a); };
  }
  const ap = fs.appendFileSync; fs.appendFileSync = function (p, ...a) { if (p !== LOG) { log('R', p); log('W', p); } return ap.call(this, p, ...a); };
  const cp = fs.copyFileSync; fs.copyFileSync = function (s, d, ...a) { log('R', s); log('W', d); return cp.call(this, s, d, ...a); };
  const rm = fs.rmSync; fs.rmSync = function (p, ...a) { log('X', p); return rm.call(this, p, ...a); };
  syncBuiltinESMExports();
}
