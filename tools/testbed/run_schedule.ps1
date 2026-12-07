<#
  run_schedule.ps1 - run an ordered SCHEDULE of testbed runs from a JSON file.

  This is the entry point for all measurement. It owns the loop:
      schedule JSON  ->  build each run's mod via build.ps1  ->  run it  ->  harvest
  Nothing else should invoke the builder to produce test data; going straight to build.ps1
  bypasses the record of what was built and why.

  The runs list is EXPLICIT and ORDERED, so any sequence works, including repeats and
  alternation:  A@1841, B@1841, A@1841, B@1846, B@1846, B@1846.
  Every run records its index in the schedule, and the schedule JSON is copied verbatim into
  the session folder, so a result can always be traced back to the exact plan that produced it.

  Usage (from a console you can type into - see CONTROL below):
    powershell -ExecutionPolicy Bypass -File tools\testbed\run_schedule.ps1 -Schedule tools\testbed\schedules\example.json
    ... -WhatIf     print the plan, the builds it implies and a time estimate; launch nothing
    ... -KeepMods   keep the mod_sched_<setup>\ folders (default: deleted when the schedule ends)

  OUTPUT - tools\testbed\sessions\<stamp>_<label>\
    schedule.json      the plan, verbatim
    session.json       what ran, per run, with status
    session.log        the driver's log
    markets_all.tsv    ALL runs, each row prefixed run_index + setup  <- the cross-run aggregate
    runNNN_<setup>\    one folder per run: build.log, build_state.json, telemetry.json, run.log,
                       meta.json, markets.tsv, events.tsv, harness.log, logs_live\, logs\
  A run folder is FLAT (the observer writes straight into it): there is no extra run01\ level and
  no per-run copy of the aggregate - one run's results live in exactly one place.

  CONTROL, while running:
    [p] pause    [r] resume    [s] stop after this run    [x] stop now
  Pause suspends the watchdog AND crash detection, so a paused session is never mistaken for a
  crash. The runner cannot pause the GAME - pause it yourself; on resume the runner checks
  whether victoria3.exe is still up: if it is, it just keeps watching; if it is gone, it
  resumes that run from its last autosave.

  SCHEDULE FORMAT
  {
    "schedule_version": 1,
    "label": "be-sweep-1",
    "defaults": { "tags": ["GBR","FRA"], "metrics": ["market_goods"],
                  "autosave_interval": "five_year", "timeout_minutes": 360 },
    "setups": {
      "vanilla": { "kind": "control" },
      "A":       { "kind": "config", "config": "config/mod_config.json" },
      "B":       { "kind": "config", "config": "config/mod_config.be_minus10.json", "lint": false }
    },
    "runs": [
      { "setup": "A",       "until": "1841.1.1" },
      { "setup": "vanilla", "until": "1841.1.1", "dump_dates": ["1838.1.1","1840.1.1"] }
    ]
  }
  A run's dump_dates default to 1 January of the year before `until`. Relative paths resolve
  against the repo root. `kind: recipe` (ordered solver steps) is deliberately NOT implemented
  yet - see the note at Resolve-Setup.
  `kind: release` (config optional, default config/mod_config.json) builds the PLAYER build
  (build.ps1 -Release) and runs it with no telemetry: a crash / stall / load check of what ships,
  never a measurement - it yields the save summaries, the wall clock and the error log, no markets.
  `kind: external` (2026-11-15) is SOMEONE ELSE'S MOD as an arm: `{ "kind": "external", "mod": "C:/claude-code/pmr_0.4.0" }`.
  The scheduler builds the telemetry-only control mod exactly as for `kind: control` and the observer loads the named
  folder before it (run_observer -ExtraModPaths), so the arm is that mod + our instrument and nothing else of ours.
  `mod` must be a FROZEN copy: a folder under steamapps\workshop is refused, because Steam can update it while the batch
  plays. Its layout fingerprint (file names + sizes) is taken when the schedule starts and checked before every run; an
  optional `layout_sha256` in the setup pins it to a known copy. Never a control, never a book of ours: build_state.json
  records `arm: external+<mod id>` and the mod's metadata under `external_mods`.

  THE SAME-BOOK GATE (2026-11-17; landmine L54, BALANCE_FRAMEWORK 10.118; tools\testbed\lib_same_book.ps1). A run on an arm
  that builds a book of ours (`kind: config` or `kind: release`) whose `until` is before the full span, 1936.1.1, THROWS at
  plan time - before preflight, the estimate and any build, and under -WhatIf - unless it is a PROBE ("probe": "syntax" |
  "performance" on the run or in defaults; any book; readers drop it) or a CHECKPOINT LEG ("checkpoint": true on the run: the
  first leg of a full-span run on this book, its last save kept, to be continued to the full span). The schedule key
  `full_until` may be absent or say 1936.1.1; any other value throws (the span is not a lever). A CONTINUATION
  (continue_save) must name its `parent` run and is verified to build the parent's book: config and tree-twin sha256, game
  version, nothing changed among the paths the build reads since the parent's commit, and after the build the mod's layout
  fingerprint; on a `kind: external` arm, the third-party mod's layout fingerprint must be the parent's. Each run's
  build_state.json records `run_kind` (full | checkpoint | probe:syntax | probe:performance | continuation | short) and
  `full_until`.
#>
[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)][string] $Schedule,
    [string] $OutRoot = "",
    # keep the mod_sched_<setup>\ folders this builds (default: delete them when the schedule ends;
    # they are ~1.7 MB each and fully reproducible from the setup's config)
    [switch] $KeepMods,
    [switch] $WhatIf,
    # ⭐ THE SAVEGAME INSTRUMENT (ROADMAP step 3.5). Stage A (archive) AND stages B-D (melt / extract /
    # reap) both run CONCURRENTLY with the game, so a save is summarised and deleted minutes after it is
    # written instead of tens of gigabytes standing until the run ends (user ruling, 2026-08-11). At
    # yearly cadence that holds the queue near zero; at quarterly it is the difference between ~16 GB and
    # ~nothing per run. A final synchronous drain always follows the run, so a dead watcher costs
    # nothing but time.
    # ⚠ The concurrent melt costs ~5 s of ONE core per save, on a 20-core machine against a mostly
    # single-threaded engine. Measured negligible (FINDINGS F217 §1). `-HarvestWorkers 0` restores the old
    # drain-between-runs shape for a batch that needs the machine perfectly quiet.
    [switch] $NoSaveHarvest,
    [int]    $HarvestWorkers = 4,
    # keep every archived save instead of reaping it once its summary verifies (needs ~16 GB per run)
    [switch] $KeepSaves,
    # ⭐ L21 — HOW LONG A BUILD MAY TAKE BEFORE IT IS KILLED AND THE SCHEDULE ABORTS.
    # A build is ~7 s. On 2026-08-18 one failed in 3 s and the scheduler hung for 6 h 40 min without
    # ever reaching its own exit-code test, costing the whole window (TESTBED_LANDMINES L21). The
    # blocking mechanism was never identified, so this bounds the build rather than diagnosing it.
    # 10 minutes is ~85x the normal build and still releases the machine the same morning.
    [int]    $BuildTimeoutMinutes = 10,
    # ⭐ THE RED-FLAG FEED IS ON BY DEFAULT (user-ruled 2026-10-03, BALANCE_FRAMEWORK §10.94): every run logs `market_goods_wide` on
    # 1 July of every year on the eleven telemetry tags, so ledger/input_price_flags.mjs can read a 2-year stretch from the order books.
    # This switch drops it, for a re-run whose telemetry must match an old batch byte for byte. Not for saving log lines.
    [switch] $NoRedFlagFeed,
    # ⭐ THE DOWNSIZE FEED IS ON BY DEFAULT (user, 2026-10-30, FINDINGS F260): every telemetry run carries the metric `downsizing`, a
    # monthly poll that logs each level a producing building loses while understaffed (telemetry v15, read with
    # ledger/downsize_telemetry.mjs). This switch drops it for the whole schedule; the schedule key `downsize_feed: false` (run, else
    # defaults) drops it for one run - the A/B of its own cost. TO TURN IT OFF FOR GOOD: flip $DOWNSIZE_FEED_DEFAULT below.
    [switch] $NoDownsizeFeed,
    # ⭐ THE MACHINE-LOAD MONITOR IS ON BY DEFAULT (2026-10-06, BACKLOG G): tools/testbed/machine_monitor.ps1 runs beside the whole session
    # and writes <session>\machine_load.tsv every 20 s (the game's CPU per in-game year, other load, P/E-core load, a canary, memory),
    # read with ledger/machine_load.mjs. It touches no build, telemetry or game. This switch drops it.
    [switch] $NoMachineMonitor
)

$ErrorActionPreference = "Stop"
Set-StrictMode -Version 2.0

$Repo     = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
$Observer = Join-Path $PSScriptRoot "run_observer.ps1"
$Builder  = Join-Path $Repo "tools\build.ps1"
$Utf8     = New-Object System.Text.UTF8Encoding($false)

if (-not (Test-Path $Schedule)) { throw "schedule not found: $Schedule" }
$schedRaw = Get-Content $Schedule -Raw -Encoding UTF8
$sched    = $schedRaw | ConvertFrom-Json

# "1886.1.1" -> 18860101, for ordering. Returns 0 if unparseable, so a missing date can never make a
# run look like it reached its target. ⚠ A COPY of run_observer.ps1's helper, deliberately: the observer
# runs its whole body on import, so it cannot be dot-sourced for one function. Eight lines duplicated
# beats executing a game driver to borrow a parser.
function ConvertTo-DateNum {
    param([string]$D)
    if (-not $D) { return 0 }
    $p = "$D".Split('.')
    if ($p.Count -lt 3) { return 0 }
    return ([int]$p[0]) * 10000 + ([int]$p[1]) * 100 + ([int]$p[2])
}

