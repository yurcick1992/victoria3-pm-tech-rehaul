// WHICH RUNS OF A SESSION MAY BE COUNTED — one implementation, because two analyses of the same
// batch that disagree about n produce two incomparable answers to the same question.
//
// The rule is landmine L17's: a run counts only if it REACHED its own `until` date and carries no
// `abandoned_reason`. The scheduler derives a run's status from the observer's EXIT CODE, and the
// observer exits 0 even when it abandons a run, so `status: ok` in session.json is not evidence.
// Everything needed is in the run's own meta.json and nothing else reads it — hence this.
//
// ⚠ It DISCOVERS the run folders rather than taking a list. A hardcoded list is how canon-n7's
// stopped-at-1853 run007 would silently enter an n=6 baseline, and how a later run that did finish
// would silently be left out of it.
//
// ⚠⚠ A SESSION CAN HOLD MORE THAN ONE ARM, and folding them together is worse than counting a short
// run — it averages two different experiments. `20260813_083557_vanilla-vs-mod-n4` is exactly that:
// four `runNNN_vanilla` folders and two `runNNN_mod` ones. Read whole, its "vanilla" world GDP spread
// comes out £1,181–5,662M, which looks like enormous variance and is actually two arms in one box.
// Hence the `setup` argument: it is the run folder's own suffix (`runNNN_<setup>`), the same name the
// schedule's `setups` block uses. Omit it only for a session you know is single-arm.
//
// Usage:  const { runs, dropped } = usableRuns(SES, SESSION[, setup])
//         runs    -> ['<session>/run001_x', ...]  relative to SES, sorted
//         dropped -> [{ run, reached, until, reason }]  ALWAYS PRINT THIS; a silent exclusion is
//                    indistinguishable from a run that never existed.

import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';

// ⭐⭐ THE VANILLA REFERENCE — ONE definition, so every reader quotes the same n (user-ruled 2026-10-21: "Add the vanilla
//   measurements on everything but wall clock to the dataset, incrementing the previous n … 24 is better"). For EVERY reading
//   except the wall clock: the summer n=16 (20260821_131149) + its two extra runs (20260823_113218) + the six runs of 2026-10-20/21
//   (20261020_121619 runs 1–2 + 20261020_222433 runs 1–4) = 24 vanilla campaigns, one harness family, game 1.13.11 throughout.
//   ⚠ The summer runs carry save summary v8 (no goods_sales, no trade) and seven telemetry tags; a reading that needs a v9+ field or
//   a German / Belgian market gets it from the runs that carry it — say so where the number is quoted.
//   ⚠⚠ THE WALL CLOCK IS NOT POOLED: the same vanilla ran ×1.06–1.08 slower per unit of world in October than in August (FINDINGS
//   F248), so a summer play time is not today's reference. VANILLA_WALL_REF is the most recent same-harness vanilla, an INTERIM
//   reference until the alternating vanilla + canon batch the user planned on 2026-10-21 replaces it.
// ⭐ SINCE 2026-10-26 (the alternating batch read, FINDINGS F249): VANILLA_REF adds that batch's 16 vanilla runs (n=40; the user, 2026-10-24:
//   "on everything but wall clock pull all data for a single config where reasonably full telemetry exists"), and VANILLA_WALL_REF IS that
//   batch's vanilla — the most recent vanilla that alternated with a mod arm. ⚠ Even it is a reading of its own days: the same vanilla ran
//   ×1.06 faster in the batch's second session than in its first (F249 §3), so a mod run's wall clock is reliable only against vanilla runs that
//   alternated with it in the same session; outside one, quote a ratio against this reference as DIRECTIONAL. Sessions holding two arms are
//   read with the setup "vanilla" (every caller passes it).
// ⭐ SINCE 2026-11-08 (the 1.0 canon's alternating batch, 20261030_233342: 48 canon + 16 vanilla): VANILLA_REF adds its 16 vanilla runs (n=56,
//   by the same 2026-10-24 rule; they carry telemetry v15, the downsizing poll included, which F261 measured as costing nothing), and
//   VANILLA_WALL_REF becomes that batch's vanilla. The F249 report and the "since 0.99" page read the n=40 reference: quote which.
//   ⚠ ALL of it is game 1.13.11. From game 1.15 on (mod 1.1) every vanilla reference is re-measured (ON_GAME_UPDATE.md §1 step 2).
// ⭐ SINCE 2026-11-20 (the game 1.15.2 pass, ON_GAME_UPDATE §1 step 10; GAME_UPDATE_1_15_2 W50; FINDINGS F274): the default references are
//   vanilla 1.15.2's own eight centuries (`20261119_210048_g1152-vanilla8`, n=8; runs pool only within one game version). The older ones stay
//   under their game version's name, for re-reading a session on the game it ran on: VANILLA_REF_1_13_11 (n=56, the reference until now) and
//   VANILLA_REF_1_15_1 (n=16: F271's ten, run 22 of 20261109_005943, F272's five; pass the vanilla setup). ⚠ The 1.15.2 batch alternated
//   with no mod arm, so VANILLA_WALL_REF is its own days only: a mod run's wall clock against it is DIRECTIONAL (§3.4).
// ⭐ SINCE 2026-12-08 (the game 1.15.3 pass, ON_GAME_UPDATE §1 step 10; FINDINGS F330; the user: "Switch the reference"): the default
//   references are vanilla 1.15.3's eight centuries (`20261207_120618_g1153-vanilla8`, n=8, save summary v22, the 19-tag yearly market feed).
//   1.15.2's eight stay as VANILLA_REF_1_15_2. F325's and F327's two earlier vanilla 1.15.3 centuries (20261206_130808 run002,
//   20261206_233043 run002, summaries before v22 and the eleven-tag feed) are not in it. Again no mod arm alternated: a mod run's wall clock
//   against VANILLA_WALL_REF is DIRECTIONAL (§3.4).
export const VANILLA_REF_1_13_11 = ['20260821_131149_vanilla-baseline-n16', '20260823_113218_vanilla-baseline-extra-n2',
  '20261020_121619_vanilla-now-n8', '20261020_222433_vanilla-now-n8-rest',
  '20261021_224949_alt-vanilla-canon-n16', '20261023_161802_alt-vanilla-canon-rest20',
  '20261030_233342_alt-canon48-vanilla16'].join(',');
