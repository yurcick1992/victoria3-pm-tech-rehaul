// WHAT A VANILLA CHANGE DOES UNDER AN EXTERNAL AI MOD'S FROZEN TEXT (2026-12-18, §10.157; the procedure is ON_GAME_UPDATE §2.1.1).
//
//   node tools/check_external_ai_drift.mjs --from <vanilla game dir> --to <vanilla game dir> [--ext <external mod dir>] [--config <book>]
//
// Compares two vanilla versions (`--from`: the version the external mod was written for, or the oldest snapshot we hold; `--to`: the new
// one) on every place the external mod overrides vanilla, and sorts each change into:
//   MASKED   the external text wins over vanilla's change: a full-copy file whose new vanilla lines the external copy lacks, a whole-block
//            REPLACE whose target changed, or an INJECT that sets a key vanilla changed. Each is a case for the user (never resolved
//            automatically: the user, 2026-12-18, "Vanilla changes should not automatically override Kuromi changes. Each case needs a
//            discussion.")
//   PASSES   vanilla's change reaches the game: an INJECT that sets none of the changed keys (INJECT replaces only the keys it names).
//   RULED    a masked key that one of the book's amendments (`external_ai.amend`, tools/external_ai_amendments.mjs) targets: a case
//            the user has ruled; a full-copy hunk an amendment brought in reads as PASSES
//   GONE     the target no longer exists in the new vanilla (the external block would fail or create a stray block): a case for the user.
// Unchanged targets are counted, not listed. The external dir defaults to the book's (`--config`, default config/mod_config.json) through
// lib_external_ai.mjs. Exit 0 whatever it finds: it reports, the user rules.
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { externalRoot, REPO, amendText, bookAmendments } from './lib_external_ai.mjs';

