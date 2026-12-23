<#
  preflight.ps1 - THE GUARDRAIL. Walks every entry in TESTBED_LANDMINES.md, one by one, against
  what was ACTUALLY EMITTED, and fails the build on any breach.

  WHY THIS EXISTS. The landmines in that register share one property: nothing fails. The run
  completes, the TSV looks right, the mod loads - and the damage (half a million error lines, a
  metric silently reading zero, a burst that evicts its own data from the log ring) is only
  visible to someone who thought to look. A rule written in a doc is read once; a check that
  throws is read every time. So the register holds the reasoning and this script holds the
  enforcement, and each entry here carries the ID it enforces.

  IT CHECKS THE ARTIFACT, NOT THE INTENT. Every detector reads the FILES THE BUILD EMITTED, not
  the generator's source or the flags it was handed - the same principle as verify_pms.mjs
  re-reading common/production_methods rather than our own extract. A generator bug cannot hide
  behind a checker that only reads the generator.

  USAGE
    powershell -ExecutionPolicy Bypass -File tools\preflight.ps1                 # checks mod\
    powershell -ExecutionPolicy Bypass -File tools\preflight.ps1 -Mod mod_foo    # an alt build
    powershell -ExecutionPolicy Bypass -File tools\preflight.ps1 -UpdateFingerprint
    powershell -ExecutionPolicy Bypass -File tools\preflight.ps1 -WarnOnly       # report, never throw
    powershell -ExecutionPolicy Bypass -File tools\preflight.ps1 -RepoOnly -Config config\mod_config.foo.json
    powershell -ExecutionPolicy Bypass -File tools\preflight.ps1 -RepoOnly -Only L20 -Config <cfg>

  Exit code 0 = every AUTO entry passed (or was N/A). 1 = at least one FAILED.

  ADDING A LANDMINE. Add the entry to TESTBED_LANDMINES.md first (it owns the story and the
  evidence), then add a Test-Lm* function here with the same ID and register it in $CHECKS below.
  An entry whose detector cannot be code stays MANUAL in the register and is walked by the
  `preflight` skill instead - but prefer code: a manual step is one an agent can skip.
#>

param(
    [string]$Mod,                       # built mod root to inspect; default <repo>\mod
    [switch]$UpdateFingerprint,         # rewrite tools\telemetry_fingerprint.json from current code (L8)
    [switch]$RepoOnly,                  # only the checks that need no built mod (for a pre-batch gate)
    [switch]$WarnOnly,                  # print the report but always exit 0
    [switch]$Quiet,                     # only print FAIL/WARN lines
    [string]$Session = '',              # a session folder to walk the POST-RUN entries against (L12)
    # L20: the config THIS BUILD IS ABOUT TO USE. build.ps1 already knows it and now passes it, which is
    # what turns L20 from a repo-wide WARN survey into a FAIL on the one config that matters.
    [string]$Config = '',
    # run only these landmine IDs (comma-separated). build.ps1 uses it for the EARLY L20 gate, so a
    # missing tech tree fails in two seconds instead of half-way through emission.
    [string]$Only = ''
)

# NOTE: deliberately NO Set-StrictMode. This script dot-sources telemetry_lib.ps1, which documents
# that it must not run under StrictMode (its callers' property tests break). Turning it on here
# would impose it on every function in that library.
$ErrorActionPreference = 'Stop'

$Repo = Split-Path $PSScriptRoot -Parent
if (-not $Mod) { $Mod = Join-Path $Repo 'mod' }
if (-not [System.IO.Path]::IsPathRooted($Mod)) { $Mod = Join-Path $Repo $Mod }

$FingerprintFile = Join-Path $PSScriptRoot 'telemetry_fingerprint.json'
$CONTROL_MOD_ID  = 'com.yurcick.v3_testbed_control'
$OVERLAY_MOD_ID  = 'com.yurcick.v3_testbed_overlay'

# L22 needs the VANILLA on_action names. Read live so a patch that adds one is covered without editing
# this file. ⚠ Every check that uses it must degrade to a documented fallback when the path is absent —
# preflight has to keep working on a machine without the game installed.
$GameDir = if ($env:VIC3_GAME) { $env:VIC3_GAME } else { 'C:\Program Files (x86)\Steam\steamapps\common\Victoria 3\game' }   # VIC3_GAME first, as every other tool (POLISH_1_0.md H10)

# ⚠⚠ L14 AND L15 VERIFY *OUR OWN* 1836 TECHNOLOGY GRANT, WHICH ONLY A CONTENT ARM HAS.
# A control emits `.metadata` + telemetry and nothing else — that is CLAUDE.md's hard rule — so it
# carries no `common/scripted_effects/00_starting_inventions.txt`, and both detectors used to die on
# ENOENT reading it. That made `build.ps1 -ControlOnly` THROW, i.e. THE CONTROL ARM COULD NOT BE BUILT
# AT ALL from the moment L14/L15 were added (2026-08-12) until this was fixed (2026-08-13) — found by a
# 20-hour vanilla-vs-mod batch stalling on its first run, with the failure invisible because the
# scheduler's window swallowed it. The honest verdict for a control is N/A, exactly like L12 without
# -Session.
# ⚠ KEYED ON THE MOD'S OWN METADATA ID, NEVER ON THE FILE BEING ABSENT. "The grant file is missing" must
# stay a FAILURE for a content mod — that is precisely the fault L15 exists to catch — so the skip has to
# identify the ARM, not the symptom. Same mechanism L7 uses, and read off the BUILT mod so it cannot
# disagree with what loaded.
function Get-InstrumentArmSkip {
    $metaFile = Join-Path $Mod '.metadata\metadata.json'
    if (-not (Test-Path $metaFile)) { return $null }
    try { $meta = Get-Content $metaFile -Raw -Encoding UTF8 | ConvertFrom-Json } catch { return $null }
    if ($meta.id -eq $CONTROL_MOD_ID -or $meta.id -eq $OVERLAY_MOD_ID) {
        return "instrument arm (id: $($meta.id)) - emits no starting-inventions grant by design"
    }
    return $null
}

# --------------------------------------------------------------------------- reporting ----
$script:Results = @()
function Add-Result {
    param([string]$Id, [string]$Title, [string]$Status, [string]$Detail)
    $script:Results += [pscustomobject]@{ Id = $Id; Title = $Title; Status = $Status; Detail = $Detail }
}

# --------------------------------------------------------------------------- helpers ----
function Get-EmittedScriptFiles {
    <#
      The files that carry TRIGGERS AND EFFECTS - the only place a c:TAG comparison or a
      script-as-loc-string error can live. Buildings/PMs are data blocks and are covered by the
      two awk linters instead.
    #>
    param([string]$Root)
    $out = @()
    foreach ($rel in @('common\on_actions', 'events')) {
        $d = Join-Path $Root $rel
        if (Test-Path $d) { $out += @(Get-ChildItem $d -Filter *.txt -File -ErrorAction SilentlyContinue) }
    }
    return $out
}

function Remove-StringsAndComments {
    <#
      Everything a Jomini SCRIPT statement can be, with the loc strings taken out. A `c:GBR`
      inside the quoted text of a debug_log is a DATA FUNCTION, resolved by a different subsystem
      that fails differently (a loc-string data error, not `Invalid right side during comparison`),
      so L1 must not judge it - see the register's note on that limit.
    #>
    param([string]$Line)
    $s = [regex]::Replace($Line, '"[^"]*"', '""')
    return ($s -replace '#.*$', '')
}

