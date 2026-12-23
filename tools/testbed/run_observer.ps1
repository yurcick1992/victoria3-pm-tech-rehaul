<#
  run_observer.ps1 - the GAME driver: launch, supervise, harvest, crash-resume.

  NOT THE MEASUREMENT ENTRY POINT. All measurement goes through
  tools\testbed\run_schedule.ps1, which owns "schedule -> build each run's mod -> run it ->
  harvest" and the record of what was built and why. This script is what the scheduler calls,
  and a hand invocation is a DIAGNOSTIC (a post-patch smoke test), not an experiment: it has no
  build step, so it can only run a mod someone else already built.

  Launches Victoria 3 WITHOUT the Paradox launcher, straight into a hands-off observer game, runs
  it to a date, harvests the telemetry that mod emits, quits. Fully deterministic - no agent in
  the loop.

  COST / PERMISSION: a run costs ~40 s of load plus ~1 min per in-game year and takes over the
  machine. Claude must NOT start a session without the user's explicit go-ahead, must state the
  batch as "<count> x <span>" when proposing one, and must ask for every foreseeable run - both
  sides of a fork included - in a SINGLE request, because batches are typically left running
  overnight. See TESTBED_OPERATIONS.md.

  How it works (all of this is verified against V3 1.13.9, see MODDING_NOTES -> Automated runs):
    * binaries\victoria3.exe -handsoff              auto-starts an observer game at the 1836
                                                    bookmark, no launcher, no lobby, no input
    * -run_until=<date>                             the game plays to that date and EXITS by itself
    * -disable_renderframeifneeded                  "sacrifice sub-tick rendering for tick speed"
    * mods are enabled by writing content_load.json (NOT dlc_load.json - that file is gone in 1.13)

  TELEMETRY COMES FROM THE MOD UNDER TEST, always. build.ps1 bakes it in from the single generator
  tools\telemetry_lib.ps1 (`-Telemetry <spec>`), so the vanilla control arm (`build.ps1
  -ControlOnly`) and every modded arm instrument IDENTICALLY - which is the only thing that makes a
  control a control. This script used to be able to generate its own instrumentation mod instead;
  that second generator was removed, because it had already drifted (its market line stopped at
  price - no imports/exports/production - and it emitted no events at all).

  Output - ONE results root, tools\testbed\sessions\:
    sessions\<stamp>\session.log / session.json / markets_all.tsv    (multi-run session)
    sessions\<stamp>\runNN\meta.json / markets.tsv / events.tsv / harness.log
    sessions\<stamp>\runNN\logs_live\*   <- AUTHORITATIVE: written continuously as the run happens,
                                            one complete file per log, per run
    sessions\<stamp>\runNN\logs\*        <- snapshot of the game's log folder at exit
  With -FlatOut (how the scheduler calls this) there is exactly ONE run, so the runNN level and the
  session-level aggregates collapse away: everything above lands directly in -OutRoot.

  Why logs_live exists: the game's own logs are a rotating ring (5 x 512 KB) and it rotates them
  again at every launch, so (a) a long run throws its own early game away before it ends -
  dedicated_server.log alone fills a slot per ~5 in-game years - and (b) the end-of-run snapshot
  mixes runs, because a previous run's log is still sitting in the ring. Mirroring as we go fixes
  both. Only the growing logs are mirrored; the rest are static and the snapshot is enough.

  Usage (measurement: use run_schedule.ps1 instead):
    powershell -ExecutionPolicy Bypass -File tools\testbed\run_observer.ps1 -Runs 1 -DumpDates 1836.3.1 -UntilDate 1836.4.1
#>
[CmdletBinding()]
param(
    # how many observer runs to do
    [int]      $Runs = 3,
    # in-game dates the metric is dumped on. Each MUST be the 1st of a month (on_monthly_pulse).
    # Several dates cost nothing but a few log lines and are cheap insurance: if a long run is
    # cut short, the earlier dumps still landed.
    [string[]] $DumpDates = @("1840.1.1"),
    # in-game date the game quits itself on
    [string]   $UntilDate = "1841.1.1",
    # country tags whose markets we dump
    [string[]] $Tags = @("GBR", "FRA"),
    [string]   $Game = $(if ($env:VIC3_GAME) { $env:VIC3_GAME } else { "C:\Program Files (x86)\Steam\steamapps\common\Victoria 3\game" }),
    # the mod under test; default = what build.ps1 deploys. Any absolute path works, so an
    # alternate build (build.ps1 -SaveTo <name> -> mod_<name>\) can be run without deploying it.
    # It MUST carry telemetry (build.ps1 -Telemetry/-TelemetryOn), including the vanilla control
    # arm, which is a real mod built by build.ps1 -ControlOnly.
    [string]   $ModPath = "",
    # ⭐ THIRD-PARTY MODS LOADED BESIDE THE MOD UNDER TEST (2026-11-15; run_schedule `kind: external`): each path is a complete mod
    #   folder that is NOT ours (another author's mod, a frozen copy outside the Workshop folder), enabled in content_load.json BEFORE
    #   -ModPath. -ModPath is then the telemetry-only control build, so the arm is "that mod + our instrument" and nothing of ours
    #   touches its content. Several paths: separate with | (-File hands an array over as one string). build_state.json records each
    #   one's metadata and layout fingerprint and names the arm `external+<mod id>`; meta.json records whether the game's own mod list
    #   in debug.log named each path (`external_mods_listed`) - a path the game did not list means the run played without that mod.
    [string[]] $ExtraModPaths = @(),
    # EXTRA game launch arguments, space-separated (2026-10-08, the tick-cost probes: e.g. "-script_profiling"). Appended
    # after the observer's own; recorded in meta.json with them. Empty = the standard launch.
    [string]   $ExtraGameArgs = "",
    # the config the mod under test was built from; recorded (with its hash) in build_state.json
    [string]   $BuildConfig = "",
    # L54, the same-book gate (2026-11-17; lib_same_book.ps1, BALANCE_FRAMEWORK 10.118): the book's other half - the tree twin
    # the emitters paired with -BuildConfig - recorded with its hash beside the config's (build_state.json tree_sha256), and
    # what kind of run this is: full | checkpoint | probe:syntax | probe:performance | continuation | short, against the
    # schedule's full span. The scheduler passes all three; a hand run leaves them empty and build_state.json says so.
    [string]   $BuildTree = "",
    [string]   $RunKind = "",
    [string]   $FullUntil = "",
    # short label for this batch, e.g. "vanilla-baseline"
    [string]   $Label = "",
    # path to a JSON file whose contents become build_state.json's "agentic" block
    [string]   $Notes = "",
    [string]   $OutRoot = "",
    # Write straight into -OutRoot instead of creating a timestamped subfolder under it, AND
    # collapse the single run's own folder + session-level aggregates into it. The scheduler owns
    # the folder naming and always runs exactly one run per invocation, so without this a scheduled
    # run nests three deep (run001_setup\<stamp>\run01\) and duplicates its own results one level up
    # (markets_all.tsv == run01\markets.tsv, session.json == run01\meta.json).
    [switch]   $FlatOut,
    # Session id. The scheduler passes ITS stamp so one run has ONE identity across
    # build_state.json, session.json, the folder name and the telemetry token.
    [string]   $Stamp = "",
    # How often the game autosaves - the ONLY way to make a crash resumable, since no script
    # effect can save the game. Values are the engine's own (exe: SETTING_AUTOSAVE / OPTION_*);
    # note "halfyear" has no underscore while "five_year" does.
    # WARNING: this OVERWRITES the player's own autosave*.v3 slots. See MODDING_NOTES.
    [ValidateSet("never", "monthly", "quarteryear", "halfyear", "five_year", "yearly")]
    [string]   $AutosaveInterval = "five_year",

    # ⭐ CONTINUATION MODE (2026-08-16): launch attempt 1 with -continuelastsave, i.e. CONTINUE a
    # prior run's world from the newest save on the machine instead of starting a fresh 1836 game.
    # The CALLER owns making sure that newest save is the intended one (nothing else may write saves
    # between the source run's end and this launch). -ContinueExpectAfter is the guard: if the first
    # tick lands BEFORE this date the load failed and -handsoff began a fresh 1836 game (the same
    # failure mode the resume ladder handles), and the run is abandoned loudly instead of silently
    # measuring a fresh world. The proven-safe flag combination is the resume path's own
    # (-continuelastsave + -handsoff keeps observer mode — verified 2026-08-06, session resume_diag).
    [switch]   $ContinueFromSave,
    [string]   $ContinueExpectAfter = "",
    # ⭐ A NAMED SAVE TO CONTINUE FROM (2026-10-11, the 1900 → 1936 finishes of 20261010_132640): the save is FED before attempt 1
    # exactly as the L32 resume feeder feeds a crash resume - copied under the title continue_game.json names, mtime now - so the
    # engine loads THIS file, whatever else sits in the save folder. Implies -ContinueFromSave. Recorded in meta.json.
    [string]   $ContinueSave = "",
    # Wall seconds already spent on this run by an EARLIER launch that was killed (2026-09-13: run 1 of
    # 20260910_151220 died with the agent app at 1935.2, landmine L30, and was finished by hand from its
    # 1935.1.1 autosave). meta.json's wall_seconds is the SUM - what a player actually waited through -
    # and the two halves are kept beside it (wall_seconds_prior / wall_seconds_this_launch), so row P
    # reads the century, not the last launch. Read the prior half off the killed launch's own last tick
    # line in run.log ("...12 771s  in-game 1935.2.18"), and pass only the play up to where this launch
    # takes over; the load time of a continuation is not play and is not in it.
    [double]   $PriorWallSeconds = 0,
    # How many times a run may be resumed FROM THE SAME AUTOSAVE before that save is declared poisoned
    # and the run abandoned. 0 disables resuming (an abnormal exit then just ends the run).
    #
    # ⚠⚠ THIS COUNTS CONSECUTIVE RETRIES OF ONE SAVE, NOT RESUMES IN TOTAL (semantics changed
    # 2026-08-06, user). Reaching the next autosave RESETS it, so a healthy run that crashes repeatedly
    # at DIFFERENT points is never cut off by a budget - only a run that cannot get past one specific
    # save is, which is the only case where retrying is futile.
    #
    # WHY IT CHANGED. It used to cap resumes in total, at 5. Once the resume verdict stopped reading a
    # stale clock and resumes began succeeding, that total immediately became the binding constraint:
    # run 2 of `20260806_110926_vanilla-retest-2` crashed at 1875, 1901, 1927, 1929 and 1932, recovered
    # from EVERY one, and was then cut off at **1933.3.1** — three in-game years short of its target,
    # after 2 h 21 m. Nothing had gone wrong; a counter ran out. Measured crash rate is 4–6 CTDs per
    # century, so any fixed total is either too small for a long run or too large to catch a poisoned
    # save. Per-save is the distinction that actually matters.
    #
    # ⚠ IT STILL CANNOT LOOP. Resetting requires reaching the NEXT autosave, i.e. real forward progress
    # of about one autosave interval — so the number of resets is bounded by the campaign length
    # (~100 with `yearly`), and the run ends at its target date regardless. A run that crashes without
    # progressing keeps the same save key and is stopped after this many tries.
    # ⚠ Each retry replays up to one autosave interval, so `resumes` in meta.json is still worth
    # watching: it is now a stability signal rather than a budget, and a large value means the run
    # spent real time re-treading ground.
    [int]      $MaxResumes = 5,   # L32: attempts per resume process (one member each); was the per-save retry budget
    # How far the resume ladder may walk BACK through the autosave ring when a save is unusable — either
    # it will not load, or it loads and the game dies on it. 2 covers a poisoned gamestate that spans one
    # autosave interval; walking further starts throwing away real progress to chase a run that is very
    # probably lost. 0 disables stepping back entirely (the pre-2026-08-14 behaviour for the stuck case).
    [int]      $MaxStepBack = 2,
    [int]      $ResumeWindowYears = 5,   # L32 feeder: a re-crash within this many in-game years of a process's first crash feeds the next-older ORIGINAL
    # On an abnormal exit with NO crash artifact, wait this long for a keypress before deciding
    # it was a crash rather than you. Any key = you did it = stop the batch.
    [int]      $StopGraceSeconds = 60,
    # must match the token the builder stamped into the mod's telemetry
    [string]   $TelemetryToken = "",
    # hard watchdog: kill the process if a single run exceeds this
    [int]      $TimeoutMinutes = 45,
    # ⭐ L41 (2026-10-28): the in-game date unmoved this many minutes while the game runs (a player pause by a click or key in the game
    #   window, or a hang) => stop the game (Stop-GameVerified) and resume the run from its autosaves through the L32 feeder, instead of
    #   letting the watchdog end the run short. 0 disables. Not counted before the attempt's first tick (a slow load is not a freeze).
    [int]      $FrozenMinutes = 15,
    # ⭐ THE NO-DLC LOAD TEST (2026-10-26; POLISH_1_0.md "Where it stands", CLAUDE.md §5.1 rule 1): disable EVERY installed DLC for this
    #   run. Each DLC's `pops_id` (read from its descriptor, <game>\dlc\<folder>\<name>.dlc) goes into content_load.json's `disabledDLC` as
    #   { "paradoxAppId": "<pops_id>" } - the form the Paradox launcher writes (its content-load schema; its DLC id is the descriptor's
    #   pops_id). Throws when no descriptor is found. The game logs a "Mounted Data: ...\game\dlc\<folder>" line for every DLC it loads, so
    #   meta.json records what was asked (`disabled_dlc`), what was mounted (`dlc_mounted`) and whether no DLC was (`no_dlc_verified`).
    [switch]   $DisableAllDlc,
    # ⭐ A RELEASE-BUILD RUN (2026-10-29; run_schedule `kind: release`): the player build carries no telemetry by design (build.ps1 -Release
    #   refuses it), so the no-telemetry refusal below is waived. Nothing is harvested from the markets; the run still yields its saves,
    #   tick lines (wall clock, the L41 freeze watch), crash resumes and error log, which is what a crash / stall check of the shipped build needs.
    [switch]   $NoTelemetry,
    # leave content_load.json / pdx_settings.json as the harness set them
    [switch]   $NoRestore
)

