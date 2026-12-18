// WHERE AN EXTERNAL AI MOD'S FROZEN COPY IS READ FROM (2026-12-18, §10.157: the canon 1.2.d8d merges Kuromi's AI 8.0).
//   The copy is vendored in the repository under external/<the folder name of the book's `external_ai.path`> (Kuromi's permission, the
//   user 2026-12-18), so the canon builds from a clone; a book keeps its absolute `path`, the record of what was measured, and that path is
//   the fallback where the repository holds no copy. Which copy is read changes nothing: emit_external_ai.mjs checks its layout fingerprint
//   against the book's `layout_sha` and throws on any other. Neither copy present: throws (never a silent fall back to vanilla's text).
//   .gitattributes keeps external/** byte-exact (-text): a line-ending conversion would change the file sizes the fingerprint reads.
import { existsSync } from 'node:fs';
import { join, dirname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
export const REPO = join(dirname(fileURLToPath(import.meta.url)), '..');
export function externalRoot(X) {
  const abs = X.path.replace(/\\/g, '/').replace(/\/+$/, '');
  const vend = join(REPO, 'external', basename(abs)).replace(/\\/g, '/');
  if (existsSync(vend)) return vend;
  if (existsSync(abs)) return abs;
  throw new Error(`external_ai ${X.name}: no copy at ${vend} (the repository's) nor at ${abs} (the book's path)`);
}

// The book's amendments to the external text (`external_ai.amend`, ids of tools/external_ai_amendments.mjs; §10.158): applied to the text
//   of one external file as it is read. An unknown id, or an amendment whose file the external mod lacks, throws; so does an edit that does
//   not match exactly once (applyEdit). `report` collects "id: file" for the build log.
import { AMENDMENTS } from './external_ai_amendments.mjs';
import { applyEdit } from './lib_ai_rework.mjs';
export function bookAmendments(X, relFiles) {
  const ids = X.amend || [];
  const list = ids.map(id => AMENDMENTS.find(a => a.id === id) || (() => { throw new Error(`external_ai.amend: unknown amendment ${id}`); })());
  if (relFiles) for (const a of list) if (!relFiles.includes(a.file)) throw new Error(`external_ai.amend ${a.id}: the external mod has no ${a.file}`);
  return list;
}
export function amendText(X, rel, text, report = []) {
  let t = text;
  for (const a of bookAmendments(X).filter(a => a.file === rel)) { t = applyEdit(t, a, `external_ai.amend ${a.id}`); report.push(`${a.id}: ${rel}`); }
  return t;
}