export const VANILLA_WALL_REF_1_13_11 = ['20261030_233342_alt-canon48-vanilla16'].join(',');
export const VANILLA_REF_1_15_1 = ['20261112_113429_g1151-alt-vanilla10-canon10', '20261109_005943_g115-alt-canon24-vanilla24/run022_vanilla',
  '20261116_005659_g1151-alt-pmr15-vanilla5-canon5'].join(',');
export const VANILLA_REF_1_15_2 = ['20261119_210048_g1152-vanilla8'].join(',');
export const VANILLA_WALL_REF_1_15_2 = ['20261119_210048_g1152-vanilla8'].join(',');
export const VANILLA_REF = ['20261207_120618_g1153-vanilla8'].join(',');
export const VANILLA_WALL_REF = ['20261207_120618_g1153-vanilla8'].join(',');

const parseDate = s => String(s || '').split('.').map(Number);
const reached = (got, want) => {
  const a = parseDate(got), b = parseDate(want);
  if (a.length < 3 || b.length < 3 || a.some(isNaN) || b.some(isNaN)) return false;
  for (let i = 0; i < 3; i++) { if (a[i] !== b[i]) return a[i] > b[i]; }
  return true;
};

// ⭐ POOLING TWO SESSIONS OF ONE ARM. `session` may be a COMMA-SEPARATED list, in which case each is
//   walked by the SAME rule and the results concatenate. This exists because a batch is sometimes
//   split across nights — the flat-cost arm ran n=2 and then n=5 at a byte-identical setup, and the
//   two only answer the question TOGETHER.
// ⚠⚠ POOLING IS ONLY LEGITIMATE WHEN THE SETUP IS IDENTICAL. Two sessions built from different
//   configs are two arms, and folding them is the same error the multi-arm guard below refuses —
//   it just cannot be detected from the folder names. The CALLER must have checked; state it in the
//   schedule’s _why, as 20260831_192428 does ("byte-identical setup ... mtime predates that batch").
// ⭐ A GROUP OF RUNS, NOT ONLY OF SESSIONS (2026-10-08, the user: "support random grouping of similar-config runs"): an item of the
//   list may also be ONE run folder, `<session>/runNNN_<setup>`, judged by the same rule — so a report can pool two sessions of one
//   book, or pick runs out of several. `configGroups()` below is the check that the group really is one configuration.
export function usableRunsPooled(sesRoot, sessions, setup = '') {
  const list = String(sessions).split(',').map(s => s.trim()).filter(Boolean);
  const runs = [], dropped = [];
  for (const s of list) {
    if (s.includes('/')) {
      const [ses, d] = s.split('/'); const r = usableRuns(sesRoot, ses, d.replace(/^run\d+_/, ''));
      const hit = r.runs.filter(x => x === `${ses}/${d}`), miss = r.dropped.filter(x => x.run === d);
      if (!hit.length && !miss.length) throw new Error(`no such run: ${s}`);
      runs.push(...hit); dropped.push(...miss); continue;
    }
    const r = usableRuns(sesRoot, s, setup); runs.push(...r.runs); dropped.push(...r.dropped);
  }
  return { runs, dropped };
}