function Val {
    param($Obj, [string]$Name, $Default)
    if ($null -eq $Obj) { return $Default }
    $names = @($Obj.PSObject.Properties | ForEach-Object { $_.Name })
    if ($names -contains $Name -and $null -ne $Obj.$Name) { return $Obj.$Name }
    return $Default
}
function RepoPath {
    param([string]$P)
    if (-not $P) { return "" }
    if ([System.IO.Path]::IsPathRooted($P)) { return $P }
    return (Join-Path $Repo $P)
}
# L54, the same-book gate: functions only, nothing runs on import (see that file's header and the gate below the plan loop)
. (Join-Path $PSScriptRoot 'lib_same_book.ps1')

$label    = Val $sched "label" "schedule"
$defaults = Val $sched "defaults" $null
$setups   = Val $sched "setups" $null
$runs     = @(Val $sched "runs" @())
if (-not $setups)      { throw "schedule has no 'setups'" }
if ($runs.Count -lt 1) { throw "schedule has no 'runs'" }

$defTags     = @(Val $defaults "tags" @("GBR","FRA"))
$defMetrics  = @(Val $defaults "metrics" @("market_goods"))
$defAutosave = Val $defaults "autosave_interval" "five_year"
$defTimeout  = [int](Val $defaults "timeout_minutes" 360)
$defDumps    = @(Val $defaults "dump_dates" @())

# ⭐ THE RED-FLAG FEED (user-ruled 2026-10-03, BALANCE_FRAMEWORK §10.94): "Add yearly market_goods_wide for the eleven tags to every schedule
# from now on." The input-price red flags (HIGH: ≥ 1.70 × base for ≥ 2 years; SWING: a ≥ 0.5 × base swing within 3 years on < 10 units a week of
# supply) need a reading a year; the decadal dump dates resolve nothing. So every run carries `market_goods_wide` on 1 July of every year from
# 1836 to the year before `until` (July: clear of the January dumps and their phases, the canon_ports_n2 precedent) on the eleven tags of
# tools/testbed/ledger/lib_markets.mjs — ONE definition of the list, read from there. MERGED with any wide_dates / wide_tags a schedule sets
# (a union; the emitter takes one tag list for all wide dates, so a schedule's own longer list also covers the July readings). ~50 lines a market
# a year, ≤ 11 markets: bounded at any end date (L3). `-NoRedFlagFeed` drops it. Since 2026-12-07 the feed also carries WIDE_FEED_EXTRA_TAGS
# (eight more large markets, China first: the 1836 goal's shortage test, BALANCE_FRAMEWORK §10.146) — 19 markets, ~950 lines a reading date.
$RedFlagTags = @()
if (-not $NoRedFlagFeed) {
    $lm = Get-Content (Join-Path $Repo 'tools\testbed\ledger\lib_markets.mjs') -Raw -Encoding UTF8
    $mt = [regex]::Match($lm, "export const TELEMETRY_TAGS\s*=\s*\[([^\]]*)\]")
    if (-not $mt.Success) { throw "red-flag feed: TELEMETRY_TAGS not found in tools\testbed\ledger\lib_markets.mjs - the one tag list moved" }
    $RedFlagTags = @([regex]::Matches($mt.Groups[1].Value, "'([A-Z]{3})'") | ForEach-Object { $_.Groups[1].Value })
    if ($RedFlagTags.Count -lt 8) { throw "red-flag feed: read only $($RedFlagTags.Count) tag(s) from TELEMETRY_TAGS - refusing a feed that would miss the majors" }
    # ⭐ The large markets beside the eleven (BALANCE_FRAMEWORK §10.146, 2026-12-07: the 1836 goal's shortage test must see China's market):
    # WIDE_FEED_EXTRA_TAGS in the same file. The red-flag readers keep to the eleven; start_fidelity.mjs reads them all.
    $mx = [regex]::Match($lm, "export const WIDE_FEED_EXTRA_TAGS\s*=\s*\[([^\]]*)\]")
    if (-not $mx.Success) { throw "wide feed: WIDE_FEED_EXTRA_TAGS not found in tools\testbed\ledger\lib_markets.mjs - the list moved" }
    $RedFlagTags = @(@($RedFlagTags) + @([regex]::Matches($mx.Groups[1].Value, "'([A-Z]{3})'") | ForEach-Object { $_.Groups[1].Value }) | Select-Object -Unique)
}
# The downsize feed's default for a run that does not say (`downsize_feed` in the run or the defaults); -NoDownsizeFeed overrides all.
$DOWNSIZE_FEED_DEFAULT = $true
function Get-RedFlagDates {
    param([string]$Until)
    $u = $Until.Split('.'); $uy = [int]$u[0]; $um = [int]$u[1]
    $out = @(); for ($y = 1836; ($y -lt $uy) -or ($y -eq $uy -and $um -gt 7); $y++) { $out += "$y.7.1" }
    return $out
}

# ---- L16: A `defaults` KEY THAT IS HONOURED FOR SOME FIELDS AND SILENTLY DROPPED FOR OTHERS --------
# `dump_dates` used to be read from the RUN ONLY, with no $defaults fallback - unlike `tags` and
# `metrics` sitting on the very next lines. So a defaults-level dump_dates was accepted by the JSON,
# read by nothing, and every run quietly fell back to ONE computed dump date instead of the twelve
# that were asked for: a per-decade series silently becomes a single endpoint, and the run looks like
# the METRIC failed rather than the plumbing. The fallback above closes it.
# ⚠ THE GUARD MATTERS MORE THAN THE FIX. The next key added to `defaults` will have the same hazard,
# so this refuses to start on any defaults key the scheduler does not actually thread through - and
# it names the key. A comment sitting on the right line did not stop this happening the first time
# (TESTBED_LANDMINES L5 makes the same point about spec keys); a check that throws does.
# ⚠ This list must match what the plan-building loop below ACTUALLY reads from $defaults — it held
# a dead 'wages_markets' (nothing ever read it) while omitting six keys the loop does thread
# (wage_pop_markets, breakdown_*, wide_*, origin_goods), so a defaults-level breakdown_dates threw
# here despite working. Reconciled 2026-08-21; wage_pop_endpoints added with telemetry v14.
$KNOWN_DEFAULT_KEYS = @('tags','metrics','autosave_interval','timeout_minutes','dump_dates',
                        'wage_pop_markets','wage_pop_endpoints','breakdown_dates','breakdown_tags',
                        'wide_dates','wide_tags','origin_goods','game_args','no_dlc','frozen_minutes','downsize_feed',
                        'probe')   # L54: read by Get-SameBookPlan (lib_same_book.ps1), run else defaults
if ($defaults) {
    $unknown = @($defaults.PSObject.Properties | ForEach-Object { $_.Name } |
                 Where-Object { $KNOWN_DEFAULT_KEYS -notcontains $_ -and $_ -notlike '_*' })
    if ($unknown.Count) {
        throw ("L16: schedule 'defaults' carries key(s) the scheduler does not thread through: " +
               ($unknown -join ', ') +
               ". A defaults key that nothing reads is accepted silently and changes nothing, which reads as a failed METRIC rather than failed plumbing. Either move it to each run, or thread it through and add it to `$KNOWN_DEFAULT_KEYS. (Keys prefixed with _ are treated as comments.)")
    }
}

# The layout fingerprint of a mod folder: sha256 over every file's relative path and size, first 16 hex digits. ⚠ A COPY of
# run_observer.ps1's Get-DirFingerprint (the observer cannot be dot-sourced, see ConvertTo-DateNum above); the two must stay the
# same algorithm, so the value checked here is the value build_state.json records.
function Get-ModLayoutSha {
    param([string]$Dir)
    $sb = New-Object System.Text.StringBuilder
    foreach ($f in (@(Get-ChildItem -LiteralPath $Dir -Recurse -File) | Sort-Object FullName)) {
        $null = $sb.Append($f.FullName.Substring($Dir.Length)).Append(':').Append($f.Length).Append(';')
    }
    $sha  = [System.Security.Cryptography.SHA256]::Create()
    $hash = ($sha.ComputeHash([System.Text.Encoding]::UTF8.GetBytes($sb.ToString())) | ForEach-Object { $_.ToString("x2") }) -join ""
    $sha.Dispose()
    return $hash.Substring(0, 16)
}
# kind 'external': setup name -> @{ Path; Sha } as found when the schedule starts; Resolve-Setup re-checks the Sha before every run
$ExternalMods = @{}

# ---- validate everything BEFORE building or launching anything ----
$setupNames = @($setups.PSObject.Properties | ForEach-Object { $_.Name })

