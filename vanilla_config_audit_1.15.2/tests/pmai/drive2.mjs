// Every kept save of every run of a session -> PM observations (obs_<label>_<run>_<setup>_<year>.jsonl), melts deleted after use.
//   node drive2.mjs <session> <label> <game dir> [--years 1837,1841,1846]
import { execFileSync } from 'node:child_process';
import { readdirSync, existsSync, unlinkSync, writeFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import zlib from 'node:zlib';
const ROOT = 'C:/claude-code/victoria 3 PM and tech rehaul';
const L = await import('file:///' + encodeURI(ROOT + '/tools/testbed/ledger/lib_sumidx.mjs'));
const HERE = 'C:/Users/User/AppData/Local/Temp/claude/8d67a24e417e0478/3ecec124-8d4f-4df7-b5ec-ace7bd258375/scratchpad/cfgtests/pmai';
const [SESS, LABEL, GAME] = process.argv.slice(2);
const yi = process.argv.indexOf('--years'); const YEARS = yi > 0 ? new Set(process.argv[yi + 1].split(',').map(Number)) : null;
const RAK = ROOT + '/tools/vendor/rakaly/rakaly.exe';
const sd = join(L.SESSIONS, SESS);
for (const rd of readdirSync(sd).filter(x => /^run\d+_/.test(x) && (!process.env.RUNRE || new RegExp(process.env.RUNRE).test(x))).sort()) {
  const dir = join(sd, rd); const idx = L.indexRun(dir);
  for (const [date, sumPath] of Object.entries(idx)) {
    const y = +date.split('.')[0]; if (!/\.1\.1$/.test(date)) continue; if (YEARS && !YEARS.has(y)) continue;
    const out = join(HERE, `obs_${LABEL}_${rd}_${y}.jsonl`); if (existsSync(out)) continue;
    const head = JSON.parse(zlib.gunzipSync(readFileSync(sumPath))).provenance;
    const save = join(dir, 'saves', head.source); if (!existsSync(save)) { console.error('no save', rd, date, head.source); continue; }
    let buf; try { buf = execFileSync(RAK, ['melt', '--format', 'vic3', '--unknown-key', 'stringify', '-c', save], { stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 2 ** 31 - 1 }); } catch (e) { buf = e.stdout; }
    const melt = join(HERE, 'm2.txt'); writeFileSync(melt, buf);
    execFileSync('node', [join(HERE, 'extract_pm_obs.mjs'), melt, sumPath, GAME, out], { stdio: 'inherit' });
    unlinkSync(melt);
  }
}