const args = process.argv.slice(2);
const opt = k => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const die = m => { console.error('check_external_ai_drift: ' + m); process.exit(1); };
const FROM = opt('--from'), TO = opt('--to');
if (!FROM || !TO) die('usage: --from <vanilla game dir> --to <vanilla game dir> [--ext <dir>] [--config <book>]');
for (const d of [FROM, TO]) if (!existsSync(join(d, 'common'))) die(`${d}: not a game dir (no common/)`);
let EXT = opt('--ext'), XA = null;
if (!EXT) {
  const cfg = JSON.parse(readFileSync(opt('--config') || join(REPO, 'config/mod_config.json'), 'utf8').replace(/^﻿/, ''));
  if (!cfg.external_ai) die('the book carries no external_ai; pass --ext');
  EXT = externalRoot(cfg.external_ai); XA = cfg.external_ai;
}
// the book's amendments (§10.158) are read as part of the external text; a masked key an amendment targets is a ruled case
const AM = XA ? bookAmendments(XA) : [];
const walk = d => readdirSync(d).flatMap(n => { const p = join(d, n); return statSync(p).isDirectory() ? walk(p) : [p]; });
const rd = p => readFileSync(p, 'utf8').replace(/^﻿/, '').replace(/\r\n/g, '\n');
const strip = t => t.replace(/#[^\n]*/g, '');
const sq = s => s.replace(/\s+/g, ' ').trim();
function span(t, i) { let d = 1; while (i < t.length && d > 0) { const c = t[i]; if (c === '"') { i++; while (i < t.length && t[i] !== '"') i++; } else if (c === '{') d++; else if (c === '}') d--; i++; } return i; }
function block(t, name) {
  t = strip(t); const m = new RegExp(`^(?:[A-Z_]+:)?${name.replace(/\./g, '\\.')}\\s*=\\s*\\{`, 'm').exec(t); if (!m) return null;
  const s = m.index + m[0].length; return t.slice(s, span(t, s) - 1);
}
function keys(body) { // top-level key -> its value(s), squeezed; a repeated key keeps every value
  const out = {}; let i = 0; const re = /([A-Za-z0-9_:.@?]+)\s*(\?=|<=|>=|=|<|>)\s*/y;
  while (i < body.length) {
    if (/\s/.test(body[i])) { i++; continue; }
    re.lastIndex = i; const m = re.exec(body); if (!m) { i++; continue; }
    let j = re.lastIndex, val;
    if (body[j] === '{') { const e = span(body, j + 1); val = body.slice(j, e); j = e; } else { val = /^("[^"]*"|\S+)/.exec(body.slice(j))[1]; j += val.length; }
    out[m[1]] = (out[m[1]] ? out[m[1]] + ' || ' : '') + sq(val); i = j;
  }
  return out;
}
const cache = {};
const vblock = (root, dir, name) => {
  cache[root + dir] ??= existsSync(join(root, dir)) ? walk(join(root, dir)).filter(p => p.endsWith('.txt')).map(rd) : [];
  for (const t of cache[root + dir]) { const b = block(t, name); if (b != null) return b; } return null;
};
const rel = p => p.replace(/\\/g, '/').slice(EXT.replace(/\\/g, '/').length + 1);
const files = walk(EXT).filter(p => /\.txt$/.test(p) && /^(common|events)\//.test(rel(p)));
const out = { MASKED: [], RULED: [], PASSES: [], GONE: [] }; let same = 0;

for (const f of files) {
  const r = rel(f), t = XA ? amendText(XA, r, rd(f)) : rd(f);
  if (existsSync(join(TO, r)) || existsSync(join(FROM, r))) { // a full copy of a vanilla file
    if (!existsSync(join(TO, r))) { out.GONE.push(`${r}: the file is gone from the new vanilla`); continue; }
    const a = rd(join(FROM, r)).split('\n'), b = rd(join(TO, r)).split('\n');
    if (a.join('\n') === b.join('\n')) { same++; continue; }
    // hunks by a plain LCS on lines (vanilla files are a few thousand lines)
    const n = a.length, m = b.length, L = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = a[i] === b[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
    const hunks = []; let i = 0, j = 0, cur = null;
    const flush = () => { if (cur) hunks.push(cur); cur = null; };
    while (i < n || j < m) {
      if (i < n && j < m && a[i] === b[j]) { flush(); i++; j++; continue; }
      cur ??= { at: j + 1, del: [], add: [] };
      if (j < m && (i >= n || L[i][j + 1] >= L[i + 1][j])) cur.add.push(b[j++]); else cur.del.push(a[i++]);
    }
    flush();
    const ext = sq(strip(t));
    for (const h of hunks) {
      const addS = sq(strip(h.add.join('\n'))), delS = sq(strip(h.del.join('\n')));
      if (!addS && !delS) continue;
      const has = addS ? ext.includes(addS) : !ext.includes(delS);
      (has ? out.PASSES : out.MASKED).push(`${r} (full copy) new vanilla line ${h.at}: ${has ? 'the external copy already carries it' : `-${h.del.length} +${h.add.length} lines missing from the external copy`}\n      - ${delS.slice(0, 200)}\n      + ${addS.slice(0, 200)}`);
    }
    continue;
  }
  const dir = r.split('/').slice(0, -1).join('/');
  for (const m of t.matchAll(/^(INJECT|REPLACE|TRY_INJECT|TRY_REPLACE):([A-Za-z0-9_.]+)/gm)) {
    const kind = m[1].replace('TRY_', ''), name = m[2];
    const a = vblock(FROM, dir, name), b = vblock(TO, dir, name);
    if (b == null) { if (a != null) out.GONE.push(`${m[1]}:${name} (${r}): the target is gone from the new vanilla`); continue; }
    if (a == null) { out.MASKED.push(`${m[1]}:${name} (${r}): the target is new since --from (the external text was written against another version)`); continue; }
    if (sq(a) === sq(b)) { same++; continue; }
    const ka = keys(a), kb = keys(b), kx = keys(block(t, name));
    const changed = [...new Set([...Object.keys(ka), ...Object.keys(kb)])].filter(k => ka[k] !== kb[k]);
    const hit = kind === 'REPLACE' ? changed : changed.filter(k => k in kx);
    const lines = changed.map(k => `      ${k}${hit.includes(k) ? ' [the external text sets it]' : ''}\n        old: ${(ka[k] ?? '(absent)').slice(0, 200)}\n        new: ${(kb[k] ?? '(absent)').slice(0, 200)}${hit.includes(k) ? `\n        ext: ${(kx[k] ?? '(not set: REPLACE drops it)').slice(0, 200)}` : ''}`);
    const ruled = hit.length && hit.every(k => AM.some(a => a.file === r && a.obj === `${m[1]}:${name}` && a.key === k));
    (ruled ? out.RULED : hit.length ? out.MASKED : out.PASSES).push(`${m[1]}:${name} (${r}): ${kind === 'REPLACE' ? 'whole block replaced' : hit.length ? `sets ${hit.join(', ')}` : 'sets none of the changed keys'}\n${lines.join('\n')}`);
  }
}
console.log(`external AI drift: ${EXT}\n  vanilla ${FROM} -> ${TO}\n  ${out.MASKED.length} masked (cases for the user), ${out.GONE.length} gone, ${out.RULED.length} ruled by the book's amendments (${AM.map(a => a.id).join(', ') || 'none'}), ${out.PASSES.length} passing, ${same} unchanged\n`);
for (const k of ['MASKED', 'GONE', 'RULED', 'PASSES']) { if (!out[k].length) continue; console.log(`== ${k}`); for (const s of out[k]) console.log('  ' + s); console.log(); }
