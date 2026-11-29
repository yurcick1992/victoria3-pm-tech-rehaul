$ErrorActionPreference = 'Stop'
$Repo = 'C:\claude-code\victoria 3 PM and tech rehaul'
$T = 'C:\Users\User\AppData\Local\Temp\claude\8d67a24e417e0478\3ecec124-8d4f-4df7-b5ec-ace7bd258375\scratchpad\cfgtests\phaseB\t'
$env:VIC3_GAME = 'C:\claude-code\vic3_game_1.15.2\game'
. (Join-Path $Repo 'tools\testbed\lib_same_book.ps1')
function Show($name, $r) { "{0,-58} {1}" -f $name, ($(if ($r -is [array] -or $null -eq $r) { if (@($r).Count) { 'PROBLEMS: ' + (@($r) -join ' | ') } else { 'no problem' } } else { $r })) }

"--- config checks"
Show 'cfb_v_hire (wide, NAI + NEconomy)' (Get-DefinesProbeConfigProblems -SetupKind 'overlay' -ConfigPath (Join-Path $Repo 'tools\testbed\overlays\cfb_v_hire.json'))
Show 'cfb_m_raise (wide, NEconomy only)' (Get-DefinesProbeConfigProblems -SetupKind 'overlay' -ConfigPath (Join-Path $Repo 'tools\testbed\overlays\cfb_m_raise.json'))
Show 'vanilla_pm_profit (not wide, PM only)' (Get-DefinesProbeConfigProblems -SetupKind 'overlay' -ConfigPath (Join-Path $Repo 'tools\testbed\overlays\vanilla_pm_profit.json'))
Show 'BREAK: not wide, a non-PM NAI key' (Get-DefinesProbeConfigProblems -SetupKind 'overlay' -ConfigPath (Join-Path $T 'bad1.json'))
Show 'BREAK: game_defines without wide' (Get-DefinesProbeConfigProblems -SetupKind 'overlay' -ConfigPath (Join-Path $T 'bad3.json'))
Set-Content -LiteralPath (Join-Path $T 'bad4.json') -Value '{"probe_overlay":{"kind":"pm_ai_defines","wide_defines":true,"game_defines":{"NAI":{"X":1}}}}' -Encoding UTF8
Show 'BREAK: NAI given as a game_defines namespace' (Get-DefinesProbeConfigProblems -SetupKind 'overlay' -ConfigPath (Join-Path $T 'bad4.json'))
Set-Content -LiteralPath (Join-Path $T 'bad5.json') -Value '{"probe_overlay":{"kind":"pm_ai_defines","wide_defines":true,"force_subsidies":{"building_types":["building_railway"]},"defines":{"PRODUCTION_METHOD_PROFIT_FACTOR":1}}}' -Encoding UTF8
Show 'BREAK: wide + force_subsidies (a script)' (Get-DefinesProbeConfigProblems -SetupKind 'overlay' -ConfigPath (Join-Path $T 'bad5.json'))

"--- built control mod layout (m1: telemetry stand-ins + the wide defines file)"
$m1 = Join-Path $T 'm1'
New-Item -ItemType Directory -Force (Join-Path $m1 '.metadata'), (Join-Path $m1 'common\on_actions') | Out-Null
Set-Content -LiteralPath (Join-Path $m1 '.metadata\metadata.json') -Value '{}'
Set-Content -LiteralPath (Join-Path $m1 'common\on_actions\zzz_v3tb_telemetry.txt') -Value '# stand-in'
$r = Test-DefinesProbeLayout -ModPath $m1; Show 'wide defines file (NAI + NEconomy)' $r.Message
$df = Join-Path $m1 'common\defines\zzz_v3tb_probe_pm_ai.txt'; $orig = Get-Content -LiteralPath $df -Raw
Set-Content -LiteralPath $df -Value ($orig + "`non_monthly_pulse = { effect = { } }`n") -Encoding UTF8
$r = Test-DefinesProbeLayout -ModPath $m1; Show 'BREAK: a script line appended to the defines file' $r.Message
Set-Content -LiteralPath $df -Value ($orig -replace 'BUILDING_PROFIT_TARGET_TO_HIRE_EMPLOYEES = 0.1', 'BUILDING_PROFIT_TARGET_TO_HIRE_EMPLOYEES = yes') -Encoding UTF8
$r = Test-DefinesProbeLayout -ModPath $m1; Show 'BREAK: a non-numeric define value' $r.Message
Set-Content -LiteralPath $df -Value ($orig -replace '(?m)^\}\s*$\s*NEconomy', 'NEconomy') -Encoding UTF8
$r = Test-DefinesProbeLayout -ModPath $m1; Show 'BREAK: a namespace block left open' $r.Message
Set-Content -LiteralPath $df -Value $orig -Encoding UTF8
New-Item -ItemType Directory -Force (Join-Path $m1 'common\buildings') | Out-Null; Set-Content -LiteralPath (Join-Path $m1 'common\buildings\x.txt') -Value 'x'
$r = Test-DefinesProbeLayout -ModPath $m1; Show 'BREAK: a stray buildings file' $r.Message
Remove-Item -LiteralPath (Join-Path $m1 'common\buildings') -Recurse -Force

"--- book parent (a copy of the repo's built mod, 1.2.d5.1's build)"
$m3 = Join-Path $T 'm3'; if (Test-Path $m3) { Remove-Item $m3 -Recurse -Force }
Copy-Item -LiteralPath (Join-Path $Repo 'mod') -Destination $m3 -Recurse
$r = Add-DefinesProbeFile -ModPath $m3 -DefinesOverlay (Join-Path $Repo 'tools\testbed\overlays\cfb_m_hire.json') -Repo $Repo -Game $env:VIC3_GAME
Show 'cfb_m_hire on the book' ("{0}: {1}" -f $r.Ok, $r.Message)
Remove-Item $m3 -Recurse -Force; Copy-Item -LiteralPath (Join-Path $Repo 'mod') -Destination $m3 -Recurse
Set-Content -LiteralPath (Join-Path $T 'bad6.json') -Value '{"probe_overlay":{"kind":"pm_ai_defines","defines":{"PRODUCTION_METHOD_PROFIT_FACTOR":1},"grant_techs":{"file":"10_production.txt","eras":["era_1"]}}}' -Encoding UTF8
$r = Add-DefinesProbeFile -ModPath $m3 -DefinesOverlay (Join-Path $T 'bad6.json') -Repo $Repo -Game $env:VIC3_GAME
Show 'BREAK: an overlay that also writes a tech grant on the book' ("{0}: {1}" -f $r.Ok, $r.Message)
Remove-Item $m3 -Recurse -Force