// ⭐ IS A GROUP OF RUNS ONE FAMILY? (user-ruled 2026-10-08: "the hard requirement for the build to be identical is an overkill. It should
//   belong to the same family … shouldn't have different tier or building structure. But lumping together slightly different approaches to
//   ladder coefficients could have merit. And joining together before-fix and after-fix builds on minor bugfixes is definitely OK.")
//   A FAMILY = the same tier / building STRUCTURE: every enabled industry, each rung's key and era, and which rungs are crafts or merged
//   methods — read from the config each run was built from (build_state.json → mod_under_test.built_from_config). Coefficients (A, B, cost,
//   recipes, ai_value), defines and the emitted build may differ inside a family; configFamilies() reports those differences so the report
//   can say them, and the caller STOPS only on more than one family. A run whose config cannot be read is its own family ("unknown").
//   ⚠ The config is read from its path TODAY: if that file was regenerated after the run, its sha256 no longer matches the recorded one and
//   the row says so (`config_changed`) — the structure then comes from the current file, which is usually still right but is not proven.
export function configFamilies(sesRoot, runs) {
  const fams = new Map();
  for (const r of runs) {
    let struct = 'unknown:' + r, cfgSha = '?', build = '?', changed = false, cfgPath = '?';
    try {
      const m = JSON.parse(readFileSync(join(sesRoot, r, 'build_state.json'), 'utf8')).deterministic.mod_under_test;
      cfgSha = m.config_sha256 || '?'; build = `${m.fingerprint?.layout_sha256 || '?'}|${m.fingerprint?.bytes ?? '?'}`; cfgPath = m.built_from_config || '?';
      const raw = readFileSync(cfgPath, 'utf8');
      changed = cfgSha !== '?' && !cfgSha.startsWith(createHash('sha256').update(raw).digest('hex').slice(0, cfgSha.length));
      const cfg = JSON.parse(raw);
      // L55: ALL INDUSTRIES — a family is the book's whole structure, the tiered deposits included
      struct = JSON.stringify((cfg.industries || []).filter(i => !i.disabled).map(i => [i.id, (i.tiers || []).map(t => [t.key, t.era, t.method_of || null, !!t.craft])])
        .sort((a, b) => (a[0] < b[0] ? -1 : 1)));
    } catch {}
    const key = createHash('sha256').update(struct).digest('hex').slice(0, 12);
    if (!fams.has(key)) fams.set(key, { family: key, runs: [], configs: new Map(), builds: new Set(), changed: [] });
    const f = fams.get(key); f.runs.push(r); f.builds.add(build);
    if (!f.configs.has(cfgSha)) f.configs.set(cfgSha, { sha: cfgSha, path: cfgPath, runs: 0 }); f.configs.get(cfgSha).runs++;
    if (changed) f.changed.push(r);
  }
  return [...fams.values()].map(f => ({ ...f, configs: [...f.configs.values()], builds: [...f.builds] }));
}

// the stricter, older test: one group per (config sha256, emitted build) — kept as a reading (a family with more than one group pools
// coefficient variants or bugfix rebuilds, which is allowed and should be stated)
export function configGroups(sesRoot, runs) {
  const groups = new Map();
  for (const r of runs) {
    let key = 'unknown:' + r;
    try {
      const m = JSON.parse(readFileSync(join(sesRoot, r, 'build_state.json'), 'utf8')).deterministic.mod_under_test;
      key = `${m.config_sha256 || '?'}|${m.fingerprint?.layout_sha256 || '?'}|${m.fingerprint?.bytes ?? '?'}`;
    } catch {}
    if (!groups.has(key)) groups.set(key, []); groups.get(key).push(r);
  }
  return [...groups].map(([key, rs]) => ({ key, runs: rs }));
}