# ============================================================== L1 ====
function Test-LmL1 {
    <#
      L1 - a named country tag with no existence guard.

      `c:TAG` on a country that no longer exists does NOT evaluate to false in Jomini; it raises
      `Invalid right side during comparison 'c'`. Tags valid at 1836 are routinely gone by 1900,
      so any metric that names countries starts erroring partway through a campaign and never
      stops. Measured: 574 455 error.log lines over one campaign, 48 659 naming our own telemetry
      (BUGS_AND_FIXES 2026-08-06).

      DETECTOR. Brace-depth scan. A tag USE is legal only if `exists = c:<that same tag>` was
      asserted in the block it sits in or in an enclosing one. Assertions are collected before
      uses on the same line, because the guarded idiom puts both on adjacent lines inside one
      block, and `limit = { exists = c:X }` opens and closes on its own line so it registers
      against the enclosing block - exactly where it applies.
    #>
    $files = Get-EmittedScriptFiles $Mod
    if (-not $files.Count) { Add-Result 'L1' 'named country tag has no exists guard' 'N/A' 'no on_actions/events emitted'; return }

    $bad = @()
    $locRefs = 0
    $vanillaText = 0
    foreach ($f in $files) {
        # (2026-10-21) a file the tier-reference fix REGENERATES FROM VANILLA every build (tools/emit_vanilla_refs.mjs, its header line) is
        #   vanilla's own script with tier tokens rewritten: its c:TAG uses are vanilla's (c:CHI ?=, belle_epoque's country = c:FRA), which this
        #   register does not own. L1 judges the script WE author.
        $first = [System.IO.File]::ReadLines($f.FullName) | Select-Object -First 1
        if ($first -and $first.TrimStart([char]0xFEFF).StartsWith('# PM & Tech Rehaul: regenerated from vanilla every build')) { $vanillaText++; continue }
        $depth = 0
        $asserted = @{}      # depth -> @{TAG=$true}
        $n = 0
        foreach ($raw in ([System.IO.File]::ReadAllText($f.FullName) -split "`r?`n")) {
            $n++
            $locRefs += ([regex]::Matches($raw, '"[^"]*"') | ForEach-Object { ([regex]::Matches($_.Value, 'c:[A-Z]{3}')).Count } | Measure-Object -Sum).Sum
            $code = Remove-StringsAndComments $raw

            # 1. assertions made by this line, registered against the block the line sits in
            foreach ($m in [regex]::Matches($code, 'exists\s*=\s*c:([A-Za-z0-9_]+)')) {
                if (-not $asserted.ContainsKey($depth)) { $asserted[$depth] = @{} }
                $asserted[$depth][$m.Groups[1].Value] = $true
            }

            # 2. uses on this line that are not themselves the assertion
            $useLine = [regex]::Replace($code, 'exists\s*=\s*c:[A-Za-z0-9_]+', '')
            foreach ($m in [regex]::Matches($useLine, 'c:([A-Za-z0-9_]+)')) {
                $tag = $m.Groups[1].Value
                $ok = $false
                foreach ($d in $asserted.Keys) { if ($d -le $depth -and $asserted[$d].ContainsKey($tag)) { $ok = $true } }
                if (-not $ok) { $bad += "  $($f.Name):${n}: c:$tag unguarded -- $($raw.Trim())" }
            }

            # 3. depth, then forget assertions made in blocks that just closed
            $depth += ([regex]::Matches($code, '\{')).Count - ([regex]::Matches($code, '\}')).Count
            foreach ($d in @($asserted.Keys)) { if ($d -gt $depth) { $asserted.Remove($d) } }
        }
    }

    $note = "$locRefs tag reference(s) inside loc strings not judged (different subsystem - see register); $vanillaText file(s) of vanilla's own text (the tier-reference fix's copies) not judged"
    if ($bad.Count) {
        $shown = $bad | Select-Object -First 12
        $more = ''
        if ($bad.Count -gt 12) { $more = "`n  ... and $($bad.Count - 12) more" }
        Add-Result 'L1' 'named country tag has no exists guard' 'FAIL' `
            ("$($bad.Count) unguarded use(s). Guard each with `OR = { AND = { exists = c:X owner = c:X } ... }`, or filter on a property instead of identity.`n" + ($shown -join "`n") + $more)
    } else {
        Add-Result 'L1' 'named country tag has no exists guard' 'PASS' $note
    }
}

# ============================================================== L2 ====
function Test-LmL2 {
    <#
      L2 - a data function written as SCRIPT. Paradox abandons the file FROM THE ERROR ONWARD, so
      one bad `limit = { is_goods = GetGoods('grain') }` silently takes every dump defined below it.

      The detector already exists as Test-TelemetryScript in telemetry_lib.ps1 and runs on the
      generated TEXT at build time. Here it runs again over the EMITTED FILES, which is the check
      that survives someone bypassing the generator - and it is the same one implementation, so
      the two can never disagree.
    #>
    $files = Get-EmittedScriptFiles $Mod
    if (-not $files.Count) { Add-Result 'L2' 'data function used as script' 'N/A' 'no on_actions/events emitted'; return }
    . (Join-Path $PSScriptRoot 'telemetry_lib.ps1')
    $errs = @()
    foreach ($f in $files) {
        try { Test-TelemetryScript -Text ([System.IO.File]::ReadAllText($f.FullName)) -What $f.Name }
        catch { $errs += $_.Exception.Message }
    }
    if ($errs.Count) { Add-Result 'L2' 'data function used as script' 'FAIL' ($errs -join "`n") }
    else { Add-Result 'L2' 'data function used as script' 'PASS' "$($files.Count) file(s) clean" }
}

# ============================================================== L4 ====
function Test-LmL4 {
    <#
      L4 - two heavy sweeps in one tick.

      The game's log is a 5x512 KB ring shared by every run. One unphased dump was ~1.96 MB, i.e.
      78% of the whole ring, so segments rotated away before any poll could read them (6 015
      telemetry lines lost, measured). NO POLL RATE FIXES THIS - you cannot read a ring faster
      than it is destroyed. Phasing exists to spread the burst; stacking two heavy blocks on one
      date reintroduces it (origins on phase 0 with market goods: 5 980 of ~6 000 lines lost).

      DETECTOR IS ADVISORY, not a gate: how many lines a sweep produces depends on the campaign
      (how many markets exist in 1900), which is not knowable at build time. So this counts
      NESTED ITERATIONS - the shape that multiplies - per trigger date, and warns when a date
      carries more than one. A WARN here is a prompt to check the phasing, not a verdict.
    #>
    $tel = Join-Path $Mod 'common\on_actions\zzz_v3tb_telemetry.txt'
    if (-not (Test-Path $tel)) { Add-Result 'L4' 'two heavy sweeps in one tick' 'N/A' 'no telemetry emitted'; return }

    $heavyPat = 'every_market_goods|GetMarketBuyOrdersBreakdown|every_scope_building|every_scope_pop'
    $lines = [System.IO.File]::ReadAllText($tel) -split "`r?`n"
    $depth = 0; $cur = $null; $blocks = @()
    foreach ($raw in $lines) {
        $code = Remove-StringsAndComments $raw
        if ($depth -eq 0 -and $raw -match '^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*\{') {
            $cur = [pscustomobject]@{ Name = $Matches[1]; Date = $null; Heavy = 0 }
            $blocks += $cur
        }
        if ($cur) {
            if ($raw -match 'game_date\s*>=\s*"([0-9.]+)"' -and -not $cur.Date) { $cur.Date = $Matches[1] }
            $cur.Heavy += ([regex]::Matches($raw, $heavyPat)).Count
        }
        $depth += ([regex]::Matches($code, '\{')).Count - ([regex]::Matches($code, '\}')).Count
        if ($depth -le 0) { $depth = 0; $cur = $null }
    }

    $clashes = @()
    foreach ($g in ($blocks | Where-Object { $_.Date -and $_.Heavy -gt 0 } | Group-Object Date)) {
        if ($g.Count -gt 1) { $clashes += "  $($g.Name): $(($g.Group | ForEach-Object { "$($_.Name)(x$($_.Heavy))" }) -join ' + ')" }
    }
    if ($clashes.Count) {
        Add-Result 'L4' 'two heavy sweeps in one tick' 'WARN' `
            ("$($clashes.Count) date(s) carry more than one nested sweep - check the phasing before a long run:`n" + ($clashes -join "`n"))
    } else {
        Add-Result 'L4' 'two heavy sweeps in one tick' 'PASS' "$(@($blocks | Where-Object { $_.Heavy -gt 0 }).Count) heavy block(s), none sharing a date"
    }
}

# ============================================================== L5 ====
function Test-LmL5 {
    <#
      L5 - a telemetry spec key the scheduler never passes on.

      run_schedule.ps1 rebuilds the per-run spec from an EXPLICIT key list. A key added to
      Read-TelemetrySpec but not to that list is silently dropped: it reaches neither the builder
      nor the mod, and the run then looks like the METRIC failed rather than the plumbing. That
      cost a probe run on 2026-08-05 (breakdown_dates, breakdown_tags, wide_dates, wide_tags all
      emitted nothing).

      DETECTOR. Every key Read-TelemetrySpec consumes must appear somewhere in run_schedule.ps1.
      Deliberately a mention test rather than a parse of its two hand-maintained key lists: the
      lists move around, and a key that appears NOWHERE in the scheduler is unambiguously dropped.
    #>
    $libSrc   = [System.IO.File]::ReadAllText((Join-Path $PSScriptRoot 'telemetry_lib.ps1'))
    $schedFile = Join-Path $PSScriptRoot 'testbed\run_schedule.ps1'
    if (-not (Test-Path $schedFile)) { Add-Result 'L5' 'spec key the scheduler drops' 'N/A' 'run_schedule.ps1 not found'; return }
    $schedSrc = [System.IO.File]::ReadAllText($schedFile)

    # keys consumed by Read-TelemetrySpec: the @( ... ) loop plus any explicitly-named property
    $keys = @()
    $m = [regex]::Match($libSrc, 'function Read-TelemetrySpec.*?foreach \(\$k in @\((.*?)\)\)', 'Singleline')
    if ($m.Success) { $keys += ([regex]::Matches($m.Groups[1].Value, '"([a-z_]+)"') | ForEach-Object { $_.Groups[1].Value }) }
    $m2 = [regex]::Match($libSrc, 'function Read-TelemetrySpec.*?(?=\nfunction )', 'Singleline')
    if ($m2.Success) { $keys += ([regex]::Matches($m2.Value, "Properties\.Name -contains '([a-z_]+)'") | ForEach-Object { $_.Groups[1].Value }) }
    $keys = @($keys | Select-Object -Unique)
    if (-not $keys.Count) { Add-Result 'L5' 'spec key the scheduler drops' 'WARN' 'could not read the spec key list out of Read-TelemetrySpec - detector needs updating'; return }

    $missing = @($keys | Where-Object { $schedSrc -notmatch [regex]::Escape($_) })
    if ($missing.Count) {
        Add-Result 'L5' 'spec key the scheduler drops' 'FAIL' `
            "read by Read-TelemetrySpec but never mentioned in run_schedule.ps1: $($missing -join ', ') - a run asking for these would silently get none"
    } else {
        Add-Result 'L5' 'spec key the scheduler drops' 'PASS' "$($keys.Count) spec key(s), all threaded through the scheduler"
    }
}

# ============================================================== L6 ====
function Test-LmL6 {
    <#
      L6 - telemetry reads a script value nothing defines.

      An undefined ScriptValue does not error; it reads ZERO. A run once logged standard of living
      = 0 for every one of ~285 countries, with the urban-centre figures on the SAME LINE correct,
      because v3tb_solw_* lived in the probe values file and that file is only emitted when a probe
      metric asks for it. No error.log line, nothing to notice (BUGS_AND_FIXES).

      DETECTOR. Every v3tb_* name the emitted telemetry reads must be defined in an emitted
      script_values file. Only our own names are judged - vanilla script values are not ours to
      account for.
    #>
    $files = Get-EmittedScriptFiles $Mod
    if (-not $files.Count) { Add-Result 'L6' 'script value read but never defined' 'N/A' 'no on_actions/events emitted'; return }

    $used = @{}
    foreach ($f in $files) {
        foreach ($m in [regex]::Matches([System.IO.File]::ReadAllText($f.FullName), "ScriptValue\('(v3tb_[a-z0-9_]+)'\)")) {
            $used[$m.Groups[1].Value] = $true
        }
    }
    if (-not $used.Count) { Add-Result 'L6' 'script value read but never defined' 'PASS' 'telemetry reads no script values'; return }

    $defined = @{}
    $svDir = Join-Path $Mod 'common\script_values'
    if (Test-Path $svDir) {
        foreach ($f in (Get-ChildItem $svDir -Filter *.txt -File)) {
            foreach ($m in [regex]::Matches([System.IO.File]::ReadAllText($f.FullName), '(?m)^\s*(v3tb_[a-z0-9_]+)\s*=\s*\{')) {
                $defined[$m.Groups[1].Value] = $true
            }
        }
    }
    $missing = @($used.Keys | Where-Object { -not $defined.ContainsKey($_) } | Sort-Object)
    if ($missing.Count) {
        Add-Result 'L6' 'script value read but never defined' 'FAIL' `
            "$($missing.Count) read but undefined - these read ZERO in game, silently: $($missing -join ', ')"
    } else {
        Add-Result 'L6' 'script value read but never defined' 'PASS' "$($used.Count) script value(s) read, all defined"
    }
}

# ============================================================= L14 ====
function Test-LmL14 {
    <#
      L14 - a country starts with a building its own technologies cannot unlock.

      The build succeeds, the mod loads, the game runs, and a great power simply owns a factory it
      could never have constructed. Nothing errors: the engine places what history tells it to place
      and never audits that against the country's technology set. The economy then comes out
      different from vanilla's for a reason no log mentions.

      FOUND LIVE 2026-08-12, and only because an unrelated bug was fixed first. While the 1836
      converter silently failed to re-tier (landmine L13), vanilla's steel-tooling workshops stayed on
      the base rung and nothing was gated wrongly. The moment conversion started working, five great
      powers - BEL, FRA, GBR, PRU, USA - owned a tooling workshop gated on 'steel_toolmaking', an 1865
      technology of ours that had replaced vanilla's 'mechanical_tools' gate. The fix was to name it
      in our own starting grant, exactly as vanilla names the three it needs for the same reason.

      DETECTOR. tools/verify_start_techs.mjs --vs-vanilla, over the EMITTED history - ours is the only
      history the engine reads, via replace_paths.

      IT COMPARES AGAINST VANILLA RATHER THAN DEMANDING ZERO. Vanilla itself fails on three countries (1.13),
      so an absolute pass is unreachable and a build demanding one could never go green. What we hold
      ourselves to is introducing no NEW gap, which is the real requirement and is computable because
      the same analysis runs unchanged against the game's own directory.
    #>
    $skip = Get-InstrumentArmSkip
    if ($skip) { Add-Result 'L14' 'a country starts with a building it cannot unlock' 'N/A' $skip; return }
    $script = Join-Path $PSScriptRoot 'verify_start_techs.mjs'
    if (-not (Test-Path $script)) { Add-Result 'L14' 'a country starts with a building it cannot unlock' 'N/A' 'verify_start_techs.mjs not present'; return }
    # no 2>&1: PS 5.1 wraps a native exe stderr line in an ErrorRecord, which loses the detail.
    # verify_start_techs writes its verdict to STDOUT and signals only through the exit code.
    $out = & node $script $Mod --vs-vanilla
    if ($LASTEXITCODE -eq 0) {
        $line = @($out | Where-Object { $_ -match 'inherited, not ours' }) -join ''
        $detail = if ($line) { $line.Trim() } else { "no gap beyond vanilla's own" }
        Add-Result 'L14' 'a country starts with a building it cannot unlock' 'PASS' $detail
    } else {
        Add-Result 'L14' 'a country starts with a building it cannot unlock' 'FAIL' ((@($out) | Select-Object -Last 12) -join [Environment]::NewLine)
    }
}

# ============================================================== L15 ===
function Test-LmL15 {
    <#
      L15 - a country silently LOSES a starting technology vanilla gives it.

      L14 asks whether a country can unlock what it owns. This asks the converse, and it is the
      user's rule of 2026-08-12: every production method vanilla runs in 1836 stays, and the country
      running it holds the technology that unlocks it. Nothing in the build enforced the "stays" half.

      WHY IT CAN HAPPEN WITHOUT ANYTHING FAILING. We whole-file-replace vanilla's starting-inventions
      file, so a transform that drops a line, or a re-era that moves a technology OUT of the era a
      tier's 'add_era_researched' covers, quietly removes it from every country of that tier. The mod
      still loads. The country simply cannot run a production method it ran in vanilla, and the first
      symptom is an economy that reads slightly wrong a decade later.

      DETECTOR. tools/verify_start_techs.mjs --diff-vanilla, over the EMITTED files, expanding the era
      shorthand against EACH root's own eras and including the per-country 'add_technology_researched'
      extras that 81 countries carry in their own history.

      PROVEN: deleting 'railways' from the tier-1 grant makes it name FRA, GBR, PRU, USA and fail.
    #>
    $skip = Get-InstrumentArmSkip
    if ($skip) { Add-Result 'L15' 'a country loses a vanilla starting technology' 'N/A' $skip; return }
    $script = Join-Path $PSScriptRoot 'verify_start_techs.mjs'
    if (-not (Test-Path $script)) { Add-Result 'L15' 'a country loses a vanilla starting technology' 'N/A' 'verify_start_techs.mjs not present'; return }
    $out = & node $script $Mod --diff-vanilla
    if ($LASTEXITCODE -eq 0) {
        # the gains are intended and ruled; report their SHAPE so an unexpected one is visible here
        $rows = @($out | Where-Object { $_ -match '^\s+\d+ countries' })
        Add-Result 'L15' 'a country loses a vanilla starting technology' 'PASS' (($rows | ForEach-Object { $_.Trim() }) -join '; ')
    } else {
        Add-Result 'L15' 'a country loses a vanilla starting technology' 'FAIL' ((@($out) | Select-Object -Last 12) -join [Environment]::NewLine)
    }
}

# ============================================================= L22 ====
function Test-LmL22 {
    <#
      L22 - a mod `effect` block on a VANILLA on_action silently REPLACES vanilla's.

      An on_action's `events` list MERGES across files; its `effect` block does NOT. Two files
      defining an effect for the same on_action do not compose - the engine keeps the most recently
      loaded one and DISCARDS the other, logging a single line in a file that is expected to carry
      vanilla's own noise. `zzz_pm_rehaul_wargate.txt` did this to `on_monthly_pulse_country`, whose
      vanilla effect is 1005 lines of Ottoman and Portuguese succession and ruler-trait rolls, and
      nothing failed anywhere: the mod loaded, every gate passed, the run completed.

      DETECTOR. Read the EMITTED on_actions files. Any top-level block that is a VANILLA on_action
      must not contain a direct `effect = {` child - it must register a named action instead
      (`on_actions = { my_action }`, with the effect on `my_action`). The vanilla on_action names are
      parsed live from the game's own common/on_actions, so a patch that adds one is covered without
      touching this check; `on_`-prefixed is the fallback when the game files are unreadable.

      ⚠ Deliberately NOT a grep for the engine's warning string: that needs a RUN, and the whole
      point is to fail at build time. Same principle as reading the artifact rather than the generator.
    #>
    $dir = Join-Path $Mod 'common\on_actions'
    if (-not (Test-Path $dir)) { Add-Result 'L22' 'mod effect overriding a vanilla on_action' 'N/A' 'no on_actions emitted'; return }

    # vanilla on_action names, read live; fall back to the `on_` convention if the game is unreadable
    $vanilla = @{}
    $vDir = Join-Path $GameDir 'common\on_actions'
    if (Test-Path $vDir) {
        foreach ($f in Get-ChildItem $vDir -Filter *.txt -File) {
            foreach ($line in [System.IO.File]::ReadAllLines($f.FullName)) {
                if ($line -match '^([a-z_0-9]+)\s*=\s*\{') { $vanilla[$Matches[1]] = $true }
            }
        }
    }
    $bad = @(); $checked = 0
    foreach ($f in Get-ChildItem $dir -Filter *.txt -File) {
        $lines = [System.IO.File]::ReadAllLines($f.FullName)
        $blk = $null
        foreach ($line in $lines) {
            if ($line -match '^([a-z_0-9]+)\s*=\s*\{') { $blk = $Matches[1]; continue }
            # a direct child sits one indent level in
            if ($blk -and $line -match '^[\t ]{1,2}effect\s*=\s*\{') {
                $isVanilla = if ($vanilla.Count) { $vanilla.ContainsKey($blk) } else { $blk -like 'on_*' }
                $checked++
                if ($isVanilla) { $bad += "$($f.Name): '$blk' declares its own effect block" }
            }
        }
    }
    if ($bad.Count) {
        Add-Result 'L22' 'mod effect overriding a vanilla on_action' 'FAIL' (
            ($bad -join [Environment]::NewLine) + [Environment]::NewLine +
            "vanilla's effect for that on_action is DISCARDED (most-recent-load wins). Register a named" + [Environment]::NewLine +
            "action instead:  <on_action> = { on_actions = { my_action } }  and put the effect on my_action.")
    } else {
        Add-Result 'L22' 'mod effect overriding a vanilla on_action' 'PASS' `
            "$($checked) direct effect block(s) inspected, none on a vanilla on_action ($($vanilla.Count) vanilla names known)"
    }
}

# ============================================================= L24 ====
function Test-LmL24 {
    <#
      L24 - a GENERATOR'S OWN DIAGNOSTIC TEXT LEAKED INTO AN EMITTED SCRIPT FILE.

      build.ps1's Set-BuildingAiValue returns the LINES of a building block and reported its
      "won't override a complex ai_value block" note with Write-Output. In PowerShell a bare
      Write-Output inside a function JOINS ITS RETURN VALUE, so the note was written into
      common/buildings/06_urban_center.txt and 11_private_infrastructure.txt as a literal line:

          note: building_power_plant = { has a complex ai_value block - not overriding
          building_power_plant = {

      The note text itself contains "<key> = {", an UNBALANCED OPENING BRACE, so the parser opened a
      bogus block and the real definition nested inside it. 96 parse errors per run, and NOTHING
      FAILED: the build succeeded, every lint passed, the mod loaded, the init marker was written,
      the clock advanced. Found only by reading error.log at the five-minute smoke check.

      DETECTOR. Read every EMITTED common/**/*.txt (the artifact, never the generator) and require
      that it is syntactically a Paradox script file:
        * brace depth ends at 0 and never goes negative;
        * every non-blank, non-comment line at depth 0 is either `}` or `<key> =` .
      Prose cannot satisfy the second rule, which is the point - the check is about TEXT THAT IS NOT
      SCRIPT, not about any one generator's bug. `#` is honoured as a comment only outside quotes.

      ⚠ Deliberately NOT a grep for "note:" or for Write-Output in build.ps1. The bug class is a
      generator leaking its own output, and the next one will use a different word and a different
      function. Verified zero false positives across all 36 emitted files of both the canonical and
      the aival builds, and PROVEN to trip by injecting the exact line the bug produced.
    #>
    $dir = Join-Path $Mod 'common'
    if (-not (Test-Path $dir)) { Add-Result 'L24' 'generator text leaked into an emitted script file' 'N/A' 'no common/ emitted'; return }

    # a key may START WITH A DIGIT (vanilla's content_1_modifiers.txt: 1848_popular_radical, shipped by the tier-reference fix since 2026-10-21)
    $ok  = [regex]'^[@A-Za-z0-9_][\w.:@|''-]*\s*='
    $bad = @(); $n = 0
    foreach ($f in Get-ChildItem -Path $dir -Recurse -File -Filter *.txt) {
        $n++
        $depth = 0; $minDepth = 0; $stray = @()
        $lines = [System.IO.File]::ReadAllLines($f.FullName)
        for ($i = 0; $i -lt $lines.Count; $i++) {
            # strip a trailing comment, honouring quotes
            $code = ''; $q = $false
            foreach ($ch in $lines[$i].ToCharArray()) {
                if ($ch -eq '"') { $q = -not $q }
                if ($ch -eq '#' -and -not $q) { break }
                $code += $ch
            }
            $t = $code.Trim()
            if ($depth -eq 0 -and $t -and $t -ne '}' -and -not $ok.IsMatch($t)) {
                if ($stray.Count -lt 3) { $stray += "line $($i+1): $($t.Substring(0, [Math]::Min(80, $t.Length)))" }
            }
            foreach ($ch in $code.ToCharArray()) {
                if ($ch -eq '{') { $depth++ }
                elseif ($ch -eq '}') { $depth--; if ($depth -lt $minDepth) { $minDepth = $depth } }
            }
        }
        $rel = $f.FullName.Substring($Mod.Length).TrimStart('\')
        if ($stray.Count) { $bad += "  $rel - NOT SCRIPT at top level:"; $bad += ($stray | ForEach-Object { "      $_" }) }
        if ($depth -ne 0)   { $bad += "  $rel - brace depth ends at $depth, not 0" }
        if ($minDepth -lt 0){ $bad += "  $rel - brace depth went negative ($minDepth): a stray closing brace" }
    }
    if ($bad.Count) {
        Add-Result 'L24' 'generator text leaked into an emitted script file' 'FAIL' (
            ($bad -join [Environment]::NewLine) + [Environment]::NewLine +
            "an emitted file is not valid script. The usual cause is a generator function that both" + [Environment]::NewLine +
            "RETURNS lines and reports with Write-Output - use Write-Warning/Write-Host for notes.")
    } else {
        Add-Result 'L24' 'generator text leaked into an emitted script file' 'PASS' `
            "$n emitted common/*.txt file(s): brace-balanced, nothing but script at top level"
    }
}

# ============================================================= L35 ====
function Test-LmL35 {
    <#
      L35 - A RUNG SILENTLY LOCKED OUT OF ITS INDUSTRY'S GATED SECONDARY METHOD.

      Vanilla gates a few secondary methods by naming the MAIN methods they may sit beside
      (unlocking_production_methods). The whole game has exactly three: pm_elastics (textile luxury),
      pm_precision_tools (furniture luxury), pm_bone_china (glass porcelain). The builder owns
      01_industry.txt and appends OUR rung pm_key for each vanilla main method the list names - but a
      MINTED rung has no vanilla_pm, so before 2026-09-18 it was in no map and was never appended, and
      furniture's e3 (spray finishing) could not take the luxury secondary at all. Nothing failed: the
      build passed, every linter passed, the mod loaded, and the method was simply unselectable
      (reported from a live campaign; ROADMAP step 8 P7).

      DETECTOR. Reads the EMITTED production_methods, never the generator. For every
      unlocking_production_methods list: if any rung of industry I is named, every HIGHER-era rung of I
      must be named too. A gate naming no rung of ours is ignored, as is one naming only the top rung.
    #>
    $Title35 = 'a rung locked out of its gated secondary method'
    $pmDir = Join-Path $Mod 'common\production_methods'
    if (-not (Test-Path $pmDir)) { Add-Result 'L35' $Title35 'N/A' 'no emitted production_methods'; return }
    $cfgPath = if ($Config) { $Config } else { Join-Path $Repo 'config\mod_config.json' }
    if (-not (Test-Path $cfgPath)) { Add-Result 'L35' $Title35 'N/A' "no config at $cfgPath"; return }
    $cfg = Get-Content -Raw -LiteralPath $cfgPath | ConvertFrom-Json
    $rung = @{}
    foreach ($ind in $cfg.industries) {
        if ($ind.disabled) { continue }
        foreach ($t in $ind.tiers) { if ($t.pm_key) { $rung[$t.pm_key] = @{ Ind = $ind.id; Era = [int]$t.era } } }
    }
    if ($rung.Count -eq 0) { Add-Result 'L35' $Title35 'N/A' 'no tiered rungs in the config'; return }
    $bad = @(); $gates = 0; $checked = 0
    foreach ($f in Get-ChildItem -Path $pmDir -File -Filter *.txt) {
        # OUR OWN per-rung secondary file gates each minted copy to exactly ONE rung by construction
        # (emit_secondaries.mjs mints a copy of each gated secondary per rung), so the completeness rule
        # below does not apply there - it applies to the VANILLA files we own and extend. A missing per-rung
        # copy is the SYMPTOM; the gate list in the owned vanilla file is the CAUSE, and that is what is checked.
        if ($f.Name -like 'zzz_pm_rehaul_*') { continue }
        $txt = Get-Content -Raw -LiteralPath $f.FullName
        foreach ($m in [regex]::Matches($txt, 'unlocking_production_methods\s*=\s*\{([^{}]*)\}')) {
            $gates++
            $toks = @([regex]::Matches($m.Groups[1].Value, 'pm_[A-Za-z0-9_-]+') | ForEach-Object { $_.Value })
            $ours = @($toks | Where-Object { $rung.ContainsKey($_) })
            if ($ours.Count -eq 0) { continue }
            $checked++
            foreach ($indId in ($ours | ForEach-Object { $rung[$_].Ind } | Select-Object -Unique)) {
                $lowest = ($ours | Where-Object { $rung[$_].Ind -eq $indId } | ForEach-Object { $rung[$_].Era } | Measure-Object -Minimum).Minimum
                foreach ($k in $rung.Keys) {
                    if ($rung[$k].Ind -ne $indId) { continue }
                    if ($rung[$k].Era -le $lowest) { continue }
                    if ($toks -contains $k) { continue }
                    $bad += "$($f.Name): a gate admits $indId from era $lowest upward but omits $k (era $($rung[$k].Era))"
                }
            }
        }
    }
    if ($bad.Count) {
        Add-Result 'L35' $Title35 'FAIL' ("$($bad.Count) rung(s) silently locked out of a gated secondary - a MINTED rung must inherit the gate membership of the rung below it (the pmRemap map in build.ps1): " + (($bad | Select-Object -Unique) -join '; '))
    } elseif ($checked -eq 0) {
        Add-Result 'L35' $Title35 'N/A' "$gates gate(s) emitted, none naming a rung of ours"
    } else {
        Add-Result 'L35' $Title35 'PASS' "$checked of $gates gate(s) name our rungs; every higher rung of those industries is named too"
    }
}


# ============================================================= L27 ====
function Test-LmL27 {
    <#
      L27 - an analysis script walks cfg.industries for tiers WITHOUT skipping 'disabled' industries.

      On a four-rung book port / shipyard / shipyard_steam / railway / power carry disabled: true: the industry
      is handed back to vanilla, but its tiers stay in the config and its rung-0 KEY IS THE VANILLA BUILDING
      (building_port, building_shipyard, building_railway). A tier map built without the filter therefore
      counts Britain's vanilla shipyards and ports as "e0" - the ab3 growth-seeds ledger showed a British e0
      series climbing 0.16M -> 0.83M while the real era-0 rungs fell 0.16M -> 0.09M (BUGS_AND_FIXES 2026-09-03).
      Nine ledger scripts had the omission; nothing failed, the panel was simply wrong, and on the six-rung
      canon (nothing disabled) it could never show.

      DETECTOR. Static, repo-side, the L25 pattern: every industry loop in tools\testbed\**\*.mjs
      (for (const x of <...>industries<...>) / .industries.forEach|map|filter|flatMap) must mention 'disabled'
      on that line or within the next two. Sessions are skipped (frozen copies, never rewritten).
    #>
    $root = Join-Path $Repo 'tools\testbed'
    if (-not (Test-Path $root)) { Add-Result 'L27' 'industry loop that keeps disabled industries' 'N/A' 'no tools\testbed'; return }
    $bad = @(); $checked = 0; $loops = 0
    foreach ($f in Get-ChildItem -Path $root -Recurse -File -Filter *.mjs) {
        if ($f.FullName -match '\\sessions\\') { continue }
        $lines = [System.IO.File]::ReadAllLines($f.FullName)
        $hit = $false
        for ($i = 0; $i -lt $lines.Count; $i++) {
            $l = $lines[$i]
            if ($l -notmatch 'for \(const \w+ of [^)]*industries' -and $l -notmatch '\.industries[^;]*\.(forEach|map|filter|flatMap)\(') { continue }
            $hit = $true; $loops++
            $win = $l
            if ($i + 1 -lt $lines.Count) { $win += "`n" + $lines[$i + 1] }
            if ($i + 2 -lt $lines.Count) { $win += "`n" + $lines[$i + 2] }
            if ($win -notmatch 'disabled') { $bad += ('{0}:{1}' -f $f.FullName.Substring($Repo.Length + 1), ($i + 1)) }
        }
        if ($hit) { $checked++ }
    }
    if ($bad.Count -gt 0) {
        Add-Result 'L27' 'industry loop that keeps disabled industries' 'FAIL' (
            ("{0} industry loop(s) without a 'disabled' guard:`n        " -f $bad.Count) + ($bad -join "`n        ") +
            "`n        a disabled industry's rung-0 key IS the vanilla building - start the loop with: if (ind.disabled) continue;")
    } else {
        Add-Result 'L27' 'industry loop that keeps disabled industries' 'PASS' `
            ("{0} script(s) with industry loops, {1} loop(s), every one guarded" -f $checked, $loops)
    }
}

# ============================================================= L25 ====
function Test-LmL25 {
    <#
      L25 - a summary reader globs *.json.gz and so reads the harvester's IN-PROGRESS file.

      harvest_saves.ps1 writes each save summary to "$stem.partial.json.gz" and renames it only after
      verifying it. That discipline is correct and is why L12 exists: a reaped save makes the summary
      the record, so it must never be half-written.

      But "0001_x.partial.json.gz".endsWith('.json.gz') is TRUE, and every reader globbed exactly that.
      Two silent outcomes, neither of which raises anything:
        * still truncated -> gunzipSync throws -> every reader wraps the parse in try/catch{continue},
          so the year is SILENTLY SKIPPED and a mid-batch read reports a short series as complete;
        * complete but not yet renamed -> both names are in the listing -> the year is READ TWICE,
          inserting a spurious zero-delta year into the diff-based analysers.

      DETECTOR. Static, repo-side: no script under tools/testbed may test endsWith('.json.gz') without
      also excluding '.partial.'. It reads the SOURCE here rather than an artifact because the defect
      is IN the reader - the artifact-vs-generator rule is about not trusting a generator's own report
      of what it emitted, and there is no artifact to inspect for this one.

      ⚠ Deliberately not a check that the summaries directory is clean at some moment: the race is
      real only DURING a harvest, so a point-in-time check would pass on every idle repo and catch
      nothing. The property worth enforcing is that the readers cannot be caught by it at all.

      ⚠ Sibling of L9 (reading the shared log ring unfiltered) and L23 (trusting line counts from that
      ring) one layer down. A GLOB IS NOT A MANIFEST.
    #>
    $root = Join-Path $Repo 'tools\testbed'
    if (-not (Test-Path $root)) { Add-Result 'L25' 'summary reader globs the harvester temp file' 'N/A' 'no tools\testbed'; return }
    $bad = @(); $checked = 0
    foreach ($f in Get-ChildItem -Path $root -Recurse -File -Filter *.mjs) {
        # ⚠ SKIP tools\testbed\sessions\ — those .mjs are FROZEN COPIES archived inside a finished
        # session, i.e. the record of how that batch was analysed. Sessions are never deleted and never
        # rewritten (CLAUDE.md); "fixing" one would be editing history to make a check pass, and the
        # race it warns about cannot recur for a batch that finished months ago.
        if ($f.FullName -match '\\sessions\\') { continue }
        $txt = [System.IO.File]::ReadAllText($f.FullName)
        if ($txt -notmatch "endsWith\('\.json\.gz'\)") { continue }
        $checked++
        # every glob site in the file must carry the exclusion
        $sites = ([regex]"endsWith\('\.json\.gz'\)").Matches($txt).Count
        $guards = ([regex]"includes\('\.partial\.'\)").Matches($txt).Count
        if ($guards -lt $sites) {
            $rel = $f.FullName.Substring($Repo.Length).TrimStart('\')
            $bad += "  $rel - $sites glob site(s), $guards guard(s)"
        }
    }
    if ($bad.Count) {
        Add-Result 'L25' 'summary reader globs the harvester temp file' 'FAIL' (
            ($bad -join [Environment]::NewLine) + [Environment]::NewLine +
            "a reader can pick up harvest_saves.ps1's in-progress `"`$stem.partial.json.gz`" and either" + [Environment]::NewLine +
            "skip that year silently or count it twice. Fix:" + [Environment]::NewLine +
            "  .filter(f => f.endsWith('.json.gz') && !f.includes('.partial.'))")
    } else {
        Add-Result 'L25' 'summary reader globs the harvester temp file' 'PASS' `
            "$checked summary reader(s), every glob site excludes the .partial temp name"
    }
}

# ============================================================== L7 ====
function Test-LmL7 {
    <#
      L7 - a control arm carrying gameplay content.

      CLAUDE.md, hard rule: the only thing a control may vary is its telemetry. Not one file, not
      one field. A control that carries gameplay content is not a control, and a reader who sees
      `{kind: control}` in a schedule must be able to assume vanilla without opening the build.

      DETECTOR. Identify the arm by the mod's own metadata id (read off the BUILT mod, so it
      cannot disagree with what loaded), then require that every emitted path is one of the four
      instrument directories. Anything else fails by name.
    #>
    $metaFile = Join-Path $Mod '.metadata\metadata.json'
    if (-not (Test-Path $metaFile)) { Add-Result 'L7' 'control arm carries gameplay content' 'N/A' 'no metadata.json'; return }
    $meta = Get-Content $metaFile -Raw -Encoding UTF8 | ConvertFrom-Json
    if ($meta.id -ne $CONTROL_MOD_ID) { Add-Result 'L7' 'control arm carries gameplay content' 'N/A' "not a control arm (id: $($meta.id))"; return }

    $allowed = @('.metadata', 'common\on_actions', 'common\script_values', 'events')
    $extra = @()
    foreach ($f in (Get-ChildItem $Mod -Recurse -File)) {
        $rel = $f.FullName.Substring($Mod.Length).TrimStart('\')
        $dir = Split-Path $rel -Parent
        if ($allowed -notcontains $dir) { $extra += "  $rel" }
    }
    if ($extra.Count) {
        Add-Result 'L7' 'control arm carries gameplay content' 'FAIL' `
            ("a control arm may carry ONLY metadata + telemetry. These are gameplay content:`n" + (($extra | Select-Object -First 15) -join "`n"))
    } else {
        Add-Result 'L7' 'control arm carries gameplay content' 'PASS' 'metadata + telemetry only'
    }
}

# ============================================================== L8 ====
function Get-CanonicalTelemetry {
    <#
      The telemetry text generated from a spec that turns on EVERY metric the library knows, with
      the date, tags, token and build stamp pinned. The metric list is read out of the library's
      own source rather than hardcoded, so a metric added tomorrow is fingerprinted tomorrow
      without anyone remembering to add it here.
    #>
    . (Join-Path $PSScriptRoot 'telemetry_lib.ps1')
    $libSrc = [System.IO.File]::ReadAllText((Join-Path $PSScriptRoot 'telemetry_lib.ps1'))
    $metrics = @([regex]::Matches($libSrc, '\$metrics -contains "([a-z_]+)"') | ForEach-Object { $_.Groups[1].Value } | Select-Object -Unique | Sort-Object | Where-Object { (Get-RemovedTelemetryMetrics) -notcontains $_ })
    $spec = [ordered]@{
        dump_dates       = @('1840.1.1')
        tags             = @('GBR', 'FRA')
        metrics          = $metrics
        origin_goods     = @('tools', 'steel')
        breakdown_dates  = @('1840.1.1')
        breakdown_tags   = @('GBR')
        wide_dates       = @('1840.1.1')
        wide_tags        = @('GBR', 'FRA')
        wage_pop_markets = @{ deep = @('GBR') }
        wage_pop_endpoints = 'both'   # v14; 'both' = the pre-v14 behaviour, so the hash is stable across the bump
    }
    $text = New-TelemetryScript -Spec $spec -Token 'FINGERPRINT' -BuildStamp 'FINGERPRINT'
    return @{ Text = $text; Metrics = $metrics; Version = (Get-TelemetryVersion) }
}

function Get-Sha256 { param([string]$Text)
    $sha = [System.Security.Cryptography.SHA256]::Create()
    $h = $sha.ComputeHash([System.Text.Encoding]::UTF8.GetBytes($Text))
    return ([BitConverter]::ToString($h) -replace '-', '').ToLower()
}

function Test-LmL8 {
    <#
      L8 - the emitted telemetry changed and the schema version did not.

      A finding cites the schema version it was measured under, and that citation has to keep
      meaning the same thing forever. TELEMETRY_VERSION is bumped by hand, which means it is
      forgotten by hand: nothing today notices that the emitted script changed while the number
      stayed put, and the cost lands months later on whoever compares two sessions that are not
      comparable.

      DETECTOR. Hash the canonical telemetry (every metric on, everything else pinned) and store
      it next to the version. If the hash moved and the version did not, fail and say so. This is
      the entry that makes the guardrail bite on "any change, including telemetry" rather than
      only on the changes someone thought to check.

      Not a judgement about whether the change WAS breaking - the script cannot know that. It is a
      forced decision point: bump the version, or record that this change is compatible by
      refreshing the fingerprint with -UpdateFingerprint.
    #>
    $canon = Get-CanonicalTelemetry
    $hash = Get-Sha256 $canon.Text

    if ($UpdateFingerprint) {
        $obj = [ordered]@{
            _comment = 'GENERATED by tools/preflight.ps1 -UpdateFingerprint. Landmine L8: if the hash moves and telemetry_version does not, the build fails. See TESTBED_LANDMINES.md.'
            telemetry_version = $canon.Version
            canonical_sha256  = $hash
            metrics           = $canon.Metrics
            updated           = (Get-Date -Format 'yyyy-MM-dd HH:mm')
        }
        [System.IO.File]::WriteAllText($FingerprintFile, (($obj | ConvertTo-Json -Depth 5) + "`r`n"), (New-Object System.Text.UTF8Encoding($false)))
        Add-Result 'L8' 'telemetry changed without a version bump' 'PASS' "fingerprint rewritten: v$($canon.Version) $($hash.Substring(0,12)) over $($canon.Metrics.Count) metric(s)"
        return
    }

    if (-not (Test-Path $FingerprintFile)) {
        Add-Result 'L8' 'telemetry changed without a version bump' 'FAIL' `
            "no telemetry_fingerprint.json - run: powershell -File tools\preflight.ps1 -UpdateFingerprint"
        return
    }
    $fp = Get-Content $FingerprintFile -Raw -Encoding UTF8 | ConvertFrom-Json
    if ($fp.canonical_sha256 -eq $hash) {
        if ($fp.telemetry_version -ne $canon.Version) {
            Add-Result 'L8' 'telemetry changed without a version bump' 'WARN' `
                "version moved $($fp.telemetry_version) -> $($canon.Version) with IDENTICAL emitted telemetry. If that bump was real, refresh the fingerprint; if not, it renumbers findings for nothing."
        } else {
            Add-Result 'L8' 'telemetry changed without a version bump' 'PASS' "v$($canon.Version), $($hash.Substring(0,12)), $($canon.Metrics.Count) metric(s)"
        }
        return
    }
    if ($fp.telemetry_version -ne $canon.Version) {
        Add-Result 'L8' 'telemetry changed without a version bump' 'WARN' `
            "telemetry changed AND version bumped $($fp.telemetry_version) -> $($canon.Version). Record the bump in TESTBED_METRICS.md, then: powershell -File tools\preflight.ps1 -UpdateFingerprint"
        return
    }
    Add-Result 'L8' 'telemetry changed without a version bump' 'FAIL' `
        ("emitted telemetry changed but TELEMETRY_VERSION is still $($canon.Version).`n" +
         "  was $($fp.canonical_sha256.Substring(0,12)), now $($hash.Substring(0,12)).`n" +
         "  Either bump `$script:TELEMETRY_VERSION in telemetry_lib.ps1 and record it in TESTBED_METRICS.md,`n" +
         "  or - if older sessions stay comparable - accept it with: powershell -File tools\preflight.ps1 -UpdateFingerprint")
}

# ============================================================== L9 ====
function Test-LmL9 {
    <#
      L9 - reading the shared log ring without filtering by the run's own identity.

      The game's logs are a 5x512 KB ring shared by EVERY run, and the game rotates them at
      startup. Anything read out of them must be filtered by the run's own identity or it reads a
      PREVIOUS session's output as this one's. Three places, three outcomes: telemetry lines are
      filtered by token (fixed, long-standing); the in-game clock was not, which threw away a
      successful resume verdict (fixed, by the line's own [HH:MM:SS]); the error count is filtered
      since 2026-10-28 (meta.json's error_log_lines = the lines stamped inside the run's own window,
      Measure-OwnErrorLines; before that the raw mirror line count, an upper bound).

      DETECTOR. Repo half: a presence test on the three fixes, not a proof of correctness - it
      catches a REGRESSION (someone deleting a filter), not a new unfiltered reader. Session half
      (-Session): every run's mirrored error.log holds only lines stamped inside its own window.
      Proven 2026-10-28: fails 20260818_084128_canon-n2, passes the later sessions.
    #>
    $sum = Join-Path $PSScriptRoot 'testbed\summarise.ps1'
    if (-not (Test-Path $sum)) { Add-Result 'L9' 'reads the shared log ring unfiltered' 'N/A' 'summarise.ps1 not found'; return }
    $obs = Join-Path $PSScriptRoot 'testbed\run_observer.ps1'
    $missing = @()
    if ([System.IO.File]::ReadAllText($sum) -notmatch 'token') { $missing += 'summarise.ps1 no longer filters by the run token' }
    if ((Test-Path $obs) -and ([System.IO.File]::ReadAllText($obs) -notmatch '\d\{2\}:\\d\{2\}:\\d\{2\}|HH:MM:SS|\d\{1,2\}:\\d\{2\}:\\d\{2\}') ) {
        # the clock filter is a timestamp regex; absence of any timestamp pattern means it went away
        if ([System.IO.File]::ReadAllText($obs) -notmatch '\[\\d') { $missing += 'run_observer.ps1 no longer stamps ticks by their own clock time' }
    }
    # the error count (2026-10-28): run_observer.ps1 counts only the lines stamped inside the run's own window
    if ((Test-Path $obs) -and ([System.IO.File]::ReadAllText($obs) -notmatch '\$errorLines = \$errOwn')) { $missing += 'run_observer.ps1 no longer counts error_log_lines inside the run''s own window (Measure-OwnErrorLines)' }
    if ($missing.Count) { Add-Result 'L9' 'reads the shared log ring unfiltered' 'FAIL' ($missing -join '; '); return }
    if (-not $Session) { Add-Result 'L9' 'reads the shared log ring unfiltered' 'PASS' 'token filter, clock stamp and windowed error count all present (the post-run half needs -Session)'; return }
    # POST-RUN half: a run's mirrored error.log must hold only lines stamped inside its own window, or its error count
    # (and any reading of its error.log) is not the run's own. Same window as Measure-OwnErrorLines: wrap-safe, 30 s before
    # the start to 2 min after the end, an unstamped line belonging to the entry above it.
    $bad = @(); $checked = 0
    foreach ($run in @(Get-ChildItem $Session -Directory -Filter 'run*')) {
        $el = Join-Path $run.FullName 'logs_live\error.log'; $mj = Join-Path $run.FullName 'meta.json'
        if (-not (Test-Path $el) -or -not (Test-Path $mj)) { continue }
        try { $m = Get-Content -LiteralPath $mj -Raw | ConvertFrom-Json; $from = [datetime]$m.started; $to = [datetime]$m.ended } catch { continue }
        $checked++
        $s0 = $from.TimeOfDay.TotalSeconds - 30; $span = ($to - $from).TotalSeconds + 150
        $foreign = 0; $firstForeign = $null; $mine = $true
        foreach ($l in [IO.File]::ReadLines($el)) {
            if ($l.StartsWith('--- harness')) { continue }
            if ($l -match '^\[(\d\d):(\d\d):(\d\d)\]') {
                $d = (([int]$Matches[1] * 3600 + [int]$Matches[2] * 60 + [int]$Matches[3]) - $s0) % 86400; if ($d -lt 0) { $d += 86400 }
                $mine = ($span -ge 86400) -or ($d -le $span)
                if (-not $mine -and -not $firstForeign) { $firstForeign = "$($Matches[1]):$($Matches[2]):$($Matches[3])" }
            }
            if (-not $mine) { $foreign++ }
        }
        if ($foreign) { $bad += "$($run.Name): $foreign line(s) outside $($from.ToString('HH:mm:ss'))-$($to.ToString('HH:mm:ss')), the first at $firstForeign" }
    }
    if ($bad.Count) { Add-Result 'L9' 'reads the shared log ring unfiltered' 'FAIL' ("$($bad.Count) run(s) whose mirrored error.log carries another run's lines - its error_log_lines is an upper bound; read the run's own window: " + ($bad -join '; ')) }
    elseif ($checked -eq 0) { Add-Result 'L9' 'reads the shared log ring unfiltered' 'N/A' 'no mirrored error.log with a meta.json in this session' }
    else { Add-Result 'L9' 'reads the shared log ring unfiltered' 'PASS' "$checked run(s), every mirrored error line inside its run's own window" }
}

# ============================================================== L12 ====
function Test-LmL17 {
    <#
      L17 - A RUN THAT FAILED IS RECORDED AS `ok`, AND THE ARM'S n SILENTLY SHRINKS.

      The scheduler derives a run's status from the OBSERVER'S EXIT CODE alone, and the observer exits
      0 even when it ABANDONS a run - on a watchdog timeout, on a STOP file, or on a resume it gave up
      on. So a run that reached 1838 of a planned 1936 is counted beside three that reached 1936, the
      arm reports n=4, and every mean is computed over a population that never existed.

      Nothing was missing to catch it: each run's own meta.json already carries reached_ingame_date,
      until_date, self_quit and abandoned_reason. Nothing read them. This is the generating cause of
      the four retrospective n-corrections in SESSION_VERDICTS.md - techtree-full-n3 and wages-n3 are
      n=2, vanilla-retest's nineteen runs are sixteen probes and three failed resumes, and
      canon-ports-n2 is n=1 for the century.

      DETECTOR: for every ENDED run in the session, compare reached_ingame_date against until_date and
      report any run that fell short, or that carries a non-empty abandoned_reason. It does NOT judge
      why - a deliberate STOP is as much a shortfall for COUNTING purposes as a crash is, and which of
      those it was belongs in the session's VERDICT.md, written by a human.
      ⚠ A run still in flight legitimately has no `ended` yet; those are counted separately and never
      failed, for the same reason L12 skips them - a detector that cries wolf on every mid-batch check
      is one people learn to ignore, which loses the whole point of the register.
      ⚠ It cannot run at build time: it reads a session. N/A without -Session, exactly like L12.
    #>
    if (-not $Session) { Add-Result 'L17' 'a failed run recorded as ok' 'N/A' 'no -Session given (this entry is post-run)'; return }
    if (-not (Test-Path $Session)) { Add-Result 'L17' 'a failed run recorded as ok' 'FAIL' "no such session: $Session"; return }

    $short = @(); $ended = 0; $inflight = 0
    foreach ($run in @(Get-ChildItem $Session -Directory)) {
        $meta = Join-Path $run.FullName 'meta.json'
        if (-not (Test-Path $meta)) { continue }
        $m = $null
        try { $m = Get-Content $meta -Raw -Encoding UTF8 | ConvertFrom-Json } catch { }
        if (-not $m) { $short += "$($run.Name): meta.json unreadable"; continue }
        if (-not $m.ended) { $inflight++; continue }
        $ended++

        $reached = $null; $target = $null
        if ("$($m.reached_ingame_date)" -match '^(\d{4})\.(\d+)\.(\d+)') { $reached = [int]$Matches[1]*10000 + [int]$Matches[2]*100 + [int]$Matches[3] }
        if ("$($m.until_date)"        -match '^(\d{4})\.(\d+)\.(\d+)') { $target  = [int]$Matches[1]*10000 + [int]$Matches[2]*100 + [int]$Matches[3] }

        $why = @()
        if ($null -ne $reached -and $null -ne $target -and $reached -lt $target) {
            $why += "reached $($m.reached_ingame_date) of $($m.until_date)"
        }
        if ("$($m.abandoned_reason)".Trim()) { $why += "abandoned: $($m.abandoned_reason)" }
        if ($why.Count) { $short += "$($run.Name): $($why -join ' | ')" }
    }

    $note = "$ended ended run(s)"
    if ($inflight) { $note = "$note, $inflight still in flight" }

    if ($short.Count) {
        Add-Result 'L17' 'a failed run recorded as ok' 'FAIL' ("$($short.Count) of $ended ended run(s) did NOT complete - do not count them in this arm's n:`n    " + ($short -join "`n    "))
    } elseif ($ended -eq 0) {
        Add-Result 'L17' 'a failed run recorded as ok' 'N/A' 'no ended runs in this session yet'
    } else {
        Add-Result 'L17' 'a failed run recorded as ok' 'PASS' "$note, all reached their target date"
    }
}

function Test-LmL28 {
    <#
      L28 - THE LOG MIRROR RE-COPIED THE CURRENT LOG ON A FALSE ROTATION.

      run_observer's Read-Tail took "directory length below my read position" as proof of a rotation.
      Get-Item reads the DIRECTORY entry, which NTFS updates lazily for a file another process holds
      open, while the chunk reader sees the true size through a handle - so for seconds at a time the
      length sits below Pos, the tail reset Pos to 0 and re-copied the whole current file on EVERY
      250 ms poll. Run 4 of 20260903_173810_canon4-je-n5 appended one 946-line chunk 27 times in eight
      seconds; canon-n7 run001 sixteen times. V3TB telemetry lines were saved by the Seen2 de-dupe;
      every other line - the research journal's PMR_JE completions, the game's own event lines, the
      error mirror's lines - was multiplied. A raw line count off the mirror then over-reads: F101's
      canon-n7 run001 figure (12,004 lines) is 5,232 unique completions.

      Nothing fails: the run completes, the TSVs are right (V3TB de-duped), the summaries are right.
      Only a reader that COUNTS non-telemetry lines is wrong, and it is wrong silently.

      The observer is fixed (an unchanged first-line signature means a stale length, not a rotation; and since 2026-10-21
      the length is read through a handle, an unreadable signature waits, and a signature taken from a short file is
      compared as a prefix).
      This entry is the ARTIFACT-side check: every false rotation left a seam line reading
      `recovered 0 chars from []` and re-read the current file from offset 0, so the lines after such a seam
      repeat the lines that began that file's reading (THE TEST below, 2026-10-21; a bare zero-recovery seam
      is not enough — a real rotation leaves one too). FAIL = at least one such re-read in any run; count
      PMR_JE and event lines from such a mirror only after de-duplicating (tools/testbed/ledger/je_tally.mjs does).
    #>
    if (-not $Session) { Add-Result 'L28' 'log mirror re-copied on a false rotation' 'N/A' 'no -Session given (this entry is post-run)'; return }
    if (-not (Test-Path $Session)) { Add-Result 'L28' 'log mirror re-copied on a false rotation' 'FAIL' "no such session: $Session"; return }
    $hits = @(); $checked = 0
    # The scan runs in node (as L26's does): the mirrors are 100k–700k lines.
    # THE TEST (2026-10-21): a false rotation re-reads the CURRENT file from offset 0, so the 30 lines after its zero-recovery
    # seam repeat, timestamps and all, the 30 lines that began that file's reading — the mirror's start or the lines after an
    # earlier seam. A real rotation starts a NEW file at a later moment, so its first lines carry later stamps.
    # ⚠ The previous test looked for the 30 lines ANYWHERE since the previous seam, and FIRED ON FLOODS OF IDENTICAL LINES:
    #   wm99-n4 run 1 (lawgroup_navy_model, 705k lines) and vanilla-now-n8 run 2 (the spline spam, period 3) read 5 and 2
    #   "false rotations" that were real rotations followed by more spam. Checked against both known re-copies: canon4-je-n5
    #   run 4's debug mirror reads 26, canon-n7 run001's 14, as before; a sweep of every mirror since 2026-08 is in BUGS_AND_FIXES.
    $js = @'
const fs=require('fs');
const L=fs.readFileSync(process.argv[2],'utf8').split(/\r?\n/);   // [0]=node [1]=this script [2]=mirror
const RUN=30; const isSeam=l=>l.startsWith('--- harness: source log rotated');
const head=(from)=>{ const out=[]; for(let j=from;j<L.length&&out.length<RUN;j++){ if(isSeam(L[j])) break; if(L[j].length) out.push(L[j]); } return out.length===RUN ? out.join('\n') : null; };
const starts=new Set(); const h0=head(0); if(h0) starts.add(h0);
let hits=0;
for(let i=0;i<L.length;i++){ if(!isSeam(L[i])) continue; const h=head(i+1); if(!h) continue;
  if(L[i].includes('recovered 0 chars from []') && starts.has(h)) hits++;
  starts.add(h); }
console.log(hits);
'@
    $tmp = Join-Path $env:TEMP ("lm28_" + [guid]::NewGuid().ToString('N') + '.js')
    Set-Content -LiteralPath $tmp -Value $js -Encoding utf8
    try {
        foreach ($run in @(Get-ChildItem $Session -Directory)) {
            foreach ($name in @('debug.log', 'error.log', 'dedicated_server.log')) {
                $mirror = Join-Path $run.FullName ("logs_live\" + $name)
                if (-not (Test-Path $mirror)) { continue }
                $checked++
                $n = 0
                $out = & node $tmp $mirror 2>$null
                if ($LASTEXITCODE -ne 0) { $hits += ("{0}/{1}: detector could not read the mirror" -f $run.Name, $name); continue }
                $n = [int]("$out".Trim())
                if ($n -gt 0) { $hits += ("{0}/{1}: {2} false rotation(s)" -f $run.Name, $name, $n) }
            }
        }
    } finally { Remove-Item -LiteralPath $tmp -Force -ErrorAction SilentlyContinue }
    if ($checked -eq 0) { Add-Result 'L28' 'log mirror re-copied on a false rotation' 'N/A' 'no logs_live mirrors in this session'; return }
    if ($hits.Count) {
        Add-Result 'L28' 'log mirror re-copied on a false rotation' 'FAIL' ("mirror chunks DUPLICATED - de-duplicate before counting lines: " + ($hits -join ' | '))
    } else {
        Add-Result 'L28' 'log mirror re-copied on a false rotation' 'PASS' ("no re-copied chunk after any seam in $checked mirror(s)")
    }
}

function Test-LmL32 {
    <#
      L32 - A CTD DURING THE AUTOSAVE WRITE LEAVES THE CONTINUE POINTER AIMED AT A SAVE THAT DOES NOT EXIST.

      The engine resumes by loading the save whose TITLE continue_game.json names (probed 2026-09-14, probe_resume.ps1), not
      the newest file; a crash that lands during the autosave write leaves that title pointing at a file that never completed,
      and EVERY resume then logs `Could not load save game [<title>]. Going to main menu.` and begins a fresh 1836 game. Run 2 of
      20260914_173832_canon-c19-in12-n2 lost a whole campaign that way while the intact 1857/1856 saves sat beside it. Nothing
      fails on our side: the observer's log reads like a corrupt save set. The observer's deterministic feeder (one quarantined
      original per attempt, copied under the pointer's title) is the fix; this entry is the ARTIFACT-side check.
      FAIL = a run whose debug.log mirror carries the engine's line and whose run.log shows no `resume feed` for it (the old
      ladder, or the feeder not running); WARN = the line is present but the feeder fed a member after it (handled); PASS = no
      such line in any run.
    #>
    if (-not $Session) { Add-Result 'L32' 'a resume that could not load the continue pointer''s target' 'N/A' 'no -Session given (this entry is post-run)'; return }
    if (-not (Test-Path $Session)) { Add-Result 'L32' 'a resume that could not load the continue pointer''s target' 'FAIL' "no such session: $Session"; return }
    $fails = @(); $warns = @(); $runs = 0
    foreach ($r in (Get-ChildItem $Session -Directory | Where-Object { $_.Name -match '^run\d+_' })) {
        $runs++
        $dbg = Join-Path $r.FullName 'logs_live\debug.log'
        if (-not (Test-Path $dbg)) { continue }
        $n = @(Select-String -LiteralPath $dbg -Pattern 'Could not load save game \[' -SimpleMatch:$false).Count
        if ($n -eq 0) { continue }
        $runLog = Join-Path $r.FullName 'run.log'
        $fed = 0
        if (Test-Path $runLog) { $fed = @(Select-String -LiteralPath $runLog -Pattern 'resume feed \d+/\d+').Count }
        if ($fed -gt 0) { $warns += "$($r.Name): $n 'could not load' line(s), $fed feed(s) by the feeder" }
        else { $fails += "$($r.Name): $n 'could not load save game' line(s) and no resume feed - the pointer's target was missing and nothing restored it" }
    }
    if ($fails.Count) { Add-Result 'L32' 'a resume that could not load the continue pointer''s target' 'FAIL' ($fails -join '; ') }
    elseif ($warns.Count) { Add-Result 'L32' 'a resume that could not load the continue pointer''s target' 'WARN' ($warns -join '; ') }
    else { Add-Result 'L32' 'a resume that could not load the continue pointer''s target' 'PASS' "$runs run folder(s), no 'Could not load save game' line in any debug.log mirror" }
}

function Test-LmL34 {
    <#
      L34 - A RUN RECORDED COMPLETE IN MINUTES: A CRASH BEFORE THE FIRST AUTOSAVE, RESTARTED THROUGH -continuelastsave, LOADED
      THE PREVIOUS RUN'S ENDPOINT (found 2026-09-17, run 2 of 20260917_132449_canon-c19-in12-confirm-n2).

      The observer's early-death path ('died before any autosave existed ... restarting from the beginning') let the next attempt
      launch with -continuelastsave, which loads the newest save ON THE MACHINE - run 1's 1936.1.1 autosave, still in the game's
      save folder. The engine landed at the target date, the observer read 'reached 1936.1.1', the run self-quit after 169 s and
      meta.json recorded a complete run with ONE summary. L17 passes it (reached == until), L26 cannot see it (no backward date
      jump in a one-entry series), lib_runs counted it the moment its meta.json was readable.

      DETECTOR: for every ENDED run whose reached_ingame_date equals its until_date over a span of five years or more, require
      more than two save summaries - a century run carries >= 15 at five_year cadence and ~100 at yearly; a foreign landing carries
      one or two. GENERATOR FIX: the early-death restart launches a FRESH 1836 game ($freshRestart in run_observer.ps1).
      N/A without -Session, like L12 / L17 / L26.
    #>
    $T = 'a run completed in minutes - a resume loaded a foreign save at the target'
    if (-not $Session) { Add-Result 'L34' $T 'N/A' 'no -Session given (this entry is post-run)'; return }
    if (-not (Test-Path $Session)) { Add-Result 'L34' $T 'FAIL' "no such session: $Session"; return }
    $bad = @(); $checked = 0
    foreach ($run in @(Get-ChildItem $Session -Directory)) {
        $meta = Join-Path $run.FullName 'meta.json'; if (-not (Test-Path $meta)) { continue }
        $m = $null; try { $m = Get-Content $meta -Raw -Encoding UTF8 | ConvertFrom-Json } catch { }
        if (-not $m -or -not $m.ended) { continue }
        $checked++
        if ("$($m.reached_ingame_date)" -ne "$($m.until_date)") { continue }
        $untilYear = 0; if ("$($m.until_date)" -match '^(\d{4})\.') { $untilYear = [int]$Matches[1] }
        if (($untilYear - 1836) -lt 5) { continue }
        $sdir = Join-Path $run.FullName 'save_summaries'; $n = 0
        if (Test-Path $sdir) { $n = @(Get-ChildItem $sdir -File -Filter '*.json.gz' | Where-Object { $_.Name -notlike '*.partial.*' }).Count }
        if ($n -le 2) { $bad += "$($run.Name): reached $($m.reached_ingame_date) in $([math]::Round([double]$m.wall_seconds)) s with $n summary(ies)" }
    }
    if ($bad.Count) { Add-Result 'L34' $T 'FAIL' ("$($bad.Count) run(s) 'reached' their target with no campaign behind them - a resume loaded a FOREIGN save at the target; do not count them: " + ($bad -join '; ')) }
    elseif ($checked -eq 0) { Add-Result 'L34' $T 'N/A' 'no ended runs in this session yet' }
    else { Add-Result 'L34' $T 'PASS' "$checked ended run(s), every completed one has a campaign behind it" }
}

function Test-LmL42 {
    <#
      L42 - A RUN LOST TO THE OBSERVER'S OWN LANDING GUARD AFTER AN EARLY-DEATH FRESH RESTART (found 2026-10-26, run 20 of
      20261023_161802_alt-vanilla-canon-rest20).

      A game that dies before its first autosave is restarted as a FRESH 1836 game (the L34 fix), and that path clears the last
      tick, so the attempt's tick-at-start was empty. When the same attempt later crashed in an ordinary way (1872.5.18), the
      post-attempt landing guard compared its landing against that empty date, read it as AHEAD, and abandoned the run as a
      foreign save - 'resume landed at 1836.1.1, AHEAD of  - foreign save' (note the empty date). Nothing was foreign: the run
      simply should have opened a resume process. L17 excludes the run (reached < until), so n shrinks quietly, and the reason
      recorded ('resume loaded a save ahead of the run') names the wrong cause.

      DETECTOR: any run.log carrying an 'AHEAD of' landing verdict whose expected date is EMPTY. A real foreign-save abandonment
      always names the date it expected. GENERATOR FIX: run_observer.ps1 marks a fresh-restart attempt ($attemptFresh) and the
      landing guard skips it (commit 9359eb4). Proven on the run that found it. N/A without -Session.
    #>
    $T = 'a run abandoned as a foreign save after an early-death fresh restart (empty expected date)'
    if (-not $Session) { Add-Result 'L42' $T 'N/A' 'no -Session given (this entry is post-run)'; return }
    if (-not (Test-Path $Session)) { Add-Result 'L42' $T 'FAIL' "no such session: $Session"; return }
    $bad = @(); $checked = 0
    foreach ($run in @(Get-ChildItem $Session -Directory)) {
        $log = Join-Path $run.FullName 'run.log'; if (-not (Test-Path $log)) { continue }
        $checked++
        $hit = @(Select-String -Path $log -Pattern 'AHEAD of[ ]+-[ ]+foreign save' -ErrorAction SilentlyContinue)
        if ($hit.Count) { $bad += "$($run.Name): $($hit[0].Line.Trim())" }
    }
    if ($bad.Count) { Add-Result 'L42' $T 'FAIL' ("$($bad.Count) run(s) lost to the observer's landing guard, not to a foreign save - the run is excluded (L17) and owes a replacement: " + ($bad -join '; ')) }
    elseif ($checked -eq 0) { Add-Result 'L42' $T 'N/A' 'no run logs in this session yet' }
    else { Add-Result 'L42' $T 'PASS' "$checked run log(s), no landing verdict against an empty date" }
}

function Test-LmL29 {
    <#
      L29, THE READER SIDE (2026-10-01, 20261001_215119_e1a-lift-probe-10y) - A SESSION LOG THAT LOST ITS LINES TO A READER
      HOLDING THE FILE OPEN.

      The 2026-09-07 fix makes every harness log writer retry eight times and then keep the console line only. That outlasts a
      reader that opens, reads and closes (grep, tail -1, Select-String). It does NOT outlast a reader that KEEPS the file open:
      an agent Monitor running `tail -n 0 -F session.log` dropped every scheduler line from 22:05 to 22:30 (run 1's end, run 2's
      start/build/end, run 3's start), and the Monitor's expiry did not kill the tail - it sat on as an orphan until killed by
      hand. Left alone it would have swallowed SCHEDULE DONE, the marker wait_for_session.ps1 waits for.

      DETECTOR: every run folder that has a meta.json must have its '=== run N/M:' line in session.log (the scheduler writes it
      at the start of every run; the format is the same in every session since 2026-08). WARN, never FAIL: the runs' own
      run.log / meta.json / summaries are intact and are the record - the WARN says the session log is not, and the VERDICT
      should say so. N/A without -Session, like L12 / L17 / L26 / L34.
    #>
    $T = 'session.log lines lost to a reader holding the file open'
    if (-not $Session) { Add-Result 'L29' $T 'N/A' 'no -Session given (this entry is post-run)'; return }
    if (-not (Test-Path $Session)) { Add-Result 'L29' $T 'FAIL' "no such session: $Session"; return }
    $runs = @(Get-ChildItem $Session -Directory | Where-Object { $_.Name -match '^run(\d+)_' -and (Test-Path (Join-Path $_.FullName 'meta.json')) })
    if (-not $runs.Count) { Add-Result 'L29' $T 'N/A' 'no run folder with a meta.json yet'; return }
    $log = Join-Path $Session 'session.log'
    if (-not (Test-Path $log)) { Add-Result 'L29' $T 'WARN' 'no session.log in this session'; return }
    $text = Get-Content $log -Raw -Encoding UTF8
    $missing = @()
    foreach ($r in $runs) {
        $null = $r.Name -match '^run(\d+)_'
        $n = [int]$Matches[1]
        if ($text -notmatch ("=== run {0}/\d+:" -f $n)) { $missing += $r.Name }
    }
    if ($missing.Count) {
        Add-Result 'L29' $T 'WARN' ("session.log has no '=== run N/M' line for $($missing.Count) of $($runs.Count) run folder(s): " + ($missing -join ', ') + " - something held the log open while the scheduler wrote (a tail -F or a Monitor; L29's reader-side addendum). The runs' own run.log / meta.json are the record; say so in the VERDICT")
    }
    else { Add-Result 'L29' $T 'PASS' "$($runs.Count) run folder(s), each with its '=== run N/M' line in session.log" }
}
function Test-LmL26 {
    <#
      L26 - ONE RUN FOLDER HOLDING TWO CAMPAIGNS.

      A crash-resume whose load FAILS starts a fresh 1836 game (verified: MODDING_NOTES). If that
      fresh game then REACHES THE TARGET, run_observer's `if ($reached -or $timedOut) { break }` fires
      BEFORE the resume-landing guard, so the guard is never consulted: meta.json records
      `reached_ingame_date` = the target, `self_quit` = true, `abandoned_reason` = empty. The run looks
      perfect. Its save_summaries hold TWO campaigns, and the wall clock is double.

      Measured on run004 of 20260830_191950_tier4-vanilla-ladder-n4: CTD at 1931.1.13, every resume
      attempt failed to reload a late save, and the run played 1836->1936 a SECOND time. 267 min
      against 135-146 for its siblings; 195 summaries over 100 distinct in-game dates.

      Nothing fails. Readers keyed on the DATE take the later campaign (coherent, by filename order);
      readers that DIFF CONSECUTIVE FILES cross the seam once and diff 1931 against 1837. On that run
      it cost nothing - measured, its below-best share reads 38.14% against a 36.84-38.38% spread
      across its siblings - but that is a property of "levels removed are ignored", not of the reader
      being safe.

      The observer is fixed (the fresh-start abort now fires on the FIRST TICK of a resume, so such an
      attempt can never reach the target). This entry is the ARTIFACT-side check, because a fix in the
      generator is no evidence at all about a session already on disk.

      SWEPT over all 74 sessions holding summaries when this was written: 5 hits, of which 4 are
      already excluded by lib_runs/L17 or are the sub-year shape below. Only this batch counts one.

      DETECTOR: read every provenance.date in filename order and classify each backward jump.
    #>
    if (-not $Session) { Add-Result 'L26' 'two campaigns in one run folder' 'N/A' 'no -Session given (this entry is post-run)'; return }
    if (-not (Test-Path $Session)) { Add-Result 'L26' 'two campaigns in one run folder' 'FAIL' "no such session: $Session"; return }
    $node = Get-Command node -ErrorAction SilentlyContinue
    if (-not $node) { Add-Result 'L26' 'two campaigns in one run folder' 'N/A' 'node not on PATH (the summaries are gzipped JSON)'; return }
    $bad = @(); $soft = @(); $feed = @(); $checked = 0
    foreach ($run in @(Get-ChildItem $Session -Directory)) {
        $dir = Join-Path $run.FullName 'save_summaries'
        if (-not (Test-Path $dir)) { continue }
        $checked++
        # THE FEEDER'S STEP-BACK (2026-10-26, rest20 run 5 of 20261023_161802): a repeat crash within 5 in-game years of the first makes the
        # resume feeder (L32) load the NEXT-OLDER autosave, so the summaries jump back by up to ~6 years inside ONE campaign (1914 -> 1909
        # there). Its run.log says so; such a jump is a WARN of its own, never a second campaign.
        $rl = Join-Path $run.FullName 'run.log'
        $stepBack = (Test-Path $rl) -and [bool](Select-String -Path $rl -Pattern 'feeding the next-older original' -Quiet -ErrorAction SilentlyContinue)
        # Read through node: the summaries are gzipped and PowerShell has no streaming gunzip
        # one-liner. It prints "<years>|<from> -> <to>" per backward jump, nothing when monotone.
        $js = @'
const fs=require('fs'),zlib=require('zlib'),path=require('path');
const dir=process.argv[2];   // [0]=node [1]=this script
const num=d=>{const p=String(d||'').split('.');return p.length<3?0:(+p[0])*10000+(+p[1])*100+(+p[2]);};
let prev=null;
for(const f of fs.readdirSync(dir).filter(x=>x.endsWith('.json.gz')&&!x.includes('.partial.')).sort()){
  let d; try{ d=JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(dir,f)))).provenance.date; }catch{ continue; }
  if(prev && num(d)<num(prev.d)) console.log(((num(prev.d)-num(d))/10000).toFixed(2)+'|'+prev.d+' -> '+d+' ('+f+')');
  prev={d,f};
}
'@
        $tmp = Join-Path $env:TEMP ("lm26_" + [guid]::NewGuid().ToString('N') + '.js')
        Set-Content -LiteralPath $tmp -Value $js -Encoding utf8
        try { $out = & node $tmp $dir 2>$null } finally { Remove-Item -LiteralPath $tmp -Force -ErrorAction SilentlyContinue }
        foreach ($line in @($out | Where-Object { $_ })) {
            # TWO SHAPES, and they are DIFFERENT DEFECTS - reporting them as one would put a doubled
            # century and a filename-ordering wobble under the same headline:
            #   > 2y  - a SECOND CAMPAIGN in the folder. This entry's subject. FAIL.
            #   <= 2y - the ARCHIVER read several slots of the rotation ring in one pass, so
            #           autosave_1.v3 (the OLDER save) sorts AFTER autosave.v3 by filename. ONE
            #           campaign, a few summaries out of order. Small, real, separately caused. WARN.
            $yrs = 0.0; $txt = $line
            if ($line -match '^([0-9.]+)\|(.+)') { $yrs = [double]$Matches[1]; $txt = $Matches[2] }
            $row = "$($run.Name): $txt [$yrs y]"
            if ($yrs -gt 2 -and $stepBack -and $yrs -le 10) { $feed += $row } elseif ($yrs -gt 2) { $bad += $row } else { $soft += $row }
        }
    }
    if ($checked -eq 0) { Add-Result 'L26' 'two campaigns in one run folder' 'N/A' 'no save_summaries in this session'; return }
    if ($bad.Count) {
        Add-Result 'L26' 'two campaigns in one run folder' 'FAIL' ("SECOND CAMPAIGN - backward jump over 2y in " + $bad.Count + " place(s): " + ($bad -join ' | '))
    } elseif ($soft.Count -or $feed.Count) {
        $msg = @()
        if ($soft.Count) { $msg += "one campaign, summaries OUT OF ORDER (archiver read the rotation ring in one pass) in " + $soft.Count + " place(s): " + ($soft -join ' | ') }
        if ($feed.Count) { $msg += "one campaign, the resume feeder STEPPED BACK to an older autosave (its run.log says so) in " + $feed.Count + " place(s) - the replayed years hold two summaries each, read the LAST: " + ($feed -join ' | ') }
        Add-Result 'L26' 'two campaigns in one run folder' 'WARN' ($msg -join ' || ')
    } else {
        Add-Result 'L26' 'two campaigns in one run folder' 'PASS' "$checked run(s), every summary series monotone in game date"
    }
}


function Test-LmL12 {
    <#
      L12 - A SESSION WHOSE SAVES WERE REAPED BUT WHOSE SUMMARIES ARE NOT THERE.

      This is the landmine the savegame instrument creates by existing. Everywhere else in the repo
      "the summary is a CACHE, the raw log is the record" - which is what makes compressing raws safe.
      Reaping autosaves INVERTS it: the summary becomes the record, and a save deleted without a
      readable summary beside it is evidence that no longer exists anywhere. Re-running does not
      recover it - a different seed is a different world.

      And it is silent by construction. The batch completes, session.json says every run finished, the
      markets TSV is full, and the disk is pleasantly empty. Nothing anywhere says that run 4's saves
      went through a reader that crashed on every one of them.

      DETECTOR: for each run folder holding a `saves\` directory, require a `save_summaries\` beside
      it, require it non-empty, READ one and require a save_summary_version, reject leftover
      `.partial` files, report the per-save `.err` files harvest_saves.ps1 leaves on failure, and
      require at least one save still kept (the escape hatch the ruling asks for).
    #>
    if (-not $Session) { Add-Result 'L12' 'saves reaped without summaries' 'N/A' 'no -Session given (this entry is post-run)'; return }
    if (-not (Test-Path $Session)) { Add-Result 'L12' 'saves reaped without summaries' 'FAIL' "no such session: $Session"; return }
    $bad = @(); $seen = 0; $tot = 0
    $inflight = 0
    $noSaves = 0      # runs whose archiver recorded zero saves (a stopped 1836 stub) - nothing to lose
    foreach ($run in @(Get-ChildItem $Session -Directory)) {
        $sv = Join-Path $run.FullName 'saves'
        if (-not (Test-Path $sv)) { continue }
        # ⚠ A RUN STILL PLAYING LEGITIMATELY HAS saves\ AND NO save_summaries\ - the harvest runs after
        # the game exits. Judging it is a false positive, and a detector that cries wolf on every
        # mid-batch check is one people learn to ignore, which is the entire point of the register lost.
        # `ended` in meta.json is the completion signal; no meta.json at all means the run never finished.
        $meta = Join-Path $run.FullName 'meta.json'
        $ended = $false
        if (Test-Path $meta) { try { $ended = [bool](Get-Content $meta -Raw | ConvertFrom-Json).ended } catch { $ended = $false } }
        if (-not $ended) { $inflight++; continue }
        # ⭐ A RUN THAT ARCHIVED NOTHING CANNOT HAVE LOST ANYTHING (2026-09-16). The run-level stop leaves an
        # 1836 stub whose archiver started, saw STOP and exited: saves\ exists (the archiver makes it) and holds
        # no .v3 at all, so "0 summaries" was read as the L12 failure on EVERY stopped configuration since the
        # stop rule shipped (20260915_002935 and 20260916_122445 both). That is a detector crying wolf on a
        # DESIGNED outcome, which is the failure this register exists to prevent.
        # ⚠ NOT loosened to "saves\ is empty ⇒ skip" — empty is ambiguous between "nothing was archived" and
        # "everything was archived and reaped without a summary", and the second is exactly what L12 is for. The
        # discriminator is the ARCHIVER'S OWN RECORD: its last line reads "ARCHIVE DONE - <n> saves in …", so a
        # run whose log says 0 archived nothing and is N/A; a run whose log says 100 is judged as before.
        $alog = Join-Path $sv 'archive.log'
        if ((Test-Path $alog) -and (Select-String -Path $alog -Pattern 'ARCHIVE DONE - 0 saves' -Quiet)) {
            $noSaves++
            continue
        }
        $seen++
        $sm = Join-Path $run.FullName 'save_summaries'
        $kept = @(Get-ChildItem $sv -Filter '*.v3' -ErrorAction SilentlyContinue)
        if (-not (Test-Path $sm)) { $bad += "$($run.Name): saves\ exists but save_summaries\ does not"; continue }
        $sums  = @(Get-ChildItem $sm -Filter '*.json.gz' -ErrorAction SilentlyContinue | Where-Object { $_.Name -notlike '*.partial.json.gz' })
        $errs  = @(Get-ChildItem $sm -Filter '*.err' -ErrorAction SilentlyContinue)
        $parts = @(Get-ChildItem $sm -Filter '*.partial.json.gz' -ErrorAction SilentlyContinue)
        $tot += $sums.Count
        if ($sums.Count -eq 0) { $bad += "$($run.Name): 0 summaries"; continue }
        if ($errs.Count)  { $bad += "$($run.Name): $($errs.Count) save(s) failed to summarise - $((($errs | Select-Object -First 3).Name) -join ', ')" }
        if ($parts.Count) { $bad += "$($run.Name): $($parts.Count) partial summary file(s) left behind" }
        # ⚠ READ one, do not merely count: a directory of zero-byte files counts perfectly well.
        $probe = $sums[0]
        try {
            $ms = [IO.MemoryStream]::new([IO.File]::ReadAllBytes($probe.FullName))
            $gz = [IO.Compression.GZipStream]::new($ms, [IO.Compression.CompressionMode]::Decompress)
            $o  = ([IO.StreamReader]::new($gz)).ReadToEnd() | ConvertFrom-Json
            if (-not $o.save_summary_version) { $bad += "$($run.Name): $($probe.Name) carries no save_summary_version" }
        } catch { $bad += "$($run.Name): $($probe.Name) is unreadable - $($_.Exception.Message)" }
        if ($kept.Count -eq 0) { $bad += "$($run.Name): every save reaped and none kept - the escape hatch is gone" }
    }
    $note = $(if ($inflight) { " ($inflight run(s) still in flight, not judged)" } else { '' })
    if (-not $seen) { Add-Result 'L12' 'saves reaped without summaries' 'N/A' "no FINISHED run in this session archived saves$note"; return }
    if ($bad.Count) { Add-Result 'L12' 'saves reaped without summaries' 'FAIL' (($bad -join "`n") + $note) }
    else { Add-Result 'L12' 'saves reaped without summaries' 'PASS' "$seen finished run(s) with archived saves, $tot readable versioned summaries, an escape-hatch save kept in each$note" }
        if ($noSaves) { Write-Output "        (L12: $noSaves run(s) skipped - the archiver recorded 0 saves, a stopped stub)" }
}

# ============================================================== L20 ====
function Get-TreeSuffix {
    <#
      THE SAME RULE emit_techs.mjs AND emit_research_events.mjs USE, restated once here. Both derive
      their tree file from the CONFIG'S FILENAME:
          const raw = process.env.MOD_CONFIG || process.argv[3] || '';
          const m = basename(raw).match(/^mod_config\.(.+)\.json$/);
          TREE = 'config/tech_tree_options' + (m ? '.'+m[1] : '') + '.json'
      MOD_CONFIG wins over the argument in both, so it wins here too - otherwise a redirected run
      would be checked against the wrong pair, which is the failure mode this whole entry is about.
    #>
    param([string]$ConfigPath)
    $raw = $env:MOD_CONFIG
    if (-not $raw) { $raw = $ConfigPath }
    if (-not $raw) { return '' }
    $bn = Split-Path $raw -Leaf
    if ($bn -match '^mod_config\.(.+)\.json$') { return '.' + $Matches[1] }
    return ''
}
function Test-LmL20 {
    <#
      L20 - an ALTERNATE CONFIG WITHOUT ITS PAIRED tech_tree_options.<sfx>.json cannot be built.

      COST AT DISCOVERY: 6 h 40 min of an overnight window, zero runs (2026-08-18). A full-century
      n=2 batch was launched against a frozen byte copy of the canonical config - itself the right
      call, an L10 mitigation so a second agent session editing config/mod_config.json could not
      change the arm between runs. The freeze had no paired tree, emit_techs.mjs threw ENOENT three
      seconds in, and the scheduler then failed to abort (L21). From outside, an idle machine and a
      silent log look exactly like a healthy long run.

      DETECTOR. With -Config: FAIL when the config about to be built has no paired tree, printing the
      one-line Copy-Item that fixes it. Without -Config: WARN-list every unpaired alternate in
      config/ - that alone would have caught this, because -WhatIf ran preflight -RepoOnly seconds
      before launch and printed PREFLIGHT PASSED.

      WARN: do NOT "fix" the underlying trap by falling back to the canonical tree. That pairs an
      alternate config's BUILDINGS with the canonical config's TECHNOLOGIES - exactly the defect
      BUGS_AND_FIXES 2026-08-12 records, caught one run before it voided an overnight batch. It must
      fail; it must fail loudly and early, naming the missing file and the fix.
    #>
    $cfgDir = Join-Path $Repo 'config'
    if ($Config) {
        $cfgFile = $Config
        if (-not [System.IO.Path]::IsPathRooted($cfgFile)) { $cfgFile = Join-Path $Repo $cfgFile }
        if (-not (Test-Path $cfgFile)) {
            Add-Result 'L20' 'alternate config with no paired tech tree' 'FAIL' "config not found: $cfgFile"
            return
        }
        $sfx  = Get-TreeSuffix -ConfigPath $cfgFile
        # MOD_CONFIG outranks -Config in both emitters, so say which name the suffix came from -
        # a message naming the wrong file is how a redirected run gets 'fixed' in the wrong place.
        $srcName = if ($env:MOD_CONFIG) { (Split-Path $env:MOD_CONFIG -Leaf) + ' (MOD_CONFIG)' } else { Split-Path $cfgFile -Leaf }
        $tree = Join-Path $cfgDir ('tech_tree_options' + $sfx + '.json')
        if (Test-Path $tree) {
            Add-Result 'L20' 'alternate config with no paired tech tree' 'PASS' (
                "$srcName is paired with $(Split-Path $tree -Leaf)")
        } else {
            Add-Result 'L20' 'alternate config with no paired tech tree' 'FAIL' (
                "$srcName has NO paired tree - emit_techs.mjs will throw ENOENT on" + [Environment]::NewLine +
                "  config\tech_tree_options$sfx.json" + [Environment]::NewLine +
                "FIX (one line, from the repo root):" + [Environment]::NewLine +
                "  Copy-Item config\tech_tree_options.json config\tech_tree_options$sfx.json" + [Environment]::NewLine +
                "Do NOT make the emitters fall back to the canonical tree: that ships an alternate config's" + [Environment]::NewLine +
                "BUILDINGS against the canonical config's TECHNOLOGIES (BUGS_AND_FIXES 2026-08-12).")
        }
        return
    }
    # No -Config: survey the repo. Every alternate that cannot be built today is named, so a batch
    # pointed at one is caught before it is launched rather than at its first build.
    $unpaired = @()
    $paired   = 0
    foreach ($f in @(Get-ChildItem $cfgDir -Filter 'mod_config.*.json' -File -ErrorAction SilentlyContinue)) {
        if ($f.Name -notmatch '^mod_config\.(.+)\.json$') { continue }
        $sfx = '.' + $Matches[1]
        if (Test-Path (Join-Path $cfgDir ('tech_tree_options' + $sfx + '.json'))) { $paired++ }
        else { $unpaired += $f.Name }
    }
    if ($unpaired.Count) {
        Add-Result 'L20' 'alternate config with no paired tech tree' 'WARN' (
            "$($unpaired.Count) alternate config(s) CANNOT BE BUILT today (no paired tech_tree_options):" + [Environment]::NewLine +
            "  " + ($unpaired -join ([Environment]::NewLine + "  ")) + [Environment]::NewLine +
            "each needs:  Copy-Item config\tech_tree_options.json config\tech_tree_options.<sfx>.json" + [Environment]::NewLine +
            "(pass -Config <path> to turn this into a FAIL for the one config about to be built)")
    } else {
        Add-Result 'L20' 'alternate config with no paired tech tree' 'PASS' (
            "$paired alternate config(s) checked, all paired")
    }
}
function Test-LmL31 {
    <#
      L31 - A RUNG PLACED OR PRICED BY ITS ORDER IN THE INDUSTRY RATHER THAN BY ITS ERA (found 2026-09-13).

      THE ERA RULE (user-ruled 2026-09-13; BALANCE_FRAMEWORK 10.78): a technology is referred to by its GAME era,
      a rung by its NARRATIVE era (0-3), and the narrative era is a statement about unlock time AND the rung's
      place on the ladder (output x A^era, input value x B^era, the lift on era 0 alone, cost, ai_value, the
      research marks). Nothing fails when it is broken: the build passes, the mod loads, the run completes -
      and automotive's e2 rung carries an 1836 rung's recipe, electrics' only rung sits one era below its
      technology, synthetics runs at a seventh of vanilla's share (FINDINGS F111, every batch to 2026-09-13).

      DETECTOR: tools/lint_tier_eras.mjs on the CONFIG (its paired tree supplies the shipping technology eras)
      - placement within +/-1 era of the technology's, one rung per era, output and value added rising with
      era, and for an A/B book every multiplier a function of the era. With -Config: that config. Without:
      the canon (config/mod_config.json) alone - the frozen measured books of the pre-pass generator
      (canon-4rung, canon4v, canon4-je ...) are records and are expected to fail it.
    #>
    $lint = Join-Path $Repo 'tools\lint_tier_eras.mjs'
    if (-not (Test-Path $lint)) { Add-Result 'L31' 'rung keyed on order, not era' 'FAIL' "detector missing: $lint"; return }
    $cfgFile = if ($Config) { $Config } else { Join-Path $Repo 'config\mod_config.json' }
    if (-not [System.IO.Path]::IsPathRooted($cfgFile)) { $cfgFile = Join-Path $Repo $cfgFile }
    if (-not (Test-Path $cfgFile)) { Add-Result 'L31' 'rung keyed on order, not era' 'FAIL' "config not found: $cfgFile"; return }
    # ⚠ through cmd, never `& node … 2>&1`: under Stop preference PowerShell wraps a native command's stderr line in an
    #   ErrorRecord and THROWS, so a legitimate FAIL read as "(detector error) the check itself threw" on its first proof.
    $out = & cmd /c "node ""$lint"" --config ""$cfgFile"" 2>&1" | Out-String
    if ($LASTEXITCODE -eq 0) {
        Add-Result 'L31' 'rung keyed on order, not era' 'PASS' (($out.Trim() -split "`r?`n")[-1])
    } else {
        Add-Result 'L31' 'rung keyed on order, not era' 'FAIL' ($out.Trim() + [Environment]::NewLine +
            "FIX: regenerate the book from the era-keyed generator (make_tier4_config -> make_tier4_techs -> make_ab_config); never hand-edit a rung's era or recipe.")
    }
}

function Test-LmL33 {
    <#
      L33 - AN EMITTED DEFINE THE ENGINE REJECTS AT LOAD, so the lever silently reverts to VANILLA
      (found 2026-09-15, the first run of canon-c19-in12-eager, and retrospectively in every F121 run).

      Defines are a PARTIAL override and the engine VALIDATES each value as it loads it. A value outside
      the engine's own (undocumented, hardcoded) range is DISCARDED with one line in error.log and the
      key keeps VANILLA's value. Nothing else happens: the build passes every linter, preflight passes,
      the mod loads, the init marker is written, the run completes, and every downstream number is a
      measurement of a configuration nobody authored.

      IT CAN MOVE A LEVER BACKWARDS. The eager-spending set raised
      MONEY_SPENDING_CONSTRUCTION_TOO_LARGE_INVESTMENT_POOL_FACTOR from the canon's 0.9 to 1.0 - the cap
      vanilla's own comment names ("capped at 1"). The validator's range is [0,1) and EXCLUDES 1, so the
      arm ran at vanilla's 0.75: LESS eager than the book it was a one-lever test against, on precisely
      the lever the batch existed to measure. F121 measured three of its four levers.

      AND ONE DEFINE'S VALUE CAN INVALIDATE ANOTHER WE NEVER SET. With the land
      MONEY_SPENDING_CONSTRUCTION_CRITICAL_THRESHOLD at 1.25, the engine rejects vanilla's own
      MONEY_SPENDING_SHIP_CONSTRUCTION_EXCESSIVE_THRESHOLD = 1.05 ("Must be greater than 1.25"), which
      then keeps its vanilla value. Harmless here (naval construction is not measured) but it is the
      general shape: the bound can be a cross-reference to a sibling.

      DETECTOR, two halves - the second is the general one and needs no table:
        (a) STATIC, before a batch (reads the CONFIG, so -RepoOnly gates a launch in two seconds): every
            `ai_defines` value against KNOWN bounds, learned from the engine's own rejection messages.
            The table is small by construction - a bound enters it only when the engine has stated it.
        (b) POST-RUN (needs -Session): every run's logs_live\error.log for defines.cpp's
            "not valid with given value", which catches ANY define, including ones no table knows.
      The five-minute smoke check (tools/testbed/batch_heartbeat.sh) prints the same line as its own
      loud DEFINE REJECTED alarm - the run that found this had it in its error window at minute five
      and it read as ordinary noise.
    #>
    $label = 'a define the engine rejects at load'

    # (a) the static half: known bounds, each one learned from an engine rejection message.
    #     kind 'range' = [lo,hi) inclusive-exclusive as the engine states it; 'gt_key' = must exceed the
    #     CURRENT value of another define (vanilla's, unless we override it too).
    $BOUNDS = @(
        @{ Key = 'MONEY_SPENDING_CONSTRUCTION_TOO_LARGE_INVESTMENT_POOL_FACTOR'; Kind = 'range'; Lo = 0.0; Hi = 1.0
           Msg = 'Must be between 0 (included) and 1 (excluded) - vanilla comments it "capped at 1" and the validator excludes 1; use 0.99' }
        # 2026-12-16 (session 20261216_205233, book 1.2.d9a): 1 rejected at load, vanilla's 0.01 kept; stopped 3 minutes in
        @{ Key = 'PRODUCTION_METHOD_INCREASE_OUTPUT_PENALTY_FACTOR'; Kind = 'range'; Lo = 0.0; Hi = 1.0
           Msg = 'Must be between 0 (included) and 1 (excluded); use 0.99 for (almost) no penalty' }
        @{ Key = 'MONEY_SPENDING_CONSTRUCTION_CRITICAL_THRESHOLD'; Kind = 'gt_sibling'
           Sibling = 'MONEY_SPENDING_SHIP_CONSTRUCTION_EXCESSIVE_THRESHOLD'; SiblingVanilla = 1.05
           Msg = 'raising it above the SHIP excessive threshold makes THAT define invalid, so ship construction silently keeps vanilla' }
        # 2026-10-19 (session 20261019_172655): 0 is rejected ("Must be greater than 0") and the key keeps vanilla's 100k / 500k -
        # the trade-centre gate probe's first gated run was the engine gate + the script gate, not the arm it claimed. Use 1 (= off).
        @{ Key = 'TRADE_CENTER_MINIMUM_GDP_MARKET_CAPITAL'; Kind = 'gt'; Lo = 0.0
           Msg = 'Must be greater than 0 - use 1 to switch the gate off' }
        @{ Key = 'TRADE_CENTER_MINIMUM_GDP_NON_MARKET_CAPITAL'; Kind = 'gt'; Lo = 0.0
           Msg = 'Must be greater than 0 - use 2 (with MARKET_CAPITAL 1) to switch the gate off' }
        # 2026-10-19 (session 20261019_174541): 1 / 1 was rejected too ("Must be greater than 1") - NON_MARKET_CAPITAL must EXCEED
        # MARKET_CAPITAL, so non-capital states (every treaty port among them) kept vanilla's 500k. 'gt_other' = the key itself is
        # rejected unless it exceeds the other define's current value (ours, else vanilla's) - a FAIL, unlike 'gt_sibling'.
        @{ Key = 'TRADE_CENTER_MINIMUM_GDP_NON_MARKET_CAPITAL'; Kind = 'gt_other'
           Other = 'TRADE_CENTER_MINIMUM_GDP_MARKET_CAPITAL'; OtherVanilla = 100000
           Msg = 'the engine rejects a value not greater than MARKET_CAPITAL - use MARKET_CAPITAL 1 / NON_MARKET_CAPITAL 2 to switch the gate off' }
    )
    $cfgFile = if ($Config) { $Config } else { Join-Path $Repo 'config\mod_config.json' }
    if (-not [System.IO.Path]::IsPathRooted($cfgFile)) { $cfgFile = Join-Path $Repo $cfgFile }
    $statFails = @(); $statWarns = @(); $expectedKeys = @()
    if (Test-Path $cfgFile) {
        $cfg = Get-Content $cfgFile -Raw | ConvertFrom-Json
        $ad = $cfg.ai_defines
        if ($ad) {
            foreach ($b in $BOUNDS) {
                $prop = $ad.PSObject.Properties[$b.Key]
                if (-not $prop) { continue }
                $v = [double]$prop.Value
                if ($b.Kind -eq 'range') {
                    if ($v -lt $b.Lo -or $v -ge $b.Hi) {
                        $statFails += "$($b.Key) = $v is outside [$($b.Lo),$($b.Hi)): $($b.Msg)"
                    }
                } elseif ($b.Kind -eq 'gt') {
                    if ($v -le $b.Lo) { $statFails += "$($b.Key) = $v is not greater than $($b.Lo): $($b.Msg)" }
                } elseif ($b.Kind -eq 'gt_other') {
                    $othProp = $ad.PSObject.Properties[$b.Other]
                    $oth = if ($othProp) { [double]$othProp.Value } else { [double]$b.OtherVanilla }
                    if ($v -le $oth) { $statFails += "$($b.Key) = $v is not greater than $($b.Other) = ${oth}: $($b.Msg)" }
                } elseif ($b.Kind -eq 'gt_sibling') {
                    $sibProp = $ad.PSObject.Properties[$b.Sibling]
                    $sib = if ($sibProp) { [double]$sibProp.Value } else { [double]$b.SiblingVanilla }
                    if ($v -ge $sib) {
                        $statWarns += "$($b.Key) = $v >= $($b.Sibling) = ${sib}: $($b.Msg)"
                        # The sibling WILL be rejected at load, and we have decided to accept that. Record it so the
                        # log half agrees with the static half instead of FAILing every run of a book we signed off.
                        $expectedKeys += "NAI::$($b.Sibling)"
                    }
                }
            }
        }
    }

    # (b) the general half: what the engine ACTUALLY rejected, read off the run's own error log.
    $runFails = @(); $runWarns = @()
    if ($Session) {
        $sess = $Session
        if (-not [System.IO.Path]::IsPathRooted($sess)) { $sess = Join-Path $Repo $sess }
        if (Test-Path $sess) {
            foreach ($run in @(Get-ChildItem $sess -Directory)) {
                foreach ($log in @('logs_live\error.log', 'logs\error.log')) {
                    $f = Join-Path $run.FullName $log
                    if (-not (Test-Path $f)) { continue }
                    $hits = @(Select-String -Path $f -Pattern "Define '([^']+)' not valid with given value" -AllMatches |
                              ForEach-Object { $_.Matches } | ForEach-Object { $_.Groups[1].Value } | Sort-Object -Unique)
                    # A rejection the static half PREDICTED and the book accepted is a WARN, not a FAIL - otherwise every
                    # run of an accepted book fails this check forever, and a detector that always fires is not read.
                    $unexpected = @($hits | Where-Object { $expectedKeys -notcontains $_ })
                    $expectedHit = @($hits | Where-Object { $expectedKeys -contains $_ })
                    if ($unexpected.Count) { $runFails += "$($run.Name): $($unexpected -join ', ')" }
                    if ($expectedHit.Count) { $runWarns += "$($run.Name): $($expectedHit -join ', ') (accepted: predicted by the config's own bounds)" }
                    break   # logs_live is the authoritative mirror; do not double-count logs\
                }
                # (c) 2026-10-17, session 20261017_190800: a DEAD define. The engine prints "Define 'X' defined in '<file>' not
                #     specified. Maybe a define macro is missing" — in DEBUG.log, not error.log — for a key it does not read at
                #     all; vanilla 1.13.11's own 00_defines.txt carries 15 such keys (WORLD_MARKET_MONOPOLY_MIN_SHARE among them).
                #     An override of a dead key does nothing, so naming OUR defines file in that line is a FAIL.
                foreach ($log in @('logs_live\debug.log', 'logs\debug.log')) {
                    $f = Join-Path $run.FullName $log
                    if (-not (Test-Path $f)) { continue }
                    $dead = @(Select-String -Path $f -Pattern "Define '([^']+)' defined in 'common/defines/01_pm_rehaul_defines\.txt' not specified" -AllMatches |
                              ForEach-Object { $_.Matches } | ForEach-Object { $_.Groups[1].Value } | Sort-Object -Unique)
                    if ($dead.Count) { $runFails += "$($run.Name): $($dead -join ', ') is a DEAD define (the engine does not read it at all; vanilla's own line gets the same message)" }
                    break
                }
            }
        }
    }

    if ($statFails.Count -or $runFails.Count) {
        $msg = @()
        if ($statFails.Count) { $msg += "config $(Split-Path $cfgFile -Leaf): " + ($statFails -join '; ') }
        if ($runFails.Count)  { $msg += 'REJECTED AT LOAD - ' + ($runFails -join ' | ') }
        $msg += 'FIX: the key keeps VANILLA''s value, so the arm is not the book. Move the value inside the bound and regenerate through make_ab_config (never hand-edit ai_defines), then re-run.'
        Add-Result 'L33' $label 'FAIL' ($msg -join [Environment]::NewLine)
    } elseif ($statWarns.Count -or $runWarns.Count) {
        $w = @()
        if ($statWarns.Count) { $w += ($statWarns -join '; ') + ' - accepted deliberately means the sibling stays vanilla; say so in the verdict' }
        if ($runWarns.Count)  { $w += 'rejected at load AS PREDICTED - ' + ($runWarns -join ' | ') }
        Add-Result 'L33' $label 'WARN' ($w -join [Environment]::NewLine)
    } else {
        $what = if ($Session) { 'no rejected define in this session and none out of bounds in the config' } else { 'no ai_defines value out of a known bound' }
        Add-Result 'L33' $label 'PASS' $what
    }
}

# --------------------------------------------------------------------------- driver ----
# `Artifact` = needs a BUILT mod to read. The rest read the repo and can therefore gate a batch
# BEFORE anything is built, which is the difference between failing in two seconds and failing after
# the first run's build.
function Test-LmL36 {
    <#
      L36 - A TELEMETRY METRIC NAME THAT MATCHES NOTHING, SILENTLY MEASURING NOTHING
      (found 2026-09-20, session 20260920_192007_schedule, both runs).

      tools/telemetry_lib.ps1 selects every telemetry block with `if ($metrics -contains "<name>")`.
      An entry in a schedule's `metrics` list that matches no such test is simply never emitted, and
      NOTHING anywhere says so. The schedule validates, the build passes, the mod loads, the init
      marker is written, every dump date fires, `dumps_seen` lists all twelve, `dump_complete` is
      true, the run reaches 1936 and self-quits - and the TSV is a header with no rows.

      MEASURED: that session's schedule asked for
          markets, gdp, buildings, pops, construction, research, companies, queues
      of which ONLY `construction` exists. Run 1 played a clean 1836->1936 century and produced
      `goods_rows: 0`, `markets: {}`, `markets_not_found: {}`, a 94-byte markets.tsv, and of its 2,917
      V3TB records 2,891 were CON with not one `G|` goods row. The market block's real name is
      `market_goods_scoped`. ~2h52 of machine time, and the batch's whole purpose (the PI/PP price
      basis) unmeasured.

      ⚠ It is NOT L5. There the spec KEY is dropped between the schedule and the builder; here the key
      arrives intact and its VALUES are nonsense. L5's check cannot see it.
      ⚠ A wrong name is also silently a COMPARABILITY failure: a baseline must instrument the same
      metrics as the arms it is divided into, and that list shared one name of six with theirs.

      DETECTOR: every `metrics` entry in every schedule (defaults, per setup, per run) must appear in
      telemetry_lib.ps1's own `-contains` tests. The valid set is DERIVED from the generator on every
      run, never copied here - a second hardcoded list is exactly what would drift.
    #>
    $lib = Join-Path $PSScriptRoot 'telemetry_lib.ps1'
    if (-not (Test-Path $lib)) { Add-Result 'L36' 'a telemetry metric name that matches nothing' 'WARN' 'telemetry_lib.ps1 missing - metric names not checked'; return }
    $valid = [System.Collections.Generic.HashSet[string]]::new()
    foreach ($m in [regex]::Matches((Get-Content $lib -Raw), '\$metrics\s+-contains\s+[''"]([a-z_0-9]+)[''"]')) {
        [void]$valid.Add($m.Groups[1].Value)
    }
    if ($valid.Count -lt 5) { Add-Result 'L36' 'a telemetry metric name that matches nothing' 'WARN' "only $($valid.Count) metric name(s) derived from telemetry_lib.ps1 - the pattern moved, not checked"; return }
    $dir = Join-Path $PSScriptRoot 'testbed\schedules'
    if (-not (Test-Path $dir)) { Add-Result 'L36' 'a telemetry metric name that matches nothing' 'N/A' 'no schedules directory'; return }
    $bad = @()
    foreach ($f in Get-ChildItem $dir -Filter *.json -File) {
        try { $j = Get-Content $f.FullName -Raw | ConvertFrom-Json } catch { continue }
        $lists = @()
        # ⚠ StrictMode-safe property access, and it is NOT optional: run_schedule.ps1 sets StrictMode and
        # that propagates into this script through '&', where a missing property THROWS instead of
        # yielding $null. The first version used '$j.defaults.metrics' and threw '(detector error)' for
        # every schedule without a metrics list - which BLOCKED A LAUNCH: a guardrail inside the
        # guardrail register, exactly the L14/L15 shape. It passed standalone because nothing there
        # sets StrictMode.
        $prop = { param($o, $n) if ($null -eq $o) { return $null }; $pp = $o.PSObject.Properties[$n]; if ($pp) { return $pp.Value }; return $null }
        $dfl = & $prop $j 'defaults'
        $m = & $prop $dfl 'metrics'
        if ($m) { $lists += ,@('defaults', $m) }
        $setups = & $prop $j 'setups'
        if ($setups) { foreach ($sp in $setups.PSObject.Properties) { $sm = & $prop $sp.Value 'metrics'; if ($sm) { $lists += ,@("setup $($sp.Name)", $sm) } } }
        $runs = & $prop $j 'runs'
        if ($runs) { foreach ($r in $runs) { $rm = & $prop $r 'metrics'; if ($rm) { $lists += ,@('a run', $rm) } } }
        foreach ($pair in $lists) {
            foreach ($name in @($pair[1])) {
                if (-not $valid.Contains([string]$name)) { $bad += "$($f.Name) [$($pair[0])]: '$name'" }
            }
        }
    }
    if ($bad.Count) {
        Add-Result 'L36' 'a telemetry metric name that matches nothing' 'FAIL' ("$($bad.Count) metric name(s) match NO block in telemetry_lib.ps1 - they would emit nothing, silently:`n" + ($bad -join "`n") + "`nvalid names: " + (($valid | Sort-Object) -join ', '))
        return
    }
    Add-Result 'L36' 'a telemetry metric name that matches nothing' 'PASS' "every schedule's metrics resolve to a real telemetry block ($($valid.Count) valid names)"
}

