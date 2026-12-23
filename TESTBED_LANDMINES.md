# TESTBED LANDMINES — the register the build walks on every change

A landmine here is a defect where **nothing fails**. The build succeeds, the mod loads, the run completes, the TSV has rows — and the
damage is real and invisible: half a million error lines, a metric reading zero instead of erroring, a burst that evicts its own data
from the log ring, a key that never arrives so the run looks as if the metric failed. The linters check economics, `Invoke-ModChecks`
checks completeness, and `error.log` is expected to carry vanilla's noise, so nobody reads it. These get caught by someone happening to
look, usually months later and while investigating something else.

So they are enumerated here and enforced in code. An entry enforced by `tools/preflight.ps1` has a function `Test-Lm<ID>` there; the rest
name the build step or harness code that enforces them. This document holds the defect, how it was found and the detector; the root cause
and the measurements live in BUGS_AND_FIXES and FINDINGS where they are recorded, and the entry points there.

---

## How this is enforced

```
powershell -ExecutionPolicy Bypass -File tools\preflight.ps1                          # every check, against mod\
powershell -ExecutionPolicy Bypass -File tools\preflight.ps1 -Mod mod_foo -Config config\mod_config.foo.json
powershell -ExecutionPolicy Bypass -File tools\preflight.ps1 -RepoOnly [-Config <book>]   # the checks that need no built mod
powershell -ExecutionPolicy Bypass -File tools\preflight.ps1 -RepoOnly -Only L20,L33 -Config <book>
powershell -ExecutionPolicy Bypass -File tools\preflight.ps1 -Session tools\testbed\sessions\<stamp>   # + the post-run checks
powershell -ExecutionPolicy Bypass -File tools\preflight.ps1 -UpdateFingerprint                        # L8, after a deliberate change
```

Other flags: `-WarnOnly` (report, always exit 0), `-Quiet` (print only FAIL and WARN). Exit 0 = every check passed, warned or was N/A;
exit 1 = at least one FAIL. A detector that throws is itself a FAIL (`(detector error)`).

**Three kinds of check.** *Artifact* checks read the built mod and run only in a full walk. *Repo* checks read configs, schedules and
scripts, so they also run under `-RepoOnly` and can gate a batch before anything is built. *Post-run* checks read a session and report
N/A without `-Session`, so they cost a build nothing.

**Where it runs, automatically, and throws on any FAIL:**

| where | when | what |
|---|---|---|
| `tools/build.ps1`, before any file is emitted | every build | `preflight.ps1 -RepoOnly -Only L20 -Config <book>` — a missing tree twin fails in two seconds |
| `tools/build.ps1`, the control and overlay arms | before their early exit | the full walk (the arm whose whole promise is "carries nothing" must not skip the check) |
| `tools/build.ps1`, the end | every build: canonical, `-SaveTo`, `-DryRun` | the full walk against the built mod, with `-Config` |
| `tools/testbed/run_schedule.ps1` | before the estimate of every batch | `-RepoOnly`, then `-Only L20 -Config` per setup |
| by hand | after every batch (TESTBED_OPERATIONS §8.1) | `-Session <session folder>` |

**Checks outside preflight**, in `build.ps1`: the reference scan in `emit_vanilla_refs.mjs` (L40) and `check_dlc_gates.mjs` (L39) on every
build; then the linter block — `lint.sh` (prints, never throws), `lint_solvency.mjs` (L18), `lint_tech_content.mjs`,
`lint_start_conversion.mjs` (L13), `lint_tier_eras.mjs` (L31), `lint_pm_combos.mjs` — which `-NoLint`, or a schedule setup with
`lint: false`, skips. The harness carries the rest: the scheduler (L16, L17, L19, L21, L29, L30, L54), the observer (L19, L26, L28, L32,
L34), the launcher (L30) and the waiter (L21).

`-NoPreflight` exists for a broken detector, not for a hurry.

**It checks the artifact, not the intent.** An artifact detector reads the files the build emitted, never the generator that produced
them or the flags it was handed — the principle of `verify_pms.mjs`, which re-reads `common/production_methods` rather than our own
extract. A generator bug cannot hide behind a checker that reads only the generator. Where the defect lives in the source itself (a reader
script, a schedule, a config), the source is the artifact.

---

## The register

**Runs:** *build* = the preflight walk at the end of every build · *repo* = also under `-RepoOnly`, the pre-batch gate · *session* =
`-Session` after a batch · *lint* = a build step outside preflight (skipped by `-NoLint`) · *harness* = scheduler, observer, launcher or
waiter. **Status:** AUTO = a detector fails the build, the batch or the post-run walk · WARN = it warns and a human judges · MANUAL = no
detector · OPEN = live; a detector or fix is owed. "Proven" = broken on purpose and seen to trip.

