// A BOOK ON A NEW RELEASE OF ITS EXTERNAL AI MOD (2026-12-24; first use 1.2.d18: Kuromi's AI 8.0 -> 8.1; the procedure is ON_GAME_UPDATE
// §2.1.1 "On a Kuromi release").
//
//   node tools/make_external_release_config.mjs --base config/mod_config.1.2.d17.2.json --name 1.2.d18 --folder kuromi_ai_8.1 \
//        --release-name "Kuromi's AI 8.1" --frozen "<when and from what>" [--drop-amend id1,id2,... | --drop-amend all] --ruling '<words>'
//
// Writes config/mod_config.<name>.json and its tree twin (a verbatim copy of the base's): the base with `external_ai` pointed at the new
// release's frozen copy (external/<folder>, which must exist; `path` C:/claude-code/<folder> as the fallback, as for 8.0), its layout
// fingerprint recomputed exactly as emit_external_ai.mjs computes it (run_schedule.ps1's Get-ModLayoutSha), and the named amendments
// (`external_ai.amend`) removed: a case of an earlier drift check that the new release handles itself is closed (ON_GAME_UPDATE §2.1.1
// step 3). Every amendment kept must still apply to the new text exactly once, or this throws. Nothing else moves but the records; prove
// it by field diff.
import { readFileSync, writeFileSync, copyFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { createHash } from 'node:crypto';
import { REPO, amendText, bookAmendments } from './lib_external_ai.mjs';

const args = process.argv.slice(2);
const opt = k => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const die = m => { console.error('make_external_release_config: ' + m); process.exit(1); };
const BASE = opt('--base'), NAME = opt('--name'), FOLDER = opt('--folder'), RNAME = opt('--release-name'), FROZEN = opt('--frozen'), RULING = opt('--ruling');
if (!BASE || !NAME || !FOLDER || !RNAME || !FROZEN || !RULING) die('usage: --base <book> --name <1.2.dN> --folder <external folder> --release-name <name> --frozen <text> [--drop-amend ids|all] --ruling <words>');
const raw = readFileSync(BASE, 'utf8').replace(/^\uFEFF/, '');
const j = JSON.parse(raw);
if (!j.external_ai) die(`${BASE}: no external_ai`);
const ROOT = join(REPO, 'external', FOLDER);
if (!existsSync(ROOT)) die(`${ROOT}: no frozen copy - copy the release into external/ first`);

// the layout fingerprint, as emit_external_ai.mjs computes it
const walk = d => readdirSync(d).flatMap(n => { const p = join(d, n); return statSync(p).isDirectory() ? walk(p) : [p]; });
const ent = walk(ROOT).map(p => ({ k: '\\' + relative(ROOT, p).split(sep).join('\\'), n: statSync(p).size }))
  .sort((a, b) => { const x = a.k.toLowerCase(), y = b.k.toLowerCase(); return x < y ? -1 : x > y ? 1 : 0; });
const layout = createHash('sha256').update(ent.map(e => `${e.k}:${e.n};`).join(''), 'utf8').digest('hex').slice(0, 16);

const before = j.external_ai.amend || [];
const dropArg = opt('--drop-amend') || '';
const DROP = dropArg === 'all' ? [...before] : dropArg.split(',').filter(Boolean);
for (const id of DROP) if (!before.includes(id)) die(`--drop-amend ${id}: not in the base's external_ai.amend`);
const kept = before.filter(id => !DROP.includes(id));
const old = { name: j.external_ai.name, path: j.external_ai.path, layout_sha: j.external_ai.layout_sha };
j.external_ai = { ...j.external_ai, name: RNAME, path: `C:/claude-code/${FOLDER}`, layout_sha: layout, frozen: FROZEN };
if (kept.length) j.external_ai.amend = kept; else delete j.external_ai.amend;
try { // every kept amendment must still apply to the new text
  const files = [...new Set(bookAmendments(j.external_ai).map(a => a.file))];
  for (const rel of files) { const p = join(ROOT, rel); if (!existsSync(p)) die(`${rel}: not in the new copy`); amendText(j.external_ai, rel, readFileSync(p, 'utf8').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n')); }
} catch (e) { die(e.message); }
const sha = createHash('sha256').update(raw, 'utf8').digest('hex');
j._debug_version = NAME;
j._external_release_variant = { base: { file: BASE.replace(/\\/g, '/'), sha256: sha, debug_version: JSON.parse(raw)._debug_version },
  from: old, to: { name: RNAME, folder: `external/${FOLDER}`, layout_sha: layout }, amendments_dropped: DROP, amendments_kept: kept,
  ruling: RULING, generated: new Date().toISOString(),
  command: `node tools/make_external_release_config.mjs --base ${BASE.replace(/\\/g, '/')} --name ${NAME} --folder ${FOLDER} --release-name "${RNAME}" --frozen "${FROZEN}"${dropArg ? ` --drop-amend ${dropArg}` : ''} --ruling '${RULING}'` };
const out = `config/mod_config.${NAME}.json`;
if (existsSync(out)) die(`${out} exists - a named book is a record, make a new name`);
writeFileSync(out, JSON.stringify(j));
const twinIn = BASE.replace(/mod_config\.(.+)\.json$/, 'tech_tree_options.$1.json'), twinOut = `config/tech_tree_options.${NAME}.json`;
if (!existsSync(twinIn)) die(`${twinIn}: the base's tree twin is missing`);
copyFileSync(twinIn, twinOut);
console.log(`${out}: ${BASE} on ${RNAME} (layout ${layout}, was ${old.layout_sha}); amendments dropped ${DROP.length ? DROP.join(', ') : 'none'}, kept ${kept.length ? kept.join(', ') : 'none'}; twin ${twinOut}`);
console.log('sha256 ' + createHash('sha256').update(readFileSync(out)).digest('hex'));
