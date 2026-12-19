# TESTBED OPERATIONS — how a measurement batch is planned, launched, watched, judged and recorded

This is the procedure. It does not repeat what other documents own:

| topic | lives in |
|---|---|
| engine behaviour of headless runs: launch arguments, `content_load.json`, the log ring and its mirror, the per-run token, crash detection by minidump, `-continuelastsave`, autosave enums, the per-decade timing curves | MODDING_NOTES → *Automated headless runs (the testbed)* |
| every guardrail where nothing fails (IDs L1–L54), its story and its detector | TESTBED_LANDMINES.md |
| what telemetry and the save summaries can log; the wall-clock data sources | TESTBED_METRICS.md (§7⅜ wall clock, §7½ the save harvest) |
| what each tool is and how it is invoked | REPO_GUIDE.md (tools are referred to here by path only) |
| how a config is judged (aim / soft / hard, the loss, the consensus) | BALANCE_FRAMEWORK §10.83 and CLAUDE.md §3.2 |
| the words (arm, setup, run, session, batch, usable, intact, consensus, the 2+1 rule) | GLOSSARY.md §4, §7 |
| results | FINDINGS.md (F-numbers); per-session status in `tools/testbed/SESSION_VERDICTS.md` |

The batch machine is Windows; paths and commands below are written as they are typed there. Commands are run from the repo root.

---

## 0. The two modes of testing

Every batch belongs to one of two modes, and the mode decides most of what follows: the schedule's shape, whether runs alternate, the stop
rule, the reports and what a result decides. Name the mode in the go-ahead request (§1.1) and in the schedule's `_why`.

| | **Iterative mode** — the config search | **Fixed-setup mode** — the measurement batch |
|---|---|---|
| **the question** | which of several books is better on the register; where a lever moves things | what one book (usually the canon) does against vanilla, in full |
| **the arms** | one config per schedule; the next config is proposed only after this one is read and the user confirms it | fixed in advance, usually the canon and vanilla + telemetry |
| **n and span** | the 2+1 test: two full runs, a third only on divergence (§6.2) | set in advance (n=16, n=48, 10 vs 10 …); full runs; every run plays |
| **alternation** | never: one config's runs back to back, decided between schedules (§6.1) | the arms alternate run by run, so the wall clock is read against vanilla of the same days (§7.3) |
| **the stop** | one run past the register's barrier ends the config; the stop watcher (§3.3, §6.3) | none: no stop watcher, no deadline unless the user sets one |
| **reports** | after each config: the register (`criteria.mjs`) and its loss, beside the incumbent; the alignment check | the two first-run reports (first vanilla, first mod), smoke checks, then the ledger at full n (§8) |
| **what decides** | the register's reading, directional (CLAUDE.md §2.9), plus the user's judgement; a winner may be canonised | nothing is chosen: the batch is the record of what the book does (FINDINGS, the ledger) |
| **used** | 2026-09 to 2026-10-16 (the last configs: F234, F239) | since 2026-10-21 (F249, F264, F268, F269, the 10 vs 10 of 2026-11-12) |