function Test-LmL60 {
    <#
      L60 - A TELEMETRY BLOCK THAT CRASHES THE ENGINE (found 2026-11-12, proven 2026-12-18, FINDINGS F351).
      The treasury block's budget-panel lines over every country killed game 1.15 on its firing days (heap corruption caught
      in the allocator); the block is removed (telemetry v18). DETECTOR (repo-side): every name in the library's
      REMOVED_TELEMETRY_METRICS must make New-TelemetryScript THROW, so no schedule can bring a removed block back silently.
      Proven: with the refusal taken out of telemetry_lib.ps1 the check fails.
    #>
    $T = 'a telemetry block that crashes the engine comes back'
    . (Join-Path $PSScriptRoot 'telemetry_lib.ps1')
    $removed = @(Get-RemovedTelemetryMetrics)
    if (-not $removed.Count) { Add-Result 'L60' $T 'FAIL' 'REMOVED_TELEMETRY_METRICS is empty - the treasury block is listed there (F351)'; return }
    $bad = @()
    foreach ($m in $removed) {
        $spec = [ordered]@{ dump_dates = @('1840.1.1'); tags = @('GBR'); metrics = @('market_goods', $m); origin_goods = @(); breakdown_dates = @();
                            breakdown_tags = @(); wide_dates = @(); wide_tags = @(); wage_pop_endpoints = 'both' }
        $threw = $false
        try { $null = New-TelemetryScript -Spec $spec -Token 'L60' -BuildStamp 'L60' } catch { $threw = $true }
        if (-not $threw) { $bad += $m }
    }
    if ($bad.Count) { Add-Result 'L60' $T 'FAIL' "the generator emits removed metric(s) $($bad -join ', ') instead of refusing them - put the throw back at the top of New-TelemetryScript (FINDINGS F351)"; return }
    Add-Result 'L60' $T 'PASS' "the generator refuses every removed metric ($($removed -join ', '))"
}

