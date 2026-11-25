// WHEN A COUNTRY WENT UNDER 5% U* (the user, 2026-11-25: "if any ledger-tracked country is under 5% U*, display cleanly when it got past
// that threshold"; BALANCE_FRAMEWORK §10.104.2). The one definition: criteria.mjs computes it from its own U* and prints it, fill_scorecard.mjs
// shows it as scorecard lines. A reading, never a loss term and never an aim.
//   spellsUnder([[year, U], …], runLast) → { spells: [{ from, to, open, gone }], dropped, read }  over one country's yearly readings of one run
//     • a spell is a stretch of readings under the line; ONE reading at or above it between two under it does not end the spell;
//     • `open`: the spell still stands at the RUN's last reading (`runLast`), so the country went under in `from` and stayed; a country that
//       ceased to exist while under is `gone`, never open (Belgium joining the Netherlands in 1908 read "since 1873" until this was split);
//     • a closed spell of a single reading is a blip: left out and counted in `dropped` (an open one is kept whatever its length);
//     • a year without a reading (the country does not exist) ends a spell, as a reading above the line twice does.
//   node tools/testbed/ledger/lib_under.mjs --selftest
import { fileURLToPath } from 'node:url';
export const UNDER_LINE = 0.05;
// the ledger-tracked countries: the shortlist's members (lib_markets MEMBER_FAMILY) and the two other instrumented tags
export const TRACKED_EXTRA = { RUS: ['RUS'], JAP: ['JAP'] };
export const TRACKED_NAME = { GBR: 'Britain', USA: 'the USA', FRA: 'France', GER: 'Germany (or Prussia before it)', NET: 'the Netherlands', BEL: 'Belgium', UNL: 'the United Netherlands', RUS: 'Russia', JAP: 'Japan' };

export function spellsUnder(series, runLast = null, line = UNDER_LINE) {
  const s = [...series].filter(([y, u]) => Number.isFinite(y) && Number.isFinite(u)).sort((a, b) => a[0] - b[0]);
  if (!s.length) return { spells: [], dropped: 0, read: 0 };
  const raw = []; let cur = null, above = 0, prevY = null;
  for (const [y, u] of s) {
    if (cur && prevY !== null && y - prevY > 1) { raw.push(cur); cur = null; above = 0; }
    if (u < line) { if (cur) cur.to = y; else cur = { from: y, to: y, n: 0 }; cur.n++; above = 0; }
    else if (cur && ++above >= 2) { raw.push(cur); cur = null; above = 0; }
    prevY = y;
  }
  if (cur) raw.push(cur);
  const own = s[s.length - 1][0], last = runLast ?? own;
  const all = raw.map(x => ({ from: x.from, to: x.to, n: x.n, open: x.to === last, gone: x.to === own && own < last }));
  const spells = all.filter(x => x.open || x.n >= 2).map(({ from, to, open, gone }) => ({ from, to, open, gone }));
  return { spells, dropped: all.length - spells.length, read: s.length };
}
/** one run's cell: "1923" = went under in 1923 and stayed; "1909–1912" = under and back above; "never"; "no such country". */
export const cellOf = r => !r || !r.read ? 'no such country' : !r.spells.length ? 'never' : r.spells.map(x => x.open ? 'since ' + x.from : x.from + '–' + x.to + (x.gone ? ' (then gone)' : '')).join(', ');
/** the year a run's country first went under for a spell (NaN if never). */
export const firstOf = r => r && r.spells.length ? r.spells[0].from : NaN;
const med = a => { const s = a.slice().sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
/** many runs: "6 of 8 runs, from 1914 at the median (1901–1924)". */
export function summaryOf(rs) {
  const have = rs.filter(r => r && r.read), y = have.map(firstOf).filter(Number.isFinite);
  if (!have.length) return 'no such country in any run';
  if (!y.length) return 'none of ' + have.length + ' runs';
  return y.length + ' of ' + have.length + ' runs, ' + (y.length > 1 ? 'median ' + Math.round(med(y)) + ' (' + Math.min(...y) + '–' + Math.max(...y) + ')' : 'in ' + y[0]);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1] && process.argv.includes('--selftest')) {
  const S = (y0, ...v) => v.map((u, i) => [y0 + i, u / 100]);
  const T = [
    ['stays under', S(1920, 9, 4, 3, 2), 'since 1921'], ['never', S(1920, 9, 8), 'never'], ['back above', S(1920, 9, 4, 3, 9, 9, 9), '1921–1922'],
    ['one reading above does not end it', S(1920, 4, 3, 6, 4, 4), 'since 1920'], ['a blip is dropped', S(1920, 9, 4, 9, 9, 9), 'never'],
    ['last reading only', S(1934, 9, 8, 4), 'since 1936'], ['two spells', S(1900, 4, 4, 9, 9, 9, 3, 2), '1900–1901, since 1905'],
    ['exactly 5% is not under', S(1920, 5, 5), 'never'], ['absent', [], 'no such country'],
    ['a gap ends a spell', [...S(1900, 4, 4), ...S(1910, 4, 4)], '1900–1901, since 1910'], ['unsorted input', S(1920, 9, 4, 3).reverse(), 'since 1921'],
    ['above at the last reading is not open', S(1933, 4, 4, 4, 9), '1933–1935'],
    ['ceased to exist while under', S(1873, 4, 4, 4), '1873–1875 (then gone)', 1936], ['still there at the run’s end', S(1934, 4, 4, 4), 'since 1934', 1936],
    ['gone, but above at its last reading', S(1873, 4, 4, 9, 9), '1873–1874', 1936],
  ];
  let bad = 0; for (const [n, s, want, runLast] of T) { const got = cellOf(spellsUnder(s, runLast)); if (got !== want) { bad++; console.error('FAIL ' + n + ': ' + got + ', wanted ' + want); } }
  console.log(bad ? bad + ' of ' + T.length + ' failed' : 'lib_under: ' + T.length + ' of ' + T.length + ' cases pass'); process.exit(bad ? 1 : 0);
}
