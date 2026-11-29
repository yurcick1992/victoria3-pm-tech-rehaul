// Phase B of the configuration audit: widen the defines probe (BALANCE_FRAMEWORK 10.118.1) to named defines of any namespace,
// opt-in per overlay (`wide_defines: true`), as 10.118.4 records. Exact replacements, each asserted to match once; the AI-approach
// session's uncommitted force_subsidies hunks in both files are left as they are.
import { readFileSync, writeFileSync } from 'node:fs';
const R = 'C:/claude-code/victoria 3 PM and tech rehaul/';
const swap = (file, pairs) => { let t = readFileSync(R + file, 'utf8'); const crlf = t.includes('\r\n'); if (crlf) t = t.replace(/\r\n/g, '\n');
  for (const [a, b] of pairs) { const n = t.split(a).length - 1; if (n !== 1) throw new Error(`${file}: expected 1 match, found ${n}: ${a.slice(0, 90)}`); t = t.replace(a, () => b); }
  writeFileSync(R + file, crlf ? t.replace(/\n/g, '\r\n') : t); console.log(`${file}: ${pairs.length} replacement(s)`); };

// ---------------------------------------------------------------- probe_overlay.mjs
swap('tools/testbed/probe_overlay.mjs', [
[`} else if (po.kind === 'pm_ai_defines') {
  // ---- the AI's production-method scoring defines (NAI PRODUCTION_METHOD_*), each key checked against vanilla's 00_ai.txt
  const defs = po.defines || {};
  const ai = readV('common/defines/00_ai.txt');
  const naiKeys = new Set([...ai.matchAll(/^\\s*([A-Z0-9_]+)\\s*=/gm)].map(m => m[1]));
  const lines = [];
  for (const [k, v] of Object.entries(defs)) {
    if (!/^PRODUCTION_METHOD_/.test(k)) throw new Error(\`pm_ai_defines: \${k} is not a PRODUCTION_METHOD_* define\`);
    if (!naiKeys.has(k)) throw new Error(\`pm_ai_defines: no vanilla define \${k} in common/defines/00_ai.txt\`);
    if (typeof v !== 'number' || !Number.isFinite(v)) throw new Error(\`pm_ai_defines: \${k} must be a finite number (got \${v})\`);
    lines.push(\`\\t\${k} = \${v}\`);
  }
  if (lines.length) put('common/defines/zzz_v3tb_probe_pm_ai.txt', header(\`NAI production-method scoring: \${lines.map(l => l.trim()).join(', ')}\`) + \`NAI = {\\n\${lines.join('\\n')}\\n}\\n\`);`,
`} else if (po.kind === 'pm_ai_defines') {
  // ---- the AI's production-method scoring defines (NAI PRODUCTION_METHOD_*), each key checked against vanilla's 00_ai.txt.
  //      \`wide_defines: true\` (2026-11-29, BALANCE_FRAMEWORK 10.118.4, the configuration audit's tests): any vanilla NAI define, and
  //      \`game_defines: { <namespace>: { <KEY>: number } }\` for the namespaces of vanilla's 00_defines.txt, each key checked against it.
  const defs = po.defines || {};
  const WIDE = po.wide_defines === true;
  const ai = readV('common/defines/00_ai.txt');
  const naiKeys = new Set([...ai.matchAll(/^\\s*([A-Z0-9_]+)\\s*=/gm)].map(m => m[1]));
  const lines = [];
  for (const [k, v] of Object.entries(defs)) {
    if (!WIDE && !/^PRODUCTION_METHOD_/.test(k)) throw new Error(\`pm_ai_defines: \${k} is not a PRODUCTION_METHOD_* define (set wide_defines: true for other defines)\`);
    if (!naiKeys.has(k)) throw new Error(\`pm_ai_defines: no vanilla define \${k} in common/defines/00_ai.txt\`);
    if (typeof v !== 'number' || !Number.isFinite(v)) throw new Error(\`pm_ai_defines: \${k} must be a finite number (got \${v})\`);
    lines.push(\`\\t\${k} = \${v}\`);
  }
  const blocks = lines.length ? [\`NAI = {\\n\${lines.join('\\n')}\\n}\\n\`] : [];
  const named = lines.map(l => l.trim());
  if (po.game_defines !== undefined) {
    if (!WIDE) throw new Error('pm_ai_defines: game_defines needs wide_defines: true');
    const vd = readV('common/defines/00_defines.txt');
    for (const [ns, kv] of Object.entries(po.game_defines)) {
      if (!/^N[A-Za-z]+$/.test(ns) || ns === 'NAI') throw new Error(\`pm_ai_defines: game_defines namespace \${ns} is not a 00_defines.txt namespace\`);
      const keys = new Set(); for (const m of vd.matchAll(new RegExp(\`^\${ns}\\\\s*=\\\\s*\\\\{([\\\\s\\\\S]*?)^\\\\}\`, 'gm'))) for (const k of m[1].matchAll(/^\\s*([A-Z][A-Z0-9_]*)\\s*=/gm)) keys.add(k[1]);
      if (!keys.size) throw new Error(\`pm_ai_defines: no namespace \${ns} in common/defines/00_defines.txt\`);
      const nl = [];
      for (const [k, v] of Object.entries(kv)) {
        if (!keys.has(k)) throw new Error(\`pm_ai_defines: no vanilla define \${ns}.\${k} in common/defines/00_defines.txt\`);
        if (typeof v !== 'number' || !Number.isFinite(v)) throw new Error(\`pm_ai_defines: \${ns}.\${k} must be a finite number (got \${v})\`);
        nl.push(\`\\t\${k} = \${v}\`); named.push(\`\${ns}.\${k} = \${v}\`);
      }
      if (nl.length) blocks.push(\`\${ns} = {\\n\${nl.join('\\n')}\\n}\\n\`);
    }
  }
  if (blocks.length) put('common/defines/zzz_v3tb_probe_pm_ai.txt', header(\`\${WIDE ? 'defines (wide, 10.118.4)' : 'NAI production-method scoring'}: \${named.join(', ')}\`) + blocks.join(''));`],
[`  if (!written.length) throw new Error('pm_ai_defines: neither defines nor grant_techs - an empty overlay is a control wearing the wrong name');`,
 `  if (!written.length) throw new Error('pm_ai_defines: neither defines, game_defines nor grant_techs - an empty overlay is a control wearing the wrong name');`],
]);