$ErrorActionPreference = "Stop"
Set-StrictMode -Version 2.0

# ---------------------------------------------------------------- paths ----

$RepoRoot = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
$Doc      = Join-Path $env:USERPROFILE "Documents\Paradox Interactive\Victoria 3"
$Binaries = Join-Path (Split-Path -Parent $Game) "binaries"
$Exe      = Join-Path $Binaries "victoria3.exe"
$LogDir   = Join-Path $Doc "logs"
$SaveDir  = Join-Path $Doc "save games"
# L62: every copy INTO the save folder goes through Invoke-SaveFeed, which writes only harness-owned names (never a player's save)
. (Join-Path $PSScriptRoot "lib_save_feed.ps1")

if (-not $ModPath) { $ModPath = Join-Path $Doc "mod\pm_tech_rehaul" }
if (-not $OutRoot) { $OutRoot = Join-Path $PSScriptRoot "sessions" }   # ONE results root

foreach ($p in @($Exe, $ModPath)) {
    if (-not (Test-Path $p)) { throw "not found: $p" }
}
if ($ContinueSave) {
    if (-not (Test-Path -LiteralPath $ContinueSave)) { throw "-ContinueSave: not found: $ContinueSave" }
    $ContinueFromSave = [switch]$true
}
# Telemetry lives in the mod under test - there is no fallback generator here any more, so a mod
# without it would run for the full span and harvest nothing. Fail before burning the game time.
$TelemetryFile = Join-Path $ModPath "common\on_actions\zzz_v3tb_telemetry.txt"
if ($NoTelemetry) {
    if (Test-Path $TelemetryFile) { throw "-NoTelemetry: the mod under test carries telemetry ($TelemetryFile) - a release-build run takes the release build, which has none." }
} elseif (-not (Test-Path $TelemetryFile)) {
    throw "the mod under test carries no telemetry: $TelemetryFile is missing. Build it with build.ps1 -Telemetry <spec.json> (or -TelemetryOn), or -ControlOnly for the vanilla control arm (or pass -NoTelemetry for a release-build run)."
}
if ($FlatOut -and $Runs -ne 1) { throw "-FlatOut writes ONE run straight into -OutRoot; use -Runs 1 (the scheduler always does)." }
# `powershell -File script.ps1 -DumpDates a,b` hands the whole "a,b" over as ONE string (-File
# does not parse arrays, unlike -Command), so accept both forms.
$DumpDates = @($DumpDates | ForEach-Object { $_ -split ',' } | Where-Object { $_ })
$Tags      = @($Tags      | ForEach-Object { $_ -split ',' } | Where-Object { $_ })
# third-party mods beside the mod under test (-ExtraModPaths): every one must be a real mod folder, and none may be the mod under test
$ExtraModPaths = @($ExtraModPaths | ForEach-Object { $_ -split '\|' } | ForEach-Object { $_.Trim().TrimEnd('\', '/') } | Where-Object { $_ })
foreach ($xm in $ExtraModPaths) {
    if (-not (Test-Path -LiteralPath (Join-Path $xm ".metadata\metadata.json"))) { throw "-ExtraModPaths: no .metadata\metadata.json under $xm - not a Victoria 3 mod folder" }
    if ((Resolve-Path -LiteralPath $xm).Path.TrimEnd('\') -eq (Resolve-Path -LiteralPath $ModPath).Path.TrimEnd('\')) { throw "-ExtraModPaths names the mod under test itself: $xm" }
}
if ($ExtraModPaths.Count -and $NoTelemetry) { throw "-ExtraModPaths with -NoTelemetry: a third-party arm is that mod + the telemetry-only control build; a release-build run takes no extra mods." }

foreach ($d in $DumpDates) {
    if ($d -notmatch '^\d{3,4}\.\d{1,2}\.1$') { throw "dump date '$d' must be the 1st of a month (on_monthly_pulse fires then), e.g. 1886.1.1" }
}

if (-not $Stamp) { $Stamp = Get-Date -Format "yyyyMMdd_HHmmss" }
$SessionDir = $(if ($FlatOut) { $OutRoot } else { Join-Path $OutRoot $Stamp })
$null = New-Item -ItemType Directory -Force -Path $SessionDir
# under -FlatOut this file sits next to the run's own artifacts, so name it for what it is
$SessionLog = Join-Path $SessionDir $(if ($FlatOut) { "run.log" } else { "session.log" })

$Utf8NoBom = New-Object System.Text.UTF8Encoding($false)   # harness output; game content is the builder's job

function Write-Log {
    param([string]$Message, [string]$Level = "INFO")
    $line = "[{0}] [{1}] {2}" -f (Get-Date -Format "HH:mm:ss"), $Level, $Message
    Write-Host $line
    # ⚠⚠ A LOG LINE IS NEVER WORTH THE RUN (2026-09-07, run 12 of the 60-run batch). Add-Content opens the file for
    # read+write to seek to its end, and while ANY other process holds it open — a `tail -1 run.log` from the batch
    # heartbeat, a `grep -c` — it throws "Stream was not readable" (reproduced: 1,041 of 2,677 appends failed against
    # Git Bash readers). Under $ErrorActionPreference = "Stop" that single throw inside the tick loop unwound the whole
    # observer at 07:14:40 with the game still running, and every later run of the batch died on the
    # already-running guard. So: retry briefly, then give up on the FILE line, never on the run.
    for ($try = 1; $try -le 8; $try++) {
        try { Add-Content -Path $SessionLog -Value $line -Encoding utf8 -ErrorAction Stop; return }
        catch { Start-Sleep -Milliseconds (25 * $try) }
    }
    Write-Host "[log line not written to run.log after 8 tries - the file was held open by another process]"
}

# ------------------------------------------------------------ log tail ----
# Reads a growing log while the game holds it open, and survives the game's own
# rotation (debug.log -> debug.1.log) by restarting when the file shrinks.

function New-Tail {
    # Start at the CURRENT end of file: at this point the log still holds the previous
    # run's content, which the game rotates away a second later (we detect the shrink
    # and restart at 0, so nothing from this run is missed).
    #
    # $Mirror opens a continuous copy. This is what makes long runs viable: the game's own
    # logs are a 5 x 512 KB rotating ring, and dedicated_server.log alone fills one slot per
    # 5 in-game years - a full-length campaign would have thrown its early game away long
    # before the run ends. The mirror is written as the run happens, so it never rotates,
    # and it holds exactly one run (unlike the copied ring, which mixes runs).
    # $Append keeps one run in one mirror file across a crash resume.
    param([string]$Path, [string]$Mirror = "", [bool]$Append = $false)
    $len = Get-TrueLength $Path
    if ($len -lt 0) { $len = 0L; if (Test-Path $Path) { $len = (Get-Item $Path).Length } }
    $writer = $null
    if ($Mirror) {
        $writer = New-Object System.IO.StreamWriter($Mirror, $Append, (New-Object System.Text.UTF8Encoding($false)))
        $writer.AutoFlush = $true   # survive a harness crash mid-run
    }
    # Sig/Seen support the multi-rotation drain in Read-Tail: a rotated segment never changes
    # again, so its first ~120 chars (which begin with a timestamp) identify it for good.
    # ⚠ Seen is SEEDED with every rotated segment already in the ring at launch. The game rotates the
    # ring at startup, so those segments shift one slot (.1 -> .2 ...) and the drain would otherwise
    # read them whole as if they had appeared during this run: on 2026-09-13 a continuation launched
    # a day after the previous session took that session's first surviving tick, 1914.2.10, as its
    # own landing one second after the game started and abandoned itself. Anything on disk before
    # the launch belongs to an earlier session, whatever its clock stamp says (the stamps carry no date).
    $seen = New-Object 'System.Collections.Generic.HashSet[string]'
    $dir0 = Split-Path -Parent $Path; $base0 = [IO.Path]::GetFileNameWithoutExtension($Path); $ext0 = [IO.Path]::GetExtension($Path)
    for ($i = 1; $i -le 5; $i++) {
        $s0 = Get-SegmentSig (Join-Path $dir0 ("{0}.{1}{2}" -f $base0, $i, $ext0))
        if ($s0) { $null = $seen.Add($s0) }
    }
    return @{ Path = $Path; Pos = $len; Buf = ""; Writer = $writer; Lines = 0L
              Sig = (Get-SegmentSig $Path); Seen = $seen
              Lost = 0L
              # Seen2 de-duplicates V3TB lines across re-read segments; Dups counts what it caught.
              Seen2 = (New-Object 'System.Collections.Generic.HashSet[string]'); Dups = 0L }
}

function Get-SegmentSig {
    # First ~120 chars of a file, used as its identity. Empty string when unreadable.
    param([string]$Path)
    if (-not (Test-Path $Path)) { return "" }
    $share = [System.IO.FileShare]::ReadWrite -bor [System.IO.FileShare]::Delete
    $fs = $null
    try {
        $fs = [System.IO.File]::Open($Path, [System.IO.FileMode]::Open, [System.IO.FileAccess]::Read, $share)
        $n = [int][Math]::Min(120, $fs.Length)
        if ($n -le 0) { return "" }
        $b = New-Object byte[] $n
        $null = $fs.Read($b, 0, $n)
        return [System.Text.Encoding]::UTF8.GetString($b, 0, $n)
    } catch { return "" } finally { if ($fs) { $fs.Dispose() } }
}

function Get-TrueLength {
    # The file's size read through a HANDLE, -1 when it cannot be opened this instant. Never Get-Item's Length: that is
    # the DIRECTORY entry, which NTFS updates lazily for a file another process holds open (landmine L28).
    param([string]$Path)
    if (-not (Test-Path $Path)) { return -1L }
    $share = [System.IO.FileShare]::ReadWrite -bor [System.IO.FileShare]::Delete
    $fs = $null
    try {
        $fs = [System.IO.File]::Open($Path, [System.IO.FileMode]::Open, [System.IO.FileAccess]::Read, $share)
        return [long]$fs.Length
    } catch { return -1L } finally { if ($fs) { $fs.Dispose() } }
}

function Test-SameSegment {
    # Do two signatures name the same file? A signature taken while the file was shorter than 120 bytes is a PREFIX of the
    # one taken later, so a plain -eq called the same file two different files and re-copied it (landmine L28, 2026-10-21).
    param([string]$A, [string]$B)
    if (-not $A -or -not $B) { return $false }
    if ($A.Length -eq $B.Length) { return ($A -ceq $B) }
    if ($A.Length -lt $B.Length) { return $B.StartsWith($A, [System.StringComparison]::Ordinal) }
    return $A.StartsWith($B, [System.StringComparison]::Ordinal)
}

function Close-Tail {
    param($State)
    if ($State.Writer) { $State.Writer.Flush(); $State.Writer.Dispose(); $State.Writer = $null }
}

function Read-Chunk {
    # Read $Path from $From to EOF. Returns "" on any failure (log momentarily locked).
    param([string]$Path, [long]$From)
    if (-not (Test-Path $Path)) { return "" }
    $share = [System.IO.FileShare]::ReadWrite -bor [System.IO.FileShare]::Delete
    $fs = $null
    try {
        $fs = [System.IO.File]::Open($Path, [System.IO.FileMode]::Open, [System.IO.FileAccess]::Read, $share)
        if ($fs.Length -le $From) { return "" }
        $null  = $fs.Seek($From, [System.IO.SeekOrigin]::Begin)
        $count = [int]($fs.Length - $From)
        $bytes = New-Object byte[] $count
        $read  = $fs.Read($bytes, 0, $count)
        return [System.Text.Encoding]::UTF8.GetString($bytes, 0, $read)
    } catch {
        return ""
    } finally {
        if ($fs) { $fs.Dispose() }
    }
}

function Add-TailChunk {
    # Split a chunk into complete lines, emit + mirror them, keep any trailing partial.
    #
    # DE-DUPLICATES telemetry lines. The multi-rotation drain can re-read a segment in a narrow
    # window (measured 2026-08-01: 2202 duplicate lines in one run), which inflates every count
    # taken off the mirror. Only V3TB lines are tracked - they are what analysis consumes, and
    # bounding the set to them keeps memory sane. The game's own chatter is passed through
    # untouched, since duplicate engine log lines are harmless and tracking them all is not.
    param($State, [string]$Text, $Lines)
    if (-not $Text) { return }
    $parts = ($State.Buf + $Text) -split "`r?`n"
    for ($i = 0; $i -lt $parts.Count - 1; $i++) {
        $line = $parts[$i]
        # $null MUST be on the LEFT. `$hashset -ne $null` makes PowerShell treat the left operand as
        # a COLLECTION and FILTER it, returning the non-null elements - so an EMPTY set yields an
        # empty result, which is falsy, and the guard is false forever. That is exactly what happened:
        # the set started empty, the branch never ran, nothing was ever added, and the de-duplication
        # silently did nothing while reporting 0 (measured: 4244 duplicates reached the mirror anyway).
        if ($null -ne $State.Seen2 -and $line.Contains('V3TB|')) {
            $key = $line.Substring($line.IndexOf('V3TB|'))
            if (-not $State.Seen2.Add($key)) { $State.Dups++; continue }
            # Runaway guard: stop tracking rather than exhaust memory on a very long run.
            if ($State.Seen2.Count -gt 4000000) { $State.Seen2 = $null }
        }
        $null = $Lines.Add($line)
        if ($State.Writer) { $State.Writer.WriteLine($line); $State.Lines++ }
    }
    $State.Buf = $parts[$parts.Count - 1]
}

function Read-Tail {
    param($State)
    $lines = New-Object System.Collections.Generic.List[string]
    if (-not (Test-Path $State.Path)) { return $lines }
    # The length comes through a handle (Get-TrueLength), so a stale directory entry can no longer fake a shrink; a file
    # that cannot be opened this instant is tried again on the next poll.
    $len = Get-TrueLength $State.Path
    if ($len -lt 0) { return $lines }

    if ($len -lt $State.Pos) {
        # ⚠ LANDMINE L28 — A SHRUNK LENGTH IS NOT ALWAYS A ROTATION. Get-Item reads the DIRECTORY
        # entry, which NTFS updates lazily for a file another process holds open, while Read-Chunk
        # reads through a handle and sees the true size - so for seconds at a time the directory
        # length sits BELOW the position we have already read to. Treating that as a rotation reset
        # Pos to 0 and re-copied the whole current file every 250 ms poll: run 4 of canon4-je-n5
        # appended one 946-line chunk 27 times in eight seconds (seams "recovered 0 chars from []"),
        # canon-n7 run 1 sixteen times. V3TB lines were saved by Seen2; every other line (the research
        # journal's PMR_JE completions, the game's own events) was multiplied. A real rotation gives
        # the current path a NEW first line, so an unchanged signature means a stale length: wait.
        # ⚠ 2026-10-21: two more ways the same file read as a new one — an unreadable signature ("" from a failed open of a
        # file that is not empty) and a remembered signature taken while the file was under 120 bytes. Both now WAIT.
        $sigNow = Get-SegmentSig $State.Path
        if ($len -gt 0 -and -not $sigNow) { return $lines }
        if (Test-SameSegment $sigNow $State.Sig) { return $lines }
        # The game rotated this log out from under us. The ring is 5 x 512 KB and a SINGLE
        # telemetry dump can write ~450 KB, so more than one rotation can happen between polls -
        # the earlier "read <name>.1" fix handled exactly one and silently lost whole segments
        # beyond that (measured 2026-07-31: 1046 GDP lines emitted, 0 mirrored).
        #
        # So drain every segment we have not already consumed, OLDEST first (.5 -> .1): the one
        # matching our remembered signature is the file we were reading, so take it from Pos;
        # any other unseen segment appeared entirely after our last poll, so take all of it.
        $dir  = Split-Path -Parent $State.Path
        $base = [IO.Path]::GetFileNameWithoutExtension($State.Path)
        $ext  = [IO.Path]::GetExtension($State.Path)
        $recoveredChars = 0; $drained = @()
        for ($i = 5; $i -ge 1; $i--) {
            $rot = Join-Path $dir ("{0}.{1}{2}" -f $base, $i, $ext)
            if (-not (Test-Path $rot)) { continue }
            $sig = Get-SegmentSig $rot
            if (-not $sig) { continue }
            $from = 0L
            if (Test-SameSegment $sig $State.Sig) { $from = $State.Pos }   # our file, continue where we left off
            elseif ($State.Seen.Contains($sig)) { continue }        # already drained on an earlier poll
            $chunk = Read-Chunk $rot $from
            if ($chunk) {
                Add-TailChunk $State $chunk $lines
                if ($State.Buf) {   # a rotated file is finished: no partial line can still grow
                    $null = $lines.Add($State.Buf)
                    if ($State.Writer) { $State.Writer.WriteLine($State.Buf); $State.Lines++ }
                    $State.Buf = ""
                }
                $recoveredChars += $chunk.Length
                $drained += "$base.$i$ext"
            }
            $null = $State.Seen.Add($sig)
        }
        $State.Pos = 0L; $State.Buf = ""
        $State.Sig = Get-SegmentSig $State.Path
        if ($State.Writer) {
            # NOTE: build the string first - inside a method call's parens a comma is an
            # ARGUMENT separator, so an inline `-f a, b, c` would hand -f only its first value
            $seam = "--- harness: source log rotated at {0}, recovered {1} chars from [{2}] ---" -f `
                    (Get-Date -Format "HH:mm:ss"), $recoveredChars, ($drained -join ', ')
            $State.Writer.WriteLine($seam)
        }
    }

    if ($len -gt $State.Pos) {
        # a signature taken while the file was short is refreshed until it holds the full 120 chars
        if ("$($State.Sig)".Length -lt 120) { $s = Get-SegmentSig $State.Path; if ($s) { $State.Sig = $s } }
        $text = Read-Chunk $State.Path $State.Pos
        if ($text) {
            $State.Pos = $State.Pos + [System.Text.Encoding]::UTF8.GetByteCount($text)
            Add-TailChunk $State $text $lines
        }
    }
    return $lines
}

function Test-MirrorIntegrity {
    <#
      A silent 96% loss is worse than a crash. After a run, compare what we mirrored against what
      the game's own ring still holds: every V3TB line present in the ring MUST also be in the
      mirror (the mirror is a superset - it also holds segments the ring has since discarded).
      Returns the number of ring lines missing from the mirror; 0 is healthy.
    #>
    param([string]$MirrorPath, [string]$LogDir, [string]$Token)
    if (-not (Test-Path $MirrorPath)) { return -1 }
    $mine = New-Object 'System.Collections.Generic.HashSet[string]'
    foreach ($l in [System.IO.File]::ReadLines($MirrorPath)) {
        if ($l.Contains("V3TB|$Token|")) { $null = $mine.Add($l.Substring($l.IndexOf("V3TB|"))) }
    }
    $missing = 0
    foreach ($f in (Get-ChildItem $LogDir -Filter 'debug*.log' -ErrorAction SilentlyContinue)) {
        try {
            foreach ($l in [System.IO.File]::ReadLines($f.FullName)) {
                if ($l.Contains("V3TB|$Token|")) {
                    if (-not $mine.Contains($l.Substring($l.IndexOf("V3TB|")))) { $missing++ }
                }
            }
        } catch { }
    }
    return $missing
}

# ------------------------------------------------------------- helpers ----

function Get-V3tbPayload {
    param([string]$Line)
    $i = $Line.IndexOf("V3TB|")
    if ($i -lt 0) { return $null }
    return $Line.Substring($i)
}

function Set-ContentLoad {
    param([string[]]$ModDirs, [string[]]$DisabledDlc = @())
    $entries = @()
    foreach ($d in $ModDirs) { $entries += ('{"path":"' + ($d -replace '\\', '/') + '"}') }
    $dlcEntries = @()
    foreach ($id in $DisabledDlc) { $dlcEntries += ('{"paradoxAppId":"' + $id + '"}') }
    $json = '{"enabledMods":[' + ($entries -join ',') + '],"disabledDLC":[' + ($dlcEntries -join ',') + '],"enabledUGC":[]}'
    [System.IO.File]::WriteAllText((Join-Path $Doc "content_load.json"), $json, $Utf8NoBom)
    return $json
}

function Get-InstalledDlcIds {
    # every installed DLC's pops_id, from its descriptor <game>\dlc\<folder>\<name>.dlc (`pops_id = "dlc001_preorder"`) - the id the
    # launcher writes into content_load.json's disabledDLC (-DisableAllDlc)
    $dir = Join-Path $Game "dlc"
    $ids = @()
    foreach ($sub in @(Get-ChildItem $dir -Directory -ErrorAction SilentlyContinue)) {
        foreach ($f in @(Get-ChildItem $sub.FullName -Filter '*.dlc' -File -ErrorAction SilentlyContinue)) {
            $m = [regex]::Match([System.IO.File]::ReadAllText($f.FullName), '(?m)^\s*pops_id\s*=\s*"([^"]+)"')
            if (-not $m.Success) { throw "-DisableAllDlc: $($f.FullName) has no pops_id, so this DLC cannot be named in content_load.json" }
            $ids += $m.Groups[1].Value
        }
    }
    if ($ids.Count -eq 0) { throw "-DisableAllDlc: no DLC descriptor under $dir - there is nothing to disable, and the run would prove nothing" }
    return ,$ids
}

function Set-JsonSetting {
    # The game REWRITES pdx_settings.json on exit and drops keys it considers default,
    # so never assume a category or key is still there.
    param($Root, [string]$Category, [string]$Key, $Value)
    # (an empty category is an empty PSObject, so .Properties.Name would trip StrictMode)
    $rootNames = @($Root.PSObject.Properties | ForEach-Object { $_.Name })
    if ($rootNames -notcontains $Category) {
        $Root | Add-Member -NotePropertyName $Category -NotePropertyValue (New-Object PSObject)
    }
    $cat = $Root.$Category
    $catNames = @($cat.PSObject.Properties | ForEach-Object { $_.Name })
    if ($catNames -notcontains $Key) {
        $cat | Add-Member -NotePropertyName $Key -NotePropertyValue $Value
    } else {
        $cat.$Key = $Value
    }
}

function Set-RunSettings {
    # windowed so a run cannot hijack the desktop; english so logged strings stay stable
    $f = Join-Path $Doc "pdx_settings.json"
    $s = Get-Content $f -Raw | ConvertFrom-Json
    Set-JsonSetting $s "Graphics" "display_mode" "windowed"
    Set-JsonSetting $s "System"   "language"     "l_english"
    Set-JsonSetting $s "game"     "save_on_exit" $false
    # Autosaves are the ONLY way to make a crash resumable - no script effect can save the game.
    # They cost a stall and ~14-95 MB per write, and they OVERWRITE the player's autosave slots.
    Set-JsonSetting $s "game"     "autosave"     $AutosaveInterval
    [System.IO.File]::WriteAllText($f, ($s | ConvertTo-Json -Depth 12 -Compress), $Utf8NoBom)
}

# --------------------------------------------------------- build state ----
# One build_state.json per batch: what was under test, so a session's numbers stay
# interpretable months later. Deliberately a TREE with two halves:
#   deterministic - filled from the machine, never from a description. Grows as we learn
#                   which knobs matter; anything added here must be machine-read.
#   agentic       - free text supplied via -Notes/-Label. A stopgap while the parameter
#                   sweep is driven by hand; it explains what a build IS and why it ran.
# Read it as: deterministic answers "what exactly ran", agentic answers "what were we asking".

function Get-DirFingerprint {
    param([string]$Dir)
    if (-not $Dir -or -not (Test-Path $Dir)) { return $null }
    $files = @(Get-ChildItem $Dir -Recurse -File -ErrorAction SilentlyContinue)
    $bytes = 0L
    $sb = New-Object System.Text.StringBuilder
    foreach ($f in ($files | Sort-Object FullName)) {
        $bytes += $f.Length
        $null = $sb.Append($f.FullName.Substring($Dir.Length)).Append(':').Append($f.Length).Append(';')
    }
    $sha  = [System.Security.Cryptography.SHA256]::Create()
    $hash = ($sha.ComputeHash([System.Text.Encoding]::UTF8.GetBytes($sb.ToString())) |
             ForEach-Object { $_.ToString("x2") }) -join ""
    $sha.Dispose()
    return [ordered]@{ file_count = $files.Count; bytes = $bytes; layout_sha256 = $hash.Substring(0, 16) }
}

function Get-FileSha {
    param([string]$Path)
    if (-not $Path -or -not (Test-Path $Path)) { return $null }
    return (Get-FileHash $Path -Algorithm SHA256).Hash.Substring(0, 16).ToLower()
}

# L54: the same-book functions (the content-layout fingerprint, which build inputs are uncommitted). Functions only - importing
# the file runs nothing. Everything this script takes from it is wrapped below so that it can never cost a run its launch.
. (Join-Path $PSScriptRoot 'lib_same_book.ps1')

function Write-BuildState {
    $modMeta = $null
    if ($ModPath) {
        $mj = Join-Path $ModPath ".metadata\metadata.json"
        if (Test-Path $mj) {
            $m = Get-Content $mj -Raw -Encoding UTF8 | ConvertFrom-Json
            $modMeta = [ordered]@{
                name = $m.name; id = $m.id; version = $m.version
                supported_game_version = $m.supported_game_version
                replace_paths = $(if ($m.PSObject.Properties.Name -contains "replace_paths") { $m.replace_paths } else { @() })
            }
        }
    }

    $git = [ordered]@{ branch = ""; commit = ""; dirty = $null }
    try {
        Push-Location $RepoRoot
        $git.branch = (git rev-parse --abbrev-ref HEAD 2>$null)
        $git.commit = (git rev-parse --short HEAD 2>$null)
        $git.dirty  = @(git status --porcelain 2>$null).Count -gt 0
    } catch { } finally { Pop-Location -ErrorAction SilentlyContinue }
    # L54: `dirty` above is the WHOLE repo, and other sessions edit documents in it all day, so it says little about the build.
    # build_paths_dirty is the build's own inputs (lib_same_book.ps1 Get-SameBookBuildPaths): true = something that builds the
    # mod was uncommitted when this run was built, and no continuation may inherit it; null = git could not say.
    $git['build_paths_dirty'] = $null; $git['dirty_build_paths'] = @()
    try {
        $bp = Get-SameBookDirtyBuildPaths -Repo $RepoRoot
        if ($bp.Ok) { $git['build_paths_dirty'] = (@($bp.Paths).Count -gt 0); $git['dirty_build_paths'] = @($bp.Paths) }
    } catch { }
    # L54: the fingerprint of the BOOK's files alone - every file but the zzz_v3tb_* instrument, whose size follows the run's
    # telemetry spec - so a continuation with a later `until` can be compared with the run it continues. Null if it failed.
    $modFingerprint = Get-DirFingerprint $ModPath
    if ($modFingerprint) {
        $modFingerprint['content_layout_sha256'] = $null
        try { $cl = Get-SameBookLayoutSha -Dir $ModPath -ContentOnly; if ($cl) { $modFingerprint['content_layout_sha256'] = $cl } } catch { }
    }

    $gameVersion = ""
    $ls = Join-Path (Split-Path -Parent $Game) "launcher\launcher-settings.json"
    if (Test-Path $ls) { $gameVersion = (Get-Content $ls -Raw -Encoding UTF8 | ConvertFrom-Json).rawVersion }

    $agentic = [ordered]@{
        label = $Label
        note  = "free-text for now; fill deterministically once the sweep driver exists"
    }
    if ($Notes) {
        if (-not (Test-Path $Notes)) { throw "notes file not found: $Notes" }
        $agentic = Get-Content $Notes -Raw -Encoding UTF8 | ConvertFrom-Json
    }

    # ---- THE ARM. Read off the BUILT MOD, not off the flags it was asked for, so it cannot disagree
    # with what actually loaded. This is the field whose absence cost 2026-08-05: a full day of
    # measurement ran on the tiered mod when vanilla was wanted, and no artifact recorded which.
    #   control            - vanilla + telemetry, no gameplay content
    #   overlay+<what>     - vanilla + telemetry + a small DECLARED overlay. NOT a control.
    #   config             - a full modded build (buildings, PMs, history, …)
    # ⚠ Sessions before 2026-08-06 record `control+pop_needs` for what is now `overlay+pop_needs`.
    # Read that value as overlay; do NOT back-fill it into their build_state.json, which is a
    # historical record rather than a cache.
    # A `deviates_from_vanilla` list names every gameplay file the arm carries, so "how far from
    # vanilla is this" is answerable without re-deriving it from the config.
    $arm = "unknown"; $deviates = @()
    if ($ModPath -and (Test-Path $ModPath)) {
        $isControl = ($modMeta -and $modMeta.id -eq "com.yurcick.v3_testbed_control")
        $isOverlay = ($modMeta -and $modMeta.id -eq "com.yurcick.v3_testbed_overlay")
        # WALK the built mod (since 2026-10-28; it was a six-path probe list that could not see any other kind of content): every
        # directory that holds a file, as `common/<dir>` under common and its top folder elsewhere, leaving out the instrument
        # (`zzz_v3tb_*`, telemetry's own files in every arm), `.metadata/` and the files at the mod's root (the thumbnail).
        $modRoot = (Resolve-Path -LiteralPath $ModPath).Path.TrimEnd('\')
        $deviates = @(Get-ChildItem -LiteralPath $modRoot -Recurse -File |
            Where-Object { $_.Name -notlike 'zzz_v3tb_*' } |
            ForEach-Object { $rel = $_.FullName.Substring($modRoot.Length + 1); $seg = $rel -split '\\'
                if ($seg.Count -lt 2 -or $seg[0] -eq '.metadata') { return }
                if ($seg[0] -eq 'common' -and $seg.Count -ge 3) { "common/$($seg[1])" } else { $seg[0] } } |
            Sort-Object -Unique)
        $arm = if ($isOverlay) {
                   # name WHAT the overlay is, not merely that there is one - "overlay" alone would
                   # be as uninterpretable later as the bare session name that started all this.
                   $what = ($deviates | ForEach-Object { ($_ -split '/')[-1] }) -join '+'
                   $(if ($what) { "overlay+$what" } else { "overlay+EMPTY" })
               }
               elseif (-not $isControl) { "config" }
               elseif ($deviates.Count -eq 0) { "control" }
               else { "control+UNEXPECTED" }   # a control carrying content: the builder should have thrown
    }

    # ---- THIRD-PARTY MODS (-ExtraModPaths, 2026-11-15). The arm is then `external+<mod id>[+<mod id>]`: someone else's mod + our
    # telemetry-only build. It is NEVER a control, and never `config` (no book of ours is in it). Anything but a clean control build
    # under it is refused: our gameplay content beside a third-party mod is two treatments in one arm.
    $external = @()
    foreach ($xm in $ExtraModPaths) {
        $xj = Get-Content (Join-Path $xm ".metadata\metadata.json") -Raw -Encoding UTF8 | ConvertFrom-Json
        $external += [ordered]@{
            path = $xm
            metadata = [ordered]@{ name = $xj.name; id = $xj.id; version = $xj.version; supported_game_version = $xj.supported_game_version }
            fingerprint = (Get-DirFingerprint $xm)
        }
    }
    if ($external.Count) {
        if ($arm -ne "control") { throw "-ExtraModPaths needs the telemetry-only control build as the mod under test (build.ps1 -ControlOnly); this one reads as arm '$arm'." }
        $arm = "external+" + (($external | ForEach-Object { $_.metadata.id }) -join '+')
    }

    $state = [ordered]@{
        schema_version = 2
        generated      = (Get-Date).ToString("s")
        session        = $Stamp
        deterministic  = [ordered]@{
            arm            = $arm
            # L54: full | checkpoint | probe:syntax | probe:performance | continuation | short ("" on a hand run), and the span
            # 'full' means. ledger/lib_runs.mjs reads run_kind here: a probe is never counted as economy data.
            run_kind       = $RunKind
            full_until     = $FullUntil
            deviates_from_vanilla = $deviates
            mod_under_test = $(if ($ModPath) { [ordered]@{
                                    path = $ModPath; metadata = $modMeta
                                    fingerprint = $modFingerprint
                                    built_from_config = $BuildConfig
                                    config_sha256 = (Get-FileSha $BuildConfig)
                                    built_from_tree = $BuildTree          # L54: the config's tree twin, the book's other half
                                    tree_sha256 = (Get-FileSha $BuildTree)
                                } } else { $null })
            external_mods  = $external   # third-party mods loaded before the mod under test (-ExtraModPaths); empty on every other arm
            repo    = $git
            game    = [ordered]@{ version = $gameVersion; exe = $Exe }
            harness = [ordered]@{
                script_sha256 = (Get-FileSha $PSCommandPath)
                runs = $Runs; dump_dates = $DumpDates; until_date = $UntilDate; tags = $Tags
                timeout_minutes = $TimeoutMinutes; autosave_interval = $AutosaveInterval
                max_resumes = $MaxResumes; stop_grace_seconds = $StopGraceSeconds
            }
            host = [ordered]@{ machine = $env:COMPUTERNAME; started = (Get-Date).ToString("s") }
        }
        agentic = $agentic
    }
    [System.IO.File]::WriteAllText((Join-Path $SessionDir "build_state.json"), ($state | ConvertTo-Json -Depth 12), $Utf8NoBom)
    return $state
}

# -------------------------------------------------- crash vs you, and stop ----
# An abnormal exit is either the game dying (resume it) or you killing it (stop the batch).
# Signals, in the order you actually use them:
#   1. a KEYPRESS, at any time while the game runs -> the PRIMARY control (Read-StopKey below:
#      p pause / r resume / s|q stop after this run / x|Esc stop now). Needs a real console.
#   2. a new crashes\victoria3_* dir -> unambiguous CTD (exception.txt + minidump.dmp). This is
#      the crash DISCRIMINATOR, not a stop request.
#   3. a keypress within the grace window -> you killed the game directly, with no minidump.
#   4. a STOP file -> the FALLBACK for headless invocation (no console => signals 1 and 3 cannot
#      work), and the way a keypress reaches a parent run_schedule.ps1 in another process.
# Exit codes are NOT used: Task Manager, Stop-Process and the game's own crash handler are not
# reliably distinguishable, whereas a minidump either exists or does not.

$StopFile      = Join-Path $SessionDir "STOP"
$GlobalStopFile = Join-Path $PSScriptRoot "STOP"   # tools\testbed\STOP - stops ANY session
$CrashDir      = Join-Path $Doc "crashes"

function Test-StopRequested {
    # Either file works. The global one is also how a keypress here propagates to a parent
    # batch driver running in another process.
    return ((Test-Path $StopFile) -or (Test-Path $GlobalStopFile))
}

$script:HasConsole = $true
try { $null = [Console]::KeyAvailable } catch { $script:HasConsole = $false }
# Say so ONCE, loudly, at startup. Redirecting stdout/stderr (Start-Process -RedirectStandardOutput
# / -NoNewWindow) is enough to make [Console]::KeyAvailable throw, which silently disables every
# key below - and until this warning existed a headless launch looked identical to an interactive
# one in the log, so a whole overnight batch could run with no stop control but the STOP file.
if (-not $script:HasConsole) {
    Write-Log "no interactive console - keypress control (p/r/s/q/x) is DISABLED for this session" "WARN"
    Write-Log "  the STOP file is the only stop channel: $(Join-Path $PSScriptRoot 'STOP')" "WARN"
    Write-Log "  to get the keys back, launch into its OWN window and do not redirect stdio" "WARN"
}

function Write-KeyLegend {
    # Printed at the start of every run: the keys are useless if you have to remember them, and
    # they are only live while the game is running.
    if (-not $script:HasConsole) { return }
    Write-Log "controls (press in THIS window, any time while the game runs):"
    Write-Log "  [p] pause   - suspends the watchdog + crash detection. Does NOT pause the GAME;"
    Write-Log "                pause that yourself. Paused time is not counted toward the timeout."
    Write-Log "  [r] resume  - if the game is still up, just resumes watching; if it has exited,"
    Write-Log "                resumes this run from its last autosave."
    Write-Log "  [s] or [q]  - stop AFTER this run finishes: the run completes and is harvested"
    Write-Log "                normally, then the batch ends. Nothing is lost."
    Write-Log "  [x] or ESC  - stop NOW: kills the game immediately. The current run is marked"
    Write-Log "                abandoned and its remaining dumps are lost."
}

function Read-StopKey {
    # Polled every cycle WHILE the game runs:
    #   p = pause   r = resume   s/q = stop after this run   x/Esc = stop now
    # Returns "" / "pause" / "resume" / "after" / "now".
    if (-not $script:HasConsole) { return "" }
    $verdict = ""
    while ([Console]::KeyAvailable) {
        $k = [Console]::ReadKey($true)
        switch ($k.Key) {
            "P"      { $verdict = "pause" }
            "R"      { $verdict = "resume" }
            "S"      { $verdict = "after" }
            "Q"      { $verdict = "after" }
            "X"      { $verdict = "now" }
            "Escape" { $verdict = "now" }
        }
    }
    return $verdict
}

function Set-GlobalStop {
    param([string]$Why)
    Set-Content -Path $GlobalStopFile -Value $Why -Encoding utf8   # seen by a parent batch driver
}

function Measure-OwnErrorLines {
    # L9: the game's logs are a ring shared by every run, so a mirror can begin with an earlier run's lines (the 2026-08-18
    # canon-n2 mirrors did; since the L28 rotation handling a mirror starts at the run's own rotation). Count only the lines
    # whose [HH:MM:SS] stamp falls inside this run's own window - wrap-safe across midnight; a line without a stamp belongs
    # to the entry above it; the harness's own '---' lines count nowhere. Returns @(own, foreign).
    param([string]$Path, [datetime]$From, [datetime]$To)
    if (-not (Test-Path -LiteralPath $Path)) { return @(0, 0) }
    $s0 = $From.TimeOfDay.TotalSeconds - 30; $span = ($To - $From).TotalSeconds + 150
    $own = 0; $foreign = 0; $mine = $true
    foreach ($l in [IO.File]::ReadLines($Path)) {
        if ($l.StartsWith('--- harness')) { continue }
        if ($l -match '^\[(\d\d):(\d\d):(\d\d)\]') {
            $d = (([int]$Matches[1] * 3600 + [int]$Matches[2] * 60 + [int]$Matches[3]) - $s0) % 86400; if ($d -lt 0) { $d += 86400 }
            $mine = ($span -ge 86400) -or ($d -le $span)
        }
        if ($mine) { $own++ } else { $foreign++ }
    }
    return @($own, $foreign)
}

function Stop-GameVerified {
    # L19: 'Stop-Process -Force' and a 3-second sleep once logged a clean stop while the game outlived it (2026-08-17,
    # PID 8420); the game is single-instance, so every later run then failed in seconds and blamed the config. Kill,
    # WAIT for the process to be gone, kill again with taskkill /T if it is not, and log the outcome either way.
    param($Proc)
    $id = $Proc.Id
    Stop-Process -Id $id -Force -ErrorAction SilentlyContinue
    for ($round = 1; $round -le 2; $round++) {
        for ($i = 0; $i -lt 60; $i++) {
            if (-not (Get-Process -Id $id -ErrorAction SilentlyContinue)) {
                Write-Log "game PID $id stopped - verified gone after $([math]::Round($i * 0.5, 1)) s (kill $round)"
                return $true
            }
            Start-Sleep -Milliseconds 500
        }
        if ($round -eq 1) {
            Write-Log "game PID $id still running 30 s after Stop-Process - killing again with taskkill /T (L19)" "WARN"
            $null = & cmd /c "taskkill /F /T /PID $id 2>&1"   # through cmd: a native stderr line under Stop preference throws
        }
    }
    Write-Log "game PID $id SURVIVED two kills - the next run will refuse to start while it lives; end it by hand (L19)" "ERROR"
    return $false
}

function Get-NewCrashDirs {
    param([datetime]$Since)
    if (-not (Test-Path $CrashDir)) { return @() }
    return @(Get-ChildItem $CrashDir -Directory -ErrorAction SilentlyContinue |
             Where-Object { $_.LastWriteTime -ge $Since })
}

function Test-OwnSaveIsNewest {
    # ⚠ The premise first written here — "-continuelastsave loads the newest save on the machine" — was DISPROVED
    # (L32): the engine loads the save continue_game.json names, which the resume feeder below now writes. This
    # check survives as a guard: a newest save older than this run belongs to an earlier run or to the player,
    # and resuming from it would splice a foreign timeline into the data.
    param([datetime]$RunStart)
    $newest = Get-ChildItem $SaveDir -Filter *.v3 -ErrorAction SilentlyContinue |
              Sort-Object LastWriteTime -Descending | Select-Object -First 1
    if (-not $newest) { return $null }
    if ($newest.LastWriteTime -lt $RunStart) { return $null }
    return $newest
}

# ⭐⭐ THE DETERMINISTIC RESUME FEEDER (user-designed 2026-09-14, landmine L32; the record is BUGS_AND_FIXES 2026-09-14/15).
# The engine resumes by loading the save whose TITLE continue_game.json names - its own pointer, rewritten at every completed
# save - NOT the newest file (probed 2026-09-14: with autosave.v3 absent and four intact slots beside it the engine logs
# "Could not load save game [autosave]" and -handsoff begins a fresh 1836 game; a save from another campaign copied in as
# autosave.v3 loads in 28 s). A CTD during the autosave write therefore leaves a pointer no step-back can satisfy. So: on a crash a
# PROCESS opens - the whole autosave set is quarantined into <run>\resume_set_<n>\ and frozen, newest first - and each attempt
# FEEDS one member, newest first, as a COPY under the pointer's title; whatever the engine writes meanwhile is set aside into
# <run>\resume_attempts\attempt<k>\ and never fed. A re-crash within -ResumeWindowYears of the process's first crash feeds the
# next-older ORIGINAL (a crash that soon is presumed the same cause); beyond the window a new process opens from the engine's
# current slots and the old one is trimmed to its newest member. The set exhausted -> the run is abandoned.
# (Get-PointerTitle is gone: the pointer's title is read only inside Invoke-SaveFeed, lib_save_feed.ps1, which refuses a name the
# harness does not own - landmine L62.)
function Get-ResumeSlots {
    # the engine's rotating autosave slots this run owns: never the exit save, never an older campaign's file
    param([datetime]$RunStart)
    return @(Get-ChildItem $SaveDir -Filter 'autosave*.v3' -ErrorAction SilentlyContinue |
             Where-Object { $_.Name -ne 'autosave_exit.v3' -and $_.LastWriteTime -ge $RunStart } |
             Sort-Object LastWriteTime -Descending)
}
function Open-ResumeProcess {
    param([string]$RunDir, [datetime]$RunStart, [string]$CrashTick)
    $n = @($script:ResumeProcesses).Count + 1
    $dir = Join-Path $RunDir ("resume_set_" + $n)
    $null = New-Item -ItemType Directory -Force -Path $dir
    $members = @()
    foreach ($f in (Get-ResumeSlots $RunStart)) {
        $dest = Join-Path $dir $f.Name
        Move-Item -LiteralPath $f.FullName -Destination $dest -Force
        $members += [ordered]@{ name = $f.Name; bytes = $f.Length; mtime = $f.LastWriteTime.ToString("s"); path = $dest }
    }
    $p = [ordered]@{ n = $n; crash_tick = $CrashTick; opened = (Get-Date).ToString("s"); dir = $dir; set = $members
                     cursor = 0; attempts = @(); kept = ""; closed = "" }
    $script:ResumeProcess = $p
    $script:ResumeProcesses = @($script:ResumeProcesses) + @($p)
    $names = ($members | ForEach-Object { "{0} {1:N0}B" -f $_.name, $_.bytes }) -join ', '
    Write-Log "resume process $n opened at $CrashTick - quarantined $($members.Count) autosave(s) into resume_set_$n [$names]" "WARN"
    return $p
}
function Close-ResumeProcess {
    param([string]$Why)
    $p = $script:ResumeProcess
    if (-not $p) { return }
    # trim to the ONE member closest to the crash (the newest - the mid-write evidence); the rest are byte-identical to archived saves
    $removed = 0
    if ($p.set.Count -gt 0) {
        $p.kept = $p.set[0].name
        for ($i = 1; $i -lt $p.set.Count; $i++) { Remove-Item -LiteralPath $p.set[$i].path -Force -ErrorAction SilentlyContinue; $removed++ }
        $script:QuarantinedSaves += @{ name = $p.set[0].name; bytes = $p.set[0].bytes; kept_at = $p.set[0].path
                                       reason = "resume process $($p.n) at $($p.crash_tick): $Why" }
    }
    $p.closed = $Why
    Write-Log "resume process $($p.n) closed ($Why) - kept $($p.kept), removed $removed sibling(s)"
    $script:ResumeProcess = $null
}
function Invoke-ResumeFeed {
    param([string]$RunDir, [datetime]$RunStart, [int]$Attempt)
    $p = $script:ResumeProcess
    $m = $p.set[$p.cursor]
    # set aside whatever the engine created since the process opened (the previous fed copy, new autosaves) - never fed
    $stray = @(Get-ResumeSlots $RunStart)
    if ($stray.Count -gt 0) {
        $aside = Join-Path $RunDir ("resume_attempts\attempt" + $Attempt)
        $null = New-Item -ItemType Directory -Force -Path $aside
        foreach ($f in $stray) { Move-Item -LiteralPath $f.FullName -Destination (Join-Path $aside $f.Name) -Force }
    }
    # L62: under the pointer's title only when it is an engine autosave slot, else under the harness's own feed name
    $title = Invoke-SaveFeed -Doc $Doc -SaveDir $SaveDir -Source $m.path
    Write-Log ("resume feed {0}/{1} (process {2}): {3} ({4:N0} B, saved {5}) as {6}.v3; {7} engine save(s) set aside" -f `
        ($p.cursor + 1), $p.set.Count, $p.n, $m.name, $m.bytes, $m.mtime, $title, $stray.Count) "WARN"
    $p.attempts = @($p.attempts) + @([ordered]@{ k = $Attempt; member = $m.name; fed_as = ($title + ".v3")
                                                 set_aside = @($stray | ForEach-Object { $_.Name }); landed = ""; ended = ""; outcome = "" })
    return $m
}

function ConvertTo-DateNum {
    # "1886.1.1" / "1886.1.1.6" -> 18860101, for ordering. Returns 0 if unparseable.
    param([string]$D)
    if (-not $D) { return 0 }
    $p = $D.Split('.')
    if ($p.Count -lt 3) { return 0 }
    return ([int]$p[0]) * 10000 + ([int]$p[1]) * 100 + ([int]$p[2])
}

function Wait-ForUserVerdict {
    # Returns $true if a human is telling us to stop. Falls back to "no verdict" when there is
    # no interactive console at all (the overnight case), which is why the STOP file exists.
    param([int]$Seconds)
    $interactive = $true
    try { $null = [Console]::KeyAvailable } catch { $interactive = $false }
    if (-not $interactive) {
        Write-Log "  no interactive console - cannot ask; treating as a crash (drop a STOP file to end the batch)" "WARN"
        return $false
    }
    Write-Log "  press any key within ${Seconds}s if YOU stopped the game (no key = crash, will resume)" "WARN"
    while ([Console]::KeyAvailable) { $null = [Console]::ReadKey($true) }   # drain stale input
    $deadline = (Get-Date).AddSeconds($Seconds)
    while ((Get-Date) -lt $deadline) {
        if (Test-StopRequested) { return $true }
        if ([Console]::KeyAvailable) { $null = [Console]::ReadKey($true); return $true }
        Start-Sleep -Milliseconds 250
    }
    return $false
}

# ============================================================== session ====

$backupDir = Join-Path $SessionDir "_settings_backup"
$null = New-Item -ItemType Directory -Force -Path $backupDir
foreach ($f in @("content_load.json", "pdx_settings.json")) {
    $src = Join-Path $Doc $f
    if (Test-Path $src) { Copy-Item $src (Join-Path $backupDir $f) -Force }
}

$session = [ordered]@{
    stamp = $Stamp; runs_requested = $Runs; dump_dates = $DumpDates; until_date = $UntilDate
    tags = $Tags; mod_path = $ModPath; exe = $Exe; runs = @()
}
$allRows = New-Object System.Collections.Generic.List[string]
$script:FatalEarly = $false
$script:ExitCode = 0

try {
    # An already-running game would fight this session for the same log files (and CPU). That
    # happens when a previous harness run died and orphaned its game. Refuse rather than kill:
    # the process might be a game the user is actually playing.
    $running = @(Get-Process victoria3 -ErrorAction SilentlyContinue)
    if ($running.Count -gt 0) {
        # to run.log as well (L29: what a harness says on the way down must reach a file; the 2026-10-28 live proof found this
        # refusal only in the console, the run's run.log holding just the settings-restore line)
        $why = "Victoria 3 is already running (PID $($running[0].Id)). Close it first - a second instance would write to the same logs\ folder and corrupt this session's harvest. (L19)"
        Write-Log $why "ERROR"
        throw $why
    }

    Write-Log "session $Stamp -> $SessionDir"
    $null = Write-BuildState
    Write-Log "build_state.json written$(if ($Label) { " (label: $Label)" })"
    Write-Log "mod under test: $ModPath"
    Write-Log "plan: $Runs run(s), dump $($Tags -join '+') markets on $($DumpDates -join ', '), quit at $UntilDate"

    $script:DisabledDlc = @()
    if ($DisableAllDlc) {
        $script:DisabledDlc = Get-InstalledDlcIds
        Write-Log "NO-DLC RUN: disabling $($script:DisabledDlc.Count) installed DLC(s): $($script:DisabledDlc -join ' ')"
    }
    # third-party mods first, the mod under test (their telemetry) last
    $cl = Set-ContentLoad -ModDirs (@($ExtraModPaths) + @($ModPath)) -DisabledDlc $script:DisabledDlc
    Write-Log "content_load.json = $cl"
    foreach ($xm in $ExtraModPaths) { Write-Log "THIRD-PARTY MOD loaded before the mod under test: $xm" }
    # the form the game's own mod list prints a path in (debug.log: `<mod name>|<path with forward slashes>`)
    $script:ExtraModFwd = @($ExtraModPaths | ForEach-Object { $_ -replace '\\', '/' })
    Set-RunSettings
    Write-Log "pdx_settings.json: display_mode=windowed, language=l_english"

    $gameArgs = @("-gdpr-compliant", "-handsoff", "-disable_renderframeifneeded", "-run_until=$UntilDate")
    if ($ExtraGameArgs.Trim()) { $gameArgs += @($ExtraGameArgs.Trim() -split '\s+') }
    Write-Log "args: $($gameArgs -join ' ')"

    if ($script:HasConsole) { Write-Log "press [q] to stop after the current run, [x] to stop immediately" }
    $stopAfterRun = $false

    for ($run = 1; $run -le $Runs; $run++) {
        # -FlatOut = exactly one run, written straight into the session folder (no runNN level)
        $runDir = $(if ($FlatOut) { $SessionDir } else { Join-Path $SessionDir ("run{0:d2}" -f $run) })
        $null = New-Item -ItemType Directory -Force -Path (Join-Path $runDir "logs")
        $harnessLog = Join-Path $runDir "harness.log"

        $runStart = Get-Date
        $savesBefore = @(Get-ChildItem $SaveDir -Filter "autosave*.v3" -ErrorAction SilentlyContinue |
                         Where-Object { $_.LastWriteTime -ge $runStart }).Count

        # The token stamps every emitted line, which is what makes the harvest safe: consecutive runs
        # share one logs\ folder and the game rotates debug.log at startup, so a previous run's lines
        # are physically reachable from this run's files. It must MATCH what the builder baked into
        # the mod under test, so the scheduler passes it; a hand run derives one from the stamp.
        $token = $(if ($TelemetryToken) { $TelemetryToken } else { "{0}r{1:d2}" -f $Stamp, $run })
        Write-Log "telemetry: from the mod under test (token $token)"

        $liveDir = Join-Path $runDir "logs_live"
        $null = New-Item -ItemType Directory -Force -Path $liveDir
        $streamed = New-Object System.Collections.Generic.List[string]
        $lastTick = ""; $timedOut = $false; $modLoaded = $false; $modInit = $false
        $dlcMounted = New-Object 'System.Collections.Generic.HashSet[string]'   # "Mounted Data: ...\game\dlc\<folder>" lines (-DisableAllDlc's proof)
        $extListed = New-Object 'System.Collections.Generic.HashSet[string]'    # third-party mod paths the game's own mod list named (-ExtraModPaths' proof)
        $targetNum = ConvertTo-DateNum $UntilDate
        $attempt = 0; $resumes = 0; $abandoned = ""; $frozenStops = 0
        $attemptLog = @()
        $earlyDeaths = 0; $sameSaveTries = 0; $lastResumeSave = ""
        # Resume fallback ladder, per run. TWO faults reach it, and they look nothing alike:
        #   $freshStarts — the load FAILED and -handsoff began a fresh 1836 game
        #   $stuckTries  — the load SUCCEEDED and the game then died without advancing a day
        # ⚠ $steppedBack is a COUNT now, not a bool: a poisoned gamestate can survive more than one
        # autosave, so the ladder may need to walk back further than a single step. Bounded by
        # -MaxStepBack so it can never walk the whole ring.
        $freshStarts = 0; $stuckTries = 0; $steppedBack = 0   # (the pre-L32 ladders' counters, unused since the feeder)
        $script:ResumeProcess = $null; $script:ResumeProcesses = @()
        $script:QuarantinedSaves = @()
        $script:PendingEvidence = $null

        $freshRestart = $false   # L34 (2026-09-17): set by the early-death path - the next attempt is a FRESH 1836 game, never -continuelastsave
        # ---- attempt loop: one pass per launch, extra passes are crash resumes ----
        while ($true) {
        $attempt++
        $attemptStart = Get-Date
        $launchArgs = $gameArgs
        $attemptFresh = $false   # L42: this attempt is a deliberate fresh 1836 game, not a resume - the landing guard below must not judge it
        if ($freshRestart) {
            # L34: the run died before its first autosave, so there is nothing of ITS OWN to continue from. -continuelastsave here loads the
            # machine's newest save - another run's endpoint - and a save that lands AT the target reads as a completed run (169 s, 2026-09-17).
            $launchArgs = $gameArgs; $freshRestart = $false; $attemptFresh = $true
            Write-Log "run ${run}: attempt $attempt is a FRESH 1836 game (died before any autosave; -continuelastsave would load a foreign save - landmine L34)"
        } elseif ($attempt -gt 1 -or $ContinueFromSave) { $launchArgs = @("-continuelastsave") + $gameArgs }
        $resumeFrom = $lastTick

        # ⭐ EVIDENCE COPY, TAKEN AT LAUNCH (user-approved 2026-08-14, FINDINGS F56). Whatever save
        # -continuelastsave is about to load is copied aside BEFORE the attempt runs, because if the
        # attempt later crashes there is no reliable way to recover that exact file: the engine rotates
        # slots by renaming (gone from the save dir after ~5 autosaves) and the concurrent harvester
        # reaps the archive copy within minutes. A pending copy that the attempt completes cleanly is
        # deleted below; one whose attempt CRASHES is promoted into quarantined_saves\ and recorded in
        # meta.json. This is a COPY, never a move - the resume ladder still owns which save loads next.
        # The folder is invisible to harvest_saves.ps1 and to landmine L12, which both glob saves\ only.
        # It exists because the 1.13.10 sway recursion (F56) made poisoned-but-loadable saves the key
        # evidence, and a run that RECOVERS after re-crashing is exactly the case that used to lose them.
        if ($attempt -gt 1 -and $script:ResumeProcess) {
            # THE FEED (L32): one original member per attempt, newest first, as a copy under the pointer's title; see the helpers
            $null = Invoke-ResumeFeed $runDir $runStart $attempt
        } elseif ($ContinueFromSave -and $attempt -eq 1) {
            if ($ContinueSave) {
                # FEED the named save under the harness's OWN title, the pointer rewritten to it (L62: the pointer may name the player's
                # manual save - on 2026-12-23 this feed wrote an observer save over the user's Egypt playthrough), so the engine loads exactly it
                $title = Invoke-SaveFeed -Doc $Doc -SaveDir $SaveDir -Source $ContinueSave -OwnTitle
                Write-Log ("continuation feed: {0} ({1:N0} B) as {2}.v3 - attempt 1 loads it" -f $ContinueSave, (Get-Item -LiteralPath $ContinueSave).Length, $title)
            }
            # a hand continuation loads whatever the pointer names; keep the F56 evidence copy of it
            $toLoad = Get-ChildItem $SaveDir -Filter *.v3 -ErrorAction SilentlyContinue |
                      Sort-Object LastWriteTime -Descending | Select-Object -First 1
            if ($toLoad) {
                $evDir = Join-Path $runDir "quarantined_saves"
                if (-not (Test-Path $evDir)) { $null = New-Item -ItemType Directory -Force $evDir }
                $pend = Join-Path $evDir ("_pending_" + $toLoad.Name)
                Copy-Item -LiteralPath $toLoad.FullName -Destination $pend -Force
                $script:PendingEvidence = @{ name = $toLoad.Name; bytes = $toLoad.Length; pending = $pend
                                             final = (Join-Path $evDir $toLoad.Name); from_tick = $resumeFrom }
            }
        }
        Write-Log $(if ($attempt -eq 1) { "run $run/$Runs starting (token $token)" }
                    else { "run $run resume attempt $attempt from the last autosave (was at $resumeFrom)" })
        Write-KeyLegend
        $proc = Start-Process -FilePath $Exe -ArgumentList $launchArgs -WorkingDirectory $Binaries -PassThru

        # Mirrors APPEND on a resume so one run stays one file. A -ContinueFromSave launch into a folder
        # that already holds a mirror is the same thing by hand (2026-09-13: run 1 of 20260910_151220 was
        # killed at 1935.2 with the app that spawned it and finished later from its 1935.1.1 autosave) -
        # the old lines stay first in the file, the new ones follow, and the V3TB harvest's last-wins rule
        # keeps the continuation's dump. Into an empty folder append simply creates the file.
        $app = ($attempt -gt 1 -or $ContinueFromSave)
        $tailDebug = New-Tail (Join-Path $LogDir "debug.log")             (Join-Path $liveDir "debug.log")             $app
        $tailTick  = New-Tail (Join-Path $LogDir "dedicated_server.log")  (Join-Path $liveDir "dedicated_server.log")  $app
        $tailError = New-Tail (Join-Path $LogDir "error.log")             (Join-Path $liveDir "error.log")             $app
        $lastReport = Get-Date
        $tickAtStart = $lastTick
        $firstTick = ""
        $paused = $false; $pauseStart = Get-Date; $pausedFor = 0.0
        $tickMovedAt = Get-Date; $frozenStop = $false; $playerPauseAt = ""   # L41

        while ($true) {
            $alive = $null -ne (Get-Process -Id $proc.Id -ErrorAction SilentlyContinue)

            foreach ($line in (Read-Tail $tailDebug)) {
                $payload = Get-V3tbPayload $line
                if ($payload -and $payload.StartsWith("V3TB|$token|")) {
                    $null = $streamed.Add($payload)
                    if ($payload -match "\|(BEGIN|MARKET|MARKET_NOT_FOUND)\|") { Write-Log "  $payload" }
                }
                if ($line -match "successfully matched game version") { $modLoaded = $true }
                if ($line -match "PM_TECH_REHAUL: init OK")           { $modInit = $true }
                if ($line -match 'Mounted Data: .*[/\\]game[/\\]dlc[/\\]([^/\\\s]+)') { $null = $dlcMounted.Add($Matches[1]) }
                foreach ($xm in $script:ExtraModFwd) { if ($line.TrimEnd().EndsWith("|$xm", [System.StringComparison]::OrdinalIgnoreCase)) { $null = $extListed.Add($xm) } }
            }
            foreach ($line in (Read-Tail $tailTick)) {
                # L41: a pause by PLAYER input (PlayerID > 0; the engine's own toggles carry 0) - quoted if the date then freezes
                if ($line -match 'Pause Toggled! Paused: true, PlayerID: [1-9]') { $playerPauseAt = ($line -split '\]')[0].TrimStart('[') }
                if ($line -match "Processing Tick: ([0-9]+\.[0-9]+\.[0-9]+)") {
                    # ⚠ CAPTURE FIRST: the staleness test below runs its own -match, which overwrites
                    # $Matches. Reading the tick after it yields the HOUR, not the date.
                    $tickHere = $Matches[1]
                    # ⚠⚠ TRUST THE LINE'S OWN WALL CLOCK, NOT ITS ARRIVAL. The game ROTATES its logs at
                    # startup, and the tail keeps reading against an offset established on the old,
                    # much larger file - so for ~100 s after ANY launch it serves the PREVIOUS
                    # session's content. Measured 2026-08-06: the harness reported in-game 1877.2.13
                    # while the game's own tick log said 1836.2.
                    # This is not cosmetic. $firstTick is what every resume verdict below keys on, so
                    # a stale sample there abandons a resume that in fact succeeded - which is very
                    # probably what threw away run 19 of the vanilla-retest batch ("loaded a save
                    # ahead of the run" from a tail still serving that run's own pre-crash 1881).
                    # Each line carries `[HH:MM:SS]`, so the fix needs no rotation detection: ignore
                    # any line stamped before this attempt started. See BUGS_AND_FIXES.
                    if ($line -match '^\[(\d{2}):(\d{2}):(\d{2})\]') {
                        $lineClock = [int]$Matches[1] * 3600 + [int]$Matches[2] * 60 + [int]$Matches[3]
                        $startClock = $attemptStart.Hour * 3600 + $attemptStart.Minute * 60 + $attemptStart.Second
                        # a run may cross midnight, in EITHER direction. Normalise the signed gap into (-12h, +12h]: a line
                        # stamped BEFORE the attempt (up to 12 h earlier, wrap included) is stale and skipped; a line
                        # stamped at or after it is fresh. ⚠ The 2026-08-06 form only handled the attempt-before-
                        # midnight case: with an attempt at 00:22 and stale lines stamped 23:5x, "line behind start"
                        # was FALSE, the stale tick was trusted, the in-loop guard read "far behind" and killed a
                        # resume that was loading correctly (run 5 of 20260909_123746, 2026-09-10; BUGS_AND_FIXES).
                        $clockGap = $lineClock - $startClock
                        if ($clockGap -gt 43200) { $clockGap -= 86400 } elseif ($clockGap -le -43200) { $clockGap += 86400 }
                        if ($clockGap -lt 0) { continue }
                    }
                    if ($tickHere -ne $lastTick) { $tickMovedAt = Get-Date }   # L41: the frozen-date clock
                    $lastTick = $tickHere
                    if (-not $firstTick) {
                        $firstTick = $lastTick
                        # continuation early abort: a fresh-1836 first tick means the save never loaded
                        if ($ContinueFromSave -and $attempt -eq 1 -and $ContinueExpectAfter -and
                            (ConvertTo-DateNum $firstTick) -lt (ConvertTo-DateNum $ContinueExpectAfter)) {
                            Write-Log "continuation landed at $firstTick, BEFORE the expected $ContinueExpectAfter - the save did not load; stopping the game" "WARN"
                            $null = Stop-GameVerified $proc
                            $timedOut = $true; $abandoned = "continuation load failed (fresh start at $firstTick)"
                            Start-Sleep -Seconds 3
                        }
                        # ⚠⚠ THIS BRACE WAS MISSING UNTIL 2026-09-03 (BUGS_AND_FIXES): the crash-resume guard below sat INSIDE the
                        # continuation block above, whose condition needs $attempt -eq 1 — so on a crash resume it was DEAD CODE, and
                        # session 20260902_223037 played a second 1836 campaign for 26 minutes after a stepped-back resume failed to load.
                        # ⭐⭐ THE SAME ABORT FOR A CRASH-RESUME, AND IT IS THE ONE THAT WAS MISSING.
                        # A resume whose load fails starts a FRESH 1836 game. The ladder that handles
                        # that (quarantine, step back) lives at the END of the attempt, and the end of
                        # the attempt is reached in one of two ways, both bad:
                        #   - the fresh game CRASHES, having burned the wall clock up to that point
                        #     (measured: 32 min on run004 of 20260830_191950, attempt 4);
                        #   - the fresh game REACHES THE TARGET, and then `if ($reached -or $timedOut)
                        #     { break }` fires BEFORE the landing guard is ever consulted, so the run
                        #     is recorded as a clean 1836→1936 success that is in fact a SECOND
                        #     campaign spliced into the same run folder (run004, attempt 5: the run
                        #     played the century twice and meta.json said `reached 1936.1.1`).
                        # The second is the dangerous one — it is precisely the corruption the guard
                        # exists to prevent, and it was structurally unreachable in that case.
                        # Killing the game on the FIRST TICK closes both: the attempt can no longer
                        # reach the target, so control always falls through to the ladder below.
                        # ⚠ Deliberately NOT setting $timedOut/$abandoned here — those would break out
                        # of the resume ladder, which is the thing that must run.
                        if ($attempt -gt 1 -and $tickAtStart -and $firstTick -and
                            (ConvertTo-DateNum $firstTick) -lt 18370101 -and (ConvertTo-DateNum $tickAtStart) -ge 18370101) {   # L32: a FRESH 1836 game, not merely "behind" - a fed older member lands years behind by design
                            Write-Log "resume landed at $firstTick, far behind $tickAtStart - the save did not load; stopping the game NOW rather than replaying the campaign" "WARN"
                            $null = Stop-GameVerified $proc
                            Start-Sleep -Seconds 3
                        }
                    }
                }
            }
            $null = Read-Tail $tailError   # mirrored only; nothing to react to live

            # time spent paused must not count toward the watchdog
            $elapsed = ((Get-Date) - $runStart).TotalSeconds - $pausedFor
            if (((Get-Date) - $lastReport).TotalSeconds -ge 20) {
                Write-Log ("  ...{0,4:N0}s  in-game {1}" -f $elapsed, $(if ($lastTick) { $lastTick } else { "loading" }))
                $lastReport = Get-Date
            }
            $key = Read-StopKey
            if ($key -eq "pause" -and -not $paused) {
                $paused = $true; $pauseStart = Get-Date
                Write-Log "[p] PAUSED - watchdog and crash detection suspended. The GAME is still running; pause it yourself if you want it stopped. [r] to resume." "WARN"
                Write-KeyLegend
            }
            elseif ($key -eq "resume" -and $paused) {
                # your rule: if the game is still up you will unpause it yourself and we just
                # keep watching; if it is gone, resume that run from its last autosave.
                $paused = $false
                $pausedFor += ((Get-Date) - $pauseStart).TotalSeconds
                $stillUp = $null -ne (Get-Process -Id $proc.Id -ErrorAction SilentlyContinue)
                $tickMovedAt = Get-Date   # L41: an observer pause is not a frozen game
                if ($stillUp) { Write-Log "[r] resumed - game still running, continuing to watch" }
                else { Write-Log "[r] resumed - game is gone; will resume this run from its last autosave" "WARN" }
            }
            if ($paused) { Start-Sleep -Milliseconds 400; continue }
            if ($key -eq "now") {
                Write-Log "[x/Esc] stopping NOW - closing the game; this run is abandoned" "WARN"
                Set-GlobalStop "stopped by keypress"
                $null = Stop-GameVerified $proc
                $timedOut = $true; $abandoned = "stopped by user (keypress)"
                Start-Sleep -Seconds 3
                break
            }
            if ($key -eq "after") {
                Write-Log "[s/q] will stop AFTER this run finishes - it completes and is harvested" "WARN"
                Set-GlobalStop "stop after current run"
                $stopAfterRun = $true
            }
            if (Test-StopRequested -and -not $stopAfterRun) {
                Write-Log "STOP requested - ending the batch and closing the game" "WARN"
                $null = Stop-GameVerified $proc
                $timedOut = $true; $abandoned = "stopped by user (STOP file)"
                Start-Sleep -Seconds 3
                break
            }
            if (-not $alive) { break }
            if ($elapsed -gt ($TimeoutMinutes * 60)) {
                Write-Log "run $run exceeded ${TimeoutMinutes}m - terminating the game process" "WARN"
                $null = Stop-GameVerified $proc
                $timedOut = $true; $abandoned = "watchdog timeout"
                Start-Sleep -Seconds 3
                break
            }
            # ⭐ L41: THE IN-GAME DATE FROZEN WITH THE GAME RUNNING. A player pause (found 2026-10-23, run 13 of 20261021_224949) left the
            #   observer reporting the same date every 20 s until the watchdog ended the run short. Stop the game and fall through to the
            #   resume ladder below, which treats it as an exit without a crash dump (no keypress grace) and resumes from the autosaves.
            if ($FrozenMinutes -gt 0 -and $alive -and $firstTick -and ((Get-Date) - $tickMovedAt).TotalMinutes -ge $FrozenMinutes) {
                Write-Log ("run ${run}: in-game date FROZEN at $lastTick for $FrozenMinutes min with the game running (L41)" +
                    $(if ($playerPauseAt) { " - the tick log shows a PLAYER pause at $playerPauseAt" } else { " - no player pause in the tick log (a hang?)" }) +
                    " - stopping the game and resuming the run from its autosaves") "WARN"
                $null = Stop-GameVerified $proc
                $frozenStop = $true; $frozenStops++
                Start-Sleep -Seconds 3
                break
            }
            # 200ms, not 800: a single market-goods dump writes ~0.93 MB (two ring segments) in one
            # tick, so a slow poll lets segments age out before the drain sees them. Measured at
            # 800ms: 3815 telemetry lines lost. Polling is cheap; losing a dump is not.
            Start-Sleep -Milliseconds 200
        }

        # drain whatever the game wrote between the last poll and its exit, then close
        foreach ($line in (Read-Tail $tailDebug)) {
            $payload = Get-V3tbPayload $line
            if ($payload -and $payload.StartsWith("V3TB|$token|")) { $null = $streamed.Add($payload) }
            if ($line -match "successfully matched game version") { $modLoaded = $true }
            if ($line -match "PM_TECH_REHAUL: init OK")           { $modInit = $true }
            if ($line -match 'Mounted Data: .*[/\\]game[/\\]dlc[/\\]([^/\\\s]+)') { $null = $dlcMounted.Add($Matches[1]) }
                foreach ($xm in $script:ExtraModFwd) { if ($line.TrimEnd().EndsWith("|$xm", [System.StringComparison]::OrdinalIgnoreCase)) { $null = $extListed.Add($xm) } }
        }
        $null = Read-Tail $tailTick
        $null = Read-Tail $tailError
        $mirrored = [ordered]@{ "debug.log" = $tailDebug.Lines; "dedicated_server.log" = $tailTick.Lines; "error.log" = $tailError.Lines }
        Close-Tail $tailDebug; Close-Tail $tailTick; Close-Tail $tailError

        # ---- did this attempt finish the run, and if not, whose fault was it? ----
        # @() at the CALL site: PowerShell unrolls a returned array, so an empty result would
        # arrive as $null and $null.Count throws under StrictMode
        $crashDirs = @(Get-NewCrashDirs $attemptStart)
        $reached   = (ConvertTo-DateNum $lastTick) -ge $targetNum
        $attemptLog += [ordered]@{
            attempt = $attempt; started = $attemptStart.ToString("s")
            seconds = [math]::Round(((Get-Date) - $attemptStart).TotalSeconds, 1)
            resumed_from = $(if ($attempt -gt 1) { $resumeFrom } else { "" })
            ended_at_ingame = $lastTick; reached_target = $reached
            frozen_stop = $frozenStop   # L41: the observer stopped a game whose in-game date had frozen
            crash_dirs = @($crashDirs | ForEach-Object { $_.Name })
        }

        # ---- settle the pending evidence copy for this attempt (see the launch-side comment) ----
        if ($script:PendingEvidence) {
            $ev = $script:PendingEvidence
            if ($crashDirs.Count -gt 0) {
                if (Test-Path $ev.final) {
                    # a retry of the same save already promoted this file; one evidence copy is enough
                    Remove-Item -LiteralPath $ev.pending -Force -ErrorAction SilentlyContinue
                } else {
                    Move-Item -LiteralPath $ev.pending -Destination $ev.final -Force
                    Write-Log "resume loaded $($ev.name) and the attempt CRASHED - kept an evidence copy in quarantined_saves\" "WARN"
                    $script:QuarantinedSaves += @{ name = $ev.name; bytes = $ev.bytes; kept_at = $ev.final
                                                   reason = "loaded by a crashed resume - kept as evidence"
                                                   resumed_from_tick = $ev.from_tick
                                                   crash_dirs = @($crashDirs | ForEach-Object { $_.Name }) }
                }
            } else {
                Remove-Item -LiteralPath $ev.pending -Force -ErrorAction SilentlyContinue
            }
            $script:PendingEvidence = $null
        }

        # Continuation landing guard: the first tick must land AFTER -ContinueExpectAfter, or the
        # load failed and -handsoff silently began a fresh 1836 game — abandon rather than measure it.
        if ($ContinueFromSave -and $attempt -eq 1 -and $ContinueExpectAfter -and $firstTick) {
            if ((ConvertTo-DateNum $firstTick) -lt (ConvertTo-DateNum $ContinueExpectAfter)) {
                Write-Log "continuation landed at $firstTick, BEFORE the expected $ContinueExpectAfter - the save did not load; abandoning" "WARN"
                $abandoned = "continuation load failed (fresh start at $firstTick)"
                break
            }
        }

        if ($reached -or $timedOut) { break }

        # Where did a resume actually land? Two ways it can be wrong, both silent:
        #   ahead  - it loaded a newer save belonging to something else, skipping dumps
        #   at the start - the load failed and -handsoff began a FRESH 1836 game instead
        #                  (verified: a bad -loadsave path does exactly this)
        # ⚠ L42 (2026-10-26): NOT for a deliberate fresh restart (the early-death path). Its $tickAtStart is "" (that path clears $lastTick),
        # so ANY landing read as "ahead" and a later ordinary crash of that attempt abandoned the run as a foreign save - run 20 of
        # 20261023_161802 lost at 1872.5. Such an attempt has no resume process yet: it falls through and its crash opens one below.
        if ($attempt -gt 1 -and -not $attemptFresh) {
            $landed = ConvertTo-DateNum $firstTick
            $wanted = ConvertTo-DateNum $tickAtStart
            if ($landed -gt $wanted) {
                Write-Log "resume landed at $firstTick, AHEAD of $tickAtStart - foreign save, abandoning run $run" "WARN"
                $abandoned = "resume loaded a save ahead of the run"
                break
            }
            $P = $script:ResumeProcess
            if ($P) {
                # ⭐⭐ THE PROCESS RULE (L32, user-designed 2026-09-14). A fresh-1836 landing = the member did not load; a crash after
                # loading = the member loaded and died. Either way the member is consumed. Within -ResumeWindowYears of the process's
                # first crash the NEXT-OLDER ORIGINAL is fed (a crash that soon is presumed the same cause - never the engine's new
                # saves, which were set aside at the feed); beyond the window a NEW process opens from the engine's current slots.
                $freshStart = ($landed -lt 18370101 -and $wanted -ge 18370101)
                $att = $P.attempts[$P.attempts.Count - 1]
                $att.landed = $firstTick; $att.ended = $lastTick
                $att.outcome = $(if ($freshStart) { "load failed (fresh 1836)" } elseif ($crashDirs.Count -gt 0) { "loaded, crashed" } else { "loaded, exited" })
                $member = $P.set[$P.cursor].name
                $sinceNum = (ConvertTo-DateNum $lastTick) - (ConvertTo-DateNum $P.crash_tick)
                # L41: a frozen-date stop is not a bad save - never step back to an older member for it; open a NEW process from
                # the engine's current slots, so the run resumes from its newest autosave
                if (-not $freshStart -and ($frozenStop -or $sinceNum -gt ($ResumeWindowYears * 10000))) {
                    if ($frozenStop) { Write-Log "resume from $member loaded and the observer stopped it frozen at $lastTick (L41): a NEW process from the newest autosaves" "WARN" }
                    else { Write-Log "resume from $member loaded and the game died at $lastTick - more than $ResumeWindowYears years past process $($P.n)'s crash at $($P.crash_tick): a NEW process" "WARN" }
                    Close-ResumeProcess "superseded by a $(if ($frozenStop) { 'frozen-date stop' } else { 'crash' }) at $lastTick"
                    $p = Open-ResumeProcess $runDir $runStart $lastTick
                    if (@($p.set).Count -eq 0) { $abandoned = "resume set empty at $lastTick"; break }
                } else {
                    if ($freshStart) { Write-Log "resume landed at $firstTick, a fresh 1836 game - member $member did not load; feeding the next-older original" "WARN" }
                    else { Write-Log "resume from $member loaded and the game died at $lastTick (within $ResumeWindowYears years of $($P.crash_tick)) - feeding the next-older original" "WARN" }
                    $P.cursor = $P.cursor + 1
                    if ($P.cursor -ge @($P.set).Count -or $P.cursor -ge $MaxResumes) {
                        Write-Log "resume set exhausted ($(@($P.set).Count) member(s), cap $MaxResumes) - ending run $run" "ALERT"
                        $abandoned = "resume set exhausted"
                        break
                    }
                }
                $resumes++
                $firstTick = ""
                if ($freshStart) { $lastTick = $tickAtStart }
                continue
            }
            # no process open (a -ContinueFromSave continuation's own first crash): fall through and open one below
        }
        # ⚠ THERE IS DELIBERATELY NO CAP ON TOTAL RESUMES. A run that keeps crashing at DIFFERENT points
        # is a run that keeps making progress, and cutting it off wastes everything it earned - that is
        # exactly what a total budget of 5 did to a campaign at 1933.3.1 after it had recovered from six
        # separate crashes. The futile case is retrying ONE save forever, and that is bounded below by
        # $MaxResumes instead. Termination is not at risk: resetting the per-save counter requires
        # reaching the next autosave, so progress is monotonic and the run stops at its target date.
        if ($MaxResumes -le 0) {
            Write-Log "run ${run}: resuming is disabled (-MaxResumes 0) - giving up at $lastTick" "WARN"
            $abandoned = "resuming disabled"
            break
        }

        if (Test-StopRequested) { $abandoned = "stopped by user (STOP file)"; break }

        $ownSave = Test-OwnSaveIsNewest $runStart
        if (-not $ownSave) {
            # Nothing to resume from: the run died before its first autosave (with five_year,
            # inside the first 5 in-game years). Repeated deaths this early are a broken-mod
            # signature, not bad luck - count them and let the scheduler abort everything.
            if (-not $frozenStop) { $earlyDeaths++ }   # L41: a frozen game the observer stopped is not a broken-mod signature
            Write-Log "run ${run}: $(if ($frozenStop) { 'stopped frozen' } else { 'died' }) at $lastTick before any autosave existed (early deaths $earlyDeaths of 3)" "WARN"
            if ($earlyDeaths -ge 3) {
                Write-Log "" "ALERT"
                Write-Log "*** THREE CRASHES BEFORE THE FIRST AUTOSAVE ***" "ALERT"
                Write-Log "*** The mod under test is almost certainly broken. Stopping the whole schedule. ***" "ALERT"
                $abandoned = "3 crashes before the first autosave - mod likely broken"
                $script:FatalEarly = $true
                break
            }
            Write-Log "restarting run $run from the beginning"
            $freshRestart = $true   # L34: the next attempt must NOT carry -continuelastsave
            $lastTick = ""; $streamed.Clear()
            continue
        }

        # ⭐⭐ THE FIRST CRASH OPENS A RESUME PROCESS (L32): the whole autosave set is quarantined and fed newest-first, one
        # member per attempt. -MaxResumes caps the attempts per process (default 5 = the engine's slot count).
        if (-not $script:ResumeProcess) {
            $p = Open-ResumeProcess $runDir $runStart $lastTick
            if (@($p.set).Count -eq 0) {
                Write-Log "run ${run}: no autosave slot of this run to feed - ending run $run" "ALERT"
                $abandoned = "resume set empty"
                break
            }
        }

        if ($crashDirs.Count -gt 0) {
            Write-Log "run ${run}: game CRASHED at $lastTick (crash dump: $($crashDirs[0].Name)) - resuming" "WARN"
        } elseif ($frozenStop) {
            Write-Log "run ${run}: stopped by the observer at $lastTick (in-game date frozen, L41) - resuming from its autosaves" "WARN"
        } else {
            Write-Log "run ${run}: game exited early at $lastTick with no crash dump" "WARN"
            if (Wait-ForUserVerdict $StopGraceSeconds) {
                Write-Log "  user confirmed - stopping the batch" "WARN"
                $abandoned = "stopped by user (keypress)"
                break
            }
            Write-Log "  no response - treating as a crash and resuming"
        }
        $resumes++
        }   # ---- end attempt loop ----

        # L32: a process still open when the run ends is done and dusted - trim its set to the one member closest to its crash
        if ($script:ResumeProcess) { Close-ResumeProcess ("run ended at " + $lastTick + $(if ($abandoned) { " (" + $abandoned + ")" } else { "" })) }

        $runEnd  = Get-Date
        $wallSec = [math]::Round(($runEnd - $runStart).TotalSeconds, 1)
        Write-Log ("run $run finished: {0}s wall over {1} attempt(s), in-game {2}, exit {3}" -f `
            $wallSec, $attempt, $lastTick, $(if ($abandoned) { $abandoned } elseif ($timedOut) { "KILLED" } else { "self-quit" }))

        # ---- collect the game's own logs (only files this run actually touched) ----
        $copied = @()
        foreach ($f in (Get-ChildItem $LogDir -File -ErrorAction SilentlyContinue)) {
            if ($f.LastWriteTime -ge $runStart.AddSeconds(-2)) {
                Copy-Item $f.FullName (Join-Path $runDir "logs\$($f.Name)") -Force
                $copied += $f.Name
            }
        }

        # ---- V3TB harvest ----
        # The continuous mirror is authoritative (complete, single-run). The copied ring and the
        # in-memory stream are then folded in as belt and braces - they can only add a line the
        # mirror somehow missed, never reorder or duplicate one.
        # ORDER in a List, MEMBERSHIP in a HashSet. `$final.Contains` on the List alone was quadratic: a run whose telemetry
        # logged 575k lines (the treasury block monthly, 20261218_124858) sat in this merge for 10+ minutes of CPU after its
        # game had closed, and would have taken hours (BUGS_AND_FIXES 2026-12-18).
        $final = New-Object System.Collections.Generic.List[string]
        $finalSet = New-Object 'System.Collections.Generic.HashSet[string]'
        $foreign = 0
        $sources = @(Join-Path $liveDir "debug.log")
        $sources += @(Get-ChildItem (Join-Path $runDir "logs") -Filter "debug*.log" -ErrorAction SilentlyContinue |
                      Sort-Object { if ($_.Name -match "debug\.([0-9]+)\.log") { -[int]$Matches[1] } else { 0 } } |
                      ForEach-Object { $_.FullName })
        foreach ($src in $sources) {
            if (-not (Test-Path -LiteralPath $src)) { continue }
            $rdr = $null
            try {   # shared read/write like Get-Content (a log may still be held open), skipped on error like its -ErrorAction
                $fs = New-Object System.IO.FileStream($src, [System.IO.FileMode]::Open, [System.IO.FileAccess]::Read, [System.IO.FileShare]::ReadWrite)
                $rdr = New-Object System.IO.StreamReader($fs)
                while ($null -ne ($line = $rdr.ReadLine())) {
                    $payload = Get-V3tbPayload $line
                    if ($payload) {
                        if (-not $payload.StartsWith("V3TB|$token|")) { $foreign++ }   # an earlier run's, via the rotated log
                        elseif ($finalSet.Add($payload)) { $null = $final.Add($payload) }
                    }
                }
            } catch { } finally { if ($rdr) { $rdr.Dispose() } }
        }
        foreach ($l in $streamed) { if ($finalSet.Add($l)) { $null = $final.Add($l) } }
        [System.IO.File]::WriteAllLines($harnessLog, [string[]]$final, $Utf8NoBom)

        # ---- parse -> markets.tsv ----
        $rows = New-Object System.Collections.Generic.List[string]
        $events = New-Object System.Collections.Generic.List[string]
        $markets = @{}; $notFound = @{}; $ingameDate = ""
        # payload layout: V3TB | <token> | <kind> | <dump date> | ...   (BOOT has no date)
        # LAST WINS per (date, tag, good): a crash resume rewinds to the last autosave, so a dump
        # date already passed can fire a SECOND time with different numbers. The later emission is
        # the one on the timeline that actually reached the end, so it is the one to keep.
        $dumpsSeen = @{}
        $byKey = New-Object System.Collections.Specialized.OrderedDictionary
        $reDumped = 0
        foreach ($p in $final) {
            $f = $p.Split('|')
            if ($f.Count -lt 4) { continue }
            $kind = $f[2]; $date = $f[3]
            if ($kind -eq "END") { $dumpsSeen[$date] = $true }
            elseif ($kind -eq "BEGIN") { $ingameDate = $f[4] }
            elseif ($kind -eq "MARKET" -and $f.Count -ge 6) { $markets["$date|$($f[4])"] = $f[5] }
            elseif ($kind -eq "MARKET_NOT_FOUND" -and $f.Count -ge 6) { $notFound["$date|$($f[4])"] = $f[5] }
            elseif ($kind -eq "G" -and $f.Count -ge 9) {
                # V3TB|tok|G|date|tag|good|buy|sell|price[|imports|exports|production]
                # imports/exports/production are present when the telemetry spec asks for them;
                # older logs stop at price, so treat the tail as optional rather than dropping it.
                $mk = ""; if ($markets.ContainsKey("$date|$($f[4])")) { $mk = $markets["$date|$($f[4])"] }
                $imp = $(if ($f.Count -ge 10) { $f[9] }  else { "" })
                $exp = $(if ($f.Count -ge 11) { $f[10] } else { "" })
                $prd = $(if ($f.Count -ge 12) { $f[11] } else { "" })
                $key = "$date|$($f[4])|$($f[5])"
                if ($byKey.Contains($key)) { $reDumped++ }
                $byKey[$key] = ("{0}`t{1}`t{2}`t{3}`t{4}`t{5}`t{6}`t{7}`t{8}`t{9}`t{10}`t{11}" -f `
                    $run, $date, $f[4], $mk, $f[5], $f[6], $f[7], $f[8], $imp, $exp, $prd, "ok")
            }
            elseif ($kind -eq "EV" -and $f.Count -ge 5) {
                $null = $events.Add(("{0}`t{1}`t{2}" -f $run, $f[3], (($f[4..($f.Count-1)]) -join "`t")))
            }
        }
        foreach ($k in $byKey.Keys) { $null = $rows.Add($byKey[$k]) }
        if ($reDumped -gt 0) { Write-Log "  $reDumped row(s) re-dumped after a resume - kept the later value" "WARN" }
        foreach ($k in $notFound.Keys) {
            $parts = $k.Split('|')
            $null = $rows.Add(("{0}`t{1}`t{2}`t`t`t`t`t`t`t`t`t{3}" -f $run, $parts[0], $parts[1], "MARKET_NOT_FOUND: $($notFound[$k])"))
            Write-Log "  $($parts[1]) at $($parts[0]) -> MARKET NOT FOUND ($($notFound[$k]))" "WARN"
        }
        $sawEnd = $true
        foreach ($d in $DumpDates) { if (-not $dumpsSeen.ContainsKey($d)) { $sawEnd = $false } }
        $header = "run`tdump_date`ttag`tmarket`tgood`tbuy_orders`tsell_orders`tprice`timports`texports`tproduction`tstatus"
        [System.IO.File]::WriteAllLines((Join-Path $runDir "markets.tsv"), [string[]](@($header) + $rows), $Utf8NoBom)
        foreach ($r in $rows) { $null = $allRows.Add($r) }

        # one-off events (bankruptcy/default entry, diplo plays, peace, capitulation) get their own
        # file: they are event-shaped, not a per-good grid, so they do not belong in markets.tsv
        if ($events.Count -gt 0) {
            $evHeader = "run`tkind`tfields..."
            [System.IO.File]::WriteAllLines((Join-Path $runDir "events.tsv"), [string[]](@($evHeader) + $events), $Utf8NoBom)
            Write-Log "  $($events.Count) one-off event(s) -> events.tsv"
        }

        # from the mirror (the copied ring can be short), and only the lines stamped inside this run's own window (L9, 2026-10-28;
        # before that the raw mirror line count, an upper bound). Foreign lines are counted apart and should be 0.
        $errOwn, $errForeign = Measure-OwnErrorLines (Join-Path $liveDir "error.log") $runStart $runEnd
        $errorLines = $errOwn
        $savesAfter = @(Get-ChildItem $SaveDir -Filter "autosave*.v3" -ErrorAction SilentlyContinue |
                        Where-Object { $_.LastWriteTime -ge $runStart }).Count

        $meta = [ordered]@{
            run = $run; token = $token; started = $runStart.ToString("s"); ended = $runEnd.ToString("s")
            wall_seconds = $(if ($PriorWallSeconds -gt 0) { [math]::Round($wallSec + $PriorWallSeconds, 1) } else { $wallSec })
            wall_seconds_this_launch = $wallSec; wall_seconds_prior = $PriorWallSeconds
            continue_save = $ContinueSave; continue_expect_after = $ContinueExpectAfter
            args = $gameArgs; dump_dates = $DumpDates; until_date = $UntilDate
            reached_ingame_date = $lastTick; self_quit = ((-not $timedOut) -and (-not $abandoned)); timed_out = $timedOut
            attempts = $attempt; resumes = $resumes; frozen_stops = $frozenStops; abandoned_reason = $abandoned
            # Saves the fallback ladder moved aside, with their byte sizes against their siblings.
            # This is the EVIDENCE for the mid-write-truncation hypothesis: a quarantined file that is
            # much smaller than the autosaves around it confirms it; one the same size refutes it.
            quarantined_saves = $script:QuarantinedSaves
            resume_processes = @($script:ResumeProcesses | ForEach-Object { $_ })   # L32: each process's frozen set, feeds and outcomes
            attempt_log = $attemptLog; autosave_interval = $AutosaveInterval
            mod_loaded = $modLoaded; mod_init_marker = $modInit; telemetry = (-not $NoTelemetry)
            # -DisableAllDlc: asked to disable / mounted anyway / verified (null on an ordinary run, which mounts every DLC)
            disabled_dlc = @($script:DisabledDlc); dlc_mounted = @($dlcMounted | Sort-Object)
            no_dlc_verified = $(if ($DisableAllDlc) { $dlcMounted.Count -eq 0 } else { $null })
            # -ExtraModPaths: the third-party mods asked for / the ones the game's own mod list named (both empty on every other arm)
            external_mods = @($script:ExtraModFwd); external_mods_listed = @($extListed | Sort-Object)
            dump_complete = $sawEnd; dumps_seen = @($dumpsSeen.Keys | Sort-Object); dump_date_ingame = $ingameDate
            goods_rows = $rows.Count; markets = $markets; markets_not_found = $notFound
            error_log_lines = $errorLines; error_log_foreign_lines = $errForeign; autosaves_written = $savesAfter - $savesBefore
            foreign_token_lines_skipped = $foreign
            mirrored_lines = $mirrored; logs_copied = $copied
        }
        [System.IO.File]::WriteAllText((Join-Path $runDir "meta.json"), ($meta | ConvertTo-Json -Depth 8), $Utf8NoBom)
        $session.runs += $meta

        Write-Log ("run ${run}: {0} goods rows, dump_complete={1}, mod_loaded={2}, error.log {3} lines" -f $rows.Count, $sawEnd, $modLoaded, $errorLines)
        foreach ($xm in $script:ExtraModFwd) {
            if ($extListed.Contains($xm)) { Write-Log "run ${run}: third-party mod listed by the game: $xm" }
            else { Write-Log "run ${run}: WARN THIRD-PARTY MOD NOT LISTED - debug.log's mod list never named $xm - this run did not play that mod" "WARN" }
        }
        if ($DisableAllDlc) {
            if ($dlcMounted.Count -eq 0) { Write-Log "run ${run}: NO-DLC VERIFIED - debug.log shows no DLC folder mounted" }
            else { Write-Log "run ${run}: WARN NO-DLC FAILED - the game still mounted $($dlcMounted.Count) DLC(s): $(@($dlcMounted | Sort-Object) -join ' ') - this run is no no-DLC test" }
        }

        if ($stopAfterRun -or (Test-StopRequested)) {
            Write-Log "stopping after run $run of $Runs as requested" "WARN"
            break
        }
        Write-Log ("  mirrored live: debug {0} lines, ticks {1}, errors {2} -> logs_live\" -f $mirrored["debug.log"], $mirrored["dedicated_server.log"], $errorLines)
        # Loud integrity check: anything the game's ring still holds must be in the mirror too.
        $missed = Test-MirrorIntegrity (Join-Path $liveDir "debug.log") $LogDir $token
        if ($missed -gt 0) {
            Write-Log ("  MIRROR INCOMPLETE: {0} telemetry line(s) present in the game's ring but NOT mirrored" -f $missed) "WARN"
            Write-Log  "  the harvest for this run is missing data - do not treat it as complete" "WARN"
        } elseif ($missed -eq 0) {
            Write-Log "  mirror integrity OK (every telemetry line in the ring is in the mirror)"
        }
        if ($tailDebug.Dups -gt 0) {
            Write-Log ("  de-duplicated {0} re-read telemetry line(s) (multi-rotation drain)" -f $tailDebug.Dups)
        }
    }

    # Session-level aggregates only when there IS a session: with -FlatOut there is exactly one run,
    # so markets_all.tsv would be a byte copy of its markets.tsv and session.json a re-wrap of its
    # meta.json. The scheduler builds the real cross-run aggregate over its whole schedule instead.
    if (-not $FlatOut) {
        $header = "run`tdump_date`ttag`tmarket`tgood`tbuy_orders`tsell_orders`tprice`timports`texports`tproduction`tstatus"
        [System.IO.File]::WriteAllLines((Join-Path $SessionDir "markets_all.tsv"), [string[]](@($header) + $allRows), $Utf8NoBom)
        [System.IO.File]::WriteAllText((Join-Path $SessionDir "session.json"), ($session | ConvertTo-Json -Depth 10), $Utf8NoBom)
    }

    Write-Log "SESSION DONE: $($session.runs.Count) run(s), $($allRows.Count) rows -> $SessionDir"

    # exit codes the scheduler reads:  0 ok | 2 stopped by user | 3 fatal (mod likely broken)
    if ($script:FatalEarly)  { $script:ExitCode = 3 }
    elseif ($stopAfterRun -or (Test-StopRequested)) { $script:ExitCode = 2 }
}
finally {
    if (-not $NoRestore) {
        foreach ($f in @("content_load.json", "pdx_settings.json")) {
            $b = Join-Path $backupDir $f
            if (Test-Path $b) { Copy-Item $b (Join-Path $Doc $f) -Force }
        }
        Write-Log "restored content_load.json + pdx_settings.json"
    }
}

exit $script:ExitCode