# ⚠ SETUP SHAPE IS VALIDATED HERE, NOT LAZILY IN Resolve-Setup. Resolve-Setup runs per run, inside the
# execution loop and AFTER the -WhatIf return - so a malformed setup used only by the last run of an
# overnight schedule was not reported until that run began, hours in, and -WhatIf could not surface it
# at all. This header says "validate everything BEFORE building or launching anything"; it now does.
foreach ($sn in $setupNames) {
    $sp = $setups.$sn
    $sk = Val $sp "kind" "config"
    $sc = Val $sp "config" $null
    switch ($sk) {
        "control" {
            if ($sc) { throw "setup '$sn': kind 'control' takes no 'config' - a control arm carries no gameplay content. Use kind 'overlay' for vanilla + one declared change." }
        }
        "overlay" {
            if (-not $sc) { throw "setup '$sn': kind 'overlay' requires a 'config' naming what the overlay is" }
            if (-not (Test-Path (RepoPath $sc))) { throw "setup '$sn': config not found: $(RepoPath $sc)" }
        }
        "config"  {
            if ($sc -and -not (Test-Path (RepoPath $sc))) { throw "setup '$sn': config not found: $(RepoPath $sc)" }
        }
        "release" {
            if ($sc -and -not (Test-Path (RepoPath $sc))) { throw "setup '$sn': config not found: $(RepoPath $sc)" }
        }
        "external" {
            # someone else's mod + our telemetry-only build (2026-11-15). No book of ours may ride along: that would be two treatments.
            if ($sc) { throw "setup '$sn': kind 'external' takes no 'config' - the arm is the third-party mod + telemetry and nothing of ours" }
            $sm = [string](Val $sp "mod" "")
            if (-not $sm) { throw "setup '$sn': kind 'external' requires 'mod', the path of a frozen copy of the third-party mod" }
            $smAbs = (RepoPath $sm).TrimEnd('\', '/') -replace '/', '\'
            if (-not (Test-Path -LiteralPath (Join-Path $smAbs '.metadata\metadata.json'))) { throw "setup '$sn': no .metadata\metadata.json under $smAbs - not a Victoria 3 mod folder" }
            if ($smAbs -match '(?i)\\steamapps\\workshop\\') { throw "setup '$sn': 'mod' points into the Steam Workshop folder ($smAbs). Steam can update a subscribed mod while the batch plays, splitting the arm; copy it to a frozen folder (e.g. C:\claude-code\<mod>_<version>) and name that." }
            $smSha = Get-ModLayoutSha $smAbs
            $want = [string](Val $sp "layout_sha256" "")
            if ($want -and $want -ne $smSha) { throw "setup '$sn': the mod at $smAbs has layout fingerprint $smSha, the schedule pins $want - this is not the copy the schedule was written for" }
            $ExternalMods[$sn] = @{ Path = $smAbs; Sha = $smSha }
        }
        "recipe"  { throw "setup '$sn': kind 'recipe' is not implemented yet - use kind 'config' with a prepared config file" }
        default   { throw "setup '$sn': unknown kind '$sk'" }
    }
}

$plan = @()
$i = 0
foreach ($r in $runs) {
    $i++
    $sid = Val $r "setup" ""
    if (-not $sid)                      { throw "run #$i has no 'setup'" }
    if ($setupNames -notcontains $sid)  { throw "run #$i references unknown setup '$sid'" }
    $until = Val $r "until" ""
    if ($until -notmatch '^\d{3,4}\.\d{1,2}\.\d{1,2}$') { throw "run #$i has a bad 'until' date: '$until'" }
    $dumps = @(Val $r "dump_dates" $defDumps)   # L16: defaults-level dump_dates is now honoured
    if ($dumps.Count -eq 0) { $dumps = @("$([int]$until.Split('.')[0] - 1).1.1") }   # year before `until`
    foreach ($d in $dumps) {
        if ($d -notmatch '^\d{3,4}\.\d{1,2}\.1$') { throw "run #$i dump date '$d' must be the 1st of a month (on_monthly_pulse only fires then)" }
    }
    # the red-flag feed (above): merged into what the run asks for, never replacing it
    $runMetrics = @(Val $r "metrics" $defMetrics)
    $runWideDates = @(Val $r "wide_dates" @(Val $defaults "wide_dates" @()))
    $runWideTags  = @(Val $r "wide_tags"  @(Val $defaults "wide_tags"  @()))
    $feedDates = @(); if (-not $NoRedFlagFeed) { $feedDates = @(Get-RedFlagDates $until) }
    if ($feedDates.Count) {
        if ($runMetrics -notcontains 'market_goods_wide') { $runMetrics += 'market_goods_wide' }
        $runWideDates = @(@($runWideDates) + $feedDates | Select-Object -Unique)
        $runWideTags  = @(@($runWideTags) + $RedFlagTags | Select-Object -Unique)
    }
    # the downsize feed (above): added to what the run asks for, unless switched off; a run that names `downsizing` itself keeps it
    $dzFeed = (-not $NoDownsizeFeed) -and [bool](Val $r "downsize_feed" (Val $defaults "downsize_feed" $DOWNSIZE_FEED_DEFAULT))
    if ($dzFeed -and $runMetrics -notcontains 'downsizing' -and $runMetrics -notcontains 'downsize_probe') { $runMetrics += 'downsizing' }
    $plan += [ordered]@{
        index = $i; setup = $sid; until = $until; dump_dates = $dumps
        tags = @(Val $r "tags" $defTags); metrics = $runMetrics
        red_flag_feed = $feedDates.Count
        downsize_feed = $dzFeed
        # Which markets get PER-POP lines (metric `wages`): group -> successor chain. An OBJECT, so
        # it is passed through as-is rather than through the array-coercing Val defaults above.
        # ⚠ Both lookups are guarded: this script runs under StrictMode, where reading a property an
        # object does not have is a terminating error, not $null. A schedule that simply omits this
        # field is the NORMAL case (the metric has its own default), so an unguarded
        # `$defaults.wage_pop_markets` aborts every such schedule before its first run.
        wage_pop_markets = $(
            if     ($r.PSObject.Properties.Name -contains 'wage_pop_markets')        { $r.wage_pop_markets }
            elseif ($defaults -and $defaults.PSObject.Properties.Name -contains 'wage_pop_markets') { $defaults.wage_pop_markets }
            else   { $null })
        # ⚠ EVERY TELEMETRY SPEC KEY MUST BE LISTED HERE OR IT IS SILENTLY DROPPED. The plan entry is
        # the only thing that reaches the builder; a key present in the schedule JSON but absent here
        # simply never arrives, the mod builds without that block, and the run looks like the metric
        # failed rather than like the plumbing did. That cost a probe run on 2026-08-05 (the sparse
        # breakdown and wide sweep both emitted nothing until these four were added). Same guarded
        # lookup as wage_pop_markets, for the same StrictMode reason.
        #
        # ⚠ THIS COMMENT WAS ALREADY HERE AND `origin_goods` STILL SLIPPED THROUGH - it was read by
        # Read-TelemetrySpec, requested by three schedules, and listed nowhere here, so every
        # scheduled origins run silently fell back to the hardcoded goods list. Found 2026-08-06 by
        # tools/preflight.ps1, which now checks this mechanically (landmine L5). A warning at the
        # right place is not a guardrail; the check is. Add the key BOTH here and in the spec writer
        # below, and preflight will confirm it.
        breakdown_dates = $(Val $r "breakdown_dates" @(Val $defaults "breakdown_dates" @()))
        breakdown_tags  = $(Val $r "breakdown_tags"  @(Val $defaults "breakdown_tags"  @()))
        wide_dates      = $runWideDates     # the schedule's own wide_dates (run, else defaults) ∪ the red-flag feed
        wide_tags       = $runWideTags      # the schedule's own wide_tags ∪ the eleven
        origin_goods    = $(Val $r "origin_goods"    @(Val $defaults "origin_goods"    @()))
        # v14: which dump dates carry the wages metric's per-pop sweep (both|first|last|none).
        # A scalar, so plain Val (no array coercion) is right.
        wage_pop_endpoints = $(Val $r "wage_pop_endpoints" (Val $defaults "wage_pop_endpoints" $null))
        autosave = Val $r "autosave_interval" $defAutosave
        timeout  = [int](Val $r "timeout_minutes" $defTimeout)
        # extra game launch arguments (space-separated string, run else defaults) -> run_observer -ExtraGameArgs (2026-10-08)
        game_args = [string](Val $r "game_args" (Val $defaults "game_args" ""))
        # ⭐ the no-DLC load test (2026-10-26): every installed DLC disabled for the run (run else defaults) -> run_observer -DisableAllDlc
        no_dlc = [bool](Val $r "no_dlc" (Val $defaults "no_dlc" $false))
        # L41 (2026-10-28): minutes of an unmoving in-game date, game running, before the observer stops the game and resumes the run from
        # its autosaves (run else defaults) -> run_observer -FrozenMinutes; 0 disables; unset = the observer's default (15)
        frozen_minutes = (Val $r "frozen_minutes" (Val $defaults "frozen_minutes" $null))
        # ⭐ A CONTINUATION (2026-10-11): play on from a NAMED save instead of a fresh 1836 game -> run_observer -ContinueSave (fed under
        # the engine's pointer title, the L32 feeder's move) + -ContinueExpectAfter (the landing guard) + -PriorWallSeconds (the parent's
        # play, so meta.wall_seconds is the whole campaign). `parent` (<session>/<run>) is provenance only, written to continuation.json.
        # RUN-level keys only: a continuation names its own save.
        continue_save         = [string](Val $r "continue_save" "")
        continue_expect_after = [string](Val $r "continue_expect_after" "")
        prior_wall_seconds    = [double](Val $r "prior_wall_seconds" 0)
        parent                = [string](Val $r "parent" "")
        # the defines-probe continuation (2026-11-26, lib_same_book.ps1): a control save played on under a defines-only overlay
        defines_probe         = [bool](Val $r "defines_probe" $false)
        # the recipe-probe continuation (2026-11-27, BALANCE_FRAMEWORK 10.118.2): a book's save under a book differing only in recipes
        recipe_probe          = [bool](Val $r "recipe_probe" $false)
        probe_ai              = [bool](Val $r "probe_ai" $false)   # ... widened to ai_defines / pm_ai_value (10.118.3)
        # L54, the same-book gate: filled below the loop from Get-SameBookPlan (lib_same_book.ps1), which reads `probe` (run, else
        # defaults), `checkpoint` (run) and the schedule's `full_until`. `same_book` holds a continuation's verified parent.
        run_kind = ""; full_until = ""; checkpoint = $false; same_book = $null
    }
    $cs = $plan[-1].continue_save
    if ($plan[-1].defines_probe -and -not $cs) { throw "run #${i}: defines_probe is a form of continuation - it needs continue_save + parent" }
    if ($cs) {
        $abs = if ([System.IO.Path]::IsPathRooted($cs)) { $cs } else { Join-Path (Split-Path (Split-Path $PSScriptRoot -Parent) -Parent) $cs }
        if (-not (Test-Path -LiteralPath $abs)) { throw "run #$i continue_save not found: $abs" }
        if ($plan[-1].continue_expect_after -notmatch '^\d{3,4}\.\d{1,2}\.\d{1,2}$') { throw "run #${i}: a continuation needs continue_expect_after (the landing guard)" }
        $plan[-1].continue_save = $abs
    }
}

# ---- L54: THE SAME-BOOK GATE (user-ruled 2026-11-17, BALANCE_FRAMEWORK 10.118) - BEFORE preflight, the estimate and any build,
#      and before the -WhatIf return, so -WhatIf shows it. "Everything other than syntax-measuring or performance probes ... must be
#      measured on the exact same books as the full runs", "by machinery, that there's no separate 'shorter run book' at all".
#      Get-SameBookPlan THROWS on a run on an arm that builds a book of ours (kind config or release) that stops before the full
#      span and is neither a probe nor a checkpoint leg, and on a `full_until` other than 1936.1.1 (the span is not a lever);
#      Assert-SameBookContinuation THROWS on a continuation that would not build its parent's book - or, on a third-party arm,
#      would not load the parent's copy of that mod. Both live in lib_same_book.ps1, which preflight's Test-LmL54 runs against
#      the fixture schedules - the same code, not a copy.
$sbPlan = @(Get-SameBookPlan -Sched $sched -NoSaveHarvest:$NoSaveHarvest -DefaultAutosave $defAutosave)
if ($sbPlan.Count -ne $plan.Count) { throw "L54: the same-book gate judged $($sbPlan.Count) run(s) of a $($plan.Count)-run plan - lib_same_book.ps1 and the plan loop disagree" }
$FullUntil = [string]$sbPlan[0].full_until
for ($k = 0; $k -lt $plan.Count; $k++) {
    $plan[$k]['run_kind']   = [string]$sbPlan[$k].run_kind
    $plan[$k]['full_until'] = [string]$sbPlan[$k].full_until
    $plan[$k]['checkpoint'] = [bool]$sbPlan[$k].checkpoint
}
$sbCount = @{}
foreach ($p in $plan) { $sbCount[$p.run_kind] = 1 + [int]$sbCount[$p.run_kind] }
Write-Host ("same-book gate (L54): {0} run(s) pass at full_until {1} - {2}" -f $plan.Count, $FullUntil, ((@($sbCount.Keys) | Sort-Object | ForEach-Object { "$_ x$($sbCount[$_])" }) -join ', '))
$SessionsRoot = Join-Path $PSScriptRoot "sessions"
function Get-SetupExternalMod {
    # kind 'external': the third-party mod's path and the layout fingerprint taken when this schedule started ($ExternalMods, filled
    # by the setup validation above and re-checked by Resolve-Setup before every run); empty for every other kind
    param([string]$Id)
    if ($ExternalMods.ContainsKey($Id)) { return $ExternalMods[$Id] }
    return @{ Path = ""; Sha = "" }
}
function Get-SetupConfigPath {
    # the config a setup builds, as Resolve-Setup resolves it ('' for the arms that build no book of ours)
    param($Spec)
    switch ([string](Val $Spec "kind" "config")) {
        "config"  { return (RepoPath (Val $Spec "config" "config/mod_config.json")) }
        "release" { return (RepoPath (Val $Spec "config" "config/mod_config.json")) }
        "overlay" { return (RepoPath (Val $Spec "config" "")) }
        default   { return "" }
    }
}
foreach ($p in $plan) {
    if (-not $p.continue_save) { continue }
    $sp = $setups.$($p.setup)
    $xm = Get-SetupExternalMod $p.setup
    $p['same_book'] = Assert-SameBookContinuation -Index $p.index -SetupId $p.setup -SetupKind ([string](Val $sp "kind" "config")) -DefinesProbe:([bool]$p.defines_probe) -RecipeProbe:([bool]$p.recipe_probe) -ProbeAi:([bool]$p.probe_ai) -DefinesOverlay $(if ([string](Val $sp "defines_overlay" "")) { [string](RepoPath (Val $sp "defines_overlay" "")) } else { "" }) `
                          -ConfigPath (Get-SetupConfigPath $sp) -Parent $p.parent -Repo $Repo -SessionsRoot $SessionsRoot `
                          -ExternalPath $xm.Path -ExternalSha $xm.Sha
}

# ---- PREFLIGHT, repo half, BEFORE the estimate is printed ----
# Game time is the one cost that cannot be recovered. The per-build half of preflight runs inside
# build.ps1 and would catch an emitted landmine anyway - but it would catch it after this script has
# already announced an 8-hour estimate. The repo-level entries (a spec key the scheduler drops,
# telemetry changed without a schema bump, an unfiltered log reader) need no built mod, so they gate
# here in about two seconds. See TESTBED_LANDMINES.md.
& (Join-Path (Split-Path $PSScriptRoot -Parent) 'preflight.ps1') -RepoOnly -Quiet
if ($LASTEXITCODE -ne 0) {
    $global:LASTEXITCODE = 0
    throw "PREFLIGHT FAILED - see the landmine IDs above and TESTBED_LANDMINES.md. Nothing was built and nothing launched."
}
$global:LASTEXITCODE = 0

# ---- L20, per SETUP, still before the estimate. The repo-wide pass above only WARNS (it does not
#      know which config this batch will build); here every setup's own config is named, so a batch
#      pointed at an alternate with no paired tech_tree_options dies in two seconds instead of at
#      its first build - which on 2026-08-18 cost 6 h 40 min and produced zero runs.
foreach ($sname in @($setups.PSObject.Properties.Name)) {
    $scfg = Val $setups.$sname 'config' $null
    if (-not $scfg) { continue }
    & (Join-Path (Split-Path $PSScriptRoot -Parent) 'preflight.ps1') -RepoOnly -Only L20 -Config (RepoPath $scfg) -Quiet
    if ($LASTEXITCODE -ne 0) {
        $global:LASTEXITCODE = 0
        throw "PREFLIGHT FAILED (L20) for setup '$sname' - see above. Nothing was built and nothing launched."
    }
    $global:LASTEXITCODE = 0
}

# ---- plan report + estimate ----
$years = 0; foreach ($p in $plan) { $years += ([int]$p.until.Split('.')[0] - 1836) }
$estMin = [int]($years * 85 / 60)          # ~85 s per in-game year, measured on a 1836-1935 run
Write-Host ""
Write-Host "schedule '$label': $($plan.Count) run(s) over $($setupNames.Count) setup(s)"
foreach ($p in $plan) { Write-Host ("  #{0,-3} {1,-12} -> {2}   [{5}]   dumps: {3}{4}" -f $p.index, $p.setup, $p.until, ($p.dump_dates -join ', '), $(if ($p.no_dlc) { "   NO DLC" } else { "" }), $p.run_kind) }
if ($NoRedFlagFeed) { Write-Host "red-flag feed: OFF (-NoRedFlagFeed) - the input-price red flags will read only the dump dates and the save summaries" }
else { Write-Host ("red-flag feed: market_goods_wide on 1 July of every year on {0} tags ({1}); run #1 carries {2} reading date(s)" -f $RedFlagTags.Count, ($RedFlagTags -join ' '), $plan[0].red_flag_feed) }
$dzRuns = @($plan | Where-Object { $_.downsize_feed }).Count
Write-Host ("downsize feed: {0}" -f $(if ($NoDownsizeFeed) { "OFF (-NoDownsizeFeed)" } else { "the monthly downsizing poll on $dzRuns of $($plan.Count) run(s) (ledger/downsize_telemetry.mjs reads it)" }))
Write-Host ("machine monitor: {0}" -f $(if ($NoMachineMonitor) { "OFF (-NoMachineMonitor)" } else { "ON - machine_load.tsv beside the session (ledger/machine_load.mjs reads it)" }))
Write-Host ("estimate: ~{0:N1} h of game time (rough - late years run slower)" -f ($estMin / 60))
Write-Host ""
if ($WhatIf) { Write-Host "-WhatIf: nothing built, nothing launched."; return }

$stamp      = Get-Date -Format "yyyyMMdd_HHmmss"
if (-not $OutRoot) { $OutRoot = Join-Path $PSScriptRoot "sessions" }   # schedules/ holds SPECS; sessions/ holds RESULTS
$sessionDir = Join-Path $OutRoot "${stamp}_$label"
$null = New-Item -ItemType Directory -Force -Path $sessionDir
# the plan, verbatim, next to its results
Copy-Item $Schedule (Join-Path $sessionDir "schedule.json") -Force

$sessionLog = Join-Path $sessionDir "session.log"
function Log {
    param([string]$m, [string]$lvl = "INFO")
    $line = "[{0}] [{1}] {2}" -f (Get-Date -Format "HH:mm:ss"), $lvl, $m
    Write-Host $line
    # A log line is never worth the batch: Add-Content throws "Stream was not readable" while another process holds the
    # file open (a heartbeat's `grep -c 'SCHEDULE DONE' session.log`), and under $ErrorActionPreference = "Stop" that
    # would end the schedule. Same fix as run_observer's Write-Log (2026-09-07): retry briefly, then keep the console line only.
    for ($try = 1; $try -le 8; $try++) {
        try { Add-Content -Path $sessionLog -Value $line -Encoding utf8 -ErrorAction Stop; return }
        catch { Start-Sleep -Milliseconds (25 * $try) }
    }
    Write-Host "[log line not written to session.log after 8 tries - the file was held open by another process]"
}

# ---- L30 (2026-09-13): am I inside a Windows job object? A batch launched from the agent's tool shell sat in the
#      desktop app's job objects and died with the app at 18:45:29 on 2026-09-10, ten months short of run 1's end.
#      tools/testbed/launch_detached.ps1 creates this script through WMI, in no job at all, and proves it; this is
#      the belt to that brace. An ALERT, not a throw: a human's own console may legitimately sit in a benign job.
try {
    Add-Type -Name JobSelf -Namespace V3TB -ErrorAction SilentlyContinue -MemberDefinition '[DllImport("kernel32.dll", SetLastError=true)] public static extern bool IsProcessInJob(IntPtr hProcess, IntPtr hJob, out bool result); [DllImport("kernel32.dll")] public static extern IntPtr GetCurrentProcess();'
    $script:LaunchedInJob = $false
    [void][V3TB.JobSelf]::IsProcessInJob([V3TB.JobSelf]::GetCurrentProcess(), [IntPtr]::Zero, [ref]$script:LaunchedInJob)
    if ($script:LaunchedInJob) {
        Log "this scheduler is running INSIDE a Windows job object - it will die with whatever owns that job (landmine L30: an app restart killed 20260910_151220 at 18:45:29). From the agent, launch through tools	estbedlaunch_detached.ps1; from your own console this is usually benign." "ALERT"
    } else { Log "job-object check: not in a job (L30)" }
} catch { Log "job-object check skipped: $($_.Exception.Message)" "WARN" }

# ---- THE MACHINE-LOAD MONITOR (2026-10-06): one per SESSION, beside every run, so a wall-clock fluctuation is attributed (machine slower /
#      other load / the game's own work) rather than guessed at - the guess once read the game's own slowdown as "external" (BUGS_AND_FIXES
#      2026-10-06). It exits by itself when this script writes SCHEDULE DONE, or after -MaxHours (sized from the estimate). A dead or failed
#      monitor costs the batch nothing: it is reported and the schedule goes on. ⚠ Start-Process quotes NOTHING - every path is quoted by
#      hand, exactly as for the archiver below.
if (-not $NoMachineMonitor) {
    $monLog = Join-Path $sessionDir "machine_monitor_launch.log"
    try {
        $monHours = [math]::Max(24, [int][math]::Ceiling($estMin / 60 * 2) + 12)
        $mon = Start-Process powershell -PassThru -WindowStyle Hidden -RedirectStandardError $monLog -ArgumentList @(
            "-ExecutionPolicy","Bypass","-File","`"$(Join-Path $PSScriptRoot 'machine_monitor.ps1')`"",
            "-Session","`"$sessionDir`"","-MaxHours","$monHours")
        $null = $mon.Handle
        Start-Sleep -Seconds 4
        if ($mon.HasExited) {
            Log "MACHINE MONITOR DIED AT LAUNCH (exit $($mon.ExitCode)): $((Get-Content $monLog -Tail 3 -ErrorAction SilentlyContinue) -join ' / ') - no machine_load.tsv for this session" "WARN"
        } else { Log "machine monitor alive (pid $($mon.Id), up to $monHours h) -> machine_load.tsv" }
    } catch { Log "machine monitor not started: $($_.Exception.Message)" "WARN" }
} else { Log "machine monitor: OFF (-NoMachineMonitor)" }

# ---- build a setup's mod. Rebuilt for EVERY run, deliberately: builds are deterministic
#      (same config + same vanilla -> same output), they take ~1 min, and caching would hide
#      a setup whose recipe is not reproducible. See TESTBED_OPERATIONS.md section 2.
function Resolve-Setup {
    param([string]$Id, $Spec, [string]$SpecFile, [string]$Token)
    $kind = Val $Spec "kind" "config"
    $modName = "sched_$($Id -replace '[^A-Za-z0-9._-]','_')"
    $args = @("-ExecutionPolicy","Bypass","-File",$Builder,"-SaveTo",$modName)
    # a release build refuses telemetry (build.ps1 -Release); every other kind carries this run's spec and token
    if ($kind -ne "release") { $args += @("-Telemetry",$SpecFile,"-TelemetryToken",$Token) }
    $cfg = $null
    $extra = @()   # kind 'external': the third-party mod folder(s) the observer loads before the built mod
    switch ($kind) {
        "control" {
            # PURE vanilla + telemetry, no gameplay content whatsoever. A config here is a mistake,
            # not a feature: the builder throws if one carries content, and accepting the argument
            # at all was how the guarantee got lost in the first place. Use `kind: overlay`.
            if (Val $Spec "config" $null) {
                throw "setup '$Id': kind 'control' takes no 'config' - a control arm carries no gameplay content. Use kind 'overlay' for vanilla + one declared change."
            }
            $args += "-ControlOnly"
        }
        "overlay"  {
            # ⚠ NOT A CONTROL. Vanilla + telemetry + a small DECLARED overlay, today exactly the
            # config's `pop_need_weight_mult` and nothing else. It exists so a treatment against a
            # vanilla control is expressible without pretending to be one; build_state records
            # `arm: overlay+<what>`, and no finding from it may be reported as a control.
            $cfg = RepoPath (Val $Spec "config" "")
            if (-not $cfg)               { throw "setup '$Id': kind 'overlay' requires a 'config' naming what the overlay is" }
            if (-not (Test-Path $cfg))   { throw "setup '$Id': config not found: $cfg" }
            $args += @("-Overlay", "-Config", $cfg)
        }
        "config"  {
            $cfg = RepoPath (Val $Spec "config" "config/mod_config.json")
            if (-not (Test-Path $cfg)) { throw "setup '$Id': config not found: $cfg" }
            $args += @("-Config", $cfg)
            if (-not [bool](Val $Spec "lint" $true)) { $args += "-NoLint" }
        }
        "release" {
            # THE PLAYER BUILD (POLISH_1_0.md H8): no telemetry, logging stripped but the init manifest line, which the
            # observer still reads as its mod-loaded marker. Every lint runs, as in the shipped build.
            $cfg = RepoPath (Val $Spec "config" "config/mod_config.json")
            if (-not (Test-Path $cfg)) { throw "setup '$Id': config not found: $cfg" }
            $args += @("-Release", "-Config", $cfg)
        }
        "external" {
            # SOMEONE ELSE'S MOD + OUR INSTRUMENT (2026-11-15). What is BUILT is the control arm's mod, byte for byte the same recipe
            # (telemetry and nothing else); the third-party folder is handed to the observer, which loads it first. The folder must be
            # the one the schedule started with: a changed layout fingerprint means the arm changed mid-batch (the L10 failure, from outside).
            $x = $ExternalMods[$Id]
            $now = Get-ModLayoutSha $x.Path
            if ($now -ne $x.Sha) {
                Log "setup '$Id': the third-party mod at $($x.Path) CHANGED since the schedule started (layout $($x.Sha) -> $now) - the arm is no longer one arm; aborting" "ALERT"
                throw "setup '$Id': third-party mod changed mid-batch: $($x.Path) ($($x.Sha) -> $now)"
            }
            $args += "-ControlOnly"
            $extra = @($x.Path)
        }
        "recipe"  {
            # Deliberately unimplemented. A recipe encodes BALANCE METHODOLOGY (solve BE, then
            # volumes, then costs), so its vocabulary dies with the next BE rework. Author the
            # config file instead and reference it with kind:config - a config is inert data and
            # survives any solver change. Revisit once the BE approach settles.
            throw "setup '$Id': kind 'recipe' is not implemented yet - use kind 'config' with a prepared config file"
        }
        default   { throw "setup '$Id': unknown kind '$kind'" }
    }
    # Config is returned so it can be handed to the observer as -BuildConfig. Without that,
    # build_state.json records `built_from_config: ""` and `config_sha256: null` - the two fields
    # TESTBED_OPERATIONS.md section 2 requires to be machine-read, and precisely the two that would have caught the
    # 2026-08-05 wrong-arm day, where which arm each session ran had to be reconstructed by hand
    # from schedule.json. See run_observer.ps1's build_state block.
    return @{ Args = $args; ModPath = (Join-Path $Repo "mod_$modName"); Kind = $kind; Config = $cfg; ExtraMods = $extra }
}

# ---- L21 - THE BUILD IS BOUNDED, AND ITS VERDICT COMES FROM THE PROCESS, NOT THE PIPELINE.
#      On 2026-08-18 a build failed in 3 seconds and this scheduler sat alive for 6 h 40 min: the old
#      form was  & powershell @args 2>&1 | Out-File build.log , and it never reached the exit-code test
#      below it. session.log ended mid-sentence, no BUILD FAILED line was ever written, the harness held
#      9.5 s of CPU with no build child, and the whole overnight window produced zero runs.
#      The blocking mechanism was NEVER IDENTIFIED (candidates: PS 5.1 wrapping a native command's
#      stderr into NativeCommandError records under 2>&1; Out-File holding the pipeline; a QuickEdit
#      console-selection freeze). WARN: do NOT write the cause into the fix - write the TIMEOUT, which
#      is correct whichever it was. Three properties, all load-bearing:
#        1. the child is BOUNDED and killed as a TREE on expiry (build.ps1 spawns node/robocopy
#           children, and $proc.Kill() on PS 5.1 orphans them);
#        2. the exit code comes from the PROCESS OBJECT, so a stuck stream cannot swallow it;
#        3. output goes to FILES by redirection, never through a PowerShell pipeline.
#      WARN: Start-Process joins -ArgumentList with SPACES and QUOTES NOTHING, and this repo lives under
#      a path with a space - every element is quoted here by hand. Same trap as the archiver launch.
function Quote-ProcArg {
    param([string]$A)
    if ($A -eq "") { return '""' }
    if ($A -match '[\s"]') { return '"' + ($A -replace '"', '\"') + '"' }
    return $A
}
function Invoke-BoundedBuild {
    param([string[]]$BuildArgs, [string]$RunDir, [int]$TimeoutMinutes)
    $logPath = Join-Path $RunDir "build.log"
    $outPath = Join-Path $RunDir "build.stdout.log"
    $errPath = Join-Path $RunDir "build.stderr.log"
    foreach ($pth in @($logPath, $outPath, $errPath)) { if (Test-Path $pth) { Remove-Item $pth -Force } }

    $argLine = (($BuildArgs | ForEach-Object { Quote-ProcArg $_ }) -join ' ')
    # -NoNewWindow so the child shares this console (it reads no stdin and its streams are on files, so
    # it cannot touch the p/r/s/x keypress control this session depends on).
    $proc = Start-Process -FilePath "powershell" -ArgumentList $argLine -PassThru -NoNewWindow -RedirectStandardOutput $outPath -RedirectStandardError $errPath
    # PS 5.1 QUIRK: -PassThru WITHOUT -Wait hands back a Process whose ExitCode reads $null unless
    # the handle has been touched - .NET closes it otherwise. Proven: the first L21 proof run
    # reported exit -1 (this function's 'unverifiable' fallback) where the build really exited 1.
    $null = $proc.Handle
    $timedOut = $false
    if (-not $proc.WaitForExit($TimeoutMinutes * 60 * 1000)) {
        $timedOut = $true
        try { & taskkill /T /F /PID $proc.Id | Out-Null } catch { }
        try { if (-not $proc.HasExited) { $proc.Kill() } } catch { }
        Start-Sleep -Seconds 2
    } else {
        $proc.WaitForExit()          # flush the redirected streams before they are read
    }

    # ONE greppable build.log, stdout then stderr - the node ENOENT that L20 is about arrives on stderr,
    # and the 2026-08-18 build.log was missing it entirely.
    $outTxt = ""
    $errTxt = ""
    # WARN: `$x = [string](Get-Content -Raw)` on an EMPTY file leaves $x NULL, not "" - the cast has
    # nothing to act on - and under Set-StrictMode 2.0 the next .Trim() is a terminating error. That
    # is exactly the TIMEOUT case (a hung build has usually written no stderr at all), so the guard
    # below is what makes the timeout branch survive to report itself.
    $rawOut = if (Test-Path $outPath) { Get-Content $outPath -Raw -ErrorAction SilentlyContinue } else { $null }
    $rawErr = if (Test-Path $errPath) { Get-Content $errPath -Raw -ErrorAction SilentlyContinue } else { $null }
    if ($null -ne $rawOut) { $outTxt = [string]$rawOut }
    if ($null -ne $rawErr) { $errTxt = [string]$rawErr }
    $merged = $outTxt
    if ($errTxt.Trim()) { $merged += "`r`n----- stderr -----`r`n" + $errTxt }
    [System.IO.File]::WriteAllText($logPath, $merged, $Utf8)
    Remove-Item $outPath, $errPath -Force -ErrorAction SilentlyContinue

    $rc = $null
    if ($timedOut) {
        $rc = 124
    } else {
        try { $rc = $proc.ExitCode } catch { $rc = $null }
        # An unverifiable build is a FAILED build. Never pass one through: the whole point of taking the
        # verdict off the process object is that it can be trusted, and a null here means it cannot be.
        if ($null -eq $rc) { $rc = -1 }
    }
    $tail = @()
    if ($rc -ne 0) {
        $tail = @(($merged -split "`r?`n") | Where-Object { $_.Trim() } | Select-Object -Last 8)
    }
    return @{ ExitCode = $rc; TimedOut = $timedOut; Tail = $tail }
}

$index = @()
$abort = $false
# L21: a build failure/timeout must ABORT and say so in the process exit code, not just in the log.
$fatalExit = 0
$runNo = 0
$modsBuilt = @{}
foreach ($p in $plan) {
    if ($abort) { Log "schedule aborted - skipping remaining runs" "WARN"; break }
    # ⭐ NO_NEW_RUNS (2026-09-30): the FILE twin of the [s] key - a game already running FINISHES, but no further run
    # starts. STOP is the [x] key (it closes the running game), so it cannot honour a deadline for STARTING games
    # ("don't start new games past 4PM"); tools/testbed/no_new_runs_at.ps1 drops this file at a given time. Checked
    # before EVERY run, the first included; never deleted here, so a relaunch refuses too until someone removes it.
    if (Test-Path (Join-Path $PSScriptRoot "NO_NEW_RUNS")) {
        Log "NO_NEW_RUNS present ($(Join-Path $PSScriptRoot 'NO_NEW_RUNS')) - not starting run $($p.index) or any later run" "WARN"
        break
    }
    $runNo++
    $token   = "{0}s{1:d3}" -f $stamp, $p.index
    $runDir  = Join-Path $sessionDir ("run{0:d3}_{1}" -f $p.index, $p.setup)
    $null = New-Item -ItemType Directory -Force -Path $runDir

    # telemetry spec for this run - the builder bakes it into whatever mod it makes
    $specFile = Join-Path $runDir "telemetry.json"
    $spec = [ordered]@{ dump_dates = $p.dump_dates; tags = $p.tags; metrics = $p.metrics }
    if ($p.wage_pop_markets) { $spec['wage_pop_markets'] = $p.wage_pop_markets }
    if ($p.wage_pop_endpoints) { $spec['wage_pop_endpoints'] = $p.wage_pop_endpoints }   # v14 scalar
    foreach ($k in @('breakdown_dates','breakdown_tags','wide_dates','wide_tags','origin_goods')) {
        if ($p.$k -and @($p.$k).Count) { $spec[$k] = @($p.$k) }
    }
    [System.IO.File]::WriteAllText($specFile, ($spec | ConvertTo-Json -Depth 6), $Utf8)

    Log "=== run $($p.index)/$($plan.Count): setup '$($p.setup)' -> $($p.until) ==="
    if ($p.red_flag_feed) { Log "red-flag feed: market_goods_wide on $($p.red_flag_feed) yearly 1 July date(s) over $(@($p.wide_tags).Count) tag(s) (BALANCE_FRAMEWORK §10.94)" }
    else                  { Log "red-flag feed: none for this run$(if ($NoRedFlagFeed) { ' (-NoRedFlagFeed)' } else { ' (its span holds no 1 July)' })" "WARN" }
    Log "downsize feed: $(if ($p.downsize_feed) { 'on' } elseif ($NoDownsizeFeed) { 'off (-NoDownsizeFeed)' } else { 'off (downsize_feed: false)' }); metrics [$($p.metrics -join ', ')]"
    $setupSpec = $setups.$($p.setup)
    $resolved = Resolve-Setup -Id $p.setup -Spec $setupSpec -SpecFile $specFile -Token $token
    Log "run $($p.index) is a $($p.run_kind.ToUpper()) run (same-book gate, L54; full_until $($p.full_until))$(if ($p.run_kind -like 'probe:*') { ' - a PROBE: never economy data, the readers drop it' } elseif ($p.checkpoint) { ' - a CHECKPOINT LEG: its last save is kept, to be continued to full_until on this book' } else { '' })"
    if ($p.continue_save) {
        # L54: asked AGAIN at the build, hours after the plan-time check on a long schedule - the config, the commit and the
        # working tree can all have moved since (the L10 failure), and this is the last moment it costs nothing.
        try {
            $xm = Get-SetupExternalMod $p.setup
            $p['same_book'] = Assert-SameBookContinuation -Index $p.index -SetupId $p.setup -SetupKind $resolved.Kind -DefinesProbe:([bool]$p.defines_probe) -RecipeProbe:([bool]$p.recipe_probe) -ProbeAi:([bool]$p.probe_ai) -DefinesOverlay $(if ([string](Val $setupSpec "defines_overlay" "")) { [string](RepoPath (Val $setupSpec "defines_overlay" "")) } else { "" }) `
                                  -ConfigPath ([string]$resolved.Config) -Parent $p.parent -Repo $Repo -SessionsRoot $SessionsRoot -Quiet `
                                  -ExternalPath $xm.Path -ExternalSha $xm.Sha
        } catch {
            foreach ($ml in ("$($_.Exception.Message)" -split "`r?`n")) { Log $ml "ALERT" }
            Log "SAME-BOOK CHECK FAILED before the build of run $($p.index) - aborting schedule" "ALERT"
            $abort = $true; $fatalExit = 3
            $index += [ordered]@{ index = $p.index; setup = $p.setup; status = "same_book_mismatch"; run_kind = $p.run_kind; full_until = $p.full_until }
            continue
        }
    }

    Log "building setup '$($p.setup)' (kind $($resolved.Kind))..."
    $t0 = Get-Date
    $bres = Invoke-BoundedBuild -BuildArgs $resolved.Args -RunDir $runDir -TimeoutMinutes $BuildTimeoutMinutes
    if ($bres.TimedOut) {
        Log "BUILD TIMED OUT for setup '$($p.setup)' after $BuildTimeoutMinutes min - child killed; see build.log; aborting schedule" "ALERT"
        foreach ($bl in $bres.Tail) { Log "  build.log| $bl" "ALERT" }
        $abort = $true; $fatalExit = 3
        $index += [ordered]@{ index = $p.index; setup = $p.setup; status = "build_timeout" }
        continue
    }
    if ($bres.ExitCode -ne 0) {
        Log "BUILD FAILED for setup '$($p.setup)' (exit $($bres.ExitCode)) - see build.log; aborting schedule" "ALERT"
        foreach ($bl in $bres.Tail) { Log "  build.log| $bl" "ALERT" }
        $abort = $true; $fatalExit = 3
        $index += [ordered]@{ index = $p.index; setup = $p.setup; status = "build_failed" }
        continue
    }
    Log ("build ok in {0:N0}s -> {1}" -f ((Get-Date)-$t0).TotalSeconds, (Split-Path $resolved.ModPath -Leaf))
    $modsBuilt[$resolved.ModPath] = $true

    # ---- L54, the last check: a continuation's BUILT mod against its parent's recorded fingerprint, before anything launches.
    $sbLayout = $null
    if ($p.continue_save) {
        $sbLayout = Test-SameBookLayout -ModPath $resolved.ModPath -ParentState $p.same_book.ParentState -ParentDir $p.same_book.ParentDir -SpecFile $specFile
        # the defines-probe continuation (lib_same_book.ps1) is checked by what the built mod is, not against the parent fingerprint
        if ($p.defines_probe -and -not $p.same_book.BookParent) { $sbLayout = Test-DefinesProbeLayout -ModPath $resolved.ModPath }
        # a recipe probe's book differs from the parent's by design: its check is the book comparison made before the build
        if ($p.recipe_probe) { $sbLayout = @{ Ok = $true; Basis = 'recipe_probe'; Mine = $sbLayout.Mine; Parent = $sbLayout.Parent; Message = "a recipe probe: the book differs from the parent's only in the recipe overrides checked before the build (recipe_probe_diff.mjs); content layout $($sbLayout.Mine) against the parent's $($sbLayout.Parent)" } }
        if ($p.defines_probe -and $p.same_book.BookParent -and $sbLayout.Ok) {
            # a book parent's defines probe: the book matched the parent's fingerprint above; now the defines file, the only addition
            $dpAdd = Add-DefinesProbeFile -ModPath $resolved.ModPath -DefinesOverlay $p.same_book.DefinesOverlay -Repo $Repo
            $sbLayout = @{ Ok = $dpAdd.Ok; Basis = 'defines_probe_book'; Mine = $sbLayout.Mine; Parent = $sbLayout.Parent; Message = "$($sbLayout.Message); $($dpAdd.Message)" }
        }
        if (-not $sbLayout.Ok) {
            Log "SAME-BOOK CHECK FAILED after the build of run $($p.index) (L54, BALANCE_FRAMEWORK 10.118): $($sbLayout.Message). Parent: $($p.same_book.ParentDir). Nothing was launched - aborting schedule" "ALERT"
            $abort = $true; $fatalExit = 3
            $index += [ordered]@{ index = $p.index; setup = $p.setup; status = "same_book_mismatch"; run_kind = $p.run_kind; full_until = $p.full_until }
            continue
        }
        Log "same-book (L54): $($sbLayout.Message) [$($sbLayout.Basis)]"
    }

    # ---- run it. run_observer owns the game: launch, supervise, harvest, crash-resume. ----
    # -Stamp: the run inherits THIS schedule's identity, so build_state.json, the folder and the
    # telemetry token all say the same thing instead of three different timestamps.
    $obsArgs = @("-ExecutionPolicy","Bypass","-File",$Observer,
                 "-Runs","1",
                 "-ModPath",$resolved.ModPath,
                 "-DumpDates",($p.dump_dates -join ","),
                 "-UntilDate",$p.until,
                 "-Tags",($p.tags -join ","),
                 "-AutosaveInterval",$p.autosave,
                 "-TimeoutMinutes","$($p.timeout)",
                 "-OutRoot",$runDir, "-FlatOut",
                 "-Stamp",$stamp,
                 "-TelemetryToken",$token,
                 "-Label","$label/#$($p.index) $($p.setup)")
    # PROVENANCE: the arm this run was built from, machine-read into build_state.json. A control arm
    # with no config passes nothing, and build_state then reads as the pure-vanilla arm it is.
    if ($resolved.Config) { $obsArgs += @("-BuildConfig",$resolved.Config) }
    # L54: the book's other half and what kind of run this is, into build_state.json (tree_sha256, run_kind, full_until)
    if ($resolved.Config -and $resolved.Kind -ne "overlay") { $obsArgs += @("-BuildTree",(Get-SameBookTreeTwinPath -ConfigPath $resolved.Config -Repo $Repo)) }
    $obsArgs += @("-RunKind",$p.run_kind,"-FullUntil",$p.full_until)
    # & powershell @obsArgs quotes each element itself, so the path goes in unquoted; several paths travel as one |-joined string
    if (@($resolved.ExtraMods).Count) { $obsArgs += @("-ExtraModPaths", (@($resolved.ExtraMods) -join '|')); Log "run $($p.index) is a THIRD-PARTY arm: $(@($resolved.ExtraMods) -join ', ') + the telemetry-only build (layout $($ExternalMods[$p.setup].Sha))" }
    if ($resolved.Kind -eq "release") { $obsArgs += "-NoTelemetry"; Log "run $($p.index) is a RELEASE-BUILD run: no telemetry, so no markets.tsv - saves, wall clock and error log only" }
    if ($p.game_args -and $p.game_args.Trim()) { $obsArgs += @("-ExtraGameArgs","`"$($p.game_args.Trim())`"") }
    if ($null -ne $p.frozen_minutes) { $obsArgs += @("-FrozenMinutes","$([int]$p.frozen_minutes)") }
    if ($p.no_dlc) { $obsArgs += @("-DisableAllDlc"); Log "run $($p.index) is a NO-DLC run: every installed DLC disabled (run_observer -DisableAllDlc)" }
    if ($p.continue_save) {
        # & powershell @obsArgs quotes each element itself, so the path goes in unquoted (the harvest's rule)
        $obsArgs += @("-ContinueSave",$p.continue_save,"-ContinueExpectAfter",$p.continue_expect_after)
        if ($p.prior_wall_seconds -gt 0) { $obsArgs += @("-PriorWallSeconds","$($p.prior_wall_seconds)") }
        $null = New-Item -ItemType Directory -Force -Path $runDir
        ([ordered]@{ parent = $p.parent; continue_save = $p.continue_save; continue_expect_after = $p.continue_expect_after
                     prior_wall_seconds = $p.prior_wall_seconds
                     # L54: what was verified against the parent before this run launched
                     same_book = [ordered]@{ parent_dir = $p.same_book.ParentDir; config_sha256 = $p.same_book.ConfigSha; tree_sha256 = $p.same_book.TreeSha
                                             game_version = $p.same_book.GameVersion; layout_basis = $sbLayout.Basis; layout_sha256 = $sbLayout.Mine }
                   } | ConvertTo-Json -Depth 4) | Set-Content -Encoding utf8 (Join-Path $runDir "continuation.json")
        Log "run $($p.index) CONTINUES $($p.parent) from $(Split-Path $p.continue_save -Leaf) (expect after $($p.continue_expect_after), prior play $($p.prior_wall_seconds) s)"
    }

    # ---- STAGE A: archive autosaves CONCURRENTLY with the game (a file copy; the engine rotates its
    #      slots by RENAME and a 45 MB write is not atomic, both of which archive_autosaves.ps1 handles).
    #      -SkipExisting is what keeps run N's leftover slots out of run N+1's folder.
    $saveDir = Join-Path $runDir "saves"
    $sumDir  = Join-Path $runDir "save_summaries"
    $arch = $null
    if (-not $NoSaveHarvest) {
        $stopArch = Join-Path $PSScriptRoot "STOP_ARCHIVE"
        if (Test-Path $stopArch) { Remove-Item $stopArch -Force }
        # ⚠⚠ EVERY PATH IS QUOTED, INCLUDING THE -File ONE. `Start-Process -ArgumentList` joins an array
        # with spaces and quotes NOTHING, and this repo lives under "victoria 3 PM and tech rehaul" — so
        # an unquoted script path makes powershell report
        #   Processing -File 'C:\claude-code\victoria' failed ... does not have a '.ps1' extension
        # into a hidden window, and the archiver is simply never there. The first launch of this batch
        # played 3.5 in-game years capturing nothing before that was noticed; -WindowStyle Hidden is
        # what made it silent. The run's own log now proves the archiver is alive rather than started.
        $archLog = Join-Path $runDir "archiver_launch.log"
        $arch = Start-Process powershell -PassThru -WindowStyle Hidden -RedirectStandardError $archLog -ArgumentList @(
            "-ExecutionPolicy","Bypass","-File","`"$(Join-Path $PSScriptRoot 'archive_autosaves.ps1')`"",
            "-Dest","`"$saveDir`"","-SkipExisting","-MaxMinutes","$($p.timeout + 15)","-IdleExitMinutes","5")
        $null = $arch.Handle
        Start-Sleep -Seconds 3
        if ($arch.HasExited) {
            $why = (Get-Content $archLog -Tail 3 -ErrorAction SilentlyContinue) -join ' / '
            Log "ARCHIVER DIED AT LAUNCH (exit $($arch.ExitCode)): $why - no saves will be captured for this run" "ALERT"
            $arch = $null
        } else {
            Log "autosave archiver alive (pid $($arch.Id)) -> $(Split-Path $saveDir -Leaf)\"
        }
    }

    # ---- STAGES B-D, CONCURRENTLY (user ruling 2026-08-11: melt and reap as saves arrive rather than
    #      letting tens of gigabytes stand until a run ends). Safe now that the archiver renames into
    #      place atomically, so a `.v3` in that folder is complete by construction.
    #      Cost to the game: one worker melting a 40 MB save takes ~5 s of ONE core per ~60 s of wall
    #      clock at yearly cadence, on a 20-core machine against a mostly single-threaded engine. That is
    #      believed negligible and is NOT yet measured — `-HarvestWorkers 0` runs the old between-runs
    #      shape if a batch ever needs the machine perfectly quiet.
    $harv = $null
    if (-not $NoSaveHarvest -and $arch -and $HarvestWorkers -gt 0) {
        $prov = Join-Path $runDir "save_provenance.json"
        [System.IO.File]::WriteAllText($prov, ([ordered]@{
            session = $stamp; label = $label; run_index = $p.index; setup = $p.setup
            arm_kind = $resolved.Kind; built_from_config = $resolved.Config
            token = $token; until = $p.until; run_kind = $p.run_kind; full_until = $p.full_until
        } | ConvertTo-Json -Depth 4), $Utf8)
        $stopH = Join-Path $PSScriptRoot "STOP_HARVEST"
        if (Test-Path $stopH) { Remove-Item $stopH -Force }
        $harvLog = Join-Path $runDir "harvester_launch.log"
        # ⚠⚠ THE CONCATENATION MUST BE PARENTHESISED. Written as `-ArgumentList @(...) + $(...)`, the
        # binder takes the array literal as -ArgumentList and then sees ` + ` as the NEXT POSITIONAL
        # ARGUMENT to Start-Process, which fails with
        #   "A positional parameter cannot be found that accepts argument '+'"
        # attributed to run_schedule.ps1 itself, several frames from where the mistake is. It aborts the
        # batch AFTER the mod is built and the archiver is running, so the session folder looks like a
        # started run that simply never launched the game. Keep the outer parentheses.
        $harvArgs = @(
            "-ExecutionPolicy","Bypass","-File","`"$(Join-Path $PSScriptRoot 'harvest_saves.ps1')`"",
            "-Saves","`"$saveDir`"","-Out","`"$sumDir`"","-Workers","$HarvestWorkers",
            "-Provenance","`"$prov`"","-Watch")
        if ($KeepSaves) { $harvArgs += "-NoReap" }
        $harv = Start-Process powershell -PassThru -WindowStyle Hidden -RedirectStandardError $harvLog -ArgumentList $harvArgs
        $null = $harv.Handle
        Start-Sleep -Seconds 3
        if ($harv.HasExited) {
            $why = (Get-Content $harvLog -Tail 3 -ErrorAction SilentlyContinue) -join ' / '
            Log "HARVESTER DIED AT LAUNCH (exit $($harv.ExitCode)): $why - falling back to a drain after the run" "ALERT"
            $harv = $null
        } else {
            Log "save harvester alive (pid $($harv.Id), $HarvestWorkers workers, watching)"
        }
    }

    $tObs = Get-Date
    & powershell @obsArgs
    $rc = $LASTEXITCODE
    $obsSeconds = ((Get-Date) - $tObs).TotalSeconds

    if ($arch) {
        # signal it rather than killing it: a kill mid-copy leaves a truncated .v3 in the archive, which
        # is the one failure the stability check exists to prevent
        New-Item -ItemType File -Force -Path (Join-Path $PSScriptRoot "STOP_ARCHIVE") | Out-Null
        if (-not $arch.WaitForExit(60000)) { Log "archiver did not stop within 60s - killing" "WARN"; $arch.Kill() }
        Remove-Item (Join-Path $PSScriptRoot "STOP_ARCHIVE") -Force -ErrorAction SilentlyContinue
        $nSaves = @(Get-ChildItem $saveDir -Filter "*.v3" -ErrorAction SilentlyContinue).Count
        Log "archiver stopped - $nSaves save(s) still on disk (the harvester has been draining them)"

        # ---- stop the watcher, then ALWAYS run a final synchronous drain. The watcher handles the bulk
        #      DURING the run; this pass catches whatever arrived in its last poll, and is the whole
        #      harvest if the watcher died or was disabled. It is idempotent - the queue is "saves with
        #      no summary yet" - so running it after a successful watch costs seconds.
        if ($harv) {
            New-Item -ItemType File -Force -Path (Join-Path $PSScriptRoot "STOP_HARVEST") | Out-Null
            if (-not $harv.WaitForExit(180000)) { Log "harvester did not stop within 180s - killing" "WARN"; $harv.Kill() }
            Remove-Item (Join-Path $PSScriptRoot "STOP_HARVEST") -Force -ErrorAction SilentlyContinue
        }
        # PROVENANCE travels with each summary: a summary outlives its save, so it has to say which arm,
        # which run and which session it came from without a lookup. Written by the watcher launch when
        # there is one; written here when there is not.
        $prov = Join-Path $runDir "save_provenance.json"
        if (-not (Test-Path $prov)) {
            [System.IO.File]::WriteAllText($prov, ([ordered]@{
                session = $stamp; label = $label; run_index = $p.index; setup = $p.setup
                arm_kind = $resolved.Kind; built_from_config = $resolved.Config
                token = $token; until = $p.until; run_kind = $p.run_kind; full_until = $p.full_until
            } | ConvertTo-Json -Depth 4), $Utf8)
        }
        # ⚠ NOT pre-quoted, unlike the Start-Process calls above, and the difference is real: `& powershell
        # @args` quotes each element itself when it contains a space, so adding quotes here would nest
        # them. Start-Process -ArgumentList joins raw and quotes nothing, so there they are mandatory.
        # Same two shapes, two opposite rules - this one matches $obsArgs, which works.
        $hArgs = @("-ExecutionPolicy","Bypass","-File",(Join-Path $PSScriptRoot "harvest_saves.ps1"),
                   "-Saves",$saveDir,"-Out",$sumDir,"-Workers","$([Math]::Max(1,$HarvestWorkers))",
                   "-Provenance",$prov)
        if ($KeepSaves) { $hArgs += "-NoReap" }
        $t1 = Get-Date
        & powershell @hArgs
        $hrc = $LASTEXITCODE
        $nSum = @(Get-ChildItem $sumDir -Filter "*.json.gz" -ErrorAction SilentlyContinue).Count
        $left = @(Get-ChildItem $saveDir -Filter "*.v3" -ErrorAction SilentlyContinue).Count
        Log ("save harvest: {0} summaries, {1} save(s) kept, final drain {2:N0}s{3}" -f $nSum, $left,
             ((Get-Date)-$t1).TotalSeconds,
             $(if ($hrc -ne 0) { " - ⚠ SOME FAILED, those .v3 files are kept" } else { "" }))
    }

    $status = switch ($rc) { 0 { "ok" } 2 { "stopped_by_user" } 3 { "fatal_early_crashes" } default { "failed($rc)" } }
    # ⚠⚠ THE EXIT CODE IS NOT THE WHOLE STORY — landmine L17. run_observer exits 0 when it ABANDONS a
    # run, so an abandoned run used to read exactly like a completed one. That is how a batch reports
    # "8/8 ok" while two of its runs covered 15 and 9 years of a century, and it is the generating cause
    # of four retrospective n-corrections already in SESSION_VERDICTS.md. The run's own meta.json has
    # always known better; nothing read it. Now it does.
    $metaPath = Join-Path $runDir "meta.json"
    if ($status -eq "ok" -and (Test-Path $metaPath)) {
        try {
            $meta = Get-Content $metaPath -Raw -Encoding UTF8 | ConvertFrom-Json
            $short = ($meta.reached_ingame_date -and (ConvertTo-DateNum $meta.reached_ingame_date) -lt (ConvertTo-DateNum $p.until))
            if ((-not $meta.self_quit) -or $meta.abandoned_reason -or $short) {
                $status = "partial($($meta.reached_ingame_date))"
                Log "run $($p.index) did NOT reach $($p.until): stopped at $($meta.reached_ingame_date)$(if ($meta.abandoned_reason) { " - $($meta.abandoned_reason)" }) - recording '$status', NOT 'ok'" "WARN"
            }
        } catch { Log "run $($p.index): meta.json unreadable ($($_.Exception.Message)) - status left as '$status'" "WARN" }
    }
    Log "run $($p.index) finished: $status"
    if ($rc -eq 3) {
        Log "REPEATED EARLY CRASHES - the mod for setup '$($p.setup)' is probably broken. Aborting the whole schedule." "ALERT"
        $abort = $true
    } elseif ($rc -eq 2) {
        Log "stopped by user - not continuing with the remaining runs" "WARN"
        $abort = $true
    } elseif ($rc -ne 0 -and $obsSeconds -lt 90) {
        # ⚠⚠ L19 / L29: an observer that exits non-zero within seconds NEVER GOT THE GAME RUNNING — an orphaned
        # victoria3.exe left by a dead observer (its already-running guard refuses, correctly), a missing exe, a
        # refused mod. One is a lost launch. Two in a row is the ENVIRONMENT, not the seed, and without this the
        # schedule burns its whole run list at twenty seconds a run: on 2026-09-07 runs 13–60 of the 60-run plan died
        # in fifteen minutes behind the game of run 12, whose observer a log-write race had killed.
        $instantFails = [int](Get-Variable -Name instantFails -ValueOnly -ErrorAction SilentlyContinue) + 1
        Log "run $($p.index) failed $([int]$obsSeconds)s after launch - the observer never got the game running (an orphaned victoria3.exe? TESTBED_LANDMINES L19/L29)" "ALERT"
        if ($instantFails -ge 2) {
            Log "TWO CONSECUTIVE INSTANT FAILURES - the environment is broken, not the seed. Aborting the whole schedule; fix the cause (kill the orphan, delete a STOP file) and relaunch the remaining runs." "ALERT"
            $abort = $true
        }
    } else { $instantFails = 0 }
    $index += [ordered]@{ index = $p.index; setup = $p.setup; until = $p.until
                          run_kind = $p.run_kind; full_until = $p.full_until
                          dump_dates = $p.dump_dates; mod = (Split-Path $resolved.ModPath -Leaf)
                          token = $token; status = $status; dir = (Split-Path $runDir -Leaf) }
}

# ---- cross-run aggregate. This is the level the aggregate belongs at: each run folder holds ONE
#      run's markets.tsv, and comparing setups means reading them together. Every row is prefixed
#      with the run index + setup, so a row identifies its arm without a lookup.
$allRows = New-Object System.Collections.Generic.List[string]
foreach ($e in $index) {
    if (-not $e.Contains("dir")) { continue }
    $tsv = Join-Path (Join-Path $sessionDir $e.dir) "markets.tsv"
    if (-not (Test-Path $tsv)) { continue }
    $lines = @(Get-Content $tsv)
    for ($k = 1; $k -lt $lines.Count; $k++) {           # skip the per-run header
        if (-not $lines[$k]) { continue }
        $cols = $lines[$k] -split "`t"
        # drop the per-run "run" column (always 1 under the scheduler) and prefix run_index + setup
        $rest = if ($cols.Count -gt 1) { ($cols[1..($cols.Count - 1)]) -join "`t" } else { "" }
        $null = $allRows.Add(("{0}`t{1}`t{2}" -f $e.index, $e.setup, $rest))
    }
}
$aggHeader = "run_index`tsetup`tdump_date`ttag`tmarket`tgood`tbuy_orders`tsell_orders`tprice`timports`texports`tproduction`tstatus"
[System.IO.File]::WriteAllLines((Join-Path $sessionDir "markets_all.tsv"), [string[]](@($aggHeader) + $allRows.ToArray()), $Utf8)
Log "aggregate: $($allRows.Count) row(s) -> markets_all.tsv"

$summary = [ordered]@{
    label = $label; stamp = $stamp; schedule_file = (Resolve-Path $Schedule).Path
    runs_planned = $plan.Count; runs_executed = $index.Count; aborted = $abort
    schedule = ($schedRaw | ConvertFrom-Json); index = $index
}
[System.IO.File]::WriteAllText((Join-Path $sessionDir "session.json"), ($summary | ConvertTo-Json -Depth 14), $Utf8)

# ---- the built mods are BUILD OUTPUT, not results: reproducible from the setup's config, ~1.7 MB
#      each, and previously left behind forever. build_state.json already records what each one was.
if (-not $KeepMods) {
    foreach ($m in $modsBuilt.Keys) {
        if (Test-Path $m) { Remove-Item $m -Recurse -Force -ErrorAction SilentlyContinue }
    }
    if ($modsBuilt.Count -gt 0) { Log "removed $($modsBuilt.Count) built mod folder(s) (pass -KeepMods to keep them)" }
}
$doneNote = if ($abort) { " [ABORTED - see the ALERT lines above]" } else { "" }
Log "SCHEDULE DONE: $($index.Count)/$($plan.Count) run(s) -> $sessionDir$doneNote"
# SCHEDULE DONE is still printed on an aborted schedule: it is what wait_for_session.ps1 wakes on, and
# a batch that died at the first build must wake the agent in seconds rather than look like a live run.
# The distinction lives in the EXIT CODE and in session.json's per-run status.
if ($fatalExit -ne 0) { Log "schedule ended FATAL (exit $fatalExit)" "ALERT"; exit $fatalExit }