// ---------------------------------------------------------------- lib_same_book.ps1
const LINE = `-?[0-9]+(\\.[0-9]+)?([eE][-+]?[0-9]+)?$`;
swap('tools/testbed/lib_same_book.ps1', [
[`    Optionally (2026-11-27, F308's follow-up) \`pm_weights\`:`,
 `    WIDE DEFINES (2026-11-29, BALANCE_FRAMEWORK 10.118.4): an overlay that says \`wide_defines: true\` may set any vanilla NAI define and
    \`game_defines\` of 00_defines.txt's namespaces (probe_overlay.mjs checks every key against vanilla's files); the defines file then
    holds one block per namespace, every line \`<KEY> = <number>\`. The reason of 10.118.1 holds for every define: read at load,
    never stored in a save. Without the flag every rule above is unchanged.
    Optionally (2026-11-27, F308's follow-up) \`pm_weights\`:`],
[`    $defs = SbProp $po 'defines'
    $keys = @(if ($null -ne $defs) { $defs.PSObject.Properties | ForEach-Object { $_.Name } })
    if (-not $keys.Count) { $p += "DEFINES PROBE: the overlay sets no define - an empty overlay is a control wearing the wrong name" }
    foreach ($k in $keys) {
        if ($k -notmatch '^PRODUCTION_METHOD_[A-Z0-9_]+$') { $p += "DEFINES PROBE: define '$k' is not a PRODUCTION_METHOD_* define" }
        $v = $defs.$k
        if (-not ($v -is [int] -or $v -is [long] -or $v -is [double] -or $v -is [decimal])) { $p += "DEFINES PROBE: define '$k' is not a number ('$v')" }
    }
    return $p`,
`    $wide = ((SbProp $po 'wide_defines' $false) -eq $true)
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
    return $p`],
// the built control mod's defines file: blocks of defines, one per namespace
[`        $n = 0
        for ($i = 0; $i -lt $lines.Count; $i++) {
            $l = $lines[$i]
            if ($i -eq 0) { if ($l -ne 'NAI = {') { $problems += "the defines file does not open with 'NAI = {' (line: '$l')" }; continue }
            if ($i -eq $lines.Count - 1) { if ($l -ne '}') { $problems += "the defines file does not close with '}' (line: '$l')" }; continue }
            if ($l -match '^PRODUCTION_METHOD_[A-Z0-9_]+ = ${LINE}') { $n++ } else { $problems += "the defines file holds a line that is not a PRODUCTION_METHOD_* define: '$l'" }
        }
        if (-not $n) { $problems += "the defines file sets no define" }`,
`        $n = 0; $nonPm = 0; $inBlock = $false; $blocks = @()
        foreach ($l in $lines) {
            if (-not $inBlock) { if ($l -match '^(N[A-Za-z]+) = \\{$') { $inBlock = $true; $blocks += $Matches[1] } else { $problems += "the defines file holds a line outside a namespace block: '$l'" }; continue }
            if ($l -eq '}') { $inBlock = $false; continue }
            if ($l -match '^[A-Z][A-Z0-9_]+ = ${LINE}') { $n++; if ($l -notmatch '^PRODUCTION_METHOD_') { $nonPm++ } } else { $problems += "the defines file holds a line that is not a define: '$l'" }
        }
        if ($inBlock) { $problems += "the defines file leaves a namespace block open" }
        if (-not $n) { $problems += "the defines file sets no define" }`],
[`    $msg = if ($ok) { "defines probe: the built mod is the metadata, the telemetry instrument and $DEFINES_PROBE_FILE alone, which sets only PRODUCTION_METHOD_* defines" +`,
 `    $msg = if ($ok) { "defines probe: the built mod is the metadata, the telemetry instrument and $DEFINES_PROBE_FILE alone, which sets only defines" + $(if ($nonPm) { " ($nonPm beyond PRODUCTION_METHOD_*, blocks $($blocks -join ' '); wide, 10.118.4)" } else { ' (PRODUCTION_METHOD_* only)' }) +`],
// a book parent's defines file
[`        if (-not $lines.Count -or $lines[0] -ne 'NAI = {' -or $lines[-1] -ne '}') { $problems += "the defines file is not one NAI block" }
        $bad = @($lines | Select-Object -Skip 1 | Select-Object -SkipLast 1 | Where-Object { $_ -notmatch '^PRODUCTION_METHOD_[A-Z0-9_]+ = ${LINE}' })
        if ($bad.Count) { $problems += "the defines file holds line(s) that are not PRODUCTION_METHOD_* defines: $($bad -join ' | ')" }`,
`        $inBlock = $false; $bad = @(); $nd = 0
        foreach ($l in $lines) {
            if (-not $inBlock) { if ($l -match '^N[A-Za-z]+ = \\{$') { $inBlock = $true } else { $bad += $l }; continue }
            if ($l -eq '}') { $inBlock = $false; continue }
            if ($l -match '^[A-Z][A-Z0-9_]+ = ${LINE}') { $nd++ } else { $bad += $l }
        }
        if ($inBlock -or -not $nd) { $problems += "the defines file is not one or more closed namespace blocks of defines" }
        if ($bad.Count) { $problems += "the defines file holds line(s) that are not defines in a namespace block: $($bad -join ' | ')" }`],
]);
