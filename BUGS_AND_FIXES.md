# Fixed bugs & root causes

A running log of **non-obvious bugs**, their real root cause, and the fix — the kind that the economics
linter can't catch and that took real investigation to pin down. **Not loaded into context by default.**
Consult it:

- when investigating a **new bug** (the same root causes recur — especially the PM-emitter whitelist and
  main-PM renaming),
- on an **explicit ask** ("what did we fix / why did X break"),
- after a **game update**, alongside `ON_GAME_UPDATE.md`.

Each entry: symptom → root cause → fix → how to detect/prevent next time. Newest first.

**The archive.** The entries about the retired six-rung solver (`era_scenarios.mjs` and its kin, closed since BALANCE_FRAMEWORK §10.80) were moved
verbatim to `BUGS_AND_FIXES_ARCHIVE.md` on 2026-10-24 (user ruling for the records: "index + archive"); each leaves its heading here with a
pointer. The entries were also put back into the newest-first order this file promises (thirty entries of 2026-08-05 → 09-17 had been
appended oldest first after the July ones); no entry's text changed.

## Index

**live** — the code it describes still runs and the trap can recur. **partly** — part of it still applies (the note says which).
**record** — the code is gone or changed; kept for the root cause. **archived** — moved to `BUGS_AND_FIXES_ARCHIVE.md`.