function Test-LmL52 {
    <#
      L52 - A SAVE FIELD A GAME UPDATE RE-TOKENISED, READ AS NOTHING (found 2026-11-12, F270; detector built 2026-12-18).

      Game 1.15 re-tokenised a travel path's move keys; rakaly's 1.13 token table melts them as slava_token_25775 / __unknown_0xd04,
      and save_state_summary.mjs (to v22) counted moves by `to_node=`: every 1.15 summary read 0 moving formations, without a warning.
      v23 counts a move by structure. DETECTOR, two halves, through tools\testbed\ledger\formation_paths.mjs:
        (a) REPO-SIDE (-RepoOnly too): --selftest feeds a 1.15-shaped moving fleet through the REAL writer and requires 1 moving
            formation, 2 moves and the path's length. Proven: the v22 writer fails it.
        (b) POST-RUN (-Session): --check fails a run of 20+ summaries in which no sampled summary (every 5th and the newest) holds a
            moving formation. Proven: 20261207_120618 (1.15.3, v22) and 20261109_005943 (1.15.0) fail, 20261030_233342 (1.13.11) passes.
    #>
    $T = 'a save field a game update re-tokenised, read as nothing'
    $tool = Join-Path $Repo 'tools\testbed\ledger\formation_paths.mjs'
    if (-not (Test-Path $tool)) { Add-Result 'L52' $T 'FAIL' "detector missing: $tool"; return }
    $out = & cmd /c "node ""$tool"" --selftest 2>&1" | Out-String
    if ($LASTEXITCODE -ne 0) { Add-Result 'L52' $T 'FAIL' ($out.Trim() + [Environment]::NewLine + 'FIX: count travel-path moves by structure (the v23 formations block of save_state_summary.mjs).'); return }
    $self = ($out.Trim() -split "`r?`n")[-1]
    if (-not $Session) { Add-Result 'L52' $T 'PASS' "$self (post-run half N/A: no -Session)"; return }
    if (-not (Test-Path $Session)) { Add-Result 'L52' $T 'FAIL' "no such session: $Session"; return }
    $out2 = & cmd /c "node ""$tool"" --check ""$Session"" 2>&1" | Out-String
    if ($LASTEXITCODE -ne 0) { Add-Result 'L52' $T 'FAIL' $out2.Trim(); return }
    Add-Result 'L52' $T 'PASS' ((($out2.Trim() -split "`r?`n")[-1]) + " | $self")
}

