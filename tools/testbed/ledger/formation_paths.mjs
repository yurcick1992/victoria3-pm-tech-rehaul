// formation_paths.mjs — CAN A RUN'S SAVE SUMMARIES SEE MOVING FORMATIONS AT ALL? (landmine L52, FINDINGS F270)
//
//   node tools/testbed/ledger/formation_paths.mjs --check <session dir|stamp> [--every 5] [--min 20]   (post-run; exit 1 on a blind run)
//   node tools/testbed/ledger/formation_paths.mjs --selftest                                           (pre-batch; exit 1 on a breach)
//
// ⭐ WHAT BROKE. Game 1.15 re-tokenised the keys of a formation's travel-path moves. rakaly melts them with its older token table as
// `slava_token_25775` (1.13's `to_node`) and `__unknown_0xd04` (`distance`), and save_state_summary.mjs counted a move by `to_node=`:
// every 1.15 summary up to SAVE_SUMMARY_VERSION 22 reads 0 moving formations and 0 moves, against 15–19 moving formations a save on
// 1.13.11, with no warning (the formations themselves still parse, so the writer's whole-section warning stays quiet). wall_clusters.mjs
// then printed "no listed bug observed" from a channel that could not see the fleet path loop. v23 counts a move by structure.
//
// --check: in each run with at least --min summaries, every --every-th summary and the newest are read; a run in which every sampled
//   summary holds formations but none moving FAILS — no real century keeps every army and fleet still at every autosave. Pre-v23
//   summaries of a 1.15 game fail too, correctly: they cannot be repaired (the saves are reaped), and their fleet-path fields are blind.
// --selftest: a synthetic melt with one 1.15-shaped moving formation (two moves, re-tokenised keys) and one still formation goes through
//   the REAL writer, which must count 1 moving formation, 2 moves and the path's length — a regression is caught before a batch.

