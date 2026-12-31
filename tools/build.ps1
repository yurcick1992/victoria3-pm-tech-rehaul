<#
  PM & Tech Rehaul - mod builder.

  Reads config/mod_config.json and generates the whole mod:
    mod/common/buildings/01_industry.txt + each industry's source_file (the canon: 06_urban_center)
                                                         (WHOLE-FILE replacements of vanilla)
    mod/common/production_methods/zzz_pm_rehaul_01_industry.txt        (our tier main PMs, additive)
    mod/common/production_method_groups/zzz_pm_rehaul_01_industry.txt  (additive)
    mod/common/production_methods/<vanilla file>.txt     (whole-file replacement, but ONLY for the
                                                         files we actually change: the secondary-PM
                                                         gate remap and any pm_goods override)
    mod/common/ai_strategies/01_admin_strategies.txt     (WHOLE-FILE replacement: AI subsidy policy — emitted ONLY when the book sets building_subsidies (non-vanilla) or subsidy_conditional; the canon sets building_subsidies — the four dam types must_have, tooling workshop and explosives factory none)
    mod/common/on_actions/zzz_pm_rehaul_diag.txt         (self-diagnostic tripwire)
    mod/common/on_actions/zzz_v3tb_telemetry.txt         (testbed telemetry, when asked for)
    mod/common/history/buildings/*.txt                   (the re-tiered 1836 start, via convert_history)
    mod/localization/<lang>/replace/zzz_pm_rehaul_l_<lang>.yml   (ALL configured languages)
    tools/ladder_tiers.txt                               (linter tier map, derived from config)

  Building logic: per tier the config carries ACTUAL volumes (output_qty + inputs, derived by
  solve_volumes.ps1). The builder emits them as-is, preserves employment/pollution, and labels each
  building with its actual FULL break-even (input goods + wages).

  WAGES ARE NEVER EMITTED. `wage_pct` is a model-only accounting term: the wage fraction of TOTAL
  cost (goods + wages), default 0.25, so total = goods/(1-0.25). It exists to compute break-even in
  our tools; V3 pays its own wages endogenously from employment and we do not touch that.
  !! wage_pct is NOT A REALISTIC WAGE FACTOR, only a very simplistic convention (user, 2026-10-28): a generated
  book stores one per rung from ONE reference wage per tier (its anchor year, every country alike) at base prices,
  an older book falls back to the flat 0.25. Real wage shares vary by country and decade (vanilla 55% -> 30% of
  total cost over the century); a realistic wage is lib_wage_model.mjs (CLAUDE.md 2.10). (0.25 of
  total is the same number as the older "+33% over goods" spelling - reparameterized 2026-07-19, so
  a stray 0.33 in an old comment is the same value, not a different setting.) See BALANCE_FRAMEWORK §1/§8.

  Usage:   powershell -ExecutionPolicy Bypass -File tools\build.ps1 [-NoLint] [-NoDeploy] [-Config <path>] [-DryRun] [-SaveTo <name>]

  -Config lets you build from a specific config file (the same mod_config.json the UI emits)
  instead of the default config/mod_config.json - handy for building an alternate balance set
  without the UI. The path is threaded through the start extractor + history converter too, so
  the whole build (including the 1836 start) uses that config. Default: config/mod_config.json.

  Output location (default is the canonical mod/ folder, which also deploys to the Paradox mod
  folder). Two ways to build WITHOUT touching mod/:
    -DryRun         Build a full, real mod into a throwaway folder (mod_dryrun_<pid>), run the
                    post-build checks on the finished mod, report, then DELETE the folder. Never
                    deploys. Use this to verify a build/config safely - it never rewrites mod/.
    -SaveTo <name>  Build into mod_<name>/ inside the repo and KEEP it (not deployed, not deleted).
                    For alternate balance sets you want to compare/keep. Clean up manually.
  -DryRun and -SaveTo are mutually exclusive. Both leave the canonical mod/ untouched.

  TWO BUILD KINDS (POLISH_1_0.md H8, user-ruled 2026-10-21). Every build is a DEBUG build unless -Release is passed:
    debug (default)  the mod's own logging (dam and research-entry debug_log lines, the init marker and tripwires), "Recipe BE N%" in the
                     building names, "(built yyyy-MM-dd HH:mm)" in the mod name; telemetry only when asked (-Telemetry / -TelemetryOn).
    -Release         what players get: no telemetry and no logging but one start-up manifest line ("PM_TECH_REHAUL: init OK - <name>
                     <version> loaded (release build)"), no "Recipe BE" in the names, no build stamp in the mod name. The name and version
                     are mod/.metadata/metadata.json's. tools/strip_release_logging.mjs removes the logging after every content emitter, and
                     throws on a form it does not know. -Release refuses -Telemetry, -TelemetryOn, -ControlOnly and -Overlay.
#>
param([switch]$NoLint, [switch]$NoDeploy, [string]$Config, [switch]$DryRun, [string]$SaveTo,
      [string]$Telemetry, [switch]$TelemetryOn, [string]$TelemetryToken, [switch]$ControlOnly,
      # -Overlay: vanilla + telemetry + a small DECLARED gameplay overlay. NOT a control - it gets its
      # own mod id so preflight's L7 can tell them apart, and it must never be reported as one.
      [switch]$Overlay,
      # -Release: the player build (header: TWO BUILD KINDS)
      [switch]$Release,
      [switch]$NoPreflight)
$ErrorActionPreference = 'Stop'
$INV = [System.Globalization.CultureInfo]::InvariantCulture
function Fmt($v) { return ([double]$v).ToString($INV) }   # locale-safe number -> string
function RoundHalfUp($x) { return [int][math]::Floor([double]$x + 0.5) }
# §10.60 GRADED PORT FACTORISATION (user architecture, 2026-08-16): the port tiers' goods volumes and
# building_cost are EXPLICITLY divided in the config (visible + editable in the UI like any recipe), and the
# residual non-UI-editable magnitudes ride on two per-tier multiplier fields — `workforce_mult` (employment)
# and `effect_mult` (state_infrastructure / pollution / ship_construction) — 0.1 on the ÷10 tiers, 0.2 on
# the ÷5 tiers, applied here at emission. The 1836 start multiplies levels by 1/workforce_mult
# (convert_history.ps1) to preserve physical capacity. This helper renders a multiplier-scaled quantity:
# integers stay bare [int] (byte-identical emission for every unfactored tier); fractional results emit up
# to 3 decimals (fractional goods amounts are engine-proven — vanilla's own 12_subsistence.txt PMs carry
# 0.25/0.5).
function QtyMul($v, $m) {
    $q = [math]::Round([double]$v * $m, 3)
    if ($q -eq [math]::Floor($q)) { return [string][int]$q }
    return $q.ToString('0.###', $INV)
}

# clone_from_vanilla: build a tier building by copying the vanilla block and surgically swapping only
# the header key, unlocking_technologies, production_method_groups, and (optionally) required_construction.
# Everything else (port=yes, terrain_manipulator, ai_value, should_auto_expand, potential, ...) is kept
# verbatim so the special engine semantics of ports/railways/power survive. `^` matches string start, so
# the header swap hits only the first line (not e.g. building_railway references inside ai_value blocks).
function New-ClonedBuilding($vanLines, $tierKey, $baseKey, $tech, $pmgTokens, $reqCon) {
    $s = ($vanLines -join "`n")
    $s = [regex]::Replace($s, '^\s*' + [regex]::Escape($baseKey) + '\s*=\s*\{', "$tierKey = {")
    # a rung with NO technology (a deposit's first rungs: simple forestry, simple fishing, fishing trawlers - the mod 1.2 book) is ungated like
    # vanilla's own building: its block keeps no unlocking_technologies at all (an empty `{ }` would be a list of nothing)
    if ($null -eq $tech -or "$tech" -eq '') {
        $s = [regex]::Replace($s, '\n?[ \t]*unlocking_technologies\s*=\s*\{[^{}]*\}', '')
    } else {
        $utech = "unlocking_technologies = { $tech }"
        if ($s -match 'unlocking_technologies\s*=\s*\{[^{}]*\}') { $s = [regex]::Replace($s, 'unlocking_technologies\s*=\s*\{[^{}]*\}', $utech) }
        else { $s = [regex]::Replace($s, '^(' + [regex]::Escape($tierKey) + '\s*=\s*\{)', "`$1`n`t$utech") }
    }
    $pmgBlock = "production_method_groups = {`n`t`t" + ($pmgTokens -join "`n`t`t") + "`n`t}"
    $s = [regex]::Replace($s, 'production_method_groups\s*=\s*\{[^{}]*\}', $pmgBlock)
    if ($null -ne $reqCon) { $s = [regex]::Replace($s, 'required_construction\s*=\s*\S+', "required_construction = $reqCon") }
    return $s
}

# Override the ai_value of a PRESERVED (verbatim-copied) building block in an owned file — e.g. trade
# center. Replaces a scalar `ai_value = N`, inserts one after the header if absent, and leaves a complex
# `ai_value = { … }` block untouched (with a note) so we never mangle conditional AI scripting.
function Set-BuildingAiValue($lines, $value) {
    $arr = @($lines)
    for ($k = 0; $k -lt $arr.Count; $k++) {
        # ⚠⚠ Write-WARNING, never Write-Output. This function RETURNS THE LINES OF A BUILDING BLOCK,
        # and in PowerShell a bare Write-Output inside a function joins that return value — so the note
        # was emitted INTO common/buildings/*.txt as a literal line. The note text itself contains
        # "<key> = {", an unbalanced brace, so the parser opened a bogus block and swallowed the real
        # building definition that followed. 96 parse errors per run, mod still loads, nothing fails.
        # Landmine L24. It only ever fired once a CLONED tier with a complex vanilla ai_value block was
        # given a config ai_value, which the ai_value ladder is the first thing to do.
        if ($arr[$k] -match '^\s*ai_value\s*=\s*\{')      { Write-Warning "$($arr[0].Trim()) has a complex ai_value block - not overriding"; return $arr }
        if ($arr[$k] -match '^\s*ai_value\s*=\s*-?\d+')   { $arr[$k] = "`tai_value = $([int]$value)"; return $arr }
    }
    $out = New-Object System.Collections.Generic.List[string]
    $out.Add($arr[0]); $out.Add("`tai_value = $([int]$value)")
    for ($k = 1; $k -lt $arr.Count; $k++) { $out.Add($arr[$k]) }
    return $out.ToArray()
}

$repo = Split-Path $PSScriptRoot -Parent
$genHeader = "# AUTO-GENERATED by tools/build.ps1 from config/mod_config.json - do not edit by hand.`n"

# --- load prices ---
$prices = @{}
foreach ($line in (Get-Content (Join-Path $repo 'tools\goods_prices.tsv'))) {
    if ($line -match '^\s*#' -or $line.Trim() -eq '') { continue }
    $c = $line -split "`t"
    if ($c.Count -ge 2) { $prices[$c[0].Trim()] = [double]$c[1].Trim() }
}

# --- load config (default, or a caller-supplied file via -Config) ---
$cfgPath = if ($Config) { (Resolve-Path -LiteralPath $Config).Path } else { Join-Path $repo 'config\mod_config.json' }
Write-Output "Config: $cfgPath"

# --- L20 GATE: does this config have its paired tech tree? Asked HERE, before a single file is
#     emitted, because emit_techs.mjs derives config/tech_tree_options<sfx>.json from the config's
#     FILENAME and dies on ENOENT half-way through the build if it is missing. On 2026-08-18 that
#     killed a batch in 3 seconds and cost 6 h 40 min of an overnight window (TESTBED_LANDMINES
#     L20 + L21). Two seconds here, naming the one-line fix, instead of a stack trace out of node.
#     WARN: it is the SAME detector the full preflight runs at the end - one definition, run twice,
#     rather than a second copy of the rule that can drift from it.
if (-not $NoPreflight) {
    & (Join-Path $PSScriptRoot 'preflight.ps1') -RepoOnly -Only L20 -Config $cfgPath -Quiet
    if ($LASTEXITCODE -ne 0) {
        $global:LASTEXITCODE = 0
        throw "PREFLIGHT FAILED (L20) - see above and TESTBED_LANDMINES.md."
    }
    $global:LASTEXITCODE = 0
}
$cfg = Get-Content -LiteralPath $cfgPath -Raw -Encoding UTF8 | ConvertFrom-Json
# MODEL-ONLY TIERS. The config carries the mod's full five-era ladder, including tiers that have no
# unlocking technology in the game yet (`model_only: true`). Those exist for the BALANCE MODEL - the UI,
# the scenario panel and tools/era_solver.mjs - and must NEVER be emitted: a building gated on a tech that
# does not exist would be unbuildable, and its name/loc would still ship. So the emission path gets a
# FILTERED config while ui/data.js keeps the complete one (that is the whole point of the flag).
# ⚠ A second, independent parse: ConvertFrom-Json returns reference types, so filtering a shared object
# would strip the tiers out of the UI's copy too.
$cfgFull = Get-Content -LiteralPath $cfgPath -Raw -Encoding UTF8 | ConvertFrom-Json
$modelOnlyCount = 0
foreach ($ind in $cfg.industries) {
    $keep = @($ind.tiers | Where-Object { -not $_.model_only })
    $modelOnlyCount += ($ind.tiers.Count - $keep.Count)
    $ind.tiers = $keep
}
if ($modelOnlyCount -gt 0) { Write-Output "Model-only tiers skipped (not emitted): $modelOnlyCount" }
$Game = $(if ($env:VIC3_GAME) { $env:VIC3_GAME } else { "C:\Program Files (x86)\Steam\steamapps\common\Victoria 3\game" })

# NOTE: buildings we do not TIER are never emitted as whole definitions - only their PM goods (via
# pm_goods) and, inside files we already own, their ai_value. There is deliberately no switch for
# that: an `include_all_buildings` flag existed here but gated nothing, so it was removed. If we
# ever start emitting untiered buildings wholesale, add the scope control together with the code.

# --- resolve output mod directory (relative name under repo) --------------------------------------
#   default 'mod' (canonical, deploys); -SaveTo X -> 'mod_X' (kept); -DryRun -> throwaway (deleted).
if ($DryRun -and $SaveTo) { throw "-DryRun and -SaveTo are mutually exclusive." }
if ($Release -and ($Telemetry -or $TelemetryOn -or $ControlOnly -or $Overlay)) {
    throw "-Release builds carry no telemetry (POLISH_1_0.md H8): drop -Telemetry / -TelemetryOn / -ControlOnly / -Overlay, or build a debug build."
}
$isAlt = $DryRun -or $SaveTo
if ($DryRun) {
    $modRel = "mod_dryrun_$PID"
} elseif ($SaveTo) {
    if ($SaveTo -notmatch '^[A-Za-z0-9._-]+$') { throw "-SaveTo name must be [A-Za-z0-9._-]+ (got '$SaveTo')." }
    $modRel = "mod_$SaveTo"
} else {
    $modRel = "mod"
}
$modAbs = Join-Path $repo $modRel
Remove-Item Env:PMR_EMIT_TRACE, Env:NODE_OPTIONS -ErrorAction SilentlyContinue   # left by a build that died between the trace and its lint (below)
Write-Output "Output: $modRel$(if ($DryRun) { '  (dry run - will be deleted)' } elseif ($SaveTo) { '  (kept, not deployed)' })"

# For an alternate target, start from a clean folder but seed the one hand-maintained file
# (.metadata/metadata.json) from the canonical mod/ so the result is a complete, loadable mod.
if ($isAlt) {
    if (Test-Path $modAbs) { Remove-Item $modAbs -Recurse -Force }
    $srcMeta = Join-Path $repo 'mod\.metadata\metadata.json'
    $dstMeta = Join-Path $modAbs '.metadata\metadata.json'
    New-Item -ItemType Directory -Force -Path (Split-Path $dstMeta -Parent) | Out-Null
    Copy-Item -LiteralPath $srcMeta -Destination $dstMeta -Force
}

# --- pop_needs: scale the WEIGHT of chosen goods inside every need they appear in -----------------
# `weight` is the base weight a good gets in a need, modulated by its share of the market's sell orders
# (the mechanic is documented in a header comment in vanilla's own 00_pop_needs.txt - read it before
# touching this). It is the one lever on how a need's money splits between competing goods.
#
# Config: top-level `pop_need_weight_mult`, a map good -> multiplier, applied to EVERY entry for that
# good across ALL needs. Absent or empty => the file is NOT emitted at all and pop needs stay vanilla,
# on the same principle as the production-method files: owning a file we would copy verbatim freezes it
# against the next patch and ships bytes we did not author, for nothing.
#
# ⚠ WHOLE-FILE replacement of a SINGLE vanilla file (`00_pop_needs.txt`), so a game patch that adds a
# need or changes a weight is silently overridden until this is rebuilt. Listed in ON_GAME_UPDATE.
#
# ⚠ DEFINED HERE, ABOVE THE -ControlOnly SHORT-CIRCUIT, AND ON PURPOSE. The control arm must be able to
# carry this ONE change and nothing else: "vanilla + a weight rescaling" is the treatment arm of the
# pop-need weight experiment, and until 2026-08-06 it was not buildable at all, because -ControlOnly
# exits before the emitter ever ran. It writes directly rather than through WriteText/$bom, which are
# defined further down, for the same reason. Game content must be UTF-8 WITH BOM (the lexer warns
# otherwise), which is what $true to UTF8Encoding buys.
function Write-PopNeedWeights($cfgObj, $gameDir, $modRoot, $header, $relLabel) {
    $relPN = 'common\pop_needs\00_pop_needs.txt'
    $pnMult = @{}
    if ($cfgObj -and $cfgObj.pop_need_weight_mult) {
        foreach ($p in $cfgObj.pop_need_weight_mult.PSObject.Properties) { $pnMult[$p.Name] = [double]$p.Value }
    }
    if ($pnMult.Count -eq 0) {
        Write-Output "pop needs: no weight multipliers configured - staying vanilla (file not emitted)"
        return
    }
    $srcPN = Join-Path $gameDir $relPN
    if (-not (Test-Path -LiteralPath $srcPN)) {
        Write-Output "note: $relPN not found in game - skipping pop-need weight scaling"
        return
    }
    $pnLines = Get-Content -LiteralPath $srcPN
    $pOut = New-Object System.Collections.Generic.List[string]
    $pOut.Add($header.TrimEnd())
    $curGood = $null; $changed = 0
    foreach ($l in $pnLines) {
        $line = $l
        if ($l -match '^\s*goods\s*=\s*([a-z0-9_]+)') { $curGood = $Matches[1] }
        elseif ($l -match '^(\s*)weight\s*=\s*([0-9.]+)\s*$' -and $curGood -and $pnMult.ContainsKey($curGood)) {
            $nw = [double]$Matches[2] * $pnMult[$curGood]
            # trailing zeros trimmed: the game parses either, but a diff against vanilla should read clean
            $line = "{0}weight = {1}" -f $Matches[1], ($nw.ToString('0.####', [Globalization.CultureInfo]::InvariantCulture))
            $changed++
        }
        elseif ($l -match '^\s*entry\s*=\s*\{') { $curGood = $null }
        $pOut.Add($line)
    }
    $dstPN = Join-Path $modRoot $relPN
    New-Item -ItemType Directory -Force -Path (Split-Path $dstPN -Parent) | Out-Null
    [System.IO.File]::WriteAllText($dstPN, (($pOut -join "`n") + "`n"), (New-Object System.Text.UTF8Encoding($true)))
    Write-Output ("pop needs: scaled {0} weight line(s) across {1} good(s) -> {2}\{3}" -f $changed, $pnMult.Count, $relLabel, $relPN)
    foreach ($k in ($pnMult.Keys | Sort-Object)) { Write-Output ("    {0} x{1}" -f $k, $pnMult[$k]) }
    if ($changed -eq 0) { Write-Output "WARN: pop_need_weight_mult named $($pnMult.Count) good(s) but matched NO weight line - check the good keys" }
}

# ---------------------------------------------------------------- telemetry ----
# Telemetry is generated HERE, by the one shared module, for every arm of an experiment - the
# vanilla control and any modded build alike. That is what makes a control valid: arms that
# instrument differently are not comparable. See TESTBED_METRICS.md before adding a metric.
. (Join-Path $PSScriptRoot 'telemetry_lib.ps1')

# ⚠ -Overlay BELONGS IN THIS LIST for the same reason -ControlOnly does: both arms are built to be
# MEASURED, and both write their telemetry inside the early-exit branch below. Omitting it (as this line
# did when -Overlay was added, 2026-08-06) leaves $telemetryText undefined and the branch writes an empty
# file — a silent instrument failure on an arm whose whole purpose is instrumentation.
$telemetryOn = $TelemetryOn -or $Telemetry -or $ControlOnly -or $Overlay
$telemetrySpec = $null
if ($telemetryOn) {
    $telemetrySpec = Read-TelemetrySpec $Telemetry
    $tok = $(if ($TelemetryToken) { $TelemetryToken } else { "build" })
    $telemetryText = New-TelemetryScript -Spec $telemetrySpec -Token $tok -BuildStamp (Get-Date -Format 'yyyy-MM-dd HH:mm')
    # Script values are the SECOND half of the same instrument (aggregate building counts read via
    # MakeScope.ScriptValue). Both arms get both files, or the arms are not comparable.
    $telemetryValues = New-TelemetryScriptValues
    # Probe values live in their own file so an unverified keyword cannot take the working ones
    # down with it (a script-values file that fails to parse loses everything in it).
    $telemetryProbeValues = $(if (@($telemetrySpec.metrics) -match '^(treasury_probe|scenario_probe)$') { New-TelemetryProbeValues } else { $null })
    # Events are the third file of the instrument, and the only one the builder emits under events/.
    # Needed because on_monthly_pulse is the finest pulse vanilla has: a reading between month
    # boundaries can only come from a scheduled event. $null unless a metric asks for it.
    $telemetryEvents = New-TelemetryEvents -Spec $telemetrySpec -Token $tok
    # Fail the BUILD, not the run: a data function written as script kills the rest of the file, and
    # the cost of finding that out in-game is a whole measurement run. See Test-TelemetryScript.
    Test-TelemetryScript -Text $telemetryText -What 'zzz_v3tb_telemetry.txt'
    if ($telemetryEvents) { Test-TelemetryScript -Text $telemetryEvents -What 'zzz_v3tb_probe.txt' }
}

# -ControlOnly: the CONTROL ARM. A complete, loadable mod whose only content is telemetry -
# no tier buildings, no production methods, no localization, no history. Everything the game
# sees is vanilla except the logging, which is byte-identical to what the modded arms carry.
#
# -Overlay: THE THIRD ARM, and NOT a control. Vanilla + telemetry + a small DECLARED overlay -
# today exactly one thing, the pop-need weight rescaling. It exists because a treatment against a
# vanilla control has to be "vanilla plus one named change", and for one day that was bolted onto
# -ControlOnly itself, which made the flag's name lie (user, 2026-08-06: "the only thing that's
# acceptable to add to a control and still call it control is a different telemetry approach").
# It carries its OWN metadata id, which is what lets preflight's L7 tell the two apart: L7 requires
# a control to emit nothing but the instrument directories, and an overlay is simply not a control
# so the check does not apply to it. Naming the arm honestly is what makes the guardrail work.
if ($ControlOnly -or $Overlay) {
    if ($ControlOnly -and $Overlay) { throw "-ControlOnly and -Overlay are different arms; pass exactly one." }
    $armFlag = $(if ($Overlay) { '-Overlay' } else { '-ControlOnly' })
    if (-not $isAlt) { throw "$armFlag must be combined with -SaveTo <name> or -DryRun; it must never overwrite the canonical mod/." }
    # ⚠ THE CONTROL'S GUARANTEE IS ENFORCED, NOT DOCUMENTED. A flag that promises the ABSENCE of
    # gameplay content must FAIL when handed content, never quietly widen to accommodate it - that
    # is precisely how the guarantee was lost. Use -Overlay for an arm that is meant to carry a
    # change; the error names it so the fix is obvious.
    if ($ControlOnly -and $cfg -and $cfg.PSObject.Properties.Name -contains 'pop_need_weight_mult' -and $cfg.pop_need_weight_mult) {
        throw "-ControlOnly was given a config carrying pop_need_weight_mult ($(Split-Path $cfgPath -Leaf)). A control arm carries NO gameplay content - that is the whole guarantee. Use -Overlay for vanilla + one declared change."
    }
    if ($ControlOnly -and $cfg -and $cfg.PSObject.Properties.Name -contains 'probe_overlay' -and $cfg.probe_overlay) {
        throw "-ControlOnly was given a config carrying probe_overlay ($(Split-Path $cfgPath -Leaf)). A control arm carries NO gameplay content. Use -Overlay."
    }
    $meta = Get-Content $dstMeta -Raw -Encoding UTF8 | ConvertFrom-Json
    if ($Overlay) {
        $meta.name = "V3 Testbed Overlay (vanilla + telemetry + declared overlay, built $(Get-Date -Format 'yyyy-MM-dd HH:mm'))"
        $meta.id = "com.yurcick.v3_testbed_overlay"
        $meta.short_description = "NOT a control: vanilla + telemetry + a small declared gameplay overlay."
    } else {
        $meta.name = "V3 Testbed Control (vanilla + telemetry, built $(Get-Date -Format 'yyyy-MM-dd HH:mm'))"
        $meta.id = "com.yurcick.v3_testbed_control"
        $meta.short_description = "Vanilla control arm: telemetry only, no gameplay content."
    }
    if ($meta.PSObject.Properties.Name -contains 'replace_paths') { $meta.PSObject.Properties.Remove('replace_paths') }
    [System.IO.File]::WriteAllText($dstMeta, ($meta | ConvertTo-Json -Depth 12), (New-Object System.Text.UTF8Encoding($false)))
    # ⭐ THE ARM'S CONTENT IS DECLARED, AND NOTHING ELSE CAN LAND (2026-10-28, TESTBED_OPERATIONS §2.2). Each content PART names
    # its writer and every path it may produce; each ARM names the parts it opts into. The branch runs exactly the arm's parts,
    # then requires every file in the built folder to belong to one of them (or to .metadata). An emitter added to this branch
    # without a declared part, or a part writing outside its paths, FAILS THE BUILD instead of quietly widening the arm - the
    # purity of a control used to rest on this branch being a straight line that exits before the content emitters run.
    # ⚠ A NEW OVERLAY KIND is a new part plus the arm's opt-in, never a write slipped into an existing part.
    # Game content must be UTF-8 WITH BOM (the lexer warns otherwise); WriteText/$bom are defined further down the script.
    $utf8Bom = New-Object System.Text.UTF8Encoding($true)
    $putFile = { param($rel, $text) $p = Join-Path $modAbs $rel; New-Item -ItemType Directory -Force -Path (Split-Path $p -Parent) | Out-Null; [System.IO.File]::WriteAllText($p, $text, $utf8Bom) }
    $ARM_PARTS = [ordered]@{
        telemetry = @{
            paths = @('common/on_actions/zzz_v3tb_telemetry.txt', 'common/script_values/zzz_v3tb_values.txt',
                      'common/script_values/zzz_v3tb_probe_values.txt', 'events/zzz_v3tb_probe.txt')
            emit  = {
                & $putFile 'common\on_actions\zzz_v3tb_telemetry.txt' $telemetryText
                & $putFile 'common\script_values\zzz_v3tb_values.txt' $telemetryValues
                if ($telemetryProbeValues) { & $putFile 'common\script_values\zzz_v3tb_probe_values.txt' $telemetryProbeValues }
                if ($telemetryEvents) { & $putFile 'events\zzz_v3tb_probe.txt' $telemetryEvents }
            }
        }
        # the pop-need weight rescaling; a control never reaches it (the config guard above throws first, and the arm does not opt in)
        pop_needs = @{
            paths = @('common/pop_needs/00_pop_needs.txt')
            emit  = {
                Write-PopNeedWeights $cfg $Game $modAbs $genHeader $modRel
                if (-not (Test-Path -LiteralPath (Join-Path $modAbs 'common\pop_needs\00_pop_needs.txt'))) {
                    throw "-Overlay was given $(Split-Path $cfgPath -Leaf), which produced no overlay at all. An overlay arm that carries nothing is a control wearing the wrong name - pass -ControlOnly, or give it a config with pop_need_weight_mult."
                }
            }
        }
    }
    # THE ENGINE-PROBE OVERLAYS (2026-11-20, the pre-1.2 probes 2-4): a config's `probe_overlay.kind` names one of these; the content
    # is written by tools\testbed\probe_overlay.mjs, which throws on anything it cannot do exactly. Each is vanilla + telemetry + one
    # declared change, recorded by the observer as overlay+<the directories it writes>; none is a control and none is a book of ours.
    $probeOverlayPaths = @{
        tech_ai_weights  = @('common/technology/technologies/10_production.txt', 'common/technology/technologies/20_military.txt',
                             'common/technology/technologies/30_society.txt')
        global_tech_gate = @('common/production_methods/02_agro.txt')
        resource_hooks   = @('common/on_actions/zzz_probe_resource_hooks.txt', 'common/script_values/zzz_probe_resource_values.txt',
                             'map_data/state_regions/05_north_america.txt')
        pm_ai_defines    = @('common/defines/zzz_v3tb_probe_pm_ai.txt', 'common/on_actions/zzz_v3tb_probe_tech_grant.txt', 'common/production_methods/06_urban_center.txt', 'common/production_methods/11_private_infrastructure.txt')  # one line: the book-parent commit check accepts only added lines naming pm_ai_defines
    }
    $probeOverlayPaths['pm_ai_defines'] += @('common/on_actions/zzz_v3tb_probe_subsidies.txt')  # pm_ai_defines' optional force_subsidies part (2026-11-29); an added line, as the commit check requires
    $probeOverlayPaths['charter_refresh'] = @('common/company_charter_types/00_company_charter_types.txt', 'common/on_actions/zzz_v3tb_probe_charter.txt')  # the charter-reconsideration probe (2026-12-13)
    foreach ($kind in $probeOverlayPaths.Keys) {
        $ARM_PARTS["probe_$kind"] = @{
            paths = $probeOverlayPaths[$kind]
            emit  = {
                $po = Join-Path $PSScriptRoot 'testbed\probe_overlay.mjs'
                $written = & node $po --config $cfgPath --mod $modAbs --game $Game
                if ($LASTEXITCODE -ne 0) { $global:LASTEXITCODE = 0; throw "probe_overlay.mjs failed for $(Split-Path $cfgPath -Leaf)" }
                if (-not @($written).Count) { throw "-Overlay: probe_overlay.mjs wrote nothing for $(Split-Path $cfgPath -Leaf) - an empty overlay is a control wearing the wrong name." }
                foreach ($w in @($written)) { Write-Output "  probe overlay file: $w" }
            }
        }
    }
    $overlayPart = $null
    if ($Overlay) {
        $hasPn = ($cfg.PSObject.Properties.Name -contains 'pop_need_weight_mult' -and $cfg.pop_need_weight_mult)
        $hasPo = ($cfg.PSObject.Properties.Name -contains 'probe_overlay' -and $cfg.probe_overlay)
        if ($hasPn -and $hasPo) { throw "-Overlay: $(Split-Path $cfgPath -Leaf) declares both pop_need_weight_mult and probe_overlay - an overlay arm is vanilla + ONE declared change." }
        if ($hasPo) {
            $k = [string]$cfg.probe_overlay.kind
            if (-not $probeOverlayPaths.ContainsKey($k)) { throw "-Overlay: probe_overlay.kind '$k' is not a declared overlay kind ($($probeOverlayPaths.Keys -join ', '))." }
            $overlayPart = "probe_$k"
        } else { $overlayPart = 'pop_needs' }
    }
    $ARMS = @{ '-ControlOnly' = @('telemetry'); '-Overlay' = @('telemetry', $overlayPart) }
    $armParts = $ARMS[$armFlag]
    foreach ($part in $armParts) { & $ARM_PARTS[$part].emit }
    $allowed = @{}; foreach ($part in $armParts) { foreach ($r in $ARM_PARTS[$part].paths) { $allowed[$r] = $part } }
    $stray = @(Get-ChildItem -LiteralPath $modAbs -Recurse -File | ForEach-Object { $_.FullName.Substring($modAbs.Length + 1).Replace('\', '/') } |
               Where-Object { $_ -notlike '.metadata/*' -and -not $allowed.ContainsKey($_) })
    if ($stray.Count) {
        throw "$armFlag wrote file(s) outside its declared parts ($($armParts -join ', ')): $($stray -join ', '). Declare a part in `$ARM_PARTS and opt the arm into it, or remove the write."
    }
    $pnEmitted = $armParts -contains 'pop_needs'
    Write-Output ""
    if ($Overlay) {
        Write-Output "OVERLAY BUILD (NOT a control): vanilla + telemetry + a declared overlay -> $modRel"
    } else {
        Write-Output "CONTROL BUILD: vanilla + telemetry only -> $modRel"
    }
    Write-Output "  dump dates: $($telemetrySpec.dump_dates -join ', ')"
    Write-Output "  tags      : $($telemetrySpec.tags -join ', ')"
    Write-Output "  metrics   : $($telemetrySpec.metrics -join ', ')"
    if ($pnEmitted) {
        # ASCII on purpose: this line lands in build.log, which is read back through tooling that
        # decodes UTF-8 as CP1251 on this machine, and a mangled warning is a warning nobody reads.
        Write-Output "  overlay: common/pop_needs/00_pop_needs.txt from $(Split-Path $cfgPath -Leaf)"
        Write-Output "  !! THIS IS NOT A CONTROL ARM - never report a result from it as one."
    } elseif ($overlayPart -like "probe_*") {
        Write-Output "  overlay: $overlayPart from $(Split-Path $cfgPath -Leaf) (tools	estbedprobe_overlay.mjs)"
        Write-Output "  !! THIS IS NOT A CONTROL ARM - an engine probe; never report a result from it as a control or as a book."
    } else {
        Write-Output "  (no buildings, no production methods, no localization, no history, no pop needs)"
    }
    # PREFLIGHT on the control arm too. It exits early - that early exit is the same one TESTBED_OPERATIONS.md section 2.2
    # names as the reason a gameplay file ended up on the wrong side of the -ControlOnly guarantee -
    # so a check placed only at the bottom of the script would never see the one arm whose whole
    # promise is "carries nothing". L7 is precisely that promise, checked against the emitted files.
    if (-not $NoPreflight) {
        & (Join-Path $PSScriptRoot 'preflight.ps1') -Mod $modAbs -Config $cfgPath -Quiet
        if ($LASTEXITCODE -ne 0) {
            $global:LASTEXITCODE = 0
            throw "PREFLIGHT FAILED - see the landmine IDs above and TESTBED_LANDMINES.md."
        }
        $global:LASTEXITCODE = 0
    }
    exit 0
}

# --- post-build checks: run on the FINISHED mod folder (after generation + convert + lint).
#   This is the mandated-checks hook the dry run relies on; add future must-pass checks here.
#   Returns an array of problem strings (empty = healthy). Existence + non-empty of the files a
#   loadable build must have, one loc file per configured language. ------------------------------
function Invoke-ModChecks($modRoot, $config) {
    $problems = @()
    $required = @(
        'common\buildings\01_industry.txt',
        'common\production_methods\zzz_pm_rehaul_01_industry.txt',
        'common\production_method_groups\zzz_pm_rehaul_01_industry.txt',
        '.metadata\metadata.json',
        'thumbnail.png',
        '.metadata\thumbnail.png'
    )
    foreach ($r in $required) {
        $p = Join-Path $modRoot $r
        if (-not (Test-Path $p)) { $problems += "missing: $r" }
        elseif ((Get-Item $p).Length -eq 0) { $problems += "empty: $r" }
    }
    # Steam refuses a preview image of 1 MB or more; held under 1,000,000 bytes to leave no doubt about which megabyte.
    # Every picture of our own that the script names (a texture or icon path with zzz_pm_rehaul in it) must be in the mod: the engine
    # draws a fallback for a missing one and says so only in error.log (MODDING_NOTES).
    $commonDir = Join-Path $modRoot 'common'
    if (Test-Path $commonDir) {
        $named = Get-ChildItem $commonDir -Recurse -Filter *.txt | Select-String -Pattern 'gfx/[^"\s]*zzz_pm_rehaul[^"\s]*\.dds' -AllMatches |
            ForEach-Object { $_.Matches } | ForEach-Object { $_.Value } | Sort-Object -Unique
        foreach ($g in $named) { if (-not (Test-Path -LiteralPath (Join-Path $modRoot $g))) { $problems += "missing picture: $g is named in common\ but not in the mod" } }
    }
    foreach ($t in 'thumbnail.png', '.metadata\thumbnail.png') {
        $thumb = Join-Path $modRoot $t
        if ((Test-Path $thumb) -and (Get-Item $thumb).Length -ge 1000000) { $problems += "$t is $((Get-Item $thumb).Length) bytes - Steam's preview limit is 1 MB (scale art\thumbnail.png down)" }
    }
    foreach ($lang in $config.languages) {
        $p = Join-Path $modRoot "localization\$lang\replace\$($config.loc_basename)_l_$lang.yml"
        if (-not (Test-Path $p)) { $problems += "missing loc: $lang" }
        elseif ((Get-Item $p).Length -eq 0) { $problems += "empty loc: $lang" }
    }
    # 1836 start. metadata.json lists common/history/buildings under `replace_paths`, so the engine
    # reads ONLY our copy: a converter that silently emitted nothing would wipe every starting
    # factory in the game and nothing else here would notice. Check one file per vanilla file, all
    # non-empty, and that they still contain create_building blocks.
    $histSrc = Join-Path $Game 'common\history\buildings'
    $histOut = Join-Path $modRoot 'common\history\buildings'
    if (Test-Path $histSrc) {
        $srcFiles = @(Get-ChildItem $histSrc -Filter *.txt)
        $outFiles = @(Get-ChildItem $histOut -Filter *.txt -ErrorAction SilentlyContinue)
        if ($outFiles.Count -ne $srcFiles.Count) {
            $problems += "history: $($outFiles.Count) file(s) emitted, vanilla has $($srcFiles.Count) (replace_paths makes ours the only history)"
        }
        $emptyHist = @($outFiles | Where-Object { $_.Length -eq 0 })
        if ($emptyHist.Count -gt 0) { $problems += "history: empty file(s): $(($emptyHist | ForEach-Object { $_.Name }) -join ', ')" }
        $totalBuildings = 0
        foreach ($f in $outFiles) { $totalBuildings += ([regex]::Matches([System.IO.File]::ReadAllText($f.FullName), 'create_building\s*=\s*\{')).Count }
        if ($totalBuildings -eq 0 -and $outFiles.Count -gt 0) { $problems += "history: no create_building blocks emitted - the 1836 start would be empty" }
    }
    return $problems
}

# --- clean previously generated outputs -------------------------------------------------------------
# ⚠⚠ EVERYTHING, not a list. This used to name three directories plus localization, so every OTHER
# emitted folder — technology, static_modifiers, defines, journal_entries, ai_strategies, scripted_effects,
# script_values, scripted_progress_bars, on_actions, events — kept whatever an earlier build had put
# there. A file whose EMITTER IS REMOVED therefore went on shipping forever: the build passes, the linters
# pass, preflight passes, the mod loads, and it silently carries a gameplay change that was deleted by
# ruling. That is exactly what happened when the per-tree tech-spread boost was removed (2026-08-12) —
# `common/static_modifiers/00_code_static_modifiers.txt` survived the rebuild and was still deployed.
# A conditional emitter makes this the NORMAL case, not an edge one: `research_events.enabled = false`
# and the military era-move file both emit nothing on some runs.
# ⚠ TWO EXCEPTIONS, both deliberate:
#   .metadata      — the one hand-maintained thing in mod/ (CLAUDE.md); deleting it loses the mod id.
#   common/history — rewritten LATER in this build by convert_history.ps1. Wiping it here would leave the
#                    game with no starting buildings at all if the converter then failed, and
#                    replace_paths makes our copy the only history the engine reads.
foreach ($d in Get-ChildItem $modAbs -Force -ErrorAction SilentlyContinue) {
    if ($d.Name -eq '.metadata') { continue }
    if ($d.PSIsContainer -and $d.Name -eq 'common') {
        foreach ($c in Get-ChildItem $d.FullName -Force -ErrorAction SilentlyContinue) {
            if ($c.Name -eq 'history') { continue }
            Remove-Item $c.FullName -Recurse -Force -ErrorAction SilentlyContinue
        }
        continue
    }
    Remove-Item $d.FullName -Recurse -Force -ErrorAction SilentlyContinue
}

# --- the thumbnails (POLISH_1_0.md R2), two pictures in two places:
#   thumbnail.png (mod root)    <- art\thumbnail.png, the square Workshop preview (the root is where every Workshop mod here keeps one);
#   .metadata\thumbnail.png     <- art\thumbnail_launcher.png, 16:9. The launcher shows a local mod's picture from this path only (its
#                                  database records it for the Workshop mods that carry one there, and nothing for ours while it sat in
#                                  the root alone), in a 16:9 tile cropped to fill, which cut the square's title off (2026-10-26).
#                                  tools/make_launcher_thumbnail.mjs makes it from the square.
#   They live in art\ because the clean above empties mod\ on every build. Invoke-ModChecks holds both under Steam's 1 MB limit.
New-Item -ItemType Directory -Force -Path (Join-Path $modAbs '.metadata') | Out-Null
foreach ($pair in @(@('art\thumbnail.png', 'thumbnail.png'), @('art\thumbnail_launcher.png', '.metadata\thumbnail.png'))) {
    $thumbSrc = Join-Path $repo $pair[0]
    if (-not (Test-Path -LiteralPath $thumbSrc)) { throw "$($pair[0]) is missing - the Workshop listing and the launcher need it (POLISH_1_0.md R2)" }
    Copy-Item -LiteralPath $thumbSrc -Destination (Join-Path $modAbs $pair[1]) -Force
}

$pmOut = @($genHeader); $pmgOut = @($genHeader)
# THE WAGE TARGET OF A RUNG'S MAIN METHOD (2026-12-09, the wage rework's lever D, ROADMAP "The wage rework: the plan"): config key
# `pm_wage_target` = { <main method key>: <value> } emits `unscaled = { building_minimum_wage_mult = <value> }` in that method's
# building_modifiers - vanilla's "Building Wage Target" ("a bonus or penalty to what is considered an acceptable wage for a building to pay",
# on its plantation methods), so a modern rung targets a higher wage than an old one. Only the mod's own main methods (written below); a key
# naming any other method THROWS after the loop (a silent skip would read as a rule that ran). Absent = nothing emitted, the build unchanged.
$pmWageTarget = @{}; $pmWageTargetUsed = @{}
if ($cfg.pm_wage_target) { foreach ($p in $cfg.pm_wage_target.PSObject.Properties) { $pmWageTarget[$p.Name] = [double]$p.Value } }
$genByBase = @{}       # base building key -> generated text for that whole industry (base + tiers)
$genFileOf = @{}        # base building key -> which vanilla buildings file we emit it into (we whole-file-replace that file)
$locBody = @()          # localization entries (identical across languages)

# Owned vanilla building files: 01_industry.txt (default) plus any industry's source_file (06/11 for the
# new-economy chains). We whole-file-replace each. Parse their building blocks up front so clone_from_vanilla
# industries can copy the vanilla block.
$defaultSrc = 'common/buildings/01_industry.txt'
$ownedRels = @(@($cfg.industries | Where-Object { -not $_.disabled } | ForEach-Object { if ($_.source_file) { $_.source_file } else { $defaultSrc } }) | Select-Object -Unique)
# + `owned_building_files` (BALANCE_FRAMEWORK §10.139.2): vanilla building files the book owns for a preserved building's
#   cost alone (the farms, ranches, vineyards and plantations of 02_agro / 04_plantations, which read the shared
#   construction_cost_low). Copied verbatim by the loop below; emit_building_costs.mjs then patches the named lines.
if ($cfg.owned_building_files) {
    foreach ($rel in @($cfg.owned_building_files)) {
        if ($rel -notmatch '^common/buildings/[0-9A-Za-z_]+\.txt$') { throw "owned_building_files: '$rel' is not a common/buildings/*.txt path" }
        if (-not (Test-Path -LiteralPath (Join-Path $Game ($rel -replace '/','\')))) { throw "owned_building_files: vanilla has no $rel" }
        if ($ownedRels -contains $rel) { throw "owned_building_files: $rel is already owned through an industry's source_file" }
        $ownedRels += $rel
    }
}
$vanBld = @{}           # vanilla building key -> block lines (for cloning)
foreach ($rel in $ownedRels) {
    $vl = Get-Content -LiteralPath (Join-Path $Game ($rel -replace '/','\'))
    $j = 0
    while ($j -lt $vl.Count) {
        if ($vl[$j] -match '^(building_[A-Za-z0-9_]+)\s*=\s*\{') {
            $bk = $Matches[1]; $d = 0; $buf = New-Object System.Collections.Generic.List[string]
            do { $l = $vl[$j]; $d += ([regex]::Matches($l,'\{')).Count - ([regex]::Matches($l,'\}')).Count; $buf.Add($l); $j++ } while ($j -lt $vl.Count -and $d -gt 0)
            $vanBld[$bk] = $buf.ToArray()
        } else { $j++ }
    }
}
# ⭐ THE MOST BASIC SECONDARY METHODS OF EVERY RUNG (BALANCE_FRAMEWORK §10.93, user-ruled 2026-10-03: "BE numbers should mean 'under most basic
# of all secondary PMs available for the building'. Not 'main PM only'"). An "off" member adds nothing; a MANDATED automation (Mechanized Looms
# beside Sewing Machines, Automatic Power Looms beside Electric Sewing Machines, Assembly Lines beside Mass Production) adds its inputs. The
# building name's "Recipe BE", the summary's ActualBE, the book's target_be (make_ab_config / restate_basic_be) and lint_profitability.awk all
# read this one basis, from one library (lib_secondary_compat.mjs) - quantities here, priced below with the builder's own table.
$basicSec = @{}
$bsJson = & node (Join-Path $PSScriptRoot 'basic_secondaries.mjs') --config $cfgPath
if ($LASTEXITCODE -ne 0) { throw "basic_secondaries.mjs failed - the building names' Recipe BE cannot be computed on the basic-secondaries basis" }
foreach ($p in (($bsJson -join "`n") | ConvertFrom-Json).PSObject.Properties) { $basicSec[$p.Name] = $p.Value }
function BasicGoodsValue($key, $dir) {
    $v = 0.0; $bs = $basicSec[$key]
    if ($bs) { foreach ($p in $bs.$dir.PSObject.Properties) { $v += [double]$p.Value * $prices[$p.Name] } }
    return $v
}
$tierMap = @('# MAIN production method  tier(1-based)  target_be  wage_pct. AUTO-GENERATED by build.ps1.')
$summary = @()
$D = [char]36           # literal '$' for loc interpolation

# ---- vanilla's own translations of the tiered industries' names (2026-10-21, polish; resolved per language when the loc is written) ----
# Every tiered industry's vanilla building key (its anchor rung keeps it) and that key's lens text, read from the game's loc for each language.
# ⚠ Read from the GAME, never through a $key$ reference: the anchor rung's key IS the vanilla key and our loc overrides it, so a reference
#   would point at itself.
$vanKeys = @{}
foreach ($ind in $cfg.industries) {
    if ($ind.disabled) { continue }
    $a = ($ind.tiers | Where-Object { $null -ne $_.vanilla_pm -and -not $_.method_of } | Sort-Object { [int]$_.era } | Select-Object -First 1)
    if ($a) { $vanKeys[$a.key] = $true; $vanKeys["$($a.key)_lens_option"] = $true }
}
function Read-VanillaLoc([string]$lang) {
    $out = @{}
    $dir = Join-Path $Game "localization\$lang"
    if (-not (Test-Path $dir)) { return $out }
    foreach ($f in Get-ChildItem -Path $dir -Recurse -Filter *.yml) {
        foreach ($line in [System.IO.File]::ReadAllLines($f.FullName)) {
            if ($line -match '^\s*([A-Za-z_0-9.-]+):\d*\s*"(.*)"\s*$' -and $vanKeys.ContainsKey($Matches[1])) { $out[$Matches[1]] = $Matches[2] }
        }
    }
    return $out
}
$vanEn = Read-VanillaLoc 'english'
foreach ($k in $vanKeys.Keys) { if (-not $vanEn.ContainsKey($k)) { throw "vanilla English loc has no '$k' - the translated building names cannot be built (game patch?)" } }
# "<vanilla building> (<vanilla method>)": the building as a per-language token, the method as a reference to its own vanilla key (we never
# override a vanilla method's loc key). The config's English `name` must be exactly that, or the rung is not what the translation says.
# ⭐ A TIERED DEPOSIT RUNG IS NAMED BY THE GROUND (OR THE PREY) IT REACHES, never by its machine, and without the method in brackets
#   (BALANCE_FRAMEWORK §10.163, user-ruled 2026-12-19): "Tier 2. Deep Coal Mines", not "Tier 2. Coal Mines (Condensing Engine Pump)". Keyed by
#   industry id, then by the rung's TIER (never its position). `noun` replaces vanilla's building name where the word would not fit it (a well is
#   deep, a rig is not). The words are new, so the whole name is English in every language (the rule for genuinely new names, CLAUDE.md §5.4).
#   The names live here and not in the book: they are text, every book with deposits takes them, and a book's `name` stays vanilla's, which the
#   check below still holds it to. Keys and the methods' own names do not move.
$mineGround = @{ 0 = 'Shallow'; 1 = 'Pumped'; 2 = 'Deep'; 3 = 'Deep-Level' }
$groundNames = @{
    coal_mine = $mineGround; iron_mine = $mineGround; lead_mine = $mineGround; sulfur_mine = $mineGround; copper_mine = $mineGround; gold_mine = $mineGround
    fishing_wharf   = @{ 0 = 'Inshore'; 1 = 'Deep-Sea'; 2 = 'Distant-Water' }
    whaling_station = @{ 0 = 'Shore'; 1 = 'Deep-Sea'; 2 = 'Modern' }
    oil_rig         = @{ 1 = 'Shallow'; 2 = 'Deep'; noun = 'Oil Wells' }
}
$groundNameOf = @{}   # rung key -> its name; a deposit rung without one stops the build
$groundTokenOf = @{}  # rung key -> @@GN:<industry>:<tier>:<vanilla building>@@, resolved per language where the loc files are written
# the other ten languages (BALANCE_FRAMEWORK 10.177 item 2): templates over vanilla's own name of the building ({n}; {l} = small first letter)
$groundLoc = [System.IO.File]::ReadAllText((Join-Path $PSScriptRoot '..\config\localization\ground_names.json'), [System.Text.Encoding]::UTF8) | ConvertFrom-Json
foreach ($ind in $cfg.industries) {
    if ($ind.disabled -or -not $ind.deposit) { continue }
    $g = $groundNames[[string]$ind.id]
    if (-not $g) { throw "deposit industry '$($ind.id)' has no ground names (BALANCE_FRAMEWORK 10.163)" }
    $a = ($ind.tiers | Where-Object { $null -ne $_.vanilla_pm -and -not $_.method_of } | Sort-Object { [int]$_.era } | Select-Object -First 1)
    $noun = if ($g.ContainsKey('noun')) { $g['noun'] } else { $vanEn[$a.key] }
    foreach ($t in $ind.tiers) {
        if ($null -eq $t.era -or -not $g.ContainsKey([int]$t.era)) { throw "deposit rung $($t.key) (tier $($t.era)) has no ground name (BALANCE_FRAMEWORK 10.163)" }
        $groundNameOf[$t.key] = "$($g[[int]$t.era]) $noun"
        $groundTokenOf[$t.key] = "@@GN:$($ind.id):$([int]$t.era):$($a.key)@@"
    }
    # two BUILDINGS of one industry must not read the same (a method of another rung takes its building's name on purpose)
    $seen = @($ind.tiers | Where-Object { -not $_.method_of } | ForEach-Object { $groundNameOf[$_.key] })
    if (@($seen | Select-Object -Unique).Count -ne $seen.Count) { throw "deposit industry '$($ind.id)': two rungs share one ground name" }
}
function RungNameLoc($t, [string]$vb) {
    if (-not $t.vanilla_pm) {
        $m = [regex]::Match([string]$t.name, '^(.*) \(([^()]*)\)$')
        if (-not $m.Success -or $m.Groups[1].Value -ne $vanEn[$vb]) { return [string]$t.name }   # a minted rung outside the pattern: English as authored
        return "@@VB:$vb@@ ($($m.Groups[2].Value))"   # a minted rung: the building translated, its new method English
    }
    $want = "$($vanEn[$vb]) ($($vanEn2[$t.vanilla_pm]))"
    if ($t.name -ne $want) { throw "rung $($t.key): config name '$($t.name)' is not vanilla's '$want' - its translated name would say something else" }
    if ($groundTokenOf.ContainsKey($t.key)) { return $groundTokenOf[$t.key] }   # a tiered deposit (above): after the check, so the book's name is still held to vanilla's
    return "@@VB:$vb@@ ($D$($t.vanilla_pm)$D)"
}
# a main method's name: the vanilla method's own key where the rung IS a vanilla method (translated by the game), else the English name
function PmNameLoc($t) {
    if ($t.vanilla_pm -and $t.vanilla_pm -ne $t.pm_key) {
        if ($t.pm_name -ne $vanEn2[$t.vanilla_pm]) { throw "rung $($t.key): pm_name '$($t.pm_name)' is not vanilla's '$($vanEn2[$t.vanilla_pm])' for $($t.vanilla_pm)" }
        return "$D$($t.vanilla_pm)$D"
    }
    return [string]$t.pm_name
}
# the vanilla methods' English names, for the two checks above (one pass over the English loc)
$pmKeys = @{}; foreach ($ind in $cfg.industries) { if (-not $ind.disabled) { foreach ($t in $ind.tiers) { if ($t.vanilla_pm) { $pmKeys[$t.vanilla_pm] = $true } } } }
$vanEn2 = @{}
foreach ($f in Get-ChildItem -Path (Join-Path $Game 'localization\english') -Recurse -Filter *.yml) {
    foreach ($line in [System.IO.File]::ReadAllLines($f.FullName)) {
        # ⚠ the class takes a HYPHEN: one vanilla method key has one (pm_ammonia-soda_process), and vanilla's own loc references such keys ($pan-nationalism$)
        if ($line -match '^\s*([A-Za-z_0-9.-]+):\d*\s*"(.*)"\s*$' -and $pmKeys.ContainsKey($Matches[1])) { $vanEn2[$Matches[1]] = $Matches[2] }
    }
}

foreach ($ind in $cfg.industries) {
    if ($ind.disabled) { continue }   # leave vanilla (no split); config keeps the data for later
    $tierNo = 0
    $indBld = @()
    # THE ANCHOR TIER: the one that reuses the vanilla building key, so vanilla's `has_building` and
    # history references keep matching. It is the lowest-era tier carrying a vanilla_pm — NOT tiers[0],
    # which since the era-0 rungs were switched on is an invented key. See the genByBase note below.
    $anchor = ($ind.tiers | Where-Object { $null -ne $_.vanilla_pm -and -not $_.method_of } | Sort-Object { [int]$_.era } | Select-Object -First 1)
    if ($null -eq $anchor) { $anchor = $ind.tiers[0] }
    $anchorKey = $anchor.key
    # ⭐ A RUNG MAY BE A SECOND MAIN METHOD OF THE RUNG BELOW (the six merges, BALANCE_FRAMEWORK §10.91.2): a tier carrying
    # `method_of = <host key>` emits NO building, its main method joins the HOST's main group, and the method itself is gated by the
    # rung's own technology (vanilla's switch). The host's group lists its own method first, so the host builds on its own recipe.
    $methodsOf = @{}
    foreach ($t in $ind.tiers) {
        if (-not $t.method_of) { continue }
        $h = @($ind.tiers | Where-Object { $_.key -eq $t.method_of })
        if ($h.Count -ne 1) { throw "method_of: $($t.key) names host '$($t.method_of)', which is not one rung of $($ind.id)" }
        if ($h[0].method_of) { throw "method_of: $($t.key)'s host $($t.method_of) is itself a method of another rung - one step per building" }
        if (-not $t.tech) { throw "method_of: $($t.key) has no technology to gate its method" }
        # a cloned industry (the mod 1.2 book's deposits) takes a VARIANT only (BALANCE_FRAMEWORK 10.148: the sail fleets' steam switch): the
        #   host's own main group lists it beside the host's method (below), and the cloned block names that group, so nothing else changes
        if ($ind.clone_from_vanilla -and -not ($t.variant -and $ind.deposit)) { throw "method_of: $($ind.id) is a cloned industry - only a deposit's variant is supported (10.148)" }
        if (-not $methodsOf.ContainsKey($t.method_of)) { $methodsOf[$t.method_of] = @() }
        $methodsOf[$t.method_of] += $t
    }
    foreach ($t in $ind.tiers) {
        $tierNo++

        # inputs/output_qty are actual volumes; the builder emits them directly.
        $outGood = if ($t.output_good) { $t.output_good } else { $ind.output_good }
        $Oval = [double]$t.output_qty * $prices[$outGood]
        # a rung may make more than one good (a deposit rung of the mod 1.2 book: the whaling station's meat beside its oil): `extra_outputs`
        if ($null -ne $t.extra_outputs) { foreach ($xo in $t.extra_outputs.PSObject.Properties) { $Oval += [double]$xo.Value * $prices[$xo.Name] } }
        $wage = if ($null -ne $t.wage_pct) { [double]$t.wage_pct } else { 0.25 }   # wages as fraction of TOTAL cost (input goods + wages); default 0.25 (BALANCE_FRAMEWORK §1) - a simplistic convention, not a realistic wage (see the header)

        # ---- PM ----
        # §10.60 graded port factorisation: workforce/effect multipliers, 1 for every unfactored tier.
        $wfM = if ($null -ne $t.workforce_mult) { [double]$t.workforce_mult } else { 1.0 }
        $fxM = if ($null -ne $t.effect_mult) { [double]$t.effect_mult } else { 1.0 }
        # the method's icon: the mod's own picture where art\production_method_icons has one (emit_method_icons.mjs writes the DDS,
        # POLISH_1_0.md R10), else the book's (vanilla's own method icon; a minted method carries the method below's)
        $pmTexture = $t.texture
        if (Test-Path -LiteralPath (Join-Path $repo "art\production_method_icons\$($t.pm_key).png")) {
            $pmTexture = "gfx/interface/icons/production_method_icons/zzz_pm_rehaul_$($t.pm_key).dds"
        }
        $pm = @("$($t.pm_key) = {", "`ttexture = `"$pmTexture`"")
        # a merged rung's method is gated by the rung's own technology (the building that carries it is the host's)
        if ($t.method_of) { $pm += "`tunlocking_technologies = { $($t.tech) }" }
        # VANILLA'S ELECTRICITY GATE: every vanilla method that consumes electricity (30 of 30) carries `required_input_goods =
        # electricity`, which stops the building being built, or the method being chosen, in a state without electricity. This writer
        # rebuilds a main method from the book's recipe fields and dropped it until 2026-10-26 (textile t3, explosives t3, steel t3,
        # motor t2, art academy t3 could be built anywhere; the user's catch). lint_pm_combos check 9 holds the rule over every method.
        if ($t.inputs.PSObject.Properties.Name -contains 'electricity' -and [double]$t.inputs.electricity -gt 0) { $pm += "`trequired_input_goods = electricity" }
        # state modifiers (workforce-scaled): pollution + infrastructure (ports/railways produce infra).
        $stateMods = @()
        if ([double]$t.pollution -gt 0) { $stateMods += "state_pollution_generation_add = $(QtyMul $t.pollution $fxM)" }
        if ($null -ne $t.state_infrastructure) { $stateMods += "state_infrastructure_add = $(QtyMul $t.state_infrastructure $fxM)" }
        if ($stateMods.Count -gt 0) {
            $pm += "`tstate_modifiers = {","`t`tworkforce_scaled = {"
            foreach ($sm in $stateMods) { $pm += "`t`t`t$sm" }
            $pm += "`t`t}","`t}"
        }
        # country modifiers: shipyards grant naval capacity (country_ship_construction_add) from the SAME
        # PM that makes clippers/steamers — dropping it silently breaks building/maintaining navies.
        # country_effects (a deposit rung's: gold's minting, make_deposit_config --country-effects; landmine L57) - the same block.
        $countryMods = @()
        if ($null -ne $t.ship_construction) { $countryMods += "country_ship_construction_add = $(QtyMul $t.ship_construction $fxM)" }
        if ($null -ne $t.country_effects) { foreach ($ce in $t.country_effects.PSObject.Properties) { $countryMods += "$($ce.Name) = $(QtyMul $ce.Value $fxM)" } }
        if ($countryMods.Count -gt 0) {
            $pm += "`tcountry_modifiers = {","`t`tworkforce_scaled = {"
            foreach ($cm in $countryMods) { $pm += "`t`t`t$cm" }
            $pm += "`t`t}","`t}"
        }
        $pm += "`tbuilding_modifiers = {","`t`tworkforce_scaled = {"
        # EXACT VOLUMES FOR EVERY TIER (user-ruled 2026-08-17): the config's solved volumes emit
        # VERBATIM. The legacy [int] cast quietly shipped 42 where the model said 42.3, so the game ran
        # a slightly different recipe from every solver, linter and UI figure — worst on low-volume
        # goods. QtyMul emits integers bare and fractions to 3 dp, so integer configs stay byte-stable.
        $actualI = 0.0
        foreach ($p in $t.inputs.PSObject.Properties) {
            $actualI += [double]$p.Value * $prices[$p.Name]
            $pm += "`t`t`tgoods_input_$($p.Name)_add = $(QtyMul $p.Value 1)"
        }
        $pm += "`t`t`tgoods_output_$($outGood)_add = $(QtyMul $t.output_qty 1)"
        if ($null -ne $t.extra_outputs) { foreach ($xo in $t.extra_outputs.PSObject.Properties) { $pm += "`t`t`tgoods_output_$($xo.Name)_add = $(QtyMul $xo.Value 1)" } }
        $pm += "`t`t}"
        # employment (level_scaled). Some buildings carry NO base-PM employment (e.g. the art academy: jobs live
        # in its ownership PMG, kept as a secondary), so omit the block entirely when employment is empty.
        $empProps = if ($null -ne $t.employment) { @($t.employment.PSObject.Properties) } else { @() }
        if ($empProps.Count -gt 0) {
            $pm += "`t`tlevel_scaled = {"
            # §10.60: multiplied employment stays whole by construction (the 0.1/0.1/0.1/0.2/0.2 set was
            # chosen so every profession lands >=10/level — the EMPLOYMENT_PROPORTIONALITY_LIMIT hazard);
            # throw rather than silently rounding if a config edit ever breaks that.
            foreach ($e in $empProps) {
                $ev = [math]::Round([double]$e.Value * $wfM, 6)
                if ($ev -ne [math]::Floor($ev)) { throw "workforce_mult $wfM on $($t.key) leaves fractional employment $($e.Name)=$ev - adjust the multiplier or the employment (§10.60)" }
                $pm += "`t`t`tbuilding_employment_$($e.Name)_add = $([int]$ev)"
            }
            $pm += "`t`t}"
        }
        if ($pmWageTarget.ContainsKey($t.pm_key) -and $pmWageTarget[$t.pm_key] -ne 0) {
            $pm += "`t`tunscaled = {", "`t`t`tbuilding_minimum_wage_mult = $(QtyMul $pmWageTarget[$t.pm_key] 1)", "`t`t}"
        }
        if ($pmWageTarget.ContainsKey($t.pm_key)) { $pmWageTargetUsed[$t.pm_key] = $true }
        $pm += "`t}"
        if ($null -ne $t.required_input_goods) { $pm += "`trequired_input_goods = $($t.required_input_goods)" }
        $pm += "}",""
        $pmOut += $pm
        # the recipe under its most basic secondary methods (§10.93): its own goods plus theirs - for every rung but the mandated ones, its own
        $basicI = $actualI + (BasicGoodsValue $t.key 'in'); $basicO = $Oval + (BasicGoodsValue $t.key 'out')
        $actualBe = if ($basicO -gt 0) { $basicI / (1 - $wage) / $basicO * 100 } else { 0 }   # actual FULL break-even (total cost = goods/(1-wage)), for the summary

        # ---- PMG (single main PM; a host also lists the methods merged into it, after its own) ----
        if ($t.method_of) {
            # no group and no building of its own: the method lives in the host's main group. Loc for the method only.
            $locBody += " $($t.pm_key):0 `"$(PmNameLoc $t)`""
            $locBody += " $($t.key)_pmr_short:0 `"Tier $([int]$t.era). $(RungNameLoc $t $anchorKey)`""   # the rung's short name, which research texts use (2026-10-21; with its tier since 2026-10-29)
            if ($ind.follows_be -ne $false -and -not $ind.no_mass_be) { $tierMap += "$($t.pm_key) $tierNo $($t.target_be) $(Fmt $wage)" }
            $summary += [pscustomobject]@{ Building="$($t.key) (method of $($t.method_of))"; Tier=$tierNo; TargetBE=$t.target_be; ActualBE=[math]::Round($actualBe) }
            continue
        }
        $mainPms = @($t.pm_key)
        if ($methodsOf.ContainsKey($t.key)) { foreach ($mt in $methodsOf[$t.key]) { $mainPms += $mt.pm_key } }
        $pmgOut += "$($t.pmg_key) = {","`ttexture = `"gfx/interface/icons/generic_icons/mixed_icon_base.dds`"","`tproduction_methods = { $($mainPms -join ' ') }","}",""

        # ---- Building ----
        if ($ind.clone_from_vanilla) {
            # copy the vanilla block, swap only key/tech/PMGs/(construction); keep all special engine fields.
            $baseKey = $ind.tiers[0].key
            if (-not $vanBld.ContainsKey($baseKey)) { throw "clone_from_vanilla: vanilla building '$baseKey' not found in owned files for industry '$($ind.id)'" }
            $pmgTokens = @($t.pmg_key) + @($ind.secondary_pmgs)
            $reqCon = if ($null -ne $t.building_cost) { [int]$t.building_cost } else { $null }   # $null => keep vanilla required_construction
            $clonedBld = New-ClonedBuilding $vanBld[$baseKey] $t.key $baseKey $t.tech $pmgTokens $reqCon
            # Per-tier ai_value on CLONED tiers too (F66 addendum): vanilla port/railway carry no scalar
            # ai_value, so a cloned tier competes at the engine default 1000 (NAI
            # PRODUCTION_BUILDING_BASE_VALUE) unless the config says otherwise. The F66 probe sets tiny
            # values on the e1+ port tiers to test whether ai_value reaches the per-overseas-state
            # provisioning term. Set-BuildingAiValue refuses complex blocks, so a vanilla conditional
            # ai_value (railway's Trans-Siberian block) is never mangled — it notes and skips instead.
            # ⚠ New-ClonedBuilding returns ONE STRING, not lines — split before the per-line helper, or
            # the "insert after element 0" lands AFTER the whole block, at file top level (caught on the
            # first emit: four ai_value = 50 orphans between buildings).
            if ($null -ne $t.ai_value) { $clonedBld = (Set-BuildingAiValue ($clonedBld -split "`n") ([int]$t.ai_value)) -join "`n" }
            $indBld += $clonedBld
            $indBld += ""
        } else {
            $b = $ind.building
            $bl = @("$($t.key) = {")
            # aliases (vanilla plural keys) belong ONLY to the building that reuses the vanilla key;
            # putting them on any other tier would be a duplicate-alias conflict. That is the ANCHOR
            # tier, not tier position 1 — an era-0 rung sits at position 1 and has an invented key.
            if ($null -ne $b.aliases -and $t.key -eq $anchorKey) { $bl += "`taliases = { $($b.aliases -join ' ') }" }
            # ⭐ A RUNG MAY SIT IN ITS OWN BUILDING GROUP AND MESH DENSITY (the craft rungs, BALANCE_FRAMEWORK §10.91.1): a craft
            # e0 is a 500-worker level in `bg_pmr_crafts` (no economy of scale, urbanization 2, infrastructure x1/10), with ten
            # times the levels per map model so the x10 levels do not multiply the models on the map. Absent = the industry's.
            $bgKey = if ($t.building_group) { $t.building_group } else { $b.building_group }
            $lpm = if ($null -ne $t.levels_per_mesh) { [int]$t.levels_per_mesh } else { [int]$b.levels_per_mesh }
            $bl += "`tbuilding_group = $bgKey","`ticon = `"$($b.icon)`"","`tcity_type = $($b.city_type)","`tlevels_per_mesh = $lpm"
            if ($null -ne $b.ai_nationalization_desire) { $bl += "`tai_nationalization_desire = $(Fmt $b.ai_nationalization_desire)" }
            # An era-0 rung carries NO technology on purpose (ROADMAP step 1): a bloomery forge and a
            # village joinery are what exists before industry, so they emit ungated like vanilla's own
            # logging camp. Omit the line entirely rather than writing an empty block.
            if ($null -ne $t.tech -and "$($t.tech)" -ne '') { $bl += "`tunlocking_technologies = { $($t.tech) }" }
            $bl += "`tproduction_method_groups = {","`t`t$($t.pmg_key)"
            # a rung may drop some of its industry's secondary groups (the craft rungs carry no automation, §10.91.1);
            # emit_secondaries strips the dropped groups' methods from the 1836 history, or the engine rejects the block
            $exclPmg = @(); if ($t.exclude_secondary_pmgs) { $exclPmg = @($t.exclude_secondary_pmgs) }
            foreach ($s in $ind.secondary_pmgs) { if ($exclPmg -contains $s) { continue }; $bl += "`t`t$s" }
            # required_construction: per-tier building_cost (construction points) if set, else the
            # building-level fallback (a raw number or a vanilla script-value name like construction_cost_high).
            $reqCon = if ($null -ne $t.building_cost) { [int]$t.building_cost } else { $b.required_construction }
            $bl += "`t}","`trequired_construction = $reqCon"
            if ($b.heavy_industry_law) { $bl += "`tpossible = {","`t`towner = {","`t`t`tNOT = {","`t`t`t`tOR = {","`t`t`t`t`thas_law_or_variant = law_type:law_industry_banned","`t`t`t`t`thas_law_or_variant = law_type:law_extraction_economy","`t`t`t`t}","`t`t`t}","`t`t}","`t}" }
            if ($b.coastal_only) { $bl += "`tpotential = {","`t`tis_coastal = yes","`t}" }
            # ai_value: per-tier override (editable in the UI) wins, else the building-level fallback.
            $aiv = if ($null -ne $t.ai_value) { $t.ai_value } elseif ($null -ne $b.ai_value) { $b.ai_value } else { $null }
            # ⭐ A CONDITIONAL ai_value (make_merge_config --ai-rule cond, user-ruled 2026-10-16): a merge host wants to be built like its own
            # rung until its owner holds the merged method's technology, then like the merged rung — vanilla's own idiom (03_mines.txt)
            if ($null -ne $t.ai_value_cond) {
                if ($null -eq $aiv) { throw "tier $($t.key): ai_value_cond without a base ai_value" }
                $cTech = [string]$t.ai_value_cond.tech; $cAdd = [int]$t.ai_value_cond.value - [int]$aiv
                if (-not $cTech) { throw "tier $($t.key): ai_value_cond has no tech" }
                $bl += "`tai_value = {","`t`tvalue = $([int]$aiv)","`t`tif = {","`t`t`tlimit = { owner ?= { has_technology_researched = $cTech } }","`t`t`tadd = $cAdd","`t`t}","`t}"
            }
            elseif ($null -ne $aiv) { $bl += "`tai_value = $([int]$aiv)" }
            $bl += "`townership_type = $($b.ownership_type)","`tbackground = `"$($b.background)`"","}",""
            $indBld += $bl
        }

        # ---- localization (shared body) ----
        # follows_be:false industries (ports, railways) stay on vanilla economics, so their name omits
        # the BE target (BE is not the design handle for them).
        # ⭐ THE LABEL IS THE RECIPE'S GOODS-ONLY BREAK-EVEN, AND IT SAYS SO (user-ruled 2026-09-18, ROADMAP step 8 P3).
        # It read ". BE target N%" and was wrong twice: the WORD ("target_be" is a config field that survives only as the
        # linter's drift guard — this number is computed from the EMITTED recipe), and the BASIS (it was WAGE-INCLUSIVE,
        # $actualI / (1 - $wage) / $Oval). The user wants "the factual recipe value-added BE, with wages ignored", which is
        # the same number x (1 - wage_pct) = x0.75 at the default: food e1 reads 49% where it used to read 65%.
        # ⚠ It is a property of the RECIPE at base prices. A player's building will differ - throughput, economy of scale,
        # company bonuses and any active secondary all move it. $actualBe (wage-inclusive) is kept for $summary and the
        # tier map, so tools/ladder_tiers.txt and lint_profitability.awk are untouched.
        # ⭐ SINCE 2026-10-03 IT IS THE RECIPE UNDER ITS MOST BASIC SECONDARY METHODS (§10.93, user-ruled): the methods a building runs
        # beside its main one by default are part of what it costs - Sewing Machines' recipe BE carries its mandated Mechanized Looms' tools.
        $goodsBe = if ($basicO -gt 0) { $basicI / $basicO * 100 } else { 0 }
        # A RELEASE build names no recipe break-even (POLISH_1_0.md R1/N1: "the final build also drops the recipe detail"); debug builds keep it.
        $beLabel = if ($Release -or $ind.follows_be -eq $false) { "" } else { ". Recipe BE $([math]::Round($goodsBe))%" }
        # ⚠ THE NUMBER A PLAYER READS IS THE ERA, NOT A POSITION. It used to be `$tierNo`, a 1-based count
        # of EMITTED tiers, which meant the same digit described different vintages in different industries:
        # the automotive industry's first building is era 3, and it shipped as "Tier 1". It also disagreed
        # with the UI (which labels by era) and with the config. The era is the design's own number and the
        # one every other surface uses, so it is what the name says. An industry legitimately starts at
        # "Era 3" or "Era 4" — that IS the statement, not a gap to hide.
        $eraNo = if ($null -ne $t.era) { [int]$t.era } else { $tierNo }
        # ⭐ THE GAME'S OWN TRANSLATIONS (2026-10-21, polish — the user: "when we simply multiply rungs and the official translation exists,
        # take it for all rungs; for genuinely new names, leave English"). A rung's name is "<vanilla building> (<vanilla method>)" — checked
        # here against the config's English `name` — so each language gets vanilla's own building name (a per-language token, resolved when
        # the loc is written: the rung-0 key overrides vanilla's, so it cannot reference itself) and a reference to the vanilla method's key.
        # A minted rung keeps its English method; "Tier N" and "Recipe BE" are the mod's own words and stay English.
        # ⭐ "TIER N", NOT "ERA N" (user-ruled 2026-10-21, POLISH_1_0.md Q8): "Era 2" read as the tech tree's Era II, and the game's eras
        # disagree with the rung's (Electrics "Era 2" on a tech-era-4 technology). The number is still the rung's narrative era. A craft rung
        # says so (U3): "Tier 0 craft. Textile Mills (Handsewn Clothes)".
        $tierWord = if ($t.craft) { "Tier $eraNo craft" } else { "Tier $eraNo" }
        $bldName = "$tierWord. $(RungNameLoc $t $anchorKey)$beLabel"
        # the BUILDING's name without "Recipe BE" (`<key>_pmr_bname`, below): the rung's short name, except a merged host's, which is its span
        $bldShort = "$tierWord. $(RungNameLoc $t $anchorKey)"
        # ⭐ EVERY MAIN GROUP IS TITLED "BASE", AS VANILLA TITLES ITS OWN (`$pm_base$`, translated in every language; user-agreed 2026-10-02).
        # It used to carry the rung's method name, which half-describes a merged building's group (two switchable methods in one group).
        $pmgName = "${D}pm_base$D"
        # ⭐ A MERGED BUILDING CARRIES A MIXED NAME (user, 2026-10-02: "merged industries should have a mixed name, e.g. 'era 1-2.
        # paper mills'"): the era span of its main methods and the building's own name without any one method's - "Era 1-2. Paper
        # Mills" - since it runs either. The recipe break-even is each method's, in era order ("Recipe BE 51%/43%").
        # A method name in the building's name would describe half of what it runs.
        # ⭐ A HOST WHOSE SECOND METHODS ARE ALL VARIANTS (§10.108.2: bronze cannons beside cannons, same tier, same input value) is NOT a merged
        #   building: it keeps the ordinary rung name with ONE break-even ("the building's name carries one figure"; GAME_UPDATE_1_15 U59).
        if ($methodsOf.ContainsKey($t.key) -and @($methodsOf[$t.key] | Where-Object { -not $_.variant }).Count -gt 0) {
            $mts = @($methodsOf[$t.key] | Sort-Object { [int]$_.era })
            $eraSpan = @($eraNo) + @($mts | ForEach-Object { [int]$_.era })
            $baseName = ($t.name -replace '\s*\([^()]*\)\s*$', '').Trim()
            if (-not $baseName) { throw "merged host $($t.key): cannot derive a building name from '$($t.name)'" }
            $bes = @([math]::Round($goodsBe))
            foreach ($mt in $mts) {
                $mtGood = if ($mt.output_good) { $mt.output_good } else { $ind.output_good }
                $mtO = [double]$mt.output_qty * $prices[$mtGood] + (BasicGoodsValue $mt.key 'out'); $mtI = BasicGoodsValue $mt.key 'in'
                foreach ($p in $mt.inputs.PSObject.Properties) { $mtI += [double]$p.Value * $prices[$p.Name] }
                $bes += [math]::Round($(if ($mtO -gt 0) { $mtI / $mtO * 100 } else { 0 }))
            }
            $beM = if ($Release -or $ind.follows_be -eq $false) { "" } else { ". Recipe BE $(($bes | ForEach-Object { "$_%" }) -join '/')" }
            if ($baseName -ne $vanEn[$anchorKey]) { throw "merged host $($t.key): its name '$baseName' is not vanilla's English '$($vanEn[$anchorKey])' for $anchorKey - the translated name would describe another building" }
            # a span whose ends are equal reads one tier (a variant beside a merged method would sit at the host's own tier)
            $spanTxt = if ($eraSpan[0] -eq $eraSpan[-1]) { "$($eraSpan[0])" } else { "$($eraSpan[0])-$($eraSpan[-1])" }
            $bldName = "Tier $spanTxt. @@VB:$anchorKey@@$beM"
            $bldShort = "Tier $spanTxt. @@VB:$anchorKey@@"
        }
        $locBody += " $($t.key):0 `"$bldName`""
        $locBody += " $($t.key)_lens_option:0 `"@@LENS:$($anchorKey):$($t.key)@@`""
        # ⭐ THE RUNG'S SHORT NAME (2026-10-21): "<vanilla building> (<vanilla method>)" per language, without "Recipe BE" — what a research
        #   entry calls this rung (tools/emit_research_events.mjs shortName; the company and throughput modifiers read `_pmr_bname` since
        #   2026-11-08, below). ⭐ WITH ITS TIER since 2026-10-29 (POLISH P4, the user on the Militarized Industry principle: "why some of
        #   these say 'tier N', and some don't?"): vanilla's own texts name a rung-0 key, which resolves to the full building name "Tier 0. Arms
        #   Industries (Muskets)", so the short name carries the same "Tier N." / "Tier 0 craft." and one rung reads the same everywhere.
        $locBody += " $($t.key)_pmr_short:0 `"$tierWord. $(RungNameLoc $t $anchorKey)`""
        # ⭐ THE BUILDING'S SHORT NAME (2026-11-08, the 1.15 playtest on Erste Brünner: "either really only provides bonuses to lower tiers of
        #   textile factories, or is worded weirdly"): a throughput modifier acts on a BUILDING, every method it runs, so its name is the
        #   building's: a merged host reads its span ("Tier 2-3. Textile Mills"), where `_pmr_short` names its own method only ("Tier 2. Textile
        #   Mills (Sewing Machines)") — right for a research mark that counts the method, wrong for a bonus that also reaches the merged tier.
        #   Read by tools/emit_companies.mjs and tools/emit_vanilla_refs.mjs; equal to `_pmr_short` on every other building.
        $locBody += " $($t.key)_pmr_bname:0 `"$bldShort`""
        $locBody += " $($t.pmg_key):0 `"$pmgName`""
        $locBody += " $($t.pm_key):0 `"$(PmNameLoc $t)`""

        # ---- tier map + summary ---- (columns: pm tier target_be wage_pct; linter reads all four)
        # The hard linter ladder covers only the core manufacturing chains. New-economy industries
        # (no_mass_be: power/port/railway) are excluded: ports/railways stay on vanilla economics, and
        # power's tiny volumes (output 25) miss its BE target by a few pp on integer rounding by design.
        if ($ind.follows_be -ne $false -and -not $ind.no_mass_be) { $tierMap += "$($t.pm_key) $tierNo $($t.target_be) $(Fmt $wage)" }
        $summary += [pscustomobject]@{ Building=$t.key; Tier=$tierNo; TargetBE=$t.target_be; ActualBE=[math]::Round($actualBe) }
    }
    # ⚠ KEYED BY THE TIER THAT REUSES THE VANILLA BUILDING KEY - which is NOT tiers[0].
    # It was tiers[0] until the era-0 rungs were switched on (2026-08-11). An era-0 tier is an INVENTED
    # key (building_food_industry_artisanal), so keying on it meant the vanilla `building_food_industry`
    # block matched nothing, was copied through verbatim, AND our set was appended by the no-anchor
    # fallback below - two definitions of the same key in one file. The game does not crash: it logs
    # `gamedatabase.h: Duplicated key ... will not be created` and keeps the VANILLA one, so the mod
    # silently ships vanilla's building for all 9 industries that have an era-0 rung.
    # $anchorKey is computed at the top of this industry loop (the lowest-era tier with a vanilla_pm).
    $genByBase[$anchorKey] = ($indBld -join "`n")
    $genFileOf[$anchorKey] = if ($ind.source_file) { $ind.source_file } else { $defaultSrc }
}

# --- write files ---
$noBom = New-Object System.Text.UTF8Encoding($false)   # tool files (ladder_tiers)
$bom   = New-Object System.Text.UTF8Encoding($true)    # game content (common/*, localization) - matches vanilla
# ⭐ THE EMIT TRACE (landmine L58, FINDINGS F298): from here to the lints every node emitter logs the files it reads and writes
#   (tools\emit_trace.mjs, a preload; WriteText logs this script's own); lint_emit_trace.mjs then fails the build if an emitter wrote over an
#   earlier emitter's file without reading it. The variables are cleared before the lints, and again at the script's start in case a build died.
$emitTrace = Join-Path $env:TEMP ("pmr_emit_trace_{0}.log" -f $PID)
Remove-Item -LiteralPath $emitTrace -ErrorAction SilentlyContinue
$env:PMR_EMIT_TRACE = $emitTrace
$env:NODE_OPTIONS = "--import " + ([System.Uri](Join-Path $PSScriptRoot "emit_trace.mjs")).AbsoluteUri
function WriteText($rel, $text, $enc) {
    $path = Join-Path $repo $rel
    $dir = Split-Path $path -Parent
    if (-not (Test-Path $dir)) { New-Item -ItemType Directory -Force -Path $dir | Out-Null }
    [System.IO.File]::WriteAllText($path, $text, $enc)
    if ($env:PMR_EMIT_TRACE) { [System.IO.File]::AppendAllText($env:PMR_EMIT_TRACE, "W`tbuild.ps1`t$path`n") }
}
$pmWageTargetUnused = @($pmWageTarget.Keys | Where-Object { -not $pmWageTargetUsed.ContainsKey($_) })
if ($pmWageTargetUnused.Count) { throw "pm_wage_target names $($pmWageTargetUnused.Count) method(s) that are not the mod's own main methods: $(($pmWageTargetUnused | Sort-Object | Select-Object -First 8) -join ', ')" }
if ($pmWageTarget.Count) { Write-Host "pm_wage_target: building_minimum_wage_mult on $(@($pmWageTarget.Values | Where-Object { $_ -ne 0 }).Count) main method(s)" }
WriteText "$modRel\common\production_methods\zzz_pm_rehaul_01_industry.txt"        (($pmOut  -join "`n") + "`n") $bom
WriteText "$modRel\common\production_method_groups\zzz_pm_rehaul_01_industry.txt"  (($pmgOut -join "`n") + "`n") $bom
# Linter tier map: canonical build writes the committed tools\ladder_tiers.txt; alternate builds
# (-DryRun/-SaveTo) write a throwaway temp copy so they never mutate the committed file.
if ($isAlt) {
    $ladderPath = Join-Path ([System.IO.Path]::GetTempPath()) "pm_ladder_$PID.txt"
    [System.IO.File]::WriteAllText($ladderPath, (($tierMap -join "`n") + "`n"), $noBom)
} else {
    WriteText 'tools\ladder_tiers.txt' (($tierMap -join "`n") + "`n") $noBom
    $ladderPath = Join-Path $repo 'tools\ladder_tiers.txt'
}

# --- buildings: REPLACE each OWNED vanilla buildings file (same filename) ---
# V3 rejects a redefined building key that comes from a different file, so the mod must OWN the whole
# file. We own 01_industry.txt (manufacturing) plus any industry's source_file (in the canon only the art
# academy's 06_urban_center; the retired port/railway books also named 11_private_infrastructure). For each owned file: copy vanilla, swap each of
# OUR base building blocks (that belong to that file) for our (base + tier) set, keep everything else
# verbatim; append any of our new industries that have no vanilla anchor in that file.
# ai_value overrides for PRESERVED buildings in owned files (config top-level building_ai_value map).
$aiMap = @{}
if ($cfg.building_ai_value) { foreach ($p in $cfg.building_ai_value.PSObject.Properties) { $aiMap[$p.Name] = [int]$p.Value } }
foreach ($rel in $ownedRels) {
    $relWin = $rel -replace '/','\'
    $vanLines = Get-Content -LiteralPath (Join-Path $Game $relWin)
    $bOut = New-Object System.Collections.Generic.List[string]
    $bOut.Add($genHeader.TrimEnd())
    $emitted = @{}; $i = 0
    while ($i -lt $vanLines.Count) {
        $line = $vanLines[$i]
        if ($line -match '^(building_[A-Za-z0-9_]+)\s*=\s*\{') {
            $bkey = $Matches[1]
            $blk = New-Object System.Collections.Generic.List[string]; $depth = 0
            do {
                $l = $vanLines[$i]
                $depth += ([regex]::Matches($l, '\{')).Count - ([regex]::Matches($l, '\}')).Count
                $blk.Add($l); $i++
            } while ($i -lt $vanLines.Count -and $depth -gt 0)
            if ($genByBase.ContainsKey($bkey) -and $genFileOf[$bkey] -eq $rel) { $bOut.Add($genByBase[$bkey]); $emitted[$bkey] = $true }
            elseif ($aiMap.ContainsKey($bkey)) { foreach ($bl2 in (Set-BuildingAiValue $blk $aiMap[$bkey])) { $bOut.Add($bl2) } }   # preserved building + ai_value override (trade center, …)
            else { foreach ($bl2 in $blk) { $bOut.Add($bl2) } }
        } else { $bOut.Add($line); $i++ }
    }
    foreach ($bk in $genByBase.Keys) { if ($genFileOf[$bk] -eq $rel -and -not $emitted.ContainsKey($bk)) { Write-Output "note: $bk has no vanilla base building in $rel - appending as a new industry (expected for split-out chains, e.g. the steamer shipyard)"; $bOut.Add($genByBase[$bk]) } }
    WriteText "$modRel\$relWin" (($bOut -join "`n") + "`n") $bom
}

# --- pop_needs -----------------------------------------------------------------------------------
# The emitter itself lives near the top of this script (Write-PopNeedWeights), ABOVE the -ControlOnly
# short-circuit, so the vanilla control arm can carry this one change and nothing else. See it there
# for what it does and why the file is not emitted at all when no multiplier is configured.
Write-PopNeedWeights $cfg $Game $modAbs $genHeader $modRel

# ⭐ AN EXTERNAL AI MOD MERGED INTO THE BUILD (config `external_ai`, tools/emit_external_ai.mjs; first book 1.2.d6a, Kuromi's AI 8.0, the user
#   2026-12-02). Stage base: its files on VANILLA paths go into the build now, before every emitter that reads those paths (the reference fix,
#   the construction target, the subsidy trio below), and its REPLACEd administrative strategies are spliced into vanilla's
#   01_admin_strategies.txt in $extBaseDir, which the subsidy policy below then edits instead of vanilla's. Stage post runs after the last
#   content emitter. A book without `external_ai` -> nothing, and both sources below stay vanilla's.
$extBaseDir = $null
if ($cfg.external_ai) {
    $extBaseDir = Join-Path ([System.IO.Path]::GetTempPath()) ("pmr_ext_base_" + (Split-Path $modAbs -Leaf))
    if (Test-Path -LiteralPath $extBaseDir) { Remove-Item -LiteralPath $extBaseDir -Recurse -Force }
    & node (Join-Path $PSScriptRoot 'emit_external_ai.mjs') $modAbs $cfgPath --stage base --base-dir $extBaseDir
    if ($LASTEXITCODE -ne 0) { throw "emit_external_ai.mjs --stage base failed (exit $LASTEXITCODE) - the external AI would not be merged." }
}

# --- ai_strategies: REPLACE 01_admin_strategies.txt to control AI SUBSIDY POLICY ------------------
# The `subsidies` block inside an ai_strategy is the AI's subsidy DECISION RULE (must_have /
# wants_to_have / nice_to_have) - NOT a per-building flag. It is the only durable way to make the AI
# subsidize a building: the AI re-scores subsidies continuously (defines NAI SUBSIDIZE_*), so a scripted
# `set_subsidized` would simply be undone on its next pass.
# WHY THIS FILE: we own the ADMINISTRATIVE strategies (all 7 live in this one ~655-line file) rather than
# ai_strategy_default (a single ~8790-line block) - a 13x smaller patch surface. Every AI country always
# runs exactly one administrative strategy (ai_strategy_industrial_expansion has no `possible` gate, so it
# is always available), so covering all 7 covers everyone.
# TRIO RESTATEMENT: it is unclear whether a typed strategy's `subsidies` MERGES with ai_strategy_default's
# per key or REPLACES it wholesale, so we restate the default's power_plant/railway/port = must_have in
# every block we write. That is a no-op under merge and correct under replace.
# Config: top-level `building_subsidies` map, building key -> vanilla|none|nice_to_have|wants_to_have|must_have.
#   vanilla (or absent) = emit nothing for that building (its vanilla entries stand)
#   none                = suppress it (drop the key from every block we write)
$SUBSIDY_ENUM = @('nice_to_have','wants_to_have','must_have')
# depth-1 `subsidies = { … }` helpers: read its building->value entries, and strip the whole block out.
function Get-SubsidyEntries($blk) {
    $out = [ordered]@{}; $d = 0; $inb = $false
    foreach ($l in $blk) {
        if (-not $inb -and $l -match '^\s*subsidies\s*=\s*\{') { $inb = $true; $d = 0 }
        if ($inb) {
            $d += ([regex]::Matches($l,'\{')).Count - ([regex]::Matches($l,'\}')).Count
            if ($l -match '^\s*(building_[A-Za-z0-9_]+)\s*=\s*([a-z_]+)') { $out[$Matches[1]] = $Matches[2] }
            if ($d -le 0) { $inb = $false }
        }
    }
    return $out
}
function Test-HasSubsidyBlock($blk) {
    foreach ($l in $blk) { if ($l -match '^\s*subsidies\s*=\s*\{') { return $true } }
    return $false
}
function Remove-SubsidyBlock($blk) {
    $out = New-Object System.Collections.Generic.List[string]; $d = 0; $inb = $false
    foreach ($l in $blk) {
        if (-not $inb -and $l -match '^\s*subsidies\s*=\s*\{') { $inb = $true; $d = 0 }
        if ($inb) {
            $d += ([regex]::Matches($l,'\{')).Count - ([regex]::Matches($l,'\}')).Count
            if ($d -le 0) { $inb = $false }
            continue
        }
        $out.Add($l)
    }
    return $out
}
$subMap = @{}
if ($cfg.building_subsidies) {
    foreach ($p in $cfg.building_subsidies.PSObject.Properties) {
        $v = [string]$p.Value
        if ([string]::IsNullOrWhiteSpace($v) -or $v -eq 'vanilla') { continue }
        if ($v -ne 'none' -and $SUBSIDY_ENUM -notcontains $v) {
            throw "building_subsidies: '$($p.Name)' = '$v' is invalid (expected vanilla|none|nice_to_have|wants_to_have|must_have)"
        }
        $subMap[$p.Name] = $v
    }
}
# --- CONDITIONAL subsidies (config `subsidy_conditional`, EXPERIMENTAL 2026-08-16) --------------
# The subsidies block itself is a flat map (no per-entry triggers — goods_stances has them, subsidies
# does not), so conditionality is expressed the way the engine expresses ALL conditional AI behaviour:
# STRATEGY VARIANTS. Each admin strategy is emitted twice — the BASE keeps the building_subsidies map
# (which should carry the mandate, e.g. early ports = must_have), and a `<name>_pmr_mature` variant
# applies `retire_overrides` on top. The two carry MUTUALLY EXCLUSIVE `possible` gates (base = original
# possible AND NOT retire_trigger; variant = original possible AND retire_trigger), so exactly one of
# the pair is available at any time — if the AI re-evaluates strategies it MUST switch, and if it never
# does, the design degrades to a permanent base mandate rather than to nothing.
# ⚠ `retire_trigger` is raw script pasted into the possible blocks — keep it to constructs vanilla
# itself uses inside ai_strategies (any_scope_building / is_building_type / count >=), and remember a
# broken trigger fails SILENT-PERMISSIVE or SILENT-RESTRICTIVE, not loudly: check error.log on load.
$subCond = $cfg.subsidy_conditional
if ($subCond) {
    if (-not $subCond.retire_trigger -or -not $subCond.retire_overrides) {
        throw "subsidy_conditional needs both retire_trigger and retire_overrides"
    }
    foreach ($p in $subCond.retire_overrides.PSObject.Properties) {
        $v = [string]$p.Value
        if ($v -ne 'none' -and $SUBSIDY_ENUM -notcontains $v) { throw "subsidy_conditional.retire_overrides: '$($p.Name)' = '$v' invalid" }
    }
    # Optional THIRD class (2026-08-16, user design): countries in SOMEONE ELSE'S market are exempt
    # from the mandate entirely (their overseas access rides the market owner's merchant marine).
    # exempt_trigger is the OUT-OF-CLASS condition (e.g. NOT = { ROOT.market.owner ?= ROOT } —
    # vanilla's own market-ownership idiom, 02_coffee_and_milk.txt); exempt_overrides its map.
    if ($subCond.exempt_trigger -and -not $subCond.exempt_overrides) { throw "subsidy_conditional.exempt_trigger needs exempt_overrides" }
    if ($subCond.exempt_overrides) {
        foreach ($p in $subCond.exempt_overrides.PSObject.Properties) {
            $v = [string]$p.Value
            if ($v -ne 'none' -and $SUBSIDY_ENUM -notcontains $v) { throw "subsidy_conditional.exempt_overrides: '$($p.Name)' = '$v' invalid" }
        }
    }
    # Optional: emit the merchant-marine share script values the retire_trigger can reference.
    # pmr_port_mm_excess >= 0  <=>  (t2+ ports' occupancy-weighted merchant_marine output)
    # >= retire_share x (all port tiers' output). Coefficients are the CONFIG's own per-tier
    # output_qty, read at build time - a re-solve flows through automatically. The SV-in-trigger
    # construct is the research bars' own shipped idiom (pmr_mob_share >= 0.5).
    if ($subCond.retire_share -or $subCond.coverage_share) {
        $portInd = $cfg.industries | Where-Object { $_.id -eq 'port' }
        if (-not $portInd) { throw "subsidy_conditional share values need a 'port' industry in the config" }
        $share = if ($subCond.retire_share) { [double]$subCond.retire_share } else { 0.5 }
        if ($share -le 0 -or $share -ge 1) { throw "subsidy_conditional.retire_share must be in (0,1)" }
        $inv = [Math]::Round(1.0 / $share, 4)
        # invariant formatting inline - Format-Qty is defined later in this straight-line script,
        # and a Russian-locale comma in a script value would be a silent parse failure
        $fmtN = { param($v) $d = [double]$v
            if ($d -eq [math]::Truncate($d)) { return ([long]$d).ToString([System.Globalization.CultureInfo]::InvariantCulture) }
            return $d.ToString('0.####', [System.Globalization.CultureInfo]::InvariantCulture) }
        $sv = New-Object System.Collections.Generic.List[string]
        $sv.Add(($genHeader.TrimEnd()))
        $tierKeys = @($portInd.tiers | ForEach-Object { $_.key })
        # THE COVERAGE SET — which port tiers count toward retiring the mandate (user-corrected
        # 2026-08-16 twice, §10.60.3): "the subsidies stop only when the LIKELY-TO-BE-PROFITABLE
        # ports are enough by themselves to cover the MM demand. Steamer t1 is not one of them."
        # So the set is EXPLICIT in the config (`coverage_tiers` — canonical: industrial/modern/
        # motor), validated against the port tiers, never a derivation: "above the lowest era"
        # wrongly included the steam stub, and profitability is a design judgement the config
        # states, not a rule the builder can infer. Fallback without the key: modern+motor (the
        # F65-measured pair), the conservative direction (mandate lasts longer).
        $modernSet = if ($subCond.coverage_tiers) {
            foreach ($ck in $subCond.coverage_tiers) {
                if ($tierKeys -notcontains $ck) { throw "subsidy_conditional.coverage_tiers: '$ck' is not a port tier key (have: $($tierKeys -join ', '))" }
            }
            @($subCond.coverage_tiers)
        } else { @('building_port_modern', 'building_port_motor') }
        foreach ($t in $portInd.tiers) {
            $svName = 'pmr_mm_' + ($t.key -replace '^building_', '')
            $sv.Add("$svName = {")
            $sv.Add("`tvalue = 0")
            $sv.Add("`tevery_scope_building = {")
            $sv.Add("`t`tlimit = { is_building_type = $($t.key) }")
            $sv.Add("`t`tadd = { value = this.level  multiply = occupancy }")
            $sv.Add("`t}")
            $sv.Add("`tmultiply = $(& $fmtN $t.output_qty)")
            $sv.Add("}")
        }
        if ($subCond.retire_share) {
            $sv.Add("# excess >= 0  <=>  modern share of port merchant-marine output >= $share")
            $sv.Add("pmr_port_mm_excess = {")
            $first = $true
            foreach ($t in $portInd.tiers) {
                if ($modernSet -notcontains $t.key) { continue }
                $svName = 'pmr_mm_' + ($t.key -replace '^building_', '')
                if ($first) { $sv.Add("`tvalue = $svName"); $first = $false } else { $sv.Add("`tadd = $svName") }
            }
            if ($first) { throw "subsidy_conditional.retire_share: no modern-class port tiers found" }
            $sv.Add("`tmultiply = $(& $fmtN $inv)")
            foreach ($t in $portInd.tiers) {
                $svName = 'pmr_mm_' + ($t.key -replace '^building_', '')
                $sv.Add("`tsubtract = $svName")
            }
            $sv.Add("}")
        }
        # v3 (user design): coverage comparator — staffed high-tier MM output x (1/coverage_share),
        # for the trigger  mg:merchant_marine = { market_goods_buy_orders > pmr_mm_high_cov }
        # (buy orders exceeding it  <=>  high-tier covers < coverage_share of the market's MM demand)
        if ($subCond.coverage_share) {
            $cs = [double]$subCond.coverage_share
            if ($cs -le 0 -or $cs -ge 1) { throw "subsidy_conditional.coverage_share must be in (0,1)" }
            $cinv = [Math]::Round(1.0 / $cs, 4)
            $sv.Add("pmr_mm_high_cov = {")
            $first = $true
            foreach ($t in $portInd.tiers) {
                if ($modernSet -notcontains $t.key) { continue }
                $svName = 'pmr_mm_' + ($t.key -replace '^building_', '')
                if ($first) { $sv.Add("`tvalue = $svName"); $first = $false } else { $sv.Add("`tadd = $svName") }
            }
            $sv.Add("`tmultiply = $(& $fmtN $cinv)")
            $sv.Add("}")
        }
        WriteText "$modRel\common\script_values\zzz_pm_rehaul_subsidy_values.txt" (($sv -join "`n") + "`n") $bom
        Write-Output "ai subsidies: merchant-marine share values emitted (retire_share $share, coefficients $((@($portInd.tiers | ForEach-Object { $_.output_qty })) -join '/'))"
    }
}
# Read ai_strategy_default's OWN subsidies live from vanilla (we deliberately do NOT own that file - it is a
# single ~8790-line block covering the whole AI: wargoals, navy/army sizes, treaties, infamy, interest groups.
# Owning it to change one field would freeze all of that against every future patch). We only READ its trio so
# the restatement stays in sync automatically instead of being hardcoded here.
$SUBSIDY_TRIO = [ordered]@{}
$srcDef = Join-Path $Game 'common\ai_strategies\00_default_strategy.txt'
# an external AI's own default strategy, written into the build by emit_external_ai.mjs --stage base, is the one whose trio counts
if ($extBaseDir -and (Test-Path -LiteralPath (Join-Path $modAbs 'common\ai_strategies\00_default_strategy.txt'))) { $srcDef = Join-Path $modAbs 'common\ai_strategies\00_default_strategy.txt' }
if (Test-Path -LiteralPath $srcDef) {
    $defLines = Get-Content -LiteralPath $srcDef
    $dBlk = New-Object System.Collections.Generic.List[string]; $dd = 0; $started = $false
    foreach ($l in $defLines) {
        if (-not $started) { if ($l -match '^ai_strategy_default\s*=\s*\{') { $started = $true } else { continue } }
        $dd += ([regex]::Matches($l,'\{')).Count - ([regex]::Matches($l,'\}')).Count
        $dBlk.Add($l)
        if ($started -and $dd -le 0) { break }
    }
    $SUBSIDY_TRIO = Get-SubsidyEntries $dBlk
}
if ($SUBSIDY_TRIO.Count -eq 0) {
    Write-Output "note: could not read ai_strategy_default's subsidies from vanilla - typed strategies will carry only their own entries + our overrides"
}
$relAI    = 'common\ai_strategies\01_admin_strategies.txt'
$srcAI    = Join-Path $Game $relAI
if ($extBaseDir) { $srcAI = Join-Path $extBaseDir $relAI; if (-not (Test-Path -LiteralPath $srcAI)) { throw "external ai: the spliced $relAI is missing from $extBaseDir" } }
# ⭐⭐ NOTHING OF OURS TO SAY ⇒ DO NOT OWN THE FILE (2026-09-16). With no `building_subsidies` and no
# `subsidy_conditional`, every line we would write is VANILLA's own - each typed strategy's own entries,
# plus ai_strategy_default's restated into the strategies that had none. That restatement exists ONLY to
# keep the merge-vs-replace ambiguity harmless once WE add a block, so with nothing to add it defends
# against a hazard we would be creating by writing the file at all. Owning it then costs the standing
# whole-file price - a 655-line vanilla file frozen against the next patch, shipping bytes we did not
# author - for nothing, which is the rule stated for the production_methods files: "a file we would copy
# verbatim is NOT emitted". The canon reached that state when port, railway and power went back to vanilla
# (the industry list is food..art_academy, no infrastructure), leaving both config keys null.
# ⚠ The machinery below is UNCHANGED and still runs for any book that sets either key - this is a guard,
# not a removal. The pre-build wipe deletes the previous build's copy, which is the designed behaviour
# for a conditional emitter (see the clean step's own note).
if ($subMap.Count -eq 0 -and -not $subCond) {
    Write-Output "ai_strategies: no building_subsidies and no subsidy_conditional - $relAI left VANILLA (not emitted)"
} elseif (-not (Test-Path -LiteralPath $srcAI)) {
    Write-Output "note: $relAI not found in game - skipping AI subsidy emission (subsidy policy will stay vanilla)"
} else {
    $aiLines = Get-Content -LiteralPath $srcAI
    $aOut = New-Object System.Collections.Generic.List[string]
    $condLoc = New-Object System.Collections.Generic.List[string]   # conditional-subsidy variant names -> loc
    $aOut.Add($genHeader.TrimEnd())
    $touched = 0; $i = 0
    while ($i -lt $aiLines.Count) {
        $line = $aiLines[$i]
        if ($line -match '^(ai_strategy_[A-Za-z0-9_]+)\s*=\s*\{') {
            $blk = New-Object System.Collections.Generic.List[string]; $depth = 0
            do {
                $l = $aiLines[$i]
                $depth += ([regex]::Matches($l,'\{')).Count - ([regex]::Matches($l,'\}')).Count
                $blk.Add($l); $i++
            } while ($i -lt $aiLines.Count -and $depth -gt 0)
            # only administrative strategies carry economy policy; leave any other type verbatim
            if (($blk -join "`n") -match '(?m)^\s*type\s*=\s*administrative\s*$') {
                $hadBlock = Test-HasSubsidyBlock $blk
                $ent = Get-SubsidyEntries $blk                                   # this strategy's vanilla entries
                # Seed ai_strategy_default's entries ONLY into strategies that had NO subsidies block of their
                # own. A strategy that HAS one is authoritative: under REPLACE semantics whatever it omits was
                # omitted deliberately (vanilla fine-tuning), and under MERGE semantics the default supplies the
                # rest anyway - so restating there would invent subsidies vanilla never granted. A strategy with
                # NO block only becomes replace-exposed because WE add one, so there we must restate to keep
                # vanilla behaviour intact. Correct under both readings, and never overrides a tuned value.
                if (-not $hadBlock) {
                    foreach ($k in $SUBSIDY_TRIO.Keys) { if (-not $ent.Contains($k)) { $ent[$k] = $SUBSIDY_TRIO[$k] } }
                }
                foreach ($k in $subMap.Keys) {                                   # user overrides win
                    if ($subMap[$k] -eq 'none') { if ($ent.Contains($k)) { $ent.Remove($k) } }
                    else { $ent[$k] = $subMap[$k] }
                }
                # helper: rebuild this strategy block with a given subsidies map, a given name suffix,
                # and an extra clause AND-composed into `possible` (inserted right after `possible = {`,
                # or as a fresh possible block when the strategy had none - industrial_expansion's case).
                $emitVariant = {
                    param($entMap, $suffix, $possibleClause)
                    $body = Remove-SubsidyBlock $blk
                    $new  = New-Object System.Collections.Generic.List[string]
                    $hdr  = $body[0]
                    if ($suffix) { $hdr = $hdr -replace '^(ai_strategy_[A-Za-z0-9_]+)', ('$1' + $suffix) }
                    # collect variant names for loc ($condLoc defined before the file loop): a variant
                    # with no loc shows its raw key in every AI tooltip that names the strategy.
                    if ($suffix -and $hdr -match '^(ai_strategy_[A-Za-z0-9_]+)') { $condLoc.Add($Matches[1]) }
                    $new.Add($hdr)
                    $new.Add("`tsubsidies = {")
                    foreach ($k in $entMap.Keys) { $new.Add("`t`t$k = $($entMap[$k])") }
                    $new.Add("`t}")
                    $hasPossible = ($body | Where-Object { $_ -match '^\s*possible\s*=\s*\{' }) -ne $null
                    if ($possibleClause -and -not $hasPossible) {
                        $new.Add("`tpossible = {")
                        foreach ($cl in $possibleClause) { $new.Add("`t`t$cl") }
                        $new.Add("`t}")
                    }
                    $injected = $false
                    for ($j = 1; $j -lt $body.Count; $j++) {
                        $new.Add($body[$j])
                        if ($possibleClause -and -not $injected -and $body[$j] -match '^\s*possible\s*=\s*\{') {
                            foreach ($cl in $possibleClause) { $new.Add("`t`t$cl") }
                            $injected = $true
                        }
                    }
                    return $new
                }
                if ($subCond) {
                    $applyOv = {
                        param($base, $ov)
                        $m = [ordered]@{}
                        foreach ($k in $base.Keys) { $m[$k] = $base[$k] }
                        foreach ($p in $ov.PSObject.Properties) {
                            if ([string]$p.Value -eq 'none') { if ($m.Contains($p.Name)) { $m.Remove($p.Name) } }
                            else { $m[$p.Name] = [string]$p.Value }
                        }
                        return $m
                    }
                    # The possible clauses PARTITION: (exempt) / (not exempt AND not retired) /
                    # (not exempt AND retired) - exactly one variant is available at any time, so an
                    # AI that re-evaluates must land somewhere and the always-available guarantee holds.
                    $notRetire = @('NOT = {', "`t$($subCond.retire_trigger)", '}')
                    if ($subCond.exempt_trigger) {
                        $notExempt = @('NOT = {', "`t$($subCond.exempt_trigger)", '}')
                        # EXEMPT (in someone else's market): no mandate ever
                        foreach ($nl in (& $emitVariant (& $applyOv $ent $subCond.exempt_overrides) '_pmr_ext' @($subCond.exempt_trigger))) { $aOut.Add($nl) }
                        # BASE (own market, retire condition not met): the mandate
                        foreach ($nl in (& $emitVariant $ent '' ($notExempt + $notRetire))) { $aOut.Add($nl) }
                        # MATURE (own market, retire condition met): mandate retired
                        foreach ($nl in (& $emitVariant (& $applyOv $ent $subCond.retire_overrides) '_pmr_mature' ($notExempt + @($subCond.retire_trigger)))) { $aOut.Add($nl) }
                    } else {
                        foreach ($nl in (& $emitVariant $ent '' $notRetire)) { $aOut.Add($nl) }
                        foreach ($nl in (& $emitVariant (& $applyOv $ent $subCond.retire_overrides) '_pmr_mature' @($subCond.retire_trigger))) { $aOut.Add($nl) }
                    }
                } else {
                    foreach ($nl in (& $emitVariant $ent '' $null)) { $aOut.Add($nl) }
                }
                $touched++
            } else { foreach ($bl in $blk) { $aOut.Add($bl) } }
        } else { $aOut.Add($line); $i++ }
    }
    WriteText "$modRel\$relAI" (($aOut -join "`n") + "`n") $bom
    if ($subCond -and $condLoc.Count) {
        # Variant strategies DISPLAY AS THEIR BASE via loc $key$ references (vanilla's own idiom —
        # diplomacy_l_english.yml does exactly this): the variants are policy STATES of one strategy,
        # and a renamed strategy in an AI tooltip would read as new content.
        foreach ($vn in ($condLoc | Select-Object -Unique)) {
            $bn = $vn -replace '_pmr_(mature|ext)$', ''
            $locBody += " ${vn}:0 `"$D$bn$D`""
            $locBody += " ${vn}_desc:0 `"$D${bn}_desc$D`""
        }
    }
    $setList  = if ($subMap.Count) { ($subMap.Keys | Sort-Object | ForEach-Object { "$_=$($subMap[$_])" }) -join ', ' } else { '(none - vanilla policy)' }
    $trioList = if ($SUBSIDY_TRIO.Count) { ($SUBSIDY_TRIO.Keys | ForEach-Object { "$_=$($SUBSIDY_TRIO[$_])" }) -join ', ' } else { '(none)' }
    Write-Output "ai subsidies: rewrote $touched administrative strategies; overrides: $setList"
    Write-Output "ai subsidies: default-strategy trio read live from vanilla: $trioList"
    if ($subCond) {
        $retList = ($subCond.retire_overrides.PSObject.Properties | ForEach-Object { "$($_.Name)=$($_.Value)" }) -join ', '
        Write-Output "ai subsidies: CONDITIONAL variants emitted ($touched pairs, mutually exclusive possible); retire -> $retList; trigger: $($subCond.retire_trigger)"
    }
}

# --- own EVERY production_methods file: three surgical transforms, everything else verbatim ---
#   (1) GATE REMAP: append our tier pm_key to each `unlocking_production_methods` list that references a
#       split vanilla main PM (map vanilla_pm -> pm_key), so gated secondaries (bone china, elastics,
#       precision tools) unlock at the right tier again (they were locked by the main-PM rename).
#   (2) GOODS OVERRIDE (config `pm_goods`): the override REPLACES the PM's goods wholesale — every
#       goods_input/output_*_add line is dropped and the override's inputs+outputs written into
#       `building_modifiers -> workforce_scaled`. ⚠ REPLACEMENT, not per-line requantify: ui/econ.js's
#       pmRec() has always read an override as the whole recipe (`in: o.in || v.in`), and the electricity
#       pass (§10.43) is exactly a case that ADDS a good (coal) and REMOVES one (the electricity input) —
#       the old quantity-rewrite writer would have shipped a mod disagreeing with the model on both.
#       A `required_input_goods = g` line is dropped when g is no longer among the override's inputs
#       (pm_electric_streetlights required electricity-in-market — a deadlock once the PM PRODUCES it).
#   (3) EMPLOYMENT OVERRIDE (config `pm_employment`, pm -> {profession: count}): same replacement
#       semantics for the crew — every building_employment_*_add line is dropped and the override written
#       into `building_modifiers -> level_scaled`. This is the per-PM employment override the electricity
#       pass needed (laborers -> engineers on the streetlights method); the model reads it via
#       REFEDIT[pm].emp (host) / REFEMP (browser).
#       Both overrides THROW if the PM lacks the target sub-block — a silently skipped override is the
#       landmine class (nothing fails, the mod diverges from the model).
# This makes EVERY PM's goods/crew editable & emittable WITHOUT owning any building file — buildings
# reference PMs by key, so all buildings pick up the edit. Default (no override) = verbatim copy.
# The BE linter reads vanilla + our zzz (not these owned copies), so it's unaffected. The negative-goods
# linter (lint_negative_goods.awk) DOES read these owned copies, so it checks pm_goods overrides.
# ⚠⚠ A MINTED RUNG HAS NO `vanilla_pm`, SO IT USED TO BE IN NO MAP AND WAS NEVER APPENDED TO A GATE - and vanilla gates
# a secondary by naming the main methods it may sit beside, so our minted TOP rung silently could not take its industry's
# gated secondary at all (ROADMAP step 8 P7; reported from a live campaign 2026-09-18: "T3 furniture doesn't allow adding
# top luxury furniture secondary PM"). The whole game has exactly three such gates - pm_elastics (textile),
# pm_precision_tools (furniture), pm_bone_china (glass) - and furniture is the one industry that has both a gate and a
# minted top rung, so it was the only live case and a latent trap for every future addition. It is a LANDMINE: the build
# passes, every linter passes, the mod loads, and the method is simply unselectable.
# THE RULE: a rung with no `vanilla_pm` inherits the gate membership of the nearest rung BELOW it that has one - which is
# the same rung the generator already copies its recipe, staffing and icon from, so an addition is "the method after X"
# wherever X is allowed. A gate that does not name that lower rung's method still appends nothing, which is correct.
# The map is therefore vanilla_pm -> LIST of pm_keys, not one. Landmine L35 checks the emitted artifact.
$script:pmRemap = @{}
foreach ($ind in $cfg.industries) {
    if ($ind.disabled) { continue }
    $anchor = $null
    foreach ($t in $ind.tiers) {
        if ($t.vanilla_pm) { $anchor = $t.vanilla_pm }
        if (-not $anchor) { continue }   # a minted rung BELOW every vanilla method has nothing to inherit from
        if (-not $script:pmRemap.ContainsKey($anchor)) { $script:pmRemap[$anchor] = @() }
        if ($script:pmRemap[$anchor] -notcontains $t.pm_key) { $script:pmRemap[$anchor] += $t.pm_key }
    }
}
$gateEval = [System.Text.RegularExpressions.MatchEvaluator]{
    param($m)
    $toks = @([regex]::Matches($m.Groups[1].Value, 'pm_[A-Za-z0-9_-]+') | ForEach-Object { $_.Value })
    $adds = @()
    foreach ($tk in $toks) { if ($script:pmRemap.ContainsKey($tk)) { foreach ($mapped in $script:pmRemap[$tk]) { if (($toks -notcontains $mapped) -and ($adds -notcontains $mapped)) { $adds += $mapped } } } }
    if ($adds.Count -eq 0) { return $m.Value }
    "unlocking_production_methods = {`n" + ((@($toks) + $adds | ForEach-Object { "`t`t$_" }) -join "`n") + "`n`t}"
}
# Write a goods quantity the way the game reads it: invariant decimal point, no trailing ".0" on whole
# numbers (a comma separator from a non-English locale would be a parse error in V3 script).
function Format-Qty($v) {
    $d = [double]$v
    if ($d -eq [math]::Truncate($d)) { return ([int]$d).ToString([System.Globalization.CultureInfo]::InvariantCulture) }
    return $d.ToString('0.####', [System.Globalization.CultureInfo]::InvariantCulture)
}
# goods-override lookup: pm -> @{ in=[ordered]@{good=qty}; out=[ordered]@{good=qty} } (config order kept)
$pmGoods = @{}
if ($cfg.pm_goods) { foreach ($p in $cfg.pm_goods.PSObject.Properties) {
    $ov = @{ in = [ordered]@{}; out = [ordered]@{} }
    # Quantities are NOT always integers — vanilla's subsistence / urban-centre / agro PMs use fractions
    # (grain 1.0, fabric 0.5, meat 0.33). Keep them as doubles and write them back with INVARIANT
    # culture, or a comma decimal separator on a non-English Windows would emit invalid script.
    if ($p.Value.in)  { foreach ($g in $p.Value.in.PSObject.Properties)  { $ov.in[$g.Name]  = [double]$g.Value } }
    if ($p.Value.out) { foreach ($g in $p.Value.out.PSObject.Properties) { $ov.out[$g.Name] = [double]$g.Value } }
    $pmGoods[$p.Name] = $ov
} }
# employment-override lookup: pm -> [ordered]@{ profession = count }
$pmEmp = @{}
if ($cfg.pm_employment) { foreach ($p in $cfg.pm_employment.PSObject.Properties) {
    $ov = [ordered]@{}
    foreach ($e in $p.Value.PSObject.Properties) { $ov[$e.Name] = [double]$e.Value }
    $pmEmp[$p.Name] = $ov
} }
# country-effect override lookup: pm -> [ordered]@{ country modifier = value } (config `pm_country`: a deposit line's minting, landmine L57)
$pmCountry = @{}
if ($cfg.pm_country) { foreach ($p in $cfg.pm_country.PSObject.Properties) {
    $ov = [ordered]@{}
    foreach ($e in $p.Value.PSObject.Properties) { $ov[$e.Name] = [double]$e.Value }
    $pmCountry[$p.Name] = $ov
    if (-not ($pmGoods.ContainsKey($p.Name) -or $pmEmp.ContainsKey($p.Name))) { throw "pm_country names '$($p.Name)', which carries no pm_goods/pm_employment override - its block would never be rewritten" }
} }
# Rewrite ONE overridden PM's block (replacement semantics; see the header comment above). $blk is the
# block's lines, header line included; returns the new lines. Throws when the PM cannot carry the
# override, because a silently skipped override ships a mod that disagrees with the model.
function Convert-PmBlock([System.Collections.Generic.List[string]]$blk, [string]$pmName, $goodsOv, $empOv, $countryOv) {
    $out = New-Object System.Collections.Generic.List[string]
    $countryDone = @{}
    foreach ($ln in $blk) {
        if ($countryOv -and $ln -match '^(\s*)(country_[a-z_]+)\s*=\s*-?[0-9.]+' -and $countryOv.Contains($Matches[2])) {
            $out.Add("$($Matches[1])$($Matches[2]) = $(Format-Qty $countryOv[$Matches[2]])"); $countryDone[$Matches[2]] = $true; continue
        }
        if ($goodsOv -and $ln -match '^\s*goods_(input|output)_[a-z_]+_add\s*=') { continue }
        if ($empOv   -and $ln -match '^\s*building_employment_[a-z_]+_add\s*=')  { continue }
        if ($goodsOv -and $ln -match '^\s*required_input_goods\s*=\s*([a-z_]+)') {
            if (-not $goodsOv.in.Contains($Matches[1])) { continue }   # no longer an input => the gate would deadlock
        }
        $out.Add($ln)
    }
    if ($countryOv) { foreach ($k in $countryOv.Keys) { if (-not $countryDone[$k]) { throw "pm override: $pmName has no $k line - cannot apply the country override" } } }
    # locate `building_modifiers = {` and its extent, then the target sub-block(s) INSIDE it — the file
    # also has workforce_scaled under state_modifiers, so anchoring on the sub-block name alone is wrong
    $bmIx = -1
    for ($k = 0; $k -lt $out.Count; $k++) { if ($out[$k] -match '^\s*building_modifiers\s*=\s*\{') { $bmIx = $k; break } }
    if ($bmIx -lt 0) { throw "pm override: $pmName has no building_modifiers block - cannot apply the override" }
    $depth = 0; $bmEnd = $out.Count - 1
    for ($k = $bmIx; $k -lt $out.Count; $k++) {
        $depth += ([regex]::Matches($out[$k], '\{')).Count - ([regex]::Matches($out[$k], '\}')).Count
        if ($k -gt $bmIx -and $depth -le 0) { $bmEnd = $k; break }
    }
    $insertInto = {
        param($subRe, $mkLines, $what)
        $ix = -1
        for ($k = $bmIx + 1; $k -lt $bmEnd; $k++) { if ($out[$k] -match $subRe) { $ix = $k; break } }
        if ($ix -lt 0) { throw "pm override: $pmName has no $what block inside building_modifiers - cannot apply the override" }
        $indent = ([regex]::Match($out[$ix], '^\s*')).Value + "`t"
        # @( ) is load-bearing: a one-line override comes back as a bare STRING (PowerShell unwraps
        # single-element arrays), and indexing a string yields CHARACTERS — the emitted block then holds
        # one tab instead of the employment line, silently.
        $new = @(& $mkLines $indent)
        for ($n = $new.Count - 1; $n -ge 0; $n--) { $out.Insert($ix + 1, $new[$n]) }
    }
    if ($goodsOv) {
        & $insertInto '^\s*workforce_scaled\s*=\s*\{' {
            param($ind)
            $l = @()
            foreach ($g in $goodsOv.in.Keys)  { $l += "${ind}goods_input_${g}_add = $(Format-Qty $goodsOv.in[$g])" }
            foreach ($g in $goodsOv.out.Keys) { $l += "${ind}goods_output_${g}_add = $(Format-Qty $goodsOv.out[$g])" }
            return $l
        } 'workforce_scaled'
        # indices moved; refresh building_modifiers extent for a following employment insert
        $depth = 0; $bmEnd = $out.Count - 1
        for ($k = $bmIx; $k -lt $out.Count; $k++) {
            $depth += ([regex]::Matches($out[$k], '\{')).Count - ([regex]::Matches($out[$k], '\}')).Count
            if ($k -gt $bmIx -and $depth -le 0) { $bmEnd = $k; break }
        }
    }
    if ($empOv) {
        & $insertInto '^\s*level_scaled\s*=\s*\{' {
            param($ind)
            $l = @()
            foreach ($pr in $empOv.Keys) { $l += "${ind}building_employment_${pr}_add = $(Format-Qty $empOv[$pr])" }
            return $l
        } 'level_scaled'
    }
    return $out
}
# ONLY files we actually CHANGE are emitted. A file we own but copy verbatim is pure downside: it
# freezes that vanilla file against every future patch, ships bytes we did not author, and buys
# nothing (an unwritten file simply stays vanilla). Today only 01_industry.txt changes (the gate
# remap); with an empty pm_goods map the other 14 were byte-identical copies.
# --- GRANULARITY DIVISOR (config `granularity_divisor`, absent/1 = off) ---------------------------
# Makes every tier building a SMALLER ECONOMIC UNIT without changing the economy's size: each level
# produces, consumes, employs and pollutes 1/D as much, and convert_history.ps1 multiplies the 1836
# starting levels by 1/workforce_mult to compensate. The point is GRANULARITY — a build decision
# perturbs its market D times less — not a change in totals.
#
# The tier's OWN main PM is scaled in the CONFIG (goods and building_cost divided explicitly;
# employment via workforce_mult; pollution / state_infrastructure / ship_construction via effect_mult),
# exactly as the graded ports already are. That keeps the config the truth and the balance UI honest.
#
# ⚠⚠ THE SECONDARY PMs ARE WHAT THIS BLOCK EXISTS FOR, and the graded ports never faced them — ports
# carry `pmg_main_port_*` and NOTHING ELSE. Every other industry carries automation / luxury / canning /
# distillery / glassblowing groups whose PMs live in VANILLA files and are additive PER LEVEL. Left
# unscaled they would be D times too large against a main PM that shrank: an automation method removing
# 1500 laborers from a building that now employs 1000 goes NEGATIVE, and world pollution would run D×.
#
# ⚠ Safe because the set is EXCLUSIVE: every PMG named in an industry's `secondary_pmgs` sits only on
# buildings we own (verified 2026-08-20 — 0 of them appear on any vanilla building outside our tier
# set), so scaling their PMs cannot reach vanilla content.
# ⚠ Only EXTENSIVE quantities are scaled. `building_throughput_add` and friends are PERCENTAGES and are
# deliberately untouched — scaling those would change the economy rather than its granularity.
$granDiv = if ($null -ne $cfg.granularity_divisor) { [double]$cfg.granularity_divisor } else { 1.0 }
$granPms = New-Object System.Collections.Generic.HashSet[string]
if ($granDiv -gt 1) {
    $granPmgs = New-Object System.Collections.Generic.HashSet[string]
    foreach ($ind in $cfg.industries) { foreach ($g in @($ind.secondary_pmgs)) { if ($g) { [void]$granPmgs.Add($g) } } }
    foreach ($gf in (Get-ChildItem (Join-Path $Game 'common\production_method_groups') -Filter *.txt)) {
        $gt = [System.IO.File]::ReadAllText($gf.FullName) -replace "^\xEF\xBB\xBF", ''
        foreach ($gm in [regex]::Matches($gt, '(?m)^([A-Za-z_][A-Za-z0-9_-]*)\s*=\s*\{')) {
            if (-not $granPmgs.Contains($gm.Groups[1].Value)) { continue }
            $tail = $gt.Substring($gm.Index)
            $lm = [regex]::Match($tail, 'production_methods\s*=\s*\{([^{}]*)\}')
            if ($lm.Success) { foreach ($p in ($lm.Groups[1].Value -split '\s+' | Where-Object { $_ })) { [void]$granPms.Add($p) } }
        }
    }
    Write-Output "granularity divisor $granDiv : $($granPms.Count) secondary PM(s) across $($granPmgs.Count) PMG(s) will be scaled"
}
# the EXTENSIVE modifiers — everything else in a PM block is left exactly as vanilla wrote it
# ⚠ THE TRAILING COMMENT IS LOAD-BEARING FOR THIS REGEX. Vanilla annotates many goods lines with its
# own arithmetic — `goods_input_silk_add = 15    # x40 = -600` — so a pattern anchored with \s*$ after
# the number matches the EMPLOYMENT lines (which carry no comment) and silently skips every commented
# GOODS line. That is exactly what happened on the first build: employment scaled 500 -> 100 while the
# goods stayed at vanilla size, and the negative-goods linter caught it with 21 cases. The comment is
# also STALE once the value is scaled, so it is replaced rather than carried forward.
$granRe = '^(\s*)(goods_input_[a-z_]+_add|goods_output_[a-z_]+_add|building_employment_[a-z_]+_add|state_pollution_generation_add|state_infrastructure_add|country_ship_construction_add)(\s*=\s*)(-?[\d.]+)\s*(#.*)?$'
$script:granScaled = 0
function Scale-PmBlock($blkLines, $div) {
    $out = New-Object System.Collections.Generic.List[string]
    foreach ($l in $blkLines) {
        if ($l -match $granRe) {
            $old = $Matches[4]
            $v = [double]$old / $div
            # employment must stay whole; goods and effects may carry decimals, as our own tiers do
            if ($Matches[2] -like 'building_employment_*') { $v = [math]::Round($v) }
            else { $v = [math]::Round($v, 6) }
            $note = if ($Matches[5]) { "`t# granularity /$div (vanilla $old)" } else { '' }
            $out.Add("$($Matches[1])$($Matches[2])$($Matches[3])$v$note")
            $script:granScaled++
        } else { $out.Add($l) }
    }
    return $out
}

$pmEmitted = @(); $pmSkipped = 0; $pmOverridden = New-Object System.Collections.Generic.HashSet[string]
$pmAiValue = @{}; $pmAiFound = New-Object System.Collections.Generic.HashSet[string]
if ($cfg.pm_ai_value) { foreach ($p in $cfg.pm_ai_value.PSObject.Properties) {
    if ($p.Name -like '_*') { continue }
    $v = $p.Value; if (-not (($v -is [int] -or $v -is [long] -or $v -is [double] -or $v -is [decimal]) -and $v -gt 0)) { throw "pm_ai_value: $($p.Name) is not a positive number ('$v')" }
    $pmAiValue[$p.Name] = $v } }
#   (4) THE ELECTRICITY GATE (CLAUDE.md §5.4, lint_pm_combos check 9): a vanilla method that consumes electricity without vanilla's own
#       `required_input_goods = electricity` gets it. Vanilla holds the rule for every electric method but one - game 1.15's
#       pm_automated_bakery (5 electricity, no gate; 30 of 31 gated) - and our lint holds it for every method we ship. Each gate is printed.
$elecGated = @()
foreach ($pf in (Get-ChildItem (Join-Path $Game 'common\production_methods') -Filter *.txt)) {
    $orig = [System.IO.File]::ReadAllText($pf.FullName)
    $txt = [regex]::Replace($orig, 'unlocking_production_methods\s*=\s*\{([^{}]*)\}', $gateEval)
    if ($txt -match 'goods_input_electricity_add') {
        $eBefore = $elecGated.Count
        $eLines = $txt -split "`r?`n"; $eOut = New-Object System.Collections.Generic.List[string]; $eDepth = 0; $eStart = -1
        for ($q = 0; $q -lt $eLines.Count; $q++) {
            $ln = $eLines[$q]
            if ($eDepth -eq 0 -and $ln -match '^([A-Za-z_][A-Za-z0-9_-]*)\s*=\s*\{') { $eStart = $eOut.Count; $eName = $Matches[1] }
            $code = ($ln -split '#')[0]
            $eDepth += ([regex]::Matches($code, '\{')).Count - ([regex]::Matches($code, '\}')).Count
            if ($eDepth -eq 0 -and $eStart -ge 0) {
                $blkTxt = (($eOut.GetRange($eStart, $eOut.Count - $eStart)) -join "`n") + "`n" + $ln
                $blkCode = [regex]::Replace($blkTxt, '#[^\n]*', '')
                if ($blkCode -match 'goods_input_electricity_add\s*=\s*[0-9.]*[1-9]' -and $blkCode -notmatch 'required_input_goods\s*=\s*electricity') {
                    $eOut.Add("`trequired_input_goods = electricity"); $elecGated += "$eName ($($pf.Name))"
                }
                $eStart = -1
            }
            $eOut.Add($ln)
        }
        if ($elecGated.Count -gt $eBefore) { $txt = $eOut -join "`r`n" }   # only a file that gained a gate is rewritten (and so owned)
    }
    if ($pmGoods.Count -gt 0 -or $pmEmp.Count -gt 0 -or $granPms.Count -gt 0) {
        $lines = $txt -split "`r?`n"; $touched = $false
        $outL = New-Object System.Collections.Generic.List[string]
        $k = 0
        while ($k -lt $lines.Count) {
            $line = $lines[$k]
            # PM headers are top-level (column 0) in a production_methods file; names are NOT all pm_-prefixed
            # (plantations/farms use default_/automatic_/worker_/… , e.g. default_building_cotton_plantation).
            if ($line -match '^([A-Za-z_][A-Za-z0-9_-]*)\s*=\s*\{' -and ($pmGoods.ContainsKey($Matches[1]) -or $pmEmp.ContainsKey($Matches[1]) -or $granPms.Contains($Matches[1]))) {
                $name = $Matches[1]
                $blk = New-Object System.Collections.Generic.List[string]
                $depth = 0
                do {
                    $depth += ([regex]::Matches($lines[$k], '\{')).Count - ([regex]::Matches($lines[$k], '\}')).Count
                    $blk.Add($lines[$k]); $k++
                } while ($k -lt $lines.Count -and $depth -gt 0)
                # goods/employment OVERRIDE first (it replaces blocks wholesale), THEN the granularity
                # scale — so an override is scaled too rather than escaping it.
                $blk2 = if ($pmGoods.ContainsKey($name) -or $pmEmp.ContainsKey($name)) {
                    [void]$pmOverridden.Add($name)
                    Convert-PmBlock $blk $name $pmGoods[$name] $pmEmp[$name] $pmCountry[$name]
                } else { $blk }
                if ($granPms.Contains($name)) { $blk2 = Scale-PmBlock $blk2 $granDiv }
                foreach ($nl in $blk2) { $outL.Add($nl) }
                $touched = $true
                continue
            }
            $outL.Add($line); $k++
        }
        if ($touched) { $txt = $outL -join "`n" }
    }
    #   (5) PER-METHOD AI VALUE (config `pm_ai_value`, pm -> number; BALANCE_FRAMEWORK §10.138, FINDINGS F309): one `ai_value = V` line
    #       added at the top of each named method. A method's ai_value takes the place of NAI PRODUCTION_METHOD_BASE_VALUE (1000) in its
    #       own AI score (F309: 1000 is bit-identical to none); game 1.15.2 rejects the documented `ai_weight` at load. A named method
    #       that is missing, or already carries an ai_value, THROWS; every name must be found in some file (checked after the loop).
    if ($pmAiValue.Count -gt 0) {
        foreach ($aiPm in @($pmAiValue.Keys)) {
            $hm = [regex]::Match($txt, "(?m)^$([regex]::Escape($aiPm))\s*=\s*\{")
            if (-not $hm.Success) { continue }
            if ($pmAiFound.Contains($aiPm)) { throw "pm_ai_value: $aiPm is defined in more than one production-method file" }
            $nextHdr = [regex]::Match($txt.Substring($hm.Index + $hm.Length), '(?m)^[A-Za-z_][A-Za-z0-9_-]*\s*=\s*\{')
            $blkTxt = if ($nextHdr.Success) { $txt.Substring($hm.Index, $hm.Length + $nextHdr.Index) } else { $txt.Substring($hm.Index) }
            if ([regex]::Replace($blkTxt, '#[^\n]*', '') -match '\bai_value\s*=') { throw "pm_ai_value: $aiPm already carries an ai_value in $($pf.Name)" }
            $nl = if ($txt -match "`r`n") { "`r`n" } else { "`n" }
            $txt = $txt.Insert($hm.Index + $hm.Length, "$nl`tai_value = $($pmAiValue[$aiPm])`t# pm_tech_rehaul: the method's AI base value (BALANCE_FRAMEWORK 10.138)")
            [void]$pmAiFound.Add($aiPm); Write-Output "  pm_ai_value: $aiPm = $($pmAiValue[$aiPm]) ($($pf.Name))"
        }
    }
    if ($txt -ceq $orig) { $pmSkipped++; continue }   # unchanged => do not own it
    WriteText "$modRel\common\production_methods\$($pf.Name)" $txt $bom
    $pmEmitted += $pf.Name
}

$pmAiMissing = @($pmAiValue.Keys | Where-Object { -not $pmAiFound.Contains($_) })
if ($pmAiMissing.Count) { throw "pm_ai_value: no vanilla production-method file defines $($pmAiMissing -join ', ') - a value that is never written is a silent no-op" }
if ($pmAiValue.Count) { Write-Output "pm_ai_value: $($pmAiFound.Count) method(s) carry an AI base value" }

# --- PMG OWNERSHIP: methods REMOVED from a vanilla production method group -------------------------
# config `pmg_drop_methods` (map PMG key -> array of PM keys). The only way to take a method OFF a
# vanilla building is to own its GROUP file and re-emit it without that method; there is no additive
# form. Today one entry: pm_early_power_plant leaves pmg_base_building_power_plant, so the power plant
# keeps its vanilla shape and switchable methods but loses the earliest one (user-ruled 2026-08-30).
# Same discipline as the PM files above - a group we would copy VERBATIM is not emitted, because
# owning a vanilla file freezes it against the next patch and buys nothing.
# The dropped method's own technology must still gate something, or lint_tech_content fails the
# build: removing a method can orphan its gate, which is exactly rule 1.
$pmgEmitted = @()
if ($cfg.pmg_drop_methods) {
    $pmgDir = Join-Path $Game 'common\production_method_groups'
    foreach ($gf in Get-ChildItem -Path $pmgDir -Filter *.txt -File) {
        $txt = Get-Content -Raw -LiteralPath $gf.FullName
        $orig = $txt
        foreach ($e in $cfg.pmg_drop_methods.PSObject.Properties) {
            if ($txt -notmatch [regex]::Escape($e.Name)) { continue }
            foreach ($pm in $e.Value) {
                $lines = $txt -split "`n"
                $out = New-Object System.Collections.Generic.List[string]
                $inGroup = $false; $depth = 0
                foreach ($ln in $lines) {
                    $code = ($ln -split '#')[0]
                    if ($ln -match ('^\s*' + [regex]::Escape($e.Name) + '\s*=\s*\{')) { $inGroup = $true; $depth = 0 }
                    if ($inGroup) {
                        $depth += ([regex]::Matches($code, '\{')).Count - ([regex]::Matches($code, '\}')).Count
                        if ($ln -match ('^\s*' + [regex]::Escape($pm) + '\s*$')) { continue }
                        if ($depth -le 0) { $inGroup = $false }
                    }
                    $out.Add($ln)
                }
                $txt = $out -join "`n"
            }
        }
        if ($txt -ceq $orig) { continue }
        WriteText "$modRel\common\production_method_groups\$($gf.Name)" $txt $bom
        $pmgEmitted += $gf.Name
    }
    if (-not $pmgEmitted.Count) { throw "pmg_drop_methods named a method that no vanilla group file contains - fix the config rather than shipping a silent no-op" }
    Write-Host "  PMG ownership: $($pmgEmitted -join ', ')"
}

# "nothing fails" class TESTBED_LANDMINES exists for
foreach ($pm in @($pmGoods.Keys) + @($pmEmp.Keys) | Select-Object -Unique) {
    if (-not $pmOverridden.Contains($pm)) { throw "pm_goods/pm_employment override names '$pm', which no vanilla production_methods file defines" }
}
Write-Output ("production_methods: owning {0} file(s) [{1}]; {2} left vanilla (unchanged); {3} PM override(s) applied" -f $pmEmitted.Count, ($pmEmitted -join ', '), $pmSkipped, $pmOverridden.Count)
# ⭐ THE SAME-ACRE STEPS (the mod 1.2 book: the world-technology gate, §10.115 ruling 7 / §10.124 item 1; irrigation's steam drive and diesel
#   step, §10.116.1 / §10.124 item 3). AFTER the ownership above: it edits this build's owned copy of a file where one was written, vanilla's
#   otherwise. A book without `agri_steps` emits nothing (the tool says so).
& node (Join-Path $PSScriptRoot 'emit_agri_steps.mjs') $modAbs $cfgPath
if ($LASTEXITCODE -ne 0) { throw "emit_agri_steps.mjs failed" }
if ($elecGated.Count) { Write-Output ("production_methods: the electricity gate added to {0} vanilla method(s) that consume electricity without it: {1}" -f $elecGated.Count, ($elecGated -join ', ')) }

# --- localization for every language (UTF-8 WITH BOM), in a replace/ folder so our building-name
#     overrides win over vanilla (and new keys are still defined) ---
$base = $cfg.loc_basename
foreach ($lang in $cfg.languages) {
    # the per-language tokens (2026-10-21): @@VB:<vanilla building>@@ -> vanilla's own name in this language; @@LENS:<vanilla>:<rung>@@ -> vanilla's
    # own "expand" text with its building reference pointed at the rung (a language that spells the name out, Polish and Russian, keeps
    # vanilla's text, which names the industry). A key this language lacks falls back to English.
    $vl = if ($lang -eq 'english') { $vanEn } else { Read-VanillaLoc $lang }
    $body = ($locBody -join "`n")
    $body = [regex]::Replace($body, '@@VB:([A-Za-z_0-9]+)@@', { param($m) $k = $m.Groups[1].Value; if ($vl.ContainsKey($k)) { $vl[$k] } else { $vanEn[$k] } })
    $body = [regex]::Replace($body, '@@GN:([a-z_]+):(\d):([A-Za-z_0-9]+)@@', {
        param($m) $id = $m.Groups[1].Value; $era = $m.Groups[2].Value; $vk = $m.Groups[3].Value
        if ($lang -eq 'english') { $g = $groundNames[$id]; $noun = if ($g.ContainsKey('noun')) { $g['noun'] } else { $vanEn[$vk] }; return "$($g[[int]$era]) $noun" }
        $fam = if ($id -like '*_mine') { 'mine' } else { $id }
        $tpl = $groundLoc.$lang.$fam.$era
        if (-not $tpl) { throw "config/localization/ground_names.json: no $lang name for $fam tier $era" }
        if ($tpl.Contains("'")) { throw "config/localization/ground_names.json: an ASCII apostrophe in $lang $fam tier $era" }
        if (-not $vl.ContainsKey($vk)) { throw "ground names: vanilla has no $lang name for $vk" }
        $n = [string]$vl[$vk]
        $tpl.Replace('{n}', $n).Replace('{l}', $n.Substring(0, 1).ToLowerInvariant() + $n.Substring(1)) })
    $body = [regex]::Replace($body, '@@LENS:([A-Za-z_0-9]+):([A-Za-z_0-9]+)@@', {
        param($m) $vk = $m.Groups[1].Value; $rk = $m.Groups[2].Value
        $txt = if ($vl.ContainsKey("${vk}_lens_option")) { $vl["${vk}_lens_option"] } else { "Expand $D$vk$D" }
        $txt.Replace("$D$vk$D", "$D$rk$D").Replace("${D}FR_$vk$D", "$D$rk$D") })
    if ($body -match '@@(VB|LENS|GN):') { throw "loc for ${lang}: an unresolved name token is left" }
    $content = "l_${lang}:`n" + "# AUTO-GENERATED by tools/build.ps1 - do not edit by hand. English stubs, except the tiered buildings' and their methods' names, which are vanilla's own translations.`n" + $body + "`n"
    WriteText "$modRel\localization\$lang\replace\${base}_l_${lang}.yml" $content $bom
}

# --- self-diagnostic on_action (dev convention; see MODDING_NOTES → Self-diagnostics) -------------------
# Fires at game start. We only ADD an `on_actions = { }` reference to the vanilla on_action (its effect
# block is untouched - per common/on_actions/_on_actions.md), so it can't break vanilla game-start.
# Read the results in Documents/Paradox Interactive/Victoria 3/logs/debug.log (search PM_TECH_REHAUL);
# an absent init marker => the mod failed to load (check error.log). Add invariant tripwires inside
# pm_tech_rehaul_diag whenever a risky change might trip - log "PM_TECH_REHAUL WARN: ..." on failure.
$diagTs = Get-Date -Format 'yyyy-MM-dd HH:mm'
# ⭐ A RELEASE BUILD'S ONE LOG LINE IS THE MANIFEST (H8): the mod's name and version (mod/.metadata/metadata.json), still prefixed
#   "PM_TECH_REHAUL: init OK" so a smoke check finds it; no build time, no tripwires.
$diagLine = if ($Release) {
    $relMeta = Get-Content (Join-Path $repo 'mod\.metadata\metadata.json') -Raw | ConvertFrom-Json
    if (-not $relMeta.version) { throw "-Release: mod\.metadata\metadata.json has no version - the manifest line cannot name one" }
    # the name without a "(built ...)" stamp: a debug build of mod/ writes one into this very file, and it is stripped only further down
    $relName = ((($relMeta.name -replace '\s*\(built[^)]*\)', '') -replace 'Version [0-9][0-9a-z.]*', "Version $($relMeta.version)") -replace '^\[?(\d+\.\d+)\]? ', '[$1] ').Trim()
    if (-not $relName) { throw "-Release: mod\.metadata\metadata.json has no name - the manifest line cannot name the mod" }
    "PM_TECH_REHAUL: init OK - $relName $($relMeta.version) loaded (release build)"
} else { "PM_TECH_REHAUL: init OK - mod loaded, game started ($(if ($cfg._debug_version) { "$($cfg._debug_version), " })build $diagTs) on [TimeKeeper.GetCurrentDate.GetString]" }
# ⭐ TRIPWIRE (GAME_UPDATE_1_15 Q11, BALANCE_FRAMEWORK §10.109.4): emit_vanilla_refs counts "crafts out" as a parent group's levels minus the
#   craft group's - right only if the engine's group-level counters include child groups (inferred from vanilla's own AI decrees, which
#   count bg_manufacturing and bg_extraction, groups with no building of their own; never measured). Once a game, on one country with
#   crafts: the engine's light-industry count against a one-time loop over its buildings. Debug builds only.
$craftBgs = @($cfg.industries | Where-Object { -not $_.disabled } | ForEach-Object { $_.tiers } | Where-Object { $_.craft } | ForEach-Object { $_.building_group } | Select-Object -Unique)
$childTrip = @()
if (-not $Release -and $craftBgs.Count -eq 1) {
    $cbg = $craftBgs[0]
    $childTrip = @(
        "`t`t# the craft-excluded level counts (G3-G6) assume the engine's group-level counters include child groups ($cbg under bg_light_industry)",
        "`t`trandom_country = {",
        "`t`t`tlimit = { `"country_has_building_group_levels($cbg)`" > 0 }",
        "`t`t`tif = {",
        "`t`t`t`tlimit = { `"country_has_building_group_levels(bg_light_industry)`" < pmr_diag_light_levels_loop }",
        "`t`t`t`tdebug_log = `"PM_TECH_REHAUL WARN: the engine's group-level counters leave out child groups - the craft-excluded level counts G3-G6 (emit_vanilla_refs) are wrong`"",
        "`t`t`t}",
        "`t`t`telse = { debug_log = `"PM_TECH_REHAUL: group-level counters include child groups - the craft-excluded level counts G3-G6 hold`" }",
        "`t`t}")
    $diagVals = @($genHeader.TrimEnd(), "",
        "# Country scope, the init tripwire only (once a game): light-industry levels by a loop, crafts included.",
        "pmr_diag_light_levels_loop = {", "`tvalue = 0", "`tevery_scope_building = {", "`t`tlimit = { is_building_group = bg_light_industry }",
        "`t`tadd = this.level", "`t}", "}")
    WriteText "$modRel\common\script_values\zzz_pm_rehaul_diag_values.txt" (($diagVals -join "`n") + "`n") $bom
}
$diag = @(
    $genHeader.TrimEnd(), "",
    "on_game_started_after_lobby = {",
    "`ton_actions = { pm_tech_rehaul_diag }",
    "}", "",
    "pm_tech_rehaul_diag = {",
    "`teffect = {",
    "`t`tdebug_log = `"$diagLine`"",
    $(if (-not $Release) { "`t`t# --- invariant tripwires: add checks for risky changes; log PM_TECH_REHAUL WARN on failure ---" }),
    $childTrip,
    "`t}",
    "}"
) | ForEach-Object { $_ } | Where-Object { $null -ne $_ }   # ForEach-Object unrolls $childTrip's lines into the list
WriteText "$modRel\common\on_actions\zzz_pm_rehaul_diag.txt" (($diag -join "`n") + "`n") $bom

# testbed telemetry, from the same generator the control arm uses
if ($telemetryOn) {
    WriteText "$modRel\common\on_actions\zzz_v3tb_telemetry.txt" $telemetryText $bom
    WriteText "$modRel\common\script_values\zzz_v3tb_values.txt" $telemetryValues $bom
    if ($telemetryProbeValues) { WriteText "$modRel\common\script_values\zzz_v3tb_probe_values.txt" $telemetryProbeValues $bom }
    if ($telemetryEvents) { WriteText "$modRel\events\zzz_v3tb_probe.txt" $telemetryEvents $bom }
    Write-Output "telemetry: dump $($telemetrySpec.dump_dates -join ', ') for $($telemetrySpec.tags -join '+') [$($telemetrySpec.metrics -join ', ')]"
}

# --- THE INDUSTRY TECH TREE (ROADMAP step 1) -----------------------------------------------------
# Delegated to Node because the tree is authored as JSON (config/tech_tree_options.json, generated by
# tools/tech_tree_spec.mjs) and every vanilla transform it performs is a text surgery that THROWS when
# its anchor is missing. Keeping it there rather than restating the design here means there is one
# definition of the tree, not two.
# ⚠⚠ $cfgPath IS NOT OPTIONAL HERE. Both emitters used to read config/mod_config.json directly while
# every other step received -Config, so `build.ps1 -Config <alt>` emitted the alternate config's
# BUILDINGS beside the canonical config's TECHNOLOGIES and RESEARCH EVENTS. See BUGS_AND_FIXES
# (2026-08-12) - it was caught one run before it would have voided an overnight batch.
# ⚠⚠ THE 1836 BASELINE IS REFRESHED FIRST, AND THE ORDER IS LOAD-BEARING. `emit_techs` derives the 1836
# starting-technology grant from `config/start_baseline.json` — which country of which starting tier owns
# which tier building on the map — so a baseline written LATER in the build would make this build's grant
# a function of the PREVIOUS build's map. That is the stale-read shape this repo has been bitten by twice
# (econ_host reading ui/data.js; the solvers' write->read loop). extract_start reads vanilla history plus
# the config and depends on nothing emit_techs writes, so moving it up is free.
# ⚠ It rewrites the repo-tracked config/start_baseline.json, so alternate targets (-DryRun/-SaveTo) skip
# it and emit_techs falls back to the committed copy — correct, since an alt build must never write repo
# files, and landmine L14 still fails the build if the grant it derives is wrong.
if (-not $isAlt) { & (Join-Path $PSScriptRoot 'extract_start.ps1') -Repo $repo -Config $cfgPath }
& node (Join-Path $PSScriptRoot 'emit_techs.mjs') $modAbs $cfgPath
if ($LASTEXITCODE -ne 0) { throw "emit_techs.mjs failed (exit $LASTEXITCODE) - the mod would ship without its technologies." }
# the mod's own method icons (art\production_method_icons -> DDS); the methods above already point at them
& node (Join-Path $PSScriptRoot 'emit_method_icons.mjs') $modAbs
if ($LASTEXITCODE -ne 0) { throw "emit_method_icons.mjs failed (exit $LASTEXITCODE) - methods would point at icons that do not exist." }

# --- INDUSTRY-DRIVEN RESEARCH EVENTS (ROADMAP step 2) --------------------------------------------
# Reads config/mod_config.json's `research_events` block and emits nothing at all when it is
# disabled. That is what makes `techs` and `techs+events` two CONFIG VARIANTS of one builder rather
# than a build flag (user ruling 2026-08-11), so the arm is expressible as {kind: config, config: X}
# and is recorded in build_state.json without touching the harness.
& node (Join-Path $PSScriptRoot 'emit_research_events.mjs') $modAbs $cfgPath
if ($LASTEXITCODE -ne 0) { throw "emit_research_events.mjs failed (exit $LASTEXITCODE) - the mod would ship without its research events." }

# --- FINISH WHAT THE JOURNAL ENTRIES PAID FOR (user-ruled 2026-09-23) ------------------------------
# `research_events.finish_boost`: a technology whose granted progress already covers its whole cost
# (base + ahead-of-time penalty) gets a very high AI research weight, so one tick finishes it. It MUST
# run after both emitters above: it patches the technology files emit_techs.mjs wrote and reads the
# stage flags emit_research_events.mjs set. The penalty is derived from the EMITTED tree every build.
# Absent or disabled in the config -> emits nothing.
& node (Join-Path $PSScriptRoot 'emit_tech_finish.mjs') $modAbs $cfgPath
if ($LASTEXITCODE -ne 0) { throw "emit_tech_finish.mjs failed (exit $LASTEXITCODE) - the finish boost would ship broken or not at all." }

# --- COMPANY CHAIN EXTENSION (ROADMAP step 5, user-ruled 2026-08-23) -----------------------------
# Rewrites the vanilla company_types files (read LIVE, so a patch flows through) so every company
# reference to a tiered industry names the WHOLE chain instead of the first rung: building_types /
# extension_building_types expanded, is_building_type/has_building formation tests OR-wrapped,
# prosperity throughput bonuses per tier (with the modifier types + all-language loc those need),
# ai_construction_targets duplicated per tier. Without it companies can neither own, boost, nor form
# off anything above rung 1 (FINDINGS F77/F77.1 - the lock-out is 86% of the company-share gap).
& node (Join-Path $PSScriptRoot 'emit_companies.mjs') $modAbs $cfgPath
if ($LASTEXITCODE -ne 0) { throw "emit_companies.mjs failed (exit $LASTEXITCODE) - the mod would ship with companies locked to the first rung." }

# --- PER-GOOD TRADE WEIGHT (FINDINGS F155 / F159, ROADMAP step 11) ---------------------------------
# `goods_traded_quantity` rewrites the traded_quantity of the named goods in a whole-file copy of vanilla's
# common/goods/00_goods.txt (every other line, and the goods ORDER a save's indices depend on, vanilla's).
# Absent in the config -> emits nothing and vanilla's goods file stands, which is the canon.
& node (Join-Path $PSScriptRoot 'emit_goods.mjs') $modAbs $cfgPath
if ($LASTEXITCODE -ne 0) { throw "emit_goods.mjs failed (exit $LASTEXITCODE) - the per-good trade weights would ship broken or not at all." }

# --- BUILDING-GROUP AI WEIGHTS (FINDINGS F178, the capital-export arm) --------------------------------
# `building_group_ai` rewrites named fields of named groups (e.g. bg_manufacturing.foreign_investment_ai_factor)
# in a whole-file copy of vanilla's common/building_groups/00_building_groups.txt. Absent -> nothing emitted and
# vanilla's file stands, which is the canon.
& node (Join-Path $PSScriptRoot 'emit_building_groups.mjs') $modAbs $cfgPath
if ($LASTEXITCODE -ne 0) { throw "emit_building_groups.mjs failed (exit $LASTEXITCODE)." }

# --- CONSTRUCTION COST OF PRESERVED VANILLA BUILDINGS (BALANCE_FRAMEWORK §10.89) --------------------
# `building_required_construction` patches the named buildings' required_construction inside the building
# files this build owns (the power plant at 4x vanilla); absent -> nothing patched. Throws on a building
# the build does not own.
& node (Join-Path $PSScriptRoot 'emit_building_costs.mjs') $modAbs $cfgPath
if ($LASTEXITCODE -ne 0) { throw "emit_building_costs.mjs failed (exit $LASTEXITCODE)." }

# --- HYDRO-DAM MEGAPROJECTS (ROADMAP step 6, BALANCE_FRAMEWORK §10.89) ------------------------------
# `dams.enabled` emits the survey decisions, journal entries, staged unique dam buildings, the start and
# completion effects and the stripped vanilla hydro traits (tools/emit_dams.mjs, numbers from lib_dams.mjs).
& node (Join-Path $PSScriptRoot 'emit_dams.mjs') $modAbs $cfgPath
if ($LASTEXITCODE -ne 0) { throw "emit_dams.mjs failed (exit $LASTEXITCODE) - the dam megaprojects would ship broken or not at all." }

# --- RESEARCH LEVERS (BALANCE_FRAMEWORK §10.96) ------------------------------------------------------
# `research_levers` changes numbers the game already has (the innovation cap, base innovation, tech spread in
# 00_code_static_modifiers; the universities' innovation in 07_government); absent -> nothing. AFTER emit_dams,
# whose base_values cap lines (non-resource layouts) live in the same static-modifier file and are kept.
& node (Join-Path $PSScriptRoot 'emit_research_levers.mjs') $modAbs $cfgPath
if ($LASTEXITCODE -ne 0) { throw "emit_research_levers.mjs failed (exit $LASTEXITCODE) - the research levers would ship broken or not at all." }

# --- AI SCHOOLING (BALANCE_FRAMEWORK §10.97 item 7) -----------------------------------------------------
# `ai_schooling` adds a schools institution score to the administrative AI strategies and an enact weight to leave
# "no schools"; absent -> nothing. AFTER the subsidy policy, whose copy of 01_admin_strategies.txt it edits.
& node (Join-Path $PSScriptRoot 'emit_ai_schooling.mjs') $modAbs $cfgPath
if ($LASTEXITCODE -ne 0) { throw "emit_ai_schooling.mjs failed (exit $LASTEXITCODE) - the AI schooling levers would ship broken or not at all." }

# --- AI TREATY-PORT DESIRE (BACKLOG D, FINDINGS F243; under probe) -------------------------------------------
# `ai_treaty_ports` appends a treaty_port_value block to every administrative AI strategy; absent -> nothing.
# AFTER emit_ai_schooling, whose copy of 01_admin_strategies.txt it edits.
& node (Join-Path $PSScriptRoot 'emit_ai_treaty_ports.mjs') $modAbs $cfgPath
if ($LASTEXITCODE -ne 0) { throw "emit_ai_treaty_ports.mjs failed (exit $LASTEXITCODE) - the treaty-port desire would ship broken or not at all." }

# --- TREATY-PORT ELIGIBILITY RULES (FINDINGS F244 §6-§7; under probe) ---------------------------------------
# `treaty_port_rules` replaces the engine's port-building requirement in the treaty-port article and war goal
# (whole-file copies) and/or emits probe-only start effects; absent -> nothing.
& node (Join-Path $PSScriptRoot 'emit_treaty_port_rules.mjs') $modAbs $cfgPath
if ($LASTEXITCODE -ne 0) { throw "emit_treaty_port_rules.mjs failed (exit $LASTEXITCODE) - the treaty-port rules would ship broken or not at all." }

# --- emit UI data (consumed by ui/builder.html) so the editor always reflects the latest config ---
# Only the canonical build repoints the UI; alternate builds (-DryRun/-SaveTo) leave ui/data.js alone.
if (-not $isAlt) {
    # $cfgFull, not $cfg: the UI models the WHOLE five-era ladder, including the model_only tiers the
    # emission path above deliberately dropped.
    # THE TECHNOLOGY INDEX. A tier's `tech` is the MOD's unlocking technology (tech_tree_spec.mjs stamps
    # it into the config), and "which technology, and in which era" is the question the sheet is asked
    # about every building — so the sheet needs a name and an era per technology, not a bare key.
    # A COMPACT INDEX, not the tree: ui/techdata.js is ~340 KB and is the TREE PAGE's data. This is the
    # SHIPPING option's per-technology facts only (~20 KB), because a lookup table is what the sheet
    # needs and loading the whole tree twice is not.
    # ⚠ It is the SHIPPING option — the same one emit_techs.mjs writes into the mod — so the sheet can
    # never show a technology from a candidate tree the game does not have.
    $techIdx = [ordered]@{}
    $ttoPath = Join-Path $repo 'config\tech_tree_options.json'
    if (Test-Path $ttoPath) {
        $tto = Get-Content $ttoPath -Raw -Encoding UTF8 | ConvertFrom-Json
        $ship = $tto.options | Where-Object { $_.ships } | Select-Object -First 1
        if (-not $ship) { $ship = $tto.options[0] }
        foreach ($t in $ship.techs) {
            $techIdx[$t.id] = [ordered]@{ n = $t.name; e = $t.era; c = $t.category; o = $t.origin; y = $t.onset }
        }
    }
    # start_exceptions rides along so the UI's Mod-changes page can ENUMERATE the 1836 start rules
    # rather than point at the file; `generated` (UTC, stated) lets the page say how old this copy is
    # when the live /api/config fetch is unavailable (standalone snapshot, file:// open).
    $sxPath = if ($cfg.start_exceptions_file) { Join-Path $repo ($cfg.start_exceptions_file -replace '/', '\') } else { Join-Path $repo 'config\start_exceptions.json' }   # the config may name its own rule set (2026-09-04)
    $startExJson = if (Test-Path $sxPath) { (Get-Content $sxPath -Raw -Encoding UTF8 | ConvertFrom-Json) | ConvertTo-Json -Depth 10 } else { 'null' }
    # THE INVERSE-SOLVE RECIPE BOOK (config/era_inverse.json, §10.65.2) — the UI's third red button
    # ('recipes: solver 2'). Only the small parts the sheet needs (recipes + the mandate + the yield
    # lists), not the scenarios: those ride ui/presets.js through extract_presets.ps1. A build-time
    # copy like everything else in this file — after 'node tools/era_inverse.mjs --write', rebuild.
    # Absent file => null and the UI disables the button.
    $invPath = Join-Path $repo 'config\era_inverse.json'
    $invJson = 'null'
    if (Test-Path $invPath) {
        $inv = Get-Content $invPath -Raw -Encoding UTF8 | ConvertFrom-Json
        if ($inv.PSObject.Properties['recipes']) {
            $invSub = [ordered]@{ recipes = $inv.recipes; mandate = $inv.mandate; ladder_yields = $inv.ladder_yields }
            $invJson = $invSub | ConvertTo-Json -Depth 10 -Compress
        }
    }
    # ⭐ WHICH SECONDARY METHODS EACH RUNG MAY RUN (BALANCE_FRAMEWORK §10.93, 2026-10-03): per tier key, per group, the vanilla members legal
    # beside its main method (the reviewed compatibility table, vanilla's PM gates, a mandate, the rung's exclusions) wherever that differs from
    # vanilla's group list; an empty list = the building does not carry the group. The sheet offers exactly these and defaults to the first, so
    # a mandated automation is selected by default and the sheet's BE is the book's target_be. From the same library the emitter reads.
    $secOptJson = (& node (Join-Path $PSScriptRoot 'basic_secondaries.mjs') --config $cfgPath --options) -join "`n"
    if ($LASTEXITCODE -ne 0 -or -not $secOptJson) { throw "basic_secondaries.mjs --options failed - ui/data.js would offer the sheet secondary methods the game does not" }
    $uiData = "// AUTO-GENERATED by tools/build.ps1 - the balance UI reads this.`n" +
              "window.PMDATA = {`n  generated: `"" + [DateTime]::UtcNow.ToString('yyyy-MM-dd, HH:mm') + " UTC`"" +
              ",`n  config: " + ($cfgFull | ConvertTo-Json -Depth 20) + ",`n  prices: " + ($prices | ConvertTo-Json) +
              ",`n  techs: " + ($techIdx | ConvertTo-Json -Depth 4 -Compress) +
              ",`n  sec_options: " + $secOptJson +
              ",`n  inverse: " + $invJson +
              ",`n  start_exceptions: " + $startExJson + "`n};`n"
    WriteText 'ui\data.js' $uiData $noBom
    # vanilla.js: full building/PMG/PM reference so the UI ALWAYS shows every building, tiered or
    # not. Re-derived from the live game each build.
    & (Join-Path $PSScriptRoot 'extract_vanilla.ps1') -Repo $repo -Game $Game
    # icons.js: goods pictograms for the scenario panel. UI-only and .gitignore'd (game art is never
    # committed or shipped); if it's missing the UI simply renders without pictograms.
    & (Join-Path $PSScriptRoot 'extract_icons.ps1') -Repo $repo -Game $Game
    # presets.js: the scenario panel's one-click market presets (vanilla 1836 per country market) +
    # the pop consumption tables they need. Derived from the live game, so a patch refreshes them here.
    & (Join-Path $PSScriptRoot 'extract_presets.ps1') -Repo $repo -Game $Game -Config $cfgPath
}

# --- report ---
Write-Output ("Generated {0} tier buildings across {1} industries; localization in {2} languages." -f $summary.Count, $cfg.industries.Count, $cfg.languages.Count)
$summary | Format-Table -AutoSize | Out-String | Write-Output

# --- convert the 1836 start (the baseline it reads was refreshed BEFORE emit_techs, above) ---
& (Join-Path $PSScriptRoot 'convert_history.ps1') -Repo $repo -Config $cfgPath -ModDir $modRel

# ⭐ THE DEPOSITS' 1836 PAIR (the mod 1.2 book, BALANCE_FRAMEWORK §10.126): a first-rung twin beside every second-rung deposit building, both at
#   k = N x the second rung's share of the pair's output value, so the 1836 supply stays vanilla's. Only a book whose _deposits.start_1836 is
#   'pair'; any other book is left as converted (the tool says so). After convert_history.ps1, BEFORE emit_deposit_slots.mjs (which checks the
#   slot fit on the levels this writes).
& node (Join-Path $PSScriptRoot 'emit_deposit_start.mjs') $modAbs $cfgPath
if ($LASTEXITCODE -ne 0) { throw "emit_deposit_start.mjs failed - the 1836 deposit pair was not written" }

# ⭐ THE TIERED DEPOSITS ON THE MAP (the mod 1.2 book, BALANCE_FRAMEWORK §10.115, §10.124 item 2): each deposit's slots split over its rungs in
#   the state regions, gold's 1836 floor read from the history just converted, and the gold and oil resource hooks. A book without `_deposits`
#   emits nothing (the tool says so). After convert_history.ps1: it reads the converted 1836 levels.
& node (Join-Path $PSScriptRoot 'emit_deposit_slots.mjs') $modAbs $cfgPath
if ($LASTEXITCODE -ne 0) { throw "emit_deposit_slots.mjs failed - the deposit rungs would have no slots" }

#    factories, with every linter green (2026-09-01).
#    engine rejected the whole create_building: 130 "Invalid production method" errors, 130 lost
#    left every starting factory naming a vanilla secondary its building no longer has, and the
#    per-tier methods, and convert_history REWRITES that history from scratch — so running earlier
# ⚠⚠ THIS MUST RUN AFTER convert_history.ps1, NOT BEFORE. It re-points the 1836 history at the minted
# ⭐⭐ PER-TIER SECONDARY METHODS (user-ruled 2026-09-01). A tier building's MAIN recipe scales up
#   the ladder while its SECONDARY methods kept VANILLA quantities, so a secondary was proportionally
#   huge at rung 0 and vanishing at the frontier - and `pm_radios`, the mod's only radio source, was
#   capped at a flat 40/level however big the plant. This mints a per-tier copy of every product-mix
#   secondary, holding its vanilla output RATIO against the lowest primary PM that allows it.
# ⚠ It must run AFTER the buildings are emitted: it REWRITES their production_method_groups lists.
& node (Join-Path $PSScriptRoot 'emit_secondaries.mjs') $modAbs $cfgPath
if ($LASTEXITCODE -ne 0) { throw "emit_secondaries.mjs failed (exit $LASTEXITCODE) - secondary methods would ship at vanilla scale against a laddered main recipe." }

# ⭐ THE CRAFT RUNGS' 1836 WORKFORCE (BALANCE_FRAMEWORK §10.91.1 item 6, user-ruled 2026-09-30, "that's a must"): the untyped
#   history pops of every state holding craft levels are carved into typed shopkeepers / machinists matching the craft staffing,
#   population unchanged. AFTER emit_secondaries, because it reads the final 1836 map (x10 levels, minted secondary names) and the
#   minted secondaries' scaled employment. A book without crafts emits nothing and REMOVES any file an earlier craft book left here
#   (common/history is never wiped by the clean step above).
& node (Join-Path $PSScriptRoot 'emit_craft_start.mjs') $modAbs $cfgPath
if ($LASTEXITCODE -ne 0) { throw "emit_craft_start.mjs failed (exit $LASTEXITCODE) - the craft rungs would start without their workforce in the right professions." }

# ⭐ THE TIER-REFERENCE FIX (POLISH_1_0.md §2, TIER_REFERENCE_AUDIT.md §5.1 and PART 2, all rulings of 2026-10-21): every vanilla script
#   position that names a tiered industry rewritten to the rung set ruled for it — 63 vanilla files regenerated from the live game, helper
#   triggers / effects / values, six throughput modifier types, the Montenegro check (gated on ip3_content). Every transform asserts its
#   match count and THROWS on drift; a scan THROWS on any tiered reference left outside an owned file or its ACCEPTED list. AFTER
#   emit_secondaries (the minted names) and emit_craft_start, BEFORE emit_value_overrides (which edits two of its copies).
& node (Join-Path $PSScriptRoot 'emit_vanilla_refs.mjs') $modAbs $cfgPath
if ($LASTEXITCODE -ne 0) { throw "emit_vanilla_refs.mjs failed (exit $LASTEXITCODE) - vanilla script would keep pointing at rung 0." }

# ⭐ VANILLA'S JOURNAL-ENTRY-CONDITIONAL AI DESIRE ONTO THE RUNGS (BALANCE_FRAMEWORK §10.109.2, user-ruled 2026-11-08, GAME_UPDATE_1_15 Q7):
#   the if / else_if blocks of each tiered industry's vanilla ai_value (the five-year plan, the Tsar's reforms, Metternich ...) appended to
#   every NON-CRAFT rung's ai_value on top of its tier value; a vanilla key inside them rewritten to the industry's non-craft rungs. Edits
#   the building files this script wrote; throws on a form it does not know. Preflight L47 checks the result.
& node (Join-Path $PSScriptRoot 'emit_ai_value_adds.mjs') $modAbs $cfgPath
if ($LASTEXITCODE -ne 0) { throw "emit_ai_value_adds.mjs failed (exit $LASTEXITCODE) - vanilla's journal-entry AI desire would be dropped on the rungs." }

# ⭐ RULED VANILLA VALUES, CHANGED IN PLACE (config `vanilla_value_overrides`, tools/emit_value_overrides.mjs; first use: the four flat
#   research bonuses x1/3, POLISH_1_0.md Q1). LAST among the content emitters: a file an earlier step already wrote (the company files,
#   the reference fix's transforms, the static modifiers) is edited in that copy, never re-copied from vanilla. Absent -> nothing.
& node (Join-Path $PSScriptRoot 'emit_value_overrides.mjs') $modAbs $cfgPath
if ($LASTEXITCODE -ne 0) { throw "emit_value_overrides.mjs failed (exit $LASTEXITCODE) - a ruled vanilla value would ship at vanilla's number." }

# ⭐ THE AI'S CONSTRUCTION TARGET: A TERM ON THE INVESTMENT POOL'S SIZE (config `ai_construction.pool_size_term`, BALANCE_FRAMEWORK §10.135;
#   first book 1.2.d2.1). Edits the default strategy file emit_vanilla_refs wrote. Absent -> nothing (vanilla's target).
$aiConArgs = @($modAbs, $cfgPath); if (-not $Release) { $aiConArgs += "--debug" }
& node (Join-Path $PSScriptRoot 'emit_ai_construction.mjs') @aiConArgs
if ($LASTEXITCODE -ne 0) { throw "emit_ai_construction.mjs failed (exit $LASTEXITCODE) - the AI's construction target would be vanilla's." }

# ⭐ THE AI REWORK (config `ai_rework`, tools/emit_ai_rework.mjs + tools/ai_rework_rules/; the Kuromi-ish recreation, first books 1.2.d9*,
#   2026-12-16): asserted edits on vanilla AI script, each file regenerated from the live game text (or the build's own copy where an earlier
#   emitter wrote it). AFTER emit_ai_construction (it edits the same wanted_construction_output) and every other writer of these files.
#   Absent -> nothing.
& node (Join-Path $PSScriptRoot 'emit_ai_rework.mjs') $modAbs $cfgPath
if ($LASTEXITCODE -ne 0) { throw "emit_ai_rework.mjs failed (exit $LASTEXITCODE) - the AI rework would ship broken or not at all." }

# an AI base value on every method of chosen method groups (config `pm_ai_value_groups`, the labour-shortage probes of 2026-12-02); after every
#   emitter that writes production methods. Absent -> nothing.
& node (Join-Path $PSScriptRoot 'emit_pm_group_ai_value.mjs') $modAbs $cfgPath
if ($LASTEXITCODE -ne 0) { throw "emit_pm_group_ai_value.mjs failed (exit $LASTEXITCODE)." }

# CHEAPER AUTOMATION (config `automation_inputs`, tools/emit_automation_inputs.mjs; 2026-12-10, the automation rework): every goods input of every
#   automation and transport method of the FINAL build, multiplied; the methods are tools/lib_automation_methods.mjs's. Absent -> nothing.
& node (Join-Path $PSScriptRoot 'emit_automation_inputs.mjs') $modAbs $cfgPath
if ($LASTEXITCODE -ne 0) { throw "emit_automation_inputs.mjs failed (exit $LASTEXITCODE) - the automation lines would keep their full inputs." }

# the external AI's stage post (see its stage base above): its other files, its technologies' AI weights merged into ours, every check
if ($extBaseDir) {
    & node (Join-Path $PSScriptRoot 'emit_external_ai.mjs') $modAbs $cfgPath --stage post
    if ($LASTEXITCODE -ne 0) { throw "emit_external_ai.mjs --stage post failed (exit $LASTEXITCODE) - the external AI is not merged." }
}

# ⭐ THE AI BASE VALUE OF UNTIERED AND DEPOSIT BUILDINGS (config `raw_ai_values`, tools/emit_raw_ai_values.mjs; BALANCE_FRAMEWORK §10.169,
#   first book 1.2.d15). Edits the building files this script wrote, after every other writer of them. Absent -> nothing.
& node (Join-Path $PSScriptRoot 'emit_raw_ai_values.mjs') $modAbs $cfgPath
if ($LASTEXITCODE -ne 0) { throw "emit_raw_ai_values.mjs failed (exit $LASTEXITCODE) - the ruled AI values would ship at vanilla's." }

# ⭐ THE INTERFACE (config `ui`, first book 1.2.1.d1, BALANCE_FRAMEWORK §10.179): one pictogram per industry on the company screens, one line per
#   industry for a throughput bonus. Both read what every emitter above wrote (company lists, modifier types, names), so they run last. Absent -> nothing.
& node (Join-Path $PSScriptRoot 'emit_company_gui.mjs') $modAbs $cfgPath
if ($LASTEXITCODE -ne 0) { throw "emit_company_gui.mjs failed (exit $LASTEXITCODE) - the company screens would show every tier, or a broken panel." }
& node (Join-Path $PSScriptRoot 'emit_bonus_text.mjs') $modAbs $cfgPath
if ($LASTEXITCODE -ne 0) { throw "emit_bonus_text.mjs failed (exit $LASTEXITCODE) - a throughput bonus would be misdescribed." }
# the one-button production method controls (config ui.method_controls, BALANCE_FRAMEWORK 10.180): scripts, scripted GUIs, texts and the toolbar on
#   the buildings panel. Reads the methods and groups every emitter above wrote, so it runs after them. Absent -> nothing.
if ($Release -and $cfg -and $cfg.ui -and $cfg.ui.method_controls_selftest) { throw "ui.method_controls_selftest is a probe switch (emit_method_controls.mjs): a release build cannot carry it." }
if ($Release -and $cfg -and $cfg.ui -and $cfg.ui.method_controls_probe) { throw "ui.method_controls_probe is a probe switch (emit_method_controls.mjs): a release build cannot carry it." }
& node (Join-Path $PSScriptRoot 'emit_method_controls.mjs') $modAbs $cfgPath
if ($LASTEXITCODE -ne 0) { throw "emit_method_controls.mjs failed (exit $LASTEXITCODE) - the method buttons would call scripts that do not exist." }

# ⚠ THE ELECTRICITY BUILD CONDITION IS DEFERRED TO MOD 1.1 OR LATER (the user, 2026-10-26, BALANCE_FRAMEWORK §10.106): built and seen working in
#   the probe, but a `possible` that scans the state's buildings "can have unexpected performance consequences". For 1.0 it is a known issue
#   that a building running only on electricity can be built without a grid (its methods still carry vanilla's gate, check 9). To bring it
#   back, call it here, after every building writer (dams included), and turn lint_pm_combos check 10 from a warning into a failure:
#     & node (Join-Path $PSScriptRoot 'emit_electricity_gate.mjs') $modAbs $cfgPath

# ⭐ A RELEASE BUILD CARRIES NO LOGGING (POLISH_1_0.md H8): after the last content emitter, every debug_log line the build wrote into its own
#   zzz_pm_rehaul* script files goes (the manifest in zzz_pm_rehaul_diag.txt stays; vanilla files keep vanilla's lines). It throws on a log
#   line in a form it does not know, so a new emitter's logging cannot ship silently.
if ($Release) {
    & node (Join-Path $PSScriptRoot 'strip_release_logging.mjs') $modAbs
    if ($LASTEXITCODE -ne 0) { throw "strip_release_logging.mjs failed - this release build would ship debug logging." }
}

# ⭐ THE FINAL STATE, after every content emitter: no emitter wrote over another's file unread, the map carries the book's slots, the construction
#   target carries its term (landmine L58; the last two are walked again by preflight).
Remove-Item Env:PMR_EMIT_TRACE, Env:NODE_OPTIONS -ErrorAction SilentlyContinue
& node (Join-Path $PSScriptRoot 'lint_emit_trace.mjs') $emitTrace $modAbs
if ($LASTEXITCODE -ne 0) { throw "lint_emit_trace.mjs failed - an emitter wrote over an earlier emitter's file (landmine L58); the trace is kept at $emitTrace" }
Remove-Item -LiteralPath $emitTrace -ErrorAction SilentlyContinue
& node (Join-Path $PSScriptRoot 'lint_map_slots.mjs') $modAbs $cfgPath
if ($LASTEXITCODE -ne 0) { throw "lint_map_slots.mjs failed - the built map lacks slots of the book (landmine L58)." }
& node (Join-Path $PSScriptRoot 'emit_ai_construction.mjs') $modAbs $cfgPath --check
if ($LASTEXITCODE -ne 0) { throw "emit_ai_construction.mjs --check failed - the AI's construction target does not carry the book's term." }

# 🛑 NEVER UNLOCK DLC CONTENT (CLAUDE.md, the user 2026-10-21): every vanilla-path file the build ships keeps vanilla's count of
#   `has_dlc_feature` lines and `dlc =` fields. On the FINAL state, after every content emitter.
& node (Join-Path $PSScriptRoot 'check_dlc_gates.mjs') $modAbs
if ($LASTEXITCODE -ne 0) { throw "check_dlc_gates.mjs failed - a replaced vanilla file lost a DLC gate." }
# EVERY VANILLA NAME OUR OWN SCRIPT USES MUST RESOLVE in the game it is built against (laws, regions, building and ship types, technologies,
#   on-actions, triggers, effects, modifier types, icons, defines): a missing one fails only in the engine, as error.log lines (ON_GAME_UPDATE
#   §2.2.4; GAME_UPDATE_1_15 U19). On the FINAL state, after every content emitter. Honors $env:VIC3_GAME like the emitters.
& node (Join-Path $PSScriptRoot 'lint_vanilla_names.mjs') --mod $modAbs
if ($LASTEXITCODE -ne 0) { throw "lint_vanilla_names.mjs failed - a name our script takes from vanilla does not exist in the game it is built against." }
# VANILLA AI DRAWS THE MOD MUST NOT TOUCH (2026-11-08, the user on the Tsar's educational reform: "It's important to not have something in our mod
#   that breaks this AI draw"): the chain's files not shipped, its blocks in our owned copies identical to vanilla's, our school-law lines pure adds,
#   no file of ours redefining a chain key (FINDINGS F268 §5). On the FINAL state, after every content emitter.
& node (Join-Path $PSScriptRoot 'lint_protected_vanilla.mjs') --mod $modAbs
if ($LASTEXITCODE -ne 0) { throw "lint_protected_vanilla.mjs failed - the mod reaches into a vanilla AI draw it must leave alone (the Tsar's educational reform)." }

if (-not $NoLint) {
    $bashPath = $null
    $cmd = Get-Command bash -ErrorAction SilentlyContinue
    if ($cmd) { $bashPath = $cmd.Source }
    else {
        foreach ($p in @("$env:ProgramFiles\Git\bin\bash.exe", "${env:ProgramFiles(x86)}\Git\bin\bash.exe", "$env:LOCALAPPDATA\Programs\Git\bin\bash.exe")) {
            if (Test-Path $p) { $bashPath = $p; break }
        }
    }
    if ($bashPath) {
        Write-Output "Running linter..."
        $env:PM_MOD_DIR = $modRel      # tell lint.sh which mod folder to read (default 'mod')
        $env:PM_LADDER  = $ladderPath  # ...and which tier map to lint against (temp copy for alt builds)
        try { & $bashPath (Join-Path $repo 'tools/lint.sh') }
        finally { Remove-Item Env:\PM_MOD_DIR, Env:\PM_LADDER -ErrorAction SilentlyContinue }
    } else {
        Write-Output "bash (Git Bash) not found - run the linter separately:  bash tools/lint.sh"
    }

    # --- L18: THE SOLVENCY LINTER (BALANCE_FRAMEWORK 10.63) -----------------------------------------
    # Every tier's BASE production method must be able to break even at SOME price inside the engine's
    # own 25-175% band: target BE <= 175, wages included. A tier that cannot is unsellable at any price
    # the market can produce, and nothing else notices - which is exactly why F67 survived for months.
    # DELIBERATELY SEPARATE from lint.sh's BE check, for the two reasons that let F67 through: that
    # check reads ladder_tiers.txt, which EXCLUDES no_mass_be industries (port, railway, power - three
    # of the six sub-1 tiers), and its test is CIRCULAR, comparing a recipe against a target_be the
    # solver restates FROM that recipe. This one recomputes from the goods block and reads nothing else.
    $solvLint = Join-Path $repo 'tools/lint_solvency.mjs'
    if (Test-Path $solvLint) {
        Write-Output "Running solvency linter (L18)..."
        & node $solvLint --config $cfgPath
        if ($LASTEXITCODE -ne 0) { throw "SOLVENCY LINT FAILED (L18): a tier cannot break even at any price in the engine's 25-175% band. See BALANCE_FRAMEWORK 10.63." }
    } else {
        Write-Output "WARN: tools/lint_solvency.mjs missing - L18 not checked"
    }
    # THE TWO HARD TECH RULES (user-ruled 2026-08-30), checked against the EMITTED mod, not the config:
    #   1. no orphaned technology EVER (being a prerequisite does not count as content);
    #   2. no technology may gate two rungs of one industry (they would unlock together, so the later
    #      rung is free and that step of the ladder costs no research at all).
    $techLint = Join-Path $repo 'tools/lint_tech_content.mjs'
    if (Test-Path $techLint) {
        Write-Output "Running tech-content linter (orphans + duplicate gates)..."
        & node $techLint $modRel $cfgPath
        if ($LASTEXITCODE -ne 0) { throw "TECH CONTENT LINT FAILED: an orphaned technology, or one gating two rungs of one industry. See CLAUDE.md section 2.6 and BUGS_AND_FIXES 2026-08-30." }
    } else {
        Write-Output "WARN: tools/lint_tech_content.mjs missing - the two hard tech rules are NOT checked"
    }
    # LANDMINE L13 - a starting factory converted onto a tier its own production method contradicts.
    # L14 asks whether the owner can UNLOCK what it owns; this asks whether the factory landed on the
    # RIGHT RUNG. A wrongly-placed factory keeps valid permission, so L14 passes while 1836 has
    # silently stopped matching vanilla.
    $startLint = Join-Path $repo 'tools/lint_start_conversion.mjs'
    if (Test-Path $startLint) {
        Write-Output "Running start-conversion linter (L13)..."
        & node $startLint $modRel $cfgPath
        if ($LASTEXITCODE -ne 0) { throw "START-CONVERSION LINT FAILED (L13): a vanilla method with no tier to land on, a factory shifted across the ladder, or a stray building key. See TESTBED_LANDMINES.md L13." }
    } else {
        Write-Output "WARN: tools/lint_start_conversion.mjs missing - L13 not checked"
    }
    # LANDMINE L31 - THE ERA RULE (user-ruled 2026-09-13, BALANCE_FRAMEWORK 10.78): every rung sits within one era of
    # its technology's, one rung per era, output and value added rising with era, and an A/B book's multipliers are
    # functions of the rung's ERA and never of its index. Reads the CONFIG and its paired tree - a hand edit or a book
    # from the pre-pass generator (automotive's e2 rung priced as an 1836 one, every batch to 2026-09-13) fails here.
    $eraLint = Join-Path $repo 'tools/lint_tier_eras.mjs'
    if (Test-Path $eraLint) {
        Write-Output "Running era-rule linter (L31)..."
        & node $eraLint --config $cfgPath
        if ($LASTEXITCODE -ne 0) { throw "ERA-RULE LINT FAILED (L31): a rung placed or priced by its order in the industry rather than by its era. Regenerate the book; see BALANCE_FRAMEWORK 10.78 and TESTBED_LANDMINES.md L31." }
    } else {
        Write-Output "WARN: tools/lint_tier_eras.mjs missing - L31 not checked"
    }
    # THE PRODUCTION-METHOD COMBINATION RULE (user-ruled 2026-10-02, BALANCE_FRAMEWORK 10.93) - HARD, unlike lint.sh's
    # goods-only negative check, which only prints: no legal combination of methods takes an input good, an output good or any
    # profession's employment below zero; no building shows a method gated on main methods it does not carry (the vanilla
    # Elastics / Precision Tools / Bone China the craft rungs displayed at vanilla numbers); no 1836 block names a method its
    # building lacks; no secondary runs beside a main method two or more eras older; no labour-saving method on a craft rung.
    $comboLint = Join-Path $repo 'tools/lint_pm_combos.mjs'
    if (Test-Path $comboLint) {
        Write-Output "Running production-method combination linter..."
        & node $comboLint $modAbs $cfgPath
        if ($LASTEXITCODE -ne 0) { throw "PM-COMBINATION LINT FAILED: a method combination takes a good or a job below zero, a dead or anachronistic method is shown, or a 1836 block names a method its building lacks. See BALANCE_FRAMEWORK 10.93." }
    } else {
        Write-Output "WARN: tools/lint_pm_combos.mjs missing - the method-combination rule is NOT checked"
    }


}
# alt builds used a throwaway ladder in TEMP; remove it now that the linter is done with it.
if ($isAlt -and $ladderPath -and (Test-Path $ladderPath)) { Remove-Item $ladderPath -Force -ErrorAction SilentlyContinue }

# --- stamp the build time into the mod NAME so it's obvious in the launcher which build is loaded ---
$metaPath = Join-Path $modAbs '.metadata\metadata.json'
$ts = Get-Date -Format 'yyyy-MM-dd HH:mm'
$meta = Get-Content $metaPath -Raw
$meta = [regex]::Replace($meta, '("name"\s*:\s*"[^"]*?)\s*\(built[^)]*\)(")', '${1}${2}')          # strip any prior "(built ...)"
# the version the NAME shows: a debug build's book number (major.minor.dN[.M], BALANCE_FRAMEWORK §10.134), else metadata.json's own `version` -
# always rewritten, because the name in mod/.metadata is the last build's and would carry its number into another book or a release
$nameVersion = if (-not $Release -and $cfg._debug_version) { [string]$cfg._debug_version } else { [string](ConvertFrom-Json $meta).version }
$meta = [regex]::Replace($meta, '("name"\s*:\s*"[^"]*Version )[0-9][0-9a-z.]*', ('${1}' + $nameVersion))
# the game version at the head of the name: "[1.15]" in a release (the Workshop title form), bare "1.15" in a debug build - the engine reads a bracketed
# name as a data expression when a save lists a missing mod, ~18 error lines at the main menu (TESTBED_OPERATIONS §4; the user, 2026-11-25, §10.136)
$meta = [regex]::Replace($meta, '("name"\s*:\s*")\[?(\d+\.\d+)\]? ', $(if ($Release) { '${1}[${2}] ' } else { '${1}${2} ' }))
if ($Release) {
    # a release build's name is the mod's name alone (POLISH_1_0.md R1)
    [System.IO.File]::WriteAllText($metaPath, $meta, $noBom)
    Write-Output "RELEASE BUILD: no build stamp in the mod name; version $((ConvertFrom-Json $meta).version)"
} else {
    $meta = [regex]::Replace($meta, '("name"\s*:\s*"[^"]*)(")', ('${1} (built ' + $ts + ')${2}'))   # append fresh timestamp
    [System.IO.File]::WriteAllText($metaPath, $meta, $noBom)
    Write-Output "Build timestamp: $ts (mod name)"
}

# --- post-build checks on the FINISHED mod (the dry-run guarantee; also guards deploy) ---
$problems = Invoke-ModChecks $modAbs $cfg
if ($problems.Count -gt 0) {
    Write-Output "MOD CHECKS FAILED for ${modRel}:"
    $problems | ForEach-Object { Write-Output "  - $_" }
    if ($DryRun) { Remove-Item $modAbs -Recurse -Force -ErrorAction SilentlyContinue; Write-Output "Dry-run folder deleted." }
    throw "Post-build mod checks failed ($($problems.Count) problem(s))."
}
Write-Output "MOD CHECKS PASSED: $modRel is a complete build."

# --- PREFLIGHT: walk TESTBED_LANDMINES.md against what we just emitted ---
# Invoke-ModChecks answers "is this build COMPLETE". Preflight answers "does this build carry a known
# landmine" - the failures where nothing fails: a c:TAG that errors half a million times once its
# country is annexed, a script value that reads zero instead of erroring, telemetry that changed
# without a schema bump. Those are invisible to every other check we run, which is why this one
# throws rather than warns. -NoPreflight exists for a broken detector, not for a hurry.
if (-not $NoPreflight) {
    & (Join-Path $PSScriptRoot 'preflight.ps1') -Mod $modAbs -Config $cfgPath -Quiet
    if ($LASTEXITCODE -ne 0) {
        $global:LASTEXITCODE = 0
        if ($DryRun) { Remove-Item $modAbs -Recurse -Force -ErrorAction SilentlyContinue; Write-Output "Dry-run folder deleted." }
        throw "PREFLIGHT FAILED - see the landmine IDs above and TESTBED_LANDMINES.md. Override with -NoPreflight only if the DETECTOR is wrong."
    }
    $global:LASTEXITCODE = 0
}

# --- dry run: we proved a full build works; delete the throwaway folder and stop (never deploy) ---
if ($DryRun) {
    Remove-Item $modAbs -Recurse -Force
    Write-Output "DRY RUN OK: built + checked $modRel, then deleted it. Canonical mod/ untouched."
    return
}
# --- alternate save target: keep it, but never deploy (only the canonical mod/ deploys) ---
if ($SaveTo) {
    Write-Output "Saved alternate build -> $modRel (not deployed)."
    return
}

# --- deploy: mirror mod/ into the Paradox mod folder as a REAL copy ---
# The Paradox launcher does not traverse directory junctions (it reports the mod as ~48 bytes),
# so we deploy an actual copy. build.ps1 re-mirrors on every build, keeping iteration one command.
if (-not $NoDeploy) {
    $src  = Join-Path $repo 'mod'
    # The shell's Documents folder, not %USERPROFILE%\Documents: OneDrive often redirects it on Windows 11 (POLISH_1_0.md H10).
    $dest = Join-Path ([Environment]::GetFolderPath('MyDocuments')) 'Paradox Interactive\Victoria 3\mod\pm_tech_rehaul'
    if (Test-Path $dest) {
        $di = Get-Item $dest -Force
        if ($di.Attributes -band [System.IO.FileAttributes]::ReparsePoint) {
            [System.IO.Directory]::Delete($dest, $false)   # remove old junction; write real files instead
        }
    }
    & robocopy $src $dest /MIR /NFL /NDL /NJH /NJS /NP /R:1 /W:1 | Out-Null
    $rc = $LASTEXITCODE; $global:LASTEXITCODE = 0
    if ($rc -ge 8) { Write-Warning "Deploy: robocopy reported errors (exit $rc)" }
    else { Write-Output "Deployed real copy -> $dest" }
}