function Test-LmL38 {
    <#
      L38 - A SAVE SUMMARY THAT KEEPS ONE COUNTRY RECORD PER DEFINITION, silently dropping the others
      (found 2026-09-30, 20260930_181601_craft-merge-30y run001, FINDINGS F186).

      Up to SAVE_SUMMARY_VERSION 11, save_state_summary.mjs keyed `countries` by the DEFINITION tag, so records
      sharing one - a civil war's two sides, a country a revolt left behind for decades, two records that both
      carry is_main_tag - overwrote each other in slot order, and world.gdp / world.population (summed over that
      map) lost the dropped ones. Every summary of every run in the 1932-1936 window of the canon n=6 and the
      vanilla n=16 carries a drop; vanilla seed 5 dropped the main CHINA at 1936, seed 7 read a second 2.4-4.5M
      Prussia as countries.PRU from 1871 to 1936. Nothing failed: harvest verified, L12 passed, the ledger read.
      And the saves are REAPED, so a summary that drops a record is the only record there will ever be.

      DETECTOR, two halves, both through tools\testbed\ledger\summary_drops.mjs:
        (a) REPO-SIDE, every build and every batch gate (-RepoOnly): --selftest feeds a synthetic melt with
            two records on one definition through the REAL writer and requires both entries (AAA and AAA@2),
            world totals over every record and the state keyed to its own owner - so a regression is caught
            BEFORE a batch reaps a single save.
        (b) POST-RUN (-Session): --check requires every v12+ summary sampled (the newest of each run and every
            10th) to hold every record - Sigma countries = world on building levels, population and GDP, and
            every key its tag or tag@<id>. Pre-v12 summaries are counted, not failed: they cannot be repaired.
    #>
    $T = 'a save summary that keeps one country record per definition'
    $tool = Join-Path $Repo 'tools\testbed\ledger\summary_drops.mjs'
    if (-not (Test-Path $tool)) { Add-Result 'L38' $T 'FAIL' "detector missing: $tool"; return }
    # through cmd, never '& node ... 2>&1' (see L31): a native stderr line under Stop preference throws.
    $out = & cmd /c "node ""$tool"" --selftest 2>&1" | Out-String
    if ($LASTEXITCODE -ne 0) { Add-Result 'L38' $T 'FAIL' ($out.Trim() + [Environment]::NewLine + 'FIX: key countries by tag, and tag@<id> for every other record of that definition (the v12 KEY block of save_state_summary.mjs).'); return }
    $self = ($out.Trim() -split "`r?`n")[-1]
    if (-not $Session) { Add-Result 'L38' $T 'PASS' "$self (post-run half N/A: no -Session)"; return }
    if (-not (Test-Path $Session)) { Add-Result 'L38' $T 'FAIL' "no such session: $Session"; return }
    $out2 = & cmd /c "node ""$tool"" --check ""$Session"" 2>&1" | Out-String
    if ($LASTEXITCODE -ne 0) { Add-Result 'L38' $T 'FAIL' $out2.Trim(); return }
    Add-Result 'L38' $T 'PASS' ((($out2.Trim() -split "`r?`n")[-1]) + " | $self")
}

function Test-LmL40 {
    <#
      L40, HALF 2 - VANILLA SCRIPT THAT NAMES A METHOD THE TIER SPLIT MOVED, SEEN IN THE RUN (registered 2026-10-21; this half automated
      2026-10-28). A vanilla trigger naming a moved main or secondary method logs 'Invalid Production Method' and returns false; the canon
      carried 44-46 such lines a run before the tier-reference fix (TIER_REFERENCE_AUDIT.md). Half 1 is the build's scan in
      emit_vanilla_refs.mjs. batch_heartbeat.sh files the is_production_method_active class as noise, so this counts it on its own.

      DETECTOR (post-run): every run's mirrored error.log (logs_live, the run's own window) must hold no 'Invalid Production Method' line;
      it prints the count, the methods and the script locations. Proven: FAIL on 20261013_110054_rs-m10-30y-n3 (44 a run, before the
      fix), PASS on the alternating batch (0 in both arms). N/A without -Session.
    #>
    $T = 'vanilla script that names a method the tier split moved (Invalid Production Method in the run)'
    if (-not $Session) { Add-Result 'L40' $T 'N/A' 'no -Session given (half 2 is post-run; half 1 runs in every build)'; return }
    if (-not (Test-Path $Session)) { Add-Result 'L40' $T 'FAIL' "no such session: $Session"; return }
    $bad = @(); $checked = 0; $declined = @()
    foreach ($run in @(Get-ChildItem $Session -Directory -Filter 'run*')) {
        $el = Join-Path $run.FullName 'logs_live\error.log'; if (-not (Test-Path $el)) { continue }
        # A third-party arm (run_schedule kind: external) carries no file of ours but telemetry: its invalid methods are the other
        # mod's own (PMR 0.4.0 logs ~2,700 at start, its starting buildings naming methods it merged), so the run is declined, by name.
        $bs = Join-Path $run.FullName 'build_state.json'
        if ((Test-Path $bs) -and ((Get-Content $bs -Raw -Encoding UTF8) -match '"arm"\s*:\s*"external\+')) { $declined += $run.Name; continue }
        $checked++
        $hits = @(Select-String -LiteralPath $el -SimpleMatch 'Invalid Production Method' -Context 0, 1 -ErrorAction SilentlyContinue)
        if (-not $hits.Count) { continue }
        $pms  = @($hits | ForEach-Object { if ($_.Line -match "Invalid Production Method '([^']+)'") { $Matches[1] } } | Sort-Object -Unique)
        $locs = @($hits | ForEach-Object { $_.Context.PostContext } | ForEach-Object { if ($_ -match 'Script location:\s*(\S+?)(:\d+)?\s*$') { $Matches[1] } } | Sort-Object -Unique)
        $bad += ("{0}: {1} line(s), methods {2}{3}; in {4}" -f $run.Name, $hits.Count, (($pms | Select-Object -First 6) -join ', '),
                 $(if ($pms.Count -gt 6) { " (+$($pms.Count - 6))" } else { '' }), (($locs | Select-Object -First 4) -join ', '))
    }
    if ($bad.Count) { Add-Result 'L40' $T 'FAIL' ("$($bad.Count) run(s) logged invalid production methods - a vanilla reference the tier split moved (TIER_REFERENCE_AUDIT.md, emit_vanilla_refs.mjs): " + ($bad -join ' | ')) }
    elseif ($checked -eq 0) { Add-Result 'L40' $T 'N/A' ('no mirrored error.log of an arm of ours in this session yet' + $(if ($declined.Count) { "; declined $($declined.Count) third-party run(s): " + ($declined -join ', ') } else { '' })) }
    else { Add-Result 'L40' $T 'PASS' ("$checked run(s), no Invalid Production Method line" + $(if ($declined.Count) { "; declined $($declined.Count) third-party run(s): " + ($declined -join ', ') } else { '' })) }
}

function Test-LmL41 {
    <#
      L41 - A GAME PAUSED BY INPUT LOOKS LIKE A HEALTHY RUN (found 2026-10-23, run 13 of 20261021_224949_alt-vanilla-canon-n16, vanilla).

      The engine's automatic pause toggles carry PlayerID 0 and always resume. 'Pause Toggled! Paused: true, PlayerID: 1' is PLAYER INPUT
      - a click or keypress in the game window. While paused the observer keeps writing the same in-game date every 20 s, so the waiter's
      STALLED never fires (the live half is wait_for_session.ps1's FROZEN, exit 5, since 2026-10-28), and the run's timeout ends it short
      of its target. Even a pause that was lifted corrupts the run's wall clock: play time rebuilt from the tick lines counts the paused
      interval, and a slowdown-episode reader sees a monstrous year.

      DETECTOR (post-run): any run whose mirrored dedicated_server.log carries a player pause; it prints each pause and the next unpause,
      the interval to remove before reading the run's wall clock. Proven on the run that found it. N/A without -Session.
    #>
    $T = 'a game paused by input looks like a healthy run'
    if (-not $Session) { Add-Result 'L41' $T 'N/A' 'no -Session given (this entry is post-run)'; return }
    if (-not (Test-Path $Session)) { Add-Result 'L41' $T 'FAIL' "no such session: $Session"; return }
    $bad = @(); $checked = 0
    foreach ($run in @(Get-ChildItem $Session -Directory -Filter 'run*')) {
        $ds = Join-Path $run.FullName 'logs_live\dedicated_server.log'; if (-not (Test-Path $ds)) { continue }
        $checked++
        $toggles = @(Select-String -LiteralPath $ds -Pattern 'Pause Toggled! Paused: (true|false), PlayerID: (\d+)' -ErrorAction SilentlyContinue)
        for ($i = 0; $i -lt $toggles.Count; $i++) {
            $m = $toggles[$i].Matches[0]
            if ($m.Groups[1].Value -ne 'true' -or $m.Groups[2].Value -eq '0') { continue }
            $from = ($toggles[$i].Line -split '\]')[0].TrimStart('[')
            $next = $toggles | Select-Object -Skip ($i + 1) | Where-Object { $_.Matches[0].Groups[1].Value -eq 'false' } | Select-Object -First 1
            $to = $(if ($next) { ($next.Line -split '\]')[0].TrimStart('[') } else { 'never unpaused' })
            $bad += "$($run.Name): paused by player $from -> $to"
        }
    }
    if ($bad.Count) { Add-Result 'L41' $T 'FAIL' ("$($bad.Count) player pause(s) - remove each interval from the run's wall clock, and check the run reached its target: " + ($bad -join '; ')) }
    elseif ($checked -eq 0) { Add-Result 'L41' $T 'N/A' 'no mirrored dedicated_server.log in this session yet' }
    else { Add-Result 'L41' $T 'PASS' "$checked run(s), no player pause" }
}

function Test-LmL19 {
    <#
      L19 - AN ORPHANED GAME PROCESS MAKES THE NEXT RUN FAIL INSTANTLY, AND NOTHING SAYS SO (found 2026-08-17).

      The game is single-instance: one left running (an orphan of a stopped run, or a game the user is playing) makes every
      run of a batch refuse to start. The observer refuses and names the PID, and since 2026-10-28 it verifies its own kills
      (Stop-GameVerified); this entry says it before a batch spends anything. FAIL under -RepoOnly (the batch gate in
      run_schedule.ps1), WARN in a build (a build is not a run, and the user may be playing). Never kills anything.
      Proven 2026-10-28 with a stand-in process named victoria3.exe.
    #>
    $T = 'a game process left running makes every run of a batch fail at once'
    $running = @(Get-Process victoria3 -ErrorAction SilentlyContinue)
    if (-not $running.Count) { Add-Result 'L19' $T 'PASS' 'no victoria3.exe running'; return }
    $who = ($running | ForEach-Object { "PID $($_.Id) since $(try { $_.StartTime.ToString('yyyy-MM-dd HH:mm') } catch { '?' })" }) -join ', '
    $msg = "victoria3.exe is running ($who) - a run cannot start while it lives; close it (a game you play) or end it (an orphaned run)"
    Add-Result 'L19' $T $(if ($RepoOnly) { 'FAIL' } else { 'WARN' }) $msg
}

function Test-LmL11 {
    <#
      L11 - A NAMED TAG THAT IS NOT THE COUNTRY YOU THINK IT IS (found 2026-08-06: QIN in market_goods_wide's tag list).

      A tag that resolves to no country covers nothing - the telemetry's existence test keeps it quiet, so nothing fails.
      DETECTOR (repo, every build and batch gate): every tag in every schedule's tag lists (any key named 'tags' or ending in
      '_tags', at any depth) must be a country in the game's common/country_definitions (and the mod's, if it has any). A
      schedule that already RAN with a bad tag keeps its record and names the tag in '_l11_known_bad_tags' {tag: why}; those
      are printed, not failed. It cannot catch a tag that is a DIFFERENT country (COL is British Columbia, not Colombia;
      DNK an African minor, not Denmark): name every unobvious tag in a note beside the list.
      Proven 2026-10-28: the three schedules carrying QIN fail it until their record names it.
    #>
    $T = 'a named tag that is no country'
    # @( ) around the whole pipeline: run_schedule.ps1 calls preflight under StrictMode 2.0, where .Count on a lone string throws
    $defDirs = @(@((Join-Path $GameDir 'common\country_definitions'), (Join-Path $Mod 'common\country_definitions')) | Where-Object { Test-Path $_ })
    if (-not $defDirs.Count) { Add-Result 'L11' $T 'WARN' "no country_definitions found under $GameDir - set VIC3_GAME"; return }
    $known = @{}
    foreach ($d in $defDirs) {
        foreach ($f in Get-ChildItem $d -Filter '*.txt' -File) {
            foreach ($m in [regex]::Matches([IO.File]::ReadAllText($f.FullName), '(?m)^\s*([A-Z][A-Z0-9]{2})\s*=\s*\{')) { $known[$m.Groups[1].Value] = $true }
        }
    }
    function Get-TagLists($node, $key, [System.Collections.ArrayList]$acc) {
        if ($null -eq $node) { return }
        if ($node -is [System.Array]) {
            if ($key -and ($key -eq 'tags' -or $key -like '*_tags')) { foreach ($v in $node) { if ($v -is [string]) { [void]$acc.Add($v) } } }
            else { foreach ($v in $node) { Get-TagLists $v $null $acc } }
            return
        }
        if ($node -is [System.Management.Automation.PSCustomObject]) {
            foreach ($p in $node.PSObject.Properties) { if ($p.Name -notlike '_*') { Get-TagLists $p.Value $p.Name $acc } }
        }
    }
    $bad = @(); $excused = @(); $n = 0
    foreach ($f in Get-ChildItem (Join-Path $Repo 'tools\testbed\schedules') -Filter '*.json' -File) {
        try { $j = Get-Content -LiteralPath $f.FullName -Raw | ConvertFrom-Json } catch { continue }   # L36 and the scheduler judge malformed specs
        $acc = New-Object System.Collections.ArrayList
        Get-TagLists $j $null $acc
        $n++
        $ok = @{}; if ($j.PSObject.Properties['_l11_known_bad_tags']) { foreach ($p in $j._l11_known_bad_tags.PSObject.Properties) { $ok[$p.Name] = $true } }
        foreach ($tag in @($acc | Select-Object -Unique)) {   # not $t: PowerShell names are case-blind, and $T is the title
            if ($known.ContainsKey($tag)) { continue }
            if ($ok.ContainsKey($tag)) { $excused += "$($f.Name): $tag" } else { $bad += "$($f.Name): $tag" }
        }
    }
    $note = $(if ($excused.Count) { " (recorded as run with a bad tag: $($excused -join ', '))" } else { '' })
    if ($bad.Count) { Add-Result 'L11' $T 'FAIL' ("$($bad.Count) tag(s) that are no country in the game's country_definitions - a metric on them covers nothing: " + ($bad -join '; ') + $note) }
    else { Add-Result 'L11' $T 'PASS' "$n schedule(s), every tag a country ($($known.Count) defined)$note" }
}

