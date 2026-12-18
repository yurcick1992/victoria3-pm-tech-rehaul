// A BOOK THAT AMENDS ITS EXTERNAL AI'S TEXT IN THE BUILD (2026-12-18, §10.158; first use 1.2.d8d.1: the six cases of the first drift check).
//
//   node tools/make_external_amend_config.mjs --base config/mod_config.1.2.d8d.json --name 1.2.d8d.1 --amend id1,id2,...
//
// Writes config/mod_config.<name>.json and its tree twin (a verbatim copy of the base's): the base with the ids added to
// `external_ai.amend` (tools/external_ai_amendments.mjs; applied by lib_external_ai.mjs as emit_external_ai.mjs reads the external text).
// Every id must exist and must apply to the external copy exactly as written (checked here, the same check the build makes). Nothing else
// moves but the records; prove it by field diff.
import { readFileSync, writeFileSync, copyFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { externalRoot, amendText, bookAmendments } from './lib_external_ai.mjs';
import { AMENDMENTS } from './external_ai_amendments.mjs';
import { join } from 'node:path';

const args = process.argv.slice(2);
const opt = k => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const die = m => { console.error('make_external_amend_config: ' + m); process.exit(1); };
const BASE = opt('--base'), NAME = opt('--name'), IDS = (opt('--amend') || '').split(',').filter(Boolean);
if (!BASE || !NAME || !IDS.length) die(`usage: --base <book> --name <1.2.dN.M> --amend <ids: ${AMENDMENTS.map(a => a.id).join(',')}>`);
const raw = readFileSync(BASE, 'utf8').replace(/^\uFEFF/, '');
const j = JSON.parse(raw);
if (!j.external_ai) die(`${BASE}: no external_ai - nothing to amend`);
const before = j.external_ai.amend || [];
for (const id of IDS) if (before.includes(id)) die(`${id}: already in the base`);
j.external_ai = { ...j.external_ai, amend: [...before, ...IDS] };
try {
  const root = externalRoot(j.external_ai), files = [...new Set(bookAmendments(j.external_ai).map(a => a.file))];
  bookAmendments(j.external_ai, files);
  for (const rel of files) { const p = join(root, rel); if (!existsSync(p)) die(`${rel}: not in the external copy`); amendText(j.external_ai, rel, readFileSync(p, 'utf8').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n')); }
} catch (e) { die(e.message); }
const sha = createHash('sha256').update(raw, 'utf8').digest('hex');
j._debug_version = NAME;
j._external_amend_variant = { base: { file: BASE.replace(/\\/g, '/'), sha256: sha, debug_version: JSON.parse(raw)._debug_version },
  added: IDS.map(id => ({ id, why: AMENDMENTS.find(a => a.id === id).why })), generated: new Date().toISOString(),
  command: `node tools/make_external_amend_config.mjs --base ${BASE.replace(/\\/g, '/')} --name ${NAME} --amend ${IDS.join(',')}` };
const out = `config/mod_config.${NAME}.json`;
if (existsSync(out)) die(`${out} exists - a named book is a record, make a new name`);
writeFileSync(out, JSON.stringify(j));
const twinIn = BASE.replace(/mod_config\.(.+)\.json$/, 'tech_tree_options.$1.json'), twinOut = `config/tech_tree_options.${NAME}.json`;
if (!existsSync(twinIn)) die(`${twinIn}: the base's tree twin is missing`);
copyFileSync(twinIn, twinOut);
console.log(`${out}: ${BASE} + ${IDS.length} amendment(s) of the external text; twin ${twinOut}`);
console.log('sha256 ' + createHash('sha256').update(readFileSync(out)).digest('hex'));