| ID | landmine | detector | runs | status |
|---|---|---|---|---|
| L1 | a named country tag with no existence guard | `Test-LmL1` | build | AUTO, proven |
| L2 | a data function written as script | `Test-LmL2` | build | AUTO |
| L3 | a scope bounded in 1836 and unbounded by 1900 | — (`preflight` skill) | before a batch | MANUAL |
| L4 | two heavy sweeps in one tick | `Test-LmL4` | build | WARN |
| L5 | a telemetry spec key the scheduler never passes on | `Test-LmL5` | build, repo | AUTO |
| L6 | telemetry reads a script value nothing defines | `Test-LmL6` | build | AUTO |
| L7 | a control arm carrying gameplay content | `Test-LmL7`; `-ControlOnly` throws | build | AUTO |
| L8 | the emitted telemetry changed and the schema version did not | `Test-LmL8` | build, repo | AUTO |
| L9 | reading the shared log ring without filtering by the run's own identity | `Test-LmL9` | build, repo, session | AUTO, proven (2026-10-28: the error count windowed) |
| L10 | editing the generator while a batch is running | — (`preflight` skill) | while a batch runs | MANUAL |
| L11 | a named tag that is not the country you think it is | `Test-LmL11` (no-country tags; a wrong-country tag stays a human check) | build, repo | AUTO, proven |
| L12 | savegames reaped without a readable summary | `Test-LmL12` | session | AUTO, proven |
| L13 | a starting factory converted onto a tier its own production method contradicts | `lint_start_conversion.mjs` | lint | AUTO, proven |
| L14 | a country starts with a building its own technologies cannot unlock | `Test-LmL14` | build | AUTO, proven |
| L15 | a country loses a starting technology vanilla gives it | `Test-LmL15` | build | AUTO, proven |
| L16 | a schedule key honoured in `defaults` for some fields and silently dropped for others | `run_schedule.ps1` | harness (batch start) | AUTO, proven |
| L17 | a run that failed is recorded as `ok`, and the arm count silently shrinks | `Test-LmL17`; scheduler; `lib_runs` | session, harness | AUTO, proven |
| L18 | a tier that cannot break even at any price the engine can produce | `lint_solvency.mjs` | lint | AUTO, proven |
| L19 | an orphaned game process makes the next run fail instantly and silently | `Test-LmL19`; the observer's verified kill and refusal; the scheduler's abort | build, repo, harness | AUTO, proven |
| L20 | an alternate config with no paired `tech_tree_options.<sfx>.json` | `Test-LmL20` | build (twice), repo | AUTO, proven |
| L21 | a failed build hangs the scheduler instead of aborting it | `Invoke-BoundedBuild`; waiter | harness | AUTO, proven |
| L22 | a mod `effect` block silently replacing a vanilla on_action's | `Test-LmL22` | build | AUTO, proven |
| L23 | a log line counted raw when a burst repeats it | L28 (the mirror); `Test-LmL23` (the readers) | build, repo | AUTO, proven |
| L24 | a generator's own diagnostic text leaked into an emitted script file | `Test-LmL24` | build | AUTO, proven |
| L25 | a summary reader globs `*.json.gz` and reads the harvester's in-progress file | `Test-LmL25` | build, repo | AUTO, proven |
| L26 | one run folder holding two campaigns, recorded as a clean run | `Test-LmL26` | session | AUTO, proven; live check owed |
| L27 | an industry loop that keeps the disabled industries | `Test-LmL27` | build, repo | AUTO, proven |
| L28 | the log mirror re-copied the current log on a false rotation | `Test-LmL28` | session | AUTO, proven |
| L29 | the observer died on its own log line; a reader holding a log open drops lines | retrying writers; scheduler abort; `Test-LmL29` | harness, session (WARN) | fixed; abort proven live 2026-10-28 |
| L30 | a batch launched from the agent's tool shell dies with the app | `launch_detached.ps1`; scheduler ALERT | harness | AUTO, proven |
| L31 | a rung placed or priced by its order in the industry, not by its tier | `lint_tier_eras.mjs`; `Test-LmL31` | lint, build, repo | AUTO, proven |
| L32 | a CTD during the autosave write leaves the continue pointer aimed at a save that does not exist | `Test-LmL32`; the resume feeder | session, harness | AUTO, proven |
| L33 | an emitted define the engine rejects at load, or never reads | `Test-LmL33` | build, repo, session | AUTO, proven |
| L34 | a run recorded complete in minutes | `Test-LmL34`; `lib_runs` | session | AUTO, proven; fix proved live 2026-10-26 |
| L35 | a rung silently locked out of its industry's gated secondary method | `Test-LmL35` | build | AUTO, proven |
| L36 | a telemetry metric name that matches nothing | `Test-LmL36` | build, repo | AUTO, proven |
| L37 | the stop watcher goes blind to the register on a multi-config schedule | `Test-LmL37` | build, repo, session | FIXED 2026-10-28; AUTO, proven |
| L38 | a save summary that keeps one country record per definition | `Test-LmL38` | build, repo, session | AUTO, proven |
| L39 | a replaced vanilla file that loses a DLC gate | `check_dlc_gates.mjs` | every build | AUTO, proven |
| L40 | vanilla script that names a rung-0 key or a renamed method | `emit_vanilla_refs.mjs` scan; `Test-LmL40` | every build; session | AUTO, proven |
| L41 | a game paused by input looks like a healthy run | the observer's frozen-date stop and resume; waiter FROZEN (exit 5); `Test-LmL41` | harness, session | AUTO, proven (the recovery live 2026-10-28) |
| L42 | a run lost to the observer's landing guard after an early-death fresh restart | `Test-LmL42` | session | AUTO, proven; fixed |
| L43 | a save summary reads a country's trend ring by position, not by its index | `Test-LmL43` | build, repo | AUTO, proven; fixed |
| L44 | a run that completes while its save summaries stopped part-way (the archiver stopped on low disk) | `Test-LmL44` | session | AUTO, proven; the harness side open (BACKLOG) |
| L45 | a journal entry in the old syntax (complete / invalid / fail) ships dead on a game that dropped it (1.15); widened: an entry without the `activation_description` every 1.15 entry carries | `Test-LmL45` | every build | AUTO, proven; fixed |
| L46 | a save summarised against another game version's tables: goods keyed by position, one place off from copper on (1.15) | `save_state_summary.mjs`'s own version check (throws) | every summary | AUTO, proven; fixed |
| L47 | vanilla's journal-entry-conditional AI desire (the five-year plan, the Tsar's reforms, Metternich) dropped on every rung, each its own building with one tier value (1.15) | `Test-LmL47` (`emit_ai_value_adds.mjs --check`) | every build | AUTO, proven; fixed |
| L48 | a count of a building group's LEVELS that sees the crafts (light industry, manufacturing or a variable group), each craft level a tenth of a factory's workers and nearly free (1.15; IP4's promise since 1.13) | `Test-LmL48` (`tools/lint_group_levels.mjs`) | every build | AUTO, proven; fixed |
| L49 | a field of a tiered industry's vanilla building that the tier split drops or changes (1.15's conditional ai_value was one) | `Test-LmL49` (`tools/lint_building_blocks.mjs`) | every build | AUTO, proven; clean |
| L50 | a launch whose store lookup failed lists every DLC, mounts none, and plays on without any DLC content | `Test-LmL50` (`tools/testbed/dlc_mounts.mjs`); the heartbeat's `DLC (L50)` line | session; the smoke check | AUTO, proven; the harness remedy open (BACKLOG) |
| L51 | a data-system function the installed engine no longer registers: the telemetry line or loc string prints with the field empty (1.15.1's `GetCountryTradeCapacity`) | `Test-LmL51` (`tools/lint_data_functions.mjs`) | every build, repo-side | AUTO, proven; fixed |
| L52 | a save field a game update re-tokenised melts under rakaly's older token table as `slava_token_N` / `__unknown_0x…`, and the summary reader counts zero without a warning (1.15's formation travel paths, F270) | `Test-LmL52` (`formation_paths.mjs`): a writer self-test on a 1.15-shaped travel path (repo-side) and, with `-Session`, a run of 20+ summaries with no moving formation fails | repo + session | FIXED 2026-12-18 — summary v23 counts moves by structure; pre-v23 1.15 summaries stay blind (the detector fails them, `wall_clusters.mjs` calls them unobservable) |
| L53 | a shipped script or localization file without its UTF-8 BOM: the engine reads it and logs `should be in utf8-bom encoding` on every load (mods 1.1.0–1.1.1: `01_industry.txt`, `06_urban_center.txt`, written back BOM-less by `emit_ai_value_adds.mjs`) | `Test-LmL53` (`tools/lint_bom.mjs`) | every build | AUTO, proven; fixed |
| L54 | a short run measured on one book and the century then played on another: both build, play and report, and the short run's reading is quoted for the century's book (the same-book rule, §10.118) | the gate in `tools/testbed/lib_same_book.ps1`, called by `run_schedule.ps1` at plan time and around a continuation's build (throws); `Test-LmL54` proves the gate exists and trips, on `tools/testbed/fixtures/same_book/` | harness; repo, every build | AUTO, proven (the run loop with a stubbed build and observer); not yet run with a real build and game |
| L55 | a ledger reader that walks every industry of the book counts the tiered deposits as manufacturing (and vanilla's mines as tier-0 rungs on a vanilla run): the report reads, nothing fails (F285 §3: below-best 46.0% for 26–28.5%) | `Test-LmL55` (`tools/lint_ledger_industries.mjs`): every reader the ledger fill runs takes `lib_industries.mjs`'s manufacturing list or an `L55:` marker | repo, every build | AUTO, proven; fixed |
| L56 | a research entry whose source cannot exist: it counts a method no building offers any more (the mod 1.2 deposit rungs: railways, flash freezing) or a rung its own technology unlocks (navigation; combustion engine's diesel source), reads 0 for ever and never ticks (F286 §2, F287 §1) | `Test-LmL56` (`tools/lint_research_sources.mjs`): every source a research bar compares, walked to buildings and methods the build defines; fails a book with `research_events.require_live_sources`, lists an older book's as known | every build | AUTO, proven (`--strict` fails on `mod_m12c`); fixed in `m12d-first` |
| L57 | a rung's main method is rebuilt from recipe fields and loses a non-goods effect of its vanilla method: the mod loads, the good sells and only the treasury is short (the tiered gold mines minted nothing, F296) | `Test-LmL57` (`tools/lint_rung_effects.mjs`) | every build | AUTO, proven; fixed in `1.2.d2`, KNOWN in earlier 1.2 books |
| L58 | one emitter writes vanilla's copy of a file over another emitter's: the book's dam slots vanished from the map and the engine built dams without a cap in every mod 1.2 century (F298) | `Test-LmL58` (`tools/lint_map_slots.mjs`) + in `build.ps1` `lint_emit_trace.mjs` and `emit_ai_construction.mjs --check` | every build | AUTO, proven; fixed in `1.2.d2.1` |
| L59 | a goods or employment line of a production method outside its `building_modifiers`: the engines of 17 factory power lines sat in the state pollution block, and the game charged neither them nor the tools they replaced in every mod 1.2 book to `1.2.d5` | `Test-LmL59` (`tools/lint_pm_modifier_scope.mjs`) | every build | AUTO, proven; fixed in `1.2.d5.1` |
| L60 | a telemetry block that crashes the engine: the treasury block's budget-panel lines over every country killed game 1.15 on its firing days (heap corruption caught in the allocator), 42 of 91 game deaths in the 1.15 sessions | `Test-LmL60` (the generator must refuse every removed metric) | every build and batch gate | AUTO, proven; the block removed in telemetry v18 (2026-12-18) |
| L61 | a vanilla production method our numbers removed from the game: Elastics, dropped in every 1.2 book for a negative fabric input, said in one build-log line | `Test-LmL61` → `lint_lost_methods.mjs` on the built mod | every build and preflight | AUTO, proven; Elastics itself still open in `1.2.d10`–`1.2.d13` (WARN) |
| L62 | a harness feed that overwrites the player's save: the continuation feed copied an observer save over the file the continue pointer named, the user's manual Egypt save (2026-12-23) | `Test-LmL62` (runs `lib_save_feed.ps1` on a throwaway folder; reads `run_observer.ps1`) | every build and batch gate (repo-side) | AUTO, proven; the engine loads the harness's own pointer (probed in-game 2026-12-23) |

---

## What no script checks

Walk these by hand. The `preflight` skill (`.claude/skills/preflight/SKILL.md`) carries L3 and L10.

- **Before a batch.** L3: size every scope at the run's end date, not at 1836. L10: is a batch already running? L11: resolve every tag a
  schedule names against the game files (`Test-LmL11` checks it is a country; whether it is the country you mean stays yours). L37: a broken run's `STOP` abandons the next run whatever its setup — on a multi-setup
  schedule whose configs should not stop one another, do not arm the stop watcher.
- **While a batch runs.** L10: queue every edit on the build path. L26: an in-game date that falls more than two years between two
  readings of one run is a second campaign — stop and relaunch. L29: never `tail -F` a live harness log. L41: an in-game date unchanged
  for 15 minutes while the game runs is frozen — the observer stops and resumes it; the waiter's FROZEN (25 min) means it did not, so read
  the run's `run.log` and look for `Paused: true, PlayerID: 1`. L40: count the vanilla-path
  `is_production_method_active` lines at the smoke check.
- **After a batch.** `preflight.ps1 -Session`. L9: `error_log_lines` is the run's own window from 2026-10-28 (an upper bound before;
  `-Session` says which sessions carry another run's lines). L23: count non-telemetry log lines as distinct tuples. L19: an orphaned
  `victoria3.exe` is invisible from the session that left it — `preflight.ps1 -RepoOnly` names it before the next batch.

---

## Adding a landmine

When a run surfaces a new one:

1. **Write the entry here first** — the ID (the next free number; check the register before claiming one, and never reuse or renumber an
   ID), the defect, how it was found, the fix idiom and the numbers. Link to BUGS_AND_FIXES for the root cause and to FINDINGS for the
   measurements rather than restating them, so the two cannot drift. Add the row to the register.
2. **Write the detector** as `Test-Lm<ID>` in `tools/preflight.ps1` and register it in `$CHECKS` (`Artifact = $true` if it needs a built
   mod). Read the emitted artifact, not the generator.
3. **Prove the tripwire trips.** Break the thing on purpose, watch preflight fail, revert, watch it pass, and record the proof in the
   entry. A guardrail that has never failed is not known to work. Run it the way the scheduler does too —
   `powershell -Command "Set-StrictMode -Version 2.0; & '.\tools\preflight.ps1' -RepoOnly -Only <ID>"` — because `run_schedule.ps1`'s
   StrictMode is inherited, and a check that passes by hand can throw there and stop a batch at its gate (BUGS_AND_FIXES 2026-10-28).

**A detector that can be code becomes code.** A manual step is one that gets skipped, and the failures in this file are the ones nobody
notices being skipped. L3 and L10 are manual because the information is not available at build time, not because the check was
inconvenient.

**Traps this register has already hit while writing detectors:**
- **It must be able to fail.** Refuse to report success over an empty population (`assertNonTrivial` in `verify_start_techs.mjs`, L14).
  Parse BOM-tolerantly and never swallow a parse error in a silent `catch` (L36). A silent skip is indistinguishable from a check that ran.
- **Prove it against every book and every session shape it will meet.** L13 was proven on one book and failed the other with eight false
  positives on its first build.
- **A check that reads a narrower key than the code it guards passes for the wrong reason** (L13 per industry where the property is per
  vanilla method group; L14 per `vanilla_pm` where placement is per alias set). When a key widens, sweep every consumer.
- **It must not cry wolf on a designed outcome** — runs in flight (L12, L17), stopped stubs (L12), accepted residuals (L33), floods of
  identical lines (L28). A detector that always fires is not read.
- **A walk over `tools/testbed/` skips `tools/testbed/sessions/`**: those scripts are frozen copies, and sessions are never rewritten
  (L25, L27).
- **PowerShell.** Register the verdict with `Add-Result`; a returned hashtable prints into the output stream and is never counted, so
  preflight once reported PASSED under a visible FAIL (L36). Call node as `& cmd /c "node ""<tool>"" … 2>&1"`, or have the tool print its
  verdict to stdout and signal only by exit code: `& node … 2>&1` under the Stop preference wraps a stderr line in an ErrorRecord and throws
  (L14, L31, L38). Variable names are case-insensitive, so `$T` and `$t` are one variable (L35). `run_schedule.ps1` runs under StrictMode,
  which reaches preflight through `&`: read optional properties through `PSObject.Properties`, or a missing one throws and blocks a launch
  (L36).
- **A watcher matches failure, process death and stall, not only success** (L21).

---

## The entries

### L1 — a named country tag with no existence guard

**Defect.** `c:TAG` on a country that no longer exists does not evaluate to false in Jomini; it raises `Invalid right side during
comparison 'c'`. Tags valid in 1836 are often gone by 1900, so a metric that names countries starts erroring mid-campaign and never
stops. Inside `every_market` the cost is dead tags × markets × dump dates.

**Found.** 2026-08-06: 574,455 `error.log` lines over one campaign, 48,659 naming our telemetry (BUGS_AND_FIXES 2026-08-06; the rule is in
TESTBED_METRICS).

**Fix idiom.** `Get-GuardedOwnerLimit` in `telemetry_lib.ps1` — `limit = { OR = { AND = { exists = c:GBR owner = c:GBR } … } }` — and
`Get-GuardedCountryBlock` (`if = { limit = { exists = c:X } c:X = { … } }`) to enter a named country's scope; or filter on a property
instead of identity.

**Detector.** `Test-LmL1` (build): a brace-depth scan of the emitted `on_actions` and `events`; a tag use is legal only if `exists =
c:<same tag>` is asserted in its block or an enclosing one. Not judged: tags inside loc strings (data functions, resolved by another
subsystem; the count is printed), and the files `emit_vanilla_refs.mjs` regenerates from vanilla (vanilla's own `c:TAG` uses, recognised
by their header line).

**Proven.** The hand fix covered 6 sites; the detector's first run found 13 more, including a `this = c:TAG` form.

**Residual.** The guard took comparison errors from 48,659 to 0 in the first guarded campaign, but it cannot silence `Failed to find
country!` from `eventtargetlinks.cpp`: `exists` must resolve the link to test it. That left 194 lines over 46 in-game years, all `QIN`
(L11). Read the rule as zero comparison errors; a `Failed to find country` count beyond a few hundred is the signal.

### L2 — a data function written as script

**Defect.** Data functions (`GetGoods('grain')`, `THIS.GetCountry.GetGDP`) live only inside the quoted text of a `debug_log`. Written as
script they are a parse error, and the engine abandons the file from the error onward: one `limit = { is_goods = GetGoods('grain') }` took
every dump defined below it, and the run harvested nothing (BUGS_AND_FIXES 2026-08-02).

**Detector.** `Test-LmL2` (build): `Test-TelemetryScript` from `telemetry_lib.ps1` — strip the quoted strings; no `Something(` and no `[`
may remain — over the emitted `on_actions` and `events`. The generator runs the same function on its own text; preflight's pass is the one
that survives someone bypassing the generator.

### L3 — a scope that is bounded today and unbounded in 1900

**Defect.** Which market a country belongs to changes. A per-pop sweep keyed on `market = c:BEL.market` covered 178 pops in 3 states in
1836; by 1850 Belgium had joined the British market, the sweep tried to emit 20,686 lines and 5,212 survived the ring — a 75% subset chosen
by ring position, every line individually valid (BUGS_AND_FIXES 2026-08-03).

**Detector.** MANUAL. None is possible: how many markets a scope covers is a property of the campaign, not of the script. Size every scope
at the run's END date with an untruncatable script value, not by counting the sweep's own lines. Anything keyed on one country's market is
the shape to distrust.

### L4 — two heavy sweeps in one tick

**Defect.** The game's log is a 5 × 512 KB ring shared by every run. One unphased dump was ~1.96 MB, and 6,015 telemetry lines rotated
away before any poll could read them; no poll rate fixes that. Phasing spreads the burst, and stacking two heavy blocks on one date brings
it back (origins on phase 0 with market goods: 5,980 of ~6,000 lines lost; TESTBED_METRICS).

**Detector.** `Test-LmL4` (build), advisory: in the emitted telemetry it counts nested iterations (`every_market_goods`,
`GetMarketBuyOrdersBreakdown`, `every_scope_building`, `every_scope_pop`) per trigger date and WARNs when a date carries more than one. A
WARN is a prompt to check the phasing: how many lines a sweep writes depends on how many markets exist on that date, which no build can
know.

### L5 — a telemetry spec key the scheduler never passes on

**Defect.** `run_schedule.ps1` rebuilds each run's telemetry spec from an explicit key list. A key `Read-TelemetrySpec` reads but the
scheduler does not pass on reaches neither the builder nor the mod; the metric falls back to its default and the run looks as if the metric
failed.

**Found.** 2026-08-05: a probe's `breakdown_dates`, `breakdown_tags`, `wide_dates` and `wide_tags` emitted nothing. 2026-08-06, by this
detector: `origin_goods` was threaded nowhere. `20260801_225108_paper-be20-n3` asked for `paper, wood, sulfur, dye, tools, steel, clothes,
silk, tea, coal` and measured the hardcoded default, so wood, sulfur and dye were never instrumented and glass, iron and opium were logged
unasked. A warning comment already sat on that key list.

**Detector.** `Test-LmL5` (build, repo): every key `Read-TelemetrySpec` consumes must appear somewhere in `run_schedule.ps1`. A mention
test, not a parse of the two hand-kept lists: a key mentioned nowhere is certainly dropped.

### L6 — telemetry reads a script value nothing defines

**Defect.** An undefined script value does not error; it reads zero. A run logged standard of living = 0 for all ~285 countries, with the
urban-centre figures on the same line correct, because `v3tb_solw_*` lived in a probe values file emitted only when a probe metric asked
for it (BUGS_AND_FIXES 2026-08-02).

**Detector.** `Test-LmL6` (build): every `ScriptValue('v3tb_*')` the emitted telemetry reads must be defined in an emitted
`common/script_values` file. Only our own names are judged.

### L7 — a control arm carrying gameplay content

**Defect.** A control may vary only its telemetry (CLAUDE.md §5.1 rule 3). A reader of `{kind: control}` in a schedule must be able to
assume vanilla without opening the build. A day of measurement (2026-08-05, F32/F33) ran on the full mod when the question was about the
base game (BUGS_AND_FIXES 2026-08-06, the provenance entry).

**Detector.** `Test-LmL7` (build, and before the control arm's early exit): identify the arm by the built mod's metadata id; a mod claiming
`com.yurcick.v3_testbed_control` may emit only `.metadata`, `common/on_actions`, `common/script_values` and `events`. Anything else fails
by name.

**Generator side.** `build.ps1 -ControlOnly` throws when handed a config with gameplay content (`pop_need_weight_mult`). Vanilla +
telemetry + one declared change is the overlay arm (`-Overlay`, id `com.yurcick.v3_testbed_overlay`; TESTBED_OPERATIONS §2.2), which L7
does not judge. The check keys on the arm being named honestly: an arm that carries content while borrowing the control id is what it
catches.

### L8 — the emitted telemetry changed and the schema version did not

**Defect.** A finding cites the telemetry schema version it was measured under. `TELEMETRY_VERSION` is bumped by hand and forgotten by
hand: the emitted script changes, the number stays, and two sessions that were never comparable look comparable.

**Detector.** `Test-LmL8` (build, repo): hash the canonical telemetry — every metric the library knows turned on (the list read from the
library's own source), dates, tags, token and build stamp pinned — and compare with `tools/telemetry_fingerprint.json`. Hash moved, version
not ⇒ FAIL; version moved, hash not ⇒ WARN.

**On a FAIL, decide.** Breaking → bump `$script:TELEMETRY_VERSION`, record it in the TESTBED_METRICS table, tag the affected findings, then
`-UpdateFingerprint`. Not breaking → `-UpdateFingerprint` and say so in the commit. The hash does not move on a game patch: it hashes our
generator's output (ON_GAME_UPDATE).

### L9 — reading the shared log ring without filtering by the run's own identity

**Defect.** The game's logs are a ring shared by every run and rotated at startup; anything read from them must be filtered by the run's
own identity, or it reads a previous session's output as this one's. A run measured 313,508 error lines, none of them its own: they cited
`zzz_v3tb_telemetry.txt:20954` while its telemetry file was 41 lines long (BUGS_AND_FIXES 2026-08-06).

| reader | filtered by | state |
|---|---|---|
| telemetry lines | the per-run token | fixed |
| the in-game clock | the line's own `[HH:MM:SS]` | fixed (it had discarded a successful resume verdict) |
| `meta.json` → `error_log_lines` | the line's own `[HH:MM:SS]`, inside the run's start-to-end window (wrap-safe; an unstamped line goes with the entry above it); `error_log_foreign_lines` beside it | fixed 2026-10-28; earlier sessions hold the raw mirror line count |

The smoke check reads the run's own window instead: `batch_heartbeat.sh` keeps the error lines stamped between the run's start and now,
wrap-safe across midnight (TESTBED_OPERATIONS §4.1); `je_tally.mjs` windows the debug mirror by the run token's position.

**Since the L28 rotation handling** (September) a run's mirror starts at the game's own rotation, so it holds only the run's lines: all 39
runs checked of the alternating batch and `b-gradient-4x3` pass, and their recorded `error_log_lines` equals the windowed count. The
2026-08-18 `canon-n2` mirrors do not: run 1 holds 1,060 lines of an earlier session (the first stamped 22:59:17 in a run started 08:41:40),
run 2 13,166 of run 1's. A mirror's duplicated chunk (L28) is still counted, being stamped inside the window: L28 names those runs.

**Detector.** `Test-LmL9`. Repo half (build, batch gate): the three fixes are present (the token filter in `summarise.ps1`, the timestamp
regex in `run_observer.ps1`, and `$errorLines = $errOwn` — the windowed count). It catches someone deleting a filter, not a new unfiltered
reader. Session half (`-Session`): every run's mirrored `error.log` holds only lines stamped inside its own window, or the run is named
with its foreign line count. **Proven** 2026-10-28: the session half fails `20260818_084128_canon-n2` (both runs) and passes the three
later sessions; the repo half fails with the raw count restored.

### L10 — editing the generator while a batch is running

**Defect.** `run_schedule.ps1` rebuilds the mod before every run, so an edit to `build.ps1`, an emitter, `telemetry_lib.ps1`, a setup's
config or any file under `tools/testbed/**` lands in run 2 but not run 1, and the arms stop being comparable — the one failure a control
design cannot survive. Cosmetic edits count (a schema-version bump). Preflight walks `tools/testbed/**/*.mjs` (L25, L27), so even a new
analysis script is on the batch's build path: one added mid-batch on 2026-09-09 failed L27 at the next run's build and the scheduler
aborted the schedule after one run (BUGS_AND_FIXES 2026-09-09).

**Detector.** MANUAL: the build cannot tell whether a batch it belongs to runs beside it. Queue the edit until the session reports
`SCHEDULE DONE` (CLAUDE.md §5.1 rule 7); run `preflight.ps1 -RepoOnly` before committing any `tools/testbed` file while a batch plays. A
frozen copy of a config — the usual mitigation against another session editing it mid-batch — is a new alternate and needs its tree twin
(L20).

### L11 — a named tag that is not the country you think it is

**Defect.** A metric names countries by tag. A tag that resolves to no country covers nothing and errors every tick; a tag that resolves to
a different country covers the wrong one and looks healthy.

**Found.** 2026-08-06, in `market_goods_wide`'s 50-tag list:

| tag in the list | what it actually is | intended |
|---|---|---|
| `QIN` | no country — no definition exists | the Qing, `CHI` |
| `COL` | British Columbia (`capital = STATE_BRITISH_COLUMBIA`) | Colombia, `CLM` |

So the wide sweep never covered the Qing, and F33's "first telephone production anywhere" is first among the 48 tags that resolved
(FINDINGS F33's own note). The same hour, `DNK` was assumed to be Denmark: it is an African minor owning `STATE_EQUATORIA`; Denmark is
`DEN`. `QIN` is still in three old schedules: `debut_good_full_v11.json`, `vanilla_retest.json`, `vanilla_retest_2.json`.

**The same hazard with names.** `PMR_JE` lines carry the country's display name, not its tag, and a country renames itself mid-campaign
(Britain became the "British Republic" in 8 of the 30 phase-1 runs, F107). `je_tally.mjs` and `fill_research.mjs` join through curated
alias maps; a name the map does not know is dropped, never guessed.

**Detector.** `Test-LmL11` (build, repo, every batch gate): every tag in every schedule's tag lists (any key `tags` or `*_tags`, at any
depth) must be a country in the game's `common/country_definitions/*.txt` (and the mod's, if it ever has any). A schedule that already
RAN with a bad tag keeps its record and names the tag in `_l11_known_bad_tags` (`{tag: why}`), which is printed, not failed: the three
`QIN` schedules and `state_probe_1848.json`, whose `TWO` was meant as the Two Sicilies (`SIC`) — found by the detector's first pass.
That catches `QIN`, not `COL` — only a human comparing intent against `capital = STATE_…` catches that, so a tag list should carry a
note naming each unobvious tag. Resolve a tag against the game files before believing it. **Proven** 2026-10-28: the four schedules fail
it until their records name the tags; a scratch schedule naming `QIN` fails it after.

### L12 — savegames reaped without a readable summary

**Defect.** The savegame instrument archives each autosave, melts it, writes one summary JSON and deletes the save. That makes the summary
the record: a save reaped without a readable summary is evidence that exists nowhere else, and a re-run is a different world. Every other
signal stays green, and an empty disk reads as success.

**The design the detector holds in force.** `harvest_saves.ps1` writes to a temp name, verifies the artifact (gunzips, parses, requires a
`save_summary_version`, a `provenance.date` and ≥ 10 countries), renames it, and only then deletes the `.v3`; a save that fails is kept,
with a `.err` beside it; the newest save of every run is kept for good (~57 MB a run against ~4 GB for the full set).

**Detector.** `Test-LmL12` (session): for every ended run with a `saves\` folder, require a non-empty `save_summaries\`, read one summary and
require a version (a folder of zero-byte files counts perfectly well), reject leftover `.partial.json.gz`, report `.err` files, and require
at least one `.v3` kept. Runs in flight are not judged. A run whose `archive.log` reads `ARCHIVE DONE - 0 saves` (a stopped 1836 stub)
is skipped and the skip printed; "an empty `saves\`" is not the test, because a full reap without summaries looks the same.

**Proven.** `save_summaries\` renamed away ⇒ FAIL; every save reaped ⇒ FAIL "the escape hatch is gone"; restored ⇒ PASS; the stub skip
holds on `20260915_002935` and `20260916_122445`, while run 1 of `20260916_122445` with its summaries renamed aside still FAILs. Two
harvester bugs that would have produced this signature under a reap-first design: BUGS_AND_FIXES 2026-08-11.

### L13 — a starting factory converted onto a tier its own production method contradicts

**Defect.** The 1836 start converter maps each vanilla factory onto a rung by its active main method. When the mapping fails, the factory
passes through on the vanilla building key, which some rung still owns, and lands there whatever it was running. The build, the linters
and `Invoke-ModChecks` pass, and `start_baseline.json`'s `unmapped` drift alarm reads 0, because a factory whose base key is absent from
the map is never examined at all.

**Found.** 2026-08-12: 98 of 327 starting factories sat one or two tiers off their own methods (ROADMAP.md, the L13 entry under *Deferred
fixes*).

**Still masked, not fixed.** `Get-SplitMaps` in `tools/history_lib.ps1` keys the base-building map on each industry's first rung. Every
canon industry's first rung carries the vanilla key, so conversion works; a book that mints a rung below the vanilla one breaks it again,
silently and at the same scale. The detector is what catches that.

**Detector.** `tools/lint_start_conversion.mjs <mod> <config>` (lint, throws), against the emitted history and the vanilla files:
COVERAGE — every vanilla main method maps to some rung (its own or a `vanilla_pm_aliases` entry), asked once per vanilla method group, with
ruled-away and power-bloc-gated methods exempt; PLACEMENT — a method absorbed as an alias may not shift its factory more than a third of
the ladder; KEYS — every `building=` in the emitted history is one the config defines. A mismatched mod/config pair reports every stray key,
so the tool prints the pair it compares. A factory on a rung that lacks its method also fails `lint_pm_combos.mjs`'s history check.

**Proven.** Stripping one alias fails it, naming the method and the industry. Its first run found a real case (automotive's last method
converted onto the first rung).

### L14 — a country starts with a building its own technologies cannot unlock

**Defect.** The engine places what history tells it and never audits that against the country's technologies, so a great power can start
owning a factory it could never build, and the economy diverges from vanilla for a reason no log names.

**Found.** 2026-08-12, once L13's fix let conversion work: BEL, FRA, GBR, PRU and USA owned a tooling workshop gated on a technology of
ours that had replaced vanilla's `mechanical_tools`. The fix named it in our starting grant, as vanilla names the three technologies its own
1836 map needs.

**The gate binds every building, whoever owns it.** A history `create_building` is checked against the state's own country; `add_ownership`
is not consulted (F68; CLAUDE.md §5.4). An exemption for foreign-owned buildings once switched this detector off and broken start rules
shipped green — its evidence was a snapshot taken a year late, after the engine's own provisioning had built the port. Do not reintroduce
an ownership exemption without a reading taken at 1836.2.1.

**Detector.** `Test-LmL14` (build): `tools/verify_start_techs.mjs <mod> --vs-vanilla` over the emitted history (ours is the only history
the engine reads). It resolves each building's and method's `unlocking_technologies` against vanilla plus our files, expands
`add_era_researched`, reads every method that lands on a rung (its `vanilla_pm` and its `vanilla_pm_aliases`), and reports per country.
It demands no new gap rather than zero: vanilla itself fails on three countries, and the same analysis runs unchanged against the game's
directory. L14 and L15 share `startSets()`, one definition of what a country starts with, per-country extras and guarded grants included.
N/A on an instrument arm (L15).

**Proven.** Deleting the two grant lines ⇒ FAIL naming GBR, FRA and BEL; a NET-owned `port_steam` injected into DEI's territory ⇒ exit 1
naming `screw_frigate`. The alias blind spot (a rung checked only against the method it is named for) and an allow-list that hid the
failing technology were fixed on 2026-08-31 (BUGS_AND_FIXES 2026-08-31).

⚠ **Three ways it reported a false answer before it worked:** it passed vacuously on wrong tag regexes (hence `assertNonTrivial()`); it
failed 24 countries spuriously by reading only `add_technology_researched` (most of the grant is `add_era_researched = era_1`); and it lost
its own error message through `2>&1` (the tool now prints its verdict to stdout and signals only by exit code).

### L15 — a country silently loses a starting technology vanilla gives it

**Defect.** The user's rule of 2026-08-12: every production method vanilla runs in 1836 stays, and the country running it holds its
technology (§10.55). We replace `common/scripted_effects/00_starting_inventions.txt` whole, so a transform that drops a line removes that
technology from a whole starting tier — and starting-tech tiers 1 and 2 get most of their set from `add_era_researched = era_1`, so moving a
technology out of tech era 1 silently withdraws it from 59 countries. The first symptom is a method a great power can no longer run.

**Detector.** `Test-LmL15` (build): `verify_start_techs.mjs <mod> --diff-vanilla` over the emitted files. It expands the era shorthand
against each side's own era assignments (the whole hazard is that ours differ) and includes the per-country `add_technology_researched`
extras 81 countries carry. It FAILs on any loss and reports the gains grouped, so an unexpected one is visible.

**Proven.** Deleting `add_technology_researched = railways` from the starting-tech tier-1 grant ⇒ FAIL naming FRA, GBR, PRU and USA.

**Instrument arms.** L14 and L15 read our own grant, which a control or overlay arm does not emit, so they report N/A — keyed on the built
mod's metadata id (`Get-InstrumentArmSkip`, L7's mechanism), never on the grant file being absent, which must stay a FAIL for a content mod.
Before that skip existed the control arm could not be built at all (2026-08-12 to 2026-08-13).

### L16 — a schedule key honoured in `defaults` for some fields and silently dropped for others

**Defect.** `dump_dates` was read from the run only (`Val $r "dump_dates" @()`) while `tags` and `metrics` fell back to `defaults`, so a
defaults-level `dump_dates` did nothing and every run fell back to one computed dump date instead of twelve. A per-decade series became a
single endpoint.

**Found.** 2026-08-13, by luck: the `-WhatIf` line printed `dumps: 1935.1.1`. Outside L5's reach — dump dates reach the observer as
`-DumpDates`, not through the telemetry spec.

**Detector.** `run_schedule.ps1` (harness, at batch start, before anything is built): `dump_dates` falls back to `defaults` like its
neighbours, and the scheduler throws on any `defaults` key not in `$KNOWN_DEFAULT_KEYS`, naming it (keys prefixed `_` are comments). A new
defaults key must be added to that list and threaded through, or the batch refuses to start.

**Proven.** A real schedule passes `-WhatIf`; the same schedule with a `dump_dates_typo` key in `defaults` throws, naming it.

### L17 — a run that failed is recorded as `ok`, and the arm count silently shrinks

**Defect.** The scheduler took a run's status from the observer's exit code alone, and the observer exits 0 when it abandons a run
(watchdog timeout, STOP file, a resume given up on). A run that reached 1851 of a planned 1936 counted beside three that reached 1936 — an
`n=4` that was `n=3` — while the run's own `meta.json` held every fact needed (`reached_ingame_date`, `until_date`, `self_quit`,
`abandoned_reason`).

**Found.** 2026-08-13, run 4 of `20260813_083557_vanilla-vs-mod-n4` (crashed at 1851.1.27, recorded `ok`). The generating cause of the
retrospective n-corrections in SESSION_VERDICTS: `techtree-full-n3` and `wages-n3` are n=2, `vanilla-retest`'s nineteen runs are sixteen
probes and three failed resumes, `canon-ports-n2` is n=1 for the century.

**Detectors.** (1) `run_schedule.ps1` reads each run's `meta.json` and records `partial(<date>)` instead of `ok`. (2) `Test-LmL17`
(session): every ended run must have reached its `until_date` with an empty `abandoned_reason`. It does not judge why — a STOP is a
shortfall for counting too, and the reason belongs in the session's VERDICT — and runs in flight are counted, never failed. (3)
`lib_runs.usableRuns` is the only definition of a usable run and prints what it drops (CLAUDE.md §3.5).

**Proven.** PASS on `20260817_225120_port-ramp-monthly-n3`; FAIL on `20260817_152516_anchorage-netseed-n1`, a run stopped by the STOP file.

### L18 — a tier that cannot break even at any price the engine can produce

**Defect.** The engine's price band stops at 175% of base. A rung whose base recipe cannot cover its inputs and wages even there survives
only on subsidy and dies when the subsidy lapses.

**Found.** 2026-08-17, diagnosing F67 on the six-rung book: `building_port` ate 15.2 clippers to make 9 merchant marine (break-even 270% of
base). `lint.sh` could not see it: its tier map leaves out `no_mass_be` industries, and its test is circular — it compares a recipe with a
`target_be` the solver restated from that same recipe.

**Rule** (§10.63). Inputs at base, output at the band edge: THROW if `I_base / ((1 − wage_pct) · O_base) · 100 > 175`, wages included. A
ratio below 1 is not the trigger: an early rung may destroy value at base prices when realised prices carry it, and only the unreachable
case is forbidden. Shipyards are not exempt. Recompute from the goods block; never implement it as a bound on `target_be`.

**Detector.** `tools/lint_solvency.mjs --config <book>` (lint, throws): every tier of every enabled industry, priced from
`tools/goods_prices.tsv`. A disabled industry is vanilla's and skipped; the canon has none.

**Proven.** `--census` on the six-rung book named exactly the port (270%), the railway (217%) and synthetics (208%), and stayed silent on
three rungs that destroy value at base but stay reachable (power 158, Bessemer steel 139, steel 135) — the three passing are part of the
proof.

### L19 — an orphaned game process makes the next run fail instantly, and nothing says so

**Defect.** The observer calls `Stop-Process -Force`, logs a clean stop — and the game outlives it. The game is single-instance, so every
later run fails at once, its `run.log` holding one line from the tidy-up path (`restored content_load.json + pdx_settings.json`) that reads
as an orderly shutdown; every visible signal blames the config. The orphan is invisible from the session that left it.

**Found.** 2026-08-17: `canon-ports-n2` run 2 was stopped with the STOP file, the game (PID 8420) kept running, and the next schedule's run
failed 20 s in (SESSION_VERDICTS, `20260817_145526_anchorage-netseed-n1`). It struck again in the L29 incident: 48 runs burned.

**Guards in place.** The observer refuses to start while any `victoria3.exe` runs and throws naming the PID — it never kills it, because the
process may be another session's run or a game the user is playing. `run_schedule.ps1` aborts after two consecutive instant failures
(observer exit non-zero under 90 s after launch), with an ALERT naming L19/L29. L17 drops the dead runs from n.

**Built 2026-10-28.** A verified kill: every one of the observer's five kills goes through `Stop-GameVerified` — `Stop-Process`, wait up
to 30 s for the process to be gone, `taskkill /F /T` if not, wait again, and log the outcome either way (`verified gone after N s (kill k)`,
or an ERROR that it survived two kills). `Test-LmL19`: a running `victoria3.exe` FAILs the `-RepoOnly` batch gate (so `run_schedule.ps1`
stops before it creates a session) and WARNs in a build; it never kills anything. **Proven** with a stand-in (`ping.exe` copied as
`victoria3.exe`): the gate fails and names the PID, a build warns, and the verified kill takes all three paths — gone at once; a first kill
stubbed to do nothing, taken by `taskkill` (kill 2); a process that never reads as gone, reported as SURVIVED.

### L20 — an alternate config without its paired `tech_tree_options.<sfx>.json` cannot be built

**Defect.** `emit_techs.mjs` and `emit_research_events.mjs` derive the tree file from the config's filename (`mod_config.<sfx>.json` →
`tech_tree_options.<sfx>.json`; `MOD_CONFIG` outranks the argument), so an alternate config without its twin cannot be built. The build
fails in 3 seconds with a clear ENOENT — into `build.log`, which nobody reads while a batch is believed to run.

**Found.** 2026-08-18: a frozen byte copy of the canon (an L10 mitigation) had no twin; with L21 the batch sat idle for 6 h 40 min of an
overnight window, zero runs. Five of 21 alternates were unbuildable at the time.

**Detector.** `Test-LmL20` (repo), wired three times: `build.ps1` runs `preflight.ps1 -RepoOnly -Only L20 -Config <book>` before emitting
a file; both full walks in `build.ps1` pass `-Config`; `run_schedule.ps1` runs it per setup before the estimate. With `-Config`: PASS/FAIL
for that config, the FAIL printing the one-line `Copy-Item` fix; without: a WARN listing every unpaired alternate. It mirrors the
emitters' suffix rule, `MOD_CONFIG` included, and names the file the suffix came from.

⚠ Never fix it by falling back to the canonical tree: that pairs one book's buildings with another's technologies (BUGS_AND_FIXES
2026-08-12).

**Proven** on all four paths (2026-08-18): the repo survey WARNs the unpaired alternates; PASS on the canon; FAIL, with the build refused
before any emission, on an unpaired book; `MOD_CONFIG` overriding `-Config` FAILs against the overriding book's tree.

### L21 — a failed build hangs the scheduler instead of aborting it

**Defect.** A failed build blocked the scheduler before its exit-code test: `session.log` stopped at `building setup '…'` with no `BUILD
FAILED`, the harness sat at 9.5 s CPU for 6 h 40 min with no child, and `wait_for_session.ps1` reported RUNNING throughout. Any build
failure, from any cause, cost the whole window. The blocking mechanism was never identified (candidates: PS 5.1 `2>&1` on a native
command, `Out-File` holding the pipe, a console QuickEdit freeze); the fix is a timeout, which is right whichever it was.

**Found.** 2026-08-18, the L20 incident.

**Fix and detector.** `run_schedule.ps1` builds through `Invoke-BoundedBuild`: `Start-Process -PassThru` with output to files merged into one
`build.log`; `WaitForExit` bounded by `-BuildTimeoutMinutes` (default 10, against a ~7 s build); on expiry the child is killed as a tree
(`taskkill /T /F`; `Kill()` alone orphans node and robocopy); the verdict is the process's `ExitCode`, and a null exit code is a failure. A
failed or timed-out build writes `session.json`, prints `SCHEDULE DONE … [ABORTED]` (the waiter's wake-up marker) and exits 3; the run's
status is `build_failed` or `build_timeout`. `wait_for_session.ps1` returns STALLED (exit 3) when nothing in the session tree has been
written for `-StallMinutes` (20), and BAD SESSION (exit 4) for a path that does not exist or enumerates nothing.

**Proven** by breakage: an invalid config ⇒ `BUILD FAILED … (exit 1)`, exit 3 in 1 s; a hanging stub builder at a 1-minute bound ⇒ `BUILD
TIMED OUT`, exit 3 in 63 s, its child's survival marker absent. Two traps the proofs exposed: `Start-Process -PassThru` without `-Wait`
reports a null `ExitCode` unless the handle is touched (`$null = $proc.Handle` is load-bearing); `[string](Get-Content -Raw)` on an empty
file is null, not `""`, so `.Trim()` under StrictMode throws — exactly the timeout case, where the build wrote no stderr. The waiter's
first STALLED called a healthy run stalled (a mangled path, then an invalid regex), which is why a bad path is its own verdict.

**Rule.** A watcher that matches only success is indistinguishable from a broken one: every wait condition also matches failure, process
death and stall.

### L22 — a mod `effect` block on a vanilla on_action silently replaces vanilla's

**Defect.** An on_action's `events` and `on_actions` lists merge across files; its `effect` block does not. With two `effect` blocks for
one on_action the engine keeps the most recently loaded and discards the other, logging one line (`jomini_onaction.cpp:124 There is more
than one 'effect' defined using most recent: …`).

**Found.** 2026-08-18, in `error.log`: `zzz_pm_rehaul_wargate.txt` declared `on_monthly_pulse_country = { effect = { … } }` and, loading
last, replaced vanilla's 1,005-line monthly country effect (Ottoman and Portuguese succession, ruler-trait rolls, content for fifteen tags)
for the whole campaign. Only that day's sessions carry it: the three `wargate-*` probes and `canon-n2`. The gameplay consequence was
inferred from the engine's message, not measured.

**Idiom.** Register a named action: `on_monthly_pulse_country = { on_actions = { pmr_wargate_eval } }` and `pmr_wargate_eval = { effect =
{ … } }`, as the telemetry and diag files do (MODDING_NOTES).

**Detector.** `Test-LmL22` (build): in the emitted `common/on_actions/*.txt`, no top-level block that is a vanilla on_action may have a
direct `effect = {` child. The vanilla names are parsed live from the game, so a patch that adds one is covered; `on_`-prefixed is the
fallback on a machine without the game. Deliberately not a grep for the engine's warning, which needs a run.

**Proven.** The bare `effect` re-added ⇒ FAIL naming the file and the on_action, with the two-line fix; restored ⇒ PASS.

### L23 — a log line counted raw when a burst repeats it

**Defect.** `PMR_JE|<stage>|<tech>|<country>` is logged once per research-entry completion, and analyses counted lines. Canon-n7 run 1 to
1926 held 12,143 lines against 5,293 distinct `(stage, tech, country)` triples (×2.29), the excess packed into a few seconds — Yogyakarta
completing `percussion_cap` 16 times in one second, in byte-identical repeated blocks.

**Cause.** The log mirror's false rotation (L28, identified 2026-09-04): canon-n7 run 1 re-copied one chunk 16 times.

**Rule.** Count distinct identity tuples, never raw lines, and print the raw count beside the distinct one. A stage completes once per
country per technology, so a triple cannot recur. F73's firing counts were raw, and its magnitudes do not stand (FINDINGS F73).

**Detector.** The mirror half is L28's detector. The reader half is `Test-LmL23` (build, repo): every `.mjs` that parses `PMR_JE`
lines (emitters excluded) must de-duplicate through a set named `seen` (`seen.has` + `seen.add`), the shape all seven readers use — it
catches a reader with no de-dup set, not one keyed wrongly. `je_distribution.mjs`, the last raw counter, de-duplicates since 2026-10-28
and prints both counts (canon-n2: 10,030 distinct triples from 10,189 raw lines). **Proven**: with its old version restored the detector
fails naming it. A log line is evidence that something happened, never of how many times.

### L24 — a generator's own diagnostic text leaked into an emitted script file

**Defect.** `build.ps1`'s `Set-BuildingAiValue` returns a building block's lines and reported a note with `Write-Output`, which in
PowerShell joins the function's return value. The note (`note: building_power_plant = { has a complex ai_value block - not overriding`)
carried an unbalanced `{`, so every later block of two building files nested one level deeper. The build, every linter and
`Invoke-ModChecks` passed and the mod loaded; only 96 `Duplicated key note` lines in `error.log` showed it.

**Found.** 2026-08-19, at the five-minute smoke check of `aival-n4` run 1 (BUGS_AND_FIXES 2026-08-19). The refusal path had never run: no
power or railway rung had carried an `ai_value` before.

**Detector.** `Test-LmL24` (build): every emitted `common/**/*.txt` must end at brace depth 0, never go negative, and hold nothing at depth
0 but `}` or `<key> =` (`#` is a comment only outside quotes; a key may start with a digit, as vanilla's `1848_popular_radical` does).
Deliberately not a grep for `note:` — the next leak will use another word in another function.

**Proven.** The original line re-injected ⇒ FAIL naming the stray line and the brace imbalance; no false positives over the emitted files
of both builds of the time.

**Rule.** A function that returns content never reports through the success stream; use `Write-Warning` or `Write-Host`. A refusal path
that has never executed is not known to work.

### L25 — a summary reader globs `*.json.gz` and so reads the harvester's in-progress file

**Defect.** `harvest_saves.ps1` writes each summary as `<stem>.partial.json.gz` and renames it after verifying (the L12 discipline), but
that name ends in `.json.gz`, and every reader globbed `.json.gz`. Mid-harvest, a still-truncated temp file throws in `gunzipSync` and the
reader's `try … catch { continue }` skips the year silently; a complete, not yet renamed one is read twice, inserting a zero-delta year
into readers that diff consecutive years.

**Found.** 2026-08-20, from a `.partial` name in a smoke check. Finished batches are unaffected (no temp file survives a harvest).

**Fix.** `.filter(f => f.endsWith('.json.gz') && !f.includes('.partial.'))` in every reader.

**Detector.** `Test-LmL25` (build, repo): in `tools/testbed/**/*.mjs`, every `endsWith('.json.gz')` site must be matched by an
`includes('.partial.')` guard; `tools/testbed/sessions/` is skipped. Not a point-in-time check that the folder is clean — the race is
real only during a harvest.

**Proven.** PASS on the clean tree; FAIL naming `peek_run.mjs` with its guard removed. Its first run found a fifteenth reader,
`port_ramp_table.mjs`, which the hand pass over fourteen had missed. A glob is not a manifest.

### L26 — one run folder holding two campaigns, recorded as a clean run that reached its target

**Defect.** A crash-resume whose load fails begins a fresh 1836 game under `-handsoff` (MODDING_NOTES). If that game reaches the target,
`meta.json` says reached, self-quit, no abandon reason, and L17 passes. Readers keyed on the date take the later campaign by luck of filename
order; readers that diff consecutive files diff 1931 against 1837. The only symptom is a doubled wall clock.

**Found.** 2026-08-31: run004 of `20260830_191950_tier4-vanilla-ladder-n4` took 267.3 min against 135–146 for its siblings (BUGS_AND_FIXES
2026-08-31). Again on 2026-09-03 (`20260902_223037_ab3-n3` run001), because the observer's fix was dead code behind a misplaced brace
(BUGS_AND_FIXES 2026-09-03).

**Detector.** `Test-LmL26` (session): read every summary's `provenance.date` in filename order. A backward jump over 2 years ⇒ FAIL, a
second campaign; ≤ 2 years ⇒ WARN, one campaign whose archiver read several ring slots in one pass (`autosave_1.v3`, the older save, sorts
after `autosave.v3`). ⭐ A THIRD SHAPE since 2026-10-26: a jump over 2 years (≤ 10) in a run whose `run.log` says the resume feeder
"feeding the next-older original" ⇒ WARN, one campaign: a repeat crash within 5 in-game years makes the feeder (L32) load an older autosave, so the
replayed years carry two summaries each (rest20 run 5 of `20261023_161802`: 1914 → 1909; it used to FAIL here). Proven both ways the same day:
rest20 WARN, `20260830_191950` still FAIL.

**Proven.** FAIL on `20260830_191950` (naming the seam) and on canon-n7 run007; WARN on `port-ramp-monthly-n3`; PASS on
`20260829_152435_tier4-n1`. A sweep of the 74 sessions then holding summaries found one hit inside a published n (that run004; measured
harmless).

**Generator side.** `run_observer.ps1` stops a resume whose first tick is a fresh 1836 game (before 1837.1.1 when the run had passed it);
a fed older save landing years behind is by design (L32). The entry is not redundant with the fix: a generator fix says nothing about
sessions already on disk.

**Owed.** A live check: an in-game date that falls more than two years between two readings of one run means stop the batch and
relaunch, or the run plays the century twice. The 2026-09-03 case was caught that way by hand; `batch_heartbeat.sh` does not compare
readings.

### L27 — an industry loop that keeps the disabled industries

**Defect.** A `disabled: true` industry is handed back to vanilla but keeps its tiers in the config, and its rung-0 key is the vanilla
building. A rung→tier map built without the filter counts every vanilla port, shipyard and railway level as a tiered rung. Nothing fails;
the employment-by-tier panels are wrong.

**Found.** 2026-09-03, by the user reading the ab3 ledger: Britain's t0 employment climbed 0.16M → 0.83M while the real t0 rungs fell to
0.09M (BUGS_AND_FIXES 2026-09-03; F98 §2 and F99 §1 corrected there).

**Today.** Only three frozen books carry disabled industries (`canon-4rung`, `canon4-art`, `canon4-je`); the canon carries just its 17
tiered industries. The rule stays for those books' sessions and any future book (CLAUDE.md §5.3).

**Rule.** `cfg.industries.filter(i => !i.disabled)`, or `if (ind.disabled) continue;` as the loop's first statement.

**Detector.** `Test-LmL27` (build, repo): every industry loop in `tools/testbed/**/*.mjs` (`for (const x of …industries…)`,
`.industries….forEach|map|filter|flatMap(`) must mention `disabled` on its line or the next two; sessions skipped. This is what puts a new
analysis script on the batch's build path (L10).

**Proven.** An unguarded probe file ⇒ FAIL naming `_lm27_probe.mjs:2`; removed ⇒ PASS.

### L28 — the log mirror re-copied the current log on a false rotation

**Defect.** The observer's `Read-Tail` took "the file is shorter than my read position" as a rotation. `Get-Item` reads the directory
entry, which NTFS updates lazily for a file another process holds open, so the length sat below the position for seconds and the whole
current file was re-appended on every 250 ms poll. `V3TB|` telemetry was saved by the mirror's de-duplication, so TSVs and summaries were
right; every other line — `PMR_JE` completions, the game's event lines, the error mirror — was multiplied.

**Found.** 2026-09-04: run 4 of `canon4-je-n5` appended one 946-line chunk 27 times in eight seconds; canon-n7 run 1, 16 times
(BUGS_AND_FIXES 2026-09-04). F101's six-rung per-run counts are raw lines: canon-n7 run 1's 12,004 are 5,232 unique completions.

**Fix.** `run_observer.ps1` reads the length through a handle (`Get-TrueLength`); an unchanged first-line signature means the same file,
not a rotation (`Test-SameSegment`, a prefix compare while the signature comes from a file under 120 bytes); a signature that cannot be
read this instant waits (2026-10-21).

**Detector.** `Test-LmL28` (session): in each run's `logs_live/*.log`, a zero-recovery seam (`--- harness: source log rotated at …,
recovered 0 chars from [] ---`) whose next 30 non-empty lines repeat, stamps and all, the 30 lines that began an earlier read of that
file (the mirror's start or another seam) ⇒ FAIL. The seam alone is not the signature: a real rotation whose old segment was already read
prints the same seam.

**Proven.** canon4-je-n5 run 4's debug mirror reads 26, canon-n7 run001's 14, the October mirrors 0. An earlier test (the 30 lines
anywhere since the previous seam) fired on floods of identical error lines; the two FAILs of 2026-10-20/21 (`wm99-n4` run 1,
`vanilla-now-n8` run 2) were that detector's false positives, not the mirror (BUGS_AND_FIXES 2026-10-21).

**Rule.** A count off a mirror counts what the mirror holds. Tally non-telemetry lines only after de-duplicating (L23); a burst of
identical lines in one second is the mirror until a unique game line in the same second is shown not to be duplicated.

### L29 — the observer died on its own log line, and the batch burned its run list behind the orphaned game

**Defect.** `Write-Log` in `run_observer.ps1` (`Add-Content` to `run.log`, every 20 s tick) ran under `$ErrorActionPreference = "Stop"` in
a poll loop with no `catch`, and `Add-Content` throws "Stream was not readable" while another process holds the file. A heartbeat's
`tail -1` at the wrong second unwound the observer with the game still running; every later observer refused beside the orphan (L19), and
the scheduler burned 48 runs in 15 minutes and printed `SCHEDULE DONE: 60/60`. The last line read as an orderly stop; the exception went
to a console window.

**Found.** 2026-09-07, run 12 of the 60-run plan (BUGS_AND_FIXES 2026-09-07; reproduced: 1,041 of 2,677 appends failed against Git Bash
readers in 45 s).

**Fix.** All four harness log writers (`run_observer`, `run_schedule`, `archive_autosaves`, `harvest_saves`) retry `Add-Content` eight
times with a growing pause, then keep the console line only; `run_schedule.ps1` aborts after two consecutive instant failures (L19). L17
catches the artifact, a run with no `meta.json`.

**The reader side** (2026-10-01, `20261001_215119_e1a-lift-probe-10y`). The retry outlasts a reader that opens and closes (`grep`,
`tail -1`), not one that keeps the file open. A Monitor running `tail -n 0 -F session.log` dropped every scheduler line for half an hour,
and the Monitor's expiry did not kill the `tail` (Windows, Git Bash); left alone it would have swallowed `SCHEDULE DONE`, the waiter's
marker. On 2026-10-17 (`20261017_190800` run 1) a stopped Monitor's `tail.exe` and `grep.exe` kept `run.log` blocked for two minutes until
killed by PID.

**Rule.** Never `tail -f` or `tail -F` a live harness log (`session.log`, any `run.log`, `archive.log`, `harvest.log`). Watch with a polling
loop that opens and closes the file (a background `until` loop running `tail -n 3`). After stopping any watcher, check
`Get-CimInstance Win32_Process` for a leftover `tail.exe`. A harness may die on nothing but the game, and anything it says on the way down
must reach a file.

**Detector.** `Test-LmL29` (session, WARN only — the runs' own `run.log`, `meta.json` and summaries are the record): every run folder with a
`meta.json` must have its `=== run N/M:` line in `session.log`. Proven: WARN on `20261001_215119` (runs 2 and 3 named), PASS on
`20260929_002728`.

**Proven live** 2026-10-28 (`20261028_205335_l29-abort-proof`, schedule `l29_abort_proof.json`, control arm, no game launched): a stand-in
`victoria3.exe` started after the scheduler's preflight gate (which since that day fails a batch while a game runs, L19); runs 1 and 2
failed at once with an ALERT each, the scheduler aborted on the second, run 3 never started. It also found the observer's refusal reaching
the console only — each `run.log` held just the settings-restore line — so the refusal is now written to `run.log` as an ERROR first.
Not beside a live batch — a second scheduler shares the `STOP_ARCHIVE` / `STOP_HARVEST` signal files.

### L30 — a batch launched from the agent's tool shell dies with the app

**Defect.** The agent's tool shell sits in a job object of the desktop app (KILL_ON_JOB_CLOSE). A `Start-Process` child breaks away
silently into a second job of the app's, and an app restart (a forced re-auth) killed scheduler, observer, game, archiver and harvester in
the same second. A job kill leaves no error, no marker and no last line — from outside it looks like a sleeping machine.

**Found.** 2026-09-13, from `20260910_151220_canon-flat-in12-n30`, killed at 18:45:29 on 2026-09-10 with run 1 ten months short of its end
(BUGS_AND_FIXES 2026-09-13).

**Fix and detector.** `tools/testbed/launch_detached.ps1` creates the process through WMI `Win32_Process.Create`, outside every job, then
asks the kernel and exits non-zero, killing the child, if it is in any job. `run_schedule.ps1` checks itself at startup and logs an ALERT
when it runs inside a job (not fatal: a user's console may sit in a benign one). A Task Scheduler task and `CREATE_BREAKAWAY_FROM_JOB`
were measured and both left the child in a job.

**Rule.** Launch through the launcher, called directly from the PowerShell tool — `& 'tools\testbed\launch_detached.ps1' -File …
-ArgumentList '-Schedule','<spec>' -NoExit` — never wrapped in `powershell -File`: that flattens the argument array into one token, the
scheduler never binds `-Schedule`, and the launcher still reports success, since its kernel proof says nothing about the child's
arguments. A session folder appears within a minute or the launch did not happen.

**The other class stays open.** A reboot (Windows Update restarted the machine at 03:00 on 2026-09-11) kills everything, launcher or not.
Surviving it needs a resume mode (an at-logon task that re-enters the schedule at its last completed run) or Windows Update held back for
the batch's window. The resume mode was DROPPED by the user on 2026-10-28 ("a lot of work and a lot of uncertainty"): unattended it would
also need automatic Windows login (the game wants a logged-in desktop) and a standing logon task, and nothing would wake the agent. So the
rule is to pause Windows Update for a long batch's window, or accept the risk and relaunch the remaining runs by hand.

### L31 — a rung placed or priced by its order in the industry, not by its tier

**Defect.** `make_tier4_config.mjs` assigned tiers by vanilla method order and `make_ab_config.mjs` keyed the ladder on k = tier − the
industry's first tier, so a late industry's first rung was priced as an 1836 rung: automotive's t2 rung carried vanilla's recipe at
vanilla's margin, electrics' only rung sat on t1 with an 1836 recipe, synthetics and munition likewise. Eleven batches (F98–F110) passed
every lint.

**Found.** 2026-09-13, the tier pass (F111; BUGS_AND_FIXES 2026-09-13).

**Rule.** The tier rule (CLAUDE.md §2.3; §10.78): the rung's index within its industry is never a key to anything.

**Detector.** `tools/lint_tier_eras.mjs` (lint, throws) and `Test-LmL31` (build, repo; with `-Config` that book, without it the canon alone
— frozen pre-pass books such as `canon-4rung` fail by design). It reads the config and its paired tree (the tech eras the mod ships) and
checks: every rung within ±1 tier of its technology's, tiers strictly rising, inside 0–3; for an A/B book, output, input value, building
cost (flat, × C^tier, or a per-tier list) and `ai_value` recomputed from the game files and `_ab`; craft and merged rungs against their
`_artisan` and `_merge` records; output and value added per level rising with tier. A book with no `era_game_era` (the six-rung book) is
out of scope and says so. The A/B check needs the game files.

**Proven.** Every pre-pass book fails on its re-keyed industries; every regenerated book passes.

**Generator side.** `make_tier4_config.mjs` derives placement (`derivePlacement` / `placementFaults` in `lib_tier4_spec.mjs`; `PLACEMENT`
holds only ruled adjustments) and throws beyond ±1; `make_ab_config.mjs` keys on `t.era` and stamps `_ab.keyed_by: 'era'` and
`_ab.command`; `convert_history.ps1` resolves start rules by `era`.

### L32 — a CTD during the autosave write leaves the continue pointer aimed at a save that does not exist

**Defect.** The engine resumes (`-continuelastsave`) the save whose TITLE its pointer — `Documents\Paradox Interactive\Victoria
3\continue_game.json`, rewritten at every completed save — names, not the newest file. A crash during the autosave write leaves the
pointer aimed at a file that is absent or truncated; every resume then logs `Could not load save game [autosave]. Going to main menu.` and
`-handsoff` begins a fresh 1836 game. The old step-back ladder was inert against it, with intact older saves sitting unused beside it.

**Found.** 2026-09-14, run 2 of `20260914_173832_canon-c19-in12-n2`: a crash at 1858.1.1, seven launches in 3.5 minutes, abandoned as
`partial(1836.1.1)`; proved with `probe_resume.ps1` (BUGS_AND_FIXES 2026-09-14/15; MODDING_NOTES).

**Fix.** The deterministic resume feeder in `run_observer.ps1`: on a crash, quarantine the whole autosave set and feed one original per
attempt, newest first, copied under the pointer's title; a re-crash within `-ResumeWindowYears` (5) of the process's first crash feeds the
next-older original; beyond it, a new process opens from the engine's current saves; the set exhausted ⇒ abandon (FINDINGS F117).

**Detector.** `Test-LmL32` (session): a run whose `logs_live/debug.log` carries `Could not load save game [` ⇒ FAIL, or WARN when its
`run.log` shows a `resume feed N/M` line (the feeder handled it).

**Proven.** FAIL on run002 of `20260914_173832`; PASS on its re-run session.

### L33 — an emitted define the engine rejects at load, so the lever silently reverts to vanilla

**Defect.** Defines are a partial override, and the engine validates each value against ranges that are hardcoded and undocumented. A
value outside its range is discarded with one `error.log` line and the key keeps vanilla's value. The build, preflight, the smoke check and
the ledger all pass; the arm is simply not the book.

**Found.** 2026-09-15, run 1 of `20260915_232404_canon-c19-in12-eager-n2`: `MONEY_SPENDING_CONSTRUCTION_TOO_LARGE_INVESTMENT_POOL_FACTOR =
1.0` (vanilla's comment says "capped at 1"; the range is [0,1)) ran at vanilla's 0.75 — below the 0.9 of the book it was a one-lever test
against. F121 measured three of its four levers.

**Three shapes.**
- *Out of range:* `[defines.cpp:167]: Define 'NAI::…' not valid with given value, reason: Must be between 0 (included) and 1 (excluded)`.
- *Bounded by another define:* land `MONEY_SPENDING_CONSTRUCTION_CRITICAL_THRESHOLD` 1.25 makes vanilla's ship `EXCESSIVE_THRESHOLD`
  1.05 invalid ("Must be greater than 1.25") — a define no book sets, so no per-key table can anticipate it; what value the engine then
  holds is not known. Accepted as a named residual in the eager books (naval construction only). The key itself can be bounded too:
  `TRADE_CENTER_MINIMUM_GDP_NON_MARKET_CAPITAL` must exceed `_MARKET_CAPITAL` (1 / 1 rejected), and both must be > 0 (F246).
- *Dead* (2026-10-17): a key the engine does not read at all, reported in `debug.log` as `Define 'X' defined in '<file>' not specified.
  Maybe a define macro is missing` — vanilla's own line too (15 keys in 1.13.11, F241).

**Detector.** `Test-LmL33`, two halves. (a) Repo (gating a launch: `-RepoOnly -Only L33 -Config <book>`): the config's `ai_defines`
against bounds the engine has stated — a bound enters the table only then: the pool factor's [0,1) and the two trade-centre bounds FAIL;
land `CRITICAL_THRESHOLD` ≥ the ship `EXCESSIVE_THRESHOLD` WARNs (a deliberate trade). (b) Session: every run's `error.log` for "not valid
with given value", which catches any define, table or not ⇒ FAIL, except a sibling the static half predicted ⇒ WARN; and `debug.log` for a
dead key named in our defines file (`common/defines/01_pm_rehaul_defines.txt`) ⇒ FAIL. `emit_techs.mjs` also refuses the known dead keys
in `game_defines` at build, and `batch_heartbeat.sh` prints rejected defines as their own DEFINE REJECTED AT LOAD alarm at the smoke check.

**Proven.** The unregenerated eager book ⇒ FAIL (static); its aborted session ⇒ FAIL (log), naming both keys; `canon-c19-in12` ⇒ PASS; the
trade-centre 0 and 1 / 1 books and their sessions FAIL and the 1 / 2 book passes; the dead key FAILs both 0.99 runs of `20261017_190800`
and PASSes `20261016_192119`.

**Rule.** A define is a request; the run's own logs are the only proof it applied. Fix a breach by regenerating from the book's
`_ab.command` with the value inside the bound — never by hand-editing `ai_defines`, which leaves `_ab.command` describing a book that no
longer exists.

### L34 — a run recorded complete in minutes

**Defect.** A crash before the first autosave restarted the run with `-continuelastsave`, which loads the newest save on the machine — the
previous run's 1936.1.1 endpoint, still in the game's save folder. The first tick read the target, and the run "completed" in 169 s with
one summary. L17 passes (reached = until), L26 cannot see it (a one-entry series), and the landing guard compared against a tick the
restart had just cleared.

**Found.** 2026-09-17, run 2 of `20260917_132449_canon-c19-in12-confirm-n2` (BUGS_AND_FIXES 2026-09-17); no analysis consumed the stub.

**Detector.** `Test-LmL34` (session) and `lib_runs.usableRuns`: an ended run that reached its until date over a span of five years or more
must carry more than two save summaries (a century carries ≥ 15 at five-year cadence, ~100 at yearly; a foreign landing one or two).
Proven: FAIL naming run 2 of that session; PASS on a clean one.

**Generator side.** The early-death restart sets `$freshRestart`, and the next attempt launches a fresh 1836 game without
`-continuelastsave`. ⭐ PROVED LIVE 2026-10-26: run 20 of `20261023_161802_alt-vanilla-canon-rest20` died at 1836.12.8 before its first autosave and the
observer began a fresh 1836 game, which played 36 years — and its next crash exposed L42 (the landing guard misreading such an attempt).

### L35 — a rung silently locked out of its industry's gated secondary method

**Defect.** Vanilla gates three secondary methods by naming the main methods they may sit beside (`unlocking_production_methods`):
`pm_elastics` (textile), `pm_precision_tools` (furniture), `pm_bone_china` (glass). The builder owns `01_industry.txt` and appends our
rung's `pm_key` for each vanilla method a gate names, through `vanilla_pm` → `pm_key`. A minted rung (furniture spray finishing, paper
continuous web, fertilizer catalytic synthesis) has no `vanilla_pm`, so it was never appended, and `emit_secondaries.mjs` failed the same
test. Every check passed; the method was simply missing when a player opened the building.

**Found.** 2026-09-18, by the user playing the canon: "T3 furniture doesn't allow adding top luxury furniture secondary PM" (ROADMAP step 8
P7). Only furniture is affected today (paper's and fertilizer's industries have no gated secondary); every future addition is a fresh
instance.

**Fix.** A rung with no `vanilla_pm` inherits the gate membership of the nearest rung below it that has one, at both sites:
`$script:pmRemap` in `build.ps1` (now `vanilla_pm` → a list of `pm_key`s) and the `gatedOn` test in `emit_secondaries.mjs`.

**Detector.** `Test-LmL35` (build): in every `unlocking_production_methods` list of an owned vanilla file, if any rung of an industry is
named, every higher-tier rung of it must be named too. Our own `zzz_pm_rehaul_*` files are skipped: each per-rung copy there is gated to
exactly one rung by construction, and the gate list in the vanilla file is the cause the symptom comes from.

**Proven.** Removing `pm_main_furniture_spray_finishing` from the furniture gate ⇒ FAIL naming it; restored ⇒ PASS.

### L36 — a telemetry metric name that matches nothing, so the run measures nothing and says so nowhere

**Defect.** `telemetry_lib.ps1` selects each block with `if ($metrics -contains "<name>")`. A schedule `metrics` entry that matches no such
test emits nothing, and nothing reports it. Every surface check passes — status `ok`, L17, L26, L34 — and the only trace is `goods_rows:
0`. Not L5: there a key is dropped; here the key arrives and its values are nonsense.

**Found.** 2026-09-20, `20260920_192007_schedule`: of `markets, gdp, buildings, pops, construction, research, companies, queues` only
`construction` exists. Run 1 played a clean century and wrote a 94-byte, header-only `markets.tsv` (2,891 of its 2,917 `V3TB|` records were
`CON`); the market block is `market_goods_scoped`. The batch's price half was void (FINDINGS F153). A wrong name is also a comparability
failure: a baseline must instrument the same metrics as the arms it is divided into.

**Detector.** `Test-LmL36` (build, repo): every `metrics` entry in every `tools/testbed/schedules/*.json` (`defaults`, each setup, each run)
must appear in `telemetry_lib.ps1`'s own `-contains` tests — the valid set derived from the library on every run, never copied. Read with
`ConvertFrom-Json`: a UTF-8 BOM broke a Node first pass whose silent `catch` reported every schedule clean.

**Proven.** `markets, country_state` in a schedule ⇒ FAIL naming the file and `'markets'`; restored ⇒ PASS. Its first run also found
`goodsfilter_probe.json` asking for `consumption_goods` (never launched; repaired in place, recorded in `_metric_name_repaired`).

### L37 — the stop watcher goes blind to the register on any multi-config schedule

**Defect.** `tools/testbed/stop_watch.mjs` scores each finished run by calling `criteria.mjs --arm <session name>` with no `:setup`. On a
schedule with more than one setup, `lib_runs.usableRuns` refuses that call by design ("holds 2 arms … pass a setup name"), and the watcher
logs `criteria.mjs failed … falling back to the 1936 GDP rule` and runs the rest of the batch on the fallback, which catches a runaway only:
a stall and a capital-abundance runoff pass it. The one trace is a 300-character stderr tail in the hidden `stop_watch.log`, which on this
repo's path loses the `Error:` line off its front.

**Found.** 2026-09-22, `20260922_084038_b-gradient-4x3` from run 4: run 3 of `probe-sm-b152` broke by runoff (GBR 17 consecutive years
under 5% U\* at a mean hoard of 1.51) and the watcher read only its 1.164× GDP. Harmless there — that schedule's four configs were not
meant to stop one another.

**Status.** FIXED 2026-10-28: `stop_watch.mjs` takes the setup from the completed run's folder name (`runNNN_<setup>`) and passes
`--arm ${NAME}:${setup}`. A watcher armed before the fix keeps the code it loaded; re-arm it. What stays: a broken run's `STOP` abandons
the schedule's next run whatever its setup, so a multi-setup schedule whose configs should not stop one another is not armed at all.

**Detector (`Test-LmL37`).** Repo half (every build and batch gate): the watcher's criteria call must not pass the bare session name.
Session half (`-Session`): `criteria.mjs failed` or `threw` in the session's `stop_watch.log` names each run judged on the GDP fallback.
**Proven** 2026-10-28: with the bare `--arm', NAME` call restored the repo half fails; on `20260922_084038_b-gradient-4x3` the session half
fails naming runs 3–5; with the fix the repo half passes. On that session the old call fails as the entry says, and the new call
`--arm 20260922_084038_b-gradient-4x3:probe-sm-b152` reads run 3 as broken by runoff, the run the watcher missed.

### L38 — a save summary that keeps one country record per definition

**Defect.** Up to `SAVE_SUMMARY_VERSION` 11, `save_state_summary.mjs` keyed `countries` by the country's definition tag, so records sharing
a definition — a civil war's two sides, a country a revolt left behind for decades, two records both carrying `is_main_tag` — overwrote
each other in slot order, the main one as often as not, and `world.gdp` / `world.population` lost the dropped records. Trade capacity was
mis-attributed the same way. The harvester's checks passed, L12 read a version, every reader got a number; `world.buildings`, summed over
country ids, disagreed silently. And the saves are reaped: a summary that dropped a record is the only record.

**Found.** 2026-09-30, `20260930_181601_craft-merge-30y` run 1 (FINDINGS F186; BUGS_AND_FIXES 2026-09-30): at 1866 `countries.PRU` and
`countries.JAP` were the rebel sides; vanilla n=16 seed 5 dropped the main China at 1936 (world population 13.8% low); every 1932–1936
summary of the canon n=6 and the vanilla n=16 carries a drop. Pre-v12 summaries cannot be repaired; `summary_drops.mjs --session <stamp>`
sizes their drops (CLAUDE.md §3.5).

**Fix (v12).** One entry per country record: the main record keeps the plain tag, every other record of its definition is `TAG@<country
id>` (a group with two mains, or none, gives the plain tag to its most populous record and names the group on stderr); world totals sum
every record; overlords, states, top producers and trade use the same key. Readers treat keys as opaque; `c.tag ?? key.split('@')[0]` is
the definition in every version.

**Detector.** `Test-LmL38`, both halves through `tools/testbed/ledger/summary_drops.mjs`. (a) Build, repo: `--selftest` runs the real
writer on a synthetic melt with two records of one definition and requires both entries (`AAA`, `AAA@2`), world totals over both, no
building-level gap, and the second record's state keyed `AAA@2` — a regression is caught before a batch reaps a save. (b) Session:
`--check` requires every sampled v12+ summary (each run's newest and every 10th) to satisfy Σ countries = world on building levels,
population and GDP, every key its tag or `tag@<id>`; pre-v12 summaries are counted, not failed.

**Proven.** The definition-keyed line put back ⇒ FAIL naming the dropped record; restored ⇒ PASS; a scratch session with one `TAG@id`
entry deleted ⇒ FAIL with the three gaps.

**Rule.** A map keyed by a field is a claim that the field is unique; check it on the data.

### L39 — a replaced vanilla file that loses a DLC gate, so DLC content reaches players without the DLC

**Defect.** Every DLC's gameplay ships in the base game folder behind `has_dlc_feature = <feature>` triggers and the `dlc = dlcNNN` field of
events; `game/dlc/` holds only art, music and sound. A vanilla file the build replaces whole (companies, the tier-reference fix's copies,
value overrides, defines, technologies, history) that drops one of those lines unlocks DLC content, which Paradox prohibits (CLAUDE.md §5.1
rule 1). Nothing fails: the mod loads, every lint passes.

**Registered.** 2026-10-21, the polish (the user: "This isn't my intention, and that's explicitly prohibited by PDS").

**Detector.** `tools/check_dlc_gates.mjs <mod>` in `build.ps1` after the last content emitter, every build (not skipped by `-NoLint`):
every shipped file under `common/` or `events/` at a vanilla path must keep vanilla's count of `has_dlc_feature` lines and `dlc =` fields,
or it throws (131 files, 19 of them gated, at registration). Additive files are not checked: a hook of ours that fires vanilla DLC
content carries the condition itself. `emit_vanilla_refs.mjs` and `emit_value_overrides.mjs` guard their own copies too.

**Proven.** Removing one `dlc = dlc014` line ⇒ the build throws.

### L40 — vanilla script that names a rung-0 key or a renamed method, so it errors or narrows silently

**Defect.** A vanilla trigger naming a main or secondary method the tier split moved (`is_production_method_active`) logs `Invalid
Production Method` and returns false; a `has_building = building_<x>` matches only the rung that keeps the vanilla key. The canon carried
44–46 such error lines a run (the industrial-accident events, `pm_events`, two vanilla scripted-trigger and -effect files).

**Registered.** 2026-10-21, the tier-reference fix (TIER_REFERENCE_AUDIT.md).

**Detector, two halves.** (1) Every build: `tools/emit_vanilla_refs.mjs` scans `common/` and `events/` and throws on any tiered reference
left outside a file it transforms or its ACCEPTED list, so a patch that adds one stops the build. (2) Post-run since 2026-10-28:
`Test-LmL40` (`preflight.ps1 -Session`) FAILs on any `Invalid Production Method` line in a run's mirrored `error.log` (the run's own window)
and prints the count, the methods and the script locations. `batch_heartbeat.sh` still files the `is_production_method_active` class as
noise (TESTBED_OPERATIONS §4.2), which is why this half counts it on its own. Proven: FAIL on `20261013_110054_rs-m10-30y-n3` (44 lines a
run, before the fix), PASS on the alternating batch's two sessions (0 in both arms). Since 2026-11-16 it declines a third-party arm's
run (`build_state.json` arm `external+…`), naming it: such a run carries no file of ours but telemetry, and the other mod's invalid methods
are its own (PMR 0.4.0 logs 2,708 at start; the detector FAILed on `20261116_002537_g1151-pmr-probe-1846` run 1 before the change).

### L41 — a game paused by input looks like a healthy run: the observer keeps writing a tick line every 20 s, so nothing goes silent

**Defect.** The engine's automatic pause toggles are `PlayerID: 0` and always resume (every run carries one or two). `Pause Toggled! Paused:
true, PlayerID: 1` is player input — a keypress or click in the game window. While paused, `run.log` keeps printing the same in-game date
every 20 s, so `wait_for_session.ps1`'s STALLED (no write anywhere for 20 minutes) never fires, and the run's timeout ends it short of
its target. It also corrupts the run's wall clock: play time rebuilt from the tick lines counts the paused hours, and a slowdown-episode
reader sees a monstrous year. Remove the interval from the `Paused: true` line to the next `Paused: false` before reading it.

**Found.** 2026-10-23, run 13 of `20261021_224949_alt-vanilla-canon-n16`: paused at 12:00:31, the clock held at 1871.7.24 for over two
hours (SESSION_VERDICTS: run 13 void).

**Detector** (since 2026-10-28), two halves:
- **Live:** `wait_for_session.ps1` returns **FROZEN (exit 5)** when the newest run's in-game date stands still for `-FrozenMinutes` (15 when
  built; 25 since the observer's own 15-min recovery, so it now means that recovery did not happen) while the game runs, and quotes the player pause if one is on record. Proven on a scratch session with a stand-in `victoria3` process:
  a run log stuck at 1871.7.24 → FROZEN after one minute; an advancing one → RUNNING.
- **Post-run:** `Test-LmL41` (`preflight.ps1 -Session`) FAILs on any `Paused: true, PlayerID: 1` in a run's mirrored `dedicated_server.log`
  and prints each pause with the next unpause, the interval to remove from the run's wall clock. Proven: FAIL on `20261021_224949`
  (run013_vanilla, 12:00:31 → 16:16:26), PASS on `20261023_161802`'s 20 runs.

**The observer recovers by itself** (built 2026-10-28): an in-game date unmoved for `-FrozenMinutes` (default 15; schedule key
`frozen_minutes`, 0 disables) with the game running, counted from the attempt's first tick, makes the observer log it (quoting a player
pause if the tick log shows one), stop the game (`Stop-GameVerified`) and resume the run from its newest autosave through the L32 feeder —
a frozen stop never steps back to an older save, skips the keypress grace and is not an early death; `meta.json` records `frozen_stops`.
**Proven live** (`20261028_220033_l41-frozen-proof`, vanilla control 1836→1837.1.1, monthly autosaves, `frozen_minutes` 2): the game
process was suspended at 22:03:20; at 22:05:20 the observer logged the date frozen at 1836.8.4, the game was verified gone in 1.5 s, attempt 2
loaded the newest autosave and the run self-quit at 1837.1.1 — `frozen_stops` 1, `resumes` 1, recorded `ok`.

### L42 — a run lost to the observer's own landing guard: a crash after an early-death fresh restart is read as a foreign save

**Defect.** A game that dies before its first autosave is restarted as a fresh 1836 game (the L34 fix), and that path clears the last tick.
When the same attempt later crashed in an ordinary way, the observer's post-attempt landing guard compared its landing against the EMPTY
tick-at-start, read it as AHEAD, and abandoned the run: `resume landed at 1836.1.1, AHEAD of  - foreign save`. L17 then excludes the run,
so the arm's n shrinks and the recorded reason names the wrong cause.

**Found.** 2026-10-26, run 20 of `20261023_161802_alt-vanilla-canon-rest20` (died 1836.12.8, fresh restart, crashed again 1872.5.18;
replaced by `20261026_032622_alt-canon-replace20`). One earlier case on disk: `20261009_003420_perf-amplify-5y/run014_fullprof`.

**Detector.** `Test-LmL42` (`preflight.ps1 -Session`): any run's `run.log` carrying an `AHEAD of` landing verdict whose expected date is
empty FAILs; a real foreign-save abandonment always names the date it expected. Proven: FAIL on rest20, PASS on the batch's other two sessions.
**Fix.** `run_observer.ps1` marks the fresh-restart attempt (`$attemptFresh`) and the landing guard skips it (commit `9359eb4`).
BUGS_AND_FIXES 2026-10-26.

### L43 — a save summary reads a country's trend ring by position, not by its index

**Defect.** A country's `gdp`, `prestige`, `literacy` and `avgsoltrend` are rings of weekly samples. A country alive since 1836 fills its
5,214 slots at the turn of 1936; from then on the channel's `index` keeps counting and new samples overwrite slot 0, 1, 2 … The current value
is slot (index − 1) mod n. `save_state_summary.mjs` took the array's last slot, so in any save after the wrap every old country's GDP froze at
its early-January-1936 sample, while younger countries, whose rings were not full, read correctly. Nothing failed: the summaries verified and
the world totals looked plausible.

**Found.** 2026-10-28, the price-band probe `20261028_104518_gdp-price-basis-probe`: the summaries read world GDP +6.2% where the melted saves
held +25.5% (F257). A batch that stops at 1936.1.1 never reaches the wrap, so F249 and every earlier century are untouched; a continuation
into 1936 or a longer run is not.

**Detector.** `Test-LmL43` (every build, and `-RepoOnly` before a batch): `tools/testbed/ledger/summary_trend_ring.mjs --selftest` feeds a
synthetic melt with one wrapped ring (n 5, index 7) and one unfilled ring through the REAL writer and requires the slot at the index (600, not
the stale 30). Proven 2026-10-28: with the last-slot read restored it FAILs (AAA 30, world 37). **Fix.** The reader collects the whole array
and takes slot (index − 1) mod n (commit `4e2707e`). BUGS_AND_FIXES 2026-10-28.

### L44 — a run that completes while its save summaries stopped part-way: the archiver stopped on low disk and the game played on

**Defect.** `archive_autosaves.ps1` stops for good when free disk falls under its floor (`only N GB free (< 8) - STOPPING before the disk
fills`, in the run's `saves\archive.log`). The game does not stop with it: the run reaches its until date, self-quits, and L17 counts it
usable, but no autosave after the stop is archived, so the run has no save summaries for those years. Nothing fails: L12 passes (every
archived save has its summary), the waiter reports DONE, and the year-path readers quietly read the run as missing (a vanilla n of 15 from
1886 in `misplaced_capital.mjs`, a technology census ending at 1886). Had the game's own five autosave slots not still held 1932–36, every
end-state line would have lost the run as well.

**Found.** 2026-11-08, run 64 (vanilla, the last run) of `20261030_233342_alt-canon48-vanilla16`: the archiver stopped at 00:27:05 local
with 4.8 GB free, one second after the game crashed at 1887.1.4 (the low disk is the likely cause of the crash). The resume feeder restarted
the run from its 1886.1.1 save, and the resumed process played to 1936.1.1 with nothing archived. Repair: the five slots (1932–36) melted by
hand as #51–#55; 1887–1931 are lost; recorded in the run's `save_summaries\GAP_ACCEPTED.txt`.

**Detector.** `Test-LmL44` (`preflight.ps1 -Session`): per run with yearly autosaves, the summaries must cover at least 90% of the years from
1836 to the date the run reached, and `saves\archive.log` must carry no disk STOPPING line; a gap that has been dealt with is accepted only by a
`GAP_ACCEPTED.txt` in the run's `save_summaries\` saying what is missing and what was done, and the detector prints it. Proven 2026-11-08: FAIL on
this session before the acceptance file (`run064_vanilla: 55 summaries for 100 years, the archiver stopped on low disk`), PASS with it (printed),
PASS on `20261021_224949_alt-vanilla-canon-n16` (13 runs). **Fix: open** — the harness does not stop or flag a batch whose archiver stopped
(BACKLOG); until it does, the smoke check and the heartbeat should read free disk (a century batch of 64 runs takes ~18 GB).

### L45 — a journal entry in the old syntax ships dead on a game that dropped it

**Defect.** Game 1.15 replaced a journal entry's `complete` / `on_complete` / `invalid` / `on_invalid` / `fail` / `on_fail` with `outcome` blocks
(a completion is an outcome with the standard completion header, the old `invalid` a hidden `invalid_outcome`); vanilla keeps none of the old
keys in any of its 182 files. An entry still written the old way loads with nothing to end it. The research entries are the mod's research
(§10.95–§10.98): written the old way none of them would grant a stage, every country would research at a quarter to a half of vanilla's pace,
and nothing in the build fails — no linter of ours reads journal-entry syntax, and the engine says so only in `error.log`.

**Found.** 2026-11-08, the 1.15 update pass (GAME_UPDATE_1_15 U21): the 1.0 build carries 452 `complete =` lines in the research entries, the dam
surveys' `complete` / `invalid` / `on_invalid`, and the 1.13 copies of ten owned vanilla journal-entry files.

**Detector.** `Test-LmL45` (every build, on the built mod): when the installed game's own journal entries use `outcome` and none of the old keys,
no `common/journal_entries` file of the build may use them; on a game that still does (1.13) it is N/A. Proven 2026-11-08: FAIL on the 1.0
build's `mod/` against 1.15 (10 files), PASS on the 1.15 build, N/A against the 1.13.11 snapshot. **Fix.** `emit_research_events.mjs` and
`emit_dams.mjs` write outcomes (2026-11-08); the owned vanilla copies are regenerated from the installed game. ⚠ The detector proves only that
the old keys are gone, not that the new outcomes behave: the first in-game load checks that a research stage completes (a `PMR_JE` line).
Proven in game 2026-11-08 (the first 1.15 probe, `20261108_061520_g115-probe-1856`: 245 stages completed by 1856).

**Widened 2026-11-08 (GAME_UPDATE_1_15 U27).** 1.15 also gives every journal entry an `activation_description` trigger (449 of 449 in vanilla,
369 of them `always = yes`). An entry without one works, but the engine writes `Journal entry … is missing an activation_description trigger!`
once per entry type at load — 461 lines in the first 1.15 probe, every one ours (339 research entries, 122 dam surveys). When every top-level
entry of the installed game carries the trigger, every top-level entry of the build must too. Proven: FAIL on the probe's build
(`mod_sched_g115`, before the fix), PASS on the build with `activation_description = { always = yes }` written by both emitters.

### L46 — a save summarised against another game version's tables

**Defect.** `save_state_summary.mjs` keys goods, pop types and interest groups BY POSITION, from the game folder it reads (`--game`, which until
2026-11-08 defaulted to the Steam install and ignored `VIC3_GAME`; `harvest_saves.ps1` passes none). Game 1.15 inserted copper at goods index 27,
so a 1.13.11 save summarised on a machine updated to 1.15 puts 26 goods (hardwood onward) one place off. The pop-type and interest-group counts
were guarded; the goods count was not, and a goods count cannot tell which version a save is anyway. Nothing fails: the summary is plausible.

**Found.** 2026-11-08, the 1.15 pass (GAME_UPDATE_1_15 U08). Nothing was corrupted: the n=64 batch's last summary was written before the update.

**Detector and fix.** The reader compares the save's `meta_data` `version` (major.minor) with the game folder's (its launcher settings, or a kept
copy's `SNAPSHOT.txt`) and throws on a mismatch; `--game` defaults to `VIC3_GAME`. Proven: a 1.13.11 save of the n=64 batch read against 1.15
throws ("save is game 1.13.11, the tables are read from game 1.15.0"); the same save with `VIC3_GAME` at the 1.13.11 copy summarises.
Re-summarising an old session: `VIC3_GAME=C:\claude-code\vic3_game_1.13.11\game`.

### L47 — vanilla's journal-entry-conditional AI desire dropped on the rungs

**Defect.** Vanilla raises an industry building's `ai_value` while some journal entries run. Game 1.15 added the five-year plan (+2,500 on
thirteen industries while the plan's light- or heavy-industry goal is unmet), the Tsar's Great Reforms (munitions +2,000 / +3,000), a
bureaucratic reform (paper +250) and the art academy's renaissances (+1,000); Metternich's +500 on the art academy dates from 1.13. Each rung of
ours is its own building carrying ONE value from the tier ladder, written by `build.ps1`, so every add was dropped. Nothing fails: no linter
reads the emitted `ai_value`, and the game simply builds less of what its journal entries ask for.

**Found.** 2026-11-08, the 1.15 pass (GAME_UPDATE_1_15 U35d, U54; `MISSING_BUILDING_CONDITIONS.md` had listed Metternich's since 1.0). Ruled
carried onto every non-craft rung, on top of its tier value (BALANCE_FRAMEWORK §10.109.2, the user, Q7).

**Detector and fix.** `tools/emit_ai_value_adds.mjs` runs in `build.ps1` after `emit_vanilla_refs.mjs`: it appends the if / else_if blocks of
each tiered industry's vanilla `ai_value` to every non-craft rung (a vanilla key inside them becomes an OR over the industry's non-craft rungs;
any other form of reference throws), and refuses a second run. `Test-LmL47` runs it with `--check` on the BUILT mod: every non-craft
building of every industry whose vanilla building has conditional adds must carry them once, with vanilla's count of children; no craft may.
Proven 2026-11-08: PASS on the 1.15 candidate's build (36 rung buildings in 15 industries), FAIL on the 1.0 build in `mod/` (36 missing); the
emitter throws on a doctored vanilla file naming the munition plant through `has_building`, and on a second run over its own output.

### L48 — a level count that sees the crafts

**Defect.** A craft level is 500 workers against a factory level's 5,000 and costs a fiftieth, so a count of a building group's LEVELS on light
industry, manufacturing or a variable group counts the crafts ten times over per worker and nearly free. The reference scan (L40) reads only
building and method keys, so a new count fails nothing: game 1.15 added three (the five-year plan, the Tsar's favourite industry, the AI's
decree states; GAME_UPDATE_1_15 Q11), and IP4's interest-group promise to expand a building group had one since 1.13 that the 1.0 audit missed.

**Found.** 2026-11-08, GAME_UPDATE_1_15 Q10 (the user: build the detectors). Fixed: G4–G7 take the crafts out natively (§10.109.4, §10.109.6).

**Detector and fix.** `tools/lint_group_levels.mjs <modDir> <config>` reads the game's text as the mod ships it (the mod's copy where it ships
the path, plus its own files) and finds every `country_has_building_group_levels` / `state_has_building_group_levels`, data function or
trigger, whose group holds the craft group (from `common/building_groups`) or is a variable. Each must be followed in its block by a subtract
of the craft group's count, or be reviewed in the tool's `REVIEWED` table with its exact count and reason (IP4's existence test
`building_group_can_be_promised`; the debug build's own init tripwire). `Test-LmL48` runs it on the built mod. Proven 2026-11-08: FAIL on the
canon build made before G7 (the promise's three counts), PASS after (10 counts: 8 native, 2 reviewed).

### L49 — a vanilla building field the tier split drops

**Defect.** `build.ps1` writes each rung's building block from the config, not by copying vanilla's, so a field a patch adds to an industry's
vanilla building — or a value it changes — never reaches the rungs, and nothing fails. Game 1.15 did exactly that with the conditional
`ai_value` (U54; carried since, checked by L47). `MISSING_BUILDING_CONDITIONS.md` proposed this diff in 1.0.

**Found.** 2026-11-08, GAME_UPDATE_1_15 Q10.

**Detector.** `tools/lint_building_blocks.mjs <modDir> <config>`: for each tiered industry, every top-level field of its vanilla building must
reach every non-craft rung with vanilla's content (comments stripped, whitespace collapsed); the rung's technology, method groups and cost
differ by design, `ai_value`'s adds are L47's, `aliases` belong to the anchor only, and anything else that differs must be listed in the tool's
`KNOWN` table and in `MISSING_BUILDING_CONDITIONS.md`. `Test-LmL49` runs it on the built mod. Proven 2026-11-08: FAIL on a rung doctored to drop
`possible` and change `levels_per_mesh`, FAIL on a vanilla steel mill doctored to gain `unique = yes`, PASS on the canon build (44 rungs; KNOWN empty).

### L50 — a launch that mounted no DLC

**Defect.** At launch the game looks each DLC up in the store backend. When the lookup fails, `debug.log` still LISTS every installed
DLC under `jominiapplication.cpp: DLC:`, prints `dlc.cpp:822: Could not find item in store backend.` once per DLC, mounts no
`game\dlc\<folder>`, and plays on. Nothing fails: the run loads, ticks, autosaves and quits at its date, the mod's init marker is there,
and `meta.json` reads like any other. But the game has no DLC content: every `has_dlc_feature` is false and every event or journal
entry carrying `dlc = …` is dead. The arm is not the arm it claims to be, and it diverges from a DLC run from the first week (the global
history's DLC-gated journal entries and scheduled events never happen).

**How it was found.** 2026-11-08, chasing the user's playtest observation that the Hungarian and Kazakh wars came in 1836–38 (F266): the
1.15 probe's canon run never scheduled Kenesary's ride, Congress Poland or the Caucasian War, and Garibaldi's event failed its DLC
trigger, while the same batch's vanilla run had all four. Its `debug.log`: 18 DLCs listed, 18 store misses, 0 mounted; `meta.json`'s
`dlc_mounted` (the observer's union over the run's launches, written for the no-DLC test) is empty. A sweep of every session (1,324
launches matched to their runs) finds three such launches, all a session's FIRST: the probe's canon run (1836→1856, whole), the 1.0
release batch's run 1 (`20261030_005628`, 1836→1860.4, then resumed from that save WITH its DLCs) and `20260819_213936` run 1 (stopped by
the user at 1839). The root cause outside the game (why the store backend was not ready) is unknown; a launch shortly after a game
update or a machine start is the common factor so far.

**Detector.** `tools/testbed/dlc_mounts.mjs` reads `logs_live/debug.log` per launch (header to header), keeps the launches whose time
matches one of the run's own attempts (the mirror can carry an earlier run's launch out of the shared ring, L9), and FAILS a launch with
any store miss or with nothing mounted out of a non-empty list. It declines, and prints: no-DLC tests (`disabled_dlc`), foreign launches,
logs whose start was not mirrored, and a PARTIAL mount with no store miss — the mirror's gap (L28/L29: seven runs show the third mount
line cut mid-word and the log jumping ahead), which is unreadable, not a failure. `Test-LmL50` runs it on `-Session`; `--live <run>`
judges the newest launch and is the heartbeat's `DLC (L50)` line at the five-minute smoke check, where a FAIL means stop the run and
relaunch it. Proven 2026-11-08 under StrictMode: FAIL on `20261108_061520_g115-probe-1856` (run 1, the one launch), PASS on F264's
`20261030_233342_alt-canon48-vanilla16` (88 launches of 64 runs), N/A without `-Session`; `--all` names exactly the three launches above.
**Open:** the observer could check the mount lines itself a few seconds after launch and relaunch on a miss (BACKLOG); until then the
smoke check carries it.

### L51 — a data-system function the installed engine no longer registers

**Defect.** A loc string's `[...]` chain calls the engine's data-system functions by name: the telemetry's `debug_log` lines
(`[THIS.GetCountry.GetMarket.GetTradeCapacity]`) and the mod's own localization. When a game update drops or renames a function, nothing
fails at build or load: each call logs `Could not find data system function '<name>'` and `Failed converting statement` in `error.log`,
the line prints with the field empty, and the reading is lost. The vanilla-name lint checks the script names we take from vanilla
(triggers, effects, keys), not data functions.

**How it was found.** 2026-11-12: Steam moved the game to 1.15.1 during `20261109_005943`, which removed
`Market.GetCountryTradeCapacity(Country)`. Runs 21–23 logged 2 × 306 to 2 × 563 such lines in their first eight minutes, and the TRADE
line's capacity went empty. It was seen at a smoke check as a new error class, not by any detector (GAME_UPDATE_1_15_1 V18).

**Detector.** `tools/lint_data_functions.mjs --exe <victoria3.exe> [--text <file> …] [--mod <dir>]` takes every PascalCase function name
in every `[...]` chain (quoted arguments and the `|` format suffix removed; all-caps scope words skipped), and fails on a name the exe does
not contain. The exe holds long names as strings, but the compiler inlines short ones as 8-byte immediates, so a name of 9–16 characters is
split across two (`48 B8` + "GetState"). A name counts as known when it appears whole, or as its 8-character chunks in order, each within
48 bytes of the last. A removed name that survives inside a longer one therefore passes: the check errs toward silence, never toward a
false alarm. `Test-LmL51` (repo-side, gating a batch before a build) generates the telemetry batches use, as the scheduler generates it,
from every metric except the `*_probe` ones, whose lines are guesses by design (`route_probe`'s `GetTradeRoute` is in neither exe). It
also reads the built mod's English localization and `zzz_pm_rehaul` script, against `VIC3_GAME`'s `..\binaries\victoria3.exe`.
Proven 2026-11-12:
- the v16 telemetry (HEAD before the fix) FAILS against the 1.15.1 exe (`GetCountryTradeCapacity`), and the same line PASSES against the
  kept 1.13.11 exe;
- v17 PASSES against 1.15.1 (1,254 names), and so does the 1.1.1 build's loc and script (13,573 names);
- inside preflight, the TRADE line reverted for one run gives `L51 FAIL` / `PREFLIGHT FAILED`, and the restored file passes.

### L52 — a save field a game update re-tokenised, read as nothing

**Defect.** `rakaly` 0.8.19 melts a save with the token table it was compiled for (1.13). A key that a later game version introduces or
re-tokenises melts as `slava_token_<n>` or `__unknown_0x<hex>` (`--unknown-key stringify`), and a reader that looks for the key by name
finds nothing and counts zero, with no warning. The save summary's whole-section check (`WARN: no military_formation_manager records
parsed`) does not fire, because the formations themselves still parse.

**How it was found.** 2026-11-12, checking whether 1.15 still has the fleet path loop (F270): every 1.15 summary of `20261109_005943`
(23 runs, ~2,300 saves) read 0 moving formations and 0 moves, against 15–19 moving formations a save on 1.13.11. In 1.15's
`travel_progress.path.moves` blocks the move's `to_node` melts as `slava_token_25775` and its `distance` as `__unknown_0xd04`; the reader
counts moves by `to_node`. `wall_clusters.mjs` then printed "no listed bug observed" for six episodes from a channel that could not see
one. Found by a positive-control comparison, not by a detector.

**Fix (2026-12-18, save summary v23).** `save_state_summary.mjs` counts a move by structure (a bare `{` at depth 6 of `travel_progress`) and reads the node from `to_node=` or `slava_token_25775=`, the path's length from `distance=` or `__unknown_0xd04=`. On vanilla 1.15.3's 1936 save of `20261207_120618` run 1 it reads 16 moving formations and 202 moves (v22: 0); on a 1.13.11 save (`20261030_233342` run 1) the same counts as v22 but 3,147 moves against 3,143 (moves without a `to_node` line). Still blind on 1.15: the two supply paths (`slava_token_25776` / `25779`, which is which not established). Pre-v23 summaries cannot be repaired (the saves are reaped); `wall_clusters.mjs` classes such a run's episodes as unobservable (cluster 2), never "no listed bug observed". `fleet_loop_runs.mjs` has no such guard.

**Detector (`Test-LmL52`, 2026-12-18), two halves through `tools/testbed/ledger/formation_paths.mjs`.** (a) Repo-side (`-RepoOnly` too): `--selftest` feeds a 1.15-shaped moving fleet (two moves, re-tokenised keys) and a still army through the real writer and requires 1 moving formation, 2 moves and the path's length; the v22 writer fails it (moving 0, moves 0, dist 0). (b) Post-run (`-Session`): `--check` fails a run of 20+ summaries in which no sampled summary (every 5th and the newest) holds a moving formation. Proven: `20261207_120618` (1.15.3, 8 of 8 runs) and `20261109_005943` (1.15.0, 23 of 23) fail; `20261030_233342` (1.13.11, 64 runs) passes. Other 1.15 keys the readers use were not audited (BACKLOG G).

### L53 — a shipped file without its UTF-8 BOM

Found 2026-11-19 in the game 1.15.2 smoke test (`20261119_191707_g1152-smoke`), after the user pointed out that an error is not cleared by
its file path: `common/buildings/01_industry.txt` and `06_urban_center.txt` are owned vanilla files, and the lexer line naming them is ours. It
was in every canon run on 1.15.1 (15 of 15) and in no vanilla run. **Cause:** `emit_ai_value_adds.mjs` (the 1.15 pass, §10.109.2) reads the
built building files through a BOM-stripping `rd()` and wrote them back with `fs.writeFileSync(f, out)`; the same bug `emit_secondaries.mjs`
fixed on 2026-09-24. Harmless in play (the engine reads the file anyway), one log line per file per load. **Fix:** the write prepends
`﻿`. **Detector:** `tools/lint_bom.mjs` on the built mod (every `.txt` under `common/` and `events/`, every `.yml` under `localization/`;
a file whose vanilla counterpart has no BOM either is allowed). Proven: FAIL on `mod_g1152il` and on the 1.1.1 release build, naming the two
files; PASS on the build after the fix.
### L54 — a short run measured on one book, the century played on another

*Since 2026-11-27 the gate has a third continuation form beside the same-book one and the defines probe: the recipe probe
(BALANCE_FRAMEWORK §10.118.2, `"recipe_probe": true`, run_kind `probe:recipe`, checked by `tools/testbed/recipe_probe_diff.mjs`). Its
trip has been shown only by the real refusals of 2026-11-27 (a `1.2.d3` → `1.2.d5` comparison fails on `ai_defines` and `pm_ai_value`).
`Test-LmL54` has no fixture for it yet (owed with the defines probe's, BACKLOG G). Its widened form, `"probe_ai": true` (§10.118.3,
run_kind `probe:recipe_ai`), also lets `ai_defines` and `pm_ai_value` differ and accepts build-path drift only when today's build of the
parent's book reproduces the parent's content layout (`Test-SbParentRebuild`). That rebuild check has been seen to pass, never to refuse.
Since 2026-12-06 (the wage probes, F323) a book parent's DEFINES probe takes the same rebuild check when a build path drifted since the
parent's commit (before, any drift but `build.ps1`'s overlay lines refused it); the built mod is then compared with the parent's
fingerprint and the defines file must be the only addition, as before. Seen to pass (`20261206_015151`, `20261206_031332`) and to
refuse once (2026-12-06 05:51: the parent's rebuild failed on a live L25 in a new reader; fixed, then it passed).*

**Defect.** A config's economy is read on a short run (1836 to 1855, say) and the century is then played on a different book: a later
copy, a sibling of the chain, the same name regenerated. Nothing fails. Both runs build, play and report, each `build_state.json` is
correct about its own run, and the short run's reading is quoted for the century's book. The ruling (the user, 2026-11-17,
BALANCE_FRAMEWORK §10.118): *"Everything other than syntax-measuring or performance probes (where, for example, deliberate worsening is
permissible to understand the impact) must be measured on the exact same books as the full runs."* and *"Ensure that this is so by
machinery, that there's no separate 'shorter run book' at all, so no room for mistakes."*

**How it was found.** By ruling, before the 1836–1855 runs planned for the extraction book: the schedule format let any run name any
config and any end date, and a continuation's `parent` was provenance text that nothing compared with what the continuation built.

**The gate** is `tools/testbed/lib_same_book.ps1` (functions only), which `run_schedule.ps1` calls:
- **At plan time** (`Get-SameBookPlan`), before preflight, the estimate and any build, and under `-WhatIf`: a run on an arm that
  builds a book of ours, `{kind: config}` or `{kind: release}` (the player build of a book), whose `until` is before the full span
  throws unless it is a **probe** (`"probe": "syntax"` or `"performance"`, run or `defaults`; any other value throws) or a
  **checkpoint leg** (`"checkpoint": true` on the run). A checkpoint leg whose save would not be kept throws (`-NoSaveHarvest`, or
  `autosave_interval: never`); so do a probe that is also a checkpoint or a continuation, a checkpoint flag on a full-span run, and a
  continuation that stops before the full span without `"checkpoint": true`.
- **The full span is `1936.1.1` and a schedule cannot move it.** The key `full_until` may be absent or say exactly that; any other
  value throws, earlier or later. An earlier one would have been the way round the gate: a short run on a book read as "full".
- **Not gated:** `control` (vanilla + telemetry), `external` (someone else's mod + telemetry) and `overlay`, which is vanilla +
  telemetry + one declared file (`common/pop_needs/00_pop_needs.txt`; `build.ps1 -Overlay` throws on anything else), so it carries no
  recipe, building or technology of a book. A short run there needs no flag and is recorded `short`.
- **A continuation** (`continue_save`) must name its `parent` run, and `Assert-SameBookContinuation` compares, at plan time and again
  before that run's build: the parent's arm; this run's config sha256 against the parent's `config_sha256`; the tree twin's sha256
  against the parent's `tree_sha256` (recorded from 2026-11-17; for an older parent the twin is checked by commit where git tracks it);
  on a third-party arm, the mod's layout fingerprint (the one the scheduler takes when the schedule starts) against the one in the
  parent's `external_mods`;
  the installed game's version; that the parent was not built from uncommitted build inputs; and that nothing among the paths a build
  reads (`Get-SameBookBuildPaths`) differs between the parent's commit and HEAD or is uncommitted. Every failed check is listed in one
  error. `mod/.metadata/metadata.json` counts only when it differs beyond the `(built …)` stamp every build writes into its name.
- **After the build, before the launch** (`Test-SameBookLayout`): the built mod's layout fingerprint against the parent's. From
  2026-11-17 a run records `fingerprint.content_layout_sha256`, every file but the `zzz_v3tb_*` instrument, so a continuation with a
  later `until` (more red-flag dates, a larger telemetry file) compares exactly. For an older parent only the whole-mod `layout_sha256`
  exists; it is compared as it is and a mismatch throws, the message saying whether the two `telemetry.json` specs differ.
- **Records.** Each run's `build_state.json` carries `deterministic.run_kind` (`full` · `checkpoint` · `probe:syntax` ·
  `probe:performance` · `continuation` · `short`, the last for a short run on an arm that builds no book of ours) and `full_until`;
  `ledger/lib_runs.mjs` `usableRuns()` drops every `probe:*` run and prints it.

**Detector.** `Test-LmL54` (repo-side: every build and the pre-batch gate). It does not walk `tools/testbed/schedules/`, whose old
schedules hold many short config runs and are records. It proves the gate exists and trips:
1. every fixture schedule of `tools/testbed/fixtures/same_book/` through `Get-SameBookPlan`, the function the scheduler calls, each
   throwing (with its expected text) or passing (with its expected run kinds) as its `_expect` says, at least five of each; three
   must be there by name and refused: `short_config_no_flag`, `short_release_no_flag` and `full_until_1900`;
2. the headline error names the rule, §10.118 and the three legal forms; a checkpoint leg under `-NoSaveHarvest` throws;
3. the continuation comparisons on a synthetic parent: the same book passes; a different config, tree twin, game version or arm and a
   parent built dirty each fail, the book failure naming both sha256 values; on a third-party arm the same copy of the mod passes,
   and a changed copy, a parent with none on record and a mod nobody fingerprinted each fail, naming both layout fingerprints;
4. the layout comparison on a scratch folder: a changed book file fails; a changed telemetry file passes on the content fingerprint
   and fails on the whole-mod one;
5. `run_schedule.ps1` calls the gate and the continuation check on live lines before its preflight call and its `-WhatIf` return, and
   the layout check before the observer launch; `run_observer.ps1` still records the fields;
6. `fixtures/same_book/check_readers.mjs`: `usableRuns()` keeps three stub runs and drops the two probes.

**Proven 2026-11-17** (in a worktree, while a batch played in the main checkout; nothing was built or launched):
- through the scheduler, `run_schedule.ps1 -Schedule <fixture> -WhatIf`: a short config run with no flag throws (`run #1 (setup 'book',
  kind config, until 1855.1.1): a SHORT RUN ON A BOOK …`); `probe: "banana"` throws (`is not a probe kind`); `probe: "syntax"`,
  `checkpoint: true` and a full-span run pass the gate (`same-book gate (L54): 1 run(s) pass at full_until 1936.1.1 - checkpoint x1`);
- a continuation of the real run `20261112_113429_g1151-alt-vanilla10-canon10/run002_canon` on its own book passes every check before
  the build (`book: sha256 697d4869aefc3225 = the parent's`, game 1.15.1, nothing among the build paths changed since `4ff8e31`); on
  the 1.15.0 canon it throws: `BOOK: this run builds …g115c-canon-bz-dcu-ra-il.json (sha256 a52b0acacd6b6b6e), the parent ran
  …g1151-canon-bz-dcu-ra-il-aw.json (sha256 697d4869aefc3225) - a different book`;
- against the 1.1.0 release commit `8cbe4a0` the build-path check lists six files (two emitters, `telemetry_lib.ps1`,
  `ui/vanilla.js`, the tree twin, `metadata.json`'s version); an unknown commit is "cannot be verified", which also throws;
- broken on purpose, twice. With the gate's condition disabled in the library: `L54 FAIL … short_config_no_flag.json: the gate PASSED
  a schedule it must refuse (run kinds: short)` (four fixtures). With the scheduler's call commented out: `L54 FAIL … run_schedule.ps1
  does not call the gate on a live line (… Get-SameBookPlan -1 …)`. Restored: `L54 PASS — 10 fixture(s) refused and 5 passed as
  expected; continuation comparisons 7 of 7; layout 4 of 4`, also under StrictMode;
- the observer's own `Write-BuildState`, lifted out through the AST and run on the tracked `mod/`, writes `run_kind`, `full_until`,
  `tree_sha256` (`2928a5bf79758281`), `content_layout_sha256` and `build_paths_dirty`, and that file read back as a parent passes for
  its own book and fails for another; the three copies of the layout algorithm agree on that folder;
- the readers: the ten `canon` runs of `20261112_113429` are still ten; a copy of one with `run_kind: probe:performance` is dropped;
- the scheduler's own run loop, end to end with STUBS: the real `run_schedule.ps1` and `lib_same_book.ps1` copied into a throwaway
  git repository (a path with spaces, like the batch checkout's) whose `build.ps1`, `run_observer.ps1`, `preflight.ps1`, archiver and
  harvester are stubs. (A) a checkpoint leg to 1855: `run 1 is a CHECKPOINT run`, the observer handed `-BuildTree … -RunKind
  checkpoint -FullUntil 1936.1.1`, `session.json` index `run_kind=checkpoint`. (B) its continuation to 1936: every check passes,
  `same-book (L54): the built mod's content layout cc7845626a11fdc4 = the parent's [content]` while the two whole-mod layouts differ
  by the telemetry file, the observer handed `-RunKind continuation … -ContinueSave`, `continuation.json` carries `same_book`. (C) the
  continuation on another book: refused at plan time (`BOOK`, `TREE TWIN`), exit 1, no session folder. (D) the same book with a build
  that comes out different: `SAME-BOOK CHECK FAILED after the build of run 1`, exit 3, status `same_book_mismatch`, the observer never
  launched. (E) two continuations, the first build leaving an untracked emitter behind: run 2 is refused before its build (`BUILD
  PATHS: 1 uncommitted or untracked file(s) … ?? tools/emit_left_behind.mjs`), exit 3. (F) a third-party arm: a checkpoint leg, its
  continuation on the same copy (`third-party mod: layout 148879eeddaf2e5d = the parent's`, played), then on a copy with one file
  added: refused at plan time, `EXTERNAL MOD: this run loads … (layout bde30ab496bb7505), the parent ran … (layout
  148879eeddaf2e5d) - a different copy of the third-party mod`, exit 1, no session folder;
- the three holes closed the same day, each broken on purpose and seen to trip. The schedule's `full_until` honoured again: `L54 FAIL
  … full_until_1900.json: the gate PASSED a schedule it must refuse (run kinds: full)`. `release` taken out of the gated kinds:
  `short_release_no_flag.json: the gate PASSED a schedule it must refuse (run kinds: short)`. The third-party comparison disabled:
  `continuation, a changed third-party mod: expected exactly one 'EXTERNAL MOD:' failure, got 0`. Restored: `L54 PASS — 12 fixture(s)
  refused and 8 passed as expected; continuation comparisons 12 of 12; layout 4 of 4`. Through the scheduler, `-WhatIf`:
  `schedule key "full_until": "1900.1.1" - the full span is 1936.1.1 and a schedule cannot move it …`; `run #1 (setup 'release',
  kind release, until 1846.1.1): a SHORT RUN ON A BOOK …`.

**Not yet executed** (a branch that has never run is not known to work): any of it with a real build and a real game. The post-build
comparison has run on a stub build's three files, not on the 298 a real build writes; the real observer has not been launched with
`-RunKind` / `-FullUntil` / `-BuildTree` (its `Write-BuildState` ran in isolation); no continuation has been played on a save the game
then loaded; `stitch_session.mjs` has not met an absolute `parent`. The first checkpoint leg and its continuation are that proof:
read the `same-book (L54)` lines of `session.log` and the two `build_state.json` files, and compare the two runs'
`content_layout_sha256` by hand once.
**Executed 2026-11-20/21 (FINDINGS F275):** two canon checkpoint legs to 1855.3.1 (`20261120_230717`) and a continuation of run 1 to
1857.1.1 (`20261120_235854`), a real build and a real game each. The post-build comparison passed on the real 298-file build
(`content layout 67319da6d656dfe0 = the parent's`; the whole-mod layout differed by the telemetry file alone), the observer ran with the
new arguments (`run_kind` checkpoint / continuation, `full_until` 1936.1.1 in both `build_state.json`), the game loaded the kept save
and played on, compared by hand once. A leg that stops off 1 January keeps its last 1 January save (the game writes none at its stop date).
Still not met: `stitch_session.mjs` with an absolute `parent`; a continuation from another checkout.

**Limits.** (1) The game's version is the launcher's `rawVersion`: a hotfix that keeps the number is caught only by the layout
fingerprint. (2) Every layout fingerprint, the built mod's and a third-party mod's, sees file names and sizes, not contents: a change
that keeps every file's size passes it. The book itself is compared by sha256; the fingerprint is the backstop for what the build
reads besides. (3) Two checkouts of one commit can differ in line endings (a fresh worktree under `core.autocrlf` checks
`tools/telemetry_lib.ps1` out with CRLF where the main checkout holds LF; L8 fails there for that reason alone), which `git status`
does not show and which changes emitted sizes: continue a run from the checkout that played its parent. (4) Standing schedules written
before the gate that hold a short run on a book are refused as they are: `schedules/no_dlc_load_test.json` and
`schedules/polish_final_smoke.json` (both to 1841) need `"probe": "syntax"` in their `defaults` before their next launch. They were
left as the records they are.

### L55 — a ledger reader that counts the tiered deposits as manufacturing

**Defect.** The mod 1.2 book carries its nine tiered deposits (coal, iron, lead, sulfur, copper, gold, fishing, whaling, oil; §10.115) in
the same `cfg.industries` array as the seventeen manufacturing industries. A ledger reader that walks every enabled entry to build its
tier map counts mines, wharves and rigs as tier rungs. A deposit's first rung key IS vanilla's building key (`building_coal_mine` …), so
on a VANILLA run the same reader also counts vanilla's mines as tier-0 rungs. Nothing fails: the report fills and reads well. Building a
lower deposit rung while holding a higher one is the design (each rung has slots of its own), so the tier lines move a lot.

**How it was found.** F285 §3 (2026-11-22), re-reading the first 1.2 batch (F284) with and without the deposits: new levels below the
best tier 46.0% published against 26.2–28.5% on manufacturing alone; tier-1 workers 29.0M against 6.1M in 1935; a tier-0 factory's
payback 20 against 26 years. Only `criteria.mjs` and `lib_laggard.mjs` took `lib_industries.mjs`'s list (§10.123 point 4).

**The fix** (2026-11-22): every ledger reader that splits by tier takes `manufacturingList()` from `ledger/lib_industries.mjs` and prints
what it left out on stderr (`reportSkipped`): `lib_era_cols` (the employment columns), `analyse_ai_tier_choice` / `analyse_ai_tier_profit`
(below the best tier), `fill_payback`, `fill_old_plants`, `lib_obsolescence` (its default), `report_data` / `report_data2` /
`analyse_gdp_gap` (tier maps manufacturing only; construction points still priced at every industry's own cost), `fill_indecomp` (the
deposit rungs into the broad sector `extraction`, where vanilla's mines are), `downsize_telemetry` (deposit levels "outside the ladder"
in both arms), and outside the fill `payback_by_decade` and `old_rungs_by_industry`. `misplaced_capital` classes the deposit rungs as
MINES (gold out by §10.92.1) and reads each rung's slots from the build's map (`--mod-map`). Readers that rightly need every industry
carry a marker: `input_price_flags` (every producer and consumer of a good), `lib_runs` (a family is the whole structure). The tiered
deposits have a section of their own (`fill_deposits.mjs`).

**Detector.** `Test-LmL55` → `tools/lint_ledger_industries.mjs` (repo-side: every build and the pre-batch gate). It walks every script
`fill_ledger.sh` runs (`node $L/<x>.mjs`), the tools a step runs by name (`run('<x>.mjs')`) and every local module they import, followed
through; each that reads the book's industries (`cfg.industries`, or already `manufacturing(` / `manufacturingList(` / `depositList(`)
must take the manufacturing list or carry `L55: ALL INDUSTRIES — <why>` / `L55: REVIEWED — <why>`. Fewer than five such readers fails
(an empty walk proves nothing).

**Proven 2026-11-22:** on HEAD `9ff63cef`'s ledger (a `git archive` copy, `--root`): `L55 FAIL: 14 ledger reader(s) …` (analyse_gdp_gap,
report_data, report_data2, fill_payback, fill_indecomp, input_price_flags, misplaced_capital, fill_old_plants, downsize_telemetry,
lib_runs, lib_era_cols, analyse_ai_tier_choice, analyse_ai_tier_profit, lib_obsolescence); today's ledger with `fill_payback.mjs` put
back to HEAD, through `preflight.ps1 -RepoOnly -Only L55`: `PREFLIGHT FAILED: 1 landmine(s) live - L55` naming `fill_payback.mjs`;
restored: `L55 PASS: 16 ledger readers of the book's industries, every one on the manufacturing list or reviewed (36 files walked)`; with
`fill_deposits.mjs` in the fill, 17 readers of 37 files (it first tripped the detector itself, unmarked, and carries `L55: REVIEWED`).

**Limits.** The walk sees the ledger fill only: the forty-odd diagnostic readers outside it (`craft_*`, `rung0_*`, `tiered_panel` …)
still walk every industry and need the same care before they are read on a 1.2 book. A reader that names the book's industries under
another variable than `cfg` / `CFG` is not seen.

### L56 — a research entry whose source cannot exist

**Defect.** A research entry counts staffed levels of named buildings, some only on named production methods. When a later change
turns such a method into a building of its own, or puts a counted rung behind the entry's own technology, the entry's script value
still loads and reads 0 for ever. The entry never ticks; the build, the load and the run all pass, and the technology simply arrives
late by ordinary research. The mod 1.2 book did it three times: the tiered deposits made the engine pumps, steam trawlers and steam
whaling ships rungs (the railways and flash-freezing entries counted them as methods of the base buildings), and gave navigation an
entry sourced on the first whaling rung, which navigation itself unlocks. A fourth is older: combustion engine counted the Diesel
Engines rung, unlocked by compression ignition, which needs combustion engine (in the canon too).

**How it was found.** F286 §2 (2026-11-22): 0 stage completions for railways and flash freezing in five centuries of `m12b-first`,
against 12.6 and 26.7 a run in the canon; then F287 §1, the detector's first walk.

**Detector.** `Test-LmL56` → `tools/lint_research_sources.mjs <modRoot> <config>` on the BUILT mod: every script value a research bar
compares is walked to its building terms — the building is defined, it offers at least one counted method, neither is unlocked by the
entry's own technology or one that needs it; every required technology and every named ship type exists. It FAILS a book that carries
`research_events.require_live_sources` (set by `make_book12.mjs --tech-pass 1`, so `m12d-first` on). A book without the key predates
the check: the canon and `m12b-first` / `m12c-first` are records that must still build, so their defects are printed as KNOWN and the
check passes. Proven 2026-11-22: `--strict` FAILS on `mod_m12c` (seven errors: three dead entries and the diesel source), lists the
canon's one, PASSES on `mod_m12d`.

**The fix** (`m12d-first`, BALANCE_FRAMEWORK §10.129 item 1, §10.130): railways counts the coal and iron mines' rungs of tier 1 and
later, flash freezing the fishing and whaling rungs of tier 2 (`min_tier` on an industries source), navigation has no entry, combustion
engine counts the motor's Compound and Electric Engines rungs.

**Limits.** It reads whether a source CAN exist, not whether anyone reaches its mark (F286's subject), and not the frontline, naval or
idea conditions beyond their ship types. A source dead only in part (an "every tier" source counting a rung behind the technology's
own successor) is a warning.

### L57 — a rung's method without its vanilla method's non-goods effect

**Defect.** A rung's main method is written from the book's recipe fields (goods, employment, pollution, …), not copied from vanilla's. Whatever
vanilla's method does beyond those fields is lost, and nothing fails: the tiered gold mines of the mod 1.2 books minted nothing from their
main methods (vanilla's `country_minting_add` 250 / 500 / 750 / 1,000 a level), while their gold sold and their jobs filled. The
shipyards' `country_ship_construction_add` and the electricity gate (POLISH B4) were earlier cases of the same class.

**How it was found.** The user's question about gold and treasuries (2026-11-24), then the built methods compared with vanilla's (F296). Every 1.2
century to that date played so.

**Detector.** `Test-LmL57` → `tools/lint_rung_effects.mjs <modRoot> <config>` on the BUILT mod: for every rung with a `vanilla_pm`, every modifier of the vanilla
method that is not a goods or employment line is on the built one (pollution equal, others non-zero) and every gate but the technology is there;
for every vanilla method the book rescales (`pm_goods`), a `country_*` effect takes the same ratio as its output. It FAILS a book that carries
`_deposits.country_effects` (`make_deposit_config --country-effects`); a book without it predates the check and its defects print as KNOWN.

**Proven 2026-11-24:** on the canon's build six KNOWN defects and, with `--strict`, exit 1; on the fixed builds (the output-scaled first version, then `1.2.d2`) 0 defects; on a copy of the first with one
minting line set to 0 and one explosives line unscaled, 2 ERRORs and exit 1.

**Limits.** A rung with no `vanilla_pm` (the four minted ones) is not compared, nor is a merged rung's host-side group; a building-level
field is L49's; a `country_*` effect outside `workforce_scaled` is refused by `make_deposit_config`.

### L58 — a slot of the book that is not on the built map: one emitter writes vanilla over another's file

**Defect.** Two emitters produce the same file, and the later one starts from the GAME's copy. `emit_deposit_slots.mjs` wrote `map_data/state_regions` from vanilla over
`emit_dams.mjs`'s dam slots; the dams' group stays `capped_by_resources`, and with no entry the engine builds without a cap. The mod loads, nothing logs, the linters pass.

**How it was found.** F298 (2026-11-24): 435–1,559 dam levels on 181 slots in every mod 1.2 century, 6–27% of all construction points of 1900–35. The reader that sees it
(`dam_slots.mjs`) was in every report's list and had not been run on a 1.2 batch; since 2026-11-25 `fill_ledger.sh` runs it.

**Detectors.** (1) `Test-LmL58` → `tools/lint_map_slots.mjs <modRoot> <config>` on the BUILT map, in every build and preflight: every resource4 dam project's slot and every deposit rung's
entry is on the map, no dam slot stands elsewhere, and with those lines taken out every state region is vanilla's. (2) In `build.ps1`, `tools/emit_trace.mjs` (a node preload that logs the files each emitter reads
and writes) and `tools/lint_emit_trace.mjs`: a file one emitter writes after another wrote it fails unless the second read it in between. (3) `emit_ai_construction.mjs --check`: the construction target in the final
build carries §10.135's term once and is vanilla's otherwise.

**Proven 2026-11-25:** (1) 122 defects on `mod/` as `1.2.d2` built it and on `mod_m12b`, 0 on `1.2.d2.1`; (2) with the old deposit emitter over the new build under the trace, 15 files overwritten unread, exit 1, and the repaired build 57
hand-overs all read; (3) exit 1 on a build with `1.2.d2`'s strategy file.

**Limits.** (2) sees node emitters and `build.ps1`'s `WriteText`, not `convert_history.ps1`, and takes a read as an edit in place: an emitter that reads and ignores is not seen, which is what (1) is for.

### L59 — a goods or employment line of a production method outside its `building_modifiers`

**Defect.** A method's `goods_input_*_add`, `goods_output_*_add` and `building_employment_*_add` act only inside its `building_modifiers`. Written into
`state_modifiers` or `country_modifiers` they load, log nothing and do nothing. `emit_secondaries.mjs` (`toEngines`, §10.116 ruling 8) inserted the
engines of the factory power lines after the method's first `workforce_scaled`, which on 17 methods is vanilla's pollution block under `state_modifiers`:
those methods charged neither the tools they lost nor the engines they gained.

**How it was found.** Reading the automation methods for the user's standing check on automation under labour shortage (2026-11-28); confirmed on a
kept `1.2.d4` save (1921: 373 buildings on such a method, none buying engines). Every 1.2 book from `m12-first` to `1.2.d5` played so (BUGS_AND_FIXES
2026-11-28).

**Detector.** `Test-LmL59` → `tools/lint_pm_modifier_scope.mjs <modRoot>` on the BUILT mod's `common/production_methods`, in every build and preflight:
any such line in a block other than `building_modifiers` is an error.

**Proven 2026-11-28:** 17 ERRORs and exit 1 on the `1.2.d5` build; 0 on vanilla 1.15.2's 450 methods; 0 on the `1.2.d5.1` build.

**Limits.** Only production methods; a line inside `building_modifiers` but in the wrong scaling block (`level_scaled` against `workforce_scaled`) is
not judged.

### L60 — a telemetry block that crashes the engine

**Defect.** The `treasury` block (telemetry v5–v17: `TCASH` / `TREV` / `TEXP` / `TRADE` over every country, the in-game budget panel's
data functions, phase 2 of a dump) crashed game 1.15. Nothing fails at build or load: the game dies at some later firing, resumes from its
autosave, and the batch carries on, so the cost is relaunches, replays and lost log tails, and the trail is a date pattern, not an error.

**How it was found.** 2026-11-12, by the dates of 18 game deaths (BACKLOG G); confirmed 2026-12-18 (FINDINGS F351): of 91 game deaths in the
game-1.15 sessions, 42 fell on 1 March of a dump year, the block's one firing day; the dumps kept for eight of them fault mostly in one
allocator routine (`victoria3.exe+0x440031d` four times, `+0x440453a`, `+0x445d53d`): heap corruption caught later, not a script error. A
vanilla + telemetry run that fired the block every month (`20261218_124858`) died 7 times in 1836–1874, six on the 1st of a month, in six
different months; its one dump faults at `+0x440031d`. Its control without the block (`20261218_141505`) played 1836–1849 without a death.

**Fix.** Removed in telemetry v18 (the user, 2026-12-18: *"Remove it outright"*). `New-TelemetryScript` throws on the name, which stays in
`REMOVED_TELEMETRY_METRICS` so an old schedule listing it fails at its build instead of emitting nothing (L36 still resolves the name);
`summarise.ps1` no longer writes `treasury.tsv`. Nothing read its output; the budget is in every save summary. `treasury_probe` calls the
same functions (tracked tags only, one per line) and keeps the risk: run it only knowing that.

**Detector.** `Test-LmL60` (repo-side, every build and batch gate): every name in `REMOVED_TELEMETRY_METRICS` must make the generator throw.
**Proven 2026-12-18:** PASS on the v18 library; FAIL with the refusal disabled.

**Limits.** The class has no general detector: a script data function that corrupts the engine's heap shows only as game deaths. The way to
find the next one is the death dates (`meta.json` `attempt_log`: `ended_at_ingame`, `crash_dirs`) against each block's firing days, and the
dumps' faulting addresses (FINDINGS F351 reads them from the minidumps' module lists).

### L61 — a vanilla production method our numbers removed from the game

**Defect.** `emit_secondaries.mjs` leaves a line off a main method under which it would take a good or a job below zero (§10.93). Where that happens
beside every main method the line has, the method is in no building of the game. Nothing fails: the build log says it in one line of about thirty.

**How it was found.** The user, 2026-12-20, on reading that Elastics was dropped because its fabric goes negative: *"this is completely unacceptable.
Such trips should highlight to the user that something need changing, not completely remove a valid vanilla PM because we tuned the numbers so that
it's never valid."* Elastics was in mods 1.0 to 1.1.3 and in no 1.2 book from `m12-first` (2026-11-21) on, though §10.119 item 2 rules it beside
Electric Sewing Machines: there the line saves 89.9 fabric and the main method uses 71.7.

**Detector.** `Test-LmL61` → `tools/lint_lost_methods.mjs <modRoot> <config>` on the BUILT mod against the installed game, in every build and preflight.
- **FAIL:** a method some vanilla building offers is offered by none here, as itself, as a rung's main method or as a minted copy.
- **Passed over:** a method whose absence the book explains in `lost_methods_ruled` (the § and the reason).
- **WARN, with its text:** the books measured with the loss (`config/lost_methods_known.json`, never extended to a new book), and a line missing
  beside one main method where vanilla offers it and the compatibility review allows it. Today that is Precision Tools beside Mechanized Workshops.

**Proven 2026-12-20:** FAIL on the `1.2.d7` build (not on the list), WARN on `1.2.d13`, none lost on `1.1.3.d1`.

**Limits.** It sees a method that is absent, not one that is present and never worth running. The per-main-method check covers the tiered industries
of `lib_secondary_compat.mjs` only; crafts are left out.

### L62 — a harness feed that overwrites the player's save

**Defect.** `-continuelastsave` loads the save whose title `continue_game.json` names (L32). The continuation feed (`-ContinueSave`) and the
crash-resume feed copied the save they wanted loaded over `<that title>.v3`. After a manual save the pointer names the PLAYER'S file. Nothing
fails: the run loads and plays, and the player's save now holds an observer game under its own name.

**How it was found.** The user, 2026-12-23, could not find their manual Egypt save on `1.2.d16`. The 1.2.d17 ownengines probe
(`20261223_003017`, 00:31) had fed `…1.2.d16-n3\run001_d16\saves\0100_20261222_163428_autosave.v3` (41,824,654 B) as `egypt_1859_03_24.v3`,
nine minutes after the user saved it. No copy survived.

**Fix and detector.** Every copy into the save folder goes through `Invoke-SaveFeed` (`tools/testbed/lib_save_feed.ps1`). It writes only the
engine's autosave slots or the harness's own `pmr_harness_feed.v3` and throws on any other name. A continuation always feeds under its own name,
with the pointer rewritten to it, so a player's autosave slot is not touched either. A resume keeps an autosave title (L32's proven path) and
switches to its own name otherwise. `Test-LmL62` runs the feed on a throwaway folder whose pointer names a player's save, and reads `run_observer.ps1`
for a copy into the save folder made any other way.

**Proven 2026-12-23:** FAIL with the old behaviour put back into the feed (nine findings), FAIL with a direct copy put back into
`run_observer.ps1`, PASS on the fix.

**Probed in-game 2026-12-23 12:11:** the pointer named a decoy player save (a 1936.1.1 game). `Invoke-SaveFeed -OwnTitle` fed the 1.2.d17
ownengines probe's 1939.1.1 autosave and rewrote the pointer. `probe_resume.ps1` with `mod_sched_d17` then logged LOADED at its first fresh
tick, 1939.1.1. Every autosave slot held 1936.1.1, so the engine loaded the harness's own pointer. The decoy was byte-identical afterwards,
and all 42 saves and the pointer were restored byte-identical. **Limits.** The engine's own autosaves still rotate the player's autosave slots
during any run; only named saves and, in a continuation, the slots before the run are protected.