function Test-LmL23 {
    <#
      L23 - A LOG LINE COUNTED RAW WHEN A BURST REPEATS IT (found 2026-09-04, canon-n7 run 1: 12,143 PMR_JE lines, 5,293 distinct).

      A research-entry stage completes once per (stage, technology, country), but the log mirror can repeat a chunk (L28),
      so a reader that counts lines over-counts. The reader half (the mirror half is L28): every .mjs that PARSES PMR_JE lines
      (a regex 'PMR_JE\|' or the string 'PMR_JE|'; emitters excluded) must de-duplicate through a set named 'seen'
      (seen.has + seen.add), the shape every reader uses. It catches a reader with no de-dup set, not one keyed wrongly.
      Proven 2026-10-28: je_distribution.mjs, the one raw counter, fails it until fixed (10,189 raw lines, 10,030 distinct).
    #>
    $T = 'a research-entry log line counted raw when a burst repeats it'
    $files = @(Get-ChildItem (Join-Path $Repo 'tools') -Recurse -Filter '*.mjs' -File |
        Where-Object { $_.FullName -notmatch '\\sessions\\|\\node_modules\\' -and $_.Name -notlike 'emit_*' })
    $readers = @(); $bad = @()
    foreach ($f in $files) {
        $src = [IO.File]::ReadAllText($f.FullName)
        if ($src -notmatch "PMR_JE\\\||'PMR_JE\|'") { continue }
        $readers += $f.Name
        if ($src -notmatch 'seen\.has\(' -or $src -notmatch 'seen\.add\(') { $bad += $f.FullName.Substring($Repo.Length + 1) }
    }
    if ($bad.Count) { Add-Result 'L23' $T 'FAIL' ("$($bad.Count) PMR_JE reader(s) without a de-duplicating 'seen' set - count distinct (stage, tech, country) triples and print the raw count beside them: " + ($bad -join ', ')) }
    else { Add-Result 'L23' $T 'PASS' "$($readers.Count) PMR_JE reader(s), each de-duplicating: $($readers -join ', ')" }
}

function Test-LmL37 {
    <#
      L37 - THE STOP WATCHER GOES BLIND TO THE REGISTER ON A MULTI-SETUP SCHEDULE (found 2026-09-22, 20260922_084038_b-gradient-4x3).

      stop_watch.mjs scored each finished run with 'criteria.mjs --arm <session name>' and no setup; on a schedule with two setups
      lib_runs refuses that by design, and the watcher fell back to the 1936 GDP rule, which catches a runoff by GDP only - a stall and
      a capital-abundance runoff pass it. Repaired 2026-10-28: the setup comes from the finished run's folder name (runNNN_<setup>).

      DETECTOR. Repo half (every build and batch gate): the watcher's criteria call must not pass the bare session name. Session half
      (-Session): 'criteria.mjs failed' or 'criteria.mjs threw' in the session's stop_watch.log - the run was judged on the fallback.
      Proven 2026-10-28: the bare call restored fails the repo half; the 2026-09-22 session fails the session half.
    #>
    $T = 'the stop watcher goes blind to the register on a multi-setup schedule'
    $sw = Join-Path $Repo 'tools\testbed\stop_watch.mjs'
    if (-not (Test-Path $sw)) { Add-Result 'L37' $T 'FAIL' "missing: $sw"; return }
    $src = Get-Content -LiteralPath $sw -Raw
    if ($src -match "'--arm',\s*NAME\s*,") { Add-Result 'L37' $T 'FAIL' "stop_watch.mjs calls criteria.mjs with the bare session name - pass `${NAME}:`${setup} (the run folder's setup), or a multi-setup schedule runs on the GDP fallback"; return }
    if (-not $Session) { Add-Result 'L37' $T 'PASS' 'the watcher passes the run''s setup (the post-run half needs -Session)'; return }
    $log = Join-Path $Session 'stop_watch.log'
    if (-not (Test-Path $log)) { Add-Result 'L37' $T 'PASS' 'the watcher passes the run''s setup; no stop_watch.log in this session (not armed)'; return }
    $hits = @(Select-String -LiteralPath $log -Pattern 'stop_watch: (run\d+_\S+): criteria\.mjs (failed|threw)' | ForEach-Object { $_.Matches[0].Groups[1].Value } | Select-Object -Unique)
    if ($hits.Count) { Add-Result 'L37' $T 'FAIL' ("$($hits.Count) run(s) judged on the 1936 GDP fallback, not the register - read them with criteria.mjs by hand: " + ($hits -join ', ')) }
    else { Add-Result 'L37' $T 'PASS' 'the watcher passes the run''s setup; every run in stop_watch.log was judged by the register' }
}

function Test-LmL43 {
    <#
      L43 - A SAVE SUMMARY READS A COUNTRY'S TREND RING BY POSITION, NOT BY ITS INDEX (found 2026-10-28, the price-band
      probe 20261028_104518, FINDINGS F257, BUGS_AND_FIXES 2026-10-28).

      A country's gdp / prestige / literacy / avgsoltrend is a ring of weekly samples. An old country's ring fills at the
      turn of 1936; after that the CURRENT sample is slot (index - 1) mod n, and the array's last slot is stale. The
      reader took the last slot, so every old country's GDP froze at early January 1936 in any later save (the probe read
      world GDP +6.2% where the saves held +25.5%). A batch that stops at 1936.1.1 never reaches the wrap.

      DETECTOR (repo-side, every build and every batch gate): tools\testbed\ledger\summary_trend_ring.mjs --selftest feeds
      a synthetic melt with one wrapped ring and one unfilled ring through the REAL writer and requires the slot at the
      index. Proven 2026-10-28: with the last-slot read restored it fails (AAA 30, expected 600).
    #>
    $T = 'a save summary reads a trend ring by position, not by its index'
    $tool = Join-Path $Repo 'tools\testbed\ledger\summary_trend_ring.mjs'
    if (-not (Test-Path $tool)) { Add-Result 'L43' $T 'FAIL' "detector missing: $tool"; return }
    # through cmd, never '& node ... 2>&1' (see L31): a native stderr line under Stop preference throws.
    $out = & cmd /c "node ""$tool"" --selftest 2>&1" | Out-String
    if ($LASTEXITCODE -ne 0) { Add-Result 'L43' $T 'FAIL' ($out.Trim() + [Environment]::NewLine + 'FIX: read the trend values at slot (index - 1) mod n (the TREND_KEYS block of save_state_summary.mjs).'); return }
    Add-Result 'L43' $T 'PASS' (($out.Trim() -split "`r?`n")[-1])
}

function Test-LmL44 {
    <#
      L44 - A RUN THAT COMPLETES WHILE ITS SAVE SUMMARIES STOPPED PART-WAY (found 2026-11-08, run 64 of
      20261030_233342_alt-canon48-vanilla16).

      archive_autosaves.ps1 stops for good when the disk falls under its floor ('only N GB free (< 8) - STOPPING before the disk
      fills'). The game plays on: the run reaches its until date, self-quits, and L17 counts it usable, but every autosave after the
      stop is never archived, so the run has no summaries for those years. Run 64 lost 1887-1931 (the archiver stopped at 1887.1.1,
      one second after a crash, and the resumed process's saves were never picked up); its telemetry, mirrored from the logs, is
      whole. Every year-path reader then reads that run as missing (a vanilla n of 15 from 1886), and an end-state reader would read
      nothing at all had the game's own five autosave slots not still held 1932-36.

      DETECTOR: per run with yearly autosaves, the summaries must cover at least 90% of the years from 1836 to the date it reached,
      and saves\archive.log must carry no disk STOPPING line. A gap that has been dealt with is accepted only by a GAP_ACCEPTED.txt in
      the run's save_summaries\ saying what is missing and what was done; it is printed. N/A without -Session.
    #>
    $T = 'a run that completes while its save summaries stopped part-way (archiver stopped on low disk)'
    if (-not $Session) { Add-Result 'L44' $T 'N/A' 'no -Session given (this entry is post-run)'; return }
    if (-not (Test-Path $Session)) { Add-Result 'L44' $T 'FAIL' "no such session: $Session"; return }
    $bad = @(); $accepted = @(); $checked = 0
    foreach ($run in @(Get-ChildItem $Session -Directory | Where-Object { $_.Name -match '^run\d{3}_' })) {
        $metaF = Join-Path $run.FullName 'meta.json'; if (-not (Test-Path $metaF)) { continue }
        $m = Get-Content $metaF -Raw | ConvertFrom-Json
        if ($m.autosave_interval -ne 'yearly' -or -not $m.reached_ingame_date) { continue }
        $checked++
        $endY = [int](($m.reached_ingame_date -split '\.')[0]); $want = $endY - 1836
        $sumDir = Join-Path $run.FullName 'save_summaries'
        $have = @(Get-ChildItem $sumDir -Filter '*.json.gz' -ErrorAction SilentlyContinue | Where-Object { $_.Name -notmatch '\.partial\.' }).Count
        $arch = Join-Path $run.FullName 'saves\archive.log'
        $stop = (Test-Path $arch) -and [bool](Select-String -Path $arch -Pattern 'STOPPING before the disk fills' -Quiet)
        $short = $want -gt 0 -and $have -lt [Math]::Floor(0.9 * $want)
        if (-not ($short -or $stop)) { continue }
        $why = "$($run.Name): $have summaries for $want years$(if ($stop) { ', the archiver stopped on low disk' })"
        $acc = Join-Path $sumDir 'GAP_ACCEPTED.txt'
        if (Test-Path $acc) { $accepted += "$why - accepted: $((Get-Content $acc -Raw).Trim() -replace '\s+', ' ')" } else { $bad += $why }
    }
    $note = if ($accepted.Count) { ' | ACCEPTED: ' + ($accepted -join '; ') } else { '' }
    if ($bad.Count) { Add-Result 'L44' $T 'FAIL' ("$($bad.Count) run(s) completed with their save summaries stopped part-way - the year-path and end-state readers read them as missing: " + ($bad -join '; ') + '. FIX: free disk, melt what the game''s autosave slots still hold (harvest_saves.ps1), then record the gap in <run>\save_summaries\GAP_ACCEPTED.txt' + $note) }
    elseif ($checked -eq 0) { Add-Result 'L44' $T 'N/A' 'no run with yearly autosaves in this session' }
    else { Add-Result 'L44' $T 'PASS' ("$checked run(s) with yearly autosaves, every one summarised over at least 90% of its years or its gap accepted" + $note) }
}

function Test-LmL50 {
    <#
      L50 - A LAUNCH THAT MOUNTED NO DLC (found 2026-11-08, the 1.15 probe 20261108_061520_g115-probe-1856, FINDINGS F266).

      The game's store lookup failed at launch ('Could not find item in store backend.', dlc.cpp, once per DLC): debug.log still
      LISTS every installed DLC, but no DLC folder is mounted, and the game plays an ordinary-looking run with no DLC content -
      every has_dlc_feature check false, every `dlc = ...` event and journal entry dead. The probe's canon run played 1836-1856
      that way beside a vanilla run with every DLC; the release batch's run 1 played 1836-1860.4 that way and resumed WITH DLC.

      DETECTOR: tools\testbed\dlc_mounts.mjs over the session - per launch matched to the run's own attempts, FAIL on any store
      miss or on nothing mounted out of a non-empty list. Declines (printed): no-DLC tests, launches of an earlier run left in the
      ring, a partial mount with no store miss (the mirror's gap, L28/L29). N/A without -Session.
    #>
    $T = 'a launch that mounted no DLC (the store lookup failed)'
    if (-not $Session) { Add-Result 'L50' $T 'N/A' 'no -Session given (this entry is post-run)'; return }
    if (-not (Test-Path $Session)) { Add-Result 'L50' $T 'FAIL' "no such session: $Session"; return }
    $tool = Join-Path $Repo 'tools\testbed\dlc_mounts.mjs'
    if (-not (Test-Path $tool)) { Add-Result 'L50' $T 'FAIL' "detector missing: $tool"; return }
    # through cmd, never '& node ... 2>&1' (see L31): a native stderr line under Stop preference throws.
    $out = & cmd /c "node ""$tool"" ""$Session"" 2>&1" | Out-String
    $code = $LASTEXITCODE
    $lines = @($out.Trim() -split "`r?`n")
    $fails = @($lines | Where-Object { $_ -like 'FAIL *' } | ForEach-Object { $_.Substring(5) })
    if ($code -eq 1) { Add-Result 'L50' $T 'FAIL' ("$($fails.Count) launch(es) played without their DLCs - that span is not the arm it claims to be: " + ($fails -join '; ') + '. FIX: discard the span (a whole run: rerun it); for the future, the smoke check reads dlc_mounts.mjs --live at five minutes and a run without its DLCs is stopped and relaunched.') }
    elseif ($code -ne 0) { Add-Result 'L50' $T 'FAIL' ("(detector error) " + $out.Trim()) }
    else { Add-Result 'L50' $T 'PASS' $lines[-1] }
}

function Test-LmL45 {
    <#
      L45 - A JOURNAL ENTRY IN THE OLD SYNTAX SHIPS DEAD ON A GAME THAT DROPPED IT (found 2026-11-08, game 1.15).

      Game 1.15 replaced a journal entry's complete / on_complete / invalid / on_invalid / fail / on_fail with `outcome` blocks (vanilla keeps
      none of the old keys in any of its 182 files). An entry still written the old way loads with nothing to end it: the mod's research
      entries are the mod's research (§10.95-10.98), so they would never grant a stage, and nothing in the build fails - no linter of ours
      reads journal-entry syntax, and the engine says so only in error.log.

      DETECTOR (version-aware): when the installed game's own journal entries use `outcome` and none of the old keys, every
      common/journal_entries file of the built mod must carry none of them either. On a game that still uses them (1.13) it is N/A.
      FIX: emit_research_events.mjs and emit_dams.mjs write outcomes (2026-11-08, GAME_UPDATE_1_15 U21); the owned vanilla copies follow
      the game they are regenerated from. Proven on 2026-11-08: FAIL on the 1.0 build's mod/ against 1.15, PASS on the 1.15 build, N/A
      against the 1.13.11 snapshot.
      WIDENED (2026-11-08, U27): 1.15 also gives every journal entry an `activation_description` trigger (449 of 449); an entry without one
      works but writes "missing an activation_description trigger!" to error.log once per type at load (461 lines in the first 1.15 probe).
      When every top-level entry of the installed game's journal entries carries one, every top-level entry of the build's must too.
    #>
    $T = 'a journal entry in the old syntax ships dead on a game that dropped it'
    $game = if ($env:VIC3_GAME) { $env:VIC3_GAME } else { 'C:\Program Files (x86)\Steam\steamapps\common\Victoria 3\game' }
    $vdir = Join-Path $game 'common\journal_entries'
    if (-not (Test-Path $vdir)) { Add-Result 'L45' $T 'N/A' "no game journal entries at $vdir"; return }
    $old = '(?m)^\s*(complete|on_complete|invalid|on_invalid|fail|on_fail)\s*='
    $vOld = 0; $vOut = 0
    foreach ($f in Get-ChildItem $vdir -Filter *.txt -File) {
        $txt = [regex]::Replace([System.IO.File]::ReadAllText($f.FullName), '#[^\r\n]*', '')
        $vOld += [regex]::Matches($txt, $old).Count; $vOut += [regex]::Matches($txt, '(?m)^\s*outcome\s*=').Count
    }
    if ($vOld -gt 0 -or $vOut -eq 0) { Add-Result 'L45' $T 'N/A' "the installed game still writes the old keys ($vOld) - nothing to check"; return }
    $mdir = Join-Path $Mod 'common\journal_entries'
    if (-not (Test-Path $mdir)) { Add-Result 'L45' $T 'N/A' "no journal entries in $Mod"; return }
    # the activation trigger: required only when the installed game puts one on every top-level entry
    $top = '(?m)^[^\s#=]+\s*=\s*\{'; $act = '(?m)^\s+activation_description\s*='
    $vTop = 0; $vAct = 0
    foreach ($f in Get-ChildItem $vdir -Filter *.txt -File) {
        $txt = [regex]::Replace([System.IO.File]::ReadAllText($f.FullName), '#[^\r\n]*', '')
        $vTop += [regex]::Matches($txt, $top).Count; $vAct += [regex]::Matches($txt, $act).Count
    }
    $needAct = ($vTop -gt 0 -and $vAct -ge $vTop)
    $bad = @(); $files = 0; $noAct = @()
    foreach ($f in Get-ChildItem $mdir -Filter *.txt -File) {
        $files++
        $txt = [regex]::Replace([System.IO.File]::ReadAllText($f.FullName), '#[^\r\n]*', '')
        $n = [regex]::Matches($txt, $old).Count
        if ($n) { $bad += "$($f.Name) ($n)" }
        if ($needAct) { $mt = [regex]::Matches($txt, $top).Count; $ma = [regex]::Matches($txt, $act).Count; if ($ma -lt $mt) { $noAct += "$($f.Name) ($($mt - $ma) of $mt)" } }
    }
    if ($noAct.Count) { Add-Result 'L45' $T 'FAIL' ("$($noAct.Count) journal-entry file(s) of the build have entries without the activation_description trigger every entry of the installed game carries ($vAct of $vTop): " + ($noAct -join ', ') + '. FIX: write activation_description = { always = yes } in each entry (emit_research_events.mjs, emit_dams.mjs)'); return }
    if ($bad.Count) { Add-Result 'L45' $T 'FAIL' ("$($bad.Count) journal-entry file(s) of the build still use complete / invalid / fail, which the installed game ($vOut outcome blocks, none of the old keys) no longer reads: " + ($bad -join ', ') + '. FIX: write `outcome` blocks (emit_research_events.mjs, emit_dams.mjs); rebuild the owned vanilla copies from the installed game') }
    else { Add-Result 'L45' $T 'PASS' ("$files journal-entry file(s), none in the old syntax (the game uses outcome: $vOut blocks)" + $(if ($needAct) { "; every entry carries activation_description (the game: $vAct of $vTop)" } else { '' })) }
}

function Test-LmL47 {
    <#
      L47 - VANILLA'S JOURNAL-ENTRY-CONDITIONAL AI DESIRE DROPPED ON THE RUNGS (found 2026-11-08, game 1.15, GAME_UPDATE_1_15 U35d / U54).

      Vanilla raises an industry building's ai_value while some journal entries run (game 1.15: the five-year plan +2,500 on thirteen
      industries, the Tsar's Great Reforms on munitions, the art academy's renaissances; Metternich since 1.13). Each rung is its own
      building with ONE tier value, so the build dropped every add, and nothing failed: no linter reads the emitted ai_value, and the
      game simply builds less of what its journal entries ask for. Ruled carried (BALANCE_FRAMEWORK §10.109.2, user 2026-11-08, Q7).

      DETECTOR: `emit_ai_value_adds.mjs --check` on the BUILT mod: every non-craft building of every industry whose vanilla building has
      conditional ai_value adds must carry them exactly once, with vanilla's count of conditional children; no craft may.
      FIX: emit_ai_value_adds.mjs in build.ps1 (after emit_vanilla_refs). Proven 2026-11-08: PASS on the 1.15 candidate's build (36 rung
      buildings), FAIL on the 1.0 build in mod/ (36 missing).
    #>
    $T = "vanilla's journal-entry-conditional AI desire dropped on the rungs"
    $skip = Get-InstrumentArmSkip
    if ($skip) { Add-Result 'L47' $T 'N/A' $skip; return }
    if (-not (Test-Path (Join-Path $Mod 'common\buildings'))) { Add-Result 'L47' $T 'N/A' "no buildings in $Mod"; return }
    $script = Join-Path $PSScriptRoot 'emit_ai_value_adds.mjs'
    if (-not (Test-Path $script)) { Add-Result 'L47' $T 'FAIL' "detector missing: $script"; return }
    $cfgFile = if ($Config) { $Config } else { Join-Path $Repo 'config\mod_config.json' }
    if (-not [System.IO.Path]::IsPathRooted($cfgFile)) { $cfgFile = Join-Path $Repo $cfgFile }
    if (-not (Test-Path $cfgFile)) { Add-Result 'L47' $T 'FAIL' "config not found: $cfgFile"; return }
    # through cmd, never `& node … 2>&1` (an ErrorRecord would throw under Stop preference; see L31)
    $out = & cmd /c "node ""$script"" ""$Mod"" ""$cfgFile"" --check 2>&1" | Out-String
    if ($LASTEXITCODE -eq 0) { Add-Result 'L47' $T 'PASS' (($out.Trim() -split "`r?`n")[-1]) }
    else { Add-Result 'L47' $T 'FAIL' ($out.Trim() + [Environment]::NewLine + 'FIX: emit_ai_value_adds.mjs must run in build.ps1 after emit_vanilla_refs.mjs (BALANCE_FRAMEWORK §10.109.2)') }
}

# L48 and L49 run a node lint on the BUILT mod and the config; one helper keeps their plumbing alike.
function Invoke-ModLint([string]$Id, [string]$Title, [string]$ScriptName, [string]$Fix) {
    $skip = Get-InstrumentArmSkip
    if ($skip) { Add-Result $Id $Title 'N/A' $skip; return }
    if (-not (Test-Path (Join-Path $Mod 'common'))) { Add-Result $Id $Title 'N/A' "no common/ in $Mod"; return }
    $script = Join-Path $PSScriptRoot $ScriptName
    if (-not (Test-Path $script)) { Add-Result $Id $Title 'FAIL' "detector missing: $script"; return }
    $cfgFile = if ($Config) { $Config } else { Join-Path $Repo 'config\mod_config.json' }
    if (-not [System.IO.Path]::IsPathRooted($cfgFile)) { $cfgFile = Join-Path $Repo $cfgFile }
    if (-not (Test-Path $cfgFile)) { Add-Result $Id $Title 'FAIL' "config not found: $cfgFile"; return }
    $out = & cmd /c "node ""$script"" ""$Mod"" ""$cfgFile"" 2>&1" | Out-String
    if ($LASTEXITCODE -eq 0) { Add-Result $Id $Title 'PASS' (($out.Trim() -split "`r?`n")[-1]) }
    else { Add-Result $Id $Title 'FAIL' ($out.Trim() + [Environment]::NewLine + "FIX: $Fix") }
}

function Test-LmL57 {
    <#
      L57 - A RUNG'S METHOD WITHOUT ITS VANILLA METHOD'S NON-GOODS EFFECT (found 2026-11-24, FINDINGS F296).
      A rung's main method is rebuilt from the book's recipe fields, so anything else vanilla's method does is lost unless a field carries it.
      The tiered gold mines of the mod 1.2 books minted nothing from their main methods (vanilla 250 / 500 / 750 / 1000 a level): the mod
      loads, the mines sell their gold, and only the treasury is short. Every 1.2 century to 2026-11-24 played so. Shipyards
      (ship_construction) and the electricity gate were earlier cases of the same class.
      DETECTOR: tools/lint_rung_effects.mjs on the BUILT mod and its book: every non-goods modifier and gate of a rung's vanilla method is on
      the built method, and every one of a scaled line is scaled with its goods. It FAILS for a book that carries _deposits.country_effects;
      a book without it predates the check (records that must still build) and has its defects printed as KNOWN.
    #>
    Invoke-ModLint 'L57' 'a rung''s method without its vanilla method''s non-goods effect' 'lint_rung_effects.mjs' 'carry the effect in the book''s generator (make_deposit_config --country-effects) and emit it in build.ps1'
}

