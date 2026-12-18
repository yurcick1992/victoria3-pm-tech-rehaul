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