// ⭐ WHAT KIND OF RUN IS THIS? (2026-11-17, the same-book rule: BALANCE_FRAMEWORK §10.118, landmine L54.) The scheduler's gate
//   (tools/testbed/lib_same_book.ps1) classes every run and the observer records it in the run's build_state.json as
//   `deterministic.run_kind`: 'full' | 'checkpoint' | 'probe:syntax' | 'probe:performance' | 'continuation' | 'short'
//   (short = stops before the full span on an arm that builds no book of ours). Returns that string, or null for a run that
//   recorded none: every run before 2026-11-17, and a hand run of the observer. `run` is the run folder relative to sesRoot
//   ('<session>/runNNN_<setup>').
//   ⚠ A PROBE IS NEVER ECONOMY DATA: it may be built from any book, deliberately worsened ones included, so usableRuns() below
//   drops every 'probe:*' run and says so. Nothing else about a run's kind changes whether it counts.
export function runKind(sesRoot, run) {
  try {
    const k = JSON.parse(readFileSync(join(sesRoot, run, 'build_state.json'), 'utf8').replace(/^﻿/, '')).deterministic?.run_kind;
    return typeof k === 'string' && k ? k : null;
  } catch { return null; }
}
export const isProbeKind = k => typeof k === 'string' && k.startsWith('probe');

export function usableRuns(sesRoot, session, setup = '') {
  if (String(session).includes(',') || String(session).includes('/')) return usableRunsPooled(sesRoot, session, setup);
  const root = join(sesRoot, session);
  if (!existsSync(root)) throw new Error(`no such session: ${root}`);
  const all = readdirSync(root).filter(x => /^run\d+_/.test(x)).sort();
  const setups = [...new Set(all.map(d => d.replace(/^run\d+_/, '')))];
  if (!setup && setups.length > 1)
    throw new Error(`${session} holds ${setups.length} arms (${setups.join(', ')}) — pass a setup name; `
      + `folding two arms into one n averages two different experiments`);
  if (setup && !setups.includes(setup))
    throw new Error(`${session} has no arm '${setup}' — it holds: ${setups.join(', ')}`);
  const runs = [], dropped = [];
  for (const d of all) {
    if (setup && d.replace(/^run\d+_/, '') !== setup) continue;
    const rel = `${session}/${d}`;
    // L54: a probe run is dropped whatever else is true of it (it can be complete, with summaries, and still not be the book)
    const kind = runKind(sesRoot, rel);
    if (isProbeKind(kind)) {
      dropped.push({ run: d, reached: '-', until: '-', reason: `a probe run (${kind}) - never economy data (the same-book rule, L54)` });
      continue;
    }
    if (!existsSync(join(root, d, 'save_summaries'))) {
      dropped.push({ run: d, reached: '-', until: '-', reason: 'no save_summaries' });
      continue;
    }
    let m = {};
    try { m = JSON.parse(readFileSync(join(root, d, 'meta.json'), 'utf8')); }
    catch { dropped.push({ run: d, reached: '-', until: '-', reason: 'no readable meta.json' }); continue; }
    const why = m.abandoned_reason || '';
    if (why) { dropped.push({ run: d, reached: m.reached_ingame_date, until: m.until_date, reason: why }); continue; }
    if (!reached(m.reached_ingame_date, m.until_date)) {
      dropped.push({ run: d, reached: m.reached_ingame_date, until: m.until_date, reason: 'short of its until date (L17)' });
      continue;
    }
    // L34 (2026-09-17): a run that 'reached' its until date with NO CAMPAIGN behind it - a crash before the first autosave, the
    // restart launched with -continuelastsave, the machine's newest save (another run's endpoint) loaded AT the target, 169 s, 'complete'.
    // A century run carries >= 15 yearly-or-five-yearly summaries; a foreign landing carries one or two.
    const span = (parseDate(m.until_date)[0] || 0) - 1836;
    const sums = readdirSync(join(root, d, 'save_summaries')).filter(f => f.endsWith('.json.gz') && !f.includes('.partial.')).length;
    if (span >= 5 && sums <= 2) {
      dropped.push({ run: d, reached: m.reached_ingame_date, until: m.until_date, reason: `reached its until date in ${Math.round(+m.wall_seconds || 0)} s with ${sums} summary(ies) - a resume loaded a FOREIGN save at the target (L34)` });
      continue;
    }
    runs.push(rel);
  }
  return { runs, dropped };
}

export function reportDropped(dropped) {
  if (!dropped.length) return;
  console.log(`\n⚠ ${dropped.length} run(s) EXCLUDED from n (landmine L17; a probe run: L54):`);
  for (const d of dropped) console.log(`    ${d.run}  reached ${d.reached} of ${d.until}  — ${d.reason}`);
}