| date | entry | area | status | note |
|---|---|---|---|---|
| 2026-12-23 | a continuation probe wrote an observer save over the user's manual Egypt save: the feed copied under whatever title the continue pointer named | testbed | fixed 2026-12-23 | landmine L62 (lib_save_feed.ps1, Test-LmL62); the save itself is lost |
| 2026-12-20 | Elastics is in no mod 1.2 book: the build drops a line that takes a good below zero, and said so in one log line | build/emitters | live | landmine L61 (lint_lost_methods.mjs); the recipe itself is fixed with the luxury rework's book |
| 2026-12-19 | the ledger's scorecard hid its verdict column behind a sideways scroll: the list of trips sat in the number cell, which never wraps | testbed | fixed 2026-12-19 | fill_scorecard.mjs (the list moved to the line's cell); fill_verify.mjs fails on a scorecard wider than its box at 1000 px, proven on the broken page |
| 2026-12-18 | a stopped run sat for 10+ minutes in the observer's final log merge: a quadratic de-duplicate over 575k telemetry lines | testbed | fixed 2026-12-18 | run_observer.ps1 V3TB harvest: List.Contains -> a HashSet beside the ordered List |
| 2026-12-13 | the charter refresh named the Russo-Baltic Wagon Factory `baltic_wagon_factory`: the company parser stopped at a hyphen | build/emitters | fixed 2026-12-18 | emit_companies.mjs openerRe takes `-`; the refresh checks its company keys against an independent read and throws |
| 2026-12-12 | the Russian literature bars' rewritten conditions kept vanilla's hand-written tooltip lines, naming the t0 academy and a 50% share the mod dropped | build/emitters | live | emit_vanilla_refs.mjs rlitBarLoc; TIER_REFERENCE_AUDIT A79 |
| 2026-11-28 | the engines of 17 factory power lines were written into the state pollution block, where the game drops a goods input without a word | build/emitters | live | emit_secondaries.mjs toEngines; landmine L59 |
| 2026-11-27 | the scheduler died silently (looking hung) in the book-parent probe check when the probe writer printed to stderr | testbed | live | lib_same_book.ps1 Add-DefinesProbeFile; any `& native 2>$null` under Stop |
| 2026-11-19 | two owned building files shipped without a BOM since the 1.15 pass, and the smoke check called the lexer line naming them vanilla noise | build/emitters | live | emit_ai_value_adds.mjs write; landmine L53 |
| 2026-11-12 | the downsizing reader would have priced a mod run's lost levels with vanilla's files alone when its build folder was gone | testbed/ledger | live | downsize_telemetry.mjs --mod-path; misplaced_capital run-folder groups |
| 2026-11-08 | "socialism: Inception": vanilla's loc line for Socialism ends in a comment, so the tree twin recorded the key as the name | build/emitters | live | emit_research_events.mjs techName; the extractors |
| 2026-10-29 | the report gate's browser check left 45 headless Edge processes running: Edge's launched process hands off to another | testbed/ledger | live | fill_verify.mjs layout check cleanup |
| 2026-10-28 | a new preflight check passed when run by hand and threw inside the scheduler: StrictMode 2.0 is inherited | testbed/preflight | live | every Test-Lm* run under the scheduler's StrictMode |
| 2026-10-28 | the save summaries froze every old country's GDP at early January 1936 in any later save: a trend ring read by position | testbed/readers | live | save_state_summary.mjs trends; landmine L43 |
| 2026-10-27 | the aircraft carrier's technology had no naval research entry: vanilla's one multi-line `unlocking_technologies` | build/emitters | live | emit_research_events.mjs SHIP_BY_TECH |
| 2026-10-26 | five electricity-consuming rungs could be built in a state without electricity | build/emitters | live | lint_pm_combos check 9 |
| 2026-10-26 | a run lost to the observer's own landing guard: a crash after an early-death fresh restart read as a foreign save | testbed/harness | live | landmine L42 |
| 2026-10-21 | the power-bloc canning switch pointed at a method our food building does not carry | build/emitters | live |  |
| 2026-10-21 | the research bars' tooltips never named the conditions: a term behind a failing `if` is... | build/emitters | live |  |
| 2026-10-21 | L28 fired on floods of identical log lines; and three latent ways the log mirror could ... | testbed/harness | live |  |
| 2026-10-17 | the Qing and Japan counted as NOT isolationist for the research entries' follower halving | build/emitters | live |  |
| 2026-10-11 | the 2026-10-05 fix made every merged building's secondary copies unselectable | build/emitters | live |  |
| 2026-10-07 | the harvester died at launch on the first run after the slowdown quarantine shipped | save-harvest | live |  |
| 2026-10-06 | "the save melts slowed with the game" was the game's own slowdown measured twice; two w... | testbed/harness | live |  |
| 2026-10-05 | a merged building listed every secondary twice, under one name and one icon | build/emitters | partly | its fix was reverted by the 2026-10-11 entry |
| 2026-10-05 | a shift+click queued five dam levels past the project's cap, and all five were built | build/emitters | live |  |
| 2026-10-03 | a merged rung's recipe had NO break-even drift guard, and the lint judged every buildin... | build/emitters | live |  |
| 2026-10-02 | the craft rungs showed vanilla's Elastics, Precision Tools and Bone China at vanilla nu... | build/emitters | live |  |
| 2026-09-30 | the save summary kept ONE country record per definition: a civil war's other side, a re... | save-harvest | live |  |
| 2026-09-30 | the obsolescence reader read NOTHING from a quarterly-save session and said "6 runs"; t... | ledger/analysis | live |  |
| 2026-09-30 | an apostrophe in 27 research-bar texts broke their tooltips and put ~1,500 parser error... | build/emitters | live |  |
| 2026-09-25 | the research entries never showed their conditions: the emitter wrote them into `_desc`... | build/emitters | live |  |
| 2026-09-25 | the two owned building files shipped without a UTF-8 BOM, and the engine's lexer said s... | build/emitters | live |  |
| 2026-09-24 | the canonical `mod/` shipped a RETIRED book's start-population seed for three weeks, an... | build/emitters | live |  |
| 2026-09-21 | the run-level STOP watcher died on its first tick and nothing said so: `-Session` takes... | testbed/harness | live |  |
| 2026-09-17 | a crash before the first autosave restarted the run through `-continuelastsave` and "co... | testbed/harness | live |  |
| 2026-09-14/15 | a CTD during the autosave write defeated every resume: the engine loads the continue po... | testbed/harness | live |  |
| 2026-09-13 | every secondary production method kept VANILLA input quantities on every rung: the emit... | build/emitters | live |  |
| 2026-09-13 | the A/B ladder was keyed on the rung's INDEX, so a late industry's first rung carried a... | build/emitters | live |  |
| 2026-09-13 | the ledger's verdict table graded a 2.10× world GDP as "met" against a 0.8–1.25× band (... | ledger/analysis | live |  |
| 2026-09-13 | the whole batch died with the agent app: the scheduler was a descendant of the app's jo... | testbed/harness | live |  |
| 2026-09-13 | a relaunch drained the previous session's ring segments as its own: a false "continuati... | testbed/harness | live |  |
| 2026-09-10 | the resume verdict's stale-tail filter failed across midnight and killed a resume that ... | testbed/harness | live |  |
| 2026-09-09 | a ledger script added mid-batch failed the next run's BUILD (preflight L27) and aborted... | testbed/harness | live |  |
| 2026-09-07 | The observer died on its own log line while a heartbeat read the file, and the batch bu... | testbed/harness | live |  |
| 2026-09-05 | three ledger defects every published batch report carried (found filling canon4v-art3) | ledger/analysis | live |  |
| 2026-09-05 | the war-gate on_action compared a general's `owner` without an existence guard (948 scr... | build/emitters | live |  |
| 2026-09-04 | the log mirror re-copied the current log on a FALSE rotation (landmine L28) | testbed/harness | live |  |
| 2026-09-04 | L28's first detector read a benign rotation as a re-copy; and the converted history fil... | testbed/harness | partly |  |
| 2026-09-04 | a minted technology's modifier block written from a STRING (batch aborted at 8 minutes) | build/emitters | live |  |
| 2026-09-03 | the crash-resume "abort on the first tick" in `run_observer.ps1` was dead code (a mispl... | testbed/harness | live |  |
| 2026-09-03 | the ledger counted the four-rung book's DISABLED industries as tiered rungs: Britain's ... | ledger/analysis | live |  |
| 2026-09-03 | FIXED the same day: the art academy's research journal entries could never fire (employ... | build/emitters | live |  |
| 2026-09-03 | a patch script's `$$` reached the emitter as `$`, and the loc lost its `$good$` reference | other | live |  |
| 2026-09-03 | FIXED 2026-09-04 (after canon4-je-n5 ended): rescaled secondary methods shipped without... | build/emitters | live |  |
| 2026-09-03 | FIXED 2026-09-04: marines put two naval technologies on the war channel | build/emitters | live |  |
| 2026-09-02 | company `ai_construction_targets` duplicated per rung kept the AI rebuilding rung 0 in ... | build/emitters | live |  |
| 2026-09-01 | two ledger fill scripts read a HARDCODED session and ignored `--mod` (3rd and 4th of th... | ledger/analysis | live |  |
| 2026-08-31 | a resume that silently restarted from 1836 PLAYED THE CENTURY AGAIN, and was recorded a... | testbed/harness | live |  |
| 2026-08-31 | a `vanilla_pm_aliases` rung: the converter places the building, the tech grant never he... | build/emitters | live |  |
| 2026-08-30 | TWO added technologies are never researched by anyone, so four frontier rungs are dead ... | build/emitters | partly |  |
| 2026-08-30 | a new technology pegged behind `stormtroopers`, which ~2.7 countries per century ever r... | build/emitters | record | the technology is no longer minted; the rule (a technology is as reachable as its rarest prerequisite) bears on the deferred military-technology problem |
| 2026-08-30 | FOUR vanilla technologies left gating NOTHING by the four-rung re-peg (UNACCEPTABLE) | build/emitters | live |  |
| 2026-08-30 | THE VANILLA-LADDER REBUILD: tiers are vanilla production methods again | build/emitters | live |  |
| 2026-08-29 | ai_value keyed on the RUNG INDEX instead of the TIER (four-rung arm) | build/emitters | partly |  |
| 2026-08-29 | `make_tier4_techs.mjs` has NO ladder-era alignment step (latent, not yet harmful) | build/emitters | archived |  |
| 2026-08-19 | A builder's own diagnostic note written INTO the mod, breaking two building files | build/emitters | live |  |
| 2026-08-17 | `ROOT` is not valid in a `scripted_progress_bar`, and it cost 18,720 error lines a run | game-engine | live | fixed 2026-08-18 — the war gate is computed in `on_monthly_pulse_country` (`emit_research_events.mjs`); the entry's "not yet applied" predates that |
| 2026-08-16 | `predict_good_demand.mjs --obsession-budget 1` never loaded a single obsession — and it... | ledger/analysis | partly |  |
| 2026-08-12 | `build.ps1 -Config X` built X's buildings with the CANONICAL config's technologies | build/emitters | live |  |
| 2026-08-12 | A `+` in the wrong place aborts every concurrent-harvest batch, and blames the wrong sc... | testbed/harness | live |  |
| 2026-08-12 | A REMOVED EMITTER KEPT SHIPPING ITS FILE — `mod/` was never fully cleaned | build/emitters | live |  |
| 2026-08-12 | FOUR VANILLA KEYS CONTAIN A HYPHEN, AND AN `[a-z_0-9]+` ID CLASS MAKES THEM INVISIBLE | build/emitters | live |  |
| 2026-08-11 | Three ways to launch a process that never runs — the savegame harvest's first hour | save-harvest | live |  |
| 2026-08-11 | The vanilla building "anchor" was rung POSITION 1 — switching on the tier-0 rungs silen... | build/emitters | live |  |
| 2026-08-10 | A frozen PM selection was never re-validated against PROFIT — a −40% method shipped wit... | six-rung-solver | archived |  |
| 2026-08-10 | Every ceiling guard compared breach COUNTS — blind the moment anything was already brea... | six-rung-solver | archived |  |
| 2026-08-10 | The integer polish could not CLEAR a standing ceiling breach — and the macro veto block... | six-rung-solver | archived |  |
| 2026-08-09 | The tuner's raw-growth lever never reached the counts — `minCount` ignored for referenc... | six-rung-solver | archived |  |
| 2026-08-09 | The futility guard blocked growth at the CEILING it was needed for | six-rung-solver | archived |  |
| 2026-08-09 | The date gate's first runs: a field the model drops, and a wall that didn't propagate | six-rung-solver | partly | part 1 — `makeTiers` copies a fixed list of fields (`ui/econ.js` and the `builder.html` fork) — is still a live trap in the editor |
| 2026-08-09 | The pm_goods writer and the model disagreed on what an override IS | build/emitters | live |  |
| 2026-08-09 | The in-tier illogicality count was fiction — it scored recipes that never ship | six-rung-solver | archived |  |
| 2026-08-09 | The urban-centre reduction is what broke 1870 and 1900 | six-rung-solver | archived |  |
| 2026-08-09 | A raw-only solvency re-check recreated the phase-ordering bug it existed to close | six-rung-solver | archived |  |
| 2026-08-09 | The scale-limit verification counted subsistence fishing villages against the commercia... | six-rung-solver | archived |  |
| 2026-08-08 | The per-tier report scored a rung whose recipe that run had not solved yet — and read i... | six-rung-solver | archived |  |
| 2026-08-06 | ✅ CLOSED — crash resume was working all along; the HARNESS was throwing it away on a st... | testbed/harness | partly |  |
| 2026-08-06 | ⚠ (superseded) crash resume has NEVER worked: 4 of 4 full campaigns died mid-run and ev... | testbed/harness | partly | superseded by the 2026-08-06 entry just above it: crash resume worked; the harness discarded it |
| 2026-08-06 | `c:TAG` on a country that no longer exists is an ERROR, not `false` — and our own telem... | testbed/harness | live |  |
| 2026-08-06 | The provenance field that would have caught a wasted day was never populated — the sche... | testbed/harness | live |  |
| 2026-08-05 | Two CTDs in one long run, and a resume guard that earned its keep | testbed/harness | partly |  |
| 2026-08-05 | The answer was in a shipped comment all along | other | live |  |
| 2026-08-04 | A solver read BUILD OUTPUT and wrote SOURCE, so its convergence check verified nothing | six-rung-solver | partly |  |
| 2026-08-04 | The solver reported and shipped a state it had already invalidated | six-rung-solver | archived |  |
| 2026-08-03 | A fitted slope is not a structural constant — don't extrapolate one when the theory giv... | ledger/analysis | partly |  |
| 2026-08-03 | A scope that is correct at the start date is not therefore BOUNDED over time | testbed/harness | live |  |
| 2026-08-02 | A loop variable read before it is assigned gives the PREVIOUS iteration's data | build/emitters | live |  |
| 2026-08-02 | The wrong PM trigger makes every filter match everything | game-engine | live |  |
| 2026-08-02 | A script value that does not exist returns 0, not an error | testbed/harness | live |  |
| 2026-08-02 | A data function used as SCRIPT silently deletes the rest of the file | testbed/harness | live |  |
| 2026-07-31 | `Set-Content` silently transliterated the config on write | build/emitters | partly |  |
| 2026-07-26 | Fractional PM goods silently read as 0 (subsistence / urban centre / agro) | build/emitters | live |  |
| 2026-07-18 | 1836 start: `Invalid production method: pm_anchorage` (90× in error.log) | build/emitters | partly |  |
| 2026-07-18 | Known limitation: `is_production_method_active` checks on split main PMs (log noise + m... | game-engine | partly |  |
| 2026-07-17 | Gated secondary PMs stopped working (bone china / elastics / precision tools) | build/emitters | partly |  |
| 2026-07-17 | Shipyards make clippers but navies can't be built or maintained | build/emitters | partly | carries a 2026-08-05 sequel on telemetry data functions (see the 2026-08-02 data-function entry) |

---

## Recurring themes (read first)

1. **The builder's PM emitter is a WHITELIST.** When we regenerate a tier's main PM
   (`New-...` in `build.ps1`), it only reproduces: goods in/out, employment, `state_pollution_generation`,
   `state_infrastructure`, `country_ship_construction`. **Any other modifier on the vanilla PM is silently
   dropped** — `country_modifiers`, other `state_*_add`, `disallowing_laws`, `unlocking_*`, etc. The
   economics linter won't notice (it only checks break-even). → When tiering a new building or after a
   patch, **scan each `vanilla_pm` for anything outside the whitelist** (`country_modifiers`, unexpected
   `state_*_add`, etc.).

2. **Renaming/splitting main PMs breaks references to them by name.** Our tiers rename each vanilla main PM
   (`pm_crystal_glass` → `pm_main_glass_crystal`) and put it in its own building. Anything in vanilla that
   references a main PM **by its original name** stops matching — `unlocking_production_methods`, and
   potentially other cross-references. → When splitting a chain, **grep vanilla for the vanilla main-PM
   names** to find who else depends on them.

3. **The linter checks economics, not engine behavior.** Naval capacity, PM gates, `port = yes`, AI
   values, infrastructure output — all invisible to `lint.sh`. A green build is necessary, not sufficient;
   **in-game load + `error.log` is the only real check** (see `MODDING_NOTES.md`).

4. **This dev box is `ru-RU` / codepage 1251, and PowerShell 5.1 defaults to it for both reading and
   writing.** Every non-ASCII round trip through a tool is a silent corruption risk that reproduces only
   here — read with `-Encoding UTF8`, write with `[IO.File]::WriteAllText(..., UTF8Encoding($false))`,
   format numbers with `InvariantCulture`. Three separate bugs below share this one root.

---

## 2026-12-23 — a continuation probe overwrote the user's manual save

**Symptom.** The user's manual save of their `1.2.d16` Egypt playthrough, `egypt_1859_03_24.v3` (saved 00:22), held an observer game from 00:31.

**Root cause.** The L32 feeder's premise is that the engine loads the save `continue_game.json` names, so the harness copied its save over
`<pointer title>.v3`. In a batch the pointer names `autosave`, which is why it held for three months. A manual save rewrites the pointer to the
player's own title. The 1.2.d17 ownengines probe (`20261223_003017`), a `-ContinueSave` continuation launched nine minutes after the user
saved, copied `0100_20261222_163428_autosave.v3` over the Egypt file. The launch-time evidence copy is taken after the feed, so it kept nothing.

**Fix.** `tools/testbed/lib_save_feed.ps1`: one gate for every copy into the save folder, which writes only autosave slots or
`pmr_harness_feed.v3`; a continuation feeds under that name and rewrites the pointer to it. Landmine L62 with `Test-LmL62`, proven both ways.
Probed in-game the same day: with the pointer rewritten, the engine loaded the fed 1939.1.1 save, not the decoy player save the
pointer had named or the 1936 autosave slots, and the decoy stayed byte-identical (TESTBED_LANDMINES L62).

## 2026-12-20 — Elastics is in no mod 1.2 book, and the build only mentioned it in its log

**Symptom.** No textile mill of mod 1.2 offers Elastics (luxury clothes from rubber); mods 1.0 to 1.1.3 do. Found while designing the luxury rework.
**Cause.** §10.119 item 2 sizes a merged building's line on its upper method. On the t2-3 textile mill that takes 165.7 clothes, more than Sewing
Machines make (141), and saves 89.9 fabric, more than Electric Sewing Machines use (71.7). `emit_secondaries.mjs` leaves a line off wherever a good
goes below zero, which here was everywhere. Precision Tools lost the t2 furniture rung the same way and kept the others.
**Fix.** The silence: landmine L61 fails a build in which a vanilla method is offered nowhere, and warns where one main method lost it. The recipe is
open, for the luxury rework's book (§10.166).
**Detect / prevent.** A rule that removes content must fail or warn where it is read, not log.

## 2026-12-19 — the ledger's scorecard hid its verdict column behind a sideways scroll

**Symptom.** `1.2.d11`'s report passed the gate, yet its scorecard was 1070 px wide in a 926 px box: the verdicts were cut off until one scrolled.
**Cause.** The 1836-start and build-health rows listed what tripped inside the number cell, whose CSS is `white-space: nowrap`; the gate's right-edge
test skips anything inside a scrolling box. Reports since 2026-12-08 with trips are likely affected (`1.2.d6`'s was not re-checked).
**Fix.** The lists moved into the line's own cell; the gate measures the scorecard against its box at 1000 px (it failed on the broken page, passes now).

## 2026-12-18 — a stopped run sat for 10+ minutes in the observer's final log merge

**Symptom.** Arm t_monthly of the treasury crash probe (`20261218_124858`, vanilla + telemetry, the treasury block every month) was
stopped with a STOP file at 1874.7.8. The game closed at once, the archiver and harvester stopped on their idle timeouts (by design, 5 and
10 minutes), but the scheduler never moved on: the observer process sat at full CPU (1,160 s used) with no log line after `run 1 finished`.

**Root cause.** The observer's V3TB harvest (`run_observer.ps1`, after the run ends) merges the live mirror, the copied log ring and the
in-memory stream into `harness.log`, de-duplicating with `List[string].Contains`: one linear scan per line, quadratic in the line count.
An ordinary century logs few enough lines that it never showed; the monthly treasury block logged 575k, which would have taken hours.

**Fix.** Order kept in the List, membership in a `HashSet[string]` (`$finalSet.Add` is the test); the sources are read through a shared
read/write StreamReader in place of `Get-Content`, still skipped on error. Proven on that run's own 575k-line log: the merge takes 45 s,
and on a 20k-line sample read twice with a streamed tail it gives the old merge's output line for line, in order. The observer was killed
(the run has no meta.json; its deaths are in run.log). Edited while the probe's control arm played, on the user's word: the running
observer had already read the script, and that schedule holds no further run.

**Detect next time.** A `.Contains` on a `List` inside a loop over log lines is the pattern; the observer's other membership tests are
already hash sets.

---

## 2026-12-13 — the charter refresh named the Russo-Baltic Wagon Factory `baltic_wagon_factory`: the company parser stopped at a hyphen

**Symptom.** The first run of the round-3 AI batch (`20261213_174925_g1153-ai-r3`, run 1, the canon `1.2.d8`) logged once at load
`Invalid database object key 'baltic_wagon_factory' file location: common/company_charter_types/00_company_charter_types.txt:171`. The
line is in the charter refresh's `possible` trigger (§10.153), in the motor industry's list of single-industry companies.

**Root cause.** `emit_companies.mjs` names the company it is inside by the block opener regex `([A-Za-z_0-9.:]+)\s*=\s*\{`, which has no
`-`. Vanilla's one hyphenated company key, `company_russo-baltic_wagon_factory` (`00_companies_ip5.txt`), was read as
`baltic_wagon_factory`. The block depth stayed right, so the extension list was reordered top-first as it should be; only the name the
refresh trigger writes was wrong. Vanilla itself writes `company_type:company_russo-baltic_wagon_factory`, so the engine accepts the hyphen.
The dry builds and the build's linters do not resolve `company_type:` keys, so nothing failed before the game loaded the file.

**Effect.** That one clause names no company, so the Russo-Baltic Wagon Factory is never refreshed: Russia's motor company keeps its first
charter, as in `1.2.d7`. Every other company of the refresh is unaffected. All five arms of the round-3 batch are built from `1.2.d8` and
share it, so it does not split them.

**Fix (2026-12-18, queued until then by CLAUDE.md §5.1 rule 7).** The opener's character class takes `-`. `emit_companies.mjs` also reads
every top-level key of vanilla's `company_types` files by a second, independent rule (any key but whitespace, `=`, braces, `#` and quotes),
and the charter refresh throws if a company it would name is not among them. Proven both ways: the check with the old regex put back
throws on `baltic_wagon_factory`, and `PMR_BREAK_COMPANY_KEY=company_russo-baltic_wagon_factory` (which drops one key from the
independent set) throws on the fixed build. The refresh now names `company_type:company_russo-baltic_wagon_factory`; the dry build passes.
The fix changes the build, not the book: the canon's sha256 (`24dff733`) is unchanged and nothing is canonised. Builds before this fix
(`1.2.d8`, `1.2.d8d`, `1.2.d8d.1` as measured or probed up to 2026-12-18) carry the defect: Russia's motor company is never refreshed in
them. Vanilla's other hyphenated keys are character templates (`GBR_edward_smith-stanley` …), which no emitter of ours reads by a key regex.

**Detect next time.** A key read with a hand regex must use the engine's key alphabet (letters, digits, `_`, `.`, `:`, `-`); a script
reference the build writes should be checked against the database it names before the game loads it.

---

## 2026-12-12 — the Russian literature bars' rewritten conditions kept vanilla's hand-written tooltip lines

**Symptom.** The censorship and prestige bars of the literature journal entries (State and Revolution, game 1.15) told the player, in their
monthly progress lines, that "more than 50% of Tier 0. Arts Academy (Traditional Art). Recipe BE 45% buildings" must run the Realist,
Photographic or Film Art method, and that the country needs 10 levels of that t0 rung. In the mod those methods are separate buildings
(the art academy's t1–t3 rungs), so the line read as a condition no country can meet. The user reported it as a 1.2 release bug.

**Root cause.** The conditions themselves were rewritten since the 1.15 pass (TIER_REFERENCE_AUDIT A79–A80): any academy rung at 10 levels,
"an academy of the realist / photographic / film rung" with the share dropped as F1 (c) rules, and the patronage shares over every rung.
But a progress condition's line in the bar is its `desc`, a hand-written vanilla loc key (`rlit_bar_*` in `rlit_l_<lang>.yml`), not a
tooltip generated from the trigger: the rewrite changed what the bar tests and left what it says. Most languages name the academy by
`[GetBuildingType('building_art_academy').GetName]`, which renders the mod's t0 rung name.

**Fix.** `rlitBarLoc` in `tools/emit_vanilla_refs.mjs` writes six lines into `zzz_pm_rehaul_vanilla_refs_l_<lang>.yml` in every language:
the five whose test is unchanged keep vanilla's wording with the building's vanilla name in place of the `GetName` call (Russian names the
academy in its own words and keeps vanilla's lines); the modern-art line says what the bar tests, "has at least one" of the three rungs by
their translated short names, in English in every language like the mod's other new text. It throws if a vanilla line or name moves.

**Detect next time.** A rewritten vanilla condition can sit under a hand-written `desc`, `custom_tooltip` or `*_tt` text: when a rewrite
changes a condition's meaning, grep the condition's block for loc keys and read them in game. Released mod 1.1.3 carries the same text.

---

## 2026-11-28 — the engines of 17 factory power lines went into the state pollution block, and the game dropped them

**Symptom.** None that fails. Looking at the automation methods for the user's new standing check (does automation pay under labour shortage?), the built
`pm_rotary_valve_engine_building_steel_mill_steel` showed `goods_input_engines_add = 3.73` inside `state_modifiers = { workforce_scaled = { … } }`, next
to vanilla's `state_pollution_generation_add`, and no tools. A kept save of `1.2.d4` run 1 (1921) confirmed what the game makes of it: of 373 buildings
running one of these methods none bought engines, their tools came only from other lines, and no other building in their states bought engines it
should not. The game loads the line, logs nothing and applies nothing.

**Root cause.** `toEngines` in `tools/emit_secondaries.mjs` (§10.116 ruling 8: the power lines' tools become engines, value for value) removed the tools
line and then inserted the engines after the FIRST `workforce_scaled = {` of the method. Vanilla's rotary valve engines, watertube boilers and assembly
lines carry a `state_modifiers` block with a `workforce_scaled` for pollution BEFORE `building_modifiers`, so on 17 of them the engines landed in the
state's block: the rotary valve engine of steel, paper, motor, furniture, munition, arms and artillery, the watertube boiler of steel, paper, motor
and furniture, and the assembly lines of arms, artillery, automotive, furniture, motor and munition. Those methods charged only their coal or
electricity, neither tools nor engines, in every 1.2 book from `m12-first` to `1.2.d5` (`58eb825a`). The linters check goods and employment of
legal combinations as the config describes them, not where the emitted line sits.

**Fix.** `toEngines` edits only the method's `building_modifiers` and throws if a goods line sits outside it. The book is unchanged; the fixed build is
`1.2.d5.1` (`4cef9fda`, the user's number).

**Detect / prevent.** Landmine L59: `tools/lint_pm_modifier_scope.mjs` on the built mod fails on any `goods_input_*`, `goods_output_*` or
`building_employment_*` line outside a method's `building_modifiers` (17 errors on the `1.2.d5` build, 0 on vanilla 1.15.2's 450 methods, 0 on
`1.2.d5.1`). A transform that edits a vanilla block by regex must name the block it edits, not the first match.

## 2026-11-27 — the scheduler died silently in the book-parent probe check when the probe writer printed to stderr

**Symptom.** A book-parent defines probe with method AI values (`pm_weights`) built, then nothing: no `same-book` line, the scheduler at
zero CPU with no child process, no game. It looked like a hang (a paused console was the first guess) and was killed twice.

**Cause.** `run_schedule.ps1` runs under `$ErrorActionPreference = "Stop"`. `Add-DefinesProbeFile` calls the writer as
`& node probe_overlay.mjs ... 2>$null`, and Windows PowerShell 5.1 turns every stderr line of a native command under a `2>`
redirection into an error record, which "Stop" makes terminating. The defines-only writer printed nothing to stderr, so the call
never failed; the `pm_weights` branch prints one note per file. The script ended there, and the `-NoExit` console from
`launch_detached.ps1` stayed open at a prompt with no log line. Found with timestamped markers around each step. The hand tests had
passed because they ran without "Stop".

**Fix.** The call runs under a local `$ErrorActionPreference = 'Continue'` (restored in `finally`); the exit code stays the verdict.
Reproduced under "Stop" before the fix and passed after it (8a336fbc).

**Trap that remains.** Any `& <native> 2>$null` (or `2>&1`) in the scheduler's process can kill it the same way the moment the
native program starts writing to stderr. A scheduler that ends without `SCHEDULE DONE` or `ABORT` in its log died this way or
similarly; read its console only if you can see it, otherwise reproduce the step under "Stop".

---

## 2026-11-19 — two owned building files shipped without a BOM since the 1.15 pass

**Symptom.** Every canon run since game 1.15 logs, once per load, `File 'common/buildings/01_industry.txt' should be in utf8-bom encoding (will
try to use it anyways)` and the same for `06_urban_center.txt`: 15 of 15 canon runs on 1.15.1, none of 15 vanilla runs. Mods 1.1.0 and 1.1.1
shipped both files without a BOM. Harmless in play. The line was read as a known class for two releases because both paths are vanilla's; the
user caught that reading in the 1.15.2 smoke check (`20261119_191707_g1152-smoke`): an owned file sits under vanilla's own path, and a path
clears nothing (TESTBED_OPERATIONS §4 item 3).

**Root cause.** `emit_ai_value_adds.mjs` (2026-11-08, BALANCE_FRAMEWORK §10.109.2) runs after `build.ps1` has written the building files with
their BOM. It reads them through `rd()`, which strips the mark for matching, and wrote them back with `fs.writeFileSync(f, out)`.
`emit_secondaries.mjs` had the same bug and its fix on 2026-09-24 (MODDING_NOTES: a writer that reads through a BOM-stripping helper must write
the BOM back); the new emitter repeated it, and no check looked at the bytes.

**Fix.** The write prepends `﻿`.

**Next time.** Landmine L53: `tools/lint_bom.mjs` checks every shipped `.txt` under `common/` and `events/` and every `.yml` under
`localization/` in every build (a file whose vanilla counterpart has no BOM either is allowed). Proven to fail on `mod_g1152il` and on the 1.1.1
release build, naming the two files, and to pass on the build after the fix.

## 2026-11-12 — the downsizing reader would have priced a mod run's lost levels with vanilla's files alone

**Symptom.** None published. Filling the ledger of `20261109_005943_g115-alt-canon24-vanilla24` (runs 1–20), the mod runs' build folder that
`build_state.json` records (`mod_sched_canon`) no longer existed: the scheduler deletes it at the end of a schedule, and the next build
overwrites it.

**Root cause.** `downsize_telemetry.mjs` reads the jobs per level and the construction cost of every building from the run's built mod layered
over vanilla's files. `scriptFiles()` skips a mod folder that does not exist (`existsSync(mdir) ? … : []`), so the reader went on with vanilla's
files alone, which define none of the rungs: their methods' jobs count 0 (one summary warning line) and their costs are missing. The levels
lost, which come from telemetry, stay right; the "possible workforce" and "capital destroyed" lines would have dropped the whole ladder.
F264 met the same gap and rebuilt the folder by hand before reading.

**Fix.** A config run whose recorded build folder is gone now throws, unless `--mod-path <dir>` names a build of the same book on the same game
version (`fill_ledger.sh` passes `DOWNSIZE_MOD_PATH`); the substitution is printed. The same fill also fixed `misplaced_capital.mjs --batch`
for a group of `<session>/runNNN` folders (its spec was path-joined and split back at the last `/`; a documented trap until then).

**Next time.** A reader that layers two sources prints or throws when one is missing (CLAUDE.md §2.12): a skipped layer is a silent skip.

## 2026-11-08 — "socialism: Inception": a vanilla loc line that ends in a comment

**Symptom.** The 1.15 playtest (the user): the research entry for Socialism read "socialism: Inception", its bar "Towards socialism"; every
other entry was capitalised. Present on 1.13 too — the entry had simply not been seen before.

**Root cause.** Vanilla writes `socialism:0 "Socialism" # is when no smartphone`. The tree twin's extractor (`make_tier4_techs.mjs`, ENLOC)
matched a loc line only when it ENDED at the closing quote, so this one line did not match, and the generator fell back to the key — silently
(`ENLOC[id] || id`). The twin recorded `name: "socialism"`, every book since carries it, and `emit_research_events.mjs` printed the twin's name.
`tech_tree_spec.mjs` had the same end-anchored pattern.

**Fix.** `emit_research_events.mjs` reads vanilla's English technology names live with a comment-tolerant pattern (`techName`) and throws on a
displayed name that starts lower-case or carries an underscore; the two extractors accept a trailing comment. The canon's twin keeps its
"socialism" (a canon record; no emitter prints that field now); a regenerated twin reads "Socialism" — expect that one field in a field diff.

**Next time.** A fallback to the key is a silent skip (CLAUDE.md §2.12): a loc reader that falls back prints or throws. Every visible name the
mod defines was swept the same day, in all 11 languages (GAME_UPDATE_1_15 U75): nothing else.

## 2026-10-29 — the report gate's browser check left 45 headless Edge processes running

**Symptom.** After six runs of `fill_verify.mjs` (its new real-browser layout check, §4.6 of the ledger README) the machine held 45 `msedge.exe`
processes, every one with a `--user-data-dir` under `%TEMP%`, named `ledger-verify-*`, and five profile folders that could not be removed.

**Root cause.** The check spawned Edge headless and, when done, killed the spawned process. Edge's launched process is not the browser: it
hands off to a separate browser process with its own renderer, GPU and utility children, so killing the spawned PID ends nothing that
matters. A Windows tree kill (`taskkill /PID … /T`) on the same PID missed them too (16 left after one run): the browser is not in that tree.

**Fix.** The check now asks the browser to close (`Browser.close` on its own DevTools endpoint, `/json/version`), then ends every
`msedge.exe` / `chrome.exe` whose command line names this run's private profile (a unique folder name), then removes the folder with
retries. Proven by counting after a gate run: zero processes and zero folders left.

**Next time.** Any tool that launches a Chromium browser must close it by protocol and sweep by its unique profile, never trust the
spawned PID, and count what is left after a run as part of its proof.

## 2026-10-28 — a new preflight check passed when run by hand and threw inside the scheduler

**Symptom.** `Test-LmL11`, built and proven the same afternoon (`preflight.ps1 -RepoOnly -Only L11` → PASS), stopped the next batch at the
scheduler's gate: `L11 FAIL (detector error) — The property 'Count' cannot be found on this object`. Nothing was built or launched; the
batch's console sat at its `-NoExit` prompt with no session folder.

**Cause.** `run_schedule.ps1` sets `Set-StrictMode -Version 2.0` and calls `preflight.ps1` with `&`, and a script called that way inherits
the caller's strict mode. Under StrictMode, `.Count` on a single object that is not a collection throws; the check's `Where-Object` over two
candidate folders returned one string (the mod has no `country_definitions`). By hand, without StrictMode, `.Count` of a scalar is 1.

**Fix.** Wrap the pipeline in `@( )`. Every check added that day (L9, L11, L19, L23, L37, L40, L41, L43) was then run under
`Set-StrictMode -Version 2.0; $ErrorActionPreference = 'Stop'`: none throws.

**Rule.** Prove a new `Test-Lm*` the way the scheduler calls it — `powershell -Command "Set-StrictMode -Version 2.0; & '.\tools\preflight.ps1' -RepoOnly -Only <ID>"` —
not only by hand. Found by the L29 live proof (`20261028_205335_l29-abort-proof`), whose first launch it stopped.

---

## 2026-10-28 — the save summaries froze every old country's GDP at early January 1936 in any later save

**Symptom.** The price-band probe (F257) read world GDP +6.2% in the narrowed-band arm. Read straight from the melted saves, it was +25.5%.
Britain's summary GDP was £499M in both arms at 1936.3.1, identical to the pound.

**Root cause.** A country's `gdp` (and `prestige`, `literacy`, `avgsoltrend`) is a trend block whose `values` array is a RING of weekly samples.
`save_state_summary.mjs` took the array's LAST number as the current value. That holds until the ring is full. A country alive since 1836 fills
its 5,214 slots at the turn of 1936, after which `index` keeps counting and new samples overwrite slot 0, 1, 2 … So in any save after the wrap
the reader returned the sample from just before it (early January 1936), for old countries only. Younger countries' rings were not full, so
they read correctly, and the world sum came out as a mixture.

**Fix (2026-10-28).** The reader collects the whole array and takes slot (index − 1) mod n. Re-summarising both probe saves gives world GDP
£4,367M and £5,482M, the rings' newest samples.

**Reach.** Only saves dated after a country's ring wrapped: every batch that stops at 1936.1.1 (F249 and all centuries before it) is untouched;
the price-band probe (`20261028_104518`) and any continuation into 1936 are affected. F241's continuations ran 1934→1936 and are not re-read
here.

**Detector.** Landmine L43: `Test-LmL43` runs `tools/testbed/ledger/summary_trend_ring.mjs --selftest` in every build and before every batch
(a synthetic wrapped ring through the real writer); proven to fail with the last-slot read restored.

**Next time.** A trend block is a ring: read it by its `index`, never by position. The world-market price ring (`world_market.price_trend`) was
already read that way.

---

## 2026-10-27 — the aircraft carrier's technology had no naval research entry

**Symptom.** Every technology that unlocks a ship type has a naval research entry (`naval_any`, §10.98) — except Carrier Tech, which had none.
Found while scoping the R4 plumbing item "name the ship types in the naval entries", not by a player or a run.

**Root cause.** `SHIP_BY_TECH` in `tools/emit_research_events.mjs` reads `common/ship_types/00_ship_types.txt` line by line and matched
`unlocking_technologies = { … }` only when the braces close on the same line. Vanilla 1.13 writes eighteen ship types that way and one —
`ship_type_aircraft_carrier` — over three lines (`unlocking_technologies = {` / `carrier_tech` / `}`), so `carrier_tech` never entered the map,
`isFleetTech` said no, and no entry was emitted. Nothing failed: a missing technology is indistinguishable from one that unlocks no ship.

**Fix (2026-10-27).** The reader collects a block that opens without closing until its `}`. The build now emits `je_pmr_carrier_tech_*` (three
stages, like the other nine fleet technologies) and the carrier's great-power flag and wargate lines. In the same pass each naval entry names its
ship types in vanilla's translated names (`$ship_type_…$`) instead of "a ship of this kind" (POLISH R4).

**Detector.** The reader now counts the blocks it parsed against the file's own count of `unlocking_technologies` and throws on a difference;
the old reader against the same check reads 18 of 19 and would have thrown.

**Next time.** A reader of a vanilla block format must accept the block on one line or several, and count what it finds against the file. A
gameplay change after the F249 measurement: one more tech-era-5 research path.

---

## 2026-10-26 — five electricity-consuming rungs could be built in a state without electricity

**Symptom.** The user, in the all-tech probe: textile t3 (Electric Sewing Machines) could be built and chosen in a state with no
electricity supply, while the same building's automation (Automatic Power Looms) refused. The same held for explosives t3 (Brine
Electrolysis), steel t3 (Electric Arc Process), motor t2 (Electric Engines) and art academy t3 (Film Art). Every lint passed.

**Root cause.** Vanilla gates a method that consumes electricity with `required_input_goods = electricity`: all 30 of its electricity
consumers carry it, and no other method does. `build.ps1` rebuilds each tier building's main method from the book's recipe fields
(texture, technology, modifiers, goods, jobs), so any vanilla field the book does not record was dropped, and this gate was one. The
secondaries keep it because `emit_secondaries.mjs` copies vanilla's own blocks.

**Fix.** `build.ps1` writes `required_input_goods = electricity` on every main method whose recipe consumes electricity (vanilla's rule,
derived from the emitted recipe, so the book and its checksum are unchanged). **That was not enough**: the user then built a motor t2 in a
state with no electricity — the gate stops a method being chosen, not a building being built, and vanilla never needs more because every
gated vanilla method has an ungated alternative in its group. So a building with a group in which every method requires electricity now also
carries a build condition in its `possible`, the state producing electricity (user-ruled, BALANCE_FRAMEWORK §10.106;
`tools/emit_electricity_gate.mjs`): explosives t3, motor t2, art academy t3, and automotive t3, whose mandated Assembly Lines need
electricity. Nothing happens when a state later loses its electricity (the user: acceptable). The condition worked in the probe and was then
DEFERRED to mod 1.1 for its possible performance cost (§10.106): in 1.0 the method gate ships, and the four buildings can be built without a
grid, a known issue (check 10 prints them).

**Detect / prevent.** `lint_pm_combos.mjs` check 9 (every build, throws): over every method the game loads, a method consuming electricity
requires it, and a method requiring it consumes some. Proven on the unfixed build (FAIL, exactly the five) and the fixed one (PASS, 43
consumers). Check 10: a building that runs only on electricity carries the build condition (FAIL on the build before it, four buildings;
PASS after). The general lesson: a writer that rebuilds a vanilla object from recorded fields drops every field nobody recorded; audit such
writers against vanilla's full field list, not against the fields they were written for.

## 2026-10-26 — a run lost to the observer's own landing guard: a crash after an early-death fresh restart read as a foreign save

**Symptom.** Run 20 of `20261023_161802_alt-vanilla-canon-rest20` (canon) ended at 1872.5.18 with `abandoned_reason: resume loaded a save
ahead of the run`. Its `run.log`: `resume landed at 1836.1.1, AHEAD of  - foreign save, abandoning run 1` — the expected date is EMPTY.
L17 excluded the run, so the arm read n=15 until a replacement ran (`20261026_032622_alt-canon-replace20`).

**Root cause.** The run died at 1836.12.8, before its first autosave. The early-death path (the L34 fix) restarts it as a FRESH 1836 game and,
to do that, clears the last tick (`$lastTick = ""`), so that attempt's `$tickAtStart` was empty. When the same attempt later crashed in an
ordinary way, the post-attempt landing guard (`if ($attempt -gt 1)`, the check that a resume did not land on a foreign save) compared the
attempt's landing, 1836.1.1, against the empty date, read it as AHEAD, and abandoned the run. Nothing was foreign: the crash should have opened a
resume process. The guard was written for resumes and never asked whether the attempt it judged was one.

**Fix.** `run_observer.ps1` (commit `9359eb4`): the fresh-restart path sets `$attemptFresh = $true` for that attempt, and the landing guard
reads `if ($attempt -gt 1 -and -not $attemptFresh)`; such an attempt falls through and its crash opens a resume process like any other.

**Detect / prevent.** Landmine **L42**, `Test-LmL42` (post-run, `preflight.ps1 -Session`): any `run.log` with an `AHEAD of` verdict whose
expected date is empty FAILs. Proven on the run that found it (FAIL) and the batch's two other sessions (PASS); a sweep of every session found one
earlier case, `20261009_003420_perf-amplify-5y/run014_fullprof` (a 5-year probe). The general lesson: a guard keyed on an attempt number must
also know what kind of attempt it is — the early-death fresh restart is the second attempt that is not a resume.

## 2026-10-21 — the power-bloc canning switch pointed at a method our food building does not carry

**Symptom.** None visible: no error line in four canon centuries (no bloc may have held the principle). Found reading the secondaries file for
POLISH_1_0.md Q3.
**Cause.** Vanilla's `pm_vacuum_canning` carries `replacement_if_valid = pm_vacuum_canning_principle_3`: a holder of the Food Standardization 3
principle has its buildings moved to the bloc version on their own. `emit_secondaries.mjs` copies each line it mints from the vanilla method
verbatim, so our `pm_vacuum_canning_food` named VANILLA's method, which the food building does not carry — the switch pointed at nothing.
**Fix.** After minting, every copied `replacement_if_valid` is re-pointed at the copy carrying the copy's own suffix
(`pm_vacuum_canning_principle_3_food`); none found THROWS. The same pass applies the ruled `secondary_goods_override` (that method at 85 groceries).
**Detect next time.** The build prints each re-point; a new vanilla `replacement_if_valid` on a tiered secondary stops the build until it has a copy.

## 2026-10-21 — the research bars' tooltips never named the conditions: a term behind a failing `if` is not listed at all

**Symptom (user, after several earlier fixes):** *"the tooltips still don't say the ticking conditions"*. Below its mark a research bar's tooltip
showed only its header; at its mark, a single generic line ("At least one source is at its mark (the entry lists them)"). Pointed at the French
"Divided Monarchists" entry, whose tooltip lists every factor with its value, zeros included.
**Root cause:** the engine's bar tooltip lists only the `add` terms the `monthly_progress` block reached that month. Since §10.97 the research bar
was ONE any-source term behind `if = { limit = { literacy … OR = { source marks } } }`, so whenever it did not tick there was nothing to list, and when
it did the one term's text was generic. The 2026-09-25 and 2026-09-30 fixes (the `_reason` body, the apostrophe) were real but could not help this.
**Fix:** `tools/emit_research_events.mjs` builds every bar from LINES, one per condition — each source, each counted condition, the war
and fleet gates — each an if / else_if / else chain ending in `add = { desc … value = 0 }`, so every line shows every month with its live figure
("Textile Mills (Handsewn Clothes): 25 fully staffed levels (now 31.0)"). In an any-source bar only the first source at its mark carries the +1, so
the lines sum to exactly the old tick (the tick rule is unchanged: same marks, same halving, same literacy line, same requirements). The entry bodies
were rewritten in the same pass to one template and one source wording (levels, not people — user-ruled the same day).
**Prevention:** MODDING_NOTES → *A scripted progress bar's tooltip lists only the `add` terms evaluated that month*. The apostrophe guard now also
resolves every `$key$` a bar line references in all 11 languages. ⚠ Not yet seen on screen.

## 2026-10-21 — L28 fired on floods of identical log lines; and three latent ways the log mirror could still re-copy a file

**Symptom.** `preflight.ps1 -Session` FAILED landmine L28 ("log mirror re-copied on a false rotation") on
`20261019_225952_wm99-n4` run 1 (5) and `20261020_121619_vanilla-now-n8` run 2 (2), both on `error.log` mirrors, and it read as a
harness defect that survived the 2026-09-04 fix.

**Root cause — the detector.** Its test asked whether the 30 lines after a zero-recovery seam appeared ANYWHERE in the mirror since the
previous seam. Both mirrors sat in floods of identical vanilla error lines (`lawgroup_navy_model`, the same text 705k times; the spline spam,
a 3-line cycle), where any 30 lines appear earlier. Each flagged seam was a real rotation whose old segment had already been read to its end
(so 0 chars recovered), followed by more spam with LATER stamps (vanilla-now run 2, mirror line 120,334: one 524,200-byte segment since the
previous seam, its next line stamped 18:18:41 where that segment began 18:18:31). Not a duplicate.

**Fix — the detector.** A false rotation re-reads the CURRENT file from offset 0, so its first 30 lines repeat, stamps and all, the 30 lines
that began an earlier read of that file (the mirror's start or the lines after an earlier seam). The test now asks exactly that.
**Sweep, 2,988 mirrors since 2026-08:** wherever the new test fires, the old one fires the same number of times (canon4-je-n5 run 4 26,
canon-n7 run001 14 / run003 28, vanilla-percapita-n3 run 3 110, …); the old one fired 1–5 times in a further ~60 mirrors (mostly error logs,
a few debug logs in spam), all now 0 — none of those seams goes back in time and none repeats a file start.

**Fix — the observer (three latent paths, found reading the code; one proven).** `Read-Tail` (run_observer.ps1):
1. The length came from `Get-Item` — the DIRECTORY entry, lazily updated for a file another process holds open (the cause of the original L28).
   Now `Get-TrueLength` reads it through a handle; a file that cannot be opened this instant is tried on the next poll.
2. A signature that could not be read (`""` from a failed open of a non-empty file) was taken as "a different file" → a rotation → a re-copy.
   Now it waits.
3. The remembered signature is the file's first 120 chars; taken while the file was SHORTER, it was a prefix, and `-eq` against the later full
   signature called the same file new — in the shrink check AND when finding "our file" among the rotated segments, where it then read that
   segment whole from 0. `Test-SameSegment` compares as a prefix, and a short signature is refreshed until full.
   **Proven**: a five-case simulation (growth, one rotation, two rotations between polls, a short-signature rotation, an empty new file), the
   functions loaded from the observer by AST — the old code mirrored 15 lines for 9 written in the short-signature case, the new code every
   case exactly once (`tools/testbed/test_log_tail.ps1`).

**Detect / prevent.** L28 now reads the right quantity; a duplicate it reports is real. The observer was edited with no batch running
(CLAUDE.md: never mid-batch). Any future tail change: re-run the simulation and L28 over a recent session before a batch.

## 2026-10-17 — the Qing and Japan counted as NOT isolationist for the research entries' follower halving

**Symptom (the user's playtest of `mod_playtest_wm99`, as the Qing).** Baking powder's research entry ran at half its mark, though the Qing
is isolationist and §10.97 rule 5 says an isolationist country never gets the halved mark. The game's own log showed it: the flag
`pmr_held_baking_powder` raised by Belgium on 1852-11-08 (legitimately), then `PMR_JEH|inception|baking_powder|Great Qing|June 2, 1856`.
`PMR_JEH` is logged only for a stage completed on the halved mark.

**Root cause.** The Qing's trade policy is `law_canton_system` and Japan's is `law_sakoku`. Both are vanilla VARIANTS of isolationism
(`parent = law_isolationism` in `common/laws/01_trade_policy.txt`). `emit_research_events.mjs` tested `has_law = law_type:law_isolationism`,
which is false for a variant. So in all 581 places the test appeared (every halved term, every full-mark term, the flag raising on
acquisition, at the campaign start and in the yearly sweep, and the PMR_JEH log), the two 1836 isolationists read as open countries. They
took the halved mark and could raise a technology's flag themselves. Vanilla's own trade-policy laws test the group with `has_law_or_variant`.

**Fix.** `has_law_or_variant = law_type:<isolationist_law>`. The rebuilt mod differs from the old one in that test alone (and the build
stamps), proven file by file against the deployed playtest copy. No other emitted `has_law` names a law that has a variant (checked against
every `parent =` in vanilla's laws: the §10.98 condition entries test traditionalism, suffrage, welfare and similar laws, none of them a parent).
⚠ A live save keeps any flag a variant-isolationist raised before the fix ("raised once and forever"). In the user's game the baking powder
flag came from Belgium, so it is correct. The Qing's progress already earned on the halved mark stays.

**Detect next time.** Any `has_law` on a law that has variants is this bug. List them with
`awk '/^law_[a-z_]* = \{/{n=$1} /^\tparent = /{print n, "->", $3}' <game>/common/laws/*.txt` before writing a law test. Prefer
`has_law_or_variant` unless a variant must deliberately be excluded.

---

## 2026-10-11 — the 2026-10-05 fix made every merged building's secondary copies unselectable

**Symptom (the user's playtest of `mod_playtest_ra`, 1836 → 1911, as the USA).** On the merged hosts (Tier 1-2 food, textile and furniture),
a secondary line the 1836 history had turned on (Pot Stills) could be turned off and never back on. A line that was off could never be turned
on: no jars on the Tier 1-2 food building with Canneries held, no luxury production on two or three textile and furniture mills each. The
main-method dropdown of the same building worked (Sweeteners ⇄ Baking Powder). The 1855 save confirmed every file gate was met: the USA held
canneries, baking_powder, distillation and fractional_distillation, and all six of its Tier 0 Bakeries buildings ran the fish cannery. Its two
Tier 1-2 buildings ran Baking Powder with canning and distillery off. The panel's option badges on Tier 1-2 read 3 / 3, exactly "none" plus the
two Baking Powder copies, so the engine COUNTED the copies as options and still refused the switch.

**Root cause.** The fix of 2026-10-05 (below) gave every per-main-method copy `is_hidden_when_unavailable = yes`. The copies are gated by
`unlocking_production_methods`, and vanilla never combines that gate with the flag. Its hidden methods are gated on technology or a
power-bloc principle. The combination leaves the copy unselectable in the dropdown even when it is available. Isolated by the user in the
same game: Bone China on a Crystal Glass glassworks and Precision Tools on a Lathe manufactory carry the same main-method gate WITHOUT the
flag, and both switch normally. What exactly the engine does with the flag was not established, only that it breaks selection.

**Fix.** The flag is gone from the copies. Each copy of a line is NAMED after its main method instead, e.g. `pm_cannery_food_industry_baking_powder`
→ "$pm_cannery$ ($pm_main_food_baking_powder$)" = "Cannery (Baking Powder)". The panel lists both copies, the other one greyed, and the
twins are readable. No number moved: the playtest book's rebuild (`mod_ra_named`) differs from `mod_playtest_ra` only in the secondaries
file (20 flags removed) and the secondaries loc. (⭐ MOOT since the `top` rule, 2026-10-11: one copy, no main-method gate, so the flag is vanilla's own case; its switch was re-pointed and its output set to 85 on 2026-10-21 — POLISH Q3.) ⚠ Left as vanilla ships it: the two `pm_vacuum_canning_principle_3` copies on the merged food
host keep vanilla's own flag, now beside our main-method gate. They are probably unselectable the same way; they only matter to a power bloc
holding the Food Standardization 3 principle.

**Detect next time.** No linter can see it: it is engine UI behaviour, and every build check passed both before and after. The 2026-10-05
entry said "⚠ Not yet seen in an actual building panel". A fix whose only test is the panel needs a playtest pass that both TURNS IT ON
and turns it off, not only a look.

---

## 2026-10-07 — the harvester died at launch on the first run after the slowdown quarantine shipped

**Symptom.** Run 6 of `20261006_193418_jex-n8-v16`: `[ALERT] HARVESTER DIED AT LAUNCH (exit 1): … PropertyNotFoundStrict,harvest_saves.ps1`;
the scheduler fell back to a drain after the run (nothing lost — the saves pile up in `saves\` and are summarised and judged post-run).
**Root cause.** `Resolve-Quarantine` (new that morning) took the newest save as `@(Get-ChildItem … | Select-Object -Last 1).FullName`. On an
EMPTY `saves\` — the state of EVERY run's harvester at launch — that reads a property of an empty array, which `Set-StrictMode -Version
Latest` rejects. Every test had been on a folder already holding saves.
**Fix.** Take the item first, read `.FullName` only if one exists. Re-tested on an empty folder and on the 100-save synthetic run.
**Next time.** Test a harness change on its STARTING state (an empty folder, a game not yet running), not only on a full one — and under
StrictMode, `@(…).Prop` on a possibly-empty pipeline is a crash, not a null.

---

## 2026-10-06 — "the save melts slowed with the game" was the game's own slowdown measured twice; two wall clocks were voided on it

**Symptom.** A run slows 3–4× mid-century with no bigger world. Its save summaries appear late after their saves in step with the game
(run 3 of 20261005_154629: 110 s → 188 / 323 / 571 s and back; canon-dams-v2-n1 on 2026-09-26: 128 → 351 s). Read as "a process OUTSIDE the
game slowed too", it met the 2026-09-26 ruling (game + melt slowing together ⇒ external load ⇒ discard the wall clock), and both wall clocks
were set aside: F170's VOID, and run 3 in the 3-run report of 2026-10-06.

**Root cause.** The "melt time" was a summary's file time minus its save's archive stamp. In `-Watch` mode `harvest_saves.ps1` skips the
NEWEST save (`Select-Object -SkipLast 1`: the game may still be writing it), so each save is summarised only once the next autosave arrives.
The gap is therefore one autosave interval plus the melt — the game's own wall time per in-game year. The kept 1902 save of run 3's slow
stretch summarises in **11 s** today; the harvester's own queue log (lines with a melt "in flight", ~16 s apart) puts the melts at the time at
**6–13 s a save straight through the slowdown**, and canon-dams-v2-n1's at **~4.6 s** over its slow stretch. The machine was not slower in
either case; the game was (run 3 used ~3.9 cores in the slow stretch against ~7 normally).

**Fix.** The records were corrected (F170, that session's VERDICT.md and SESSION_VERDICTS row, CLAUDE.md, the memory note); whether the two
wall clocks re-enter the performance record is left to the user. `tools/testbed/machine_monitor.ps1` + `ledger/machine_load.mjs` now
measure the machine directly every 20 s (the game's CPU seconds per in-game year, other load, P/E-core load, a fixed-work canary).

**Prevent.** A file-time gap measures whatever the pipeline WAITS for, not the work. Before reading a duration off timestamps, find what sits
between them; a real per-item duration needs a start and an end stamp from the worker itself. And a confirming signal that comes out of the
thing being explained (here, the game's autosave cadence) is no confirmation.

## 2026-10-05 — a merged building listed every secondary twice, under one name and one icon

**Symptom (the user, on the merge books).** On the three merged hosts — Sweeteners + Baking Powder, Sewing Machines + Electric Sewing Machines,
Mechanized Workshops + Spray Finishing — each rescalable secondary appeared twice in its dropdown: two Canneries, two Pot Stills, two Craftsman
Sewings, two Luxury Furnitures …, same name, same icon, different numbers, one of them greyed. 10 lines, 20 entries, in 4 groups.

**Root cause.** By design (§10.91.2): `emit_secondaries.mjs` mints a copy per MAIN METHOD of a merged building, scaled to that method and gated to it,
so exactly one copy is valid at a time. The loc of each copy is its vanilla source's (`$pm_cannery$`), and the game lists a gated method it cannot
currently switch to, greyed (MODDING_NOTES) — so the invalid twin showed beside the valid one.

**Fix.** Every copy that shares its name with another copy in its group carries `is_hidden_when_unavailable = yes` — vanilla's own idiom for
variants of one line (`pm_steam_trains` / `pm_steam_trains_principle_transport_3`). The panel shows only the copy beside the running main method;
no number moved (the playtest book's build differs from the deployed one in 18 such lines — the two principle-3 vacuum-canning copies already
carried it from vanilla — and the canon's build is unchanged). ⚠ The field hides on any unavailability: a technology-gated line does not appear
on a merged building until researched. Considered and not taken: one physical copy per line (host-sized weakens the lines beside the merged
method to ~45% of their ratio; merged-sized and disallowed where negative strips 7 of 10 lines from the host — BALANCE_FRAMEWORK §10.91.2).

**Detect next time.** Two members of one group whose loc resolves to the same vanilla key — the scan in this entry's session read the emitted
groups file against the secondaries loc file. ⚠ Not yet seen in an actual building panel.

## 2026-10-05 — a shift+click queued five dam levels past the project's cap, and all five were built

**Symptom.** The user's playtest: queueing a dam with shift+click (the game's queue-five shortcut) put five levels in the queue on a
project whose cap was lower, and every one was built and ran. A single click past the cap was refused, and once enough levels were queued
the button greyed out — so only an instant multi-queue got through.
**Root cause.** The cap lived in script: `can_build_government` required `level_after_queued_constructions` below the project's level
count (vanilla's trade-centre idiom). The engine evaluates that trigger once for the click, not once per queued level, so a batch queue
passes it with the queue still empty. Vanilla's canals are immune for an unrelated reason: `unique = yes` + `expandable = no` is an engine
cap of one level in the world, which a multi-level dam cannot use.
**Fix.** The engine's own level cap, which vanilla's barracks and construction sector use: every dam is `has_max_level = yes`, its max level
is `state_building_dam_<id>_max_level_add` (declared like vanilla's four), and the group is `stateregion_max_level = yes`, so the cap counts
the whole state region. The scripted cap is REMOVED as redundant, and so was a first draft's monthly catch-up for saves begun on an earlier
build (user-ruled: no legacy-save contingency unless asked).
⚠⚠ **THE FIRST CARRIER BROKE EVERY FOREIGN BUILDER — the regression this entry also records.** The max level was first carried by a
per-project STATE TRAIT (`pmr_dam_<id>_site`, a state modifier). The user's hand tests: the state's OWNER got the full cap (France 4 of 4 in
Provence, Serbia 1 of 1 in Western Serbia), every FOREIGN builder got 0 (the Ottomans in their protectorate's Western Serbia, Britain in its
colony Oregon — "at maximum capacity"). A first reading blamed split states (the cap shared out by province); Provence, split 8/9 and giving
all 4, refuted it, and Oregon, whole, confirmed the builder as the variable. The engine evidently reads a foreign builder's own COUNTRY
modifiers for the max level (buildings.md calls it "a dynamic country modifier"); vanilla never meets the case, because all four of its
`has_max_level` buildings are government buildings only the owner can build. ⇒ **The cap now sits in vanilla's `base_values`**, the static
modifier every country carries and every state inherits (vanilla's own `state_building_naval_fortification_max_level_add = 5` is there): the
build owns a whole-file copy of `common/static_modifiers/00_code_static_modifiers.txt` with the 144 lines appended inside that block
(asserted: one block, closing on its own line, no line of ours already in vanilla). The site trait stays as a visible label with no modifier,
added at the campaign start, shown in every split part of the region (user-accepted).
✅ **Verified in game by the user, 2026-10-05**, on a test build opening every dam to the player at the 1836 start (`dams.probe.player_open`,
`mod_playtest_damtest/`): a shift+click stops at the cap for the owner AND for foreign builders (Britain in Oregon, Tasmania and Southern
Columbia; France in Provence; the Ottomans in Western Serbia). (A probe could not show the shift+click: the AI never queues past a cap.)
⚠ **Not yet verified**: that two foreign builders together cannot exceed the cap (the cap could in principle be counted per builder). The
contest probe (`dams.probe.contest`, several eligible builders per site, `probe_q` above the cap = a leak) would read it.
**Detect.** A dam's `level` above its `stages` in a save summary (`world.buildings`), or the monthly dam level log (`dams.log_levels`).

---

## 2026-10-03 — a merged rung's recipe had NO break-even drift guard, and the lint judged every building by its groups' first members blindly (BALANCE_FRAMEWORK §10.93 rule 6)

**Symptom.** None visible: every build printed LINT PASSED. Found while redoing the lint on the user's ruling that a building's BE means "under the most
basic of all secondary PMs available for the building" (*"Skipping checks is wrong, rather we should check properly so that it'd match"*).
**Root cause.** `lint_profitability.awk` took each group's FIRST-LISTED member as "the base" and found the main method as the member of the main group
on the ladder — `pmgBase`, one per group. A merged building's main group lists the host's own method first, so the SECOND main method (Baking Powder,
Bleached Paper, Electric Sewing Machines, Spray Finishing, Electric Arc, Improved Fertilizers on the merge books, since 2026-09-30) was never compared with
its `target_be` at all. And the first member was taken blindly: a group whose first member is GATED on another method (the mandated automations of
2026-10-02, each a copy gated to its own main method) was summed whatever the main method, which the 2026-10-02 stop-gap "fixed" by leaving such groups
out — the skip the user ruled wrong. It also read only vanilla's `01_industry.txt` plus the mod's `zzz_*` files, so the mod's own gate-remapped
`01_industry.txt` was invisible to it.
**Fix.** Per building, EVERY main method on the ladder is checked, each under the first member of every other group legal beside it (ungated, or gated
on the main method or on a method already chosen; power-bloc gated never); a main method with nothing legal in some group FAILS. `lint.sh` feeds it the
full vanilla + mod definition set (the same concatenation the negative-goods check reads). The targets were restated on the same basis
(`restate_basic_be.mjs`, three rungs), so all 56 main methods of the canon and the arm pass at +0/−0.
**Detect next time.** Sabotage, three ways, all trip: a merged method's target off by 12; the looms copy removed from its group ("NOTHING LEGAL beside …");
the copy's tools ×12 (+66 pp). A detector that silently covers fewer objects than it reports is the L-register's oldest failure — the count it prints is
now "main method(s)", which is the thing it checks.

## 2026-10-02 — the craft rungs showed vanilla's Elastics, Precision Tools and Bone China at vanilla numbers: methods no building of theirs could ever run (BALANCE_FRAMEWORK §10.93)

**Symptom (the user's playtest of `e1a12-ai1135`).** In the building panel of the t0 crafts, the luxury group offered Elastics (Handsewn Clothes:
−70 clothes), Precision Tools (Handcrafted Furniture: −55 furniture) and Bone China (Forest Glass: −20 glass) — deductions many times what a
500-worker craft level makes (2.7 / 2.7 / 1.8). The same on two factory rungs: Elastics on Dye Workshops, Bone China on Leaded Glass.

**Root cause.** These are the only three PM-gated secondaries in vanilla's industry file (`unlocking_production_methods`: Elastics on the sewing-machine
methods, Precision Tools on lathe / mechanized workshops, Bone China on crystal glass / houseware plastics). `emit_secondaries.mjs` mints a per-rung copy
only where one of the building's main methods satisfies the gate — and on every OTHER rung it put **vanilla's original** back into the group, reasoning
that a method gated on main methods the building lacks "stays unavailable — the restriction intact". It did stay unavailable. **The game shows a locked
method anyway**, greyed in the dropdown at its own numbers (the field that would hide it, `is_hidden_when_unavailable`, exists at PM and PMG level and was
not set). Nothing failed: `lint_negative_goods.awk` enumerates only LEGAL combinations, and a method that can never be legal is never summed — so the
one check that looks at secondary deductions was blind to it by construction. And `lint.sh`'s result was never fatal in `build.ps1` anyway.

**Fix.** A building no longer carries a method none of its main methods can run (dropped, and printed under "not carried"); a group copied per building
lists only what can run there. The new **`tools/lint_pm_combos.mjs`**, run fatally by `build.ps1`, fails a DEAD method (a member gated on methods its
building lacks), any legal combination taking an input, an output or an employment below zero (goods AND jobs — the awk checked goods only), an 1836
history block naming a method its building lacks, a pair the compatibility review marked incompatible (§10.93, `lib_secondary_compat.mjs`) and a
labour-saving method on a craft rung. Proven to trip on each.

**Detect next time.** A greyed method in a building panel is a method the building's emitted groups list; `lint_pm_combos.mjs` names every one. ⚠ The
general lesson: **a check that enumerates only legal states cannot see an illegal state that is DISPLAYED** — what the player sees is the group list, so
the group list is what must be clean.

⚠ The parse trap met while writing the checker: a production method has a `workforce_scaled` block under `state_modifiers` (pollution) BEFORE the one
under `building_modifiers` (goods), so a first-match regex for `workforce_scaled = {…}` reads the pollution block and reports every main method as
producing nothing — which made every secondary look like it drove its building negative. Read goods and jobs inside `building_modifiers` only.

## 2026-09-30 — the save summary kept ONE country record per definition: a civil war's other side, a revolt's leftover country, even China, vanished from `countries` and from the world totals (landmine L38, FINDINGS F186)

**Symptom:** reading the craft/merge thirty-year batch, the 1866.1.1 summary of `20260930_181601_craft-merge-30y/run001_artisan6`
gave Prussia 3.6M people and Japan 8.9M, both `is_main_tag: false`. The main Prussia (12.2M) and Japan (29.7M) were not in the file.
`save_state_summary.mjs --verify-pops` on that melt: **"MAPPING SUSPECT", 4.0%** short on every profession.
**Root cause:** the per-country output was `countries[c.tag] = {…}` over every `country_manager` record — keyed by the DEFINITION.
Two records share one routinely: a revolution creates a country with its parent's definition (`civil_war=yes`, no `is_main_tag`), a
revolt that ends in a separate country leaves a second record for decades (vanilla n=16 seed 7: a second Prussia from 1871 to
1936), and some pairs both carry `is_main_tag`. The record later in slot order overwrote the other — the main one as often as not.
`world.gdp` / `world.population` were summed over that map and lost every overwritten record, while `world.buildings`, summed over
country IDS, stayed complete — so the file disagreed with itself and nothing compared the two. A second, smaller defect rode on
it: the v10/v11 trade attribution looked a state's owner up BY TAG, so a dropped record's trade capacity landed on the survivor.
**Fix:** `SAVE_SUMMARY_VERSION` 12 — one entry per record: the single main keeps TAG, the others `TAG@<id>`; two mains (or none) →
the most populous keeps TAG, named on stderr; world totals over every record; `overlord`, `states.<id>.country`, `top_producers`
and trade by the same key; each entry carries `tag`, `civil_war`, `last_civil_war_date`. Every summary reader was audited — none
parses a key — and `pop_literacy.mjs`, which joins a tag-keyed melt to a summary, now folds `TAG@id` back into its tag.
⚠ Pre-v12 summaries cannot be repaired (their saves are reaped). `tools/testbed/ledger/summary_drops.mjs --session` sizes their
drops from the `world.buildings` gap; F186 measures the register's exposure (small) and the per-country one (not small).
**Detect/prevent:** landmine **L38** — a repo-side self-test runs the real writer on a synthetic two-records-one-definition melt
before every build and batch, and `-Session` checks every sampled v12 summary's identities (Σ countries = world). The general
lesson: **a map keyed by a field is a claim that the field is unique; check it on the data.** And a verification mode that is run
once and never again is not a guard — `--verify-pops` would have flagged this on any save with a large civil war.

## 2026-09-30 — the obsolescence reader read NOTHING from a quarterly-save session and said "6 runs"; the speed report's labels inverted the ruling

**Symptom 1:** `tools/testbed/ledger/trade_obsolescence.mjs` on `20260929_002728_canon-dams-family-n6` printed `fam: 6 run(s)` and
no industry rows at all, while the same call on the yearly-save engine-built dam session printed a full table.
**Root cause:** `lib_obsolescence.mjs`'s `summariesByYear` found a year's summary by its FILE INDEX, looking within ±3 of `Y − 1835` —
the position of `Y.1.1` in a run with YEARLY autosaves. The family-rules session saved QUARTERLY (401 summaries a run), where `Y.1.1`
sits near index `4 × (Y − 1836) + 1`, so every requested year came back empty and the tool summarised empty cells without complaint.
**Fix:** it tries both neighbourhoods, then every file. Verified on the quarterly session (full rows) with the yearly session unchanged.
**Prevent:** a reader that finds a file by position must say when it finds none; "N runs" beside an empty table is the signature.

**Symptom 2:** `report_perf.mjs` printed the TOTAL play time under "⚠ NOT the verdict — see 3" and the POP-MATCHED figure as
"⭐ … => OVER BUDGET", although the user ruled on 2026-08-31 that the GRADE is the total (what a player waits through) and the
pop-matched figure a diagnostic (CLAUDE.md, the must-not-be-slower bullet). The ledger template had always graded the total; the
tool's printout and header had not been updated. **Fix:** the labels and one grade line follow the ruling; the JSON keys are unchanged,
so the ledger's readers see nothing different. First reading under the new labels: the capital-export batch at ×1.01 of vanilla's
total, WITHIN budget, with the pop-matched figure at +10% as the diagnostic.

**Also added the same day:** `criteria.mjs` prints GDP AT BASE PRICES beside world GDP (a secondary reading, not in the loss;
BALANCE_FRAMEWORK §10.90, FINDINGS F178 §9.4).

---

## 2026-09-30 — an apostrophe in 27 research-bar texts broke their tooltips and put ~1,500 parser errors a session into error.log

**Symptom (the user's live Sokoto game, error.log of 2026-09-29, build of 2026-09-28):** about 1,458 repeats of
`[pdx_data_statementparser.cpp:43]: Expected ',' at … calculated correctly); now 53')), '`, with
`Failed to convert statement for argument '0' for call 'AddTextIf' in 'AddTextIf(Not(StringIsEmpty('positive_value +1.0! from Era 2.
Motor Industries (Electric Engines)…` and `Data error in loc string 'PROGRESS_BAR_BREAKDOWN'` beside them. Found while auditing the log for
an unrelated question; nothing on screen had been reported.
**Root cause:** the vanilla bar tooltip `PROGRESS_BAR_BREAKDOWN` (`localization/english/interfaces_l_english.yml`) pastes each term's
EVALUATED text into a single-quoted data-function argument, `[AddTextIf(Not(StringIsEmpty('$WEEKLY_DESC$')), …)]`. Our people-counted
terms whose source building has a staffing-changing secondary method read *"(75,000 workers at the base method's staffing, labour saving
and other staffing changes calculated correctly)"*, and the apostrophe in "method's" closed that string early. 27 of the 40 bars' terms
carried it (every level-counted source whose building has a secondary method that changes its staffing — automation, luxury, canning…). The live figure's own quotes,
`[ROOT.GetCountry.MakeScope.ScriptValue('<sv>')|0]`, are harmless: the error text shows "now 53", i.e. that call was already evaluated
before the paste.
**Fix:** `tools/emit_research_events.mjs` reads *"workers at base-method staffing, labour saving and other staffing changes calculated
correctly"* (the user's ruled clause kept verbatim), and the `pmr_term_war_engaged` fallback "the era's" (unused while
`general_battalions_flat` is set) became "the era-scaled number of". The emitted bar, journal-entry and script-value files are
byte-identical to before; only the loc changes (165 lines a language: the 27 terms plus the entry bodies that list the same sources).
**Prevention:** the emitter now collects every loc key a bar displays (its name, the shared desc, each term's desc) and THROWS before
writing if any of those texts holds an ASCII `'` outside a `[...]` data function. Proven by putting the old wording back: exit 1, nothing
written. ⚠ It cannot see into a `$key$` reference: every name referenced today resolves to the mod's own English building names or
vanilla's, none with an ASCII apostrophe in any of the 11 languages (French vanilla uses the typographic ’, which the parser ignores).
⚠ Unrelated to the question that surfaced it — the mod changes no protectorate or production-method mechanic (audited the same day).

## 2026-09-25 — the research entries never showed their conditions: the emitter wrote them into `_desc`, which the 1.13 journal window does not render

**Symptom (user, reading a live game):** a research journal entry showed only "Our position makes Electric Railways worth pursuing",
the bar tooltip only "Towards Electric Railways progress", and no condition anywhere — although CLAUDE.md had said since 2026-09-03/04
that every entry names its sources, their marks and the country's live figure.
**Root cause:** `tools/emit_research_events.mjs` put the mechanics and the per-source lines (`• $building_motor_industry$: at least 15
fully staffed levels …; now [ROOT.GetCountry.MakeScope.ScriptValue('pmr_src_…')|0]`) into the `<entry>_desc` loc key. The game's
`gui/journal_entry.gui` and `gui/journal.gui` render `JournalEntry.GetReason` (the `_reason` key: the body), `GetStatusDesc`,
`GetGoalDesc` (a tooltip) and `GetCompletionTooltip` — **nothing renders `_desc`**. So the text existed in every loc file and no player
ever saw it. The bar tooltip lists only the terms adding progress this month, so below every mark it lists nothing.
**Fix:** the same text is now also the `_reason` key (`_desc` kept, harmless). Vanilla prints live values in `_reason` with the same
`[ROOT.GetCountry.MakeScope.ScriptValue(…)|D]` form, so the figure should render. ⚠ Not yet confirmed on screen.
**Prevention:** a claim about what the PLAYER sees needs checking against the game's own GUI files (which data function renders which
key) or on screen — a loc key's existence proves nothing.

## 2026-09-25 — the two owned building files shipped without a UTF-8 BOM, and the engine's lexer said so on every load

**Symptom:** `lexer.cpp:285: File 'common/buildings/06_urban_center.txt' should be in utf8-bom encoding (will try to use it anyways)`,
and the same for `01_industry.txt`, 7 lines per run in every batch; the engine loaded both anyway.
**Root cause:** `tools/emit_secondaries.mjs` reads each owned building file through `rd()`, which strips the BOM, and wrote it back with a
bare `writeFileSync(path, text)`. The same script's history-file write had been fixed for exactly this on 2026-09-04 (line 317); this
write was missed. `build.ps1` writes the files correctly; the later rewrite undid it.
**Fix:** `writeFileSync(path, BOM + text)`. Proven on the rebuilt canon: both files start `EF BB BF`, and each differs from the previous
build by that first line alone.
**Prevention:** any writer that reads through a BOM-stripping helper must write the BOM back. Grep for `writeFileSync` beside `rd(`.

## 2026-09-24 — the canonical `mod/` shipped a RETIRED book's start-population seed for three weeks, and no fresh build had it

**Symptom.** None in any measurement, which is how it lasted. `mod/common/history/pops/zzz_pm_rehaul_seed_pops.txt`
— the workforce `convert_history.ps1` seeds for a start rule's CREATED industry grants (FRA Brittany, NET Holland, …:
engineers, laborers, machinists, shopkeepers, 20,000–40,000 people a state) — sat in the canonical `mod/` and the
DEPLOYED mod from 2026-09-04 (tracked since `5783d58`) to 2026-09-24. The canon's start rules have been EMPTY since
the four-rung switch (`start_exceptions.vanilla.json`), so nothing had written it since. Found while PROVING a build
clean: a fresh `-SaveTo` build of the canon matched `mod/` in every file but this folder and the build stamps.

**Root cause.** Two correct decisions that together leak. (1) `build.ps1`'s clean step wipes everything under
`mod/common` EXCEPT `common/history`, on purpose: the converter rewrites it later in the build, and wiping it first
would leave the game with no starting buildings if the converter then failed. (2) The converter wrote the seed file
only `if ($popStates.Count -gt 0)` and did nothing otherwise. So once a book stopped seeding, the last seeding book's
file survived every later canonical build — while every testbed build, which starts from an empty folder, never had
it. ⇒ **Manual playtests of the deployed mod carried extra pops that no measured run did.**

**Fix.** The converter now has the `else`: nothing to seed ⇒ remove `zzz_pm_rehaul_seed_pops.txt` (and the folder
if it is left empty), printing `REMOVED a stale …` when it does. Rebuilt: the file is gone from `mod/`, the deploy's
`robocopy /MIR` removed it from the game's copy, and a fresh `-SaveTo` build of the canon now equals `mod/` exactly
apart from build stamps.

**Lesson.** A conditional emitter must DELETE its output when its condition goes false, wherever the build does not
wipe that output for it. The general sweep of the clean step (2026-08-12, the static_modifiers leak) covers every
folder but `common/history`, so the converter is the one emitter that has to clean up after itself. ⚠ Worth a
landmine detector: "a file in `mod/` that a fresh build of the same config does not produce" — not built today.

## 2026-09-21 — the run-level STOP watcher died on its first tick and nothing said so: `-Session` takes a session NAME, and a PATH doubled its root

**Symptom.** None, and that is the entire problem. The accel-slide century batch was launched and
`stop_watch.ps1` armed on it through `launch_detached.ps1`, which reported the child alive and outside any job
object — the success signal the L30 procedure is built around. Four minutes later a census of running processes
showed the scheduler, the observer, the archiver, the harvester and the waiter, and **no watcher**. The batch had
been running unguarded, while every visible signal said it was guarded.

**Root cause.** `stop_watch.mjs` takes a session **NAME** (`node stop_watch.mjs 20260921_094143_accel-slide-n2`),
which its own usage line says and CLAUDE.md's invocation did not: it computed
`ROOT = join(<repo>/tools/testbed/sessions, argv[0])`, so passing the path
`tools\testbed\sessions\20260921_094143_accel-slide-n2` produced a **doubled** root —
`…/tools/testbed/sessions/tools/testbed/sessions/20260921_…`. Nothing validated it. The arming line still printed
(the vanilla median it reports is read from two *hardcoded* baseline sessions, which resolve fine), and then
`readdirSync(ROOT)` on the first tick threw `ENOENT` and killed the process.

**Why it left no trace at all.** Three things lined up. The watcher runs `-Hidden`, so the uncaught throw went to
a console nobody sees. Its own `stop_watch.log` is written *inside* `ROOT` — the bogus one — and `log()` wraps that
write in an empty `catch`, so the failure swallowed its own record. And `launch_detached` can only report what it
knows: the child was created, job-free, correctly. ⇒ **a watcher that looks armed is worse than one that was never
armed** — F151 cost 2.5 hours to a tie-breaker that ran after a hard break because no watcher was on, and that at
least was known at the time.

**Fix.** In `stop_watch.mjs`, between parsing the arguments and building `ROOT`: normalise the argument to its last
path segment (so either form works) and **refuse with exit 2, naming the path it looked in**, when that session
does not exist. `NAME` then feeds the arming line and the `criteria.mjs --arm` call, which a path form would also
have broken. Proven three ways: the path form now arms into the *right* folder and walks the runs, a wrong name
exits 2 with the message, and no argument exits 2. `preflight.ps1 -RepoOnly` re-run afterwards, since the edit
landed while a batch was playing and the scheduler rebuilds before every run.

**How to detect it next time.** `tools/testbed/sessions/<stamp>/stop_watch.log` is the **only** proof the watcher
is really on — check for it after arming, not for the launcher's success line. It takes ~90 s to appear, because
the watcher medians vanilla's eighteen 1936 endpoints before it logs anything, so an immediate check reads as a
failure. Recorded in CLAUDE.md beside the invocation. **General form: a guard that is launched hidden must write
its own liveness somewhere the launcher does not control, and an argument it cannot validate must be fatal, not
silently wrong.**

---

## 2026-09-17 — a crash before the first autosave restarted the run through `-continuelastsave` and "completed" it in 169 s (landmine L34)

**Symptom.** Run 2 of `20260917_132449_canon-c19-in12-confirm-n2`: CTD at 1836.7.24, "restarting run from the beginning", then "run finished:
169.4 s wall over 2 attempts, in-game 1936.1.1, exit self-quit" and a meta.json that claims the whole century.
**Cause.** `run_observer.ps1`'s attempt loop adds `-continuelastsave` to every attempt after the first; the early-death path ("died before
any autosave existed") cleared the run's own last tick and `continue`d into that rule, so attempt 2 loaded the newest save on the machine —
the previous run's 1936.1.1 endpoint — and the target check accepted the landing before the "ahead of the run" guard could compare against
the cleared tick.
**Fix.** A `$freshRestart` flag: set by the early-death path, consumed by the launch-args step, which then launches a FRESH 1836 game (no
`-continuelastsave`) and logs it. Detector L34 in `preflight.ps1 -Session` and in `lib_runs.usableRuns` (reached == until over ≥ 5 years with
≤ 2 summaries ⇒ not a run). The observer edit is parse-checked; a live early crash will prove the path.

## 2026-09-14/15 — a CTD during the autosave write defeated every resume: the engine loads the continue pointer's TITLE, not the newest file (landmine L32; the deterministic resume feeder)

**Symptom.** Run 2 of `20260914_173832_canon-c19-in12-n2` crashed at 1858.1.1 (an access violation at the yearly autosave moment).
The observer resumed seven times in 3.5 minutes; every attempt logged the engine's `Could not load save game [autosave]. Going to
main menu.` ~20 s into boot and `-handsoff` began a fresh 1836 game, which the landing guard killed. The step-back ladder quarantined
the 1857 (`autosave_1.v3`, byte-identical to its archived copy) and 1856 saves in between, to no effect, and abandoned the run
after "two different autosaves" — with three intact saves on disk. A 2.5-hour campaign lost; a one-run replacement had to be launched.

**Cause.** The ladder rested on "`-continuelastsave` loads the newest save on the machine" (MODDING_NOTES, 2026-08-06). Wrong. Probed
with `tools/testbed/probe_resume.ps1` on 2026-09-14 23:44: (P0) with `autosave.v3` absent and four intact newer slots beside it the
engine asked for `[autosave]` and failed; (P1) the void run's archived 1857 save copied in as `autosave.v3` — under the r2 run's
pointer, whose `date` named a different campaign — loaded and ticked at 1857.1.1 in 28 s. The engine loads the save whose TITLE its
own `continue_game.json` names, and the pointer is rewritten only at a COMPLETED save: a crash during the write leaves it aimed at a
file that never existed (the 1857 save had just been rotated into `autosave_1.v3`; the 1858 `autosave.v3` never landed). Removing
older files cannot change what the engine asks for. The same afternoon's two CTDs in the C 1.6 run resumed first time because they
hit mid-year, when `autosave.v3` existed.

**Fix (user-designed, `run_observer.ps1`).** THE DETERMINISTIC RESUME FEEDER: on a crash a PROCESS opens — every rotating autosave
slot the run owns is moved into `<run>\resume_set_<n>\` and listed newest-first, frozen; each attempt COPIES one member under the
pointer's title (`autosave.v3`) and launches; whatever the engine writes meanwhile is moved into `<run>\resume_attempts\attempt<k>\`
and never fed. A fresh-1836 landing (the member did not load) and a crash after loading both consume the member. A re-crash within
`-ResumeWindowYears` (5) of the process's first crash feeds the next-older ORIGINAL — a crash that soon is presumed the same cause
(user, 2026-09-14: "stepping back more could be a better idea than trying to proceed from 1864 or 1863"); beyond the window a new
process opens from the engine's current slots and the old one is trimmed to its newest member. The set exhausted → `resume set
exhausted`. `-MaxResumes` (5) caps attempts per process; `-MaxStepBack` is accepted and ignored; meta.json carries
`resume_processes`. The in-loop landing guard now kills only a FRESH 1836 game (a fed older member lands years behind the crash by
design; the old "> 2 years behind" test would have killed it). Detector: `preflight.ps1 -Session` L32 (FAIL on the void run, PASS on
the replacement — proven).

**Traps met on the way.** A regex written through `node -e` inside a bash double-quoted string lost its backslashes (`[ABORTED]`
became a character class — the stop watcher quit on every log); `File.ReadAllLines` on a log the game holds open throws (open with
`FileShare.ReadWrite`); `Start-Process -ArgumentList` quotes nothing, so a label with spaces killed the observer at parameter binding
(the archiver trap, again); `build.ps1 -SaveTo` emits no telemetry without `-TelemetryOn`, and the observer refuses such a mod.

**Proof 1 (`sessions/20260914_feeder_proof2`, the probe mod to 1847 with yearly saves, hand kills at 1839.10 and 1845.7):** the kill at
1839.10 opened process 1 at 1839.11.5 with {1839, 1838, 1837} quarantined into `resume_set_1`; feed 1/3 placed the 1839 save as
`autosave.v3`; the driver then killed the game four seconds later on a stale date (its own bug), so the observer classified that
member as "did not load" (no tick) and fed 2/3 = the ORIGINAL 1838 with the fed copy set aside into `resume_attempts\` — the game
loaded 1838 and played to 1845.7, where the second kill, 5.9 years past the process's crash, opened process 2 from the engine's five
slots {1845…1841} (process 1 closed: kept its newest member, removed two siblings), fed 1/5 = the 1845 save, and the run reached
1847.1.1 (`meta.json`: 4 attempts, 3 resumes, `resume_processes` with both sets, cursors and outcomes). A corner the driver's bug
exposed and the feeder handles deterministically: an attempt that dies before its first tick (a crash during load) is consumed as
"load failed" and the next member is fed.

**Proof 2 (`sessions/20260914_feeder_proof3`, kills only after a real landing):** the kill at 1839.6 opened process 1 at 1839.7.14
with {1839, 1838, 1837}; feed 1/3 = the 1839 save loaded and ticked into 1840; the kill at 1840.5, within the window, logged
`resume from autosave.v3 loaded and the game died at 1840.5.29 (within 5 years of 1839.7.14) - feeding the next-older original`
and fed 2/3 = the ORIGINAL 1838, with the fed 1839 copy and the engine's new 1840 autosave set aside into `resume_attempts\attempt3\`;
the game loaded 1838 and reached 1842.1.1 (3 attempts, 2 resumes). The user's semi-happy path, reproduced. After the proofs the
observer also closes a process still open at the run's end (trim to its newest member), so "done and dusted" holds for every process.

## 2026-09-13 — every secondary production method kept VANILLA input quantities on every rung: the emitter's input regex had lost its backslashes (and the negative-goods linter flagged floating-point noise on non-integer ladders)

**Symptom.** None that failed, twice over. (1) In every four-rung build since 2026-09-01 the per-tier secondaries minted by
`tools/emit_secondaries.mjs` scaled their OUTPUTS by the rung's output ratio and left their INPUTS at vanilla's numbers: the cannery
on the t2 food rung made 4× vanilla's groceries (A 2.0) for vanilla's 20 meat + 10 iron, the rayon, luxury, porcelain and radio
conversions likewise — a secondary was cheaper per unit the higher the rung, against the user-ruled rule of 2026-09-01 ("inputs follow
the tier's own output/input logic … a secondary is as input-efficient as the rung carrying it"). (2) The first dry-run builds of the
tier-keyed A 1.6 and A 2.2 books printed `NEGATIVE-GOODS CHECK FAILED … building_automotive_industry automobiles output min total 0`
while the A 2.0 canon passed.

**Root cause.** (1) The replace on `goods_input_*_add` lines read `/goods_input_([a-z_]+)_adds*=s*(-?[0-9.]+)/` — `\s*` written
without its backslashes, i.e. "any number of the letter s" — so it matched no vanilla line (`goods_input_grain_add = -20` has a space
before `=`) and the block was a silent no-op; the sibling output regex and the two readers above and below it were written correctly.
The one case it existed for (the cannery's −20 grain going negative on three food tiers) stayed safe by accident: a tier's grain input
only grows up the ladder. (2) Vanilla's automobile plant nets to EXACTLY zero when both conversions run (30 automobiles, −10 aeroplanes,
−20 tanks); the rescaled copies (76.8, −25.6, −51.2 on A 1.6) are zero in decimal and a few 1e-15 in doubles, and the awk tested `s<0`
and printed the total with `%d`, so the failure read "min total 0". Integer ratios (A 2.0: 120, −40, −80) are exact, which is why the
canon never showed it.

**Fix.** The regex restored (`_add\s*=\s*`); a negative quantity (a reduction) now rounds TOWARD ZERO at two decimals so a full
conversion's reductions can never sum past the main output by rounding; the linter's threshold is `s < -0.011` (the emitted resolution
plus a hair) and it prints the total with four decimals. Header comments in both files say why.

**Detect / prevent.** A regex that is meant to match a known line should be proven against that line once (the emitter's report now
prints Rin, which is what a no-op would have left at 1 on every rung — it did, and nobody read it as a defect). Blast radius: every
four-rung measurement before 2026-09-13 (F98–F110) carried secondaries with vanilla inputs and scaled outputs; the corrected emitter
makes every secondary dearer on rungs 1+ by the rung's input ratio, which the comparability caveat of §10.78 now names.

## 2026-09-13 — the A/B ladder was keyed on the rung's INDEX, so a late industry's first rung carried an 1836 rung's economics, and electrics' only rung sat one tier below its technology (landmine L31)

**Symptom.** None that failed. In every four-rung batch (F98–F110) the automotive plant earned about £2,700 of value added per staffed
level at 1935 while steel's t2 rung earned £10,200 and arms' t2 £5,900 in the same runs; synthetics held 0.07–0.09% of world value added
against vanilla's 0.50%; on the flat-cost ×1.2 book (F110) electrics and munition were loss-making at base from their debut (target_be
107 and 115) and stood 29% / 27% staffed on 697 / 841 built levels. The batch tables showed automobiles and telephones 12–17% dearer than
vanilla's British price. All read as "late industries are weak", not as a defect.

**Root cause.** Two order-keyed steps, one on top of the other. `tools/make_tier4_config.mjs` assigned tiers by vanilla method ORDER (four
methods → 0, 1, 2, 3; the five shorter industries from a hand table, which put electrics on t1 although `telephone` is a game-era-4
technology, i.e. t2). `tools/make_ab_config.mjs` then keyed every multiplier on **k = tier − the industry's first tier**: output × A^k,
input value × B^k, cost × A^k, the `--in0` lift on k = 0. For the thirteen industries that start at t0, k = tier and nothing was wrong;
for automotive (t2, t3), munition (t1, t2), synthetics (t1) and electrics (t1) k ran 0, 1 — vanilla's recipe at vanilla's margin, the
lift on top, the anchor cost — while their `ai_value` (already keyed on `t.era`) pulled the AI toward buildings priced two tiers below
their label. The user's ruling of 2026-09-03 ("do not consider late-to-appear industries as t0/t1") had reached the research marks and
the analyses but not the generator, because nothing checked the book against its own tiers.

**Fix (the tier rule, user-ruled 2026-09-13; BALANCE_FRAMEWORK §10.78).** `lib_tier4_spec.mjs` states the rule and exports the
derivation (`eraOfGameEra`, `derivePlacement`, `placementFaults`, `GAME_ERA_OF_ERA`, `ERA_TOLERANCE`); `make_tier4_config.mjs` derives
each rung's tier from its gate technology's game era as the mod ships it (ERA_MOVES included), bumped only to keep one rung per tier,
honours a `PLACEMENT` ruling where the ladder overflows (fertilizer, explosives, motor) and throws beyond the ±1 tolerance;
`make_ab_config.mjs` keys on `t.era` and records `_ab.keyed_by: 'era'` and the command that made the book (`--bar-months` and
`--variant` replace the hand edits the measured books carried). Regenerated: the canon, canon-je24, canon-je24-a22, canon-flat-in12,
canon-flat-in13 and the two test books — only the four industries changed, proved by a per-book diff.

**Detect / prevent.** `tools/lint_tier_eras.mjs` inside every `build.ps1` and as preflight `Test-LmL31`: placement within ±1 of the
technology's era from the paired tree, one rung per tier, output and value added rising with tier, and an A/B book's multipliers
recomputed from the vanilla first method and `_ab`. A book from before the pass fails it by design. The same rule now covers the
history converter (a start rule names its rung by `era`; a `tier` position throws on a four-rung book) and the start baseline's labels.

## 2026-09-13 — the ledger's verdict table graded a 2.10× world GDP as "met" against a 0.8–1.25× band (one-sided graders)

**Symptom.** The F110 ledger (canon-flat-in12, n=1) printed row G4 as `2.10× · 0.8–1.25× · met`, row G2 as `157.3 y · 5.73→4.17M · oldest rung still grows` (the numbers say the opposite), and row G5 as `1.33× · 1.57× · neither` (the productivity term was met). The user: "stop referring to metrics that are out of upper bounds as meeting the target ... If both bounds are given, both must be respected."

**Root cause.** `tools/testbed/ledger/fill_goals.mjs` tested one side of every band and carried two literal pills: G4 graded `gdpR >= 0.8` alone, G2's pill and class were the strings `'oldest rung still grows' / 'bad'` regardless of the row's own payback and employment figures, G7's class was a literal `'bad'` even when its pill said "on the anchor", G3's code used an 8–22 y window while its printed target said 8–15 y and never graded its construction term, and G5's fallback label said "neither" whenever the workers term failed. Every earlier batch sat inside the band's lower half, so the missing upper test never showed.

**Fix.** Every band is tested on both bounds and the pill names the side that failed ("above the band" / "below the band"); G2 grades from its own numbers (employment shrinking 1900→1935 and payback ≥ 30 y ⇒ "oldest rung dies"; shrinking alone ⇒ "shrinks, still pays back"); G3 grades both terms against the printed 8–15 y and ≥1× (a frontier payback under 8 y reads "capital too cheap"); G5 distinguishes "productivity up, workers not down"; G7's class follows its pill. The three published ledgers were refilled and republished at their URLs: phase 1 and phase 2 unchanged in substance (0.83× and 0.92× are inside the band), F110's G4 now reads "above the band", its G2 "oldest rung dies", its G3 "capital too cheap".

**Detect / prevent.** A grader with a band must carry two comparisons; when a target is one-sided by design (G3's construction ≥1×, G5's two terms) the row's target text says so. Memory `bands-are-two-sided`. The same rule applies to prose: a reading outside either bound is a miss in FINDINGS, in a lede and in chat.

## 2026-09-13 — the whole batch died with the agent app: the scheduler was a descendant of the app's job objects (landmine L30)

**Symptom.** `20260910_151220_canon-flat-in12-n30` (30 runs planned, launched 15:12 on 2026-09-10) stopped writing at
18:45:29 with run 1 at in-game 1935.2, ten months short of 1936.1.1: the tick log, `run.log`, the archiver's and the
harvester's logs all end in the same second, the game's own log ring too. No minidump, no verdict line, no `meta.json`,
no run 2. The machine was up until Windows Update rebooted it at 03:00 on 09-11 (System event log: no id 41/6008, no
sleep entries; three clean 1074 restarts by MoUsoCoreWorker / TrustedInstaller).

**Root cause.** The scheduler was launched with `Start-Process powershell …` from the agent's PowerShell tool shell.
Measured 2026-09-13 with `IsProcessInJob` + `QueryInformationJobObject(JobObjectExtendedLimitInformation)`:

| process | in a job? | limit flags |
|---|---|---|
| the tool shell (parent: the app) | yes | 0x3C00 = KILL_ON_JOB_CLOSE, BREAKAWAY_OK, SILENT_BREAKAWAY_OK, DIE_ON_UNHANDLED_EXCEPTION |
| a `Start-Process` child of it | yes | 0x800 = BREAKAWAY_OK (silent breakaway moved it into a second job of the app's) |
| a `CreateProcess(CREATE_BREAKAWAY_FROM_JOB \| CREATE_NEW_CONSOLE)` child | yes | 0x0 |
| a Task Scheduler task (interactive) | yes | 0x0 (the scheduler service's job) |
| a `Win32_Process.Create` (WMI) child, parent WmiPrvSE | **no** | — |

An app restart (a forced web re-auth at that moment) tore its jobs down and every process in them died at once.
Nothing else was wrong with the batch. The earlier multi-day batches survived because the app never restarted while
they ran — the design was robust to context loss inside a living app, not to the app dying.

**Fix.** `tools/testbed/launch_detached.ps1`: Win32_Process.Create with a normal console window (or hidden for the
helpers), the working directory set, then a kernel check on the child — in any job ⇒ killed, exit non-zero. Measured
on the child: no job, `[Console]::KeyAvailable` readable (the p/r/s/x keys work), session 1. `run_schedule.ps1` warns
at startup when it finds itself inside a job. CLAUDE.md's launch snippet replaced; MODDING_NOTES likewise.
⚠ Two guards learned while probing: the PowerShell tool refuses any command text containing `Remove-Item` with a
wildcard (use `Get-ChildItem | Remove-Item -LiteralPath`), and a cleanup filter on `Win32_Process.CommandLine` must
exclude `$PID` — the tool shell's own command line contains the script text it is filtering for, and the first probe
killed its own shell.

**What is NOT fixed.** A reboot kills everything regardless (Windows Update at 03:00 is the second failure mode of
the same night). Options, none built: a resume mode in `run_schedule.ps1` (re-enter a session at its last completed
run, continue the interrupted run from its newest autosave — the observer already has `-ContinueFromSave`) behind an
at-logon scheduled task; or Windows Update active hours / a pause covering the batch window.

## 2026-09-13 — a relaunch drained the previous session's ring segments as its own: a false "continuation load failed (fresh start at 1914.2.10)"

**Symptom.** Finishing the killed run from its 1935.1.1 autosave (`run_observer.ps1 -ContinueFromSave
-ContinueExpectAfter 1934.6.1`, the same mod build, into the run's own folder), the observer abandoned the run ONE
SECOND after the game process started: "continuation landed at 1914.2.10, BEFORE the expected 1934.6.1 — the save did
not load". The game had not loaded anything; it was still at its startup banner. `meta.json` said `abandoned`.

**Root cause.** `New-Tail` starts at the current end of the live log and remembers only that file's signature; its
`Seen` set of drained segments starts EMPTY. The game rotates its 5-slot ring at startup, so every segment already on
disk shifts one slot (`.1 → .2` …). `Read-Tail` then sees the live file shrink, correctly calls it a rotation, and
drains "every segment not already consumed, oldest first" — which now includes the previous session's `.2`–`.5`, read
whole. Their lines carry clock stamps but no date, and the stale-tick filter (signed clock gap, ±12 h, BUGS_AND_FIXES
2026-09-10) trusts a 17:3x stamp against a 10:01 launch. The first tick line of the oldest drained segment — the
previous session at 1914.2.10 — became `$firstTick`, and the continuation guard did exactly what it is for. The
2026-09-10 fix covered a resume a few minutes after a crash; this is the same class a day later: any launch more than
12 h after the previous session's last line, with that session's ring still on disk, would read it as its own.

**Fix.** `New-Tail` seeds `Seen` with the signatures of every `<log>.1`–`.5` present at launch: anything on disk
before the launch belongs to an earlier session, whatever its stamp says. A within-run multi-rotation drain is
unaffected (a segment that appears during the run has a new signature). The failed attempt's `meta.json` was set
aside (`_pre_resume_backup/meta.failed-attempt-1001.json`), the mirrors restored from the pre-resume backup, and the
continuation relaunched: it landed at 1935.1.12 and replayed the 1935.1.1 dump from February as expected.

**Also changed for the continuation.** The mirror is opened in APPEND mode on a `-ContinueFromSave` launch as well as
on a crash resume (`$app = ($attempt -gt 1 -or $ContinueFromSave)`), so a run finished by hand stays one run in one
file: the old lines first, the new ones after, and the V3TB harvest's last-wins rule keeps the continuation's dump.

## 2026-09-10 — the resume verdict's stale-tail filter failed across midnight and killed a resume that was loading correctly

**Symptom.** Run 5 of `20260909_123746_canon-je24-a22-n29-cont` crashed at 1894.4.20 at 00:22:52. The observer launched resume
attempt 2 and, five seconds later — long before the game could have loaded anything — logged `resume landed at 1872.11.12, far
behind 1894.4.20 - the save did not load`, killed the game, and launched attempt 3, which loaded the same autosave and played on
(the campaign is continuous; the cost was one extra launch and a "load failed (attempt 1 of 2 on this save)" mark).

**Root cause.** The 2026-08-06 stale-tail fix skips a tick line when its own `[HH:MM:SS]` stamp is BEHIND the attempt's start
by less than twelve hours — which only covers an attempt started before midnight reading lines stamped after it. Here the attempt
started at 00:22 and the stale lines the rotated tail served were stamped 23:5x: "line behind start" was false, so the previous
evening's tick (1872.11.12, from this run's own earlier play) was trusted as the first tick of the resume. Second midnight bug of
the batch family (the heartbeat's window had the same shape on 2026-09-06).

**Fix.** The gap is normalised into (−12 h, +12 h] before the test: `$clockGap = line − start; > 43200 ⇒ −86400; ≤ −43200 ⇒
+86400; stale iff < 0`. Applied between runs 5 and 6 of the running batch (the observer is read afresh by each run; it changes
crash handling only, nothing the measurement reads), parse-checked.

**Detect / prevent.** A resume verdict inside the first ~30 s of an attempt is impossible on its face — the game takes longer to
load a save — and would be a cheap tripwire; not added. The rule for every wall-clock comparison in the harness: seconds-of-day
must be compared as a signed gap normalised to half a day, never with a bare `<`.

## 2026-09-09 — a ledger script added mid-batch failed the next run's BUILD (preflight L27) and aborted phase 2 after one run

**Symptom.** Session `20260909_100930_canon-je24-a22-n30` (the §10.76 plan's phase 2, 30 runs of the A 2.2 book): run 1 completed
clean at 145.5 min; the scheduler's build for run 2 ended `PREFLIGHT FAILED: 1 landmine(s) live - L27` and the schedule aborted
(`SCHEDULE DONE: 2/30 [ABORTED]`, exit 3) — no game launched, 29 runs lost from the schedule.

**Root cause.** `tools/testbed/ledger/batch_tables.mjs`, a NEW ledger script written at 10:43 that morning (after run 1's 10:09
build) for the phase-1 finding, built its industry list with `Object.entries(cfg.industries).map(...)` and put its
`if (ind.disabled) continue;` guard three lines below — outside the L27 detector's two-line window. The script itself skipped
disabled industries correctly; the DETECTOR reads a window, and `run_schedule.ps1` runs preflight inside every pre-run build over
`tools/testbed/**/*.mjs`. So an analysis script that is not on the mod's build path at all was on the BATCH's build path, and an
edit that could not affect the mod aborted the batch.

**Fix.** The filter on the loop line itself (`(...).filter(ind => !ind.disabled)`; L27 PASS, 17 loops). The 29 remaining runs
relaunched as `20260909_123746_canon-je24-a22-n29-cont` on a byte-identical config, pooled with run 1 as the 30-run arm.

**Detect / prevent.** L10's scope now includes every `tools/testbed/**/*.mjs` (CLAUDE.md, TESTBED_LANDMINES L10): run
`preflight.ps1 -RepoOnly` before committing any such script while a batch plays — the same two seconds the scheduler spends
before an estimate. The scheduler's abort was correct behaviour (a failed build must not launch); the missing habit was the
repo-only preflight after adding a script.

## The observer died on its own log line while a heartbeat read the file, and the batch burned 48 runs behind the orphaned game (2026-09-07)

**Symptom.** Run 12 of the 60-run plan (`20260906_001032_canon-je24-n60`) was at 1917 with a healthy clock; its
`run.log` shows the 07:14:20 tick, then nothing but `restored content_load.json + pdx_settings.json` at 07:14:40 — no
`CRASHED`, no verdict, no `meta.json`, exit code 1. The game process (PID 19656, started 05:15) went on running with
no observer. Runs 13–60 then each "finished: failed(1)" nineteen seconds apart (build 9 s, archiver, harvester, observer
exit) and the scheduler wrote `SCHEDULE DONE: 60/60`. Each of those run folders holds one run.log line, the same
`restored …` tidy-up. The only text that said why was in the scheduler WINDOW — a 120×30 console with no scrollback —
and only the last run's remained: the observer's own guard, *Victoria 3 is already running (PID 19656)* (L19's
half-2, working as designed).

**Root cause, in two layers.** (1) `Write-Log` in `run_observer.ps1` is `Add-Content -Path run.log`, called every
20-second tick and on every telemetry `BEGIN`/`MARKET` line, under `$ErrorActionPreference = "Stop"` with no guard.
`Add-Content` opens the file for read+write to seek to its end; while ANY other process holds the file open it throws
**"Stream was not readable"**. The batch heartbeat (`tools/testbed/batch_heartbeat.sh`, run every 25 minutes) reads
the live run's `run.log` with `tail -1` and `grep -c`, and its 07:14 wake began at 07:14:40 — the tick's write. One
throw inside the poll loop, whose body is a `try … finally` with no `catch`, unwound the whole observer; the `finally`
restored the settings files (that last line) and the script exited 1 with the game still up. **Reproduced in 45 s**:
an `Add-Content` loop under `Stop` against Git Bash `tail`/`grep`/`awk` readers on one file failed **1,041 of 2,677
appends**, every failure that exception. Ninety heartbeats over eleven runs, three reads each, against writes every
20 s: the hit was a matter of time. (2) The scheduler had no notion of an INSTANT failure: a run whose observer exits
non-zero within seconds never launched the game, and two of those in a row mean the environment, not the seed — but
`run_schedule.ps1` simply moved on, forty-eight times.

**Fix.** All four harness log writers (`Write-Log` in run_observer, `Log` in run_schedule, archive_autosaves and
harvest_saves) retry `Add-Content` up to eight times with a growing pause and then keep the console line only — **a log
line is never worth the run**. Re-tested under the same hammer: 866 lines, 145 retried, 21 given up, **0 unhandled
exceptions**. The scheduler counts consecutive instant failures (non-zero exit under 90 s after launch) and ABORTS the
schedule at two with an ALERT naming L19/L29, so a future orphan costs two launches, not a run list. ⚠ The abort's
tripwire is parse-checked, not yet proven live: proving it needs a game running beside a throwaway schedule, which
cannot be done while a batch owns the machine — owed at the next idle window (TESTBED_LANDMINES L29).

**Cost.** Run 12 lost (11 usable runs of the first session stand; L17 excludes run 12 and the 48 empty folders);
the plan continued in `20260907_074504_canon-je24-n48-cont` (48 runs, same arm, byte-identical config), the gate
pooled across both sessions (`assess_gdp_gate.mjs --session a,b`). The orphaned game was ended by hand before the
relaunch.

**Prevent.** A harness that supervises a game must not die on anything but the game: every periodic file write in
the poll loop is wrapped, and the loop body itself is the next candidate (the mirror writers hold persistent
StreamWriter handles and were not the culprit — the once-per-tick reopen was). Readers of a live run's files stay
legitimate; the writer tolerates them.

---

## 2026-09-05 — three ledger defects every published batch report carried (found filling canon4v-art3)

**Symptoms.** (1) The row-P "pop-matched" wall-clock table printed `undefined` in its pop-objects column and
"no overlap" in EVERY row while the headline two lines above said 12 bins overlapped. (2) G3's construction ratio was an
em-dash in every report. (3) The world-GDP chart labelled every batch's own arm **"flat 0.65×"** and its reference series
**"×1.5^era"**, and five captions stated numbers from the first fill (2026-08-15): "individual runs range 0.59–1.02×",
"era-0 employment peaks in 1920 and falls … while e4–e5 absorb them", "e0 declines only from the 1920s–30s", "through
1900 the productivity factor is ~1.00 and the workers factor never drops below 1 … 20→37%", "the frontier column sitting
at 3–6y is the overshoot engine". All three shipped in every ledger from flatcost-n1 to ab3-n3.

**Causes.** (1) `fill_build_perf.mjs` passed `report_perf`'s bins (`{bin, vanilla, mod}` in seconds per year)
straight through to a renderer that reads `{b, v, m}` in years per minute. (2) `fill_goals.mjs` read
`C.TRAJ[Y].constr`, a key `fill_consts` never emits; the ratio exists in `report_data.json` and `fill_assemble`
already computed it for the trajectory table. (3) The labels and captions were literals in the shell — the class
`fill_manifest.json` exists to forbid — and none of them was in the staleness list, so the gate passed: its
data check saw digits in the samples column of the broken table, and its staleness check is a list of strings.

**Fixes.** (1) The filler maps the bins onto the renderer's shape, null where a side has no samples. (2) G3 reads the
construction points from `report_data.json`. (3) Four new tokens (`__ARMLABEL__`, `__NBLABEL__`, `__VANLABEL__`,
`__SPREAD__`, in the manifest, so an unfilled one fails the gate) and five captions DERIVED from the consts they sit
beside (employment shape and the t0 note from `EMP`, the decomposition factors and dilution from `PROD_*` and
`EMP`, the frontier-payback classification from `LADDER`, the speed-curve shape from `PERF.byYear`). Also:
`fill_tierchoice` pushes `--baseline` rows before the arm's, and `fill_goals` read `rows[0]` — right only while
no baseline was ever passed; it takes the last row now.

**Rule.** A caption that states a number is derived from the same const the table reads, or it is a token. The gate
catches an unfilled token and a listed string; it cannot catch a plausible literal, so the shell may not hold one.
Earlier published ledgers are not re-filled; their numbers stand, their labels and those five sentences do not.

## 2026-09-05 — the war-gate on_action compared a general's `owner` without an existence guard (948 script errors in one run)

**Symptom.** Run 1 of `20260905_174831_canon4v-hai3-n2` logged 948 lines of `Script system error! Error: Event target link
'owner' returned an invalid object` at six sites of `common/on_actions/zzz_pm_rehaul_wargate.txt` — 158 per site, one site
per war-channel technology — from 1855 to 1932, i.e. every monthly pulse of one country at war for most of a century. Run 2 of
the same batch and all ten earlier runs on the same emitter (canon4v-art3-n5, canon4-je-n5) carry none. The build was clean;
nothing failed; the batch was healthy.

**Cause.** `emit_research_events.mjs` writes, inside `any_scope_front`, two `any_scope_general` tests: `owner = ROOT` and
`NOT = { owner = ROOT }` + `owner = { has_technology_researched = X }`. A general whose `owner` link resolves to nothing —
a formation left by a country that ceased to exist mid-war, on a front that persists — makes both comparisons error rather
than fail, and the engine re-evaluates them every month while the front stands. The effect on the game is small and local:
that country's war-channel bar does not tick for the month; nothing economic is touched. Ten clean runs before it is why it
had never been seen — it needs a defunct owner on a live front.

**Fix.** Both blocks open with `exists = owner` (emitter patched; a saved build of canon4v-hai3 emits twelve guards for
twelve general blocks and passes every check). Not re-run: the batch's readings are unaffected by construction — the gate only
ever sets an expiring variable for the war-channel journal entry.

**Rule.** A scope link into a game object (`owner`, `market`, `capital`, a general's or a front's country) is a trigger that
can be INVALID, not merely false, and an invalid link logs an error on every evaluation. Guard every link an on_action or a
progress bar dereferences with `exists = <link>` before comparing it. The five-minute smoke check reads the run's own error
window by parsed time, and a class that names one of our files is the signal to look for — this one appeared only after 1855.

## 2026-09-04 — the log mirror re-copied the current log on a FALSE rotation (landmine L28)

**Symptom:** `PMR_JE|inception|landing_craft|Russia` 28 times in one second of run 4 of canon4-je-n5, the same 28 for
thirteen other (country, technology, stage) triplets in a three-minute window, and 16× bursts in canon-n7 run 1 — which
read as the journal-entry chain looping and granting research repeatedly.
**Cause:** `Read-Tail` in `run_observer.ps1` treats "`Get-Item` length below my read position" as a rotation. The
directory length NTFS reports for a file another process holds open lags the true size the chunk reader sees through
its handle, so the branch fired with no rotated segment to drain, reset `Pos` to 0 and re-copied the whole current
file — every 250 ms poll until the directory entry caught up (27 seams `recovered 0 chars from []` in eight seconds).
A unique game line (`December 12, 1915: Election…`) in the same second appeared 28 times too, which is what settled
mirror-vs-engine.
**Fix:** on a shrunk length, compare the current file's first-line signature with the remembered one; equal ⇒ stale
length, return without resetting. Parse-checked; `Test-LmL28` fails any session whose mirrors carry such a seam
(proven on canon4-je-n5 and the vanilla n=16 baseline). Readers de-duplicate (`je_tally.mjs`).
**Rule:** a shrink is not a rotation until the file's identity changed; and a count off a mirror is de-duplicated first.

## 2026-09-04 — L28's first detector read a benign rotation as a re-copy; and the converted history files shipped without a BOM

**L28 detector.** The first `Test-LmL28` failed any mirror holding a seam `recovered 0 chars from []`. On the first session
recorded after the observer fix (canon4-art-n2) it still FAILED: a REAL rotation whose rotated segment the tail had already
consumed to its end prints the same seam, then correctly reads the new file from 0 — nothing duplicated. The refined test
looks at what follows the seam: the false rotation re-copies the current file from its start, so THIRTY consecutive lines
after the seam reappear as a run the mirror already holds since the previous seam (one line, or five, matched error.log's
periodic bursts by coincidence and missed the loop, whose first copy had been mirrored in interleaved pieces). Proven:
PASS on canon4-art-n2, FAIL on canon4-je-n5 and on the vanilla n=16 baseline. It also opens the mirror with ReadWrite|Delete sharing — the observer holds a live mirror
open for writing and `File.ReadLines` threw ("detector error") on an in-flight session.
**History BOM.** `emit_secondaries.mjs` re-points the 1836 history files' methods after `convert_history.ps1` writes them
with a BOM — but its reader strips the BOM and its writer did not put it back, so every converted history file shipped
without one and the engine's lexer noted `should be in utf8-bom encoding` per file per run. Fixed (the writer prepends
the BOM); dry run: 0 of 25 files without it.

## 2026-09-04 — a minted technology's modifier block written from a STRING (batch aborted at 8 minutes)

**Symptom.** Five minutes into `20260904_211458_canon4v-art3-n5`, this run's error window held 56 lines of
`[pdx_persistent_reader.cpp:268]: Error: "Unknown modifier type: N …" in file "common/technology/technologies/zzz_pm_rehaul_techs.txt"`
— N from 0 to 13, four times each. The build had passed every lint, the tech-content check and both preflight walks; the
mod loaded; the clock ran.

**Cause.** The four-rung tree tool rewritten that afternoon (`make_tier4_techs.mjs`, §10.72) filled a minted technology's
`mod` field with the mod id string `'pm_tech_rehaul'`. `emit_techs.mjs` treats `mod` as the technology's MODIFIER MAP
and iterates `Object.entries` over it — over a string that yields its characters — so the file carried
`modifier = { 0 = p  1 = m  2 = _ … 13 = l }` under each of the four technologies. Nothing in the build reads the emitted
technology file back for shape: L24 checks brace balance and depth-0 text, both fine here.

**Fix.** `make_tier4_techs.mjs` writes `mod: null` for an addition (it unlocks a building and carries no modifier);
`emit_techs.mjs` now THROWS on a `mod` that is not a plain object and on any entry whose key is not a modifier key with a
numeric value — proven by sabotage (a string `mod` on `spray_finishing` fails the dry run naming it).

**Rule.** A field a generator writes and another consumes with `Object.entries` needs its shape asserted at the consumer:
a string satisfies `t.mod && Object.keys(t.mod).length` and iterates without complaint. The five-minute smoke check —
this run's error window by parsed time, noise classes dropped — is what caught it; the batch cost eight minutes instead
of thirteen hours.

## 2026-09-03 — the crash-resume "abort on the first tick" in `run_observer.ps1` was dead code (a misplaced brace)

**Symptom.** `20260902_223037_ab3-n3` run001 crashed at 1890.3.9, two resumes loaded `autosave.v3` and died
without advancing, the observer quarantined it and stepped back one autosave — and the next attempt's first tick
read **1836.1.12** with no abort. The fresh game played 26 minutes to 1858 inside the same run folder (landmine
L26) before the agent's heartbeat saw the clock go backwards and stopped the batch.

**Cause.** The guard added on 2026-08-31 ("stop the game NOW on a resume whose first tick lands >2 years behind
`$tickAtStart`") was written directly after the CONTINUATION guard's body and before that guard's closing brace,
so it sat INSIDE `if ($ContinueFromSave -and $attempt -eq 1 -and …) { … }`. A crash resume is attempt ≥ 2, so the
enclosing condition was always false and the new guard could never execute. The end-of-attempt ladder (which
does handle a fresh start, by quarantining and stepping back) is only reached when the attempt ENDS — a crash
or the target — which is exactly the case the first-tick guard was written to pre-empt. Its operands were all
correct (`ConvertTo-DateNum` gives 18900225 − 18360112 = 540113 > 20000); the block was simply unreachable.

**Fix.** One brace: close the continuation `if` after its `Start-Sleep`, drop the duplicate `}` after the guard.
Parse-checked with `[System.Management.Automation.Language.Parser]::ParseFile` (0 errors). Applied 00:25 while
`20260903_000418_ab3-n3` was on run 1 — that run had already loaded the old script; runs 2–3 use the fixed one.

**Lesson.** A guard that "was structurally unreachable" was replaced by a guard that was structurally
unreachable in a different way, and both shipped because a guard that never fires looks identical to a guard
that is never needed. The register's rule applies to the harness too: **prove the tripwire trips** — the
2026-08-31 fix was never exercised against a real failed load. Owed: a synthetic test that feeds the observer a
first tick of 1836.1.1 after a `$tickAtStart` of 1890 and asserts the `Stop-Process` path is taken.

## 2026-09-03 — the ledger counted the four-rung book's DISABLED industries as tiered rungs: Britain's shipyards and ports showed up as a growing "e0"

**Symptom.** The user read a steady era-to-era growth of t0 employment for GBR+FRA on the ab3 growth-seeds ledger
while glass t0 had halved and tooling t0 barely moved. The page's British t0 series ran 0.16M (1840) → 0.83M
(1930) → 0.68M (1935); the tier-0 rungs of the ENABLED industries, staffing-weighted, are 0.16M (1900) → 0.09M
(1935). The difference is `building_shipyard` (5,000/level) and `building_port` (1,000/level): 469k and 365k
"e0 people" in Britain at 1935.

**Cause.** On a four-rung book `port`, `shipyard`, `shipyard_steam`, `railway` and `power` carry `disabled: true`
(§10.66/§10.67.5): the industry is handed back to vanilla, but its tiers stay in the config and its rung-0 KEY IS
the vanilla building. Nine ledger scripts built their rung→tier / rung→employment maps by walking
`cfg.industries` without the `disabled` filter — `report_data2.mjs` (the per-country employment-by-tier panel),
`fill_emp.mjs` (the world employment-by-tier table, hence goal G2's "oldest rung still grows"), `fill_indecomp.mjs`,
`tiered_panel.mjs`, `report_data.mjs` (tier stocks / frontier share), `analyse_ai_tier_profit.mjs`,
`analyse_build_allocation.mjs`, `analyse_gdp_gap.mjs`, `peek_run.mjs`. `fill_payback.mjs` and
`analyse_ai_tier_choice.mjs` already filtered, which is why below-best and payback were right while the employment
panels were wrong. The same defect class as emit_research_events dying on a disabled shipyard tier (§10.67.5) —
on the six-rung canon nothing is disabled, so nothing ever showed.

**Fix.** `if (ind.disabled) continue;` as the first statement of every industry loop in those nine scripts
(`peek_run` via a filter on the loop source); node --check on all; the four A/B ledgers (ab1 n=2, ab2 n=2, ab3 n=3,
ab3 growth seeds) regenerated and republished to their URLs; F98 §2 and F99 §1's world rung headcounts corrected
(ab2 seed 1 at 1935: t0 8.2M not 10.7M).

**Lesson.** A config walker that means "our tiered industries" must say so — `cfg.industries.filter(i =>
!i.disabled)` — and the register needs a static detector for the omission (owed: L27, the L25 pattern).

## 2026-09-03 — FIXED the same day: the art academy's research journal entries could never fire (employment source = 0)

`emit_research_events.mjs` builds each rule-A source's script value as `Σ(level × occupancy) × <employment per level>`,
taking the employment from the tier's config `employment`. The art academy carries **no base employment** (its jobs
live in its ownership PMG, kept as a secondary — CLAUDE.md, "art_academy … its tiers carry no base employment"), so
the multiplier is 0, the value is 0 on every level count, and the `>= threshold` trigger is false forever: `film` and
`sound_film` fired 0 of 6 for Britain in the calibration (F101.2) with 21–52-year windows open. Present on the
six-rung canon too (same code). Fix: derive the per-level employment the way `tierEmp()` in `ui/econ.js` does — base
employment plus every secondary PMG's base PM — or, for a tier whose config employment sums to 0, count STAFFED LEVELS
against `people / perLevel` the way the group anchors already do. FIXED 2026-09-03 with the calibration change: the rule-A loop no longer `return`s on a zero-employment predecessor, and
the source loop treats `emp > 0` as the people/levels switch, so the academy's technologies (realism, film, sound_film) get
bars — the emitted count went 40 → 43 technologies. Then (the user: "fix the art academy not being calculated properly") the
per-level employment is DERIVED rather than defaulted: `tierEmp()` takes the config employment, or for a tier whose main
method employs nobody the base (first non-gated) method of each secondary PMG from `ui/vanilla.js` — the academy's
`pm_traditional_patronage` is 1,000 academics + 3,000 clerks + 1,000 laborers = 5,000 per level, so its marks read
5 / 15 / 47 fully staffed levels at 25k / 75k / 235k, and the JE text quotes the real people figure.
⚠ Found on the way: the new multi-line JE description was emitted with REAL newlines inside the yml value (507 malformed
loc lines, the build passing, the game would have shown the first line and logged the rest as garbage) — the loc writer now
escapes `
`. A loc value is one line; the escape is part of the string.

## 2026-09-03 — a patch script's `$$` reached the emitter as `$`, and the loc lost its `$good$` reference

**Symptom:** the consumption-anchor term text read `explosives$: at least 50 a week…` — the leading `$` of the `$explosives$`
loc reference gone, so the game would have printed a bare `explosives$`.
**Cause:** the patch applied its text with `String.prototype.replace(anchor, replacementString)`, and a STRING replacement
interprets `$$` as one literal `$` (beside `$&`, the backtick/quote forms and `$n`). The patch's template literal `$${s.good}$`
therefore landed in the emitter as `${s.good}$`. Every earlier patch survived because `${T}` is not a replace pattern; only `$$` is.
**Fix:** the two lines corrected in place; the fixer used `s.replace(a, () => b)` — a FUNCTION replacement is verbatim.
**Rule:** when a patch script pastes JavaScript that contains `$$`, pass the replacement as a function, never a string.

## 2026-09-03 — FIXED 2026-09-04 (after canon4-je-n5 ended): rescaled secondary methods shipped without loc

**Symptom:** every four-rung run logs ~700–1,000 `Production Method is missing loc key` / `Production Method Group is missing loc
key` lines (canon4-tgate run001 738, ab3 run001 984, canon4-je run001 ~150 in its first five minutes); the pure-vanilla
baseline logs none. The keys are the A/B book's RESCALED secondaries — `pm_vacuum_canning_food_industry_sweetener`,
`pm_tank_production_automotive_industry_transfer_line`, `pmg_synthetic_silk_synthetics_plant_polyamide`, … — the per-building
copies `tools/emit_secondaries.mjs` writes so a rung's secondaries scale with its recipe (§10.68).
**Cause:** the emitter copies the method and the group under a new key and emits no localization for either, so the game
shows the raw key in the building panel. Loud (error.log), cosmetic (no economics touched), and present in every run on
the book since ab1.
**Fix (2026-09-04):** `emit_secondaries.mjs` collects every copied method and group and writes
`localization/<lang>/replace/zzz_pm_rehaul_secondaries_l_<lang>.yml` in all configured languages — each copy's name is a
reference to its vanilla source (`pm_cannery_food_industry:0 "$pm_cannery$"`), so translations flow through; vanilla defines
no `_desc` for these methods or groups, so none is referenced. Dry run: 82 keys × 11 languages, 0 minted keys without a
line, 0 malformed. Held until SCHEDULE DONE (landmine L10).

## 2026-09-03 — FIXED 2026-09-04: marines put two naval technologies on the war channel

**Symptom:** `PMR_JE|inception|power_of_the_purse|East India Company` at 1838.11 of canon4-je-n5 run 1 — a naval-tree
technology (prerequisite `admiralty`, a naval-base method) completing a WAR stage, after the user had ruled no naval entries.
**Cause:** `UNIT_TECHS` is every technology named in `unlocking_technologies` inside `00_land_combat_unit_types.txt`, and
vanilla keeps the three MARINES unit types there (`group = combat_unit_group_marines` — they fight on land): low-tier on
`line_infantry` (era 1, so no entry), mid-tier on `power_of_the_purse`, high-tier on `landing_craft`. The `naval_channel:
false` drop removes only technologies with SHIP modifications (`isFleetTech`), which these lack. The dry-run verification
listed all eight names and I read "in the land file" as "army" without checking what each unlocks.
**Effect on the batch:** two extra 6-tick war entries, granting an era-2 and an era-4 naval technology on an army front
condition; minor-country flavoured (the first firings are the EIC and the Qing). Not stopped; recorded in §10.69 and owed
a line in the session's VERDICT.
**Fix (2026-09-04):** `UNIT_TECHS` now parses each unit-type block and skips `group = combat_unit_group_marines`; the dry run
lists exactly breech_loading_artillery, defense_in_depth, general_staff, mobile_armor, nco_training, trench_works (49
technologies: 43 industry, 6 war). Rule: a unit-type gate is classified by the unit's GROUP, never by which file it sits in.
All five runs of canon4-je-n5 carry the defect; F102 §5 reads the army channel as the other six.

## 2026-09-02 — company `ai_construction_targets` duplicated per rung kept the AI rebuilding rung 0 in company home states

**Symptom.** On the user's own metric — people by rung in the shortlist economies — the rung-0 headcount never
fell in any four-rung arm (flat-cost 0.48M→0.43M over the century, cost ladder 0.48→1.44M) while its share
collapsed only because the sector grew. In the flat-cost run001 save at 1936, 30 of the shortlist's 46 t0
textile levels stood in Ile-de-France and 23 of 54 t0 food levels in Leinster; a third to a half of the standing
t0 buildings had been ESTABLISHED after 1920, 38% of t0 levels were company-held (textile 55%, steel 73%, motor
71%), and 54–100% of t0 buildings recorded a layoff after 1930 — dying and rebuilt at once (FINDINGS F97 §4).

**Root cause.** The company chain extension (2026-08-23) duplicated every `ai_construction_targets` entry per
tier. The engine's own comment (`00_ai.txt`): the AI is much more likely to select the building type and the
state that fulfil these targets "for the next company it's planning to form", ×5 on the type and ×20/×50 on
the state. Ile-de-France is Maison Worth's target state for `building_textile_mill`, Leinster is Guinness's
for `building_food_industry` — both rung-0 KEYS, and after duplication both companies carried a standing target
of `level = 5` of the rung-0 building beside the newer rungs. Not an engine mandate like the port wave (F66):
script we wrote.

**Fix (`tools/emit_companies.mjs`).** Nothing deleted. Each duplicated entry below the top rung carries
`owner = { NOT = { has_technology_researched = <next rung's technology> } }` inside its `state_trigger`
(created if the entry had none). A country that cannot yet build rung k+1 sees exactly vanilla's target on
rung k; once it can, the target moves to k+1, whose entry is already in the list. Formation (`possible`,
OR-wrapped over the chain), regional HQs, prosperity and the established-company multipliers run on
`building_types` and are untouched. The summary line now reports the gated count (310 on the four-rung book).
⚠ Bounded downside: if the engine consults `state_trigger` only when picking the state, the ×5 type weight
still leaks to old rungs and behaviour is today's, not worse. Whether the clause is honoured is one of the
pre-registered unknowns of the ab-ladder batch.

**Lesson.** A vanilla block that names ONE building per industry encodes "the industry"; duplicating it per rung
encodes "every rung, forever". Every per-rung expansion of a vanilla list needs the question "which rung did
vanilla MEAN?", and for a construction target the answer is the best one the country can build.

**Outcome (same day).** The gate ran once (20260902_095339 run001, ab1, n=1): shortlist companies 17 against 26 in
vanilla and 26 in the equally small 1.92-ladder arm, NET/BEL/PRU with no company where both references had them,
regional HQs 20 against 74 — and the rung-0 headcount it was meant to cut rose 0.73M→1.17M. Not separable from the
half-sized economy at n=1, but the 1.92 arm is the size control and kept its companies. **Default OFF** now
(`company_target_gate: true` opts in); the relaunch `ab_ladder_n3x2b` runs without it. The suspicion for the
mechanism: the AI may treat a company's target list as a conjunction, and an entry whose state_trigger is false
everywhere makes the company unplannable — the opposite of what the clause intended.

## 2026-09-01 — two ledger fill scripts read a HARDCODED session and ignored `--mod` (3rd and 4th of the same defect)

`fill_emp.mjs` and `fill_research.mjs` both opened with
`const RUNS = [1,2,3,4,5,6].map(i => '20260818_221216_canon-n7/run00${i}_canonfull')`
while accepting every other flag. Filling a ledger for ANY other batch therefore reported **canon-n7's**
employment-by-rung table and its technologies-held / journal-entry tables **under the new batch's title**,
with nothing failing: the numbers are plausible, the tables render, the report passes `fill_verify`.

Caught by noticing `fill_emp` print employment figures **identical** to a different arm's — implausible
across different worlds — not by any check.

⚠⚠ **CONSEQUENCE: the published flat-cost n=7 ledger's employment and research sections are canon-n7's.**
Every other section of that report reads its own data. It needs re-filling and republishing.

**This is the THIRD and FOURTH instance of one defect.** `fill_consts.mjs` and `fill_payback.mjs` had the
same shape and were each fixed alone, when the defect was found, without sweeping the rest of the family.
⇒ **RULE: when a tool is parameterised, sweep EVERY sibling for the hardcoded value in the same pass** —
one grep over the family (`grep -oE "20[0-9]{6}_[0-9]{6}_[a-z0-9-]+" fill_*.mjs report_*.mjs` beside a
`grep -c '\-\-mod'`) finds them all in seconds and is what should have run the first time.

**Fix:** both now derive their run list from `--mod` and **throw** without it, rather than defaulting.
A default that is a previous batch is worse than an error, because it produces a believable report.
`fill_consts`, `report_data` and `report_data2` keep the stamp only as a default they actually override.

**A companion change to `fill_verify.mjs`:** its staleness gate is a substring test over the visible
document, so a batch report that *deliberately names* another session — as the incidents section above
must, to report this very bug — tripped it. Rather than weaken the gate, a deliberate cross-batch
reference is now marked `<code class="xref">…</code>` and exempted, with every exemption **printed by
name** on each run. The exemption cannot fire by accident: prose left behind in the template shell never
wears the class. Proven both ways — the marked reference passes, an injected unmarked `flatcost-n1`
still fails the gate.

## 2026-08-31 — a resume that silently restarted from 1836 PLAYED THE CENTURY AGAIN, and was recorded as a clean run

**Found** while investigating why run004 of `20260830_191950_tier4-vanilla-ladder-n4` took **267.3
min** against 135.1 / 145.5 / 145.7 for its three siblings. The answer is the whole bug: it played
1836→1936 **twice**.

### What happened

CTD at **1931.1.13**, five in-game years from the finish. The resume ladder then failed on every
candidate — attempts 2 and 3 crashed instantly on `autosave.v3` (quarantined), attempt 4 stepped back
to `autosave_1.v3`, **that load failed too, and `-handsoff` began a fresh 1836 game**. Attempt 4 ran
that fresh campaign 32 minutes to 1864.9.14 and crashed; attempt 5 then continued *it*
(`-continuelastsave` takes the newest save on the machine, which was attempt 4's 1864 autosave) and
carried it to 1936.1.1. `meta.json`: `reached_ingame_date 1936.1.1`, `self_quit true`,
`abandoned_reason ""`. A perfect-looking run.

### Root cause — TWO halves, and the second is the dangerous one

`run_observer.ps1` has a resume-landing guard that detects exactly this (`$wanted - $landed -gt
20000` ⇒ the load failed and a fresh game started ⇒ quarantine and step back). It was written for
this failure and it is correct. But:

1. **It only runs when the attempt ENDS.** Attempt 4 burned 32 minutes before the harness could look.
2. **⭐ It sits AFTER `if ($reached -or $timedOut) { break }`, so on a SUCCESSFUL attempt it is
   structurally unreachable.** Attempt 5's fresh campaign reached the target, `break` fired, and the
   guard was never consulted. **The guard that exists to prevent a spliced timeline cannot run in the
   one case where the splice survives into the results.**

The `-ContinueFromSave` path already had a first-tick abort for the identical condition (line ~843).
The crash-resume path never got one.

### The fix

A first-tick abort for the resume path, mirroring the continuation one: as soon as `$firstTick` is
known, if it is more than 2 in-game years behind the run's high-water mark, kill the game. The
attempt can then never reach the target, so control **always** falls through to the existing ladder,
which does its quarantine/step-back bookkeeping unchanged.

⚠ It deliberately does **not** set `$timedOut`/`$abandoned` — those would `break` out of the very
ladder that must run. It reuses the existing `> 20000` threshold rather than inventing a constant.

Verified against this run's own dates: trips on 1931.1.13→1836.1.1 and 1931.1.13→1864.9.14, does not
trip on a legitimate 1931.1.13→1931.1.1 or →1929.6.1 resume (yearly autosaves are ≤1y back).

### And the artifact-side check, because a generator fix is no evidence about data already on disk

Landmine **L26**, AUTO, post-run (`preflight.ps1 -Session <dir>`): any backward in-game date jump
across a run's summary series. It separates two shapes, because they are different defects —
**> 2y = a second campaign (FAIL)**; **≤ 2y = the archiver read several slots of the rotation ring in
one pass, so `autosave_1.v3` (the OLDER save) sorts after `autosave.v3` by filename (WARN, one
campaign, a few summaries out of order)**.

**Swept over all 74 sessions holding summaries: 5 hits.**

| session | shape | counted? |
|---|---|---|
| `20260814_122820_costbook-ab-n2` run001 | 99y — second campaign | no — `usableRuns()` keeps none of that session |
| `20260818_221216_canon-n7` run007 | 38y — second campaign | **no** — L17 already drops run007; the six-rung baseline is n=6 and clean |
| `20260817_225120_port-ramp-monthly-n3` | 0.01–0.89y — ring order | counted, negligible (one month) |
| `20260816_110325_ports-cond-n1` run002 | 1y ×4 — ring order | lib_runs refuses that session (two arms) |
| `20260830_191950_tier4-vanilla-ladder-n4` run004 | **94y — second campaign** | **yes, the only one** |

So exactly one published `n` contains a doubled campaign, and its effect was **measured, not
assumed**: run004's below-best share reads **38.14%** against 36.84 / 37.77 / 38.38 for its siblings,
and the adoption-lag distribution over all four matches run 1 alone. The batch's numbers stand.

### ⚠ It also REFUTES the standing explanation for an unloadable newest save

MODDING_NOTES records the leading hypothesis as *a CTD landing mid-autosave-write, leaving a
truncated `.v3` that exists, is newest, and fails to load* — and the quarantine machinery was built
partly to test it by keeping the file and recording sizes. **This is the first quarantine with a
size record, and it points the other way**: the bad `autosave.v3` is **43 302 141 B — the LARGEST of
the four**, against `autosave_1` 42 946 448, `autosave_2` 42 452 117, `autosave_3` 42 475 142. Not
truncated. What makes a late-1931 gamestate unloadable is unidentified, and `autosave_1` — a
complete, ordinary-sized save — failed to load as well.

### The lesson worth keeping

**A guard placed after an early-exit is not a guard.** The condition `if ($reached) { break }` reads
as "we are done, nothing more to check", and it silently made a correctness check conditional on the
run having failed — i.e. it ran in every case except the one that mattered. When adding a validity
check to a loop, check where the loop can leave from, not only where the check sits.

## 2026-08-31 — a `vanilla_pm_aliases` rung: the converter places the building, the tech grant never hears about it, and L14 shares the blind spot

**Found by the 5-minute smoke check** on `20260831_113919_tier4-flatcost-aiv26-n2`: ten
`create_building effect [ … must have invented … Mechanical Tools ]` lines in the run's own error
window, from ten countries — Two Sicilies, the Ottoman Empire, Chile, Brazil, Khalsa Raj and five
more. Each silently loses its starting tooling workshop.

### The mechanism

The four-rung tooling ladder has **four rungs and three vanilla production methods**, so one method
is absorbed into a neighbour as an alias:

| rung | `vanilla_pm` | gate | `vanilla_pm_aliases` |
|---|---|---|---|
| t0 | `pm_crude_tools` | `manufacturies` | — |
| **t1** | **`pm_steel`** | **`mechanical_tools`** | **`pm_pig_iron`** |
| t2 | `pm_rubber_grips` | `vulcanization` | — |
| t3 | *(invented)* | `cemented_carbide` | — |

`pm_pig_iron`'s own vanilla gate is **`steelworking`**, and in vanilla these ten countries hold it
and run pig iron in 1836. Our converter maps them through the **alias** onto t1 — a building gated
on `mechanical_tools`, which they do not hold. The engine drops the block.

**`emit_techs.mjs`'s 1836 grant never reads `vanilla_pm_aliases`.** The grant rule is *"every
production method vanilla runs in 1836 stays, and the country running it holds the technology"* — it
walks each tier's `vanilla_pm`, so it grants `mechanical_tools` to countries running `pm_steel` and
never learns that a `pm_pig_iron` country has also been placed on that rung. Census of the whole
tools directory: `vanilla_pm_aliases` is read by `history_lib.ps1` (which *places* the building),
`lib_vanilla_ladder.mjs` and `lint_start_conversion.mjs` — **and by nothing that grants or verifies a
technology**.

### ⚠ AND L14 CANNOT SEE IT, BECAUSE IT HAS THE SAME BLIND SPOT

`verify_start_techs.mjs:274` reads

```js
if (t.model_only || !t.vanilla_pm) continue;
rows.push({ …, vanillaNeeds: [...new Set([...bg, ...(vpm[t.vanilla_pm] || [])])],
              weNeed: t.tech ? [t.tech] : [] });
```

For tooling t1 it therefore asks *"what does vanilla need to run `pm_steel`?"* (`mechanical_tools`)
against *"what do we need?"* (`mechanical_tools`) — identical, no gap. The comparison that would
fail — vanilla needs `steelworking` for `pm_pig_iron`, we demand `mechanical_tools` — is never
constructed, because the alias is not in the row set. **The detector passes, and the mod ships ten
dropped buildings.** This is the second time in two days that a guardrail missed the case it exists
for by reading a narrower key than the code it guards (cf. the L13 entry of 2026-08-31, whose
COVERAGE check was per-industry where the property is per-PMG).

### Blast radius

**INHERITED, not new.** The n=4 baseline `20260830_191950_tier4-vanilla-ladder-n4` carries the
identical 10 lines, so the two arms are affected equally and their comparison is unaffected — which
is why the running batch was **not** stopped. It arrived with the vanilla-ladder rebuild, which is
what introduced aliases in the first place (they exist so a dropped rung's vanilla method still has
somewhere to land). Ten buildings across ten countries of the middle starting-tech tiers is small in world terms, but it is a
silent divergence from the 1836 start the mod's premise says should match vanilla.

### The fix owed (NOT yet applied — the batch is running and the build path must not move mid-batch)

1. **`emit_techs.mjs`**: walk `[t.vanilla_pm, ...(t.vanilla_pm_aliases || [])]` when deciding who
   gets a rung's technology, so a country placed via an alias is granted the rung's gate.
2. **`verify_start_techs.mjs`**: build `vannillaNeeds` from the union over the alias set, so the
   `pm_pig_iron`-needs-`steelworking` / we-demand-`mechanical_tools` mismatch becomes a row and the
   detector fails. Then prove it by re-running against this book, which must report exactly these
   ten countries.
3. Only then rebuild. ⚠ Do not edit either file while a batch is running — `run_schedule.ps1`
   rebuilds before every run, so the arms would stop being comparable mid-session.

### The lesson

**When one key is widened, every consumer of that key is a candidate for the same widening.** The
alias was added for the converter and tested on the converter. Nothing swept for who else keys on
`vanilla_pm`, and two of the three who do are the technology grant and the check that guards it.
A one-line census — `grep -rl vanilla_pm tools/` — would have listed them all.

### 2026-08-31 — the same defect, THREE times over, and the root cause was an allow-list

*(supersedes the "fix owed" section of the entry above — user-ruled the ten dropped buildings
unacceptable; the batch was stopped at ~1842 and redone.)*

Chasing the ten dropped tooling workshops found **three** independent defects, and the one that
actually silenced the alarm was neither of the two first suspected.

**1. `emit_techs.mjs` read `vanilla_pm` only** — the alias blind spot described above. Real, but on
its own it would still have been *reported* by a working detector.

**2. `verify_start_techs.mjs` hardcoded `config/mod_config.json`.** Line 269 built the "what do WE
demand for this rung" table from the canonical six-rung book **no matter which config was being
built**. For every alternate-config build — tier4, solver2, the vanilla stub — L14 compared the
emitted mod's 1836 start against a ladder that was not in it. Every other tool in the pipeline
honours `MOD_CONFIG`; this one silently did not. Now honours `MOD_CONFIG` and `--config`.

**3. ⭐ THE ONE THAT MATTERED — an unconditional allow-list.**
```js
const NAMED = new Set(['central_archives', 'mechanical_tools', 'intensive_agriculture']);
…
const missing = [...reqs].filter(r => !rec.set.has(r) && !NAMED.has(r)).sort();
```
It suppressed those three technologies **as a requirement, for every country**. Its premise — *"the
1836 grant names them, so a gap is never real"* — holds only while the grant names them to every
starting-tech tier that can own such a building. The four-rung book broke it: the grant names `mechanical_tools`
to starting-tech tiers 1–2, while the tooling t1 rung lands in **starting-tech tier-3 and tier-4** countries' hands through the
alias mapping. So the detector was told, in advance and unconditionally, to ignore the exact
technology that was about to fail.

⇒ **It was also redundant.** `startSets()` already expands the grant per country, so a country that
genuinely was granted the technology has it in `rec.set` and raises no gap. An allow-list layered on
a correct per-country set can only ever hide a true failure; anything genuinely inherited from
vanilla is absorbed by `--vs-vanilla`, which exists for that. `NAMED` is now empty, with a comment
saying not to repopulate it.

**And the grant carried the mirror image of the same mistake:** `if (VAN_STARTING_NAMED.has(t.tech))
continue;` skipped any technology vanilla names *anywhere*, where the right test is whether vanilla
names it **to that starting-tech tier** (`vTier[st].has(t.tech)`). One allow-list on the granting side, one on the
checking side, agreeing with each other and both wrong.

⚠ **A subtlety that would have produced a half-fix.** Widening to aliases must ask the question
**per method**, not over the union of their gates. The union asks *"could a vanilla country of this
tier run BOTH `pm_steel` and `pm_pig_iron`"* — which starting-tech tier 3 cannot — so it would have withheld the
grant from precisely the countries needing it. The right question is *"could this tier run ANY
method that lands on this rung?"*

### Proof, both directions

- Detector before the grant fix, on the honest (tier4 mod, tier4 config) pair: **exactly the ten
  countries the engine reported** — BRZ, CHI, CHL, PAN, RUS, SIC, TUR on `mechanical_tools`, plus
  the three vanilla-inherited `fractional_distillation` rows.
- After: those seven are gone, three inherited rows remain, `--vs-vanilla` PASSES, `--diff-vanilla`
  reports **0 rungs newly gated** and no country losing a technology.
- The canonical six-rung book still builds green with `NAMED` emptied.

### What the baseline lost, for the record

The n=4 baseline `20260830_191950` shipped without this fix, so it was missing **10
`create_building` blocks = 23 ownership levels** of `building_tooling_workshop_steel` at 1836:
**RUS 11 · CHI 4 · SIC 3 · TUR 2 · CHL 1 · BRZ 1 · PAN 1**. Any comparison against it must carry
that: the corrected arm starts with more industry, concentrated in Russia, and the difference
favours the new arm.

### The lesson

**An allow-list is a standing instruction to ignore evidence, and it does not expire when the
premise behind it does.** Both of these were written when the grant genuinely covered the case, and
both kept firing for months after the ladder moved out from under them. If a check must exempt
something, derive the exemption from the same data the check reads (here: "is it in this country's
own start set?") so it cannot outlive its reason.

## 2026-08-30 — TWO added technologies are never researched by anyone, so four frontier rungs are dead content

⚠⚠ **THIS ENTRY REPLACES A WRONG FIRST VERSION WRITTEN THE SAME DAY**, which claimed seven rungs were
"gated on technologies dated after the game ends". That mechanism is FALSE and the correction matters
more than the finding: **a technology's `year`/`onset` is a NARRATIVE annotation, not a gate.** The
mechanical gate is the technology's ERA plus its prerequisites, so a 1938-onset technology is perfectly
researchable before 1936 by a country that is ahead. The data said so plainly and the first version
read past it — `glass` (onset 1938) built **184 levels**, and `fertilizer` (onset 1937) is alive while
`synthetics`, which shares the very same technology `catalytic_synthesis`, is not.

**The real finding**, measured at n=3 over session `20260829_212316`, counting countries holding each
technology at 1936:

| technology | run1 | run2 | run3 | gates |
|---|---|---|---|---|
| `automatic_weapons_manufacture` | **0** | **0** | **0** | arms, artillery, munition t3 |
| `cyclonite_process` | **0** | **0** | **0** | explosives t3 |
| `catalytic_synthesis` | 2 | 2 | 1 | fertilizer t3 (alive), synthetics t3 (never built) |
| `glass_fibre` | 0 | 6 | 2 | glass t3 |
| `transfer_machining` | 2 | 5 | 5 | tooling, automotive t3 |
| `continuous_web_processing` | 0 | 2 | 5 | textile, paper t3 |

**Two of the nine technologies added by `make_tier4_techs.mjs` are researched by NOBODY, in any run.**
That makes four frontier rungs — arms, artillery, munition, explosives — dead content: they exist in
the files, pass every linter, and can never be constructed. 13 of the 18 t3 rungs are alive; 5 are
never born, and `synthetics` is the fifth for a different reason (its technology IS held by 1–2
countries and nobody builds the building — an economic failure, not a gating one).

**Why those two.** Not the era (`catalytic_synthesis` is era 5 too and gets researched). The
distinguishing features are that `automatic_weapons_manufacture` is the only one in the MILITARY tree,
and `cyclonite_process` sits behind two prerequisites (`nitrogen_fixation` + `plastics`). With
`tech_ai_weight_mult` at the ruled 1/1/1, nothing steers the AI toward either. **Not established** —
it is a hypothesis with n=3 behind the observation and nothing behind the cause.

**Fix owed** (deferred: the batch froze the config hash): re-peg those four rungs onto technologies the
AI demonstrably researches, or make the two reachable. And add the validator that would have caught it
— **FAIL when a technology gating a tier is held by zero countries at the campaign end**, which is a
post-run check rather than a build-time one, so it belongs beside the ledger, not in `preflight`.
**Validator built 2026-10-28:** `tools/testbed/ledger/dead_gates.mjs --arm <group>` FAILs on a gate held by no country in ANY run of
the arm (a t3 gate absent from single runs is expected, CLAUDE.md §2.2); PASS on the 1.0 canon's 16 runs, FAIL with one gate renamed.

**Lesson (unchanged, and the reason the wrong version still found something real).** `payback`,
`illogicality`, `below-best` and every macro bound are computed over buildings that EXIST. None can
report a rung nothing ever built — it contributes to no numerator and no denominator and reads as a
design outcome. **A rung at zero in every arm including the control is evidence about the RULES, not
about the economy.** Second lesson, from the wrong version: **when a script prints a FILTERED list,
label the filter in the output.** The first version read a list of zero-level rungs as though it were
the full set, and reported "all 18 frontier rungs are at zero" when 6 of 18 were alive at the time.

## 2026-08-30 — a new technology pegged behind `stormtroopers`, which ~2.7 countries per century ever research

**Found by:** the user asking whether an obvious tech bug was stopping some technologies being
researched. It was.

`make_tier4_techs.mjs` gives `automatic_weapons_manufacture` (which gates the FRONTIER rung of
**three** industries — arms, artillery, munition) the prerequisites `stormtroopers` +
`automatic_machine_guns`. Countries holding each at 1936:

| prerequisite | our mod (n=3) | pure vanilla (n=6) |
|---|---|---|
| `automatic_machine_guns` | 64-72 | mean 49.2 |
| **`stormtroopers`** | **1 / 6 / 0** | **0,6,1,5,4,0 - mean 2.7** |

**`stormtroopers` is a dead end in the BASE GAME** — about 2.7 countries per century reach it. A
technology chained behind it is unreachable in practice, and `automatic_weapons_manufacture` was
held by **zero countries in all three runs**, making three frontier rungs dead content.

The same shape, milder, explains the rest: `cyclonite_process` and `catalytic_synthesis` share
identical era, category, prerequisites and ai_weight, and both sit behind `nitrogen_fixation`
(27-32 countries) - they land on 0 and 1-2 respectively, i.e. both are marginal and the difference
between them is noise, not design. `glass_fibre` sits behind `automatic_bottle_blowers` (32-41)
and lands on 0/6/2.

⭐ **THE RULE: a new technology's reachability is bounded by its RAREST prerequisite, not its own
era or cost.** Pegging is usually argued from DATES (the 15-year rule) and from tree plausibility;
neither notices that the peg target is a technology nobody researches.

**Fix owed:** drop `stormtroopers` from `automatic_weapons_manufacture` (leaving
`automatic_machine_guns`, ~50-70 countries), and add a validator — **FAIL, or at least WARN, when a
new technology's prerequisite is held by fewer than N countries in the vanilla baseline.** The
baseline needed for that check already exists and is committed
(`20260821_131149_vanilla-baseline-n16`), so the rate is measurable at authoring time rather than
after a 7-hour batch.
⚠ Note `plastics` runs 105-128 in our mod against vanilla's 33.7 — the research JEs working on the
production tree. So a vanilla holding rate is a LOWER bound for a production technology, and roughly
unchanged for a military one; do not apply one threshold to both trees without checking.

## 2026-08-30 — FOUR vanilla technologies left gating NOTHING by the four-rung re-peg (UNACCEPTABLE)

**User-ruled 2026-08-30, on spotting it in the tech tree:** *"this is absolutely unacceptable ...
There is usually no reason to strip vanilla effects from vanilla techs."*

**Measured on the shipped tier4 build.** Of 57 vanilla PRODUCTION technologies, **4 gate nothing
reachable**:

| technology | vanilla PMs it gates | industry | what gates that industry now |
|---|---|---|---|
| `bessemer_process` (era 2, 1856) | `pm_bessemer_process` | steel | t1 `open_hearth_process` (1867) |
| `lathe` (era 1, 1800) | `pm_lathe`, `pm_leaded_glass`, `pm_dye_workshops` | tooling/glass/synthetics | t1 `steel_railway_cars` |
| `crystal_glass` | `pm_crystal_glass` | glass | t2 `plastics` |
| `baking_powder` | `pm_baking_powder` | food | t1 `pasteurization` |

⚠ A first scan said EIGHT. `enclosure`, `shaft_mining`, `prospecting` and `rubber_mastication` are
FINE — they gate BUILDINGS (farms, mines, plantations) and decrees, which an ad-hoc
`unlocking_technologies` regex over building bodies missed and `audit_tech_content.mjs` finds
correctly. **Use the audit tool; do not re-derive its job with a regex.**

**Mechanism.** The PMs are still DEFINED in our emitted `01_industry.txt` (we copy the file
verbatim apart from the gate remap), but no shipped building carries the PMG that holds them — our
tier split gives each tier building its own single main PM. So the technology unlocks a method that
exists and is on nothing.

**Root cause is STRUCTURAL, not only a pegging slip.** Cutting six rungs to four means fewer gates
are needed than vanilla has technologies for that chain. Vanilla's steel mill has methods behind
BOTH `bessemer_process` (1856) and `open_hearth_process` (1867); with four steel rungs,
`make_tier4_techs.mjs` chose one by 15-year date proximity and **never checked whether the
technology it displaced would be left empty.** Bessemer is the EARLIER and arguably more apt gate
for steel t1.

**This contradicts a rule already in CLAUDE.md** — *"THERE ARE NO CONTENTLESS VANILLA TECHNOLOGIES"*
— which was written about not DELETING them. The four-rung re-peg empties them without deleting
them, which the rule did not anticipate and which is worse: the technology still costs research and
still appears in the tree, and now buys nothing.

**Fix owed** (deferred: a run is in flight): in `make_tier4_techs.mjs`,
1. **prefer the technology that already gates the tier's own `vanilla_pm`** — that is the
   zero-strip choice and needs no 15-year argument;
2. where a rung genuinely cannot use it, keep the displaced technology non-empty — either attach the
   orphaned vanilla PM to the tier building's PMG as a secondary, or re-point an adjacent rung onto it;
3. **VALIDATOR: FAIL when any vanilla technology that gated a PM in the chain we replaced ends up
   gating nothing reachable in the emitted mod.** `/tmp/orphan.mjs` in this session is the working
   prototype: parse shipped buildings (mod files replacing vanilla by filename) -> PMGs -> PMs, and
   check every vanilla technology against that reachable set.

## 2026-08-30 — THE VANILLA-LADDER REBUILD: tiers are vanilla production methods again

**User-ruled**, after the orphaned-technology finding: *"the new 4 tiers should be based, in
references and, if that doesn't create a narrative crime, in names, to the original vanilla PMs …
Going original 4 PMs -> 6 tiers -> 4 tiers is going backwards and creating avoidable problems."*

**The diagnosis was exactly right.** Vanilla's main ladders hold **3-4 methods**; the canonical
six-rung book stretched them to 5-6 by INVENTION; the four-rung cut then ran a date-proximity DP over
*those six* and landed on a set matching neither vanilla's methods nor its gates. Two whole defect
classes came out of that one step — four vanilla technologies gating nothing, and one technology
gating two rungs of one industry.

**The rebuild.** A rung IS a vanilla production method, taken from the anchor building's `pmg_base_*`
group in vanilla order, sourced from the canonical tier that already carries it (all 53 exist), and
**taking the technology vanilla gates that method with**. An ungated method (pm_bakery, pm_muskets)
falls back to the vanilla BUILDING's gate. Invention happens only where vanilla is short, pegged to a
FREE vanilla technology before minting.

| | before | after |
|---|---|---|
| tier buildings | 66 | **62** |
| new technologies minted | 9 | **3** |
| technologies gating one of our tiers | 25 | **48** |
| orphaned technologies | 4 | **0** |
| one technology gating two rungs | 1 (food/conveyors) | **0** |

**Nine industries are now 1:1 with vanilla** — textile, glass, tooling, steel, explosives, arms,
artillery, art_academy, automotive — with zero invention and zero drops. `bessemer_process`,
`crystal_glass`, `lathe` and `baking_powder` all gate a rung naturally, and
`automatic_weapons_manufacture` — the technology pegged behind `stormtroopers`, which ~2.7 countries
per century research — **is not needed at all**, so that defect disappears with the design rather
than being patched.

**Power** goes back to vanilla shape (switchable methods) with `pm_early_power_plant` removed via a
NEW emission path: `pmg_drop_methods` in the config makes build.ps1 own the vanilla PMG file and
re-emit it without that method. There is no additive way to take a method off a vanilla group.

**Enforcement**: `tools/lint_tech_content.mjs`, wired into build.ps1 beside the solvency linter,
reads the EMITTED mod and fails on either hard rule. It reads the artifact, not the config, because a
method can stop being reachable through a BUILDING or a PMG change the tech tool never sees.

**Three fixes to guards whose premises the rebuild removed:**
- `emit_techs` threw on an EMPTY 1836 grant. That grant existed to hand back technologies our
  re-pegging had moved; with vanilla gates nothing needs handing back, so empty is now correct.
- The 15-year peg rule now judges only INVENTED rungs. A rung taking its own method's gate cannot be
  mispegged — that IS the right technology, and vanilla dates many at invention (camera 1839 for an
  1885 rung).
- `smokeless_powder` moved to the production tree: munition's other gates are production, and the
  engine refuses a cross-category prerequisite.

⚠ **Two things I got wrong while doing this, both from the same cause** — banding vanilla methods by
their ONSET year rather than vanilla's ERA field. It reported 13 of 18 ladders in conflict (the true figure is 5) and
made paper look date-inverted when our own `tech_year`s were already ordered. **Vanilla dates at
invention; use the era field for progression questions and `tech_year` for calendar ones.**

## 2026-08-29 — ai_value keyed on the RUNG INDEX instead of the TIER (four-rung arm)

**Symptom:** none. The build passed every linter, preflight twice, and played a clean 100-year
campaign. The defect was found only by reading the emitted numbers *by tier* rather than by rung,
in answer to a direct question about what ai_values the four tiers carry.

**The bug.** `tools/make_tier4_config.mjs` line 209 set
`t.ai_value = 750 * AI_LADDER ** steps`, where `steps = j - kept[0].era` is the rung index
*relative to that industry's own first rung*. That anchor is correct for `output_qty` (a tier's
absolute output is a design output; the ladder is what carries meaning) and it is what the line
above it does NOT do for `building_cost`, which already used the absolute tier `j`.

**Why it matters.** `ai_value` is the AI's construction desire, and a building competes against
*every other industry's* buildings, not only against its own ladder. Keying it on the rung index
made it a function of when an industry's ladder happens to start:

| tier | ai_value(s) present | spread |
|---|---|---|
| 0 | 750 | — |
| 1 | 750, 1998 | 2.66× |
| 2 | **750, 1998, 5321** | **7.1×** |
| 3 | 1998, 5321, 14172 | 7.1× |

The canonical book is strictly tier-keyed (one value per tier, no exceptions). The four industries
whose ladders start late — **automotive and power (first rung t2, 7.1× too low), synthetics and
electrics (first rung t1, 2.66× too low)** — are precisely the new economy, and they were handed a
malus nobody designed. In the run they came back at **0.14× / 0.34× / 0.06× / 0.54×** of the
canonical arm's workers, against 0.38–1.27× for the industries starting at t0.

**Fix.** `t.ai_value = Math.round(750 * Math.pow(AI_LADDER, j))` — the absolute tier, with a comment
saying why and naming the three different anchors in that loop (cost: tier; ai_value: tier;
output_qty: rung, deliberately). The shipped `config/mod_config.tier4.json` and the pass-through
copy in `config/era_inverse.tier4.json` were corrected in place (10 tiers), which is exact because
`ai_value` never enters the solve — `era_inverse.mjs` only copies it into its artifact.

**Lesson.** A per-rung ladder and a per-tier ladder look identical on any industry that starts at
rung 0, which is most of them — so the defect is invisible in a spot check and invisible in every
aggregate. **Read a per-tier quantity grouped by the axis it is SUPPOSED to be constant on**, and
assert the invariant: one `ai_value` per tier is now checkable in one line.

## 2026-08-29 — `make_tier4_techs.mjs` has NO ladder-era alignment step (latent, not yet harmful) — archived

Moved verbatim to `BUGS_AND_FIXES_ARCHIVE.md` (2026-10-24): moot since the vanilla-ladder rebuild and the tier rule.

## A builder's own diagnostic note written INTO the mod, breaking two building files (2026-08-19)

**Symptom.** None from any guard. The build succeeded, `lint.sh`, `lint_solvency.mjs` and
`Invoke-ModChecks` all passed, `preflight.ps1` passed, the mod loaded, the `PM_TECH_REHAUL: init OK`
marker was written and the clock advanced. The only trace was 96 lines of
`gamedatabase.h:378 Duplicated key note: will not be created from file: common/buildings/06_urban_center.txt:165`
in `error.log` — a file expected to carry vanilla's own noise — found at the five-minute smoke check of
a batch that was then stopped and relaunched.

**Root cause.** `Set-BuildingAiValue` (tools/build.ps1) **returns the lines of a building block**, and
reported its "won't override a complex `ai_value` block" note with `Write-Output`. In PowerShell a bare
`Write-Output` inside a function **joins that function's return value**, so the note became line 0 of the
returned array and was written into the emitted file:

```
note: building_power_plant = { has a complex ai_value block - not overriding
building_power_plant = {
```

The note text contains `<key> = {`, an **unbalanced opening brace**, so the parser opened a bogus block,
nested the real definition inside it, and left the file at depth 1 — shifting every subsequent block a
level. Seven such lines, one per cloned tier with a complex vanilla block (3 power + 4 railway).

**Why it had never fired.** The refusal path is correct and deliberate — mangling railway's 164-line
Trans-Siberian / Shinkansen / Trans-Continental `ai_value` block would be far worse than skipping it. But
`Set-BuildingAiValue` is only *called* on a cloned tier when that tier carries an `ai_value` in the config,
and until the ai_value ladder (500 x (tier+1) on all 105 tiers) **no power or railway tier ever did**. The
F66 port probe did set ai_values on cloned tiers, but ports carry no complex block, so it took the scalar
path and the note never printed. ⇒ **A branch that has never executed is not known to work** — the same
holds for any `else` in a generator that only a new config shape can reach.

**Fix.** `Write-Output` → `Write-Warning`. A function that returns content must never report through the
success stream; the note is *more* visible on the warning stream, which is what a silent skip deserves.

**Prevention.** Landmine **L24**, `Test-LmL24` in `tools/preflight.ps1`, artifact-side so it runs on every
build: every emitted `common/**/*.txt` must be brace-balanced and hold nothing but script at depth 0.
Deliberately not a grep for `note:` or for `Write-Output` — the class is *a generator leaking its own
output into its output*, and the next one will use different words. Zero false positives over all 36
emitted files of two builds; proven to exit 1 with the original line re-injected.
---

## 2026-08-17 — `ROOT` is not valid in a `scripted_progress_bar`, and it cost 18,720 error lines a run

**Symptom.** Every modded run poured `Event target link 'owner' returned an invalid object` into
`error.log` — **18,723 lines** in the shipped century run, against **0** in a vanilla run of the same
length. 18,720 of them name our own file,
`common/scripted_progress_bars/zzz_pm_rehaul_research_bars.txt`.

**The line.** The research events' war gate, emitted by `emit_research_events.mjs`:

```
any_scope_war = { any_scope_front = { any_scope_general = {
    owner = ROOT
    num_mobilized_battalions >= 100
} } }
```

**What it is NOT.** Three plausible causes were checked and cleared before the real one:

- **Not the scope chain.** Vanilla runs the *identical* `war → front → general → owner = ROOT` chain in
  `common/journal_entries/00_nursing.txt`. 14 of vanilla's 21 `any_scope_front` blocks nest
  `any_scope_general`.
- **Not the `owner` link being unsupported.** 17 vanilla `any_scope_general` blocks use `owner =`.
- **Not an occasional general with no owner** — the hypothesis the `owner ?= { … }` safe-link idiom
  exists for. **All 160** `owner = ROOT` lines in the file error, **~117 times each, uniformly**. A
  missing owner on *some* general fires intermittently; this fires on every evaluation.

**The cause.** `ROOT` is not a valid scope inside a `scripted_progress_bar`. The census that settles it:
**vanilla uses `ROOT` zero times across all 14 of its progress-bar files**; we use it 160 times.
Vanilla's identical chain lives in a **journal entry**, where ROOT is the JE's country. A bar has no
ROOT, so the comparison target is invalid and the trigger fails every tick, in every country holding a
war bar. The engine's shipped `scripted_progress_bars.md` documents the syntax but not the scope.

⚠ **The damage is noise, not behaviour** — as far as measured. The gate simply never passes, so the war
half of the research events cannot fire. That is a real content defect, but it does not corrupt the
economy, and every economic number taken from these runs stands.

**Fix: NOT YET APPLIED.** It needs a design decision rather than a one-liner, because the bar genuinely
needs "generals belonging to the country this bar is for" and the back-reference is exactly what is
unavailable. The candidates: express the gate through the country's own `any_military_formation`
(never leaves our scope, so no owner test is needed at all), or move the war test into the journal
entry — where ROOT is valid — and have the bar read a script value. Either needs a run to verify,
since the failure mode is silent.

**The transferable lesson.** *A construct being idiomatic in vanilla does not make it valid in your
context.* The chain, the link and the comparison were each copied faithfully from a vanilla file that
uses all three — into a different kind of file, where one of them has no meaning. When script fails
uniformly rather than occasionally, suspect the **context**, not the data.

## `predict_good_demand.mjs --obsession-budget 1` never loaded a single obsession — and its verification passed anyway (2026-08-16)

**Symptom.** None, twice over. The flag ran without error, the predicted number MOVED in the expected
direction, and calib3's verdict recorded the term as "implemented and verified on the named case"
(British tea 1627.0 → 1654.5). All of that happened with the obsession table **empty**.

**Root cause, two independent halves.**
1. The culture scan matched the **trimmed** line `cultures={`. A melted gamestate's first such line is
   not the culture database — it is an indented per-country culture-id list (`cultures={ 15 289 }`)
   inside the country records, ~1.9M lines before the real top-level `cultures={`. The loop entered
   it, found no `N={` records, hit depth 0, and **`break`-ed** — the scan ended before the culture
   database was ever reached.
2. Even reaching it would have read nothing: obsession goods are **quoted** in a melt (`"meat"`), and
   the token test was `/^[a-z_]+$/` — unquoted only.

**Why the verification lied.** The term has two halves sharing one renormalisation: obsessions
(per-culture, from the melt — broken) and taboos (per-religion, from game files — working). The tea
movement came from the TABOO half's budget renormalisation over Hindu/Muslim pops, landing close to
the magnitude the obsession story predicted. A moved number is not a fired mechanism.

**Fix** (both `predict_good_demand.mjs` and the new `slave_channel_ab.mjs`): anchor the section at
**column 0** (`line === 'cultures={'`, untrimmed — the same lesson as `score_save.ps1`'s date
anchor), accept quoted goods (`/^"?([a-z_]+)"?$/`), and print the loaded obsession count so an empty
table is visible (`obsessions: N culture(s) carry one`).

**Detect/prevent.** A term whose input table can silently be empty must SAY how many entries it
loaded — and a verification must check the mechanism's *input* fired, not only that the output moved.
(With the fix in place the F44 budget term was then properly measured — and REFUTED, F61: it worsens
all three calibrated markets. The bug hid a negative result, not a positive one.)

## `build.ps1 -Config X` built X's buildings with the CANONICAL config's technologies (2026-08-12)

**Symptom.** None. That is the whole problem — the build succeeded, the linter passed, `Invoke-ModChecks`
passed, preflight passed, and the mod loaded.

**Found by** checking a *pending* measurement rather than a failure. Batch B of the research-events work
was to re-run batch A with **doubled** employment thresholds, from
`config/mod_config.2x_thresholds.json`. Asking "will it actually emit the doubled numbers?" produced the
answer *no*.

**Root cause.** `build.ps1` threads `-Config $cfgPath` through every step — `extract_presets.ps1`,
`extract_start.ps1`, `convert_history.ps1` — **except the two newest ones**. `emit_techs.mjs` and
`emit_research_events.mjs` were called with only the mod root and read `config/mod_config.json`
directly, by name. So an alternate-config build emitted:

- **buildings** from the alternate config,
- **technologies** from the canonical one — a tier present only in the alternate gets no unlocking
  technology (a building nobody can construct), and one present only in the canonical gets a technology
  unlocking a building that does not exist (an engine error at load),
- **research events** from the canonical one — including the whole `research_events` block.

**What it would have cost.** Demonstrated, not inferred: running `emit_research_events.mjs` the old way
(no config argument) against the batch-B mod root produces output **byte-identical to the canonical
arm** — 15 000 / 45 000 / 135 000 / 405 000, batch A's thresholds. Batch B would have been an exact
rerun of batch A, ~5 hours of game time, and the honest reading of the result would have been *"doubling
the thresholds changes nothing"*: a confidently wrong finding with clean-looking data behind it.

**Fix.** Both emitters take the config path as `process.argv[3]`, defaulting to the canonical one, and
`build.ps1` passes `$cfgPath` to both.

**The guard that should have caught it was itself wrong, twice.** `emit_techs.mjs` carried a staleness
check comparing `tech_tree_options.json`'s mtime against `config/mod_config.json`'s — the wrong file on
this path, and mtime is the wrong test anyway: too weak (a tree regenerated after an unrelated edit
passes while still missing a tier) and too strong (any config touched later trips it, which blocked the
batch-B config outright for merely existing). It now checks what it means: **every tier this build will
emit must name a technology the shipping tree contains.**
⚠ And the first version of *that* threw on all ten tiers with no technology at all — which are correct:
a tier with no `tech` is available from the 1836 start, which is exactly right for the pre-industrial
tier-0 rungs and the vanilla basic port. Only a tier that *names* a technology can be wrong about it.
The start-available ones are counted and printed instead, so an accidental one is still visible.

**Detecting it next time.** The general shape is *a build step that ignores the config the build was
given*, and it is worth grepping for whenever a step is added: `grep -n "mod_config.json" tools/*.mjs`.
Three tools had the same defect in one day — this one, plus `era_solver.mjs` (read the redirected config
via `econ_host`, wrote its solved recipes into the canonical one) and `build_era_ladder.mjs`. All now
take the path explicitly.
⚠ **No shipped measurement is affected.** Both emitters are ROADMAP step 1/2, added 2026-08-11/12; the
only sessions that used a non-canonical config predate them.

---

## A `+` in the wrong place aborts every concurrent-harvest batch, and blames the wrong script (2026-08-12)

**Symptom.** `run_schedule.ps1` builds the mod, reports `build ok`, reports `autosave archiver alive
(pid …)`, and then dies with:

```
run_schedule.ps1 : A positional parameter cannot be found that accepts argument '+'.
    + CategoryInfo : InvalidArgument: (:) [run_schedule.ps1], ParameterBindingException
```

The session folder is created and looks like a started run — `build.log`, `telemetry.json`,
`save_provenance.json`, an empty `saves\` — but there is **no `run.log`, no `meta.json`, and the game
never launches**. Reproducible in the foreground and in the background, so it is not a wrapper artefact.

**Root cause.** The save-harvester launch was written as

```powershell
Start-Process powershell … -ArgumentList @(
    "-ExecutionPolicy","Bypass","-File","…harvest_saves.ps1",
    …,"-Watch") + $(if ($KeepSaves) { @("-NoReap") } else { @() })
```

PowerShell binds the array literal to `-ArgumentList` and then reads ` + ` as the **next positional
argument to `Start-Process`**, which has none left. Two things make it hard to see: the error is
attributed to **`run_schedule.ps1` itself** rather than to `Start-Process`, several frames from the
mistake; and it fires *after* the archiver is already running, so the failure looks like the observer
refusing to start rather than a parse problem in the line before it.

⚠ A minimal repro does **not** reproduce it — `-ArgumentList @("-a","-b") + $(…)` against a simple
function binds cleanly. It needs a cmdlet with positional parameters left to bind, which `Start-Process`
has and a one-parameter function does not. Do not conclude from a small test that the construct is safe.

**Fix.** Build the array first, append conditionally, then pass it:

```powershell
$harvArgs = @("-ExecutionPolicy","Bypass","-File","…","-Watch")
if ($KeepSaves) { $harvArgs += "-NoReap" }
Start-Process powershell … -ArgumentList $harvArgs
```

**Detection next time.** The signature is a session folder with `build.log` but **no `run.log`** — the
scheduler got past the build and never reached the observer. `Get-ChildItem <session>\run001_*` answering
that question takes two seconds and is worth doing before diagnosing anything else. Note also that
`[Parser]::ParseFile` reports the file as syntactically **clean**: this is a binding error, not a syntax
error, so a parse check cannot catch it — only running it can.

⚠ It also stranded **six** `run_schedule.ps1` processes across retries, each with its own archiver
watching the same save folder. Kill by matching `run_schedule\.ps1` / `archive_autosaves\.ps1` in the
command line — and exclude `Get-CimInstance` from the match, or the query process matches **itself** and
you spend several minutes chasing an archiver that was never there.

---

## A REMOVED EMITTER KEPT SHIPPING ITS FILE — `mod/` was never fully cleaned (2026-08-12)

**Symptom: none.** The build passed, both linters passed, `Invoke-ModChecks` passed, preflight passed,
the mod loaded — and it went on carrying a gameplay change that had been deleted by ruling.

**What happened.** The per-tree tech-spread boost was removed from `emit_techs.mjs`: the section that
emitted `common/static_modifiers/00_code_static_modifiers.txt` (a whole-file copy of vanilla plus one
added line) was deleted. Rebuild, redeploy — and the file was **still there**, in `mod/` and in the
deployed copy, still setting `country_production_tech_spread_mult = 0.5`. Only a hand check caught it.

**Root cause.** `build.ps1`'s clean step named **three directories plus localization**:

```powershell
foreach ($d in 'common\buildings', 'common\production_methods', 'common\production_method_groups') { ... }
```

Every other emitted folder — `technology`, `static_modifiers`, `defines`, `journal_entries`,
`ai_strategies`, `scripted_effects`, `script_values`, `scripted_progress_bars`, `on_actions`, `events`,
`gfx` — kept whatever an earlier build had left. `mod/` was therefore the UNION of every build ever run
in that working copy, not the output of the current one.

⚠ **This is the normal case, not an edge case.** Several emitters are conditional by design:
`research_events.enabled = false` emits no journal entries, bars or script values; the military era-move
file is written only when there are moves; the testbed probe event only when a metric asks. Each of those
leaves a stale file behind the moment its condition flips off — and a stale `zzz_v3tb_probe.txt` in a
CONTROL arm is precisely the landmine L7 exists to prevent, reached by a route L7 does not watch (it
walks the mod, and the mod really does contain the file).

**Fix.** Clean **everything** under `mod/`, with two deliberate exceptions: `.metadata` (the one
hand-maintained thing in the tree) and `common/history` (rewritten later in the same build by
`convert_history.ps1` — wiping it early would leave the game with no starting buildings at all if the
converter then failed, and `replace_paths` makes our copy the only history the engine reads).

**Verified**: after the fix the stale file is gone from `mod/` and from the deployment; the 16 history
files are byte-identical (sha256 `a19a314f…`); the mod's directory list is exactly the 25 it emits.

**The general lesson**: a clean step that names its targets is a list that silently falls behind the
emitters. Whitelist what survives, not what dies.

## FOUR VANILLA KEYS CONTAIN A HYPHEN, AND AN `[a-z_0-9]+` ID CLASS MAKES THEM INVISIBLE (2026-08-12)

**Symptom: a confident, wrong finding.** `verify_start_techs.mjs --diff-vanilla` reported that starting-tech tier-1
countries LOSE the ability to build the tier-2 ammonia-soda explosives works — vanilla needing only
`intensive_agriculture` where we need `dynamite`. The user asked how dynamite could possibly be available
to anyone in 1836. It cannot: vanilla gates `pm_ammonia-soda_process` on **`nitroglycerin`**, which no
starting-tech tier holds.

**Root cause.** The block parser used `/^([A-Za-z_0-9]+)\s*=\s*\{/gm`. Four vanilla keys contain a
hyphen — `pm_ammonia-soda_process`, `pm_coal-fired_plant`, `pm_oil-fired_plant`, `pan-nationalism` — and
for those the pattern does not merely mis-name the block, **it never opens it**, so the entry is absent
from the table entirely. Every lookup then returns "no gate", and **absent reads as PERMISSIVE**: the
check concluded vanilla let anyone run those methods.

⚠ **Three of the four are `vanilla_pm` values of our own tiers** — explosives t2, power t3, power t5 — so
a four-key blind spot landed precisely on the comparison the file exists to make. The same class of miss
had already appeared once that day, in an ad-hoc era-inversion check that silently skipped
`pan-nationalism` and its edges.

**Fix.** `[A-Za-z_0-9-]+` in the id class, everywhere blocks or references are matched, in both
`verify_start_techs.mjs` and the new capability pass in `emit_techs.mjs`. PM count went 539 → 542.

**Effect on conclusions.** The "tier 1 loses explosives e2" row is void. The real list of rungs that lost
buildability was two, not three, and both are now granted (§10.55).

**The general lesson**: an identifier class is a whitelist, and a whitelist that is missing a character
fails SILENTLY and in the permissive direction. Derive the class from the data — a one-line census
(`grep -oE '^[A-Za-z_0-9-]+ = \{' | grep -- -`) would have found all four in seconds.

---

## Three ways to launch a process that never runs — the savegame harvest's first hour (2026-08-11)

**Symptom, all three times: nothing failed.** A worker "started", the log said so by pid, and no output
ever appeared. These are worth one entry together because they share a shape — *a launch that reports
success and produces nothing* — and because the pipeline they were in **deletes savegames**, so any of
them under a reap-first design would have destroyed a century of evidence rather than merely wasting it.

**1. `Start-Process -ArgumentList` quotes NOTHING, and this repo's path has a space.**
`tools\testbed` sits under `C:\claude-code\victoria 3 PM and tech rehaul\`. `-ArgumentList @(…)` joins
its elements with spaces and adds no quoting, so `powershell -File <that path>` became
`-File 'C:\claude-code\victoria'` and PowerShell replied *"does not have a '.ps1' extension"* — **into a
hidden window**, which is what made it silent. Hit twice: once in the harvest worker pool (`node` handed
a truncated script path, exiting 1 on every save) and once in the scheduler's autosave archiver, where
**the batch played 3.5 in-game years capturing nothing** before it was noticed and stopped.
⚠ **The opposite rule applies to `& powershell @args`**, which quotes each element itself — pre-quoting
there nests the quotes. Two invocation styles, two contradictory rules, in the same twenty lines.
**Fix:** quote every path in the `Start-Process` call, leave the `&` call bare, and make the scheduler
**prove the archiver is alive** (sleep 3, check `HasExited`, print the redirected stderr and shout) rather
than reporting that it was started.

**2. `Start-Process -PassThru` gives an EMPTY `ExitCode` unless the handle was materialised.**
`$p.HasExited` was `$true` and `$p.ExitCode` was `''`, so every finished worker was scored as a failure.
The queue is defined as "saves with no summary yet", so the same four saves were re-dispatched forever —
**888 "failures" in one minute**. **Fix:** `$null = $p.Handle` immediately after `Start-Process` (which
makes PowerShell cache the exit code), *plus* a failure blocklist so a permanent failure can never be
retried in the same pass. Both are needed: the second is what stops a genuine defect becoming a spin.

**3. A local `$out` inside a function IS the script's `$Out` parameter.** PowerShell variable names are
case-insensitive, so `$out = Join-Path $Out "$stem.json.gz"` **rewrote the output directory** on the first
launch, and every subsequent path became
`…\_summaries\0001_autosave.json.gz\0001_autosave.partial.json.gz`. **Fix:** name the local `$dest`.

**A fourth, caught on a dry run rather than in the batch:** PowerShell 5.1's `Out-File -Encoding utf8`
writes a **BOM**, so a hand-authored provenance file made `JSON.parse` throw — *after* the whole melt had
been parsed. The reader now strips a BOM (the repo already knew to: `verify_pms.mjs` documents that every
vanilla file starts with one).

**How this was caught rather than shipped.** The harvester **verifies the artifact before reaping the
save** — gunzip it, parse it, require a `save_summary_version`, a date and ≥10 countries — and never
deletes a `.v3` whose summary failed. Landmine **L12** then enforces the same thing over a whole session
after the fact. The verify-before-reap order is not caution; it is the only reason three launch bugs cost
five minutes instead of a batch.

---

## The vanilla building "anchor" was rung POSITION 1 — switching on the tier-0 rungs silently shipped vanilla's buildings for 9 industries (2026-08-11)

**Symptom.** Nothing failed. The build was green — lint, negative-goods, mod checks and preflight all
passed — the mod loaded, the game ran to date and self-quit. Only `error.log` knew, with nine lines:
`gamedatabase.h: Duplicated key building_food_industry will not be created from file:
common/buildings/01_industry.txt`, once each for food, textile, furniture, glass, tooling, paper, steel,
arms and artillery.

**Root cause.** `build.ps1` keyed each industry's generated block set on **`$ind.tiers[0].key`**, on the
assumption that the first rung is the one reusing the vanilla building key. That held for as long as the
tier-0 rungs were `model_only`. The moment they were switched on (ROADMAP step 1), `tiers[0]` became an
**invented** key — `building_food_industry_artisanal` — so:
1. the vanilla `building_food_industry` block matched nothing in `$genByBase` and was copied through
   **verbatim**, and
2. the "no vanilla anchor in this file, append as a new industry" fallback then appended our whole set,
3. giving **two definitions of the same key in one file**.

The engine does not crash on that. It keeps the **first** — vanilla's — and logs one line. So the mod
shipped **vanilla's** food industry, textile mill, steel mill and six more: no tiers, no new recipes, no
tech gating, for exactly the nine industries that have a pre-industrial rung. Everything downstream
still looked right, because the generated file *contained* our buildings; they were simply never loaded.
⚠ The same assumption also drove `aliases`, which are only legal on the building that reuses the vanilla
key: they were being written onto the tier-0 rung.

**Fix.** Compute an explicit **anchor tier** per industry — the lowest-tier rung that carries a
`vanilla_pm` — and key both `$genByBase`/`$genFileOf` and the `aliases` emission on it. An all-new chain
with no `vanilla_pm` anywhere (the steamer shipyard) falls back to `tiers[0]` and is appended, which is
what the existing `note:` line already reports.

**Detect / prevent.** `error.log` was the *only* witness, and it is expected to carry vanilla's own
noise, so nobody reads it — the exact shape TESTBED_LANDMINES exists for. Two cheap guards, both now
used: a **duplicate-key scan of the emitted buildings files** (104 blocks, 0 duplicates), and grepping a
run's `error.log` for `Duplicated key`. A build-time assertion belongs in `Invoke-ModChecks`.
⚠ **Generalise the lesson: any "the first tier is the vanilla one" assumption is now false.** The ladder
grew a rung *below* the vanilla anchor, so rung POSITION no longer implies rung ROLE anywhere. The same
class already bit the user-facing tier numbering (CLAUDE.md: "N IS THE ERA, NEVER A POSITION").

---

## A frozen PM selection was never re-validated against PROFIT — a −40% method shipped with +159% one candidate away (2026-08-10) — archived

Moved verbatim to `BUGS_AND_FIXES_ARCHIVE.md` (2026-10-24): the retired six-rung solver.

## Every ceiling guard compared breach COUNTS — blind the moment anything was already breached (2026-08-10) — archived

Moved verbatim to `BUGS_AND_FIXES_ARCHIVE.md` (2026-10-24): the retired six-rung solver.

## The integer polish could not CLEAR a standing ceiling breach — and the macro veto blocked the one move that could (2026-08-10) — archived

Moved verbatim to `BUGS_AND_FIXES_ARCHIVE.md` (2026-10-24): the retired six-rung solver.

## The tuner's raw-growth lever never reached the counts — `minCount` ignored for reference producers (2026-08-09) — archived

Moved verbatim to `BUGS_AND_FIXES_ARCHIVE.md` (2026-10-24): the retired six-rung solver.

## The futility guard blocked growth at the CEILING it was needed for (2026-08-09) — archived

Moved verbatim to `BUGS_AND_FIXES_ARCHIVE.md` (2026-10-24): the retired six-rung solver.

## The date gate's first runs: a field the model drops, and a wall that didn't propagate (2026-08-09)

Three defects surfaced in the first two runs of §10.44's date gate, each caught by a deliberate loud
failure rather than by shipping wrong numbers.

**1. `makeTiers` dropped `tech_year` — the `input_ratio` defect class, recurring.** The solver THREW
("building_food_industry_artisanal has no tech_year") although the config plainly carried the field:
`ui/econ.js`'s `makeTiers()` copies a FIELD WHITELIST from config tiers into the model, and any new
config field is silently absent until added there — exactly how `input_ratio` once made the frozen-mix
branch unreachable dead code (§10.25). Fixed in both copies (econ.js + builder.html's fork). The reason
this cost minutes instead of a shipped defect: the gate THROWS on a missing date instead of falling
back to tier arithmetic. A fallback would have run the old placement silently under the new flag.
**Detect next time:** when adding a config field the solver reads, grep `makeTiers` FIRST — it is the
choke point every tier field passes through, in two copies.

**2. The chain rule was one-pass, and a two-link chain slipped through.** At the date-gated 1836 the
explosives factory is correctly dropped (its FERTILIZER input debuts 1842 — superphosphate's honest
date), but the munition plant had already passed its own explosives check against a producer list built
BEFORE any drop — and shipped with `explosives buy 49 / sell 0` pinned at the ceiling, the exact
"buyer whose supplier cannot exist" the rule exists to prevent. The rule's producer set is now rebuilt
after every drop and the filter iterates to a fixed point (bounded by the tier count). The date gate
did not create the defect — it created the first chain of length two (fertilizer→explosives→munition)
the one-pass version ever faced.

**3. A date inside the honest range can still be the wrong date — the 1780 hardwood pin.** Furniture's
t1 manufactory dated 1770 placed at 1780, and its recipe eats HARDWOOD — produced only by a tech-gated
logging secondary the 1780 scenario cannot run, and invisible to the chain rule (hardwood is not a
tiered good, so `GOOD_FIRST_ERA` has no entry and `unproducible()` waves it through by design).
`hardwood buy 73 / sell 0 — NO PRODUCER AT ALL`. The authoring fix: the honest range for manufactory
joinery is 1770 (Gillows-scale London) to ~1800 (provincial manufactory scale); WITHIN an honest range
the tie-break is input-chain producibility → 1800. Recorded in the spec note. The general limitation —
the chain rule guards tiered goods only — stands, documented, with the ceiling tripwire as its detector.

## The pm_goods writer and the model disagreed on what an override IS (2026-08-09, latent — found by inspection)

**Symptom.** None — that is the point. `pm_goods` was empty, so nothing had ever exercised the divergence.
The electricity pass (§10.43) would have been its first user and its first victim: the model would price
urban centres on the new streetlights recipe (+1 electricity out, −1 coal in) while the emitted mod kept
electricity −3 with no coal at all.

**Root cause.** Two implementations of one contract. `ui/econ.js`'s `pmRec()` has always read an override
as the PM's WHOLE goods map (`in: o.in || v.in` — replacement), while `build.ps1`'s writer walked the
vanilla lines and only REQUANTIFIED goods that already had a line — it could neither add a good nor remove
one. Every historical use happened to only requantify, so the fork stayed invisible.

**Fix.** The writer now implements replacement (`Convert-PmBlock`): drop every goods line in the PM block,
write the override's inputs+outputs into `building_modifiers → workforce_scaled`; same for the new
`pm_employment` into `level_scaled`; drop a `required_input_goods` whose good left the inputs (a producer
gated on its own product deadlocks — MODDING_NOTES); THROW on an override naming an unknown PM or a PM
without the target sub-block.

**Two more found while building it.**
- **PowerShell scalar-unwrap**: a ONE-line employment override came back from the builder scriptblock as a
  bare string; `$new[$n]` then indexed CHARACTERS and the emitted `level_scaled` block held a single tab
  instead of the engineers line — silently, build green. `@( )` around the invocation is load-bearing and
  commented as such. Caught only by reading the emitted artifact (the verify-the-artifact principle).
- **`era_solver.mjs` still carries a pre-`era_pm.mjs` fork of `candidates()`** — the mandate landed in the
  shared copy and tier 0 of `era_prices.json` still showed gas streetlights. The fork has also already
  drifted exactly as era_pm's header predicted (it lacks the coerced-labour ban). Both forks now consult
  the one `mandatedPick()`; full dedup filed as its own task.

**Detect next time.** When a mechanism has a model half and an emitter half, test it with a case that
exercises the SEMANTIC difference (add + remove, not just requantify), and read the emitted file rather
than trusting a green build.

## The in-tier illogicality count was fiction — it scored recipes that never ship (2026-08-09) — archived

Moved verbatim to `BUGS_AND_FIXES_ARCHIVE.md` (2026-10-24): the retired six-rung solver.

## The urban-centre reduction is what broke 1870 and 1900 (2026-08-09) — archived

Moved verbatim to `BUGS_AND_FIXES_ARCHIVE.md` (2026-10-24): the retired six-rung solver.

## A raw-only solvency re-check recreated the phase-ordering bug it existed to close (2026-08-09) — archived

Moved verbatim to `BUGS_AND_FIXES_ARCHIVE.md` (2026-10-24): the retired six-rung solver.

## The scale-limit verification counted subsistence fishing villages against the commercial cap (2026-08-09) — archived

Moved verbatim to `BUGS_AND_FIXES_ARCHIVE.md` (2026-10-24): the retired six-rung solver.

## The per-tier report scored a rung whose recipe that run had not solved yet — and read it 4x too profitable (2026-08-08) — archived

Moved verbatim to `BUGS_AND_FIXES_ARCHIVE.md` (2026-10-24): the retired six-rung solver.

## ✅ CLOSED — crash resume was working all along; the HARNESS was throwing it away on a stale clock reading (2026-08-06)

> ### ✅ CONFIRMED IN THE FIELD, same day, first guarded campaign
> `20260806_110926_vanilla-retest-2` run 1, control arm. **Two genuine CTDs, both recovered, run
> continuing past both:**
>
> | | crashed at | crash dump | outcome |
> |---|---|---|---|
> | 1st | 1889.3.1 | `victoria3_01260706_121501` | resumed, continued |
> | 2nd | 1899.3.1 | `victoria3_01260706_123032` | resumed, continued |
>
> Reached **1917.4** — 28 in-game years past the first crash, and past **1893**, the best any campaign
> had ever managed. No `resume started a fresh game`, no abandonment.
>
> **What changed is the VERDICT, not the resume.** The only relevant fix between the two nights is that
> `$firstTick` is now judged against each tick line's own `[HH:MM:SS]` rather than its arrival order.
> Under the old code these two crashes would have been sampled during the ~100 s window where the tail
> still serves the previous session's content, and abandoned.
>
> ### ⚠ AND THE FIX MOVED THE BOTTLENECK: the resume BUDGET is now what ends a campaign
>
> Same night, run 2 of the same batch: crashed at 1875, 1901, 1927, 1929 and 1932, **recovered from
> every one**, and was then stopped by `-MaxResumes` at **1933.3.1** — three in-game years short of
> 1936, after 2 h 21 m. `abandoned_reason: "resume budget exhausted"`, `self_quit: false`.
>
> That is a different failure from the one this entry was written about: nothing was mis-judged and
> nothing was thrown away, the counter simply ran out. **Raised 5 → 12.** Safe to raise because two
> separate guards already bound the pathological cases — 3 crashes from the *same* autosave is a
> permanent failure, and 3 before any autosave exists aborts the whole schedule — so this counter only
> limits how many *distinct* points a run may recover from. ⚠ Not free: each resume replays up to one
> autosave interval, so a run approaching the new cap is reporting a stability problem, not a budget
> one. Watch `resumes` in `meta.json`.
>
> ⚠ **Measured crash rate, for planning:** **4 and 6 CTDs per century** across the two control
> campaigns — roughly one per 15–25 in-game years, and all of them recovered. Crashes are now a cost in
> replayed minutes rather than a threat to the run.
>
> ⚠ **This does not prove the four earlier campaigns were each wrongly abandoned** — different crashes,
> different saves, and their evidence was never recorded. What it does establish is that the
> configuration the old entry called untested — *a real CTD, late in a long campaign* — resumes fine.
> The mid-write-truncation hypothesis remains plausible but is now **unnecessary** to explain anything
> observed, and the fallback ladder built for it has still never fired.

**Original entry, kept because its evidence stands and its conclusion is the instructive part:**

## ⚠ (superseded) crash resume has NEVER worked: 4 of 4 full campaigns died mid-run and every resume started a fresh 1836 game (2026-08-06)

**Symptom.** **No 1836→1936 campaign has ever completed.** Every full-length run on record, across two
different arms and two nights, ended the same way:

| session | arm | reached | target | resumes | outcome |
|---|---|---|---|---|---|
| `20260805_150128_debut-good-full-v11` run 1 | `config` | 1925.3.1 | 1936.1.1 | 1 | resume started a fresh game |
| `20260805_150128_debut-good-full-v11` run 2 | `config` | 1927.4.1 | 1936.1.1 | 1 | resume started a fresh game |
| `20260805_234555_vanilla-retest` run 17 | `control` | 1893.3.1 | 1936.1.1 | 1 | resume started a fresh game |
| `20260805_234555_vanilla-retest` run 18 | `control` | 1867.3.1 | 1936.1.1 | 1 | resume started a fresh game |

`self_quit` is **false** in all four — the game never reached its target date and quit itself. Five CTD
minidumps were written on the night of 2026-08-05/06 alone.

**The guard works; the resume does not.** `Test-OwnSaveIsNewest` and the landed-clock check both fire
correctly and refuse to splice a foreign timeline into the data — that is why nothing silently corrupt
has shipped. But the resume they are guarding is **0 for 4**.

**❌ THE `-handsoff` HYPOTHESIS IS DISPROVEN — TESTED 2026-08-06, session `resume_diag`.** It was
proposed here that `-handsoff` overrides `-continuelastsave` and starts a fresh 1836 observer game.
**It does not.** A short control run was killed mid-flight and the harness's own resume path was
allowed to run:

| | |
|---|---|
| killed at | 1837.3.5, with an autosave from that same second |
| resumed at | **1837.3.2** — the last autosave, three in-game days back. Correct. |
| session mode after resume | **observer**, `continue_game.json` → `"desc": "Observing Great Britain"` |

So `-continuelastsave` (a) is a real flag — it is present in the exe's string pool, which also rules
out a silent no-op — (b) loads the autosave with `-handsoff` present, and (c) **keeps observer mode**
rather than handing control to a player. Autosaves are fine too: at `monthly` they fired every ~5 s of
wall time, 28 MB each.

**⭐ SO THE FAILURE IS NARROWER THAN THIS ENTRY FIRST CLAIMED.** Resume works for a **clean kill, early
in a short run, with a fresh small save**. All four real failures were the opposite on every axis: a
genuine CTD, late in a 100-year campaign, `yearly` autosaves, and much larger save files.

**⭐ NEW LEADING HYPOTHESIS, UNTESTED: the CTD lands DURING an autosave write, leaving a truncated
`.v3`.** An autosave stalls the game and writes 28–95 MB; a crash mid-write leaves a file that exists,
is newest, and passes `Test-OwnSaveIsNewest` — but fails to load. And MODDING_NOTES already records the
consequence: *a failed load plus `-handsoff` starts a fresh 1836 game* (verified there against a bad
`-loadsave=` path). Run 18 landing on exactly **1836.1.1** is precisely that signature.
**How to test:** after any real CTD, check the newest `.v3` for a truncated size against its siblings
before resuming — and if it is short, resume from the one before it instead.

**⚠ A SECOND, SEPARATE BUG FOUND BY THE SAME RUN — the harness's clock reading is STALE AT STARTUP.**
For the first ~100 seconds the harness reported `in-game 1877.2.13` while the game was demonstrably at
**1836.2** (its own `dedicated_server.log` said so). 1877 was the *previous night's* content: the game
rotates its logs at startup, and the tail keeps reading from an offset established against the old,
much larger file, so it sees nothing new until the fresh log grows past that point. Even once caught up
it lags the real clock by ~3 in-game months.
**This is not cosmetic, and the mechanism is exact.** All three resume verdicts are computed from
**`$firstTick`** — *the first tick observed after the relaunch* — which is sampled in precisely the
window where the tail is still serving the previous session's content:

```
$landed = ConvertTo-DateNum $firstTick        # ← stale for ~100 s after any relaunch
if ($landed -gt $wanted)              → "resume loaded a save ahead of the run"
if ($wanted - $landed -gt 20000)      → "resume started a fresh game"
```

⚠ **Run 19's abandonment has an obvious stale-read explanation.** It was killed at 1854.3.1 and
abandoned as *"resume loaded a save ahead of the run"*. A stale tail serves content from near the END
of the pre-rotation file — i.e. that run's own latest pre-crash date, ~1881 — so `landed > wanted`
fires and a perfectly good resume is discarded as a foreign save. That is the same shape as the
diagnostic's 1877-for-1836 misread.

**⭐ THE FIX, and the log makes it easy: every tick line carries its own wall clock.**

```
[10:18:02][jominiapplication.cpp:539]: Processing Tick: 1836.10.15.6
```

So **do not judge a resume until a tick line appears whose own timestamp is later than the relaunch**,
and ignore every line older than that. That is robust without needing to detect rotation at all. Detect
rotation as well (size shrink / handle identity) so the *progress display* stops lying, but the verdict
must key on the line's timestamp, not on arrival order.

⚠ **Whether each of the four campaigns was wrongly abandoned cannot be recovered after the fact** — the
verdict was recorded, the evidence behind it was not. Treat the "resume never works" conclusion as
**unproven in both directions** until the harness is fixed and a real CTD is observed under it.

**Why it went unnoticed.** The failure is *reported* — `abandoned_reason` says exactly what happened —
but it is reported per run in `meta.json`, and the harness still exits 0 and logs `run N finished: ok`,
so a schedule of many runs looks healthy at the session level. Nothing aggregates "did this campaign
actually reach its target date".

⚠ **What this does to existing data.** Contamination is at the **early** end, not the late end: the
fresh game re-dumps early dates and the harness keeps the later value, so the *original* timeline's
early dumps are overwritten (81 rows in run 17, 165 in run 18). Dates after the crash simply do not
exist. So a late-campaign reading such as F33's 1920–1924 telephone rows is from the original timeline
and is not spliced — but **any run's earliest years may be from the restart**, and every such run is
truncated well short of 1936.

**Prevention.** Two things are missing and both are cheap: a **session-level summary of runs that did
not reach their target date** (today you have to open each `meta.json`), and treating `self_quit: false`
on a full-length run as a loud failure rather than a field nobody reads.

---

## `c:TAG` on a country that no longer exists is an ERROR, not `false` — and our own telemetry emits 574 000 of them per campaign (2026-08-06)

**Symptom.** A pure **vanilla control** run — no mod content at all beyond telemetry — wrote **574 455
lines to `error.log`** over one 1836→1936 campaign, of which **48 659** name our own
`common/on_actions/zzz_v3tb_telemetry.txt`. The message is `Invalid right side during comparison 'c'`.
A second run was already at **145 549** lines by in-game 1854. The same campaign CTD'd at 1871, and the
previous night's batch on a different arm CTD'd twice, both times with the same metric enabled.

**Root cause.** The `market_goods_wide` sweep (§ TESTBED_METRICS, the "who made it first anywhere" metric)
emits a fixed 50-tag filter:

```
every_market = { limit = { OR = { owner = c:GBR owner = c:USA … owner = c:TEX owner = c:CAL … } } }
```

**About twenty of those tags stop existing during a normal campaign** — TUS, SIC, PAP, BAV, SAX, WUR,
BAD, HAN, HES, MEC, OLD, KRA, WAL, MOL, TEX, CAL, DAI, HAW … are annexed or form into successors. In
Jomini script `c:TAG` on an absent country does **not** evaluate to false; it raises a script-system
error. And because the filter sits inside `every_market`, **the whole `OR` is re-evaluated once per
market** — so the cost is roughly *dead tags × markets × dump dates*, i.e. ~20 × ~300 × 97.

**Fix (prepared, NOT yet applied — a batch was running, and `telemetry_lib.ps1` may never be edited
mid-batch).** Guard every tag with its own existence test, the idiom the boot block already uses:

```
limit = { OR = { AND = { exists = c:GBR owner = c:GBR }  AND = { exists = c:USA owner = c:USA }  … } }
```

**Why it went unnoticed for so long.** Nothing *fails*. The metric emits correct lines for every country
that does exist, the run completes, the TSV looks right — the only symptom is a log file nobody reads
because `error.log` is expected to carry vanilla's own noise. The harness records `error_log_lines` in
`meta.json` and it had been climbing for weeks.

⚠ **Whether it CAUSES the crashes is still unproven** and should not be asserted. What is established:
it is a real defect, it is ours, it is enormous, and it is the largest single contributor to a log volume
the previous night already flagged as the first suspect for two CTDs. Fixing it is worth doing on its own
merits; if the crashes stop, that is evidence, not proof.

**How to detect it recurred.** Anything naming `zzz_v3tb_telemetry.txt` in `error.log` is ours by
definition and should be **zero** — *but count it inside the run's own wall-clock window*, see below.

⚠⚠ **`meta.json` → `error_log_lines` IS NOT A PER-RUN NUMBER — do not use it as one** (found
2026-08-06, session `resume_diag`, correcting what this entry first said). That session was a 20-minute
control run with a **41-line** telemetry file, and it reported **41 237** error lines. Breaking them
down by the timestamp each line carries:

| stamped | lines | whose |
|---|--:|---|
| `02:xx` | **21 139** | the *previous* session's run 19, which ended at 02:52 |
| `10:xx` | 886 | this run's actual window |
| of those, ours | **0** | this run's telemetry errored **not once** |

The give-away was that the errors cite `zzz_v3tb_telemetry.txt:20954` while this run's telemetry file
is **41 lines long**. The mirror had inherited the previous session's ring content wholesale.

**⭐ THE GENERAL RULE, and this is the third place the same trap has bitten.** The game's logs are a
shared rotating ring, so **anything read out of them must be filtered by the run's own identity**:
- **telemetry lines** — filtered by the per-run **token**. Protected, and have been for a while.
- **the in-game clock** — was **not** filtered; fixed by the line's own `[HH:MM:SS]` (see the resume
  entry above).
- **error counts** — still **not** filtered. Same fix: count only lines stamped inside the run's window.

⚠ It also means the per-run error volumes quoted at the top of this entry (574 455 / 145 549 / 313 508)
are **upper bounds, not measurements** — they include whatever the ring still held. The *defect* is
confirmed regardless, because the erroring lines are unambiguously the 50-tag `OR` block and those line
numbers belong to those runs' own telemetry files. It is the magnitudes that are unreliable.

**⭐ The general lesson.** A country tag hardcoded in telemetry is a **time bomb on a long campaign**: it
is valid at 1836 and invalid by 1900. Any metric that names countries must either guard with `exists` or
iterate and filter on a property instead of on identity.

**✅ FIXED 2026-08-06, and the class is now enforced.** Every tag filter goes through one function
(`Get-GuardedOwnerLimit` / `Get-GuardedCountryBlock` in `telemetry_lib.ps1`) — writing the idiom out per
site is exactly how it got reintroduced at nineteen of them. The emitted script text changed; the
emitted **data** did not, since a dead tag produced no lines before and produces none now, so
`TELEMETRY_VERSION` stayed at **12**.
⚠ **The hand fix was not the fix.** Six sites were corrected by reading the code; the new detector then
found **13 more**, including a `this = c:TAG` form that had not been considered at all. Two of the
survivors (`consumption_probe` on BEL/JAP, the `probe` metric on GBR/FRA/CHI) are exactly the
long-campaign shape the entry is about.
⚠ **Stated assumption, not proof:** guarding is treated as behaviour-preserving because the metric
demonstrably emitted correct lines for countries that existed — i.e. the errored sub-trigger was already
acting as false. It was **not** separately verified that an errored comparison inside an `OR` never
evaluated *true*; if it did, pre-fix runs logged extra markets.
⇒ **`TESTBED_LANDMINES.md` L1**, checked by `tools/preflight.ps1` against the emitted files inside every
build. That register is where this class of defect — the ones where nothing fails — is now enumerated.

---

## The provenance field that would have caught a wasted day was never populated — the scheduler simply did not pass it (2026-08-06)

**Symptom.** A full day of measurement (2026-08-05, five launches, ~6 h of game time, findings F32/F33)
ran on `config/mod_config.json` — our full tiered mod — when the question being asked was about the base
game. Nobody noticed until the results were read closely and the "buyer" of a debut good turned out to be
`Tier 2. Industrial Port`, one of our own buildings. Reconstructing **which arm each historical session
ran** then required opening every session's `schedule.json` by hand.

**Root cause — and it is not the human error it looks like.** `build_state.json` exists precisely to
record this, and CLAUDE.md requires its `deterministic` half to be machine-read. But
`run_observer.ps1` wrote `built_from_config = $BuildConfig` from a parameter that
**`run_schedule.ps1` never passed**. `Resolve-Setup` resolved the config path, put it into the *builder's*
argument list, and then threw it away — it returned `@{ Args; ModPath; Kind }` with no `Config`. So every
scheduled run in the project's history recorded `built_from_config: ""` and `config_sha256: null`. The
guard was designed, built, documented, and inert.

**Fix.** `Resolve-Setup` returns `Config`; `run_schedule.ps1` appends `-BuildConfig` to the observer
args when it is set. And `build_state.json` (now **schema v2**) additionally records
`deterministic.arm` (`control` / `control+pop_needs` / `config`) and `deviates_from_vanilla` — the list
of gameplay directories the mod actually contains.

**⭐ The prevention lesson, which is the general one.** The new fields are derived **from the built mod on
disk**, not from the flags the builder was asked for. A flag records an *intention*; the artifact records
what actually loaded, and only the second can contradict a mistaken intention. When adding a provenance
field, ask what it would say if the code above it were wrong — if the answer is "the same thing", it is
decoration.

**How to detect it recurred.** `deterministic.arm` must never be `unknown`, and a `config`-arm run must
have a non-null `config_sha256`. Historical sessions are schema v1 and have neither; read their arm from
`schedule.json` and **do not back-fill** — an old `build_state.json` is a historical record, not a cache.

---

## Two CTDs in one long run, and a resume guard that earned its keep (2026-08-05)

**Symptom.** A 1836→1936 run with heavy telemetry (496 MB mirror) crashed twice — `crashes\victoria3_*`
minidumps at 16:38 and 17:16. After the second, the harness logged:

```
resume landed at 1882.2.12, far behind 1906.4.1 - fresh game, abandoning run 1
run 1 finished: 8098.5s wall over 2 attempt(s), in-game 1925.3.1, exit resume started a fresh game
```

**This is the guard working, not a bug.** `-continuelastsave` loads the newest save ON THE MACHINE, and the
one it found was 24 in-game years behind where the run actually was. Splicing that in would have produced a
single "run" whose series jumped backwards — silent, plausible corruption of exactly the kind the order
book cannot self-diagnose. The harness refused it and kept the 89 years it had (1836→1925.3), which was
enough to carry FINDINGS F32/F33.

⚠ **Suspect the telemetry volume before the mod.** This configuration writes ~500 MB per run; the earlier
1910-span runs at ~250 MB did not crash. Not established, but the correlation is the first thing to test if
long runs keep dying — halve the breakdown cadence and see.

⚠ **`wait_for_session.ps1` reports DEAD during the post-run harvest.** No game process plus no completion
marker is the DEAD signature, but between runs the observer is parsing the mirror — ~7 minutes for 496 MB
against a 90 s grace. It looked like a dead batch and was a healthy one. Check `run.log` for
`run N finished` before believing it; see TESTBED_OPERATIONS.md §3.2 (the background waiter).

## The answer was in a shipped comment all along (2026-08-05)

**Symptom.** A full day of inference — two solver A/Bs, three probe runs, a 2x1836-1936 campaign — spent
deciding what `max_supply_share` bounds, ending in a finding (F33) that BOTH candidate readings were
refuted.

**Root cause.** Nobody read the top of the file. `game/common/pop_needs/00_pop_needs.txt` opens with four
comment lines documenting the mechanic outright: `weight` is the base weight applied *based on market Sell
Order share*, `max_supply_share` is the maximum weight applicable on that basis (*"relative supply above
this amount will have no further impact on base weight"*), `min_supply_share` a minimum multiplier of the
base weight regardless of share. That is the reading we already implement.

I had read the DATA in that file twice — verifying all 52 entries against our extract on 2026-08-04, and
listing every `min_supply_share` on 2026-08-05 — and both times started at the first `popneed_` block,
four lines below the answer.

**Fix / rule.** **Search the shipped files for documentation before measuring.** Paradox ships `readme.md`
in several `common/` subfolders (`acceptance_statuses`, `laws`, `social_classes`, `social_hierarchies`,
`dynamic_treaty_names`), `_on_actions.md`, and header comments in others. A grep for `^#` at the head of a
file you are about to reverse-engineer costs seconds.

⚠⚠ **BUT DOCUMENTATION IS A HYPOTHESIS SOURCE, NOT AN ANSWER.** The reason to read it first is that it is
CHEAP, not that it is authoritative. Developers ship confidently wrong statements, and — worse — leave
statements that were true at publication and quietly stopped being true when the code moved. A stale
comment is more dangerous than an absent one, because it reads as settled. The wiki being unreliable (F31:
self-contradictory, two stale numbers) is a specific case of a general problem, not a reason to treat
in-repo text as different in kind. Correct use: **take the hypothesis from the docs, then confirm it
against telemetry.** The `00_pop_needs.txt` comment can be leaned on here only because F31 had already
measured the same conclusion independently — two agreeing sources, not one official one.

⚠ The measurements are not wasted: they stand as observations and they raised the real question, which is
why our implementation of the documented rule produces far less demand than the game does. But the day
would have started there rather than ended there.

## A solver read BUILD OUTPUT and wrote SOURCE, so its convergence check verified nothing (2026-08-04)

**Symptom.** `node tools/era_scenarios.mjs --write` followed immediately by a re-run reproduced every
figure **exactly** — 2/5/12/11/13 illogicality points, industry for industry. That was recorded as proof
the solve is a fixed point with respect to its own write. It is not. After the next `build.ps1` the same
command returned 5/11/13/10/13 — nine points different, with industries appearing that had never been
flagged.

**Root cause.** `tools/econ_host.mjs` sourced the config from `ui/data.js`. That file **embeds a copy** of
`config/mod_config.json`, but it is *build output* — regenerated by `build.ps1`, not by the solver. The
solvers **write `config/mod_config.json` and then read `ui/data.js`**, so there was a build step sitting
inside the write→read loop. A re-run without one never saw its own output; it re-read the previous
values and, being deterministic, produced the previous answer.

**Why it is worse than an ordinary stale-cache bug.** The failure mode is not a wrong number, it is a
*confirming* number. The check was specifically designed to detect instability, and the bug made an
unstable solve return the one result that says "stable". A test that cannot fail is worse than no test,
because it is quoted.

**Fix.** `econ_host.mjs` loads `config/mod_config.json` directly, falling back to the copy inside
`data.js` only when there is no config on disk. `data.js` remains the source of prices and of the vanilla
extract beside it. With the loop closed, the honest result is that a **single run is deterministic** but
**repeated write→re-run cycles wander** (47 / 51 / 51 / 48 points): the solve is path-dependent on the
recipes it starts from. That is now recorded in BALANCE_FRAMEWORK §10.16 as open work.

**Prevent next time.** When a tool writes file A and reads file B, ask whether B is derived from A and
what regenerates it. A generated file that *contains* a source file is the dangerous shape — it looks
authoritative and is silently a snapshot. The same reasoning is why `tools/bundle_ui.mjs` refuses to
build a UI snapshot when `ui/*.js` is older than the config.

---

## The solver reported and shipped a state it had already invalidated (2026-08-04) — archived

Moved verbatim to `BUGS_AND_FIXES_ARCHIVE.md` (2026-10-24): the retired six-rung solver.

## A fitted slope is not a structural constant — don't extrapolate one when the theory gives it (2026-08-03)

**Symptom.** The published SoL → base-wage rule (FINDINGS F26) predicted **0.4098 £/wk** where the
game measures **0.2133** (Attica 1935, lower-stratum SoL 18.99) — **+92 %**. Its SoL-16 entry was
nearly double the truth. Everything inside the observed range looked fine.

**Root cause — and it is not "fitted linearly".** The form was `SoL = a + b·ln(base)`, i.e.
log-linear, so the base was already exponential in SoL, growing ×`exp(1/b)` per level. The error was
leaving **`b` free** when the buy-package table *fixes* it: package cost grows ×1.1002 per wealth
level with **r² = 1.0000**, so the structural slope is `1/ln(1.1) = 10.49`. A free fit returned
**5.56** — ×1.196 per level instead of ×1.1 — and that was extrapolated six levels past its data.

**Why the free fit was flat, since the data is sound.** Fitted on **SoL ≥ 10 alone the slope
recovers to 10.01**. The flattening lives in the low-SoL region, where economies are subsistence-
dominated and living standard is largely decoupled from wages; ordinary attenuation (noise and
heterogeneity in the x-variable bias a regression slope toward zero) adds to it. So 5.56 is a
defensible *predictive* slope across the observed range and a badly biased estimate of the
*structural* one. **The two are not interchangeable, and only the structural one may be
extrapolated.**

**What makes this bad rather than unlucky.** The same document already stated the answer. It said
"the buy-package table is EXACTLY exponential, so this is a definition, not a result" and, further
down, "`b` should be 1/ln(1.1) = 10.49 … measured `b` is 5.61 rising to 7.75". The discrepancy was
observed, explained away with a narrative ("economies becoming more wage-based"), and then published
anyway. **A factor-of-two gap against a known constant is a test to run, not a phenomenon to
describe.**

**Fix.** Constrain the slope and fit only the intercept:
`base £/wk = exp((SoL − 37.43) / 10.49)`. It beats the free fit *everywhere* — median error 17 % vs
19 % overall, **9 % vs 50 %** in the high-SoL tail — so the constraint cost nothing even in-sample.

**Detect/prevent.**
- **When theory supplies a coefficient, fit the intercept and fix the slope**, then check the free
  fit against it. If they disagree materially, that disagreement is the finding.
- **Never invert a free-fitted slope outside its data range.** Inside the range a regression predicts;
  outside it, only a structural relationship does.
- **Re-fit on the sub-range you actually care about.** Here `SoL ≥ 10` would have exposed the whole
  problem in one line, because it returns the theoretical value.
- **Treat a narrative explanation of a numeric gap as a red flag.** If the story cannot be turned into
  a test, it is covering the gap rather than closing it.

---

## A scope that is correct at the start date is not therefore BOUNDED over time (2026-08-03)

**Symptom.** A 100-year batch was launched with a per-pop sweep scoped to "the whole Belgian market",
verified correct and cheap at 1836 (178 pops, 3 states). At the 1850 dump the same sweep tried to emit
**20 686** lines and only **5 212** survived the log ring.

**Root cause.** `market = c:BEL.market` was never wrong — it was *unbounded*. **Which market a country
belongs to changes**: by 1850 Belgium had joined the **British** market, so the scope silently expanded
from one country to 65, including all of British India. Every surviving line was individually valid,
which is what made it dangerous — nothing looked broken, the data was simply a 75 % subset chosen by
ring position rather than by chance, and therefore biased in an unknown direction.

**Why the sizing done beforehand did not catch it.** Volume was measured properly, with an
untruncatable script value rather than by counting the sweep's own lines — but it was measured **only
at the start date**. The growth being guarded against was assumed to be *pop growth* (a smooth ~2-3×
over a century); the actual growth was a *scope change* (a 110× step at one date).

**Fix.** Scope the per-pop sweep to the lead country **and its subjects**, keeping the market test
alongside as a guard:
```
limit = { market = c:%TAG%.market   OR = { this = c:%TAG%  is_subject_of = c:%TAG% } }
```
The market test stays because **an invalid trigger inside a `limit` is silently ignored** — had
`is_subject_of` not resolved, the limit would have become a no-op and swept all ~285 countries. With
the verified test present, that failure degrades to the old behaviour instead of destroying the run.
Lead+subjects is also the better *unit*: a trajectory needs one fixed economy tracked across a
century, not one that silently becomes another.

**Detect/prevent.**
- **Ask of any sweep scope: what makes this bounded in 1935, not just in 1836?** Market membership,
  subject status, alliance and market-lead all change; a tag and its subject tree are far stabler.
- **Make each dump prove its own completeness.** The `WC` line carries a pop-object count derived
  independently of the pop lines, which is the only reason this was caught mid-run at 1850 rather
  than at 08:00 with six hours spent.
- **Check the completeness of an early mid-run dump before letting a long batch run to term.** The
  batch was stopped after ~35 min and relaunched, costing half an hour instead of six.
- **Test a filter on the case where the hypotheses differ.** BEL and AUS could not verify the fix at
  all — at 1836 their market *is* lead+subjects, so both designs give identical counts. `BIC` was the
  discriminating case (inside the 3 242-pop British market, own subject tree ⇒ 1 696).

### Companion trap: StrictMode makes an absent property a terminating error

Threading the new `wage_pop_markets` field through `run_schedule.ps1` used
`$defaults.wage_pop_markets` as a fallback. `run_schedule.ps1` runs under `Set-StrictMode`, where
reading a property an object does not have **throws** rather than yielding `$null` — so every
schedule that simply *omitted* the field (the normal case, since the metric has its own default)
aborted before its first run. The failure surfaced only as a launched window that vanished; the
diagnosis was to run the scheduler in the foreground and read the actual error. **Guard both sides of
a defaults lookup with `PSObject.Properties.Name -contains`, and when a background launch produces no
session, re-run it in the foreground rather than re-launching it again.**

---

## A loop variable read before it is assigned gives the PREVIOUS iteration's data (2026-08-02)

**Symptom.** Russia's scenario preset came out running `pm_free_urban_clergy` in its urban centres,
which is plainly wrong — Russia's own measurement is `pm_state_urban_clergy` 38 levels against
`pm_free_urban_clergy` 1. Britain came out with `pm_no_street_lighting` (44 levels) over
`pm_gas_streetlights` (89). The majority-pick logic was correct in isolation: replayed against
Britain's own numbers it returns `pm_gas_streetlights`.

**Root cause.** In `extract_presets.ps1`'s per-preset loop, `$meas = Get-Measured $p` was assigned
about two-thirds of the way down — **after** the urban-centre block that reads it. PowerShell does not
error on a variable read before assignment inside a loop; it returns whatever the *previous iteration*
left there. So each preset picked its urban-centre methods from the market before it in the list:
Russia (4th) used the Qing's (3rd) numbers, where free clergy leads 104 to 2; Britain (2nd) used
France's, where `no_street_lighting` leads 43 to 17. The first preset got `$null` and silently fell
back to the law-based inference.

**Why it survived review.** The failure is *plausible* rather than absurd — every value is a real
production method that some market really runs — and it was masked by a coincidence: France's
amenities majority is `pm_market_squares`, which is also Britain's, so the one field anybody spot-
checked looked correct.

**Fix.** `$meas = Get-Measured $p` is now the first statement in the loop, with a comment saying why.

**Prevention.** Assign every per-iteration variable at the **top** of the loop body, not next to its
first use. And when a derived field looks wrong for one entity, check whether it belongs to a
*neighbouring* entity before assuming the logic is wrong — the arithmetic here was never at fault.

---

## The wrong PM trigger makes every filter match everything (2026-08-02)

**Symptom.** A probe asking which production methods urban centres run reported that **all 13
candidate PMs were active on all 224 urban centres**, at identical level totals (599 each) —
including mutually exclusive ones from the same PMG (`pm_no_street_lighting` *and*
`pm_gas_streetlights` *and* `pm_electric_streetlights`).

**Root cause.** The filter was

```
limit = { is_building_type = building_urban_center  is_production_method_active = pm_gas_streetlights }
```

`is_production_method_active` is a **STATE**-scope trigger taking a *block*
(`{ building_type = X  production_method = Y }`); the **building**-scope trigger is
`has_active_production_method = pm_x`, which vanilla uses exactly this way inside `any_scope_building`
(155 uses against 61 of the other). An invalid trigger inside a `limit` is **silently ignored**, so the
limit degenerated to `is_building_type` alone and every PM matched every urban centre.

**Fix.** `has_active_production_method = <pm>`, bare key, building scope.

**Prevention — the sanity check was already written down and it caught this.** TESTBED_METRICS §3.7
records the same failure mode for `is_unemployed` and states the rule: *a filtered result that equals
its unfiltered twin is a failed filter, not a measurement*. Here the tell was even louder — identical
counts across mutually exclusive alternatives. **Any multi-candidate probe must compare candidates
against each other before the numbers are believed**, because this class of bug produces plausible
numbers rather than errors or zeros.

---

## A script value that does not exist returns 0, not an error (2026-08-02)

**Symptom.** A measurement run logged **standard of living = 0 for every one of ~285 countries**,
while the urban-centre count and levels sitting on the *same line* were correct (GBR 9 / 89, France
18 / 60). No error in `error.log`, no data-error line, nothing to notice.

**Root cause.** `v3tb_solw_*` / `v3tb_swf_*` were still defined in `zzz_v3tb_probe_values.txt`, which
`build.ps1` emits **only when a probe metric asks for it**. The schedule requested the production
`scenario` metric and no probe, so the mod shipped without those script values — and
`MakeScope.ScriptValue('<missing>')` returns **0**, exactly like a real zero.

This is the same class as the `is_unemployed` hazard in TESTBED_METRICS §3.7: the dangerous failure
is not the loud one, it is the plausible number.

**Fix.** Moved them into `New-TelemetryScriptValues` (the always-emitted file) via
`Get-StratumSolValues`, and left a comment in the probe file saying where they went and why —
**moved, not copied**, because two files defining one script-value key is a silent override.

**Prevention.** A rule rather than a check, because there is nothing to check against: **when a
probe graduates to production, MOVE it out of the probe file in the same pass**. And when a metric
is added to a schedule, confirm the value it reads is in a file that schedule actually emits. A
sanity-check helps too: a filtered aggregate that comes back as a clean `0` for *every* country is a
missing value, not a measurement.

---

## A data function used as SCRIPT silently deletes the rest of the file (2026-08-02)

**Symptom.** A probe run harvested **nothing**: `markets.tsv` had only its header, and `debug.log` held
no `BEGIN`, no `G` rows, no country lines — for a mod whose telemetry file plainly contained all three
dumps. The only V3TB output was one line, printed by the *trigger* logger with its data functions
**unresolved**: `jomini_trigger_impl.cpp: Trigger, V3TB|…|EARLY|boot|[TimeKeeper.GetCurrentDate.GetString]|…: true`.

**Root cause.** A new game-start block filtered a goods iteration with

```
every_market_goods = { limit = { is_goods = GetGoods('grain') }   # ← WRONG
```

`GetGoods('x')` is a **loc-string data function**. It is valid only inside the quoted text of a
`debug_log`; in script it is a parse error. And Paradox does not skip the bad statement — **it abandons
the file from the error onward**. The three dumps were defined *below* that block, so all of them
ceased to exist:

```
Unknown trigger type: ), near line: 36" in file: "common/on_actions/zzz_v3tb_telemetry.txt" near line: 38
Error: "Unexpected token: v3tb_dump_1_p0, …"        ← every dump, gone
No on_action scripted with tag v3tb_dump_1_p0 cannot link
```

The single surviving line was the *unparsed* text being evaluated as a trigger, which is why it printed
its data functions literally and appended `: true`.

**Fix.** Drop the filter — the good's key is on every line anyway, so filtering at analysis time costs
nothing and carries no parse risk. The same construct was sitting **latent in the pre-existing `probe`
metric** (`is_goods = GetGoods('tools')`), which would have destroyed any run that used it; fixed too.

**Prevention — `Test-TelemetryScript` in `tools/telemetry_lib.ps1`, called from `build.ps1`.** It strips
every double-quoted string and every comment from each generated line and throws if what remains
contains a `Something(` call or a `[`. Unit-checked both ways: a normal `debug_log` line passes, the bad
`limit` is caught. **The point is to fail at BUILD time**, because the in-game cost of this mistake is a
whole measurement run plus its load time — and the failure looks like "the metric returned nothing",
not like a syntax error.

**Generalise it:** the damage here came from *position*, not severity. A malformed line near the TOP of a
generated file destroys everything below it, so a new block added at the top of `zzz_v3tb_telemetry.txt`
is far more dangerous than the same block added at the bottom.

---

## 2026-07-31 — `Set-Content` silently transliterated the config on write

**Symptom.** None visible — found by audit, not by failure. `config/mod_config.json` happens to be pure
ASCII today, so the bug had nothing to destroy yet.

**Root cause.** `solve_be_targets.ps1 -Write` persisted the config with `... | Set-Content $Config
-NoNewline`. With no `-Encoding`, PowerShell 5.1 encodes to the **system ANSI codepage** — CP1251 here.
That is worse than the usual mojibake: CP1251 has no `é`, so the character is **best-fitted away**, not
mangled. Verified on a temp copy: a tier named `Béakery` came back `Beakery`, no error, no warning, and
the next `Get-Content -Encoding UTF8` reads the damaged name as if it were authored that way. Every other
config writer in the repo already used `WriteAllText` + UTF-8 no BOM; this was the one hold-out, and it
sits in the solver you run *first* in the pipeline, so the loss would then propagate into localization.

**Fix.** `WriteAllText(..., UTF8Encoding($false))`, matching every other tool.

**Detect/prevent.** Grep for `Set-Content` / `Out-File` / `>` in any tool that writes a file another tool
reads: on 5.1 they are all ANSI-by-default. The failure is invisible on an en-US machine, so it will never
show up in review — only a non-ASCII round-trip test catches it.

---

## 2026-07-26 — Fractional PM goods silently read as 0 (subsistence / urban centre / agro)

**Symptom.** Building the scenario presets, a subsistence farm looked like it produced *nothing*: the UI's
all-buildings explorer showed `default_building_subsistence_farm` with grain 1 and **fabric 0, wood 0,
services 0**, so a whole market's food/wood supply vanished from the model.

**Root cause.** Vanilla PM quantities are **not all integers** — 58 values across
`production_methods/12_subsistence.txt`, `06_urban_center.txt` and `02_agro.txt` are fractions
(`goods_output_grain_add = 1.0`, `fabric 0.5`, `meat 0.33`). `extract_vanilla.ps1` matched
`goods_(input|output)_..._add\s*=\s*(-?\d+)`, and `-?\d+` happily matches the **leading integer part** of
`0.5` → `0`, then `[int]` locks it in. No error, no warning: every fractional good became zero in
`ui/vanilla.js`. It went unnoticed because our own tiered industries (`01_industry`) are all integers.

**Fix.** `Get-Num` in `tools/history_lib.ps1` (int when whole, double otherwise) + a decimal-aware regex in
`extract_vanilla.ps1`. Two follow-ons, because fractions must now survive a round trip: the UI's
`refEditSet` no longer `Math.round`s an edited quantity, and `build.ps1` writes `pm_goods` overrides through
`Format-Qty`, which formats with **`InvariantCulture`** — on a Russian-locale Windows (this dev box) plain
interpolation of `0.5` emits `0,5`, which V3 cannot parse.

**Detect/prevent.** When a tool parses a vanilla number, assume it can be fractional: match
`-?\d+(\.\d+)?`. When a tool *writes* one, pass it through `InvariantCulture` — the locale trap is silent
and only reproduces on a non-English machine.

---

## 2026-07-18 — 1836 start: `Invalid production method: pm_anchorage` (90× in error.log)

**Symptom.** `error.log` at load: 90× `create_building effect [ Invalid production method: pm_anchorage ]`
in our re-tiered `common/history/buildings/*.txt`. (Found via the new self-diagnostic in-game test.)

**Root cause.** `pm_anchorage` is vanilla's *undeveloped-port* base PM. The 1836 start has ports on it.
`convert_history.ps1` matches a factory's active main PM against each tier's `vanilla_pm` (port = basic /
industrial / modern) — `pm_anchorage` matches none, so the block is left **unchanged** (still
`building_port` + `pm_anchorage`). But `building_port` is now our rung 1 (PMG `pmg_main_port_basic`, no
`pm_anchorage`), so the activated PM is invalid for it.

**Fix.** New per-tier **`vanilla_pm_aliases`** (list) in the config + `history_lib.ps1`: extra vanilla main
PMs that also map to that tier. Set port rung 1 `vanilla_pm_aliases = ["pm_anchorage"]`, so undeveloped ports
convert to our basic port (rung 1). Verified: 0 `pm_anchorage` left; conversion 604→694.

**Detect/prevent.** After tiering any building, check the 1836 history for its **base/level-0 PM** (ports:
anchorage; some buildings have an inert base main PM) — it won't match a tier's `vanilla_pm` and will be
left invalid. Add it to that tier's `vanilla_pm_aliases`. The converter's `unmapped` warning also flags it.

## 2026-07-18 — Known limitation: `is_production_method_active` checks on split main PMs (log noise + missed flavor)

**Symptom.** `error.log`: `is_production_method_active trigger [ Invalid Production Method 'pm_mechanized_workshops' / 'pm_electric_trains' / 'pm_diesel_trains' … ]` (a few each, more as the game runs).

**Root cause.** Theme #2 at scale. Vanilla industrialization/modernization **events, journal entries, and
scripted effects** (e.g. `save_industrialized_pm_building_and_state` in `common/scripted_effects`, used by
`events/pm_events.txt`) check `is_production_method_active = { building_type = building_X; production_method = pm_Y }`
where `pm_Y` is a **main** PM we split/renamed onto a separate tier building — so the base building no longer
has it, and the trigger errors and returns **false**.

**Impact.** Low: those checks fail → the flavor/journal content that detects "this building is industrialized/
modern" won't fire for our tiered buildings. **No crashes.** Long-standing for manufacturing (since the v0.1
split); railway variants arrived with Phase 2. **Not fixed** — a comprehensive fix means owning
`scripted_effects` / `scripted_triggers` / `journal_entries` / `events` and rewriting every such check to our
tier structure (check for our tier *building* instead of the old main PM). Deferred pending a decision on
whether the affected content is worth it.

## 2026-07-17 — Gated secondary PMs stopped working (bone china / elastics / precision tools)

**Symptom.** After the tier split, secondary PMs that were gated behind a primary PM became permanently
unavailable — e.g. **Bone China** could not be selected on the Crystal Glassworks (glass rung 3).

**Root cause.** Three vanilla secondaries are gated by
**`unlocking_production_methods = { <vanilla main PM> }`** — only available when one of those *main* PMs is
present in the building:

| Secondary | gated behind (vanilla main PM) | should appear on |
|---|---|---|
| `pm_bone_china` (glass porcelain) | `pm_crystal_glass`, `pm_houseware_plastics` | glass rungs 3, 4 |
| `pm_elastics` (textile luxury) | `pm_sewing_machines`, `pm_electric_sewing_machines` | textile rungs 3, 4 |
| `pm_precision_tools` (furniture luxury) | `pm_lathe`, `pm_mechanized_workshops` | furniture rungs 2, 3 |

The split renamed those main PMs (`pm_crystal_glass` → `pm_main_glass_crystal`) and moved each into its own
building, so the gate referenced a PM that is **never present** in the tier building → the secondary
silently locked. (Theme #2.)

**Fix.** The gate lives inside the vanilla PM, and V3 rejects cross-file PM redefine, so the builder now
**whole-file-replaces `common/production_methods/01_industry.txt`**: it copies vanilla verbatim but, for
every `unlocking_production_methods` list, **appends our tier `pm_key`** for each split vanilla main PM it
references (map `vanilla_pm → pm_key`, built from the config). The secondary then unlocks at exactly the
tiers whose main PM satisfied it in vanilla. Scope: exactly 3 PMs, all in `01_industry.txt` (06/11 have
none). Verified: 106 PMs preserved, untouched PMs byte-identical, gates correctly extended, LINT 53/53
(the linter reads vanilla + `zzz`, not the owned copy).

**Detect/prevent.** After a patch or when splitting a new chain, grep vanilla `common/production_methods`
for `unlocking_production_methods` and check whether any listed PM is one we split. The builder's remap now
handles any such gate automatically on rebuild — but only for files it owns (currently `01_industry.txt`);
if a gated secondary appears in another PM file, own that file too.

---

## 2026-07-17 — Shipyards make clippers but navies can't be built or maintained

**Symptom.** After the shipyard split, shipyards still produced **clippers**, but **navies would not build**,
and existing 1836 navies **decayed over time from missing maintenance**.

**Root cause.** The base shipbuilding PMs carry a **country modifier on the same PM that outputs
clippers/steamers**:

```
pm_basic_shipbuilding = {
    country_modifiers = { workforce_scaled = { country_ship_construction_add = 5 } }   # <-- naval capacity
    building_modifiers = { workforce_scaled = { ... goods_output_clippers_add = 40 } }
}
```

`country_ship_construction_add` (basic 5 / complex 10 / metal 15 / arc 20) is the capacity that **builds and
maintains navies**. Our PM emitter only copied goods/employment/pollution, so it **dropped the
`country_modifiers` block** → shipyards granted **zero** ship construction. (Theme #1.)

**Why it was hard to find.** `country_ship_construction_add` is a **country modifier, not a good**, so it was
invisible to every goods-based search. Dead ends ruled out along the way: `clippers` is an **`industrial`**
good (trade convoys / fishing / ports), *not* a naval-unit good; there are **no naval `combat_unit_types`**;
the naval buildings (`naval_administration`/`fortification`/`logistics_center`) consume
small_arms/artillery/steel, not ship goods. The capacity comes solely from the shipbuilding PMs' country
modifier.

**Fix.** New per-tier **`ship_construction`** config field → emitted as
`country_modifiers { workforce_scaled { country_ship_construction_add = N } }`; set **5 / 10 / 15 / 20** on
the four shipyard tiers. Audited every tiered `vanilla_pm` for `country_modifiers` / unhandled
`state_*_add`: **the shipyard chain is the only one affected**.

**Detect/prevent.** This is the canonical Theme-#1 case: the emitter whitelist dropped a modifier. When
tiering any building, dump its `vanilla_pm`s and look for modifier blocks the emitter doesn't carry.

**⚠ SEQUEL (2026-08-05).** The advice above — *drop the filter, the good's key is on every line, filter at
analysis time* — was rediscovered the hard way at a cost of three probe runs, because this file was not
consulted before instrumenting. A second, **quieter** variant of the same trap was found in the process
and is written up in TESTBED_METRICS §3.3.1: putting the goods accessor inside a `debug_log` **string**
rather than in script position parses and links cleanly, logs nothing anywhere, and simply makes the whole
on_action produce **no output** — plain-string fences on the same effect included. Line-level fencing does
not contain it; probe an unverified data function in an on_action of its own.
