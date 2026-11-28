// fill_nobook.mjs — a ledger of an arm with NO BOOK OF OURS (vanilla + an overlay, e.g. the profit-only method AI of 2026-11-27): the
// mod's own tier and research-entry panels have nothing to read there. Writes <outDir>/no_book.json with the reason and replaces each
// card holding those panels with a "Not read" note that keeps its tables as hidden elements (their renderers still find them).
// fill_verify.mjs then excuses exactly the manifest's bookOnly tables, and only in that form. Run after fill_assemble, before fill_verify.
//   node tools/testbed/ledger/fill_nobook.mjs <outDir> "<reason>"
import { readFileSync, writeFileSync } from 'node:fs'; import { join } from 'node:path';
const [OUT, REASON] = process.argv.slice(2); if (!OUT || !REASON) { console.error('usage: fill_nobook.mjs <outDir> "<reason>"'); process.exit(1); }
const f = join(OUT, 'REPORT.html'); let h = readFileSync(f, 'utf8');
writeFileSync(join(OUT, 'no_book.json'), JSON.stringify({ reason: REASON }, null, 1));
const WHY = 'this arm has no book of ours, so it has no tiered rungs to read (' + REASON + ').';
function cardAround(id) {
  const at = h.indexOf(`id="${id}"`); if (at < 0) throw new Error('no ' + id);
  const start = h.lastIndexOf('<div class="card', at); let depth = 0, end = -1;
  const re = /<div\b|<\/div>/g; re.lastIndex = start; let m;
  while ((m = re.exec(h))) { depth += m[0] === '</div>' ? -1 : 1; if (depth === 0) { end = m.index + 6; break; } }
  return { start, end, body: h.slice(start, end) };
}
let cards = 0;
for (const id of ['t-empb2', 't-oldp', 't-wempb2', 't-woldp']) {
  const c = cardAround(id); const title = (/<h3[^>]*>([\s\S]*?)<\/h3>/.exec(c.body) || [, id])[1];
  const ids = [...c.body.matchAll(/<table id="(t-[^"]+)"/g)].map(m => m[1]);
  h = h.slice(0, c.start) + `<div class="card"><h3>${title}</h3><p class="dim">Not read: ${WHY}</p>${ids.map(i => `<table id="${i}" hidden></table>`).join('')}</div>` + h.slice(c.end); cards++;
}
for (const id of ['t-je-w', 't-je-s']) {
  const n = h.replace(new RegExp(`<table id="${id}"[^>]*></table>`), `<p class="dim">Not read: this arm has none of the mod’s research journal entries.</p><table id="${id}" hidden></table>`);
  if (n === h) throw new Error('no ' + id); h = n;
}
writeFileSync(f, h); console.log(`replaced ${cards} tier cards and the 2 research-entry tables`);
