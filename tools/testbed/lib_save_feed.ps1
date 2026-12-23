<#
  THE SAVE FEED (landmine L62, 2026-12-23; BUGS_AND_FIXES 2026-12-23). Dot-sourced by run_observer.ps1; preflight's Test-LmL62 runs it on
  a throwaway folder.

  The engine's -continuelastsave loads the save whose TITLE continue_game.json names (L32). The harness used to copy the save it wanted
  loaded over "<that title>.v3". After a player's manual save the pointer names the PLAYER'S file, so a continuation launched after the
  user saved as Egypt wrote an observer autosave over egypt_1859_03_24.v3 (2026-12-23 00:31, the 1.2.d17 ownengines probe): the
  playthrough was lost.

  The rule now: the harness writes into the game's save folder ONLY under a name it owns - the engine's rotating slots
  (autosave.v3, autosave_1..4.v3, never autosave_exit.v3) or its own feed name, pmr_harness_feed.v3 - and refuses anything else.
  When the pointer names a file that is not one of those, the harness points the engine at its own feed name instead of overwriting it.
#>

$script:HarnessFeedTitle = 'pmr_harness_feed'

function Test-HarnessOwnedSaveName {
    param([string]$Name)
    return ($Name -match '^(autosave(_[1-9])?|pmr_harness_feed)\.v3$')
}

function Assert-HarnessFeedTarget {
    # the one gate before any copy into the save folder: throw on a name the harness does not own
    param([string]$Target)
    $name = Split-Path -Leaf $Target
    if (-not (Test-HarnessOwnedSaveName $name)) {
        throw "L62: refusing to write '$name' into the save folder - not a harness-owned name (autosave slots or $($script:HarnessFeedTitle).v3); it may be the player's save"
    }
}

function Set-ContinuePointer {
    # point the engine's continue pointer at Title, keeping the pointer's other fields
    param([string]$Doc, [string]$Title)
    $cg = Join-Path $Doc 'continue_game.json'
    $o = [ordered]@{ title = $Title; desc = 'Observing NONE'; date = (Get-Date).ToString('yyyy-MM-dd HH:mm:ss'); rawGameVersion = '' }
    try {
        if (Test-Path -LiteralPath $cg) {
            $old = Get-Content -LiteralPath $cg -Raw | ConvertFrom-Json
            if ($old.desc) { $o.desc = [string]$old.desc }
            if ($old.rawGameVersion) { $o.rawGameVersion = [string]$old.rawGameVersion }
        }
    } catch { }
    $nl = "`n"
    $txt = '{' + $nl + ((@($o.Keys) | ForEach-Object { "`t""$_"":`t" + (ConvertTo-Json ([string]$o[$_])) }) -join (',' + $nl)) + $nl + '}' + $nl
    [System.IO.File]::WriteAllText($cg, $txt, (New-Object System.Text.UTF8Encoding $false))
}

function Invoke-SaveFeed {
    <#
      Copy Source into the save folder so that -continuelastsave loads exactly it. Returns the title fed.
      -OwnTitle: always feed under pmr_harness_feed (a continuation: the player's autosave slots are not touched either).
      Otherwise the pointer's title is kept when it is an engine autosave slot (the crash-resume feed, L32's proven path), and replaced
      by the harness's own title when it is anything else.
    #>
    param([string]$Doc, [string]$SaveDir, [string]$Source, [switch]$OwnTitle)
    $title = 'autosave'
    $cg = Join-Path $Doc 'continue_game.json'
    try { if (Test-Path -LiteralPath $cg) { $t = (Get-Content -LiteralPath $cg -Raw | ConvertFrom-Json).title; if ($t) { $title = [string]$t } } } catch { }
    if ($OwnTitle -or -not (Test-HarnessOwnedSaveName ($title + '.v3'))) {
        $title = $script:HarnessFeedTitle
        Set-ContinuePointer -Doc $Doc -Title $title
    }
    $target = Join-Path $SaveDir ($title + '.v3')
    Assert-HarnessFeedTarget $target
    Copy-Item -LiteralPath $Source -Destination $target -Force
    (Get-Item -LiteralPath $target).LastWriteTime = Get-Date    # Test-OwnSaveIsNewest reads mtime: the fed copy is this run's newest
    return $title
}