function Test-LmL58 {
    <#
      L58 - A SLOT OF THE BOOK THAT IS NOT ON THE BUILT MAP: ONE EMITTER WRITES VANILLA OVER ANOTHER'S FILE (found 2026-11-24, FINDINGS F298).
      emit_deposit_slots.mjs rewrote map_data/state_regions from vanilla over emit_dams.mjs's dam slots. The group stays capped_by_resources and,
      with no entry, the engine builds dams without a cap: 435-1,559 levels on 181 slots in every mod 1.2 century to 2026-11-24.
      DETECTORS: tools/lint_map_slots.mjs on the BUILT mod and its book (every dam project and deposit rung on the map, every other line
      vanilla's); in build.ps1 also tools/lint_emit_trace.mjs, for any file one emitter writes over another's without reading it.
    #>
    Invoke-ModLint 'L58' 'the built map carries every slot of the book' 'lint_map_slots.mjs' 'the later emitter must edit the copy in this build (emit_deposit_slots.mjs reads it since 2026-11-25), never vanilla''s'
}

function Test-LmL59 {
    <#
      L59 - A GOODS OR EMPLOYMENT LINE OF A METHOD OUTSIDE ITS building_modifiers (found 2026-11-28, BUGS_AND_FIXES 2026-11-28).
      goods_input/output_*_add and building_employment_*_add act only inside a method's building_modifiers; in state_modifiers or
      country_modifiers they load without an error and do nothing. emit_secondaries wrote the engines of 17 factory power lines into
      vanilla's pollution block (state_modifiers.workforce_scaled) in every 1.2 book from m12-first to 1.2.d5 (58eb825a): those methods
      charged neither tools nor engines (a kept 1.2.d4 save, 1921: 373 such buildings, none buying engines).
      DETECTOR: tools/lint_pm_modifier_scope.mjs on the BUILT mod's production methods.
      Proven 2026-11-28: 17 ERRORs and exit 1 on the 1.2.d5 build, 0 on vanilla 1.15.2's 450 methods, 0 on the fixed 1.2.d5.1 build.
    #>
    Invoke-ModLint 'L59' 'a goods or employment line of a method outside its building_modifiers' 'lint_pm_modifier_scope.mjs' 'write the line into the method''s building_modifiers (emit_secondaries toEngines edits only that block since 2026-11-28)'
}

function Test-LmL62 {
    <#
      L62 - A HARNESS FEED THAT OVERWRITES THE PLAYER'S SAVE (found by the user 2026-12-23, BUGS_AND_FIXES 2026-12-23).
      The continuation and crash-resume feeds copied the save to load over "<the continue pointer's title>.v3". After a manual save the
      pointer names the player's file: the 1.2.d17 ownengines probe (2026-12-23 00:31) wrote an observer save over egypt_1859_03_24.v3.
      DETECTOR: (1) lib_save_feed.ps1 run on a throwaway Doc folder whose pointer names a player's save: the player's file must be untouched,
      the feed under pmr_harness_feed.v3, the pointer rewritten to it; an autosave pointer keeps its slot (the resume path); a continuation
      (-OwnTitle) leaves a player's autosave.v3 untouched; the gate refuses a player's name. (2) run_observer.ps1 copies into the save
      folder nowhere but through Invoke-SaveFeed.
      Proven 2026-12-23: FAIL with Invoke-SaveFeed made to keep any pointer title (the old behaviour), PASS on the fix.
    #>
    $T = 'a harness feed that overwrites the player''s save'
    $lib = Join-Path $Repo 'tools\testbed\lib_save_feed.ps1'
    $obs = Join-Path $Repo 'tools\testbed\run_observer.ps1'
    if (-not (Test-Path $lib)) { Add-Result 'L62' $T 'FAIL' "missing $lib"; return }
    $tmp = Join-Path $env:TEMP ("pf_l62_" + [guid]::NewGuid().ToString('N'))
    $bad = @()
    try {
        . $lib
        $doc = Join-Path $tmp 'doc'; $sd = Join-Path $doc 'save games'; $null = New-Item -ItemType Directory -Force $sd
        $src = Join-Path $tmp 'feed_source.v3'; [System.IO.File]::WriteAllText($src, 'HARNESS')
        $player = Join-Path $sd 'egypt_1859_03_24.v3'; [System.IO.File]::WriteAllText($player, 'PLAYER')
        $ptr = Join-Path $doc 'continue_game.json'
        $writePtr = { param($t) [System.IO.File]::WriteAllText($ptr, "{`n`t""title"":`t""$t"",`n`t""desc"":`t""Egypt"",`n`t""date"":`t""2026-12-23 00:22:22"",`n`t""rawGameVersion"":`t""1.15.3""`n}`n") }
        # a: the pointer names the player's save, the resume path (no -OwnTitle) and the continuation path (-OwnTitle)
        foreach ($own in @($false, $true)) {
            & $writePtr 'egypt_1859_03_24'
            $fed = if ($own) { Invoke-SaveFeed -Doc $doc -SaveDir $sd -Source $src -OwnTitle } else { Invoke-SaveFeed -Doc $doc -SaveDir $sd -Source $src }
            if ([System.IO.File]::ReadAllText($player) -ne 'PLAYER') { $bad += "the player's save was overwritten (OwnTitle=$own)"; [System.IO.File]::WriteAllText($player, 'PLAYER') }
            if ($fed -ne 'pmr_harness_feed') { $bad += "fed as '$fed', not pmr_harness_feed (OwnTitle=$own)" }
            $pt = (Get-Content -LiteralPath $ptr -Raw | ConvertFrom-Json).title
            if ($pt -ne 'pmr_harness_feed') { $bad += "the pointer still names '$pt' (OwnTitle=$own)" }
            if (-not (Test-Path (Join-Path $sd 'pmr_harness_feed.v3'))) { $bad += "no pmr_harness_feed.v3 written (OwnTitle=$own)" }
        }
        # b: the engine's own autosave pointer during a run keeps its slot (L32's proven path)
        & $writePtr 'autosave'
        $fed = Invoke-SaveFeed -Doc $doc -SaveDir $sd -Source $src
        if ($fed -ne 'autosave' -or [System.IO.File]::ReadAllText((Join-Path $sd 'autosave.v3')) -ne 'HARNESS') { $bad += "an autosave pointer did not feed autosave.v3 (got '$fed')" }
        # c: a continuation leaves the player's own autosave slot alone
        [System.IO.File]::WriteAllText((Join-Path $sd 'autosave.v3'), 'PLAYER-AUTO'); & $writePtr 'autosave'
        $null = Invoke-SaveFeed -Doc $doc -SaveDir $sd -Source $src -OwnTitle
        if ([System.IO.File]::ReadAllText((Join-Path $sd 'autosave.v3')) -ne 'PLAYER-AUTO') { $bad += "a continuation overwrote the player's autosave.v3" }
        # d: the gate itself
        $refused = $false; try { Assert-HarnessFeedTarget $player } catch { $refused = $true }
        if (-not $refused) { $bad += "Assert-HarnessFeedTarget accepted a player's save name" }
        if ([System.IO.File]::ReadAllText($player) -ne 'PLAYER') { $bad += "the player's save changed" }
    } finally { Remove-Item -LiteralPath $tmp -Recurse -Force -ErrorAction SilentlyContinue }
    # (2) static: the observer copies into the save folder only through the feed
    $src2 = Get-Content -LiteralPath $obs -Raw
    if ($src2 -notmatch 'lib_save_feed\.ps1') { $bad += 'run_observer.ps1 does not dot-source lib_save_feed.ps1' }
    if ($src2 -match 'function\s+Get-PointerTitle') { $bad += 'run_observer.ps1 defines Get-PointerTitle again' }
    $lines = $src2 -split "`r?`n"
    for ($i = 0; $i -lt $lines.Count; $i++) {
        $l = $lines[$i]
        if ($l -match '^\s*#') { continue }
        if ($l -match '(Copy-Item|Move-Item)\b.*-Destination\s+(\$target|\$SaveDir|\(Join-Path\s+\$SaveDir)') { $bad += "run_observer.ps1:$($i + 1) writes into the save folder outside Invoke-SaveFeed" }
    }
    if ($bad.Count) { Add-Result 'L62' $T 'FAIL' (($bad | Select-Object -Unique) -join '; ') }
    else { Add-Result 'L62' $T 'PASS' 'a player''s save is never a feed target; feeds only under autosave slots or pmr_harness_feed.v3' }
}

function Test-LmL61 {
    <#
      L61 - A VANILLA METHOD OUR NUMBERS REMOVED FROM THE GAME (found by the user 2026-12-20, BUGS_AND_FIXES 2026-12-20).
      emit_secondaries leaves a line off a main method under which it would take a good below zero; where that happens beside every main
      method the line has, the method is gone and only a build-log line says so. Elastics: every 1.2 book from m12-first to 1.2.d13.
      DETECTOR: tools/lint_lost_methods.mjs on the BUILT mod against the installed game. Not through Invoke-ModLint, whose PASS shows only the
      last line: an open defect or a method missing beside one main method must be SEEN, so it is a WARN here.
      Proven 2026-12-20: FAIL on the 1.2.d7 build (Elastics, a book not on the known list), WARN on 1.2.d13 (listed), 0 lost on 1.1.3.d1.
    #>
    $T = 'a vanilla production method our numbers removed from the game'
    $skip = Get-InstrumentArmSkip
    if ($skip) { Add-Result 'L61' $T 'N/A' $skip; return }
    if (-not (Test-Path (Join-Path $Mod 'common'))) { Add-Result 'L61' $T 'N/A' "no common/ in $Mod"; return }
    $script = Join-Path $PSScriptRoot 'lint_lost_methods.mjs'
    $cfgFile = if ($Config) { $Config } else { Join-Path $Repo 'config\mod_config.json' }
    if (-not [System.IO.Path]::IsPathRooted($cfgFile)) { $cfgFile = Join-Path $Repo $cfgFile }
    $out = (& cmd /c "node ""$script"" ""$Mod"" ""$cfgFile"" 2>&1" | Out-String).Trim()
    if ($LASTEXITCODE -ne 0) { Add-Result 'L61' $T 'FAIL' ($out + [Environment]::NewLine + 'FIX: change the recipe so the method can run, or bring it to the user; never drop it silently'); return }
    if ($out -match '(?m)^WARN') { Add-Result 'L61' $T 'WARN' $out } else { Add-Result 'L61' $T 'PASS' (($out -split "`r?`n")[-1]) }
}

function Test-LmL51 {
    <#
      L51 - A DATA-SYSTEM FUNCTION THE INSTALLED ENGINE NO LONGER REGISTERS (found 2026-11-12, GAME_UPDATE_1_15_1 V18).
      A loc string's [...] chain calls data functions by name; a name the engine dropped fails only at runtime ("Could not find data system
      function" in error.log), the reading prints empty, and nothing in the build fails. Game 1.15.1 removed Market.GetCountryTradeCapacity
      and the telemetry's TRADE line went empty for three runs before anyone saw it.
      DETECTOR: tools/lint_data_functions.mjs reads the telemetry batches use (every metric but the *_probe ones, whose lines are guesses by
      design), generated as the scheduler generates it, and the built mod's localization and own script, against the identifier strings of the
      installed victoria3.exe (VIC3_GAME's ..\binaries). Repo-side: it gates a batch before anything is built.
      Proven 2026-11-12: FAIL on the v16 telemetry (HEAD before the fix) against the 1.15.1 exe (GetCountryTradeCapacity), PASS on v16 against
      the 1.13.11 exe, PASS on v17 against 1.15.1 (1,254 names); the 1.1.1 build's localization and script pass (13,573 names).
    #>
    $T = 'a data function the installed engine no longer registers'
    $exe = Join-Path (Split-Path $GameDir -Parent) 'binaries\victoria3.exe'
    if (-not (Test-Path $exe)) { Add-Result 'L51' $T 'WARN' "no exe at $exe - set VIC3_GAME"; return }
    . (Join-Path $PSScriptRoot 'telemetry_lib.ps1')
    $libSrc = [System.IO.File]::ReadAllText((Join-Path $PSScriptRoot 'telemetry_lib.ps1'))
    $metrics = @([regex]::Matches($libSrc, '\$metrics -contains "([a-z_]+)"') | ForEach-Object { $_.Groups[1].Value } | Select-Object -Unique | Sort-Object | Where-Object { $_ -notmatch '_probe$' -and (Get-RemovedTelemetryMetrics) -notcontains $_ })
    $spec = [ordered]@{
        dump_dates = @('1840.1.1'); tags = @('GBR', 'FRA'); metrics = $metrics; origin_goods = @('tools', 'steel')
        breakdown_dates = @('1840.1.1'); breakdown_tags = @('GBR'); wide_dates = @('1840.1.1'); wide_tags = @('GBR', 'FRA')
        wage_pop_markets = @{ deep = @('GBR') }; wage_pop_endpoints = 'both'
    }
    $tmp = Join-Path ([System.IO.Path]::GetTempPath()) ("pmr_l51_telemetry_{0}.txt" -f $PID)
    [System.IO.File]::WriteAllText($tmp, (New-TelemetryScript -Spec $spec -Token 'L51' -BuildStamp 'L51'))
    $lint = Join-Path $PSScriptRoot 'lint_data_functions.mjs'
    $modArg = if (Test-Path (Join-Path $Mod 'localization')) { " --mod ""$Mod""" } else { '' }
    $out = & cmd /c "node ""$lint"" --exe ""$exe"" --text ""$tmp""$modArg 2>&1" | Out-String
    $code = $LASTEXITCODE
    Remove-Item $tmp -ErrorAction SilentlyContinue
    if ($code -eq 0) { Add-Result 'L51' $T 'PASS' (($out.Trim() -split "`r?`n")[-1]) }
    else { Add-Result 'L51' $T 'FAIL' ($out.Trim() + [Environment]::NewLine + 'FIX: replace the call with the form the installed game''s own gui/ uses (TESTBED_METRICS; GAME_UPDATE_<version>), bump TELEMETRY_VERSION') }
}

function Test-LmL48 {
    <#
      L48 - A LEVEL COUNT THAT SEES THE CRAFTS (found 2026-11-08, GAME_UPDATE_1_15 Q10/Q11).
      A craft level is a tenth of a factory level's workers and a fiftieth of its cost, so any count of a building group's LEVELS on light industry,
      manufacturing or a variable group counts crafts ten times over and nearly free. The reference scan (L40) reads only building and method keys;
      game 1.15 added three such counts (Q11) and IP4's negotiation promise had one since 1.13 that the 1.0 audit missed (G7) - nothing failed.
      DETECTOR: tools/lint_group_levels.mjs on the BUILT mod (the game's text as the mod ships it): every such count takes the crafts out natively
      (a subtract of the craft group's count in the same block) or is reviewed in its REVIEWED table with its reason and exact count.
      Proven 2026-11-08: FAIL on the canon build made before G7 (the promise's three counts), PASS after.
    #>
    Invoke-ModLint 'L48' 'a level count that sees the crafts' 'lint_group_levels.mjs' 'take the crafts out (the group count minus the craft group''s, emit_vanilla_refs.mjs, BALANCE_FRAMEWORK §10.109.4) or review the count in lint_group_levels.mjs REVIEWED'
}

function Test-LmL49 {
    <#
      L49 - A VANILLA BUILDING FIELD THE TIER SPLIT DROPS (found 2026-11-08, GAME_UPDATE_1_15 Q10; MISSING_BUILDING_CONDITIONS.md proposed it in 1.0).
      The builder writes each rung's block from the config, not from vanilla's block, so a field a patch adds to an industry's vanilla building
      (1.15's conditional ai_value, U54) or changes (a possible, a levels_per_mesh) never reaches the rungs, and nothing fails.
      DETECTOR: tools/lint_building_blocks.mjs on the BUILT mod: every field of each tiered industry's vanilla building reaches every non-craft rung
      with vanilla's content (technology, method groups and cost per rung; ai_value's adds by L47; aliases on the anchor only), or is listed in its
      KNOWN table with a reason. Proven 2026-11-08: FAIL on a rung doctored to drop `possible` and change levels_per_mesh, FAIL on a vanilla
      steel mill doctored to gain `unique = yes`, PASS on the canon build.
    #>
    Invoke-ModLint 'L49' 'a vanilla building field the tier split drops' 'lint_building_blocks.mjs' 'carry the field in build.ps1''s building emitter, or list it in lint_building_blocks.mjs KNOWN and MISSING_BUILDING_CONDITIONS.md with its reason'
}

function Test-LmL53 {
    <#
      L53 - A SHIPPED FILE WITHOUT ITS UTF-8 BOM (found 2026-11-19, the game 1.15.2 smoke test).
      The engine's lexer reads it anyway and logs "should be in utf8-bom encoding" once per load, so nothing fails. Twice a writer read a
      file through a BOM-stripping helper and wrote it back without the mark: emit_secondaries (fixed 2026-09-24) and emit_ai_value_adds
      (mods 1.1.0-1.1.1 shipped 01_industry.txt and 06_urban_center.txt so).
      DETECTOR: tools/lint_bom.mjs on the BUILT mod: every .txt under common/ and events/ and every .yml under localization/ starts with
      EF BB BF, unless vanilla's file at the same path has none either.
      Proven 2026-11-19: FAIL on mod_g1152il and on the 1.1.1 release build (the two files), PASS on the build after the fix.
    #>
    Invoke-ModLint 'L53' 'a shipped file without its UTF-8 BOM' 'lint_bom.mjs' 'make the writer that last wrote the file write the UTF-8 BOM (see lint_bom.mjs)'
}

function Test-LmL56 {
    <#
      L56 - A RESEARCH ENTRY WHOSE SOURCE CANNOT EXIST (found 2026-11-22, FINDINGS F286 section 5 and F287 section 1).
      A research entry counts staffed levels of named buildings, some only on named production methods. When a later change turns such a
      method into a building of its own (the mod 1.2 tiered deposits: the engine pumps, steam trawlers, steam whaling ships), or re-gates a
      rung behind the entry's own technology, the script value still loads and reads 0 for ever: the entry never ticks and nothing fails.
      Five centuries of m12b-first played with the railways and flash-freezing entries dead (the canon: 12.6 and 26.7 stages a run).
      DETECTOR: tools/lint_research_sources.mjs on the BUILT mod and its book: every script value a research bar compares is walked to its
      building terms - the building is defined, it offers at least one counted method, and neither is unlocked by the entry's own
      technology or one that needs it. It FAILS for a book carrying research_events.require_live_sources (make_book12 --tech-pass);
      a book without the key predates the check (the canon, m12b-first, m12c-first: records that must still build) and has its defects
      printed as KNOWN.
      Proven 2026-11-22: --strict FAILS on mod_m12c (railways, flash freezing, navigation, combustion engine's diesel source) and lists
      the canon's one; PASS on mod_m12d.
    #>
    Invoke-ModLint 'L56' 'a research entry whose source cannot exist' 'lint_research_sources.mjs' 're-point the entry at buildings and methods the build defines (research_events.extra_entries / necessity_anchors in the book''s generator), or drop it (exclude_techs)'
}

function Test-LmL54 {
    <#
      L54 - A SHORT RUN MEASURED ON ONE BOOK, THE CENTURY PLAYED ON ANOTHER (user-ruled 2026-11-17, BALANCE_FRAMEWORK 10.118).

      "Everything other than syntax-measuring or performance probes ... must be measured on the exact same books as the full runs",
      "by machinery, that there's no separate 'shorter run book' at all". Nothing fails when the rule is broken: a 1836-1855 run on
      one config and a century on another both build, play and report, and the short run's reading is then quoted for the century's book.
      THE GATE is tools\testbed\lib_same_book.ps1, called by run_schedule.ps1 at plan time: a run on an arm that builds a book of
      ours (kind config or release) that stops before the full span throws unless it is a probe or a checkpoint leg; the full span
      is 1936.1.1 and a schedule's `full_until` cannot move it; a continuation must build its parent's book, and on a third-party
      arm load the parent's copy of that mod.

      DETECTOR (repo-side; it gates every batch and every build). It does NOT walk tools\testbed\schedules - the old schedules hold
      many short config runs, which are records, not plans. It proves the gate EXISTS AND TRIPS:
        1. every fixture schedule of tools\testbed\fixtures\same_book\ through Get-SameBookPlan, the function the scheduler calls:
           each must throw or pass as its _expect says (a throw with the expected text), and there must be at least five of each;
           three must be there by name and refused: short_config_no_flag, short_release_no_flag and full_until_1900 (the way
           round the gate: a schedule that moves the full span);
        2. the headline error names the rule, 10.118 and the three legal forms; a checkpoint leg under -NoSaveHarvest throws;
        3. the continuation comparisons on a synthetic parent: the same book passes, a different config / tree twin / game version /
           arm and a dirty parent each fail, the book failure naming BOTH sha256 values; on a third-party arm the same copy of
           the mod passes and a changed copy or a parent with none on record fails, naming BOTH layout fingerprints;
        4. the layout comparison on a scratch folder: a changed book file fails, a changed telemetry file does not (content basis)
           and does when only the whole-mod fingerprint is on record;
        5. run_schedule.ps1 calls the gate and the continuation check on live lines BEFORE its preflight call and its -WhatIf return,
           and the layout check before the launch; run_observer.ps1 records run_kind, tree_sha256 and content_layout_sha256;
        6. the readers: fixtures\same_book\check_readers.mjs - lib_runs.mjs usableRuns() drops the probe runs of the stub session.
      Proven 2026-11-17 by breaking it on purpose (the entry in TESTBED_LANDMINES.md has the outputs).
    #>
    $T = 'a short run measured on one book and the century played on another (the same-book gate)'
    $lib = Join-Path $Repo 'tools\testbed\lib_same_book.ps1'
    $fx  = Join-Path $Repo 'tools\testbed\fixtures\same_book'
    $sch = Join-Path $Repo 'tools\testbed\run_schedule.ps1'
    $obs = Join-Path $Repo 'tools\testbed\run_observer.ps1'
    foreach ($need in @($lib, $fx, $sch, $obs)) {
        if (-not (Test-Path $need)) { Add-Result 'L54' $T 'FAIL' "missing: $need - the same-book gate is not in place (BALANCE_FRAMEWORK 10.118)"; return }
    }
    . $lib
    $bad = @()

    # ---- 1. the fixture schedules
    $nThrow = 0; $nPass = 0; $headline = ''; $refused = @{}
    foreach ($f in @(Get-ChildItem $fx -Filter '*.json' -File | Sort-Object Name)) {
        $j = $null
        try { $j = Get-Content -LiteralPath $f.FullName -Raw -Encoding UTF8 | ConvertFrom-Json } catch { $bad += "$($f.Name): unreadable JSON"; continue }
        $exp = [string](SbProp $j '_expect' '')
        if (@('throw', 'pass') -notcontains $exp) { $bad += "$($f.Name): no _expect (throw | pass)"; continue }
        $threw = $false; $msg = ''; $kinds = @()
        try { $kinds = @(Get-SameBookPlan -Sched $j | ForEach-Object { [string]$_.run_kind }) } catch { $threw = $true; $msg = "$($_.Exception.Message)" }
        if ($exp -eq 'throw') {
            $wantMsg = [string](SbProp $j '_expect_message' '')
            if (-not $threw) { $bad += "$($f.Name): the gate PASSED a schedule it must refuse (run kinds: $($kinds -join ', '))" }
            elseif ($wantMsg -and -not $msg.Contains($wantMsg)) { $bad += "$($f.Name): threw, but not for its reason - expected '$wantMsg' in: $msg" }
            else { $nThrow++; $refused[$f.BaseName] = $true }
            if ($f.BaseName -eq 'short_config_no_flag') { $headline = $msg }
        } else {
            $wantKinds = @(SbProp $j '_expect_kinds' @())
            if ($threw) { $bad += "$($f.Name): the gate REFUSED a legal schedule: $msg" }
            elseif (($kinds -join '|') -ne ($wantKinds -join '|')) { $bad += "$($f.Name): run kinds '$($kinds -join ', ')', expected '$($wantKinds -join ', ')'" }
            else { $nPass++ }
        }
    }
    if ($nThrow -lt 5 -or $nPass -lt 5) { $bad += "only $nThrow throwing and $nPass passing fixture(s) behaved as expected in $fx - at least five of each are required (a detector over an empty population proves nothing)" }
    # the three refusals the rule cannot do without, by name - deleting one of these fixtures must not leave the walk green
    $mustRefuse = [ordered]@{
        'short_config_no_flag'  = 'a short run on a config arm with no flag'
        'short_release_no_flag' = 'a short run on a release-build arm with no flag (a release build is a book of ours)'
        'full_until_1900'       = 'a schedule that moves the full span (full_until earlier than 1936.1.1): the way round the gate'
    }
    foreach ($name in $mustRefuse.Keys) { if (-not $refused.ContainsKey($name)) { $bad += "fixture $name.json is missing or was not refused for its reason - $($mustRefuse[$name])" } }

    # ---- 2. the headline error says what the ruling requires; a checkpoint leg needs its save kept
    if (-not $headline) { $bad += "fixture short_config_no_flag.json is missing or did not throw - it is the case the rule exists for" }
    else { foreach ($w in @('10.118', 'L54', 'FULL SPAN', 'PROBE', 'CHECKPOINT LEG', 'full_until', 'release')) { if (-not $headline.Contains($w)) { $bad += "the gate's error does not name '$w' (the rule, its section and the three legal forms): $headline" } } }
    $cpFile = Join-Path $fx 'short_config_checkpoint.json'
    if (Test-Path $cpFile) {
        $cp = Get-Content -LiteralPath $cpFile -Raw -Encoding UTF8 | ConvertFrom-Json
        $threw = $false; try { $null = Get-SameBookPlan -Sched $cp -NoSaveHarvest } catch { $threw = $true }
        if (-not $threw) { $bad += "a checkpoint leg under -NoSaveHarvest passed - its save would not be kept" }
    } else { $bad += "fixture short_config_checkpoint.json is missing" }

    # ---- 3. the continuation comparisons, on a synthetic parent (no file, no git)
    $shaA = 'a' * 64; $shaB = 'b' * 64; $shaC = 'c' * 64
    $mk = { param($dirtyField) ('{"deterministic":{"arm":"config","mod_under_test":{"built_from_config":"config/mod_config.parent.json","config_sha256":"' + ('a' * 16) +
            '","built_from_tree":"config/tech_tree_options.parent.json","tree_sha256":"' + ('b' * 16) + '","fingerprint":{"layout_sha256":"x"}},"repo":{"commit":"abc1234",' + $dirtyField + '},"game":{"version":"1.15.1"}}}') | ConvertFrom-Json }
    $parent = & $mk '"dirty":true,"build_paths_dirty":false'
    # a THIRD-PARTY arm's parent: the built mod is the telemetry-only control build, the mod itself is on record in external_mods
    $xA = '1' * 16; $xB = '2' * 16
    $mkx = { param($mods) ('{"deterministic":{"arm":"external+com.someone.mod","mod_under_test":{"fingerprint":{"layout_sha256":"x"}},"external_mods":' + $mods +
            ',"repo":{"commit":"abc1234","dirty":true,"build_paths_dirty":false},"game":{"version":"1.15.1"}}}') | ConvertFrom-Json }
    $xParent = & $mkx ('[{"path":"C:/frozen/their_mod_1.0","fingerprint":{"layout_sha256":"' + $xA + '"}}]')
    $cases = @(
        @{ Name = 'the same book';            Kind = 'config';  Cfg = $shaA; Tree = $shaB; Game = '1.15.1'; X = ''; P = $parent; Want = '' },
        @{ Name = 'a different config';       Kind = 'config';  Cfg = $shaC; Tree = $shaB; Game = '1.15.1'; X = ''; P = $parent; Want = 'BOOK:' },
        @{ Name = 'a different tree twin';    Kind = 'config';  Cfg = $shaA; Tree = $shaC; Game = '1.15.1'; X = ''; P = $parent; Want = 'TREE TWIN:' },
        @{ Name = 'a different game version'; Kind = 'config';  Cfg = $shaA; Tree = $shaB; Game = '1.15.2'; X = ''; P = $parent; Want = 'GAME VERSION:' },
        @{ Name = 'a different arm';          Kind = 'control'; Cfg = '';    Tree = '';    Game = '1.15.1'; X = ''; P = $parent; Want = 'ARM:' },
        @{ Name = 'a parent built dirty';     Kind = 'config';  Cfg = $shaA; Tree = $shaB; Game = '1.15.1'; X = ''; P = (& $mk '"dirty":true,"build_paths_dirty":true'); Want = 'PARENT BUILD:' },
        @{ Name = 'an old parent, dirty';     Kind = 'config';  Cfg = $shaA; Tree = $shaB; Game = '1.15.1'; X = ''; P = (& $mk '"dirty":true'); Want = 'PARENT BUILD:' },
        @{ Name = 'the release build of the same book'; Kind = 'release'; Cfg = $shaA; Tree = $shaB; Game = '1.15.1'; X = ''; P = $parent; Want = '' },
        @{ Name = 'the same third-party mod';             Kind = 'external'; Cfg = ''; Tree = ''; Game = '1.15.1'; X = $xA; P = $xParent; Want = '' },
        @{ Name = 'a changed third-party mod';            Kind = 'external'; Cfg = ''; Tree = ''; Game = '1.15.1'; X = $xB; P = $xParent; Want = 'EXTERNAL MOD:' },
        @{ Name = 'a parent with no third-party mod on record'; Kind = 'external'; Cfg = ''; Tree = ''; Game = '1.15.1'; X = $xA; P = (& $mkx '[]'); Want = 'EXTERNAL MOD:' },
        @{ Name = 'a third-party mod nobody fingerprinted';     Kind = 'external'; Cfg = ''; Tree = ''; Game = '1.15.1'; X = '';  P = $xParent; Want = 'EXTERNAL MOD:' }
    )
    $nCont = 0
    foreach ($c in $cases) {
        # not $t: PowerShell names are case-blind, and $T is the title
        $cmp = Test-SameBookContinuation -ParentState $c.P -SetupKind $c.Kind -ConfigPath 'config\mod_config.mine.json' -ConfigSha $c.Cfg -TreePath 'config\tech_tree_options.mine.json' -TreeSha $c.Tree -GameVersion $c.Game `
                                         -ExternalPath 'C:\frozen\their_mod_copy' -ExternalSha $c.X
        $pr = @($cmp.Problems)
        if (-not $c.Want) { if ($pr.Count) { $bad += "continuation, $($c.Name): refused - $($pr -join ' | ')" } else { $nCont++ } }
        elseif ($pr.Count -ne 1 -or -not $pr[0].StartsWith($c.Want)) { $bad += "continuation, $($c.Name): expected exactly one '$($c.Want)' failure, got $($pr.Count): $($pr -join ' | ')" }
        elseif ($c.Want -eq 'BOOK:' -and -not ($pr[0].Contains('c' * 16) -and $pr[0].Contains('a' * 16))) { $bad += "continuation, a different config: the failure does not name both sha256 values: $($pr[0])" }
        elseif ($c.Name -eq 'a changed third-party mod' -and -not ($pr[0].Contains($xA) -and $pr[0].Contains($xB))) { $bad += "continuation, a changed third-party mod: the failure does not name both layout fingerprints: $($pr[0])" }
        else { $nCont++ }
    }

    # ---- 4. the layout comparison, on a scratch folder
    $nLay = 0
    $tmp = Join-Path ([System.IO.Path]::GetTempPath()) ("pmr_l53_{0}" -f $PID)
    try {
        $onAct = Join-Path $tmp 'common\on_actions'
        $null = New-Item -ItemType Directory -Force -Path $onAct
        [System.IO.File]::WriteAllText((Join-Path $tmp 'common\book.txt'), 'the book')
        [System.IO.File]::WriteAllText((Join-Path $onAct 'zzz_v3tb_telemetry.txt'), 'the instrument')
        $content = Get-SameBookLayoutSha -Dir $tmp -ContentOnly
        $whole   = Get-SameBookLayoutSha -Dir $tmp
        $pNew = ('{"deterministic":{"mod_under_test":{"fingerprint":{"layout_sha256":"' + $whole + '","content_layout_sha256":"' + $content + '"}}}}') | ConvertFrom-Json
        $pOld = ('{"deterministic":{"mod_under_test":{"fingerprint":{"layout_sha256":"' + $whole + '"}}}}') | ConvertFrom-Json
        if ($content -eq $whole -or -not $content) { $bad += "layout: the content fingerprint ($content) does not differ from the whole-mod one ($whole) on a folder that holds a telemetry file" }
        $a = Test-SameBookLayout -ModPath $tmp -ParentState $pNew; $b = Test-SameBookLayout -ModPath $tmp -ParentState $pOld
        if ($a.Ok -and $a.Basis -eq 'content' -and $b.Ok -and $b.Basis -eq 'whole') { $nLay++ } else { $bad += "layout: an unchanged folder does not match its own fingerprints ($($a.Message) / $($b.Message))" }
        [System.IO.File]::WriteAllText((Join-Path $onAct 'zzz_v3tb_telemetry.txt'), 'the instrument, with a longer telemetry spec')
        $a = Test-SameBookLayout -ModPath $tmp -ParentState $pNew; $b = Test-SameBookLayout -ModPath $tmp -ParentState $pOld
        if ($a.Ok) { $nLay++ } else { $bad += "layout: a changed TELEMETRY file failed the content comparison - a continuation with a later until could never pass" }
        if (-not $b.Ok) { $nLay++ } else { $bad += "layout: a changed telemetry file passed the whole-mod comparison" }
        [System.IO.File]::WriteAllText((Join-Path $tmp 'common\book.txt'), 'another book')
        $a = Test-SameBookLayout -ModPath $tmp -ParentState $pNew
        if (-not $a.Ok -and $a.Message.Contains($content)) { $nLay++ } else { $bad += "layout: a changed BOOK file passed the content comparison, or the failure does not name the parent's fingerprint: $($a.Message)" }
    } finally { Remove-Item -LiteralPath $tmp -Recurse -Force -ErrorAction SilentlyContinue }

    # ---- 5. the callers: live lines (not comments), in the right order
    $src = [System.IO.File]::ReadAllText($sch)
    $at = { param($pattern) $m = [regex]::Match($src, $pattern); if ($m.Success) { $m.Index } else { -1 } }
    $iLib  = & $at '(?m)^\s*\.\s*\(Join-Path \$PSScriptRoot ''lib_same_book\.ps1''\)'
    $iGate = & $at '(?m)^\s*\$sbPlan\s*=\s*@\(Get-SameBookPlan -Sched \$sched\b'
    $iCont = & $at '(?m)^\s*\$p\[''same_book''\]\s*=\s*Assert-SameBookContinuation\b'
    $iPre  = & $at '(?m)^\s*&\s*\(Join-Path \(Split-Path \$PSScriptRoot -Parent\) ''preflight\.ps1''\) -RepoOnly -Quiet'
    $iWhat = & $at '(?m)^\s*if \(\$WhatIf\)'
    $iLay  = & $at '(?m)^\s*\$sbLayout\s*=\s*Test-SameBookLayout\b'
    $iRun  = & $at '(?m)^\s*&\s*powershell @obsArgs'
    if ($iLib -lt 0 -or $iGate -lt 0 -or $iCont -lt 0 -or $iLay -lt 0) { $bad += "run_schedule.ps1 does not call the gate on a live line (lib $iLib, Get-SameBookPlan $iGate, Assert-SameBookContinuation $iCont, Test-SameBookLayout $iLay; -1 = not found)" }
    elseif ($iPre -lt 0 -or $iWhat -lt 0 -or $iRun -lt 0) { $bad += "run_schedule.ps1: its preflight call, -WhatIf return or observer launch was not found - this detector needs updating" }
    else {
        if (-not ($iLib -lt $iGate -and $iGate -lt $iPre -and $iGate -lt $iWhat)) { $bad += "run_schedule.ps1: the gate must run before the preflight call and the -WhatIf return" }
        if (-not ($iCont -lt $iPre -and $iCont -lt $iWhat)) { $bad += "run_schedule.ps1: the continuation check must run before the preflight call and the -WhatIf return" }
        if (-not ($iLay -lt $iRun)) { $bad += "run_schedule.ps1: the built mod's layout must be checked before the observer is launched" }
    }
    if ([regex]::Matches($src, '(?m)^\s*-ExternalPath \$xm\.Path -ExternalSha \$xm\.Sha\s*$').Count -lt 2) { $bad += "run_schedule.ps1 does not hand both continuation checks (plan time and before the build) the third-party mod's fingerprint (-ExternalPath / -ExternalSha) - an external-arm continuation would be refused or go unverified" }
    if ($src -notmatch '(?m)^\s*\$obsArgs \+= @\("-RunKind",\$p\.run_kind,"-FullUntil",\$p\.full_until\)') { $bad += "run_schedule.ps1 does not hand the observer -RunKind / -FullUntil - build_state.json would record no run_kind" }
    $osrc = [System.IO.File]::ReadAllText($obs)
    foreach ($pat in @('(?m)^\s*run_kind\s*=\s*\$RunKind', '(?m)^\s*full_until\s*=\s*\$FullUntil', '(?m)^\s*tree_sha256\s*=\s*\(Get-FileSha \$BuildTree\)', 'content_layout_sha256''\]\s*=\s*\$cl', 'build_paths_dirty''\]\s*=\s*\(')) {
        if ($osrc -notmatch $pat) { $bad += "run_observer.ps1 no longer records a same-book field in build_state.json (pattern not found: $pat)" }
    }

    # ---- 6. the readers (through cmd, never `& node ... 2>&1`: see L31)
    $chk = Join-Path $fx 'check_readers.mjs'
    $readers = ''
    if (-not (Test-Path $chk)) { $bad += "missing: $chk" }
    else {
        $out = & cmd /c "node ""$chk"" 2>&1" | Out-String
        if ($LASTEXITCODE -ne 0) { $bad += "readers: " + $out.Trim() } else { $readers = ($out.Trim() -split "`r?`n")[-1] }
        $global:LASTEXITCODE = 0
    }

    if ($bad.Count) {
        Add-Result 'L54' $T 'FAIL' ("THE SAME-BOOK GATE IS BROKEN OR MISSING ($($bad.Count)): " + [Environment]::NewLine + ($bad -join [Environment]::NewLine) + [Environment]::NewLine +
            'FIX: restore tools\testbed\lib_same_book.ps1 and its calls in run_schedule.ps1 (BALANCE_FRAMEWORK 10.118, TESTBED_LANDMINES L54); a rule change needs a ruling first')
    } else {
        Add-Result 'L54' $T 'PASS' "$nThrow fixture(s) refused and $nPass passed as expected; continuation comparisons $nCont of $($cases.Count); layout $nLay of 4; the scheduler gates before preflight and -WhatIf; $readers"
    }
}

function Test-LmL55 {
    <#
      L55 - A LEDGER READER THAT COUNTS THE TIERED DEPOSITS AS MANUFACTURING (found 2026-11-22, FINDINGS F285 section 3).
      The mod 1.2 book carries its nine tiered deposits in the same cfg.industries array as manufacturing; a ledger reader that walks every
      entry for its tier map counts mines, wharves and rigs as tier rungs, and on a vanilla run counts vanilla's mines as tier-0 rungs (a
      deposit's first key is vanilla's building). Nothing failed: the m12b report read 46.0% of new levels below the best tier (26-28.5% on
      manufacturing alone) and 29.0M tier-1 workers in 1935 (6.1M).
      DETECTOR: tools/lint_ledger_industries.mjs walks every script fill_ledger.sh runs, the tools they run by name and the local modules
      they import: each reader of the book's industries takes lib_industries.mjs's manufacturing list or carries an "L55: ALL INDUSTRIES" /
      "L55: REVIEWED" marker with its reason. Repo-side: it gates every batch and build.
      Proven 2026-11-22: FAIL on HEAD 9ff63cef's ledger (14 readers), FAIL on today's ledger with fill_payback.mjs put back (1), PASS after
      the fix (16 readers).
    #>
    $T = 'a ledger reader that counts the tiered deposits as manufacturing'
    $lint = Join-Path $PSScriptRoot 'lint_ledger_industries.mjs'
    if (-not (Test-Path $lint)) { Add-Result 'L55' $T 'FAIL' "missing: $lint"; return }
    $out = & cmd /c "node ""$lint"" 2>&1" | Out-String
    $code = $LASTEXITCODE
    if ($code -eq 0) { Add-Result 'L55' $T 'PASS' (($out.Trim() -split "`r?`n")[-1]) }
    else { Add-Result 'L55' $T 'FAIL' ($out.Trim() + [Environment]::NewLine + 'FIX: take manufacturingList() from tools/testbed/ledger/lib_industries.mjs (and print what it skips), or mark a reader that rightly needs every industry with "L55: ALL INDUSTRIES - <why>"') }
}

$CHECKS = @(
    @{ Id = 'L1'; Artifact = $true;  Fn = { Test-LmL1 } },
    @{ Id = 'L2'; Artifact = $true;  Fn = { Test-LmL2 } },
    @{ Id = 'L4'; Artifact = $true;  Fn = { Test-LmL4 } },
    @{ Id = 'L5'; Artifact = $false; Fn = { Test-LmL5 } },
    @{ Id = 'L6'; Artifact = $true;  Fn = { Test-LmL6 } },
    @{ Id = 'L7'; Artifact = $true;  Fn = { Test-LmL7 } },
    @{ Id = 'L8'; Artifact = $false; Fn = { Test-LmL8 } },
    @{ Id = 'L9'; Artifact = $false; Fn = { Test-LmL9 } },
    # L12 needs a finished SESSION, not a mod - like every post-run entry (L12, L17, L26, L28, L29, L32, L34, L42, and L38's
    # second half) it reports N/A (never FAIL) when no -Session is given, so it costs a build nothing.
    @{ Id = 'L12'; Artifact = $false; Fn = { Test-LmL12 } },
    # L26 is another post-run entry, same N/A-without--Session rule as L12.
    @{ Id = 'L26'; Artifact = $false; Fn = { Test-LmL26 } },
    @{ Id = 'L28'; Artifact = $false; Fn = { Test-LmL28 } },
    @{ Id = 'L32'; Artifact = $false; Fn = { Test-LmL32 } },
    @{ Id = 'L14'; Artifact = $true;  Fn = { Test-LmL14 } },
    @{ Id = 'L15'; Artifact = $true;  Fn = { Test-LmL15 } },
    @{ Id = 'L17'; Artifact = $false; Fn = { Test-LmL17 } },
    @{ Id = 'L34'; Artifact = $false; Fn = { Test-LmL34 } },
    # L42: a run abandoned as a foreign save by the landing guard after an early-death fresh restart (post-run, N/A without -Session)
    @{ Id = 'L42'; Artifact = $false; Fn = { Test-LmL42 } },
    # L41: a player pause in a run's mirrored dedicated_server.log (post-run, N/A without -Session; the live half is the waiter's FROZEN)
    @{ Id = 'L41'; Artifact = $false; Fn = { Test-LmL41 } },
    # L11: every tag a schedule names is a country in the game's country_definitions (repo)
    @{ Id = 'L11'; Artifact = $false; Fn = { Test-LmL11 } },
    # L23: every PMR_JE reader de-duplicates (repo)
    @{ Id = 'L23'; Artifact = $false; Fn = { Test-LmL23 } },
    # L19: a running victoria3.exe (FAIL at the -RepoOnly batch gate, WARN in a build)
    @{ Id = 'L19'; Artifact = $false; Fn = { Test-LmL19 } },
    # L37: the stop watcher passes each run's setup to criteria.mjs (repo), and with -Session no run fell back to the GDP rule
    @{ Id = 'L37'; Artifact = $false; Fn = { Test-LmL37 } },
    # L40 half 2: Invalid Production Method lines in a run's mirrored error.log (post-run, N/A without -Session)
    @{ Id = 'L40'; Artifact = $false; Fn = { Test-LmL40 } },
    # L29's reader side: a session.log that lost its run lines to a reader holding it open (WARN only; post-run)
    @{ Id = 'L29'; Artifact = $false; Fn = { Test-LmL29 } },
    # L20 reads the CONFIG, not the mod, so it gates a batch before anything is built - which is the
    # whole point: the failure it catches costs a whole window when it is found at the first build.
    @{ Id = 'L20'; Artifact = $false; Fn = { Test-LmL20 } },
    # L31 reads the CONFIG and its paired tree (the era rule); -RepoOnly-capable like L20, so a batch is gated before its build
    @{ Id = 'L31'; Artifact = $false; Fn = { Test-LmL31 } },
    @{ Id = 'L22'; Artifact = $true;  Fn = { Test-LmL22 } },
    @{ Id = 'L24'; Artifact = $true;  Fn = { Test-LmL24 } },
    # L25 reads the ANALYSIS SCRIPTS, not the mod, so it costs a build nothing and gates a batch
    # before anything is harvested — which is when a reader that can race the harvester matters.
    @{ Id = 'L25'; Artifact = $false; Fn = { Test-LmL25 } }
    @{ Id = 'L27'; Artifact = $false; Fn = { Test-LmL27 } }
    # L33 reads the CONFIG (the define bounds the engine has stated) and, with -Session, every run's
    # error.log for what it actually rejected - so it gates a launch AND audits a finished batch.
    @{ Id = 'L33'; Artifact = $false; Fn = { Test-LmL33 } }
    # L35 reads the EMITTED production_methods against the config: a minted rung that no gate admits.
    @{ Id = 'L35'; Artifact = $true;  Fn = { Test-LmL35 } }
    # L36 reads the SCHEDULES against telemetry_lib.ps1's own -contains tests: a metric name that
    # matches nothing emits nothing, silently. Repo-only, so it gates a batch before anything is built.
    @{ Id = 'L36'; Artifact = $false; Fn = { Test-LmL36 } }
    # L38 runs the SUMMARY WRITER on a synthetic melt (repo-side, so it gates a batch before any save is reaped) and,
    # with -Session, checks every sampled v12+ summary holds every country record.
    @{ Id = 'L38'; Artifact = $false; Fn = { Test-LmL38 } }
    # L43 runs the SUMMARY WRITER on a synthetic melt with a wrapped trend ring (repo-side, like L38's first half).
    @{ Id = 'L43'; Artifact = $false; Fn = { Test-LmL43 } },
    # L44 counts each run's summaries against its years and reads the archiver's log for a disk stop (post-run).
    @{ Id = 'L44'; Artifact = $false; Fn = { Test-LmL44 } },
    # L45 reads the BUILT mod's journal entries against the installed game's syntax (an artifact check).
    @{ Id = 'L45'; Artifact = $true;  Fn = { Test-LmL45 } },
    # L47 reads the BUILT mod's rung ai_values against vanilla's journal-entry-conditional adds (an artifact check).
    @{ Id = 'L47'; Artifact = $true;  Fn = { Test-LmL47 } },
    # L48 / L49 read the BUILT mod: level counts that see the crafts; vanilla building fields the tier split drops.
    @{ Id = 'L48'; Artifact = $true;  Fn = { Test-LmL48 } },
    @{ Id = 'L49'; Artifact = $true;  Fn = { Test-LmL49 } },
    @{ Id = 'L50'; Artifact = $false; Fn = { Test-LmL50 } },
    # L51 reads the generated telemetry and the built mod's loc against the installed exe's names (repo-side, gates a batch before a build).
    @{ Id = 'L51'; Artifact = $false; Fn = { Test-LmL51 } },
    # L53 reads the BUILT mod: every shipped script and localization file carries its UTF-8 BOM (an artifact check).
    # L52 runs the SUMMARY WRITER on a synthetic 1.15 travel path (repo-side) and, with -Session, fails a run whose summaries see no moving formation.
    @{ Id = 'L52'; Artifact = $false; Fn = { Test-LmL52 } },
    @{ Id = 'L53'; Artifact = $true;  Fn = { Test-LmL53 } },
    # L54 runs the same-book gate (tools\testbed\lib_same_book.ps1) on its fixture schedules and checks its callers and readers
    # (repo-side: it gates every batch before anything is built). It walks no schedule under tools\testbed\schedules.
    @{ Id = 'L54'; Artifact = $false; Fn = { Test-LmL54 } },
    # L55 walks the ledger fill's readers: none counts the tiered deposits as manufacturing (repo-side).
    @{ Id = 'L55'; Artifact = $false; Fn = { Test-LmL55 } },
    # L56 reads the BUILT mod: every source a research entry counts can exist while the entry is open (an artifact check).
    @{ Id = 'L56'; Artifact = $true;  Fn = { Test-LmL56 } },
    # L57 reads the BUILT mod: a rung's method carries its vanilla method's non-goods effects (an artifact check).
    @{ Id = 'L57'; Artifact = $true;  Fn = { Test-LmL57 } },
    # L58 reads the BUILT map (an artifact check).
    @{ Id = 'L58'; Artifact = $true;  Fn = { Test-LmL58 } },
    # L59 reads the BUILT production methods (an artifact check).
    @{ Id = 'L59'; Artifact = $true;  Fn = { Test-LmL59 } },
    # L60 runs the telemetry generator on every removed metric and requires it to refuse (repo-side).
    @{ Id = 'L60'; Artifact = $false; Fn = { Test-LmL60 } },
    # L61 reads the BUILT mod against the installed game: no vanilla method is offered nowhere (an artifact check).
    @{ Id = 'L61'; Artifact = $true;  Fn = { Test-LmL61 } },
    # L62 runs the save feed (tools\testbed\lib_save_feed.ps1) on a throwaway folder and reads run_observer.ps1 (repo-side).
    @{ Id = 'L62'; Artifact = $false; Fn = { Test-LmL62 } }
)
if ($RepoOnly) { $CHECKS = @($CHECKS | Where-Object { -not $_.Artifact }) }
if ($Only) {
    $want = @($Only -split '[, ]+' | Where-Object { $_ } | ForEach-Object { $_.ToUpper() })
    $CHECKS = @($CHECKS | Where-Object { $want -contains $_.Id })
    if (-not $CHECKS.Count) { Write-Output "PREFLIGHT: -Only '$Only' matched no check"; exit 1 }
}

foreach ($c in $CHECKS) {
    try { & $c.Fn }
    catch {
        # A detector that throws is itself a failure - a silent detector is worse than no detector.
        Add-Result $c.Id '(detector error)' 'FAIL' "the check itself threw: $($_.Exception.Message)"
    }
}

$fails = @($script:Results | Where-Object { $_.Status -eq 'FAIL' })
$warns = @($script:Results | Where-Object { $_.Status -eq 'WARN' })

$against = $(if ($RepoOnly) { 'the repo (pre-batch gate)' } else { Split-Path $Mod -Leaf })
Write-Output ""
Write-Output "PREFLIGHT - TESTBED_LANDMINES.md walked against $against"
foreach ($r in $script:Results) {
    if ($Quiet -and $r.Status -in @('PASS', 'N/A')) { continue }
    Write-Output ("  {0,-3} {1,-5} {2}" -f $r.Id, $r.Status, $r.Title)
    if ($r.Detail -and $r.Status -ne 'PASS') { Write-Output ("        " + ($r.Detail -replace "`n", "`n        ")) }
    elseif ($r.Detail -and -not $Quiet) { Write-Output ("        " + $r.Detail) }
}
Write-Output ""

if ($fails.Count) {
    Write-Output "PREFLIGHT FAILED: $($fails.Count) landmine(s) live - $(($fails.Id) -join ', ')"
    if (-not $WarnOnly) { exit 1 }
    exit 0
}
if ($warns.Count) { Write-Output "PREFLIGHT PASSED with $($warns.Count) warning(s) - $(($warns.Id) -join ', ')" }
else { Write-Output "PREFLIGHT PASSED" }
exit 0
