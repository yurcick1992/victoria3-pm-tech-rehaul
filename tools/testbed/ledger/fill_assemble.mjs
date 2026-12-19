// Splice every const this batch can support into the ledger template, and NEUTRALISE the ones it
// cannot. Leaving the template's shipped values in place would publish the PREVIOUS batch's numbers
// under this batch's title, which is the one failure mode a batch report must not have.
import {readFileSync, writeFileSync, existsSync} from 'node:fs';
import { join } from 'node:path';
const DIR = process.argv[2];
const J = n => JSON.parse(readFileSync(join(DIR, n), 'utf8'));
const C = J('consts.json'), EMP = J('emp.json'), PERF = J('perf_panel.json'), RD = J('report_data.json');
const D2raw = JSON.parse(readFileSync(join(DIR, 'report_data2.json'), 'utf8'));
const R = J('research.json'); const PB = J('payback.json');
const IDC = J('indecomp.json');
// ⭐ 2026-10-29: the old-plant census (fill_old_plants.mjs) and the two charts above the pages (fill_scorecard.mjs → intro.json)
const OLDP = J('old_plants.json'), INTRO = J('intro.json');
const OBS = J('obsolescence.json');   // fill_obsolescence.mjs — the in-market vs trade panel (2026-09-24, permanent, BOTH pages)
D2raw.techsT = R.techsT; D2raw.jeT = R.jeT;   // sections report_data2.mjs does not emit yet
const D2 = JSON.stringify(D2raw);
let s = readFileSync('tools/testbed/ledger/ledger_template.html', 'utf8');
// 2026-12-19: no research entries in the book (fill_research's jeT.none) → a note in place of each entry table, the table kept hidden for the script
if (R.jeT?.none) for (const id of ['t-je-w', 't-je-s']) {
  const t = `<table id="${id}" style="margin-top:10px"></table>`;
  if (!s.includes(t)) { console.error('ANCHOR MISSING: ' + id); process.exit(1); }
  s = s.replace(t, () => `<p class="dim">Not read: ${R.jeT.none}.</p><table id="${id}" hidden></table>`);
}
const rep = (re, val, label) => {
  if (!re.test(s)) { console.error('ANCHOR MISSING: ' + label); process.exit(1); }
  s = s.replace(re, () => val);
};
// --- construction ratio completes TRAJ's third slot -------------------------------------------
const YEARS = [1840,1860,1880,1900,1920,1935];
// THE LADDER IS COMPUTED, NOT BLANKED: most-built era and e0 share from the decade additions;
// frontier / stale rung payback from payback.json (build cost x GBP720 over annual profit per
// level at realised prices); stale staffing from the era census.
const LADDER = {};
for (const y of YEARS) {
  const p = PB[y], yr = RD.flat.years[y]; if (!p || !yr) continue;
  // ⚠ the decade's additions SUMMED OVER EVERY RUN (2026-10-08) — RD.flat is run 1 alone, which on a sixteen-run arm made the most-built
  //   era one seed's; the e0 staffing beside it stays run 1's (the era census is per run and only RD.flat carries it)
  const adds = (RD.flats || [RD.flat]).reduce((acc, f) => { (f.addsByDecade[Math.floor(y / 10) * 10] || []).forEach((v, i) => { acc[i] = (acc[i] || 0) + v; }); return acc; }, [0,0,0,0,0,0]);
  const tot = adds.reduce((a, b) => a + b, 0) || 1;
  LADDER[y] = ['e' + adds.indexOf(Math.max(...adds)), +(100 * adds[0] / tot).toFixed(0),
               'e' + p.topEra, p.frontier ?? 0, 'e0', p.stale ?? 0,
               +((yr.era && yr.era['0'] && yr.era['0'].staff) || 0)];
}
const TRAJ = {};
for (const y of YEARS) {
  const t = C.TRAJ[y]; if (!t) continue;
  // the MEDIAN over the arm's runs (2026-10-08; it read run 1 alone)
  const cms = (RD.flats || [RD.flat]).map(f => f.years[y]?.ptsAdd).filter(Number.isFinite).sort((a, b) => a - b);
  const cm = cms.length ? (cms.length % 2 ? cms[cms.length >> 1] : (cms[cms.length / 2 - 1] + cms[cms.length / 2]) / 2) : null, cv = RD.vanMean[y]?.ptsAdd;
  TRAJ[y] = [t[0], t[1], cm && cv ? +(cm / cv).toFixed(2) : 0];
}
// (WATCH, the tech-edge panel's seven positional slots, went with the panel on 2026-10-29, user)
rep(/^const GDP_FLAT=\{.*$/m, 'const GDP_FLAT=' + JSON.stringify(C.GDP_FLAT) + ';', 'GDP_FLAT');
rep(/^const GDP_VAN=\{.*$/m,  'const GDP_VAN='  + JSON.stringify(C.GDP_VAN)  + ';', 'GDP_VAN');
rep(/^const GDP_NB=\{.*$/m,   'const GDP_NB='   + JSON.stringify(C.GDP_NB)   + ';', 'GDP_NB');
rep(/^const EMP=\{.*$/m,      'const EMP='      + JSON.stringify(EMP)        + ';', 'EMP');
// the employment columns ARE LABELLED (fill_emp.mjs → emp_cols.json, lib_era_cols.mjs): e0 split into artisans / other on a craft
// book (user-ruled 2026-10-02). ⚠ REQUIRED: the template's default six labels would misname every column of a craft book's five.
rep(/^const EMP_COLS=\[.*$/m, 'const EMP_COLS=' + JSON.stringify(J('emp_cols.json')) + ';', 'EMP_COLS');
// old rungs beside their replacement (fill_emp.mjs → emp_b2.json, 2026-10-02): the "Who works where" section's answer to how much of the
// old-rung workforce is the ladder failing to retire a rung rather than a country with nothing newer
rep(/^const EMP_B2=\{.*$/m, 'const EMP_B2=' + JSON.stringify(J('emp_b2.json')) + ';', 'EMP_B2');
// the whole workforce outside the tier buildings, in groups (fill_emp.mjs → emp_grp.json, 2026-11-15): the second view of "Who works where". An out dir
// filled before it has none — rerun fill_emp.mjs; the gate refuses an empty EMP_GRP
rep(/^const EMP_GRP=\{.*$/m, 'const EMP_GRP=' + (existsSync(join(DIR, 'emp_grp.json')) ? readFileSync(join(DIR, 'emp_grp.json'), 'utf8') : '{}') + ';', 'EMP_GRP');
rep(/^const PROD_FLAT=\{.*$/m,'const PROD_FLAT='+ JSON.stringify(C.PROD_FLAT)+ ';', 'PROD_FLAT');
rep(/^const PROD_VAN=\{.*$/m, 'const PROD_VAN=' + JSON.stringify(C.PROD_VAN) + ';', 'PROD_VAN');
rep(/^const TRAJ=\{.*$/m,     'const TRAJ='     + JSON.stringify(TRAJ)       + ';', 'TRAJ');
rep(/^const WORLD_FULL=\{.*$/m,'const WORLD_FULL='+JSON.stringify(C.WORLD_FULL)+';', 'WORLD_FULL');
rep(/^const WORLD_PURE=\{.*$/m,'const WORLD_PURE='+JSON.stringify(C.WORLD_PURE)+';', 'WORLD_PURE');
rep(/^const LADDER=\{.*$/m,   'const LADDER=' + JSON.stringify(LADDER) + ';', 'LADDER');
rep(/^const PERF=\{.*$/m,     'const PERF='     + JSON.stringify(PERF)       + ';', 'PERF');
rep(/^const OLDP=\{.*$/m,     'const OLDP='     + JSON.stringify(OLDP)       + ';', 'OLDP');
rep(/^const INTRO=\{.*$/m,    'const INTRO='    + JSON.stringify(INTRO)      + ';', 'INTRO');
// ⭐ 2026-11-22 (§10.128): the prices-by-class panel (fill_prices.mjs → prices.json); an older fill without it keeps the template's empty
//   PRICES, which the panel prints as "not read"
if (existsSync(join(DIR, 'prices.json'))) rep(/^const PRICES=\{.*$/m, 'const PRICES=' + readFileSync(join(DIR, 'prices.json'), 'utf8').trim() + ';', 'PRICES');
else console.error('fill_assemble: no prices.json — the price panel prints "not read" (run fill_prices.mjs)');
rep(/^const INDECOMP=\{.*$/m, 'const INDECOMP=' + JSON.stringify(IDC)        + ';', 'INDECOMP');
rep(/^const OBS=\{.*$/m,      'const OBS='      + JSON.stringify(OBS)        + ';', 'OBS');
rep(/^const VA=\{flat:\{\},.*$/m, 'const VA=' + JSON.stringify(RD.VA) + ';', 'VA');
s = s.replace('__D2__', () => D2);
// LADDER is empty -> its loop would throw. Guard it.
s = s.replace('  const l=LADDER[y];', '  const l=LADDER[y]; if(!l) continue;');
// ⭐ SPLICE THE PROSE TOKENS. This step did not exist: fill_assemble handled every const and no
//   token, so an assembled report carried twelve unfilled __TOKEN__ placeholders and the shell's own
//   previous-batch prose. fill_verify caught it (that is what the gate is for), but the pipeline
//   should not have needed catching. Tokens come from tokens.json plus the five prose files.
{
  const tokFile = join(DIR, 'tokens.json');
  const tok = existsSync(tokFile) ? JSON.parse(readFileSync(tokFile, 'utf8')) : {};
  // ⭐ 2026-10-29: the scorecard (fill_scorecard.mjs) replaces the register and goals rows, its loss line goes to the footer, and the
  //   next-lever section is gone (user).
  for (const [name, file] of [['__LEDE__','lede.html'],['__SCORECARD__','scorecard.html'],['__LOSS__','scorecard_loss.html'],
                              ['__INCIDENTS__','incidents.html'],['__FOOTER__','footer.html'],['__REDFLAGS__','redflags.html'],
                              ['__DOWNSIZE_W__','downsize_world.html'],['__DOWNSIZE_S__','downsize_pool.html'],
                              ['__DEPOSITS_W__','deposits_world.html'],['__DEPOSITS_S__','deposits_pool.html']]) {
    const p = join(DIR, file);
    if (existsSync(p)) tok[name] = readFileSync(p, 'utf8');
  }
  // ⭐ 2026-11-07 (§10.107.6): the auto-downsizing section, one per view (fill_downsizing.mjs). An out dir from before it says so ON THE PAGE.
  for (const k of ['__DOWNSIZE_W__', '__DOWNSIZE_S__']) if (!tok[k]) {
    tok[k] = '<div class="card"><h3>Plants shrunk by auto-downsizing</h3><p class="dim">Not read for this report (no downsize_world.html / downsize_pool.html — run downsize_telemetry.mjs --json, then fill_downsizing.mjs).</p></div>';
    console.log('  ⚠ ' + k + ': no downsizing section in this out dir — the page says it was not read');
  }
  // ⭐ 2026-11-22 (F285): the tiered deposits' section, one per view (fill_deposits.mjs). An out dir from before it says so ON THE PAGE.
  for (const k of ['__DEPOSITS_W__', '__DEPOSITS_S__']) if (!tok[k]) {
    tok[k] = '<div class="card"><h3>Tiered deposits</h3><p class="dim">Not read for this report (no deposits_world.html / deposits_pool.html — run fill_deposits.mjs).</p></div>';
    console.log('  ⚠ ' + k + ': no deposit section in this out dir — the page says it was not read');
  }
  // A TABLE WRITTEN INTO THE PROSE (lede, incidents, footer) is wrapped in a scrolling box here, so it can never run past the page's right
  //   edge — the laggard table of F249's lede did (2026-10-29).
  for (const k of ['__LEDE__', '__INCIDENTS__', '__FOOTER__']) if (tok[k])
    tok[k] = tok[k].replace(/(<div class="tablewrap">\s*)?<table([\s\S]*?)<\/table>/g, (m, w, body) => w ? m : '<div class="tablewrap"><table' + body + '</table></div>');
  // (__FIRSTRUN__, the run the Shortlist page's one-run panels read, went on 2026-11-15: report_data2.mjs aggregates every run now)
  // ⭐ 2026-11-15: the run counts under every chart's title (the figid line) — the group's usable runs, the same lists every step read
  for (const [k, f] of [['__NMOD__', '_mod.txt'], ['__NVAN__', '_van.txt']]) if (!tok[k]) {
    if (!existsSync(join(DIR, f))) { console.error('MISSING ' + f + ' — the chart headers need the run counts'); process.exit(1); }
    tok[k] = String(readFileSync(join(DIR, f), 'utf8').trim().split(',').filter(Boolean).length);
  }
  // ⭐ SINCE 2026-10-08 THE PAGE CARRIES THE RED FLAGS' HEADLINE AND A SUMMARY, NOT THE LISTING (user: "at least 100 times too large to be
  //   readable"): redflag_metrics.mjs writes redflags_card.html with a __RF_SUMMARY__ token, the redflag-summary skill writes
  //   redflags_summary.html (3–15 sentences), and the flag-by-flag listing stays in redflags_full.html beside the report. The card wins over a
  //   legacy redflags.html (an out dir from before the change, which held the listing itself). Without a summary the token stays and
  //   fill_verify refuses the report.
  if (existsSync(join(DIR, 'redflags_card.html'))) {
    const card = readFileSync(join(DIR, 'redflags_card.html'), 'utf8'), sp = join(DIR, 'redflags_summary.html');
    // the summary goes INTO the card here, not through the token map: the map is applied in key order, and a token spliced after its own
    // substitution has run would survive into the page
    tok.__REDFLAGS__ = existsSync(sp) ? card.split('__RF_SUMMARY__').join(readFileSync(sp, 'utf8')) : card;
    if (!existsSync(sp)) console.log('  ⚠ redflags_summary.html absent — write it with the redflag-summary skill; fill_verify will refuse the report');
  }
  // ⭐ THE INPUT-PRICE RED FLAGS ARE PART OF EVERY REPORT (user-ruled 2026-10-03, BALANCE_FRAMEWORK §10.94): fill_ledger.sh writes redflags.html
  //   with ledger/input_price_flags.mjs --html. An out dir from before the ruling has none — it says so ON THE PAGE rather than dropping the card.
  if (!tok.__REDFLAGS__) {
    tok.__REDFLAGS__ = '<p class="dim">⚑ Input-price red flags: not read for this report (no redflags_card.html — run <code>input_price_flags.mjs --json</code> then <code>redflag_metrics.mjs</code>, BALANCE_FRAMEWORK §10.94).</p>';
    console.log('  ⚠ redflags_card.html absent — the page says the red flags were not read');
  }
  // ⚠ SEVERAL TOKENS LAND INSIDE SINGLE-QUOTED JS STRINGS (__SPREAD__, __MODVER__, … in render1's captions and the chart headers), so a
  //   straight apostrophe in one ("vanilla's path") is a SYNTAX ERROR that blanks every renderer after it — fill_verify caught it on
  //   2026-10-02. A word-internal ' becomes the typographic ’, which is what the shipped prose uses anyway; any other ' is reported.
  for (const k of Object.keys(tok)) {
    tok[k] = String(tok[k]).replace(/(\w)'(\w)/g, '$1’$2');
    if (/'/.test(tok[k]) && /^__[A-Z0-9_]+__$/.test(k) && !/\.html$/.test(k)) console.log('  ⚠ ' + k + ' still holds a straight quote — it may break a JS string');
  }
  let missing = [];
  for (const m of s.match(/__[A-Z_]+__/g) || []) if (!(m in tok) && !missing.includes(m)) missing.push(m);
  for (const [k, v] of Object.entries(tok)) s = s.split(k).join(v);
  if (missing.length) console.log('  ⚠ tokens with no source: ' + missing.join(' '));
  console.log('  tokens spliced: ' + Object.keys(tok).length);
}
// THE TITLE IS PER BATCH, not per template. Every batch publishes its own artifact, and a gallery of
// pages all called "Rehaul Batch Ledger" cannot be told apart. Drop a one-line title.txt in the out
// dir; absent, the template's own title stands (which is what the six-rung path has always used).
const TFILE = join(DIR, 'title.txt');
if (existsSync(TFILE)) {
  const t = readFileSync(TFILE, 'utf8').trim();
  if (!/<title>[^<]*<\/title>/.test(s)) { console.error('ANCHOR MISSING: <title>'); process.exit(1); }
  s = s.replace(/<title>[^<]*<\/title>/, () => '<title>' + t + '</title>');
  console.log('  title: ' + t);
}
writeFileSync(join(DIR, 'REPORT.html'), s);
console.log('assembled ->', join(DIR, 'REPORT.html'), (s.length/1024).toFixed(0) + ' KB');
