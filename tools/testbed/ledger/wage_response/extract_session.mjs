// THE WAGE-RESPONSE READER, step 1 (2026-12-06, F323): extract every KEPT save of a session's runs (a batch launched with -KeepSaves)
// into <out>/<session>/<run>/d_<game date>.json.gz with extract.mjs, 4 in parallel; a save already done leaves a done_<save> marker
// and is skipped on the next call, so it can run while a batch plays (finished runs only: pass a run filter).
//   node tools/testbed/ledger/wage_response/extract_session.mjs <session dir> [run filter regex]
//   out: $WAGE_EXT, default tools/testbed/_score_work/wage_ext (scratch, gitignored)
// Then: resp.mjs (per-group response of one save's legs), table.mjs (every arm on two saves), macro.mjs (GDP and wages from the
// harvest summaries).
import { readdirSync, existsSync, mkdirSync, renameSync, readFileSync, writeFileSync } from 'node:fs';
import { join, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { gunzipSync } from 'node:zlib';
const run = promisify(execFile);
const [sess, filt] = process.argv.slice(2);
if (!sess) { console.error('usage: extract_session.mjs <session dir> [run filter regex]'); process.exit(1); }
const HERE = fileURLToPath(new URL('.', import.meta.url));
const OUT = process.env.WAGE_EXT || join(HERE, '..', '..', '_score_work', 'wage_ext');
const jobs = [];
for (const r of readdirSync(sess).filter(d => /^run\d{3}_/.test(d) && (!filt || new RegExp(filt).test(d)))) {
  const sd = join(sess, r, 'saves'); if (!existsSync(sd)) continue;
  const od = join(OUT, basename(sess), r); mkdirSync(od, { recursive: true });
  const done = new Set(readdirSync(od).filter(f => f.startsWith('done_')).map(f => f.slice(5)));
  for (const f of readdirSync(sd).filter(f => f.endsWith('.v3'))) if (!done.has(f)) jobs.push([join(sd, f), od, f]);
}
let i = 0, n = 0;
async function worker() {
  while (i < jobs.length) {
    const [src, od, f] = jobs[i++];
    const tmp = join(od, 'tmp_' + f + '.json.gz');
    try {
      await run('node', [join(HERE, 'extract.mjs'), src, tmp], { maxBuffer: 1 << 24 });
      const d = JSON.parse(gunzipSync(readFileSync(tmp))).date;
      renameSync(tmp, join(od, `d_${d}.json.gz`)); writeFileSync(join(od, 'done_' + f), ''); n++;
    } catch (e) { console.error('FAIL', src, e.message.split('\n')[0]); }
  }
}
await Promise.all([worker(), worker(), worker(), worker()]);
console.log(`extracted ${n} of ${jobs.length} -> ${join(OUT, basename(sess))}`);