import { readFileSync, readdirSync, existsSync, writeFileSync, mkdtempSync, rmSync, statSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { join, dirname, resolve, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';

const HERE = dirname(fileURLToPath(import.meta.url));
const SES = resolve(HERE, '..', 'sessions');
const WRITER = resolve(HERE, '..', 'save_state_summary.mjs');
const argv = process.argv.slice(2);
const argOf = (k, d) => { const i = argv.indexOf(k); return i >= 0 && argv[i + 1] !== undefined ? argv[i + 1] : d; };
const load = p => { const b = readFileSync(p); return JSON.parse((p.endsWith('.gz') ? gunzipSync(b) : b).toString('utf8')); };

function selftest() {
  const move = (a, b, node, d) => ['\t\t\t\t\t\t{', '\t\t\t\t\t\t\tfrom={', `\t\t\t\t\t\t\t\t${a}`, '\t\t\t\t\t\t\t}', '\t\t\t\t\t\t\tto={', `\t\t\t\t\t\t\t\t${b}`,
    '\t\t\t\t\t\t\t}', '\t\t\t\t\t\t\tfrom_province=8', `\t\t\t\t\t\t\tslava_token_25775=${node}`, `\t\t\t\t\t\t\t__unknown_0xd04=${d}`, `\t\t\t\t\t\t\tcost=${d}`, '\t\t\t\t\t\t}'];
  const melt = [
    'date=1900.1.1',
    'country_manager={', '\tdatabase={', '\t\t1={', '\t\t\tdefinition="AAA"', '\t\t\tis_main_tag=yes', '\t\t}', '\t}', '}',
    'military_formation_manager={', '\tdatabase={',
    // a moving fleet, laid out as a game 1.15.3 melt (vanilla 1936 save of 20261207_120618 run 1)
    '\t\t50={', '\t\t\tcountry=1', '\t\t\ttype=fleet',
    '\t\t\ttravel_progress={', '\t\t\t\tpath={', '\t\t\t\t\tstart_position={', '\t\t\t\t\t\t4783 2246', '\t\t\t\t\t}',
    '\t\t\t\t\ttarget_position={', '\t\t\t\t\t\t4771 2316', '\t\t\t\t\t}', '\t\t\t\t\tmoves={',
    ...move('4783 2246', '4782 2247', 35979, 1.41421), ...move('4782 2247', '4771 2316', 35978, 71.36206),
    '\t\t\t\t\t}', '\t\t\t\t\tcost=73.05911', '\t\t\t\t\t__unknown_0xd04=72.77627', '\t\t\t\t}',
    '\t\t\t\tcurrent_move=0', '\t\t\t\ttotal_distance_progress=31', '\t\t\t}', '\t\t}',
    // a still army
    '\t\t51={', '\t\t\tcountry=1', '\t\t\ttype=army', '\t\t}',
    '\t}', '}', ''].join('\n');
  const tmp = mkdtempSync(join(tmpdir(), 'l52-'));
  try {
    const src = join(tmp, 'selftest_melt.txt'), out = join(tmp, 'selftest.json');
    writeFileSync(src, melt);
    const p = spawnSync(process.execPath, [WRITER, src, '--out', out], { encoding: 'utf8' });
    if (p.status !== 0) { console.log(`L52 FAIL: the summary writer threw on the self-test melt: ${(p.stderr || '').trim().slice(-400)}`); return 1; }
    const f = JSON.parse(readFileSync(out, 'utf8')).world?.formations || {}, why = [];
    if (f.formations !== 2) why.push(`formations ${f.formations} (expected 2)`);
    if (f.moving !== 1) why.push(`moving ${f.moving} (expected 1)`);
    if (f.moves !== 2) why.push(`moves ${f.moves} (expected 2)`);
    if (!(Math.abs((f.dist || 0) - 72.78) < 1)) why.push(`dist ${f.dist} (expected ~73, the path's own __unknown_0xd04)`);
    if (why.length) { console.log(`L52 FAIL: save_state_summary.mjs does not read a game 1.15 travel path: ${why.join('; ')}`); return 1; }
    console.log('L52 PASS: save_state_summary.mjs reads a game 1.15 travel path (1 moving formation, 2 moves, its length) from re-tokenised keys');
    return 0;
  } finally { rmSync(tmp, { recursive: true, force: true }); }
}

function check(arg) {
  const every = +argOf('--every', 5), min = +argOf('--min', 20);
  const dir = existsSync(arg) ? resolve(arg) : join(SES, arg);
  if (!existsSync(dir)) { console.log(`L52 FAIL: no such session: ${arg}`); return 1; }
  const runs = readdirSync(dir).filter(r => /^run\d+_/.test(r) && existsSync(join(dir, r, 'save_summaries'))).sort();
  const blind = [], seen = [], short = [];
  for (const r of runs) {
    const sd = join(dir, r, 'save_summaries');
    const files = readdirSync(sd).filter(f => /\.json(\.gz)?$/.test(f)).sort();
    if (files.length < min) { short.push(`${r} (${files.length})`); continue; }
    const pick = files.filter((_, i) => i % every === 0); if (pick[pick.length - 1] !== files[files.length - 1]) pick.push(files[files.length - 1]);
    let withF = 0, moving = 0, read = 0; const vers = new Set(), games = new Set();
    for (const f of pick) {
      let j; try { j = load(join(sd, f)); } catch { continue; }
      read++; vers.add(j.save_summary_version); if (j.provenance?.game_version || j.game_version) games.add(j.provenance?.game_version || j.game_version);
      const w = j.world?.formations; if (!w) continue;
      if (w.formations > 0) withF++;
      moving += w.moving || 0;
    }
    const tag = `${r}: ${read} of ${files.length} summaries read (v${[...vers].sort().join('/')}${games.size ? ', game ' + [...games].join('/') : ''})`;
    if (withF > 0 && moving === 0) blind.push(`${tag}, formations in ${withF}, moving formations in none`);
    else seen.push(`${tag}, ${moving} moving formation(s) over the sample`);
  }
  if (blind.length) {
    console.log(`L52 FAIL: ${blind.length} of ${blind.length + seen.length} run(s) read no moving formation in any sampled summary — a re-tokenised save field read as nothing:\n  ` +
      blind.join('\n  ') + '\n  FIX: count the field by structure, or map the new token (save_state_summary.mjs, the formations block); pre-v23 summaries of a game 1.15 run cannot be repaired.');
    return 1;
  }
  console.log(`L52 PASS: every run of ${basename(dir)} with ${min}+ summaries sees moving formations (${seen.length} run(s)` + (short.length ? `; too short to judge: ${short.join(', ')}` : '') + ')');
  return 0;
}

if (argv.includes('--selftest')) process.exit(selftest());
if (argv.includes('--check')) process.exit(check(argOf('--check', '')));
console.error('usage: --check <session dir|stamp> [--every 5] [--min 20] | --selftest'); process.exit(2);