**Choosing between two exclusive designs** belongs to the iterative mode. When a design question has two mutually exclusive answers,
build both as books rather than choosing by argument, and record the loser's numbers where the ruling lives (BALANCE_FRAMEWORK, FINDINGS),
so it is never re-tried blind. First look for something cheaper that decides it: a checkpoint leg of a few in-game decades on each book
itself (§2.3: a short run's economy reading is legal only as the first leg of a full run on that same book), a recipe model on realised
prices (§2.7 of CLAUDE.md), or a pooled reading over a lever axis from runs that already exist (CLAUDE.md §2.9). Only when nothing cheaper
decides does each book go through its own 2+1. (The rule dates from August 2026, when an "arm" was a solver variant scored in minutes; a
2+1 now costs 2–3 centuries of ~3 h each, which is why the cheaper discriminators come first.) A fixed-setup batch is not the place for such
a choice: a third arm in an alternating batch costs a third more machine time and answers a design question the iterative mode answers better.

A batch that changes mode halfway (a 2+1 config that turns into a long measurement, a measurement batch asked to pick a winner) is
re-stated as the new mode before the next run, with the user's go-ahead.

---

## 1. Before a batch

### 1.1 What must be agreed before anything launches

A request to "run X" is not a specification. Before a launch, state back and get agreement on:

1. **The arm(s)** — `{kind: control}` (vanilla + telemetry, nothing else), `{kind: overlay, config: …}` (vanilla + telemetry + one
   declared overlay; not a control), `{kind: config, config: <path>}` (a full modded build, and which book), or
   `{kind: external, mod: <path>}` (someone else's mod + telemetry; which mod, which version, which frozen copy). §2.2 defines them.
2. **The base book** a new config branches from. A lever change ("try C 1.8 and cost1 1.2") names what moves, not what it moves
   from. Say explicitly whether it branches from the canon or from the latest hypothesis under test, and which of each one's levers
   carry over. (Ruled 2026-10-14 after a 3 × 1836→1936 batch was built on the canon while the latest hypothesis was meant — F234.)
3. **The mode** (§0: iterative, a 2+1 test of one config, §6.2; or fixed-setup, a predetermined batch), **the span** (start and
   `until`) and **n**.
4. **The metrics** (the telemetry spec) and the dump dates.
5. **What is compared against what** — which reference (§6.4) and which reading decides.

If any of these is unstated, ask. Do not infer it from what the previous batch used.

**Which arm answers which question.** A probe asking how the *engine* behaves (does this trigger mean what its name says, does this
on_action merge or replace, does the AI re-pick a strategy) belongs on vanilla + telemetry: on the mod, our own content is a confound
on the mechanism under test, and a null result cannot be told apart from our content suppressing it. A probe asking how *our economy*
behaves belongs on the config. Decide which question is being asked before choosing the arm.

**The same-book rule** (the user, 2026-11-17, BALANCE_FRAMEWORK §10.118; §2.3): a short run that reads the economy of a book is the
first leg of a full run on that exact book, declared `"checkpoint": true`, never a run on a book of its own. The word "probe" has a
strict meaning in a schedule since that ruling: `"probe": "syntax"` or `"probe": "performance"`, a run that may use any book and is
never economy data. State which of the three forms each run is (full span, checkpoint leg, probe) when stating the span.

**Write it down where it survives.** The schedule's `_why` / `_comparison` (and, for config iterations, a `_register` block with the
predictions in the register's own terms) states the arm, the base, the hypothesis and the prediction **before** the run — that is
what turns a surprise into a finding instead of a correction (CLAUDE.md §2.8: no ceteris-paribus extrapolation). Every finding the batch
produces names its arm as well as its session; a finding that names only its session is uninterpretable later.

### 1.2 The go-ahead

- **Never launch a game run without the user's explicit go-ahead.** Only start the scheduler (or the game by any means) when the
  user asked for the run or approved the one proposed. Permission for one batch is not permission for the next, including a rerun
  of the same thing.
- **Ask for the whole batch in one request, branches included.** If the outcome may fork ("if this reads badly we'll want the same
  batch at 130"), ask for both halves together. The usual pattern is a batch left running overnight while the user is unreachable;
  one night beats two nights with an idle day between them.
- **Quote the cost as `<count> × <span>` with a time**, e.g. "three 1836→1936 runs, ~10 h". When the user has already named count
  and span, just confirm what is about to run.

**An allotted window is a standing go-ahead** (ruled 2026-08-14). When the user grants an explicit window for long work
("until Friday evening", "overnight", "the next N hours"), probes and short tests inside it need no further asking: if a blocker is
missing data, or a measurement would close a question, run the measurement instead of handing back a half-answer.

- No wording shortens a window below **12 hours from the last reply**; it ends when the time runs out or the user explicitly
  says to stop or do something else.
- A status request, a request for analysis of data already collected, or a question about earlier results is **not** a break.
- Do not **start** a long test with under **3 hours** of the window left without explicit permission.
- Autonomy is about not asking, not about recording less: a probe in a window still states arm, span and metrics in its schedule
  and still gets a `VERDICT.md` (§8.3).

### 1.3 Sizing a batch

Do not size a century at the opening rate (~1 in-game year per real minute): the game slows as the economy grows, to ~0.44
in-game years per minute in the 1930s, so the opening rate under-states a century by about a third. The per-decade curves and the
cumulative budget table are in MODDING_NOTES → *Automated headless runs*; regenerate them with
`node tools/testbed/run_timing.mjs <sessionDir>`.

Current magnitudes for a full 1836→1936 century: vanilla ~165 min (the summer n=16 main median) and 178.5 min on the October n=6
(F248); recent books 170–195 min (F222, F247). Budget **~3–3.5 h per century run** including load, harvest and the occasional
crash-resume. `timeout_minutes` in use is 330–420; the margin is for a crash-resume, not for the curve. A five-year probe is
~6–8 min.

---

## 2. Arms, schedules and builds

### 2.1 The only entry point: `tools/testbed/run_schedule.ps1`

All measurement goes through `run_schedule.ps1 -Schedule <spec.json>`. It owns *schedule JSON → build each run's mod via
`build.ps1` → run it → harvest*. Never invoke the builder directly to produce test data — that bypasses the record of what was
built and why (`build.ps1 -DryRun` to check that a config lints is fine; it produces no measurements). A hand invocation of
`tools/testbed/run_observer.ps1` is a diagnostic only (e.g. the post-patch smoke test in ON_GAME_UPDATE): it has no build step and
runs a mod someone already built —
`powershell -ExecutionPolicy Bypass -File tools\testbed\run_observer.ps1 -Runs 1 -DumpDates 1836.3.1 -UntilDate 1836.4.1`, with
`-ModPath <dir>` to run an alternate build (`build.ps1 -SaveTo <name>`) without deploying it, and `-Label` / `-Notes <json>` /
`-BuildConfig` to fill `build_state.json`. Under the scheduler it is always `-Runs 1 -FlatOut` with the scheduler's `-Stamp`, so a
run has one identity across its folder, `build_state.json` and its telemetry token.

- **Schedules** live in `tools/testbed/schedules/`; results in `tools/testbed/sessions/<stamp>_<label>/` — the one results root.
  The schedule JSON is copied verbatim into the session folder.
- **The `runs` list is explicit and ordered**; each run carries its index. `-WhatIf` prints the plan, the builds it implies and a
  time estimate, and launches nothing.
- **`defaults`** may carry `tags`, `metrics`, `autosave_interval`, `timeout_minutes`, `dump_dates`, `game_args`, `no_dlc`, `frozen_minutes`
  (L41: minutes of an unmoving in-game date before the observer stops the game and resumes the run; default 15, 0 disables), `probe`
  (§2.3) and the wage / breakdown / wide / origin telemetry keys; any other key (not prefixed `_`, which marks a comment) is refused
  with its name (L16). A run's `dump_dates` default to 1 January of the year before `until`; each dump date must be the 1st of a month.
- **Setup shape is validated up front**, before the first run, so a malformed setup used only by the last run of an overnight
  schedule fails at launch, not hours in.
- **The mod is rebuilt for every run, never cached.** Builds are deterministic (same config + same vanilla ⇒ same output; the only
  nondeterminism is the build time stamped into the mod `name`, which any "did this rebuild change?" check must exclude). Each
  `mod_sched_<setup>/` is deleted when the schedule ends (`-KeepMods` keeps them). `{kind: recipe}` (ordered solver steps) is
  deliberately not implemented: author a config file and reference it.
- **Name the arm by its book's debug version** (`config/mod_config.1.2.d2.json`, label `1.2.d2-…`; BALANCE_FRAMEWORK §10.134), in the schedule, the
  session label, the verdict and the finding. A book without a number is named as before; the user decides the number.
- **An alternate config needs its paired tree twin** `config/tech_tree_options.<suffix>.json`, or the build dies half-way (L20,
  checked per setup before the estimate prints).
- **Extra game arguments**: schedule key `game_args` → `run_observer -ExtraGameArgs`. `-script_profiling` crashes a headless game.
- **A run without DLC** (2026-10-26): schedule key `no_dlc: true` (run or defaults) → `run_observer -DisableAllDlc`; every installed DLC is
  written into `content_load.json`'s `disabledDLC`, and meta.json's `no_dlc_verified` says whether the game mounted none. `-WhatIf` marks such
  runs "NO DLC". The schedule for the release's no-DLC load test is `schedules/no_dlc_load_test.json`.
- **Continuing a kept save**: run-level `continue_save` / `continue_expect_after` / `prior_wall_seconds` / `parent` (required: the
  run whose save it is, so the scheduler can verify the continuation builds that run's book, §2.3); join the two halves into whole
  campaigns with `tools/testbed/stitch_session.mjs` before reading them (REPO_GUIDE has both).
- **A defines-probe continuation** (2026-11-26, BALANCE_FRAMEWORK §10.118.1): run key `"defines_probe": true` beside `continue_save` /
  `parent`: a CONTROL run's kept save played on under a `pm_ai_defines` overlay without a grant. In place of the book and commit checks
  the gate checks the parent's control arm, game version and recorded file count, and after the build that the mod is exactly the
  metadata, the telemetry instrument and `common/defines/zzz_v3tb_probe_pm_ai.txt` (only `PRODUCTION_METHOD_*` defines; with the
  overlay's `"wide_defines": true`, §10.118.4, any vanilla NAI define and `game_defines` of `00_defines.txt`'s namespaces, one block per
  namespace, every key checked against vanilla's files by `probe_overlay.mjs`). An engine
  probe, never economy data.
- **The same-book gate** (§2.3) runs at plan time, before preflight and the estimate, and under `-WhatIf`: a run on a book that
  stops before the full span is refused unless it is a probe or a checkpoint leg.

### 2.2 The three arms

Telemetry belongs to the **builder**, not the harness: `tools/telemetry_lib.ps1` is the single generator of testbed logging script,
dot-sourced by `build.ps1`, which emits `common/on_actions/zzz_v3tb_telemetry.txt` into whatever mod it builds (flags `-Telemetry
<spec.json>`, `-TelemetryOn`, `-TelemetryToken <tok>`). One generator is what makes arms comparable: control and modded builds emit
byte-identical telemetry apart from the build stamp. There is no fallback generator in the harness and there must never be one (the
old one had drifted and logged fewer columns); the observer refuses to launch a mod that carries no telemetry rather than spend the
game time harvesting nothing. There is no `-NoMod`: the control arm is a real mod, so every arm loads a mod and instruments
identically. The one exception is the **release-build check** below the table, which is not a measurement arm.

| arm | schedule | built by | carries | guard |
|---|---|---|---|---|
| **control** | `{kind: control}` | `build.ps1 -ControlOnly` (needs `-SaveTo` or `-DryRun`, never writes `mod/`) | metadata + telemetry, nothing else | throws if handed a config with content, and the scheduler throws on `{kind: control}` with any `config`; L7 checks the emitted mod |
| **overlay** | `{kind: overlay, config: X}` | `build.ps1 -Overlay -Config X` | vanilla + telemetry + one declared overlay: the pop-need weight rescaling (`pop_need_weight_mult`), or one engine-probe kind (`probe_overlay.kind`: `tech_ai_weights`, `global_tech_gate`, `resource_hooks`; 2026-11-20; `pm_ai_defines`, 2026-11-26; `charter_refresh`, 2026-12-13) | throws if the config produces no overlay; own mod id `com.yurcick.v3_testbed_overlay`; a second overlay kind must be named and allow-listed |
| **config** | `{kind: config, config: X}` | `build.ps1 -SaveTo …` | the full mod built from book X | the build's linters and preflight |
| **external** | `{kind: external, mod: P}` (optional `layout_sha256`) | `build.ps1 -ControlOnly` (the control arm's build) + the observer's `-ExtraModPaths P` | a third-party mod as published, loaded first, + metadata and telemetry of ours, nothing else | the scheduler throws on a `config`, on a folder with no `.metadata\metadata.json`, on a path under `steamapps\workshop`, on a pinned fingerprint that does not match, and before any run whose folder changed since the schedule started; the observer throws unless the built mod reads as a clean control |

**The third-party arm** (`{kind: external}`, 2026-11-15; first use: Salty's Production Method Rework 0.4.0 against vanilla and the canon,
`schedules/g1151_alt_pmr15_vanilla5_canon5.json`) measures another author's mod with our instrument. Its rules:
- **A frozen copy, never the Workshop folder.** Steam can update a subscribed mod while a batch plays, which splits the arm the way an
  edit to an emitter does (L10). Copy the folder to `C:\claude-code\<mod>_<version>` and name that; the scheduler fingerprints it
  (every file's relative path and size) when the schedule starts and again before each of its runs.
- **What is recorded.** `build_state.json`: `arm: external+<mod id>` and `external_mods` (path, the mod's own metadata, fingerprint);
  `meta.json`: `external_mods` and `external_mods_listed`, the paths the game's own mod list in `debug.log` named. A path missing from
  the second list means the run played without that mod (the observer logs a WARN); the smoke check reads it.
- **It is not a control and not a book of ours.** No register line is ruled for it: read it with `ledger/arm_compare.mjs`, which
  prints quantities side by side without aims. The tier readings (T0–T3, old rungs, misplaced capital by tier) do not apply.
- **Its error noise is its own.** A third-party mod logs its own error classes at start-up; take the baseline from a short probe
  of that arm (`schedules/g1151_pmr_probe_1846.json`) before reading a century's smoke checks against vanilla's catalogue.
- **Play time** compares only inside the session the arms alternated in (§7), like every other wall clock.

**The engine-probe overlays** (2026-11-20, the pre-1.2 probes 2-4). An overlay config may carry `probe_overlay: { kind, ... }` in place of
`pop_need_weight_mult` (never both): `tech_ai_weights` (vanilla's three technology files, a `multiply` appended to named technologies' ai_weight,
or a round-robin `design` over whole tech eras), `global_tech_gate` (named methods' `unlocking_technologies` turned into
`unlocking_global_technologies`), `resource_hooks` (a dated script that forces discoveries, depletions and potential changes and logs
`PROBE_RH|…` lines, plus one state-region file), `pm_ai_defines` (2026-11-26: an NAI override of the AI's `PRODUCTION_METHOD_*` scoring
defines, plus an optional game-start grant of whole tech eras of one technology file to every country, `PROBE_PMAI|GRANT|…`; one define the
engine's hidden range refuses shows in `error.log`, L33; optional per-method AI values, and since 2026-11-29 `force_subsidies`: a monthly
country pulse setting every building of the named types subsidised when it is not, `PROBE_SUBS|ON|…` — since game 1.15.1 no define or
strategy value makes the AI subsidise a profitable building, so how much of the time the buildings stay subsidised is read from the save
summaries' `subsidised` counts, never assumed), `charter_refresh` (2026-12-13: a `possible` on vanilla's industry charter that fails while the company's owner carries a variable, set on every country for a dated window, `PROBE_CHARTER|BLOCK_ON/OFF`; whether the engine removes an existing charter and the AI re-grants is read from kept saves, nothing in script can see a charter). The content is written by `tools/testbed/probe_overlay.mjs`, which throws on anything it
cannot do exactly; `build.ps1` declares each kind's paths in `$ARM_PARTS` like the other parts, so a stray file still fails the build.
The configs are in `tools/testbed/overlays/`, outside the paths a continuation compares. Each is an engine probe on vanilla: never a
control, never a book of ours, never economy data.

**The release-build check** (`{kind: release, config: X}`, X defaulting to `config/mod_config.json`; 2026-10-29) runs the PLAYER build
(`build.ps1 -Release -SaveTo …`, which refuses telemetry) through the observer with `-NoTelemetry`, the one waiver of the refusal above
(the observer throws if the mod it is handed carries telemetry after all). It answers "does what ships load, crash or stall over a
century", nothing else: no `markets.tsv`, so no PI/PP, red flags or anything else read from telemetry; the yearly save summaries, the
tick lines (wall clock, the L41 freeze watch), the crash resumes and the run's own error window still come out. `meta.json` records
`telemetry: false`; the arm reads `config` in `build_state.json` (the release build carries the real mod's id), so a release run is
told apart by its setup kind (`save_provenance.json` `arm_kind: release`) and never pooled with the measurement arms. It builds a
book, so the same-book gate applies to it as to a config arm (§2.3): a short load check is `"probe": "syntax"`.

**The control rule is absolute: the only thing a control may vary is its telemetry.** Not one gameplay file, not one field. An arm
that needs any gameplay change is an overlay or a config and must not be built by, named after or reported as a control.

**The control and overlay arms' content is declared, so their purity is structural** (since 2026-10-28). In `build.ps1`'s early branch,
`$ARM_PARTS` names each content part (`telemetry`, `pop_needs`) with its writer and every path it may produce, and `$ARMS` names the parts
each arm opts into (control: `telemetry`; overlay: `telemetry` + `pop_needs`). The branch runs exactly those parts, then fails the build if
any file outside `.metadata/` belongs to none of them. A new overlay kind is a new part plus the arm's opt-in. Proven 2026-10-28: a stray
write added to the telemetry part failed the control build by name. Before this the purity rested on the branch being a straight line
that exits before the content emitters run; L7 still checks the emitted control on top.

**The arm is recorded off the built mod.** Each run's `build_state.json` carries `deterministic.arm` (`control` / `overlay+<what>`
/ `config`), `deviates_from_vanilla` (every gameplay directory the built mod carries), `built_from_config` and `config_sha256`, and
since 2026-11-17 (§2.3) `run_kind` and `full_until`, the tree twin (`built_from_tree`, `tree_sha256`), the book's own layout
(`fingerprint.content_layout_sha256`, every file but the instrument) and whether the build's inputs were uncommitted
(`repo.build_paths_dirty`, beside the whole-repo `dirty`), plus
the git state, game version, harness arguments and the harness script's hash, plus the free-text `agentic` block (a stopgap for
hand-driven experiments; anything moved into `deterministic` must be machine-read, never described). Sessions before 2026-08-06 record
`control+pop_needs` for what is now `overlay+pop_needs`; read it as overlay and do not back-fill it (a session artifact is a
historical record, not a cache).

**The red-flag feed is on for every run** (ruled 2026-10-03, BALANCE_FRAMEWORK §10.94): the scheduler adds `market_goods_wide` on
1 July of every year on the eleven telemetry tags, merged with the schedule's own spec. `-NoRedFlagFeed` only for a re-run whose
telemetry must match an old batch byte for byte. **The downsize feed is on for every telemetry run** (user, 2026-10-30): the
scheduler adds the metric `downsizing` (telemetry v15, a monthly poll of the producing buildings, TESTBED_METRICS §2.4¾).
`-NoDownsizeFeed` drops it for a schedule, `downsize_feed: false` (run, else defaults) for one run; `$DOWNSIZE_FEED_DEFAULT` in
`run_schedule.ps1` turns it off for good. Before adding any metric, read TESTBED_METRICS.md (§9 here for the rest of the
procedure).

**Autosave cadence.** The script default is `five_year`; schedules use **`yearly`**, because the save harvest (TESTBED_METRICS §7½),
the yearly summary series every reader expects and the slowdown quarantine (§7.6) all read the 1 January saves — and a batch that
measures the wall clock must use yearly saves and compare like cadence with like: quarterly runs read dearer per in-game year even
with the save ticks removed (F217). The save stall itself is measured (~0.9 s vanilla / ~1.1 s mod per save, F217 §1, F218); what a whole
cadence costs is not (TESTBED_METRICS §7½). Autosaves overwrite
the player's own `autosave*.v3` slots on the batch machine.

### 2.3 The same-book rule: the three legal forms of a run on a book

Ruled by the user on 2026-11-17 (BALANCE_FRAMEWORK §10.118): *"Everything other than syntax-measuring or performance probes (where,
for example, deliberate worsening is permissible to understand the impact) must be measured on the exact same books as the full
runs."* and *"Ensure that this is so by machinery, that there's no separate 'shorter run book' at all, so no room for mistakes."*
A book is `config/mod_config.<name>.json` with its tree twin; a full run plays to the full span, `1936.1.1`. The machinery is
`tools/testbed/lib_same_book.ps1`, called by the scheduler; landmine L54 holds the proof.

**The full span is not a lever.** The schedule key `full_until` may be absent or say `1936.1.1`; any other value, earlier or later,
is refused at plan time. An earlier value would make a short run on a book read as a full run, which is the mistake the rule exists
to prevent. Every `build_state.json` records the span beside the run's kind.

**A run on an arm that builds a book of ours is exactly one of three things.** Those arms are `{kind: config}` and `{kind: release}`
(the player build of a book). Anything else is refused at plan time, before preflight, the estimate and any build, and `-WhatIf`
shows the refusal.

| form | in the schedule | what it is | recorded `run_kind` |
|---|---|---|---|
| **full span** | `until` at or after `1936.1.1` | the measurement | `full` |
| **checkpoint leg** | `"checkpoint": true` on the run, `until` earlier | the first leg of a full-span run on this book: it stops early, its last save is kept, and it is continued to the full span | `checkpoint` |
| **probe** | `"probe": "syntax"` or `"probe": "performance"` on the run or in `defaults` | a run that asks whether something loads or what something costs the tick; any book, deliberately worsened ones included | `probe:syntax`, `probe:performance` |

- **A probe is never economy data.** `ledger/lib_runs.mjs` `usableRuns()` drops every probe run from every reader and prints it as
  dropped. Quote nothing about GDP, prices, workers or the register from a probe. Any other `probe` value throws.
- **A checkpoint leg's reading is the book's own.** A reading at 1855 from a checkpoint leg is the first 19 years of the century that
  book will play, so it may be read as economy data for that span. The leg must keep its last save: the harvest keeps each run's newest
  save, and the gate refuses a checkpoint leg under `-NoSaveHarvest` or with `autosave_interval: never`. With yearly autosaves and an
  `until` on 1 January the kept save is that date's (run 2 of `20261112_113429` ended at 1936.1.1 with its 1936.1.1 save kept; the
  1900 finishes of 2026-10-11 continued from kept 1900.1.1 saves).
- **A release-build run is gated like a config run**: it builds a book. Its usual short form, the load check of a few in-game
  years, is `"probe": "syntax"`; a century of the release build (`schedules/release_century_n1.json`) is a full run.
- **Arms that build no book of ours** are not gated: a short run there needs no flag and is recorded `short`. They are `control`
  (vanilla + telemetry), `external` (someone else's mod + telemetry) and `overlay`. An overlay is vanilla + telemetry + one declared
  file set, the pop-need weights or one engine-probe kind (§2.2; `build.ps1 -Overlay` throws on anything else and on both at once), so it carries no recipe, building or technology of
  a book. The flags still work on these arms (a vanilla checkpoint leg, a vanilla performance probe) and mean the same.
- **Schedules written before the gate** are records and are not walked. One that holds a short run on a book is refused if launched
  again as it is: `schedules/no_dlc_load_test.json` and `schedules/polish_final_smoke.json` need `"probe": "syntax"` in `defaults`
  before their next use.

**Continuing a checkpoint leg.** A later schedule holds one run per leg to finish:

```json
{ "setup": "book", "until": "1936.1.1",
  "continue_save": "tools/testbed/sessions/<session>/run001_book/saves/<the kept save>.v3",
  "continue_expect_after": "1854.12.1",
  "prior_wall_seconds": 1830,
  "parent": "<session>/run001_book" }
```

`parent` is required: `<session>/<runNNN_setup>` under `tools/testbed/sessions/`, or an absolute run folder. Before anything is built
the scheduler reads the parent's `build_state.json` and throws, listing every failed check with both values, unless:
- the setup builds the parent's arm, and its config's sha256 is the parent's `config_sha256`;
- the tree twin's sha256 is the parent's `tree_sha256` (recorded from 2026-11-17; an older parent's twin is checked by commit);
- on a third-party arm (`{kind: external}`), the mod's layout fingerprint, taken when the schedule starts, is the one the parent
  recorded in `external_mods`: a copy the author has since updated is a different arm;
- the installed game's version is the parent's;
- the parent was not built with uncommitted build inputs (`repo.build_paths_dirty`; for an older parent, the whole-repo `dirty`);
- nothing a build reads differs between the parent's commit and HEAD, and none of it is uncommitted: `build.ps1`, `telemetry_lib.ps1`,
  the emitters and the libraries they import, the 1836 converter, `tools/goods_prices.tsv`, `art/`, `mod/.metadata/`, `ui/vanilla.js`,
  `ui/econ.js` and every non-book file under `config/` (the list is `Get-SameBookBuildPaths`). `mod/.metadata/metadata.json` counts
  only beyond the `(built …)` stamp every build rewrites.

The same checks run again just before that run's build, and after the build the mod's layout fingerprint is compared with the
parent's before the game is launched (`fingerprint.content_layout_sha256`, every file but the telemetry instrument; a parent from
before 2026-11-17 has only the whole-mod fingerprint, which matches only when the continuation carries the parent's telemetry spec).
A mismatch at either point aborts the schedule with the run recorded `same_book_mismatch`. A continuation must not carry `probe`, and
one that stops before the full span again is a middle leg and says `"checkpoint": true`.

**When a check fails, the remedy is never a flag.** Play the leg again on today's build, or bring the named files back to the state
the parent was built from. Continue a run from the checkout that played its parent: two checkouts of one commit can differ in line
endings, which changes what the emitters write (L54, limits).

---

## 3. Launching

### 3.1 Launch only through `tools/testbed/launch_detached.ps1`

```
& 'tools\testbed\launch_detached.ps1' -File 'tools\testbed\run_schedule.ps1' -ArgumentList '-Schedule','tools\testbed\schedules\<spec>.json' -NoExit
```

- **Why the launcher.** The agent's tool shells run inside the desktop app's job objects (kill-on-close); a `Start-Process` child
  only breaks away into a second job of the app's, so an app restart kills scheduler, observer, game, archiver and harvester in the
  same second. The launcher creates the process through WMI in no job object and exits non-zero, killing the child, unless the
  kernel confirms that; the scheduler prints an ALERT if it finds itself inside a job (L30). A reboot still kills everything.
- **Call it directly from the PowerShell tool**, never wrapped as `powershell -File …launch_detached.ps1 …`: the wrapper flattens
  `-ArgumentList` into one token `-Schedule,<spec>`, the scheduler never binds its parameter, and an idle window sits on the error
  while the launcher reports success. **Check that the session folder appears within a minute** of any launch.
- **Keep the keys alive.** The visible window (`-NoExit`) is what gives the scheduler a real console for its keys (§5.1).
  Redirecting stdout/stderr silently disables them (`[Console]::KeyAvailable` throws, the harness drops to headless mode with the
  STOP file as its only control; the observer logs a `WARN` at startup when it has no console). Read progress from
  `tools/testbed/sessions/<stamp>/session.log`, never by capturing the process's stdio.
- `run_schedule.ps1` takes **no `-Label`** (the label comes from the schedule JSON); passing one kills the launch instantly.
- **One game at a time.** Do not start a game by hand while a batch runs; the harness refuses to start a run while
  `victoria3.exe` is up, and an orphaned game makes the next run fail instantly (L19). Two consecutive instant failures abort the
  schedule — kill the orphan or delete the STOP file, then relaunch the remaining runs.

**What starts with the scheduler, by default:** the autosave archiver (into `<run>\saves\`) and the concurrent save harvester (into
`<run>\save_summaries\`; `-NoSaveHarvest`, `-HarvestWorkers N`, `-KeepSaves`), and the machine-load monitor
`tools/testbed/machine_monitor.ps1` (a row every 20 s into `<session>\machine_load.tsv`, exits on `SCHEDULE DONE`;
`-NoMachineMonitor` drops it). For a batch started without the monitor:
`& 'tools\testbed\launch_detached.ps1' -File 'tools\testbed\machine_monitor.ps1' -ArgumentList '-Session','<stamp>' -Hidden`.

### 3.2 Always run the background waiter

The batch window is invisible to the agent harness, so nothing signals when the batch ends. Pair every launch with
`tools/testbed/wait_for_session.ps1`, run with the tool's `run_in_background`, whose exit wakes the agent:

```
powershell -ExecutionPolicy Bypass -File tools\testbed\wait_for_session.ps1 -Session tools\testbed\sessions\<stamp> -MaxMinutes 30
```

| prints | exit | meaning |
|---|---|---|
| `DONE` | 0 | the session finished |
| `RUNNING` | 0 | the `-MaxMinutes` heartbeat (default 30) — re-launch the waiter to keep waiting |
| `DEAD` | 2 | no game process and no completion marker for `-DeadGraceSeconds` (default 900) |
| `STALLED` | 3 | nothing anywhere in the session tree written for `-StallMinutes` (default 20), whatever the processes claim (L21) |
| — | 4 | the session path does not exist (a mangled argument, never reported as a stall) |
| `FROZEN` | 5 | the game runs and the harness writes, but the newest run's in-game date has not moved for `-FrozenMinutes` (default 25) — a game paused by a click in its window (L41; the player pause is quoted if on record). The observer stops and resumes a game frozen 15 min by itself (2026-10-28), so FROZEN means that recovery did not happen: look at the run's `run.log`, then stop and resume the run by hand |

Read the printed status, not the exit code (DONE and RUNNING are both 0). A watcher that matched only success could not be told
apart from a broken one, which is why STALLED and the heartbeat exist.

**DEAD can be a false positive during a long harvest.** Between runs the game is gone and no completion marker exists yet, while
the observer parses a large log mirror for minutes. Before treating DEAD as real, check `run.log`'s tail for a `run N finished`
line and whether the harness PowerShell is alive. Never relaunch a schedule on DEAD alone — that kills a healthy batch and restarts
a run from 1836.

Two different graces, not to be confused: the waiter's DEAD grace (900 s) and the observer's crash grace
(`run_observer.ps1 -StopGraceSeconds`, 60 s, how long an unexplained game exit waits for a keypress before it is treated as a CTD;
without a console the observer treats it as a crash at once).

### 3.3 The stop watcher (2+1 batches only)

For a 2+1 test (§6.2), arm the run-level stop watcher right after launch:

```
& 'tools\testbed\launch_detached.ps1' -File 'tools\testbed\stop_watch.ps1' -ArgumentList '-Session','<stamp>','-Poll','30' -Hidden
```

- When a run completes it runs `tools/testbed/ledger/criteria.mjs` on the session; a run **past the barrier** (the register's one
  validity line, BALANCE_FRAMEWORK §10.120: a shortlist member of at least 2% of world GDP whose pool ÷ GDP averages 1 or more over ten
  consecutive years; until 2026-11-20 a run broken by stall or by runoff on §10.83's hard lines) makes it write `tools/testbed/STOP`
  (and `<run>\STOP_RULE.txt`), so the next run is abandoned at 1836 and excluded by L17. If the register cannot be read it falls back to a 1936 world GDP above 1.3× vanilla's median. It never
  acts mid-run and removes the STOP file once the scheduler has exited.
- **`-Session` takes the session name.** A path is normalised, and a session that does not exist is refused with exit 2.
  **Confirm `tools/testbed/sessions/<stamp>/stop_watch.log` exists** (~90 s after arming) — it is the only proof the watcher is on.
- **Each run is scored on its own setup** (taken from the run's folder name), so a schedule with several setups is read by the register
  too (L37, repaired 2026-10-28). A run past the barrier still drops `STOP`, which abandons the schedule's NEXT run whatever its setup: on a
  multi-setup schedule whose configs should not stop one another, do not arm the watcher. `criteria.mjs failed` in `stop_watch.log`
  means that run was judged on the GDP fallback; `preflight.ps1 -Session` flags it (L37).
- A running watcher keeps the code it loaded: re-arm it after the register or the watcher changes.
- Do not arm it on a fixed-n, full-run or long-sequence batch (§6.3).

---

## 4. The smoke check, ~5 minutes after each run starts

A run botched at minute one is still botched at hour three, and the harness will not say so (it can report `SESSION DONE` on a run
that loaded no mod). Five minutes in, the game has booted, loaded, started and written its first ticks. Look then, for every run of
the batch, not only the first. `bash tools/testbed/batch_heartbeat.sh <stamp>` does items 1–4 for the newest run in one read-only
command (and gives L33's define rejection its own alarm).

1. **Our mod loaded.** `grep PM_TECH_REHAUL <run>/logs_live/debug.log` — the builder's init marker. Absent ⇒ stop the run.
   `mod_loaded=False` in the harness summary is not authoritative either way; check the marker.
2. **Game version matches.** `does not match game version` in `error.log`. A Steam update between two runs makes them
   incomparable and is invisible unless looked for.
3. **Errors from this run only** (procedure below), with the vanilla noise classes discarded, then `grep -c zzz_pm_rehaul` on the
   window: our emitted files are all `zzz_pm_rehaul*`, so 0 means no error names a file we *emitted*. It does not mean no error is ours.
   ⚠ **An error's file path is not evidence about its cause** (the user, 2026-11-19): a vanilla file the mod does not touch can refer,
   directly or indirectly, to something the mod removed, split or changed, and an owned vanilla file (§2.1 of ON_GAME_UPDATE: 146+ of them,
   under vanilla's own paths) is ours whatever its name says. So every class in the window is judged by what it refers to and by its count
   against vanilla runs of the same game version (§4.1), never cleared by its path. "Nothing of ours" may be said only after that.
4. **The clock advances** — the tail of `<run>/run.log` shows `in-game <date>` moving.
4½. **Every DLC is mounted (L50)** — the heartbeat's `DLC (L50)` line (`node tools/testbed/dlc_mounts.mjs --live <runDir>`) must read
   `ok` with listed = mounted and no store misses. A `FAIL` means the store lookup failed at launch: the game lists every DLC, mounts
   none and plays on without any DLC content (F266: the 1.15 probe's canon run, 1836→1856). Stop that run (`x`) and relaunch it; nothing
   it plays is the arm. So far it has struck only a session's first launch.
5. **The construction mix is plausible** — once the first save summary lands (~10 min, the 1837 autosave):
   `node tools/testbed/queue_mix.mjs <runDir>` (`--all` post-run). One building family dominating a major's queue (≥ 60% of ≥ 3
   items) is a red flag that can void the run (F66's port spam read 100% port on GBR and FRA at the first summary). The WARN is
   advisory: a queue is a backlog, so its length measures drain rate, and a short queue makes any concentration look extreme. Never
   read a queue count without the construction sector and GDP beside it — together they say whether a thin queue is starvation or
   speed.

### 4.1 Reading a run's own error window

`logs_live/error.log` is a mirror of a ring shared by every run, so it starts with whatever the ring already held — a four-minute-old
run can sit at line 12,639 of 12,675, the rest from a previous night. A raw line count is meaningless, and so is comparing
`HH:MM:SS` strings (`"21:52:27" >= "15:24:00"` is true as a string), and so is a time-shaped grep for the first line
(`grep -n "^[1[23]:"` admits an earlier session's 12:18 line when the run began at 12:48).

- Parse each stamp to seconds of day and compare it numerically to the run's start (from its `meta.json` or the first `run.log`
  line).
- Take the window as a **range from the run's start to now, wrap-safe**: `START <= t <= NOW`, or `t >= START OR t <= NOW` when now
  is past midnight. A bare `t >= START` admits the whole previous evening for a run that starts just after midnight (one in nine
  century runs does). An unstamped continuation line inherits the state of the stamped line above it. `batch_heartbeat.sh`
  implements exactly this.
- Count distinct error shapes, not lines; the game repeats one line thousands of times.
- Compare a class's count against the vanilla baseline, never a raw total. When a class is absent from the pinned vanilla sixteen,
  sweep every vanilla session before calling it ours.
- Clear no class by its path (item 3's ⚠). For each: does it appear in vanilla runs of the same game version, in how many and how often;
  does the script it points at name, or reach through a scope, anything the mod changes (a tiered industry, a moved method, a technology,
  a company, an owned file); and is its rate in our arm far from vanilla's. A class in every vanilla run is vanilla's; a class only in our
  arm is ours until shown otherwise; a class in both at a clearly higher rate in ours is reported as such, not as noise.

### 4.2 Known error classes that are not new defects

All but one are vanilla's, many of them playthrough-dependent (absent in most runs, thousands of lines in one). The heartbeat filters
the first six rows.

| class | signature | evidence |
|---|---|---|
| spline flood | `jomini_spline_network_graphics` | vanilla, every run |
| relocated main-method references | `is_production_method_active` PostValidate | **mod-caused** by the tier split, catalogued (TIER_REFERENCE_AUDIT.md, superseding MISSING_PM_REFERENCES.md); `emit_vanilla_refs.mjs` (2026-10-21) rewrites the references, so a rise is worth a look |
| landlocked navy law | `lawgroup_navy_model has no active law` | every navy law is visible only to a coastal country, so a country landlocked by conquest logs it every tick; up to ~500k lines in one run, none in its sibling; vanilla `20260813_083557` run001 carries 140,249. Telemetry is in `debug.log`, so it is unharmed, but `error.log` is useless past the flood |
| interest-group leader | `Could not get leader of interest group '<IG>' in country '<X>'` + `jomini_script_system.cpp:247` + a `Script location:` in `01_power_bloc_values.txt` or `00_scripted_triggers.txt` | vanilla n=16 runs 1–3: 2,220 / 3,559 / 10,133; 4–5 lines per occurrence |
| invalid country handle | `untyped trigger [ Scoped object of type 'country' is not valid (Country (4294967295)) ]`, location `<unknown>:0` | vanilla n=16 runs 1–2: 925 / 946 |
| religion-less entity | the trio `Div/0 near common/political_movements/…`, `Event target link 'religion' returned an invalid object`, the assertion `The null hierarchy will never have social classes associated with it` — starting together mid-campaign | vanilla n=16 run 7 (8,195 / 10,038 / 1) and run 8 (7,827 religion lines); absent from the other fourteen |
| naval battle loc | `pdx_data_localize.cpp:136 Data error in loc string 'BATTLE_SHIPS_BREAKDOWN_*'` with `pdx_data_factory.cpp:1662 Invalid promote 'NAVAL_BATTLE'(0)` | 3,004–6,766 lines in each pinned vanilla seed |
| diplomatic tooltip loc | `Data error in loc string 'DIPLOMATIC_ACCEPTANCE_DIFFERENT_RELIGION_BUT_SAME_TRAIT'` | **zero in all 16 pinned vanilla seeds**, so a baseline comparison flags it — but present on vanilla arms elsewhere |
| state vs state-region | `country_bic.txt:1270` "state vs state_region comparison" | looks mod-only (3/6 canon runs, 0/10 vanilla in the 2026-10-21 scan) but is vanilla's own `this = s:STATE_HYDERABAD` inside `any_scope_state`, playthrough-dependent (the pre-release hunt's error-log scan: six canon-family centuries against ten vanilla runs, POLISH_1_0 source notes) |
| one-run flavour scripts | `ip3_hungary_events`, `ip4_cuba_values`, `india_non_cooperation` | one canon run each in the same scan; vanilla scripts, playthrough-dependent |
| trade-route events | `trade_route_events` invalid object | also in 3/10 vanilla runs |
| the Danubian Federation (1.15.3) | `journal_entry_manager.cpp:372 Austria already has a journal entry of type je_danubian_federation` | **zero in vanilla 1.15.3's eight runs**; 828 / 491 / 0 in `1.2.d12`'s three, 757 in one of `1.2.d11`'s. Only vanilla's `austria_decisions.txt:122` adds the entry and no file of ours or Kuromi's names it; the second entry is refused, no harm found; why vanilla's runs never log it is not established (F360 §6) |
| AI chance in the wrong scope (1.15) | `has_journal_entry trigger [ Wrong scope for trigger: state, expected country ]` at `00_ai_triggers.txt:1304/1313` (`ai_avoids_radicals` / `ai_wants_radicals`, which test `je_divided_monarchists`), called from the options' `ai_chance` of `paralegal_discrimination_events.txt:115/163` (a state event) and `india_events/jail.txt:59/116/173/214` | vanilla 1.15's own bug; none of the chain is shipped or redefined by the mod. The same callers in both arms of `20261108_163746` (vanilla 144 lines, canon 166, one per event firing) |
| treaty articles' market (1.15) | `Event target link 'market' returned an invalid object` at `treaty_articles/17_prohibit_trade_with_global_market.txt:82`, `21_no_tariffs.txt:117`, `26_no_subventions.txt:90` (+ `trade_route_events.txt:30`, `00_corn_laws.txt:22`) | vanilla 1.15, playthrough-dependent: a burst of ~6,300 lines in the first minutes of `20261108_163746` run 2 (canon), 702 over the vanilla run's century, none early in `20261109_005943` run 1; over a century of `20261109_005943` runs 13–16, 3,543–9,208 lines in each arm (vanilla 3,543 and 9,208, canon 9,021 and 3,650), and ~2,700 in the first eight minutes of its run 17 (canon) |
| religious-trait concept | `concept_religious_trait` data-function failures | also in vanilla | (`20260803_030101_wages-n3` run002 130, `20260803_220658_vanilla-percapita-n3` run002 296, `20260807_005246_popsplit-debut-vanilla` run001 296) |
| owned building files without a BOM | `lexer.cpp:285` `File 'common/buildings/01_industry.txt' should be in utf8-bom encoding (will try to use it anyways)`, and the same for `06_urban_center.txt` | **mod-caused**: two owned vanilla files the build writes without a byte-order mark; the engine reads them anyway. Once per launch, in every canon run on 1.15.1 (15 of 15, 40 lines) and in none of 15 vanilla runs; also in `20261119_191707_g1152-smoke` on 1.15.2 (BACKLOG) |
| telemetry variable | `jomini_effect.cpp:1140` `Variable 'v3tb_dz_p1' is set but is never used` | **ours, the harness's**: the downsizing poll's telemetry, in every arm that carries telemetry, control included; never in a release build |
| save load (vanilla's defect, our volume) | `pdx_persistent_reader.cpp` `Failed to read key reference: : , near line: 1` (one per completed journal entry in the loaded save) | **the engine's, and larger in ours**: the game saves an empty `objective_subgoal=""` in every entry of `journal_entry_manager/completed_journal_entries` and its own reader logs one line for each at load. Vanilla saves hold about 1,500 (1900) to 2,000 (1935) completed entries, ours about 4,000 (1900) to 12,300 (1936), because every finished research entry is one more: the 1935 save of `20261125_102801` run 2 holds 11,400, of which 9,239 are `je_pmr_*` and 2,161 vanilla's; vanilla's `20261119_210048` run 8 holds 1,973 and logged 1,976 (three empty `diplomatic_demands/target/region` beside them). Harmless: the field is empty in every entry of every save read, vanilla's included, and all lines fall within one second of the load. Absent from a run that loads no save; judge the count against the save's completed entries, not against vanilla's ≈ 2,000 |
| saved mod entry (ours, a loaded save) | `Failed to find type '1' in '1.15'`, `Could not find promote for '1' in '1.15'`, `Failed converting statement for '1.15'`, `Data error in loc string 'MISSING_DLC_ENTRY'` (×7 each at load) | **ours**, on a launch that loads or LISTS a save written under another build of the mod (a continuation, a crash resume across builds, and at the main menu of a fresh run, whose continue panel reads the previous run's save: 5 × 4 lines in both arms of `20261121_133026`): the saved mod entry is reported missing and the `[1.15]` heading our mod's name is read as a data expression (F275, F280) |
| Indian famine name (vanilla loc) | `jomini_custom_text.h:91` `Object of type 'country' is not valid for 'get_indian_famine_name'` | **vanilla's**, playthrough-dependent: `je_indian_famines`' title and reason call `ROOT.GetCountry.GetCustom('get_indian_famine_name')` (`localization/…/ip2_misc_03`, `customizable_localization/00_ip2_custom_loc.txt`), evaluated while that journal entry is shown; nothing of ours touches the entry, the loc or the custom text (the owned `00_victoria_progress_bars.txt` names the entry and is vanilla's but for 3 unrelated lines). 1,980 lines in one minute (~1859) in `20261123_132305_g1152-canon12b-n2` run 1, the first of 127 kept 1.15.x error logs to show it |

**Game 1.15.0 additions** (2026-11-08, the first 1.15 probe `20261108_061520_g115-probe-1856`, one candidate run and one vanilla run of
1836→1856, so a first reading, not a baseline — U60's vanilla batch re-baselines the catalogue): in BOTH arms `dlc.cpp` `Could not find item in
store backend.` (18 at load); `Invalid right side during comparison 'scope'` at `journal_entries/…_treaty_of_london.txt` (31);
`has_journal_entry trigger [ Wrong scope for trigger: state, expected country ]` from `events/paralegal_discrimination_events.txt` and
`scripted_triggers/00_ai_triggers.txt` (12–26); the invalid-country-handle class above (~210–230). In the vanilla run only:
`pdx_persistent_reader.cpp` `Failed to read key reference` (72), `…_corn_laws.txt` (47), `Event target link 'market' returned an invalid object`
(27), `character_interactions/…_additional_interactions.txt` (24); in the candidate only, `events/heavenly_kingdom_events.txt` (30) —
playthrough-dependent vanilla scripts. ⚠ A 1.15 build of ours before U27's fix also writes `Journal entry je_pmr_… is missing an
activation_description trigger!` once per entry at load (461): mod-caused, fixed, and caught by L45.

**Game 1.15.2 baseline** (2026-11-20, the reference batch `20261119_210048_g1152-vanilla8`, eight vanilla centuries; the full table, one
line per class with its lines and the number of runs showing it, is `error_classes.tsv` in that session folder). 761,731 lines over eight
runs (about 95k a run), 1,784 distinct shapes after normalising numbers and handles: 101 appear in all eight runs, 1,027 in one run only, so
most shapes are playthrough-dependent and a class missing from a single control run says little. The large ones, by lines (runs of 8):
`jomini_script_system.cpp` "Script system error!" 135,523 (8), with its `Script location:` lines (the journal entries `00_fascism` 31,040 (5)
and `00_communism` 10,230 (8), `00_scripted_triggers.txt` 11,676 (8), the treaty articles `26_no_subventions:90` 9,720 (8), `21_no_tariffs`
9,396 (7), `17_prohibit_trade_with_global_market:82` 5,832 (7), `00_diplomacy_values` with `has_law_or_variant … diplomatic_pact` 10,953 (6),
`conservative_party` 5,278 (5), `00_corn_laws:22` 3,486 (7)); the spline flood 59,603 + 16,794 (6, 5); the landlocked navy law 53,236 (6);
`Event target link 'leader' returned an unset scope` 33,016 (8) and `'market' returned an invalid object` 29,198 (8); the naval-battle
loc quartet 12,646 each (8); the interest-group leaders in Bengal (4,455–6,201 each, 2–5 runs); `pdx_persistent_reader` "Failed to read key
reference" 5,137 (3); the invalid country handle 5,076 (8); `range directive used, but no randomization` 3,774 (8). A canon run's class is
judged against this table and against the same session's control (§4 item 3): present in many of the eight → vanilla's; absent from all eight
and from the control → ours until shown otherwise.

**Game 1.15.3 baseline** (2026-12-08, the reference batch `20261207_120618_g1153-vanilla8`, eight vanilla centuries, FINDINGS F330; the full
table is `error_classes.tsv` in that session folder: one line per class with its lines and the number of runs showing it, numbers of three or
more digits normalised and the timestamp dropped; the 1.15.2 table also normalised handles and parentheses, so compare the two by a class's
words, not by exact match). 389,820 lines over eight runs (29k–103k a run, about half 1.15.2's), 1,941 distinct shapes: 108 in all eight
runs, 1,259 in one only.

The large ones, by lines (runs of 8):
- "Script system error!" 65,448 (8).
- The spline flood 63,660 + 21,387 (7, 6).
- The landlocked navy law 25,452 (7).
- `'market' returned an invalid object` 15,321 (8).
- The naval-battle loc quartet 12,313 each (8).
- `Script location:` lines:
  - `00_scripted_triggers.txt` 11,640 (7);
  - `00_communism` 10,914 (8);
  - `00_corn_laws:22` 3,680 (8);
  - the treaty articles `21_no_tariffs` and `26_no_subventions:90` 2,700 each (8), `17_prohibit_trade_with_global_market:82` 2,106 (8);
  - `conservative_party` 2,988 (3).
- `has_law_or_variant … diplomatic_pact` with `00_diplomacy_values` 10,938 (5).
- `'leader' returned an unset scope` 6,377 (8).
- The invalid country handle 5,564 (8).
- `range directive used, but no randomization` 3,332 (8).
- `pdx_persistent_reader` "Failed to read key reference" 2,910 (2).
- The interest-group leaders: Saxe-Weimar's landowners 3,904 (1).
- The HQ travel-position lines (`hq.cpp`, "no coastal state controlled by …"), dozens of countries, 5–900 each.

Since 1.15.2, by a class's words:
- `00_fascism` almost vanishes: 31,040 (5) to one line, a playthrough's journal entry.
- `Div/0 near 00_victoria_ip5_scripted_effects.txt:28` rises from 32 (8) to 473 (5). The file is byte-identical in 1.15.2 and 1.15.3, so
  this is playthrough-dependent (the socialist-revolution journal entry).
- Once per launch, a quartet: `Failed to find type '1' in '1.15'`, `Could not find promote for '1' in '1.15'`,
  `Failed converting statement for '1.15'` and the loc string `MISSING_DLC_ENTRY`. Each is 10 lines over 10 launches (8), also in F325's and
  F327's vanilla 1.15.3 runs: vanilla 1.15.3's own, read at load.

A watch item, not a noise class: `Failed to create battle in <Front> due to 'land_battle_size'` (`battle_manager.cpp`) runs 0–4 a run
in vanilla but reached thousands in a few runs of the ai_value-3^tier books. Judge it per batch: recurring across many runs of an
arm could mean the arm fields armies too small to spawn battles.

---

## 5. While a batch runs

### 5.1 Controls

- **Scheduler window keys:** `[p]` pause · `[r]` resume · `[s]` stop after this run · `[x]` stop now. Pause suspends the watchdog
  and crash detection, so a paused session is never mistaken for a crash; it does not pause the game (do that in the game). On
  `[r]` the runner checks whether `victoria3.exe` is up: if so it keeps watching, if not it resumes the run from its last autosave.
  A hand-run observer takes `q` (finish this run, then stop) and `x`/`Esc` (close the game, stop now).
- **`tools/testbed/STOP`** (or `STOP` in the RUN folder, `<session>\runNNN_<setup>\`: the observer's own "session" is the run folder, and a
  `STOP` in the batch's session folder is polled by nothing — found 2026-11-19, `20261119_204533`) is the file twin of `[x]` and the only control of a headless launch;
  a keypress also writes it, which is how it reaches the scheduler from the observer.
- **`tools/testbed/NO_NEW_RUNS`** is the file twin of `[s]`: checked before every run, it lets the running game finish and starts
  nothing further — the tool for a deadline on starting games. Drop it at a set local time with `tools/testbed/no_new_runs_at.ps1
  -At 'yyyy-MM-dd HH:mm'` (launched detached, `-Hidden`; it logs to `no_new_runs_at.log`). **Remove it after the batch**: while it
  exists every schedule refuses to start a run (it says so in `session.log`). Both files are gitignored.
- **Watching live files:** use short reads (a background loop that runs `tail -n 3` and exits each poll). A reader that keeps a
  file open — `tail -F`, an agent Monitor — can block the harness's log writes and lose lines; stopping such a Monitor under Git
  Bash on Windows does not kill the `tail.exe` it spawned. After any stopped watcher, check for a leftover `tail.exe` (L29).

### 5.2 Never edit the build while a batch runs

`run_schedule.ps1` rebuilds the mod before every run, so an edit lands in run 2 and later but not run 1, and the arms silently stop
being comparable. This covers `tools/build.ps1`, `tools/telemetry_lib.ps1` (including a cosmetic `TELEMETRY_VERSION` bump), every
emitter `build.ps1` calls, the configs a setup names, and every file under `tools/testbed/**` — preflight walks the testbed scripts
inside every build (L27), so adding or editing an analysis script mid-batch can fail the next run's build and abort the schedule.
Run `powershell -ExecutionPolicy Bypass -File tools\preflight.ps1 -RepoOnly` before committing any such script while a batch plays;
a script that passes it cannot break a build. Queue the rest until `SCHEDULE DONE`, and where a doc must describe the new state in
the meantime, say which session it affects (L10, MANUAL — the `preflight` skill walks it).

### 5.3 Crashes and resumes

**What the user hears while a batch runs** (the user, 2026-09-03; the notes are read on another device): a note only when a run crashes,
resumes or stalls, plus the first-run reports (§8); otherwise nothing until `SCHEDULE DONE`. **Count crashes from each run's `meta.json`**
(`resumes`, `quarantined_saves`) and from `resume attempt` lines in the live `run.log` — never from a `crashes/` folder in the run, which the
harness does not keep (the minidumps live in the game's own `Documents\Paradox Interactive\Victoria 3\crashes`); say "N crashes, all
resumed", never "no crashes" unchecked (2026-10-23: five unreported CTDs in four runs).

The mechanics are engine behaviour (MODDING_NOTES → *Surviving a crash* and *Resuming*); the policy:

- **Detection.** A CTD is a new `crashes\victoria3_*` minidump inside the attempt, never an exit code. An unexplained early exit with
  no minidump waits the 60 s crash grace for a keypress (console only), then is treated as a crash.
- **Before the first autosave.** The run restarts as a **fresh 1836 game**, never with `-continuelastsave` (which would load the
  previous run's endpoint, L34). **Three deaths before the first autosave abort the whole schedule** — at that point the mod under
  test is almost certainly broken.
- **After it: the deterministic resume feeder (L32).** The engine resumes the save its own `continue_game.json` pointer names, not
  the newest file, so on a crash the observer opens a *resume process*: the whole autosave set is quarantined into
  `<run>\resume_set_<n>\`, newest first, and each attempt feeds one member as a copy under the pointer's title; whatever the engine
  writes meanwhile goes to `resume_attempts\` and is never fed. A re-crash within `-ResumeWindowYears` (5) in-game years of the
  process's first crash feeds the next-older original; beyond the window a new process opens. One attempt per member, at most
  `-MaxResumes` (5) per process; an exhausted set abandons the run. `meta.json` carries `resume_processes`.
- **Evidence copies.** A save that a crashed resume loaded is kept in `<run>\quarantined_saves\` and recorded in `meta.json` →
  `quarantined_saves` (reason `loaded by a crashed resume`; F56). The copy is taken at launch, because slot rotation and the
  harvester remove the original within minutes; the folder is invisible to the harvester and to L12. The first crashed resume
  analysed under these hooks should confirm that the folder and the meta record agree (no live proof was recorded when they were
  added). Not to be confused with `quarantine_saves\`, the slowdown quarantine (§7.6).
- **Landing checks.** Each resume's first tick is checked: ahead of the kill point ⇒ a foreign save, at a fresh 1836 ⇒ the load
  failed. Tick lines are trusted only by their own `[HH:MM:SS]` stamp, compared as a signed gap normalised to ±12 h, because for
  ~100 s after a launch the tail serves the previous session's ticks (BUGS_AND_FIXES, the stale-tail resume verdict and its two
  midnight bugs). Post-run, L26 catches a folder holding two campaigns.
- **The resume keeps observer mode** (`continue_game.json` reads `Observing Great Britain`); `-handsoff` does not override
  `-continuelastsave`.
- **A dump date can fire twice** after a resume; the harvest keeps the last emission per (date, tag, good) and reports `re-dumped`.

---

## 6. Deciding between configs (the iterative mode, §0)

### 6.1 One config per schedule; do not alternate

A decision-driven test — two runs of one config, a decision on a third, then the next config — runs each config's runs back to back
as its own schedule and decides between schedules (ruled 2026-09-13). The only conceivable case for interleaving configs is a long
predetermined batch, and even there no machine-load or time-of-day confounder is recorded for the *economic* readings.

**The wall clock is the exception** (amended 2026-10-21, F248): vanilla on the same game version played ×1.06–1.08 slower per unit
of world in October than in August, so a play time is not comparable across months. Economic readings still pool across months;
a wall-clock comparison needs both arms measured in the same days (§7.3). The alternating batch
`tools/testbed/schedules/alt_vanilla_canon_n16.json` (vanilla and the canon run by run, n=16 each, ~4 days) is the planned re-measurement.

### 6.2 The 2+1 quick config test

Two runs of one config, then
`node tools/testbed/ledger/alignment_check.mjs --arm <session[,session]>:<setup>`, then a third run **only where the two diverge**;
the config is read as the consensus of its intact runs (GLOSSARY §4).

- The divergence test: world GDP and productive workers per capita at 1935, as ratios to the vanilla per-run median, each in five
  bands; a pair diverges on an axis only when the two runs sit in different bands **and** ≥ 0.15 (GDP) / ≥ 0.10 (workers) apart. The
  bands and their calibration are F114; the third run is the norm for this family's seed spread, by choice.
- Exit codes: 0 aligned, 2 divergent (run the third), 3 the run-level stop. The tie-breaker schedule is usually prepared beside the
  pair (`<name>_n2.json` + `<name>_tb.json`).
- **What a config is judged by is the criteria register** (`tools/testbed/ledger/criteria.mjs`; BALANCE_FRAMEWORK §10.120, §10.121 and
  §10.123, THE loss of the mod 1.2 calibration; CLAUDE.md §3.2, including the reading gate on world GDP). The bands only decide whether a
  third run is owed.

### 6.3 The run-level stop

In a 2+1 batch, **one run past the register's barrier ends the config** — that run is its last, be it run 1, 2 or 3 (§10.120 point 8:
recorded as *past the barrier*, not as worse than a missed aim). The stop watcher (§3.3) enforces it between runs; the fallback (the
register unreadable) is a 1936 world GDP above 1.3× vanilla's median. Never mid-run: a stopped config still leaves a comparable
1836→1936 result. A missed aim stops nothing, however far it is missed (every aim is soft); two books that both end past the barrier
compare on the barrier line, which `criteria.mjs` prints for every run. **Scope: 2+1 batches only.** A fixed-n, full-run or long-sequence batch is not
subject to it — every run plays; do not arm the watcher, and `alignment_check.mjs --stop-above 0` is the "full runs" switch.

The 2026-09-15 capital-abundance flag (`tools/testbed/ledger/capital_flags.mjs`) is superseded as a criterion by the register's
capital-abundance hard line (§10.83); the script stays as a diagnostic printer.

### 6.4 References

- **Economic readings:** `lib_runs.VANILLA_REF` in `tools/testbed/ledger/lib_runs.mjs` — the summer n=18 + the October n=6 + the alternating batch's
  n=16 + the n=48 batch's n=16 = n=56 (since 2026-11-08; n=40 before);
  the default of `criteria.mjs`, `fill_ledger.sh` and the other readers. ⚠ All of them are game 1.13.11: a run on 1.15 reads against
  vanilla runs of its own game version (CLAUDE.md §3.5), named per invocation. Where a job needs a market only the eleven-tag n=3 vanilla
  carries, say so where the number is quoted (CLAUDE.md, the instrumented-tags section).
- **Wall clock:** `lib_runs.VANILLA_WALL_REF` — the n=48 batch's own vanilla n=16 (F264; the alternating batch's n=16 before 2026-11-08). ⚠ It is a reference of its own days: the
  batch's two sessions disagree by ×1.11 against ×0.996 for the same book (F249), so only a run that alternated with vanilla in the same session
  is a reliable wall-clock reading.
- Absolute figures do not travel between sessions; ratios do.

---

## 7. The wall clock

### 7.1 The constraint

Victoria 3 must stay about as fast to play as the base game. **The budget is +10% of total play time over a century against the
same days' vanilla.** It is row **P** of the ledger's verdict table with its own section directly beneath it
(`tools/testbed/ledger/README.md`); P is the median over clusters 1 + 2 (§7.4), read by `fill_build_perf.mjs` from
`wall_clusters.json`, with the +10% line as its yellow edge.

### 7.2 What is graded, and how it is measured

- **The grade is the raw total — what a player waits through** (ruled 2026-08-31). Shrinking what the engine is asked to simulate
  is a legitimate way to meet the budget, not a way of cheating the metric.
- **The total is the century's play time rebuilt from the observer's tick lines** (`tools/testbed/ledger/lib_wall.mjs`, the default
  of `tools/testbed/ledger/report_perf.mjs`; `--wall meta` restores `meta.json`'s `wall_seconds`; `node tools/testbed/ledger/wall_from_ticks.mjs
  <session>` prints the per-run table). `wall_seconds` spans every attempt (a crash-resume adds its grace, reload and replay,
  1.5–2 min per CTD, F110 §9) and a run continued by hand carries only its last launch. The tick lines carry elapsed seconds and the
  in-game date every 20 s per attempt; the crash overhead is printed per arm beside the total; `-PriorWallSeconds` records a
  continuation's earlier play.
- **The pop-matched figure is a diagnostic**, never the grade: seconds per in-game year compared at the same
  `world.pop_objects_live`. It answers whether the engine is dearer per unit of work — useful when the total moves and the cause is
  in question. It is valid only within one `pop_consolidation` game rule, and if the arms overlap in under about a third of the bins
  it cannot be computed for that batch (say so). The total is always answerable. TESTBED_METRICS §7⅜ lists the data sources.
- Intervals spanning a resume are dropped, not smoothed; an archive stamp is the source autosave's last-write time
  (`archive_autosaves.ps1`), i.e. when the engine finished writing it.

### 7.3 The reference and external load

- Compare against **vanilla measured in the same days** (`VANILLA_WALL_REF`, §6.4), never a summer reference for an October run.
- **A slowdown counts unless there is hard evidence of a machine-wide one** (ruled 2026-10-06). The evidence is the machine-load
  monitor (§3.1), read with `node tools/testbed/ledger/machine_load.mjs <session> [--years 5] [--run runNNN_setup]`: game CPU per
  in-game year against the other runs of the same period, other load, P/E-core load, the canary, memory. More game CPU per in-game
  year means the game did more work; more wall at flat CPU means it waited.
- A summary's file time minus its save's stamp is **not** a melt time: in watch mode the harvester holds the newest save until the
  next one exists, so the gap is one autosave interval — the game's own pace — and "the melts slowed with the game" read that way
  is circular (BUGS_AND_FIXES 2026-10-06). Real melt times are the harvest log's in-flight lines.
- F230's war tax on tick time is explanatory only and is never deducted from a wall-clock measurement.

### 7.4 The three run clusters (ruled 2026-10-07)

Only a run whose slowdown is caused by a **listed vanilla bug, directly observed**, leaves the main reading.

| cluster | definition | reported as |
|---|---|---|
| 1 normal | no slowdown episode (§7.6) | count + median play time |
| 2 inexplicably slowed | a slowdown episode and no directly observed listed bug | count + its own median |
| 3 listed bug | during an episode, a save shows a fleet recalled for repairs with **≥ 200 path moves and ≥ 125k distance sailed**, and the loop is gone once the slowdown ends (an episode that runs to the end of the game needs only the loop present in its last year) | count + which bug, no time |

- **The main reading is the median over clusters 1 + 2.** Every cluster is reported in absolute numbers.
  `node tools/testbed/ledger/wall_clusters.mjs <label>=<session>[:<setup>] [...] [--runs] [--json <file>]` applies both rules from
  the tick log and the v16+ summaries and prints the three clusters with the medians (`fill_ledger.sh` runs it with `--json`).
- **The list holds one bug: the fleet path loop** (F218 — a fleet recalled for repairs whose travel path the engine keeps appending
  to). The standard of proof is direct observation of that state in a save.
- **No tick pattern is a criterion** — a sub-tick rising alone for a period can guide an investigation but never classify a run;
  `tools/testbed/ledger/fleet_loop_runs.mjs` and `tick_profile.mjs` are investigation aids.
- A run where the bug was observed stays cluster 3 **whole**, even when most of its excess lies outside the episode (ruled
  2026-10-13).
- A run with no v16 summaries in its episode years is unobservable and stays cluster 2. A kept save from inside an episode (e.g.
  hand copies in `<run>\diag_saves\`) can establish the loop by hand (`node tools/testbed/ledger/fleet_loops.mjs <save.v3>`), but not
  that it ended.
- Why a yearly save is enough: the loop is persistent state that grows ~340 path moves and ~21k distance a year (one German fleet in
  run 4 of `20261006_193418`: 220 → 2,248 moves, 15k → 145k over 1899–1905 — recorded only here), so a loop of material size has
  been visible in ~5 consecutive yearly saves before it costs anything.
- Reference reading: the summer vanilla n=16 splits 9 / 7 / 0 with a main median of 165.0 min (F219 §4; the October six are in
  F248).

### 7.5 Factorised reporting

Beside the clusters, report the wall clock as diverging branches rather than one line (ruled 2026-10-06), so "everything is 10%
slower" is never conflated with "half the runs are 10% faster and half 30% slower": the **normal branch** (Σ each period's median
pace over the arm's runs), the **share of runs with a slowdown episode**, and an **episode's cost in minutes**, each against
vanilla's — `node tools/testbed/ledger/slow_episodes.mjs <label>=<session>[,<session>][:<setup>] ... [--ref <label>]`.

### 7.6 The slowdown quarantine

Non-agentic: the harvester keeps the saves around each slowdown so they can later be loaded in debug mode, where the game shows each
subtask's tick time in milliseconds (MODDING_NOTES → *Debugging & validation*) — the investigation tool for cluster 2. The judge is
`tools/testbed/slow_quarantine.mjs`, called by `harvest_saves.ps1` before every reap; its header holds the full rule and constants.

- **The measure:** t(Y), wall seconds per in-game year from the per-tick log, month-boundary ticks dropped, years with too few usable
  ticks skipped; differences are growth-adjusted by the corpus's expected yearly growth.
- **An episode** starts at the first year X where t(X) exceeds t(X−L) by more than 3σ_L at X, X+1 and X+2, for a lag L tried in the
  order 3, 6, 10 (σ 0.092 / 0.102 / 0.109 ⇒ lines of +32% / +36% / +39%). Three lags because a fleet loop's cost ramps a few percent
  a year for a decade and never gains +32% within three years. Missed by design: two-year bursts and slowness spread thinly over a
  whole run.
- **It ends** when t falls back within +15% (2σ1) of the pre-episode speed (median of X−L−2 … X−L, growth-projected); an episode
  that never recovers runs to the end of the game.
- **Kept per episode:** the save of year X−L (`before`), the first four years (`in1`–`in4`), the last (`last`) and the two years after
  (`after1`, `after2`, unless the game ended), moved to `<run>\quarantine_saves\` as
  `<session>__<run>__<YYYY-MM-DD>__ep<N>_<role>.v3`, with `MANIFEST.md` (each episode, the speeds through it, every kept file and
  what to compare with what) and `<run>\slow_periods.json`.
- **Decisions:** `keep` / `release` (reaped) / `wait`. A save of year Y is judged once year Y + 12 is complete (~13 saves, ~650 MB
  unjudged at any time); the post-run drain passes `--final`; a judge failure reaps nothing. `harvest_saves.ps1 -NoQuarantine`
  restores immediate reaping.

### 7.7 What a wall-clock report contains

Per arm, against the same days' vanilla: the main median (clusters 1 + 2) and its ratio to the budget line; the cluster counts and
the cluster 1 and cluster 2 medians (the normal and the slowed branch — the factorised report of 2026-10-06 was dropped on 2026-10-28 as
superseded by them); the cluster-3 count and its bug; the crash overhead; the pop-matched
diagnostic where it is computable; and any machine-load evidence used to set a run aside.

---

## 8. After a batch

### 8.1 Harvest and post-run checks

- The save harvest runs concurrently and a final synchronous drain follows every run; a dead watcher costs time, nothing else.
  Once a save is reaped **its summary is the record** (everywhere else the raw log is the record and summaries are caches), so the
  harvester verifies each summary before deleting its save and keeps each run's newest save permanently (L12). Details: TESTBED_METRICS §7½.
- Walk the post-run landmines: `powershell -ExecutionPolicy Bypass -File tools\preflight.ps1 -Session tools\testbed\sessions\<stamp>`
  (L12 reaped saves, L17 failed runs recorded `ok`, L26 two campaigns in one folder, L28 mirror re-copies, L29 lost session-log
  lines, L32 failed loads, L33 rejected or dead defines, L34 runs complete in minutes, L38 dropped country records).
- `session.json`'s `status: ok` is derived from the observer's exit code and is not evidence that a run completed.

### 8.2 Which runs count

- **Usable** = a run that reached its own `until` date with no `abandoned_reason`, is not an L34 stub and is not a probe (§2.3: a
  run whose `build_state.json` says `run_kind: probe:*` is never economy data; runs from before 2026-11-17 carry no `run_kind` and
  count as they always did); `tools/testbed/ledger/lib_runs.mjs` `usableRuns()` is the only definition, and every exclusion is
  printed with its reason. `runKind()` there returns a run's kind.
- **Run counts in a session's name are not evidence; the run logs are.** Verdict-writing has found batches named n=3 holding n=2.
- A group of runs may be pooled across sessions only within one config family (the same tier/building structure;
  `lib_runs.configFamilies`); `fill_ledger.sh` stops on more than one family.
- The standard report is the ledger: `bash tools/testbed/ledger/fill_ledger.sh <session> <setup> <book> <outName>` and the fill
  procedure in `tools/testbed/ledger/README.md`.
- After each arm's FIRST run, before the batch completes, report the first-run decomposition — GDP = population × productive workers
  per capita × GDP per productive worker, world and pool, beside vanilla's median (`tools/testbed/ledger/first_run_decomp.mjs`).
- **With it, the 1836 start and the build-health check** (goal tiers 2 and 3, BALANCE_FRAMEWORK §10.145–146, `HEALTH_REGISTER.md`):
  `node tools/testbed/ledger/start_fidelity.mjs --arm <label>=<session>/<run>` and `node tools/testbed/ledger/health.mjs --arm <label>=<session>/<run>`
  against vanilla on the same game version. It is silent unless something is violated; a violation goes into the
  first-run report at once, with its own numbers, and is not left for the ledger. At full n both run again over the whole arm (`fill_ledger.sh`) and the
  ledger's scorecard carries one line each ("no trip" / "no violation", or what tripped under it).
- **A trip is a decision item, not a scorecard line** (§10.146; the user, 2026-12-08). The report of a batch does not end at the scorecard:
  every goal-tier-2 or goal-tier-3 measure that trips is listed in the reply and the finding, each with its own numbers and a PROPOSED
  outcome — **fix** (a defect of ours: what to change), **re-reference** (the user is indifferent: the mod's value is as acceptable as vanilla's,
  whatever moved it; the mod's own distribution becomes the reference, and the row of `HEALTH_REGISTER.md` or §3.3 says so), or **accept
  at a recorded size** (undesirable but too minor to act on, or not re-referenceable: an exception row with its size). Re-reference and
  accept differ by the user's attitude, not by the cause (§10.146 item 6), so a proposal says which attitude it assumes. The user rules each one; the ruling is recorded where the measure
  lives (the register's row or its "accepted" table, the 1836 start's thresholds in §10.146) in the same pass. A trip left without an
  outcome trips again in every later batch and teaches the reader to skip the line.
- **The first mod arms under the goal tiers** (from `1.2.d6`, 2026-12-08): every reference so far is vanilla's, fitted on vanilla's runs, so
  the first mod batches are expected to trip measures the mod moves by design (the navy's composition, steamers, synthetics, railways and
  technologies nobody reaches were named on the back-test arms, F328, F330 addendum). Sort each trip: first whether it is a defect of ours (something
  no ruling or design explains is treated as one until shown otherwise), then, if not, whether the new value looks as acceptable as
  vanilla's (propose re-reference) or worse but minor (propose accept).

### 8.3 Every session gets a `VERDICT.md` — the deadline is the handover

Every session that ran gets `tools/testbed/sessions/<stamp>/VERDICT.md`, sound ones included: their numbers are what later readers
compare against, and "sound" is itself a finding. The moment cannot be pinned to the end of the run (a verdict often needs the user's
ruling on what is void or confounded), so the rule is: **no handover may be written while a session from this session's work lacks a
verdict.** Check it mechanically as the last step before the handover:

```bash
for d in tools/testbed/sessions/*/; do b=$(basename "$d"); [ "${b:0:8}" -ge 20260812 ] 2>/dev/null && { [ -f "$d/VERDICT.md" ] || echo "MISSING VERDICT: $b"; }; done
```

The glob starts at 2026-08-12 on purpose: the convention began that day and 77 earlier sessions have none; widen it only to write a
retrospective verdict deliberately.

**Then add a one-line row to the committed `tools/testbed/SESSION_VERDICTS.md`** (status + the correction). The session folder and
its verdict are gitignored and not backed up; the row is the half that survives.

**What a verdict contains:**

- What is void, what still reads, and how far — distinguishing the measured quantity from the proposed cause (the numbers usually
  outlive the first explanation).
- For a defect: what it did and by what mechanism, not just its name ("military technology gated on conditions true far too often,
  so it was shared free and fast", not "the military channel was ungated"), and its knock-ons through the rest of the system, listed
  even when they cannot be measured — an unlisted confound reads as an absent one. Say which channels a control is actually
  independent of.
- The trajectory, not only the endpoint: whether a leader plateaued or the century merely ended, when milestones moved, whether the
  runs of one arm agree.
- A verdict written retrospectively, from documents rather than live analysis, says so at the top.

### 8.4 Record the batch in FINDINGS.md

After a batch, append or update a finding: the claim and its effect size; arms, n per arm, span and dates; the actual numbers
(tables copied in full — a finding must outlive its raw data, its config and the game version); the session folder(s) and arm(s);
the confidence; and an explicit **"what it does NOT say"**, including stated confounds and unmeasured questions. Check the next
F-number at the moment of writing (a peer session may have taken it), and commit with explicit paths.

### 8.5 Sessions are never deleted

Everything under `tools/testbed/sessions/` is permanent, obsolete sessions included. It is gitignored because it is bulky, not
because it is disposable — and therefore it is **not backed up**: deleted results are on no branch and in no reflog. A session is a
historical observation (a game version, a config that may no longer exist, a set of RNG playthroughs), and re-running never
reproduces it. Do not delete one during a cleanup, a refactor or a results-root consolidation (one such consolidation destroyed the
raw data of the F1/F2 tiering-vs-vanilla batch). If disk becomes a real problem, ask the user and propose archiving — zip the
session, or drop only `logs/`, `logs_live/` and `_settings_backup/` while keeping `markets_all.tsv`, `events.tsv`, `meta.json`,
`build_state.json`, `schedule.json` and the save summaries.

### 8.6 The session folder

| path | what |
|---|---|
| `schedule.json` | the plan, verbatim |
| `session.json`, `session.log` | what ran with status (not evidence of completion), the driver's log |
| `markets_all.tsv` | all runs' market rows, each prefixed `run_index` + `setup` — the cross-run aggregate |
| `machine_load.tsv` (+ `.log`) | the machine-load monitor |
| `stop_watch.log` | the stop watcher, when armed |
| `VERDICT.md`, `STITCHED.md` | written by us; a stitched session's provenance |
| `runNNN_<setup>/` | one flat folder per run (no `runNN/` level, no per-run aggregate) |
| … `build.log`, `build_state.json`, `telemetry.json` | the build, what was under test, the telemetry spec |
| … `run.log`, `harness.log`, `meta.json` | the observer's tick log, its harness log, the run record (`reached_ingame_date`, `abandoned_reason`, `attempt_log`, `resume_processes`, `quarantined_saves`) |
| … `markets.tsv`, `events.tsv` | the run's harvested telemetry |
| … `logs_live/` | continuous mirrors of `debug.log`, `error.log`, `dedicated_server.log` — authoritative; `logs/` is the exit-time snapshot and can hold another run's files |
| … `saves/`, `save_summaries/` | archived autosaves (the newest kept), the yearly summaries (+ `save_provenance.json`) |
| … `quarantine_saves/`, `slow_periods.json` | the slowdown quarantine (§7.6) |
| … `quarantined_saves/`, `resume_set_<n>/`, `resume_attempts/` | crash-resume evidence and the resume feeder's sets (§5.3) |
| … `continuation.json`, `criteria.json`, `STOP_RULE.txt`, `diag_saves/` | a continuation's parent and what was verified against it (`same_book`, §2.3); the stop watcher's register read and reason; hand-copied saves |

---

## 9. Changing the harness itself

- **Never during a batch** (§5.2).
- **A new defect where nothing fails goes into the landmine register**: the entry in TESTBED_LANDMINES.md first (ID, story, numbers,
  fix), then `Test-Lm<ID>` in `tools/preflight.ps1` reading the emitted artifact, then **prove the tripwire trips** by breaking the
  thing on purpose (TESTBED_LANDMINES → *Adding a landmine*). A comment beside the code is not a guardrail, and a hand pass is not
  equivalent to a detector. Preflight runs inside every `build.ps1` (canonical, `-SaveTo`, `-DryRun`, and before the control arm's
  early exit) and in `run_schedule.ps1` before the first run; `-NoPreflight` is for a broken detector, not a hurry. The `preflight`
  skill walks the two MANUAL entries (L3, L10).
- **Telemetry:** read TESTBED_METRICS.md first. Any change to the emitted telemetry needs a `TELEMETRY_VERSION` bump or an explicit
  fingerprint update (`preflight.ps1 -UpdateFingerprint`, L8); every spec key must be threaded through the scheduler (L5); a metric
  name must match something (L36).
- **The log tail:** after any change to how the observer tails the log ring, run `tools/testbed/test_log_tail.ps1` (L28).
- **Harness log writers must never throw** — a reader holding a file open must not be able to kill a run (L29).
