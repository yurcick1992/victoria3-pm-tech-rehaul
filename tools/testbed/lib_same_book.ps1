<#
  lib_same_book.ps1 - THE SAME-BOOK GATE (landmine L54; BALANCE_FRAMEWORK 10.118; user-ruled 2026-11-17).

  THE RULE, in the user's words: "Everything other than syntax-measuring or performance probes (where, for example,
  deliberate worsening is permissible to understand the impact) must be measured on the exact same books as the full
  runs." and "Ensure that this is so by machinery, that there's no separate 'shorter run book' at all, so no room for
  mistakes." A book = config/mod_config.<name>.json + its tree twin config/tech_tree_options.<name>.json, built into a
  mod by the emitters. The mistake this file makes impossible: a short run (1836 to 1855, say) measured on one book,
  and the century then played on another.

  WHAT IS HERE. Functions only: dot-sourcing this file runs nothing, launches nothing and writes nothing, so the three
  callers can share one implementation -
    run_schedule.ps1   the gate at plan time (before preflight, the estimate and any build; also under -WhatIf),
                       the continuation's inheritance check (plan time, again before its build, and after its build);
    run_observer.ps1   the content-layout fingerprint and the build-path dirtiness build_state.json records;
    preflight.ps1      Test-LmL54, which runs the gate on the fixture schedules of tools\testbed\fixtures\same_book\.
  It must stay StrictMode-safe (run_schedule and run_observer run under Set-StrictMode 2.0) and ASCII-only (these
  scripts carry no BOM, and Windows PowerShell 5.1 reads a BOM-less file as ANSI).

  WHICH ARMS BUILD A BOOK OF OURS (Get-SameBookBookKinds): `config` and `release` (the player build of a book). Not
  `control` (vanilla + telemetry), not `external` (someone else's mod + telemetry), and not `overlay`: build.ps1 -Overlay
  writes vanilla + telemetry + one declared file (common/pop_needs/00_pop_needs.txt) and throws on anything else, so an
  overlay arm carries no recipe, building or technology of a book.

  THE FULL SPAN IS 1936.1.1 AND A SCHEDULE CANNOT MOVE IT: `full_until` may be absent or say exactly that. Any other value
  throws - an earlier one would turn a short run on a book into a "full" run, the mistake the rule exists to prevent.

  THE THREE LEGAL FORMS of a run on an arm that builds a book of ours:
    full span     `until` at or after the full span (1936.1.1);
    probe         "probe": "syntax" | "performance" on the run or in `defaults`: any book, any span, never economy data
                  (ledger/lib_runs.mjs drops it from every usable-run list);
    checkpoint    "checkpoint": true on the run: the first leg of a full-span run on THIS book. It stops early, its last
                  save is kept, and a later run continues it to full_until (continue_save + parent). That continuation is
                  verified to build the parent's book: Assert-SameBookContinuation and Test-SameBookLayout.

  A CONTROL CONTINUATION (10.118.6, 2026-12-18): a control run's save played on as a control is checked by what the two mods are
  (parent arm control, same game version, a control build's file count; the content layout after the build), not by the commit
  diff over the book's build paths, which a control build never reads.
#>

function Get-SameBookDefaultFullUntil { return '1936.1.1' }
function Get-SameBookProbeKinds       { return @('syntax', 'performance') }
# the setup kinds that build a book of ours, and are therefore gated (see the header for why overlay is not one)
function Get-SameBookBookKinds        { return @('config', 'release') }

# A property of a parsed-JSON object, or the default when the object or the property is absent or null. StrictMode-safe.
# NOTE an empty JSON array comes back as nothing at all (PowerShell unrolls it): never test "present" on an array field.
function SbProp {
    param($Obj, [string]$Name, $Default = $null)
    if ($null -eq $Obj -or -not $Name) { return $Default }
    $p = $Obj.PSObject.Properties[$Name]
    if ($null -eq $p -or $null -eq $p.Value) { return $Default }
    return $p.Value
}

# "1886.1.1" -> 18860101; 0 when unparseable, so a bad date can never read as "reached the full span".
function SbDateNum {
    param([string]$D)
    if (-not $D) { return 0 }
    $p = "$D".Split('.')
    if ($p.Count -lt 3) { return 0 }
    try { return ([int]$p[0]) * 10000 + ([int]$p[1]) * 100 + ([int]$p[2]) } catch { return 0 }
}

function Get-SameBookRuleText {
    $s = [string][char]0xA7
    return ("THE SAME-BOOK RULE (BALANCE_FRAMEWORK ${s}10.118, landmine L54): everything other than a syntax or performance probe is " +
            "measured on the exact same book as the full runs - there is no separate 'shorter run book'. A run on an arm that builds " +
            "a book of ours ({kind: config} or {kind: release}) and stops before the full span must be one of three legal forms: " +
            "(1) FULL SPAN: 'until' at or after full_until, which is $(Get-SameBookDefaultFullUntil) and cannot be moved by a schedule; " +
            "(2) a PROBE: `"probe`": `"syntax`" or `"probe`": `"performance`" on the run or in defaults - any book, and readers never count it as economy data; " +
            "(3) a CHECKPOINT LEG: `"checkpoint`": true on the run - the first leg of a full-span run on this book, whose last save is kept " +
            "and which a later run continues to full_until with continue_save + parent (verified to build the same book).")
}

<#
  THE GATE. Pure: reads the parsed schedule, touches no file, no process. Returns one record per run, in schedule order:
    index, setup, setup_kind, until, full_until, run_kind, probe, checkpoint, continuation
  run_kind is one of  full | checkpoint | probe:syntax | probe:performance | continuation | short
  ('short' = a run that stops before full_until on an arm that builds no book of ours: control, overlay, external.
  The gate does not judge those; the record still says the run was not a full span).
  THROWS on a `full_until` other than 1936.1.1, and on the first run that breaks the rule, naming the run.
    -NoSaveHarvest   the scheduler's switch: no archiver, so no save is kept in the session - a checkpoint leg throws.
    -DefaultAutosave the autosave interval a run gets when neither it nor `defaults` names one (the scheduler's default).
#>
function Get-SameBookPlan {
    param(
        [Parameter(Mandatory = $true)] $Sched,
        [switch] $NoSaveHarvest,
        [string] $DefaultAutosave = 'five_year'
    )
    $rule     = Get-SameBookRuleText
    $defaults = SbProp $Sched 'defaults'
    $setups   = SbProp $Sched 'setups'
    $runs     = @(SbProp $Sched 'runs' @())
    # THE FULL SPAN IS FIXED. `full_until` exists so that every record states the span 'full' means; it is not a lever. An
    # earlier value would make a short run on a book read as a full run - the way round the gate - and a later one would
    # make every century a short run. So: absent, or exactly the default; anything else (a non-date included) throws.
    $fullDef   = Get-SameBookDefaultFullUntil
    $fullAsked = [string](SbProp $Sched 'full_until' $fullDef)
    if ((SbDateNum $fullAsked) -ne (SbDateNum $fullDef)) {
        throw "schedule key `"full_until`": `"$fullAsked`" - the full span is $fullDef and a schedule cannot move it: an earlier value would turn a short run on a book into a `"full`" run, which is the mistake the gate exists to prevent, and a later one measures nothing. Remove the key (or state $fullDef). $rule"
    }
    $fullUntil = $fullDef
    $fullNum   = SbDateNum $fullUntil
    $kinds     = @(Get-SameBookProbeKinds)
    $bookKinds = @(Get-SameBookBookKinds)
    $defProbe = SbProp $defaults 'probe'
    if ($null -ne (SbProp $defaults 'checkpoint')) { throw "schedule 'defaults' carries 'checkpoint': it is a RUN-level key - each checkpoint leg names itself. $rule" }
    $defAuto  = [string](SbProp $defaults 'autosave_interval' $DefaultAutosave)

    $out = @(); $i = 0
    foreach ($r in $runs) {
        $i++
        $sid   = [string](SbProp $r 'setup' '')
        $kind  = [string](SbProp (SbProp $setups $sid) 'kind' 'config')
        $until = [string](SbProp $r 'until' '')
        $where = "run #$i (setup '$sid', kind $kind, until $until)"
        $short = (SbDateNum $until) -lt $fullNum

        $probeRaw = SbProp $r 'probe' $defProbe
        $probe = ''
        if ($null -ne $probeRaw) {
            if (($probeRaw -isnot [string]) -or ($kinds -notcontains $probeRaw)) {
                throw "${where}: `"probe`": $(ConvertTo-Json $probeRaw -Compress) is not a probe kind - the only values are `"$($kinds -join '`" and `"')`". $rule"
            }
            $probe = [string]$probeRaw
        }
        $cpRaw = SbProp $r 'checkpoint'
        if ($null -ne $cpRaw -and $cpRaw -isnot [bool]) { throw "${where}: `"checkpoint`" must be true or false, not $(ConvertTo-Json $cpRaw -Compress). $rule" }
        $checkpoint   = ($cpRaw -eq $true)
        $continuation = [bool]([string](SbProp $r 'continue_save' ''))
        $parent       = [string](SbProp $r 'parent' '')
        # the defines-probe continuation (BALANCE_FRAMEWORK 10.118.1): an engine probe, recorded run_kind probe:defines, which the readers drop
        $dpRaw = SbProp $r 'defines_probe'
        if ($null -ne $dpRaw -and $dpRaw -isnot [bool]) { throw "${where}: `"defines_probe`" must be true or false. $rule" }
        $definesProbe = ($dpRaw -eq $true)
        if ($definesProbe -and -not $continuation) { throw "${where}: `"defines_probe`" is a form of continuation - it needs continue_save + parent. $rule" }
        if ($definesProbe -and ($probe -or $checkpoint)) { throw "${where}: `"defines_probe`" with `"probe`" or `"checkpoint`" - a defines probe is its own run kind (probe:defines). $rule" }
        # the recipe-probe continuation (BALANCE_FRAMEWORK 10.118.2): a book's save played on under a book that differs only in
        # recipe overrides (Assert-SameBookContinuation -RecipeProbe); an engine probe, run_kind probe:recipe, which the readers drop
        $rpRaw = SbProp $r 'recipe_probe'
        if ($null -ne $rpRaw -and $rpRaw -isnot [bool]) { throw "${where}: `"recipe_probe`" must be true or false. $rule" }
        $recipeProbe = ($rpRaw -eq $true)
        if ($recipeProbe -and -not $continuation) { throw "${where}: `"recipe_probe`" is a form of continuation - it needs continue_save + parent. $rule" }
        if ($recipeProbe -and ($probe -or $checkpoint -or $definesProbe)) { throw "${where}: `"recipe_probe`" with `"probe`", `"checkpoint`" or `"defines_probe`" - a recipe probe is its own run kind (probe:recipe). $rule" }
        # "probe_ai": true widens a recipe probe to the AI's scoring (ai_defines, pm_ai_value; BALANCE_FRAMEWORK 10.118.3): run_kind probe:recipe_ai
        $paRaw = SbProp $r 'probe_ai'
        if ($null -ne $paRaw -and $paRaw -isnot [bool]) { throw "${where}: `"probe_ai`" must be true or false. $rule" }
        $probeAi = ($paRaw -eq $true)
        if ($probeAi -and -not $recipeProbe) { throw "${where}: `"probe_ai`" widens a recipe probe - it needs `"recipe_probe`": true. $rule" }

        if ($probe -and $checkpoint)   { throw "${where}: both `"probe`" and `"checkpoint`" - a probe is never economy data and is never continued into a full run; a checkpoint leg IS the start of one. Choose one. $rule" }
        if ($probe -and $continuation) { throw "${where}: a continuation (continue_save) must not carry `"probe`" - it plays on a measured run's world, on that run's book. $rule" }
        if ($continuation -and -not $parent) { throw "${where}: a continuation (continue_save) REQUIRES `"parent`" (<session>/<runNNN_setup> under tools\testbed\sessions, or an absolute run folder) - the run whose save it loads, so its book can be verified against the parent's build_state.json. $rule" }
        if ($checkpoint -and -not $short) { throw "${where}: `"checkpoint`": true on a run that reaches full_until ($fullUntil) - that is a full run; remove the flag. $rule" }
        if ($checkpoint) {
            # A checkpoint leg exists to be continued, so its last save must survive it. The harvest keeps each run's newest
            # save (harvest_saves.ps1 -KeepLast, its default; the scheduler never turns it off) - unless nothing is archived.
            if ($NoSaveHarvest) { throw "${where}: a checkpoint leg under -NoSaveHarvest - no save would be archived into the session, so there would be nothing to continue. Drop -NoSaveHarvest." }
            $auto = [string](SbProp $r 'autosave_interval' $defAuto)
            if ($auto -eq 'never') { throw "${where}: a checkpoint leg with autosave_interval 'never' - the game would write no save to continue from." }
        }
        if ($bookKinds -contains $kind -and $short -and -not $probe -and -not $checkpoint -and -not $definesProbe -and -not $recipeProbe) {
            $what = if ($continuation) { "a continuation that stops at $until, before full_until ($fullUntil), is a middle leg and must say `"checkpoint`": true" }
                    else { "it stops at $until, before full_until ($fullUntil), and is neither a probe nor a checkpoint leg" }
            throw "${where}: a SHORT RUN ON A BOOK - $what. $rule"
        }

        $runKind = if ($recipeProbe -and $probeAi) { 'probe:recipe_ai' } elseif ($recipeProbe) { 'probe:recipe' } elseif ($definesProbe) { 'probe:defines' } elseif ($probe) { "probe:$probe" } elseif ($continuation) { 'continuation' } elseif ($checkpoint) { 'checkpoint' } elseif (-not $short) { 'full' } else { 'short' }
        $out += [ordered]@{ index = $i; setup = $sid; setup_kind = $kind; until = $until; full_until = $fullUntil
                            run_kind = $runKind; probe = $probe; checkpoint = $checkpoint; continuation = $continuation }
    }
    return $out
}

# ---------------------------------------------------------------- the book's files ----

# The tree twin of a config, by the emitters' own rule (emit_techs.mjs, emit_research_events.mjs; preflight's Get-TreeSuffix):
# config\tech_tree_options<.sfx>.json under the REPO's config folder, the suffix taken from the config's file name.
function Get-SameBookTreeTwinPath {
    param([string]$ConfigPath, [string]$Repo)
    if (-not $ConfigPath) { return '' }
    $bn = Split-Path $ConfigPath -Leaf
    $sfx = if ($bn -match '^mod_config\.(.+)\.json$') { '.' + $Matches[1] } else { '' }
    return (Join-Path (Join-Path $Repo 'config') ("tech_tree_options$sfx.json"))
}

# sha256 of a file, lower-case hex, in full ('' when the file is absent). build_state.json records the first 16 digits.
function Get-SameBookFileSha {
    param([string]$Path)
    if (-not $Path -or -not (Test-Path -LiteralPath $Path)) { return '' }
    return (Get-FileHash -LiteralPath $Path -Algorithm SHA256).Hash.ToLower()
}

# The installed game's version, read where run_observer.ps1 reads it for build_state.json (launcher-settings.json rawVersion).
function Get-SameBookGameVersion {
    param([string]$Game)
    if (-not $Game) { $Game = if ($env:VIC3_GAME) { $env:VIC3_GAME } else { 'C:\Program Files (x86)\Steam\steamapps\common\Victoria 3\game' } }
    $ls = Join-Path (Split-Path -Parent $Game) 'launcher\launcher-settings.json'
    if (-not (Test-Path -LiteralPath $ls)) { return '' }
    try { return [string](Get-Content -LiteralPath $ls -Raw -Encoding UTF8 | ConvertFrom-Json).rawVersion } catch { return '' }
}

# ---------------------------------------------------------------- what builds the mod ----

<#
  THE PATHS A BUILD READS besides the book itself, as git pathspecs relative to the repo root. Conservative on purpose:
    tools/build.ps1, telemetry_lib.ps1 (dot-sourced), convert_history.ps1 + history_lib.ps1 (the 1836 start),
    every emitter tools/emit_*.mjs and every tools/lib_*.mjs they import, basic_secondaries.mjs (the names' break-even),
    strip_release_logging.mjs (release builds), tools/goods_prices.tsv (THE price table),
    art/ (thumbnails and icons), mod/.metadata/ (the one hand-maintained mod file), ui/vanilla.js and ui/econ.js (read by
    emitters and libraries), and every file under config/ that is not itself a book (start rules, the start baseline,
    measured reference data, the dam tables). Books (mod_config*.json, tech_tree_options*.json) are left out here:
    the book a run builds is compared by sha256, not by commit.
  A new input of the build belongs in this list (ON_GAME_UPDATE-style coupling: REPO_GUIDE names it under lib_same_book.ps1).
#>
function Get-SameBookBuildPaths {
    return @(
        'tools/build.ps1', 'tools/telemetry_lib.ps1', 'tools/convert_history.ps1', 'tools/history_lib.ps1',
        'tools/basic_secondaries.mjs', 'tools/strip_release_logging.mjs', 'tools/goods_prices.tsv',
        ':(glob)tools/emit_*.mjs', ':(glob)tools/lib_*.mjs',
        'art', 'mod/.metadata', 'ui/vanilla.js', 'ui/econ.js',
        'config', ':(exclude,glob)config/mod_config*.json', ':(exclude,glob)config/tech_tree_options*.json'
    )
}

# git through cmd, never `& git ... 2>&1`: under the Stop preference Windows PowerShell 5.1 turns a native stderr line into
# a terminating ErrorRecord (the trap TESTBED_LANDMINES records for node). Returns @{ Code; Lines }.
function Invoke-SbGit {
    param([string]$Repo, [string[]]$GitArgs)
    $line = ($GitArgs | ForEach-Object { '"' + ($_ -replace '"', '\"') + '"' }) -join ' '
    $out = & cmd /c "git -C `"$Repo`" $line 2>&1"
    $code = $LASTEXITCODE
    $global:LASTEXITCODE = 0
    return @{ Code = $code; Lines = @($out | ForEach-Object { "$_" } | Where-Object { $_.Trim() }) }
}

<#
  mod/.metadata/metadata.json IS REWRITTEN BY EVERY BUILD: build.ps1 strips any "(built ...)" from its `name` and stamps a
  fresh one (none on a release build), in the canonical mod\ for a default build and in the copy for -SaveTo. So the tracked
  file differs between two commits, or from HEAD, whenever someone built in between - and that difference never reaches a
  built mod, which is re-stamped anyway. $true when the working tree's file equals <Rev>'s once the stamp is stripped from
  both, by the builder's own pattern. Anything else in the file (the version, the id, replace_paths) still counts.
#>
function Test-SbMetadataStampOnly {
    param([string]$Repo, [string]$Rev)
    $wt = Join-Path $Repo 'mod\.metadata\metadata.json'
    if (-not $Rev -or -not (Test-Path -LiteralPath $wt)) { return $false }
    $tmp = Join-Path ([System.IO.Path]::GetTempPath()) ("pmr_sb_meta_{0}_{1}.json" -f $PID, [guid]::NewGuid().ToString('N').Substring(0, 8))
    try {
        # to a file, not through the pipeline: the bytes must arrive as git wrote them (UTF-8), not through the console code page
        $null = & cmd /c "git -C `"$Repo`" show `"${Rev}:mod/.metadata/metadata.json`" > `"$tmp`" 2>nul"
        $code = $LASTEXITCODE; $global:LASTEXITCODE = 0
        if ($code -ne 0 -or -not (Test-Path -LiteralPath $tmp)) { return $false }
        $norm = { param($t) ([regex]::Replace(([string]$t -replace "`r`n", "`n"), '("name"\s*:\s*"[^"]*?)\s*\(built[^)]*\)(")', '${1}${2}')).Trim() }
        $a = & $norm ([System.IO.File]::ReadAllText($tmp, [System.Text.Encoding]::UTF8))
        $b = & $norm ([System.IO.File]::ReadAllText($wt, [System.Text.Encoding]::UTF8))
        return ($a -and ($a -ceq $b))
    } finally { Remove-Item -LiteralPath $tmp -Force -ErrorAction SilentlyContinue }
}

# Uncommitted or untracked files among the build paths. Returns @{ Ok; Paths; Error }.
# -ExtraPaths (a book file to check by commit, see Assert-SameBookContinuation) are asked in a query of their own: the
# build paths EXCLUDE the books, and in a git pathspec an exclusion wins over any inclusion beside it.
# -StampRev: the revision mod/.metadata/metadata.json is compared with before it counts (HEAD: is the file dirty beyond its
# build stamp?). Get-SameBookBuildDrift passes the parent's commit.
function Get-SameBookDirtyBuildPaths {
    param([string]$Repo, [string[]]$ExtraPaths = @(), [string]$StampRev = 'HEAD')
    $paths = @()
    foreach ($spec in @(, @(Get-SameBookBuildPaths)) + @(, @($ExtraPaths | Where-Object { $_ }))) {
        if (-not @($spec).Count) { continue }
        $r = Invoke-SbGit -Repo $Repo -GitArgs (@('status', '--porcelain', '--') + @($spec))
        if ($r.Code -ne 0) { return @{ Ok = $false; Paths = @(); Error = "git status failed (exit $($r.Code)): $($r.Lines -join ' / ')" } }
        $paths += @($r.Lines | ForEach-Object { $_.Trim() })
    }
    if (@($paths | Where-Object { $_ -like '*mod/.metadata/metadata.json' }).Count -and (Test-SbMetadataStampOnly -Repo $Repo -Rev $StampRev)) {
        $paths = @($paths | Where-Object { $_ -notlike '*mod/.metadata/metadata.json' })
    }
    return @{ Ok = $true; Paths = $paths; Error = '' }
}

# What changed among the build paths between a recorded commit and HEAD, and what is uncommitted there now.
# Returns @{ Ok; Committed; Dirty; Error }. Ok is $false only when git could not answer (an unknown commit, no git).
function Get-SameBookBuildDrift {
    param([string]$Repo, [string]$Commit, [string[]]$ExtraPaths = @())
    if (-not $Commit) { return @{ Ok = $false; Committed = @(); Dirty = @(); Error = 'the parent recorded no repo commit' } }
    $e = Invoke-SbGit -Repo $Repo -GitArgs @('cat-file', '-e', "$Commit^{commit}")
    if ($e.Code -ne 0) { return @{ Ok = $false; Committed = @(); Dirty = @(); Error = "commit $Commit is not in this repository ($Repo): $($e.Lines -join ' / ')" } }
    $committed = @()
    foreach ($spec in @(, @(Get-SameBookBuildPaths)) + @(, @($ExtraPaths | Where-Object { $_ }))) {
        if (-not @($spec).Count) { continue }
        $d = Invoke-SbGit -Repo $Repo -GitArgs (@('diff', '--name-only', $Commit, 'HEAD', '--') + @($spec))
        if ($d.Code -ne 0) { return @{ Ok = $false; Committed = @(); Dirty = @(); Error = "git diff failed (exit $($d.Code)): $($d.Lines -join ' / ')" } }
        $committed += @($d.Lines)
    }
    # the one file every build rewrites: it counts only when it differs from the parent's commit beyond its build stamp
    $stampOnly = $false
    if (@($committed | Where-Object { $_ -eq 'mod/.metadata/metadata.json' }).Count -and (Test-SbMetadataStampOnly -Repo $Repo -Rev $Commit)) {
        $committed = @($committed | Where-Object { $_ -ne 'mod/.metadata/metadata.json' }); $stampOnly = $true
    }
    $s = Get-SameBookDirtyBuildPaths -Repo $Repo -ExtraPaths $ExtraPaths -StampRev $Commit
    if (-not $s.Ok) { return @{ Ok = $false; Committed = @(); Dirty = @(); Error = $s.Error; StampOnly = $false } }
    return @{ Ok = $true; Committed = $committed; Dirty = @($s.Paths); Error = ''; StampOnly = $stampOnly }
}

# ---------------------------------------------------------------- the built mod ----

<#
  The layout fingerprint of a mod folder: sha256 over every file's relative path and size, first 16 hex digits - the
  algorithm of run_observer.ps1's Get-DirFingerprint and run_schedule.ps1's Get-ModLayoutSha (keep the three alike).
  -ContentOnly leaves out the instrument, the files named zzz_v3tb_* (the telemetry script and its values): their size
  follows the run's telemetry spec (dump dates, the red-flag feed's yearly dates up to `until`, tags, metrics), so a
  checkpoint leg to 1855 and its continuation to 1936 differ there by design, while every file of the BOOK must not.
#>
function Get-SameBookLayoutSha {
    param([string]$Dir, [switch]$ContentOnly)
    if (-not $Dir -or -not (Test-Path -LiteralPath $Dir)) { return '' }
    $Dir = $Dir.TrimEnd('\', '/')
    $sb = New-Object System.Text.StringBuilder
    foreach ($f in (@(Get-ChildItem -LiteralPath $Dir -Recurse -File) | Sort-Object FullName)) {
        if ($ContentOnly -and $f.Name -like 'zzz_v3tb_*') { continue }
        $null = $sb.Append($f.FullName.Substring($Dir.Length)).Append(':').Append($f.Length).Append(';')
    }
    $sha  = [System.Security.Cryptography.SHA256]::Create()
    $hash = ($sha.ComputeHash([System.Text.Encoding]::UTF8.GetBytes($sb.ToString())) | ForEach-Object { $_.ToString("x2") }) -join ""
    $sha.Dispose()
    return $hash.Substring(0, 16)
}

# ---------------------------------------------------------------- a continuation inherits its book ----

<#
  The comparisons that need no file and no git: a parent's parsed build_state.json against what this run would build.
  Returns @{ Problems = @(strings); Notes = @(strings) }; an empty Problems means these checks pass.
    arm           the parent's arm must be the arm this setup builds (config / control / overlay+... / external+...);
    book          this run's config sha256 must be the parent's recorded config_sha256 (16 hex digits recorded);
    tree twin     equal when the parent recorded tree_sha256 (runs from 2026-11-17 on); a note when it did not;
    external mod  kind 'external': the third-party mod's layout fingerprint equals the one in the parent's external_mods;
    game version  equal, and known on both sides;
    parent build  a parent built from a dirty tree is refused: build_paths_dirty when recorded (the build's own inputs),
                  else the older whole-repo `dirty`.
#>
function Test-SameBookContinuation {
    param(
        $ParentState,
        [string]$SetupKind,
        [string]$ConfigPath = '', [string]$ConfigSha = '',
        [string]$TreePath = '',   [string]$TreeSha = '',
        [string]$GameVersion = '',
        # kind 'external': the third-party mod this run loads and its layout fingerprint, as run_schedule.ps1 took it when
        # the schedule started (Get-ModLayoutSha: every file's relative path and size)
        [string]$ExternalPath = '', [string]$ExternalSha = ''
    )
    $problems = @(); $notes = @()
    $det = SbProp $ParentState 'deterministic'
    if ($null -eq $det) { return @{ Problems = @("PARENT RECORD: its build_state.json has no 'deterministic' block - what it ran is not on record"); Notes = @() } }
    $pArm = [string](SbProp $det 'arm' '')
    $mut  = SbProp $det 'mod_under_test'

    $armOk = switch ($SetupKind) {
        'config'   { $pArm -eq 'config' }
        'release'  { $pArm -eq 'config' }
        'control'  { $pArm -eq 'control' }
        'overlay'  { $pArm -like 'overlay+*' }
        'external' { $pArm -like 'external+*' }
        default    { $false }
    }
    if (-not $armOk) { $problems += "ARM: this run's setup is kind '$SetupKind', the parent ran arm '$pArm' - a continuation plays on in the parent's arm" }

    if (@('config', 'release', 'overlay') -contains $SetupKind) {
        $pSha = [string](SbProp $mut 'config_sha256' '')
        $pCfg = [string](SbProp $mut 'built_from_config' '')
        if (-not $pSha) { $problems += "BOOK: the parent recorded no config_sha256 (built_from_config: '$pCfg') - its book cannot be verified" }
        elseif (-not $ConfigSha) { $problems += "BOOK: this run's config could not be hashed ($ConfigPath)" }
        elseif (-not $ConfigSha.StartsWith($pSha.ToLower())) {
            $problems += "BOOK: this run builds $ConfigPath (sha256 $($ConfigSha.Substring(0, [math]::Min(16, $ConfigSha.Length)))), the parent ran $pCfg (sha256 $pSha) - a different book"
        } else { $notes += "book: sha256 $pSha = the parent's ($(Split-Path $ConfigPath -Leaf))" }

        $pTree = [string](SbProp $mut 'tree_sha256' '')
        if ($pTree) {
            if (-not $TreeSha) { $problems += "TREE TWIN: this run's tree twin could not be hashed ($TreePath)" }
            elseif (-not $TreeSha.StartsWith($pTree.ToLower())) {
                $problems += "TREE TWIN: this run builds $TreePath (sha256 $($TreeSha.Substring(0, [math]::Min(16, $TreeSha.Length)))), the parent ran $([string](SbProp $mut 'built_from_tree' '')) (sha256 $pTree) - a different technology tree"
            } else { $notes += "tree twin: sha256 $pTree = the parent's" }
        } else {
            $notes += "tree twin: the parent recorded no tree_sha256 (a run from before 2026-11-17) - checked by commit where git tracks the twin, and by the built mod's layout after the build"
        }
    }

    # A THIRD-PARTY ARM: the "book" is someone else's mod, and the built mod is only our telemetry, so nothing above or below
    # sees the mod itself. Its layout fingerprint must be the one the parent recorded (build_state.json external_mods).
    if ($SetupKind -eq 'external') {
        $px = @(SbProp $det 'external_mods' @())
        if ($px.Count -ne 1) { $problems += "EXTERNAL MOD: the parent recorded $($px.Count) third-party mod(s) in external_mods - exactly one is expected, the one this arm loads ($ExternalPath)" }
        else {
            $pxSha  = [string](SbProp (SbProp $px[0] 'fingerprint') 'layout_sha256' '')
            $pxPath = [string](SbProp $px[0] 'path' '')
            if (-not $pxSha) { $problems += "EXTERNAL MOD: the parent recorded no layout fingerprint for $pxPath - the third-party mod it ran cannot be verified" }
            elseif (-not $ExternalSha) { $problems += "EXTERNAL MOD: this run's third-party mod was not fingerprinted ($ExternalPath)" }
            elseif ($ExternalSha -ne $pxSha) { $problems += "EXTERNAL MOD: this run loads $ExternalPath (layout $ExternalSha), the parent ran $pxPath (layout $pxSha) - a different copy of the third-party mod" }
            else { $notes += "third-party mod: layout $pxSha = the parent's ($(Split-Path $ExternalPath -Leaf))" }
        }
    }

    $pGame = [string](SbProp (SbProp $det 'game') 'version' '')
    if (-not $pGame -or -not $GameVersion) { $problems += "GAME VERSION: not known on both sides (installed: '$GameVersion', the parent's: '$pGame') - the vanilla files the build reads cannot be verified" }
    elseif ($pGame -ne $GameVersion) { $problems += "GAME VERSION: the installed game is $GameVersion, the parent ran on $pGame - the build reads vanilla's files, so the same config builds a different mod" }
    else { $notes += "game version: $GameVersion = the parent's" }

    $repo = SbProp $det 'repo'
    $bpd  = SbProp $repo 'build_paths_dirty'
    if ($null -ne $bpd) {
        if ($bpd -eq $true) { $problems += "PARENT BUILD: the parent was built with uncommitted changes among the build's own inputs (build_paths_dirty: true, commit $([string](SbProp $repo 'commit' '?'))) - what built it cannot be reproduced" }
        else { $notes += "parent build: its build inputs were clean at commit $([string](SbProp $repo 'commit' '?'))" }
    } else {
        $dirty = SbProp $repo 'dirty'
        if ($null -eq $dirty) { $problems += "PARENT BUILD: the parent's build_state.json does not say whether its working tree was clean - what built it cannot be verified" }
        elseif ($dirty -eq $true) { $problems += "PARENT BUILD: the parent was built from a dirty working tree (dirty: true, commit $([string](SbProp $repo 'commit' '?'))) - what built it cannot be reproduced" }
        else { $notes += "parent build: a clean tree at commit $([string](SbProp $repo 'commit' '?'))" }
    }
    return @{ Problems = $problems; Notes = $notes }
}

# Resolve a run's `parent` to a folder: an absolute path as given, else <SessionsRoot>\<session>\<runNNN_setup>.
function Resolve-SameBookParent {
    param([string]$Parent, [string]$SessionsRoot)
    if (-not $Parent) { return '' }
    $p = $Parent -replace '/', '\'
    if ([System.IO.Path]::IsPathRooted($p)) { return $p.TrimEnd('\') }
    return (Join-Path $SessionsRoot $p).TrimEnd('\')
}

<#
  THE CONTINUATION CHECK, everything that can be known before the build. Reads the parent's build_state.json, hashes
  this run's config and tree twin, reads the installed game's version and asks git what changed among the build paths
  since the parent's commit. Prints one line per check that passed (unless -Quiet) and THROWS one message listing every
  check that failed. Returns what the post-build check needs:
    @{ ParentDir; ParentState; ConfigSha; TreePath; TreeSha; GameVersion }
#>
<#
  A RECIPE PROBE'S PARENT REBUILT TODAY (BALANCE_FRAMEWORK 10.118.3): when the build paths changed since the parent's commit, the
  parent's own book is built with today's build (-SaveTo, never deployed) and its content layout compared with the parent's recorded
  fingerprint.content_layout_sha256. Equal: today's build makes the parent's mod, so the probe's difference is its book's alone.
  Once per parent book per process (cached); the folder is removed. Returns @{ Ok; Message }.
#>
$script:SbRebuildCache = @{}
function Test-SbParentRebuild {
    param([string]$ParentConfig, $ParentState, [string]$Repo)
    $want = [string](SbProp (SbProp (SbProp (SbProp $ParentState 'deterministic') 'mod_under_test') 'fingerprint') 'content_layout_sha256' '')
    if (-not $want) { return @{ Ok = $false; Message = "the parent recorded no content layout (a run before 2026-11-17), so a rebuild cannot be compared" } }
    $key = (Get-SameBookFileSha $ParentConfig) + '|' + $want
    if ($script:SbRebuildCache.ContainsKey($key)) { return $script:SbRebuildCache[$key] }
    $name = 'sbparent_' + $want.Substring(0, [math]::Min(12, $want.Length))
    $dir = Join-Path $Repo "mod_$name"
    $log = Join-Path $env:TEMP "v3tb_$name.build.log"
    $build = Join-Path $Repo 'tools\build.ps1'
    & cmd /c "powershell -ExecutionPolicy Bypass -File `"$build`" -SaveTo $name -NoDeploy -Config `"$ParentConfig`" > `"$log`" 2>&1"
    $code = $LASTEXITCODE; $global:LASTEXITCODE = 0
    if ($code -ne 0 -or -not (Test-Path -LiteralPath $dir)) { $r = @{ Ok = $false; Message = "the rebuild of $(Split-Path $ParentConfig -Leaf) failed (exit $code; $log)" } }
    else {
        $mine = Get-SameBookLayoutSha -Dir $dir -ContentOnly
        $r = if ($mine -eq $want) { @{ Ok = $true; Message = "content layout $mine = the parent's" } }
             else { @{ Ok = $false; Message = "content layout $mine, the parent's $want" } }
        Remove-Item -LiteralPath $dir -Recurse -Force -ErrorAction SilentlyContinue
    }
    $script:SbRebuildCache[$key] = $r
    return $r
}

function Assert-SameBookContinuation {
    param(
        [int]$Index, [string]$SetupId, [string]$SetupKind,
        [string]$ConfigPath = '', [string]$Parent, [string]$Repo, [string]$SessionsRoot,
        [string]$Game = '', [switch]$Quiet,
        [string]$ExternalPath = '', [string]$ExternalSha = '',  # kind 'external': the third-party mod and its layout fingerprint
        [switch]$DefinesProbe,  # the defines-probe continuation (see Get-DefinesProbeConfigProblems): a control save under a defines-only overlay
        [string]$DefinesOverlay = '',  # a CONFIG parent's defines probe: the pm_ai_defines overlay config whose defines file joins the book
        [switch]$RecipeProbe,  # the recipe-probe continuation: a book's save under a book that differs only in recipe overrides
        [switch]$ProbeAi       # ... widened to the AI's scoring: ai_defines and pm_ai_value may differ too (10.118.3)
    )
    $s = [string][char]0xA7
    $head = "run #$Index (setup '$SetupId'): a continuation must build what its parent ran (the same-book rule, BALANCE_FRAMEWORK ${s}10.118, landmine L54)"
    $parentDir = Resolve-SameBookParent -Parent $Parent -SessionsRoot $SessionsRoot
    if (-not $parentDir) { throw "$head - it names no 'parent'." }
    if (-not (Test-Path -LiteralPath $parentDir)) { throw "$head - parent not found: $parentDir ('parent' is <session>/<runNNN_setup> under $SessionsRoot, or an absolute run folder)." }
    $bs = Join-Path $parentDir 'build_state.json'
    if (-not (Test-Path -LiteralPath $bs)) { throw "$head - the parent has no build_state.json: $bs. What it ran is not on record, so its book cannot be verified." }
    $state = Get-Content -LiteralPath $bs -Raw -Encoding UTF8 | ConvertFrom-Json

    if ($RecipeProbe) {
        # THE RECIPE-PROBE CONTINUATION (user-ruled 2026-11-27, BALANCE_FRAMEWORK 10.118.2): a book's save played on under another
        # book that differs from the parent's ONLY in the recipe overrides pm_goods / pm_employment (and in provenance records the
        # build does not read; recipe_probe_diff.mjs is the check). Every same-book check is made against the PARENT'S OWN book -
        # its recorded file still at its recorded sha256, the tree twin, the game version, a clean parent build, the build paths
        # unchanged since the parent's commit (mod/.metadata/metadata.json may differ in its `name`, which every build rewrites) -
        # and then the run's book is compared with it. The built mod differs from the parent's by design, so the post-build
        # layout check gives way to this one (run_schedule.ps1). An engine probe, run_kind probe:recipe: never economy data.
        $problems = @(); $notes = @()
        $det = SbProp $state 'deterministic'; $mut = SbProp $det 'mod_under_test'
        if ([string](SbProp $det 'arm' '') -ne 'config') { $problems += "RECIPE PROBE: the parent's arm is '$([string](SbProp $det 'arm' ''))' - a recipe probe continues the save of a run on a book (arm config)" }
        if ($SetupKind -ne 'config') { $problems += "RECIPE PROBE: this setup is kind '$SetupKind' - a recipe probe builds a book (kind config)" }
        $pCfg = [string](SbProp $mut 'built_from_config' ''); $pTree = [string](SbProp $mut 'built_from_tree' '')
        if (-not $pCfg -or -not (Test-Path -LiteralPath $pCfg)) { $problems += "RECIPE PROBE: the parent's book is not on disk ($pCfg)" }
        if (-not $pTree -or -not (Test-Path -LiteralPath $pTree)) { $problems += "RECIPE PROBE: the parent's tree twin is not on disk ($pTree)" }
        $gameVer = Get-SameBookGameVersion -Game $Game
        if (-not $problems.Count) {
            $t = Test-SameBookContinuation -ParentState $state -SetupKind 'config' -ConfigPath $pCfg -ConfigSha (Get-SameBookFileSha $pCfg) -TreePath $pTree -TreeSha (Get-SameBookFileSha $pTree) -GameVersion $gameVer
            $problems += @($t.Problems); $notes += @($t.Notes)
        }
        $commit = [string](SbProp (SbProp $det 'repo') 'commit' '')
        $drift = Get-SameBookBuildDrift -Repo $Repo -Commit $commit
        $drifted = @()
        if (-not $drift.Ok) { $problems += "BUILD PATHS: cannot be verified - $($drift.Error)" }
        else {
            foreach ($path in @($drift.Committed)) {
                $ok = $false
                if ($path -eq 'mod/.metadata/metadata.json') {
                    $old = Invoke-SbGit -Repo $Repo -GitArgs @('show', "${commit}:mod/.metadata/metadata.json")
                    try {
                        $a = ($old.Lines -join "`n") | ConvertFrom-Json; $b = Get-Content -LiteralPath (Join-Path $Repo 'mod\.metadata\metadata.json') -Raw -Encoding UTF8 | ConvertFrom-Json
                        $a.PSObject.Properties.Remove('name'); $b.PSObject.Properties.Remove('name')
                        $ok = ((ConvertTo-Json $a -Depth 10 -Compress) -eq (ConvertTo-Json $b -Depth 10 -Compress))
                    } catch { $ok = $false }
                    if ($ok) { $notes += "build paths: mod/.metadata/metadata.json differs from $commit only in its name, which every build rewrites from the book" }
                }
                if (-not $ok) { $drifted += $path }
            }
            if (@($drift.Dirty).Count) { $problems += "BUILD PATHS: uncommitted or untracked file(s) among what builds the mod: $(@($drift.Dirty) -join ', ')" }
            if ($drifted.Count -and -not $problems.Count) {
                # the build changed since the parent's commit: allowed only if TODAY'S build of the parent's book is the parent's mod
                # (its recorded content layout, every file but the instrument) - built once per parent and cached for the process
                $rb = Test-SbParentRebuild -ParentConfig $pCfg -ParentState $state -Repo $Repo
                if ($rb.Ok) { $notes += "build paths: $($drifted -join ', ') changed since $commit, and today's build of the parent's book reproduces the parent's mod ($($rb.Message))" }
                else { $problems += "BUILD PATHS: $($drifted -join ', ') changed since the parent's commit $commit, and today's build of the parent's book is not the parent's mod: $($rb.Message)" }
            }
        }
        $treePath = Get-SameBookTreeTwinPath -ConfigPath $ConfigPath -Repo $Repo
        if (-not $problems.Count) {
            $diffJs = Join-Path $PSScriptRoot 'recipe_probe_diff.mjs'
            $raw = if ($ProbeAi) { & node $diffJs --ai $pCfg $ConfigPath $pTree $treePath } else { & node $diffJs $pCfg $ConfigPath $pTree $treePath }
            $global:LASTEXITCODE = 0
            try { $d = ($raw -join "`n") | ConvertFrom-Json } catch { $d = $null }
            if ($null -eq $d) { $problems += "RECIPE PROBE: recipe_probe_diff.mjs printed no verdict: $($raw -join ' ')" }
            else {
                $problems += @($d.problems)
                $notes += @($d.notes | Where-Object { $_ -notlike 'record *' })
                $nRec = @($d.notes | Where-Object { $_ -like 'record *' }).Count
                if ($nRec) { $notes += "recipe probe: $nRec provenance record(s) differ, none read by the build" }
            }
        }
        $notes += "recipe probe: $(Split-Path $ConfigPath -Leaf) on the save of a run of $(Split-Path $pCfg -Leaf); the post-build layout check gives way to this book comparison"
        if (-not $Quiet) { foreach ($n in $notes) { Write-Host "  same-book: run #$Index continues $parentDir - $n" } }
        if ($problems.Count) { throw ("$head - a RECIPE-PROBE continuation, $($problems.Count) check(s) FAILED against $parentDir :`n  - " + ($problems -join "`n  - ") + "`nNothing was built and nothing launched for this run.") }
        return @{ ParentDir = $parentDir; ParentState = $state; ConfigSha = (Get-SameBookFileSha $ConfigPath); TreePath = $treePath; TreeSha = (Get-SameBookFileSha $treePath); GameVersion = $gameVer; DefinesProbe = $false; RecipeProbe = $true; ProbeAi = [bool]$ProbeAi; BookParent = $true }
    }

    if ($DefinesProbe -and [string](SbProp (SbProp $state 'deterministic') 'arm' '') -eq 'config') {
        # A CONFIG PARENT'S DEFINES PROBE (user-ruled 2026-11-26, "Yes, extend it to 1.2.d3"): the exact book the parent ran, plus the
        # one defines file. Every same-book check of a config continuation stands (arm, book sha256, tree twin, game version, a clean
        # parent build); the commit-drift check stands too, but a build.ps1 change consisting only of added lines that name the
        # pm_ai_defines overlay (the overlay branch's path declaration, which a config build never runs) is verified and allowed.
        # After the build the scheduler compares the book's content fingerprint with the parent's, then adds the defines file
        # (Add-DefinesProbeFile) and checks it is the only addition.
        $problems = @(); $notes = @()
        if ($SetupKind -ne 'config') { $problems += "DEFINES PROBE: the parent ran a book (arm config), this setup is kind '$SetupKind' - a config parent's defines probe builds that book (kind config) plus defines_overlay" }
        $problems += @(Get-DefinesProbeConfigProblems -SetupKind 'overlay' -ConfigPath $DefinesOverlay)
        $cfgSha = Get-SameBookFileSha $ConfigPath; $treePath = Get-SameBookTreeTwinPath -ConfigPath $ConfigPath -Repo $Repo; $treeSha = Get-SameBookFileSha $treePath
        $gameVer = Get-SameBookGameVersion -Game $Game
        $t = Test-SameBookContinuation -ParentState $state -SetupKind 'config' -ConfigPath $ConfigPath -ConfigSha $cfgSha -TreePath $treePath -TreeSha $treeSha -GameVersion $gameVer
        $problems += @($t.Problems); $notes += @($t.Notes)
        $commit = [string](SbProp (SbProp (SbProp $state 'deterministic') 'repo') 'commit' '')
        $drift = Get-SameBookBuildDrift -Repo $Repo -Commit $commit
        if (-not $drift.Ok) { $problems += "BUILD PATHS: cannot be verified - $($drift.Error)" }
        else {
            $drifted = @()
            foreach ($path in @($drift.Committed)) {
                $ok = $false
                if ($path -eq 'tools/build.ps1') {
                    $d = Invoke-SbGit -Repo $Repo -GitArgs @('diff', '--unified=0', $commit, 'HEAD', '--', 'tools/build.ps1')
                    $chg = @($d.Lines | Where-Object { $_ -match '^[+-]' -and $_ -notmatch '^(\+\+\+|---) ' })
                    $ok = ($d.Code -eq 0 -and $chg.Count -gt 0 -and -not @($chg | Where-Object { $_ -notmatch '^\+.*pm_ai_defines' }).Count)
                    if ($ok) { $notes += "build paths: tools/build.ps1 differs from $commit only by $($chg.Count) added line(s) naming pm_ai_defines (the overlay branch's path declaration, which a config build does not run)" }
                }
                if (-not $ok) { $drifted += $path }
            }
            if (@($drift.Dirty).Count) { $problems += "BUILD PATHS: uncommitted or untracked file(s) among what builds the mod: $(@($drift.Dirty) -join ', ')" }
            if ($drifted.Count -and -not $problems.Count) {
                # (2026-12-06, the wage probes) the recipe probe's rule, carried over: the build changed since the parent's commit, which is
                # allowed only if TODAY'S build of the parent's book is the parent's mod (its recorded content layout, every file but the
                # instrument) - built once per parent and cached for the process. The defines file is added after that build, as before.
                $rb = Test-SbParentRebuild -ParentConfig $ConfigPath -ParentState $state -Repo $Repo
                if ($rb.Ok) { $notes += "build paths: $($drifted -join ', ') changed since $commit, and today's build of the parent's book reproduces the parent's mod ($($rb.Message))" }
                else { $problems += "BUILD PATHS: $($drifted -join ', ') changed since the parent's commit $commit, and today's build of the parent's book is not the parent's mod: $($rb.Message)" }
            } elseif ($drifted.Count) { $problems += "BUILD PATHS: $($drifted -join ', ') changed between the parent's commit $commit and HEAD - the same config would no longer build the parent's mod" }
        }
        $notes += "defines probe: the parent's book $(Split-Path $ConfigPath -Leaf) plus the defines file of $(if ($DefinesOverlay) { Split-Path $DefinesOverlay -Leaf } else { "(no defines_overlay)" }); after the build the book's content fingerprint is compared with the parent's and the defines file must be the only addition"
        if (-not $Quiet) { foreach ($n in $notes) { Write-Host "  same-book: run #$Index continues $parentDir - $n" } }
        if ($problems.Count) { throw ("$head - a DEFINES-PROBE continuation of a book, $($problems.Count) check(s) FAILED against $parentDir :`n  - " + ($problems -join "`n  - ") + "`nNothing was built and nothing launched for this run.") }
        return @{ ParentDir = $parentDir; ParentState = $state; ConfigSha = $cfgSha; TreePath = $treePath; TreeSha = $treeSha; GameVersion = $gameVer; DefinesProbe = $true; DefinesOverlay = $DefinesOverlay; BookParent = $true }
    }

    if ($DefinesProbe) {
        # THE DEFINES-PROBE CONTINUATION (user-ruled 2026-11-26): the parent ran no book, so the book and commit checks give way to
        # what the two mods are - the parent a control build (its content metadata + telemetry by the structural control branch,
        # 2026-10-28), this run an overlay that writes the defines file alone (checked again on the built mod, Test-DefinesProbeLayout).
        $gameVer = Get-SameBookGameVersion -Game $Game
        $t = Test-SameBookContinuation -ParentState $state -SetupKind 'control' -GameVersion $gameVer
        $problems = @(Get-DefinesProbeConfigProblems -SetupKind $SetupKind -ConfigPath $ConfigPath)
        $problems += @($t.Problems | Where-Object { $_ -notlike 'PARENT BUILD:*' })
        $notes = @($t.Notes | Where-Object { $_ -notlike 'parent build:*' })
        $pfp = SbProp (SbProp (SbProp $state 'deterministic') 'mod_under_test') 'fingerprint'
        $pfc = [int](SbProp $pfp 'file_count' -1)
        if ($pfc -lt 1 -or $pfc -gt (1 + $DEFINES_PROBE_TELEMETRY.Count)) { $problems += "DEFINES PROBE: the parent's built mod recorded $pfc file(s) - a control build holds the metadata and at most $($DEFINES_PROBE_TELEMETRY.Count) telemetry files" }
        else { $notes += "defines probe: the parent is a control build ($pfc files: metadata + telemetry); the setup is a pm_ai_defines overlay without a grant; the commit check is replaced by the built-mod file check" }
        if (-not $Quiet) { foreach ($n in $notes) { Write-Host "  same-book: run #$Index continues $parentDir - $n" } }
        if ($problems.Count) { throw ("$head - a DEFINES-PROBE continuation, $($problems.Count) check(s) FAILED against $parentDir :`n  - " + ($problems -join "`n  - ") + "`nNothing was built and nothing launched for this run.") }
        return @{ ParentDir = $parentDir; ParentState = $state; ConfigSha = (Get-SameBookFileSha $ConfigPath); TreePath = ''; TreeSha = ''; GameVersion = $gameVer; DefinesProbe = $true; BookParent = $false }
    }

    if ($SetupKind -eq 'control') {
        # THE CONTROL CONTINUATION (2026-12-18, the user: "fix the same-book gate for control continuations"): a control run's kept save
        # played on as a control. A control build is the game's own files + metadata + the telemetry instrument: no emitter, library,
        # config or art of ours enters it, so the commit check over those paths refused every control continuation once any of them
        # had changed (the treasury probe of F351 went around it with fresh 1836 runs). Checked instead by what the two mods ARE, as the
        # defines probe is: the parent ran arm control, on the installed game version, and its built mod recorded a control's files
        # (metadata + at most the telemetry files); after the build Test-SameBookLayout compares the content layout (every file but the
        # zzz_v3tb_* instrument). The telemetry spec may differ from the parent's: the instrument is not the book.
        $gameVer = Get-SameBookGameVersion -Game $Game
        $t = Test-SameBookContinuation -ParentState $state -SetupKind 'control' -GameVersion $gameVer
        $problems = @($t.Problems | Where-Object { $_ -notlike 'PARENT BUILD:*' })
        $notes = @($t.Notes | Where-Object { $_ -notlike 'parent build:*' })
        $pfp = SbProp (SbProp (SbProp $state 'deterministic') 'mod_under_test') 'fingerprint'
        $pfc = [int](SbProp $pfp 'file_count' -1)
        if ($pfc -lt 1 -or $pfc -gt (1 + $DEFINES_PROBE_TELEMETRY.Count)) { $problems += "CONTROL: the parent's built mod recorded $pfc file(s) - a control build holds the metadata and at most $($DEFINES_PROBE_TELEMETRY.Count) telemetry files" }
        else { $notes += "control continuation: the parent is a control build ($pfc files: metadata + telemetry); the commit check over the book's build paths is replaced by this check and the built mod's content layout" }
        if (-not $Quiet) { foreach ($n in $notes) { Write-Host "  same-book: run #$Index continues $parentDir - $n" } }
        if ($problems.Count) { throw ("$head - a CONTROL continuation, $($problems.Count) check(s) FAILED against $parentDir :`n  - " + ($problems -join "`n  - ") + "`nNothing was built and nothing launched for this run.") }
        return @{ ParentDir = $parentDir; ParentState = $state; ConfigSha = ''; TreePath = ''; TreeSha = ''; GameVersion = $gameVer; DefinesProbe = $false; BookParent = $false }
    }

    $hasBook  = @('config', 'release', 'overlay') -contains $SetupKind
    $cfgSha   = if ($hasBook) { Get-SameBookFileSha $ConfigPath } else { '' }
    $treePath = if ($hasBook -and $SetupKind -ne 'overlay') { Get-SameBookTreeTwinPath -ConfigPath $ConfigPath -Repo $Repo } else { '' }
    $treeSha  = Get-SameBookFileSha $treePath
    $gameVer  = Get-SameBookGameVersion -Game $Game

    $t = Test-SameBookContinuation -ParentState $state -SetupKind $SetupKind -ConfigPath $ConfigPath -ConfigSha $cfgSha `
                                   -TreePath $treePath -TreeSha $treeSha -GameVersion $gameVer `
                                   -ExternalPath $ExternalPath -ExternalSha $ExternalSha
    $problems = @($t.Problems); $notes = @($t.Notes)

    # the emitters read MOD_CONFIG before their argument when they name the tree twin: a redirected build is not this book
    if ($hasBook -and $env:MOD_CONFIG) { $problems += "MOD_CONFIG: the environment variable MOD_CONFIG is set ($($env:MOD_CONFIG)) - the emitters take the tree twin's name from it before the config they are handed, so the build would not be the book named here. Clear it." }

    # what builds the mod: nothing among the build paths may differ from the parent's commit, committed or not. A parent that
    # recorded no tree twin sha256 has its twin checked here too, as far as git tracks it.
    $det    = SbProp $state 'deterministic'
    $commit = [string](SbProp (SbProp $det 'repo') 'commit' '')
    $extra  = @()
    if ($treePath -and -not [string](SbProp (SbProp $det 'mod_under_test') 'tree_sha256' '')) { $extra = @('config/' + (Split-Path $treePath -Leaf)) }
    $drift = Get-SameBookBuildDrift -Repo $Repo -Commit $commit -ExtraPaths $extra
    if (-not $drift.Ok) {
        $problems += "BUILD PATHS: cannot be verified - $($drift.Error)"
    } else {
        if (@($drift.Committed).Count) {
            $problems += ("BUILD PATHS: $(@($drift.Committed).Count) file(s) that build the mod changed between the parent's commit $commit and HEAD " +
                          "(git diff --name-only $commit HEAD): " + (@($drift.Committed) -join ', ') +
                          ". The same config would no longer build the parent's mod. Bring those files back to their state at $commit, or play the full span again on today's build.")
        }
        if (@($drift.Dirty).Count) {
            $problems += ("BUILD PATHS: $(@($drift.Dirty).Count) uncommitted or untracked file(s) among what builds the mod (git status --porcelain): " +
                          (@($drift.Dirty) -join ', ') + ". Commit or remove them first.")
        }
        if (-not @($drift.Committed).Count -and -not @($drift.Dirty).Count) { $notes += "build paths: nothing that builds the mod changed since the parent's commit $commit, and none of it is uncommitted$(if ($drift.StampOnly) { ' (mod/.metadata/metadata.json differs only by the build stamp in its name, which every build rewrites)' } else { '' })" }
    }

    if (-not $Quiet) { foreach ($n in $notes) { Write-Host "  same-book: run #$Index continues $parentDir - $n" } }
    if ($problems.Count) {
        throw ("$head - $($problems.Count) check(s) FAILED against $parentDir :`n  - " + ($problems -join "`n  - ") + "`nNothing was built and nothing launched for this run.")
    }
    return @{ ParentDir = $parentDir; ParentState = $state; ConfigSha = $cfgSha; TreePath = $treePath; TreeSha = $treeSha; GameVersion = $gameVer; DefinesProbe = $false; BookParent = $false }
}

<#
  THE POST-BUILD CHECK: the mod just built against the parent's recorded fingerprint. Returns
    @{ Ok; Basis; Mine; Parent; Message }
  Basis 'content' - the parent recorded fingerprint.content_layout_sha256 (runs from 2026-11-17 on): every file but the
                    instrument is compared, so a different telemetry spec (a later `until`, other dump dates) cannot fail it;
  Basis 'whole'   - an older parent: only fingerprint.layout_sha256 exists, which INCLUDES the telemetry file, whose size
                    follows the spec. It is still an exact test when the continuation carries the parent's spec (the token
                    and the build stamp are fixed-width), so a mismatch throws - and the message says whether the two
                    telemetry.json files differ, the one benign cause. It is not weakened to a warning.
#>
function Test-SameBookLayout {
    param([string]$ModPath, $ParentState, [string]$ParentDir = '', [string]$SpecFile = '')
    $fp = SbProp (SbProp (SbProp $ParentState 'deterministic') 'mod_under_test') 'fingerprint'
    $pContent = [string](SbProp $fp 'content_layout_sha256' '')
    $pWhole   = [string](SbProp $fp 'layout_sha256' '')
    if ($pContent) {
        $mine = Get-SameBookLayoutSha -Dir $ModPath -ContentOnly
        $ok = ($mine -eq $pContent)
        $msg = if ($ok) { "the built mod's content layout $mine = the parent's" }
               else { "the built mod's content layout is $mine, the parent's was $pContent (every file but the zzz_v3tb_* instrument, by relative path and size) - the same config, tree and build paths built a DIFFERENT mod; something the build reads is outside the checked set (lib_same_book.ps1 Get-SameBookBuildPaths) or the game's files changed under one version number" }
        return @{ Ok = $ok; Basis = 'content'; Mine = $mine; Parent = $pContent; Message = $msg }
    }
    if (-not $pWhole) { return @{ Ok = $false; Basis = 'none'; Mine = ''; Parent = ''; Message = "the parent recorded no layout fingerprint - the built mod cannot be compared with what it ran" } }
    $mine = Get-SameBookLayoutSha -Dir $ModPath
    if ($mine -eq $pWhole) { return @{ Ok = $true; Basis = 'whole'; Mine = $mine; Parent = $pWhole; Message = "the built mod's layout $mine = the parent's (whole mod, telemetry included)" } }
    $specNote = "the parent's telemetry.json was not compared"
    $pSpec = if ($ParentDir) { Join-Path $ParentDir 'telemetry.json' } else { '' }
    if ($pSpec -and $SpecFile -and (Test-Path -LiteralPath $pSpec) -and (Test-Path -LiteralPath $SpecFile)) {
        $a = (Get-Content -LiteralPath $pSpec -Raw -Encoding UTF8 | ConvertFrom-Json | ConvertTo-Json -Depth 8 -Compress)
        $b = (Get-Content -LiteralPath $SpecFile -Raw -Encoding UTF8 | ConvertFrom-Json | ConvertTo-Json -Depth 8 -Compress)
        $specNote = if ($a -eq $b) { "the two telemetry specs are IDENTICAL, so the difference is in the book's own files" }
                    else { "the two telemetry specs DIFFER ($pSpec against $SpecFile), which alone changes the telemetry file's size: give this run the parent's dump_dates, tags, metrics and wide/breakdown keys (and the same feeds), then the comparison is exact" }
    }
    return @{ Ok = $false; Basis = 'whole'; Mine = $mine; Parent = $pWhole
              Message = "the built mod's layout is $mine, the parent's was $pWhole. This parent predates content_layout_sha256, so only the WHOLE mod's layout is on record, telemetry file included; $specNote" }
}

# ---------------------------------------------------------------- the defines-probe continuation ----

<#
  THE DEFINES-PROBE CONTINUATION (user-ruled 2026-11-26): a continuation that plays a CONTROL run's kept save on under an overlay
  that changes nothing but the AI's production-method scoring defines (probe kind pm_ai_defines, no technology grant). Defines are
  read from the files at load and are not stored in a save, so every arm continued from one save starts from the identical state.
  It is an engine probe, never economy data. The run says "defines_probe": true; without it every continuation keeps the
  same-book rule. In place of the book and the commit checks (the parent ran no book; a commit diff only approximates what was
  built), this case is checked by what the two mods ARE:
    before the build  (Get-DefinesProbeConfigProblems + the control checks of Test-SameBookContinuation)
      - the setup is kind 'overlay' with probe_overlay.kind 'pm_ai_defines', a non-empty `defines`, every key PRODUCTION_METHOD_*,
        every value a finite number, and no `grant_techs`;
      - the parent ran arm 'control', on the installed game version, built from a clean tree;
    after the build   (Test-DefinesProbeLayout)
      - the built mod holds exactly: .metadata/*, the telemetry instrument's files, and common/defines/zzz_v3tb_probe_pm_ai.txt;
      - that file holds nothing but `NAI = { PRODUCTION_METHOD_<KEY> = <number> ... }` (comments and blank lines aside).
    WIDE DEFINES (2026-11-29, BALANCE_FRAMEWORK 10.118.4): an overlay that says `wide_defines: true` may set any vanilla NAI define and
    `game_defines` of 00_defines.txt's namespaces (probe_overlay.mjs checks every key against vanilla's files); the defines file then
    holds one block per namespace, every line `<KEY> = <number>`. The reason of 10.118.1 holds for every define: read at load,
    never stored in a save. Without the flag every rule above is unchanged.
    Optionally (2026-11-27, F308's follow-up) `pm_weights`: per-method AI weights in the vanilla production-method files of
    $DEFINES_PROBE_PM_FILES, each such file vanilla's own but for added `ai_weight = <number>` lines (checked against the installed game).
#>
$DEFINES_PROBE_FILE = 'common/defines/zzz_v3tb_probe_pm_ai.txt'
$DEFINES_PROBE_PM_FILES = @('common/production_methods/06_urban_center.txt', 'common/production_methods/11_private_infrastructure.txt')
$DEFINES_PROBE_TELEMETRY = @('common/on_actions/zzz_v3tb_telemetry.txt', 'common/script_values/zzz_v3tb_values.txt',
                             'common/script_values/zzz_v3tb_probe_values.txt', 'events/zzz_v3tb_probe.txt')

function Get-DefinesProbeConfigProblems {
    param([string]$SetupKind, [string]$ConfigPath)
    $p = @()
    if ($SetupKind -ne 'overlay') { return @("DEFINES PROBE: the setup is kind '$SetupKind' - a defines-probe continuation builds an overlay of kind pm_ai_defines") }
    if (-not $ConfigPath -or -not (Test-Path -LiteralPath $ConfigPath)) { return @("DEFINES PROBE: the overlay config is not found: '$ConfigPath'") }
    $cfg = Get-Content -LiteralPath $ConfigPath -Raw -Encoding UTF8 | ConvertFrom-Json
    $po = SbProp $cfg 'probe_overlay'
    if ($null -eq $po) { return @("DEFINES PROBE: $(Split-Path $ConfigPath -Leaf) carries no probe_overlay") }
    if ([string](SbProp $po 'kind' '') -ne 'pm_ai_defines') { $p += "DEFINES PROBE: probe_overlay.kind is '$([string](SbProp $po 'kind' ''))' - only pm_ai_defines may continue a control save" }
    if ($null -ne (SbProp $po 'grant_techs')) { $p += "DEFINES PROBE: the overlay grants technologies (grant_techs) - gameplay content beyond the defines; a continuation may change the defines only" }
    if ($null -ne (SbProp $po 'force_subsidies')) { $p += "DEFINES PROBE: the overlay forces subsidies by script (force_subsidies) - gameplay content beyond the defines; a continuation may change the defines only" }
    $pw = SbProp $po 'pm_weights'
    if ($null -ne $pw) {
        foreach ($fp in $pw.PSObject.Properties) {
            if (@($DEFINES_PROBE_PM_FILES | ForEach-Object { Split-Path $_ -Leaf }) -notcontains $fp.Name) { $p += "DEFINES PROBE: pm_weights names file '$($fp.Name)' - only $($DEFINES_PROBE_PM_FILES -join ', ')" }
            foreach ($m in $fp.Value.PSObject.Properties) { $v = $m.Value; if (-not (($v -is [int] -or $v -is [long] -or $v -is [double] -or $v -is [decimal]) -and $v -gt 0)) { $p += "DEFINES PROBE: pm_weights $($m.Name) is not a positive number ('$v')" } }
        }
    }
    $wide = ((SbProp $po 'wide_defines' $false) -eq $true)
    $defs = SbProp $po 'defines'
    $keys = @(if ($null -ne $defs) { $defs.PSObject.Properties | ForEach-Object { $_.Name } })
    $gd = SbProp $po 'game_defines'
    if ($null -ne $gd -and -not $wide) { $p += "DEFINES PROBE: the overlay sets game_defines without wide_defines: true (BALANCE_FRAMEWORK 10.118.4)" }
    $gkeys = @(if ($null -ne $gd) { foreach ($ns in $gd.PSObject.Properties) { foreach ($kv in $ns.Value.PSObject.Properties) { @{ Ns = $ns.Name; K = $kv.Name; V = $kv.Value } } } })
    if (-not $keys.Count -and -not $gkeys.Count) { $p += "DEFINES PROBE: the overlay sets no define - an empty overlay is a control wearing the wrong name" }
    foreach ($k in $keys) {
        if ($wide) { if ($k -notmatch '^[A-Z][A-Z0-9_]+$') { $p += "DEFINES PROBE: define '$k' is not a define name" } }
        elseif ($k -notmatch '^PRODUCTION_METHOD_[A-Z0-9_]+$') { $p += "DEFINES PROBE: define '$k' is not a PRODUCTION_METHOD_* define" }
        $v = $defs.$k
        if (-not ($v -is [int] -or $v -is [long] -or $v -is [double] -or $v -is [decimal])) { $p += "DEFINES PROBE: define '$k' is not a number ('$v')" }
    }
    foreach ($g in $gkeys) {
        if ($g.Ns -notmatch '^N[A-Za-z]+$' -or $g.Ns -eq 'NAI') { $p += "DEFINES PROBE: game_defines namespace '$($g.Ns)' is not a 00_defines.txt namespace" }
        if ($g.K -notmatch '^[A-Z][A-Z0-9_]+$') { $p += "DEFINES PROBE: game_defines key '$($g.Ns).$($g.K)' is not a define name" }
        $v = $g.V; if (-not ($v -is [int] -or $v -is [long] -or $v -is [double] -or $v -is [decimal])) { $p += "DEFINES PROBE: define '$($g.Ns).$($g.K)' is not a number ('$v')" }
    }
    return $p
}

function Test-DefinesProbeLayout {
    param([string]$ModPath)
    $files = @(Get-ChildItem -LiteralPath $ModPath -Recurse -File | ForEach-Object { $_.FullName.Substring($ModPath.TrimEnd('\', '/').Length + 1).Replace('\', '/') })
    $allowed = @{}; foreach ($f in $DEFINES_PROBE_TELEMETRY + @($DEFINES_PROBE_FILE) + $DEFINES_PROBE_PM_FILES) { $allowed[$f] = $true }
    $stray = @($files | Where-Object { $_ -notlike '.metadata/*' -and -not $allowed.ContainsKey($_) })
    $problems = @()
    # a pm_weights file must be the installed game's own file but for added ai_weight lines (and the generator's header comments)
    $gameDir = $(if ($env:VIC3_GAME) { $env:VIC3_GAME } else { 'C:\Program Files (x86)\Steam\steamapps\common\Victoria 3\game' })
    $pmW = 0
    $norm = { param($lines) @($lines | ForEach-Object { ($_ -replace '^﻿', '') -replace '#.*$', '' } | ForEach-Object { $_.Trim() } | Where-Object { $_ }) }
    foreach ($pf in @($files | Where-Object { $DEFINES_PROBE_PM_FILES -contains $_ })) {
        $mine = & $norm (Get-Content -LiteralPath (Join-Path $ModPath $pf) -Encoding UTF8)
        $van = & $norm (Get-Content -LiteralPath (Join-Path $gameDir $pf) -Encoding UTF8)
        $w = @($mine | Where-Object { $_ -match '^ai_(weight|value) = [0-9]+(\.[0-9]+)?$' }); $pmW += $w.Count
        $rest = @($mine | Where-Object { $_ -notmatch '^ai_(weight|value) = [0-9]+(\.[0-9]+)?$' })
        if (-not $w.Count) { $problems += "$pf is in the built mod but adds no ai_weight or ai_value" }
        if (($rest -join "`n") -ne ($van -join "`n")) { $problems += "$pf differs from the installed game's file by more than added ai_weight / ai_value lines" }
    }
    if ($stray.Count) { $problems += "files beyond the metadata, the telemetry instrument and the defines file: $($stray -join ', ')" }
    if ($files -notcontains $DEFINES_PROBE_FILE) { $problems += "no $DEFINES_PROBE_FILE in the built mod" }
    else {
        $lines = @((Get-Content -LiteralPath (Join-Path $ModPath $DEFINES_PROBE_FILE) -Encoding UTF8) | ForEach-Object { ($_ -replace '^﻿', '') -replace '#.*$', '' } | ForEach-Object { $_.Trim() } | Where-Object { $_ })
        $n = 0; $nonPm = 0; $inBlock = $false; $blocks = @()
        foreach ($l in $lines) {
            if (-not $inBlock) { if ($l -match '^(N[A-Za-z]+) = \{$') { $inBlock = $true; $blocks += $Matches[1] } else { $problems += "the defines file holds a line outside a namespace block: '$l'" }; continue }
            if ($l -eq '}') { $inBlock = $false; continue }
            if ($l -match '^[A-Z][A-Z0-9_]+ = -?[0-9]+(\.[0-9]+)?([eE][-+]?[0-9]+)?$') { $n++; if ($l -notmatch '^PRODUCTION_METHOD_') { $nonPm++ } } else { $problems += "the defines file holds a line that is not a define: '$l'" }
        }
        if ($inBlock) { $problems += "the defines file leaves a namespace block open" }
        if (-not $n) { $problems += "the defines file sets no define" }
    }
    $ok = -not $problems.Count
    $msg = if ($ok) { "defines probe: the built mod is the metadata, the telemetry instrument and $DEFINES_PROBE_FILE alone, which sets only defines" + $(if ($nonPm) { " ($nonPm beyond PRODUCTION_METHOD_*, blocks $($blocks -join ' '); wide, 10.118.4)" } else { ' (PRODUCTION_METHOD_* only)' }) + $(if ($pmW) { "; plus $pmW AI weight line(s) in vanilla's own production-method files" } else { '' }) }
           else { "DEFINES PROBE layout check FAILED: " + ($problems -join '; ') }
    return @{ Ok = $ok; Basis = 'defines_probe'; Mine = ''; Parent = ''; Message = $msg }
}

# A config parent's defines probe, after the book's own fingerprint check: write the defines file into the built mod with
# probe_overlay.mjs, then require that the file is the only change (the content fingerprint, which skips zzz_v3tb_* files, unchanged;
# exactly one new file; its lines only PRODUCTION_METHOD_* defines). Returns @{ Ok; Message }.
function Add-DefinesProbeFile {
    param([string]$ModPath, [string]$DefinesOverlay, [string]$Game = '', [string]$Repo)
    if (-not $Game) { $Game = if ($env:VIC3_GAME) { $env:VIC3_GAME } else { 'C:\Program Files (x86)\Steam\steamapps\common\Victoria 3\game' } }
    $before = @(Get-ChildItem -LiteralPath $ModPath -Recurse -File | ForEach-Object { $_.FullName })
    $shaBefore = Get-SameBookLayoutSha -Dir $ModPath -ContentOnly
    # every file's hash, and the weighted method files' text, before the probe writes (pm_weights, 2026-11-27)
    $hashBefore = @{}; foreach ($b in $before) { $hashBefore[$b] = (Get-FileHash -LiteralPath $b -Algorithm SHA256).Hash }
    $norm = { param($lines) @($lines | ForEach-Object { ($_ -replace '^\uFEFF', '') -replace '#.*$', '' } | ForEach-Object { $_.Trim() } | Where-Object { $_ }) }
    $pmBefore = @{}; foreach ($pf in $DEFINES_PROBE_PM_FILES) { $fp = Join-Path $ModPath $pf; $pmBefore[$pf] = if (Test-Path -LiteralPath $fp) { & $norm (Get-Content -LiteralPath $fp -Encoding UTF8) } else { & $norm (Get-Content -LiteralPath (Join-Path $Game $pf) -Encoding UTF8) } }
    $po = Join-Path $Repo 'tools\testbed\probe_overlay.mjs'
    # The scheduler runs under $ErrorActionPreference = 'Stop', where Windows PowerShell 5.1 turns any stderr line of a native
    # command under 2>$null into a terminating error; the writer prints one note per weighted file, and the scheduler died
    # here silently in its -NoExit console (2026-11-27, BUGS_AND_FIXES). The exit code is the verdict, so stderr is not an error.
    $eap = $ErrorActionPreference; $ErrorActionPreference = 'Continue'
    try { $out = & node $po --config $DefinesOverlay --mod $ModPath --game $Game 2>$null } finally { $ErrorActionPreference = $eap }
    $code = $LASTEXITCODE; $global:LASTEXITCODE = 0
    if ($code -ne 0) { return @{ Ok = $false; Message = "probe_overlay.mjs failed (exit $code) for $DefinesOverlay" } }
    $after = @(Get-ChildItem -LiteralPath $ModPath -Recurse -File | ForEach-Object { $_.FullName })
    $new = @($after | Where-Object { $before -notcontains $_ } | ForEach-Object { $_.Substring($ModPath.TrimEnd('\', '/').Length + 1).Replace('\', '/') })
    $problems = @()
    $changed = @($before | Where-Object { (Test-Path -LiteralPath $_) -and (Get-FileHash -LiteralPath $_ -Algorithm SHA256).Hash -ne $hashBefore[$_] } | ForEach-Object { $_.Substring($ModPath.TrimEnd('\', '/').Length + 1).Replace('\', '/') })
    $pmTouched = @(@($new) + @($changed) | Where-Object { $DEFINES_PROBE_PM_FILES -contains $_ })
    $newOther = @($new | Where-Object { $DEFINES_PROBE_PM_FILES -notcontains $_ })
    if (@($newOther).Count -ne 1 -or $newOther[0] -ne $DEFINES_PROBE_FILE) { $problems += "the defines probe added $(@($newOther).Count) file(s) beyond the weighted method files ($($newOther -join ', ')), expected exactly $DEFINES_PROBE_FILE" }
    $changedOther = @($changed | Where-Object { $DEFINES_PROBE_PM_FILES -notcontains $_ })
    if ($changedOther.Count) { $problems += "the defines probe changed the book's file(s) $($changedOther -join ', ')" }
    if (-not $pmTouched.Count -and (Get-SameBookLayoutSha -Dir $ModPath -ContentOnly) -ne $shaBefore) { $problems += "the book's content fingerprint changed when the defines file was added" }
    $pmW = 0
    foreach ($pf in $pmTouched) {
        $mine = & $norm (Get-Content -LiteralPath (Join-Path $ModPath $pf) -Encoding UTF8)
        $w = @($mine | Where-Object { $_ -match '^ai_(weight|value) = [0-9]+(\.[0-9]+)?$' }); $pmW += $w.Count
        $rest = @($mine | Where-Object { $_ -notmatch '^ai_(weight|value) = [0-9]+(\.[0-9]+)?$' })
        if (-not $w.Count) { $problems += "$pf was written but adds no ai_weight or ai_value" }
        if (($rest -join "`n") -ne ($pmBefore[$pf] -join "`n")) { $problems += "$pf differs from the book's (or, new, vanilla's) file by more than added ai_weight / ai_value lines" }
    }
    $f = Join-Path $ModPath $DEFINES_PROBE_FILE
    if (Test-Path -LiteralPath $f) {
        $lines = @((Get-Content -LiteralPath $f -Encoding UTF8) | ForEach-Object { ($_ -replace '^\uFEFF', '') -replace '#.*$', '' } | ForEach-Object { $_.Trim() } | Where-Object { $_ })
        $inBlock = $false; $bad = @(); $nd = 0
        foreach ($l in $lines) {
            if (-not $inBlock) { if ($l -match '^N[A-Za-z]+ = \{$') { $inBlock = $true } else { $bad += $l }; continue }
            if ($l -eq '}') { $inBlock = $false; continue }
            if ($l -match '^[A-Z][A-Z0-9_]+ = -?[0-9]+(\.[0-9]+)?([eE][-+]?[0-9]+)?$') { $nd++ } else { $bad += $l }
        }
        if ($inBlock -or -not $nd) { $problems += "the defines file is not one or more closed namespace blocks of defines" }
        if ($bad.Count) { $problems += "the defines file holds line(s) that are not defines in a namespace block: $($bad -join ' | ')" }
    }
    if ($problems.Count) { return @{ Ok = $false; Message = "DEFINES PROBE (book) FAILED: " + ($problems -join '; ') } }
    if ($pmTouched.Count) { return @{ Ok = $true; Message = "defines probe: $DEFINES_PROBE_FILE added to the parent's book, and $pmW AI weight line(s) in $($pmTouched -join ', ') (each the book's or vanilla's file but for those lines); no other file changed" } }
    return @{ Ok = $true; Message = "defines probe: $DEFINES_PROBE_FILE added to the parent's book, the only change (content fingerprint unchanged: $shaBefore)" }
}
