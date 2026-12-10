// AUTOMATION AND TRANSPORT METHODS ONE BY ONE — does each pay at building level, where, and who runs it (2026-12-10, the automation rework,
// ROADMAP "The 1.2 work order" item 5; the user: "it is usually, but not always, profitable on a building level to automate with contemporary
// automation methods. Hopefully skewed towards higher automation rate in higher-tech countries and labour-scarce states" and "decide what
// discount to keep, automation type by automation type"). The per-METHOD twin of automation_pays.mjs (countries, every batch) and
// automation_by_state.mjs (probe legs against one parent save).
//
// TWO STEPS, both from KEPT saves (launch the batch with -KeepSaves):
//   1. --extract <run dir> [...]        writes <run dir>/bld_summaries/<year>.json.gz (save_state_summary.mjs --buildings) for --years
//   2. --arm <label>=<run dir>[,<run dir>…] --mod <label>=<built mod dir|mod>       reads them; several arms print side by side
//
// WHAT IS COUNTED (the definitions of CLAUDE.md §3.3 and automation_pays.mjs; the code is tools/lib_automation_methods.mjs, shared with the build): a LABOUR-SAVING method = a method outside its building's main
// group whose own employment sums below zero and that takes goods; TRANSPORT when it takes transportation, AUTOMATION otherwise — iron-only
// fences included here (the user, 2026-12-10: "that includes iron for fences"), which the two older readers leave out. The urban centre's
// lighting and public transport are out (bespoke ruling §10.139). Building level × group = one observation, weighted by levels.
//   · rho    = net added input cost ÷ wages saved, against the group's most labour-hungry PLAIN method the owner may run (< 1 = it pays;
//              0.8 / 1.2 as in the other readers); cost × (1 + throughput); wages at the building's own salary rate.
//   · rhoInc = the same against the NEXT-LOWER labour-saving method of the group the owner holds (by heads saved): whether the newer,
//              contemporary step pays over the older one. Equal to rho for the lowest step.
//   · a method that makes MORE of a good is not automation (irrigation, the sugar presses, the tobacco rollers: the user, 2026-12-10); a NEGATIVE
//     output (the coal a colliery's donkey engine burns) is an input.
//   · adoption = the share of the levels that may run a method and do run it, or a higher step of the same group ("ran+").
//   · prices: the owner's market on 1 January (markets.tsv), else the yearly wide feed of the July before (GW lines, 19 markets), else the
//     median of the markets read. Local goods (electricity, transportation) are the market's figure, not the state's: a known approximation.
// STATE LABOUR (the same save): peasants + unemployed ÷ the state's workforce: scarce < 3%, tight 3–10%, plentiful ≥ 10%.
// COUNTRY TECHNOLOGY: technologies held ÷ the leader's at that date: high ≥ 85%, mid 65–85%, low < 65%.
// CONTEMPORARY: the group's newest step the owner holds (the highest in heads saved).
//
//   --mults 1,0.75,0.5,0.25   re-prices every method at those multiples of its inputs with wages, prices and throughput HELD — a first-order
//                             guess for a book that was not played, never a reading of it (CLAUDE.md §2.8)
//   --years 1860,…,1935 · --json <out> · --by-key (one row per built method in place of the family)
import { readdirSync, readFileSync, existsSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname, isAbsolute } from 'node:path';
import { gunzipSync, gzipSync } from 'node:zlib';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url));
const TOOLS = join(here, '..', '..'), REPO = join(TOOLS, '..');
const { parse } = await import(pathToFileURL(join(TOOLS, 'lib_pdx_script.mjs')).href);
const { familyOf, isLabourSaving, kindOf, LEFT_OUT } = await import(pathToFileURL(join(TOOLS, 'lib_automation_methods.mjs')).href);
const { POP_SIZE_PACKAGE, wageUnits } = await import(pathToFileURL(join(TOOLS, 'lib_wage_model.mjs')).href);
const GAME = process.env.VIC3_GAME || 'C:/Program Files (x86)/Steam/steamapps/common/Victoria 3/game';
const args = process.argv.slice(2);
const opt = k => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const many = k => args.flatMap((a, i) => a === k ? [args[i + 1]] : []);
const abs = p => isAbsolute(p) ? p : join(REPO, p);
const YEARS = (opt('--years') || '1860,1870,1880,1890,1900,1910,1920,1930,1935').split(',').map(Number);

// ------------------------------------------------------------------------------------------------ 1. extract
if (args.includes('--extract')) {
  const dirs = args.slice(args.indexOf('--extract') + 1).filter((a, i, l) => !a.startsWith('--') && !(l[i - 1] || '').startsWith('--'));
  const rak = join(TOOLS, 'vendor', 'rakaly', 'rakaly.exe'), reader = join(TOOLS, 'testbed', 'save_state_summary.mjs');
  let bad = 0;
  for (const d0 of dirs) {
    const d = abs(d0), byYear = {};
    for (const f of readdirSync(join(d, 'save_summaries')).filter(f => f.endsWith('.json.gz') && !f.includes('.partial.')).sort()) {
      // the summary names its save; only its date is wanted, read from the head of the file's JSON
      const j = JSON.parse(gunzipSync(readFileSync(join(d, 'save_summaries', f)))); const [y, m, dd] = String(j.provenance?.date || '').split('.').map(Number);
      if (m === 1 && dd === 1 && YEARS.includes(y)) byYear[y] = f.replace(/\.json\.gz$/, '.v3');   // a resumed run's second copy of a date replaces the first
    }
    mkdirSync(join(d, 'bld_summaries'), { recursive: true });
    for (const y of YEARS) {
      const out = join(d, 'bld_summaries', `${y}.json.gz`); if (existsSync(out)) continue;
      const save = byYear[y] && join(d, 'saves', byYear[y]);
      if (!save || !existsSync(save)) { console.error(`${d0}: NO SAVE for ${y} (${byYear[y] || 'no summary of that date'})`); bad++; continue; }
      const melt = spawnSync(rak, ['melt', '--format', 'vic3', '--unknown-key', 'stringify', '-c', save], { maxBuffer: 2 ** 31 - 1 });
      if (!melt.stdout?.length) { console.error(`${d0} ${y}: the melt is empty (${melt.stderr})`); bad++; continue; }
      const tmp = join(d, 'bld_summaries', `.${y}.json`);
      const r = spawnSync(process.execPath, [reader, '-', '--buildings', '--out', tmp], { input: melt.stdout, maxBuffer: 2 ** 28 });
      if (r.status !== 0 || !existsSync(tmp)) { console.error(`${d0} ${y}: the reader failed (${String(r.stderr).slice(-300)})`); bad++; continue; }
      const t = readFileSync(tmp), j = JSON.parse(t);
      if (j.provenance?.date !== `${y}.1.1` || !j.bld_rows?.length) { console.error(`${d0} ${y}: read ${j.provenance?.date}, ${j.bld_rows?.length} buildings`); bad++; continue; }
      writeFileSync(out, gzipSync(t)); spawnSync('cmd', ['/c', 'del', tmp.replace(/\//g, '\\')]);
      console.log(`${d0} ${y}: ${j.bld_rows.length} buildings`);
    }
  }
  process.exit(bad ? 1 : 0);
}

// ------------------------------------------------------------------------------------------------ 2. read
const ARMS = many('--arm').map(s => [s.slice(0, s.indexOf('=')), s.slice(s.indexOf('=') + 1).split(',').map(abs)]);
const MODS = Object.fromEntries(many('--mod').map(s => s.includes('=') ? [s.slice(0, s.indexOf('=')), abs(s.slice(s.indexOf('=') + 1))] : ['*', abs(s)]));
if (!ARMS.length) { console.error('usage: --extract <run dir> … | --arm <label>=<run dir>,… --mod [<label>=]<built mod dir> [--years …] [--mults …] [--by-key] [--json out]'); process.exit(1); }
const MULTS = (opt('--mults') || '1').split(',').map(Number), BY_KEY = args.includes('--by-key'), JSON_OUT = opt('--json');
const BASE = Object.fromEntries(readFileSync(join(TOOLS, 'goods_prices.tsv'), 'utf8').split(/\r?\n/).filter(l => l && !l.startsWith('#')).map(l => l.split('\t')).map(([g, p]) => [g, +p]));
const word = v => v?.s?.replace(/^"|"$/g, '');
const blockOf = (st, k) => st.find(s => s.k === k)?.v?.b;
const words = b => (b || []).map(s => word(s.v)).filter(Boolean);
function book(mod) {
  const rd = rel => { const out = {}, files = new Map();
    for (const root of [GAME, mod].filter(Boolean)) { const d = join(root, rel); if (existsSync(d)) for (const f of readdirSync(d).filter(f => f.endsWith('.txt'))) files.set(f, join(d, f)); }
    for (const f of [...files.keys()].sort()) for (const s of parse(readFileSync(files.get(f), 'utf8'))) if (s.k && s.v?.b) out[s.k.replace(/^(INJECT|REPLACE):/, '')] = s.v.b;
    return out; };
  const PMR = rd('common/production_methods'), PMG = rd('common/production_method_groups'), B = rd('common/buildings'), PM = {}, BT = {};
  for (const [k, p] of Object.entries(PMR)) {
    const r = { k, emp: {}, gin: {}, gout: {}, techs: words(blockOf(p, 'unlocking_technologies')), mains: words(blockOf(p, 'unlocking_production_methods')) };
    for (const sc of blockOf(p, 'building_modifiers') || []) for (const m of sc.v?.b || []) {
      const v = +word(m.v); if (!Number.isFinite(v)) continue; let x;
      if ((x = /^building_employment_([a-z_]+)_add$/.exec(m.k))) r.emp[x[1]] = (r.emp[x[1]] || 0) + v;
      else if ((x = /^goods_input_([a-z_]+)_add$/.exec(m.k))) r.gin[x[1]] = (r.gin[x[1]] || 0) + v;
      else if ((x = /^goods_output_([a-z_]+)_add$/.exec(m.k))) { if (v < 0) r.burn = { ...r.burn, [x[1]]: -v }; else r.gout[x[1]] = (r.gout[x[1]] || 0) + v; }
    }
    r.wu = wageUnits(r.emp); r.head = Object.values(r.emp).reduce((a, n) => a + n, 0);
    r.outBase = Object.entries(r.gout).reduce((a, [g, q]) => a + q * (BASE[g] || 0), 0) - Object.entries(r.burn || {}).reduce((a, [g, q]) => a + q * (BASE[g] || 0), 0);
    PM[k] = r;
  }
  for (const [bk, b] of Object.entries(B)) { if (LEFT_OUT.test(bk)) continue;
    const gs = words(blockOf(b, 'production_method_groups')).slice(1).map(g => ({ g, ms: words(blockOf(PMG[g] || [], 'production_methods')).filter(k => PM[k]) }));
    const use = gs.map(x => ({ ...x, ls: x.ms.filter(k => isLabourSaving(PM[k])) })).filter(x => x.ls.length);
    for (const x of use) for (const k of x.ls) { PM[k].fam = familyOf(k); PM[k].kind = kindOf(PM[k]); }
    if (use.length) BT[bk] = use; }
  return { PM, BT };
}
const MARKET = { GBR: ['British', 'Commonwealth'], USA: ['American'], FRA: ['French', 'Communard'], GER: ['German'], NGF: ['North German'], PRU: ['Prussian'], NET: ['Dutch'], UNL: ['Dutch'], BEL: ['Belgian'],
  RUS: ['Russian'], JAP: ['Japanese'], CHI: ['Qing', 'Chinese'], TUR: ['Ottoman', 'Turkish'], AUS: ['Austrian', 'Austro-Hungarian'], SPA: ['Spanish'], BRZ: ['Brazilian'], PER: ['Persian'], MEX: ['Mexican'], ITA: ['Italian'] };
function prices(run) {   // year -> market name -> good -> £: 1 January rows, the July-before wide feed where a market has none
  const out = {}; const put = (y, m, g, p) => { if (p > 0) ((out[y] ||= {})[m] ||= {})[g] ??= p; };
  const f = join(run, 'markets.tsv');
  if (existsSync(f)) for (const l of readFileSync(f, 'utf8').split(/\r?\n/)) { const c = l.split('\t'); if (c.length > 8 && /\.1\.1$/.test(c[1])) put(+c[1].split('.')[0], c[2], c[4], +c[7]); }
  let t = join(run, 'logs_live', 'debug.log'); const buf = existsSync(t) ? readFileSync(t) : existsSync(t + '.gz') ? gunzipSync(readFileSync(t + '.gz')) : null;
  const one = readdirSync(join(run, 'save_summaries')).filter(f => f.endsWith('.json.gz') && !f.includes('.partial.')).sort()[0], tok = one && JSON.parse(gunzipSync(readFileSync(join(run, 'save_summaries', one)))).provenance?.token;
  if (buf && !tok) throw new Error(run + ': no run token in its harvest summaries — its wide-feed lines cannot be told from another run\'s');
  if (buf) { let i = 0; const NEED = Buffer.from('|GW|'); while ((i = buf.indexOf(NEED, i)) >= 0) { const e = buf.indexOf(10, i), s = buf.lastIndexOf(10, i) + 1, line = buf.toString('latin1', s, e < 0 ? buf.length : e); i = e < 0 ? buf.length : e;
    if (tok && !line.includes(tok)) continue; const p = line.slice(line.indexOf('|GW|') + 4).trim().split('|'); if (/\.7\.1$/.test(p[0])) put(+p[0].split('.')[0] + 1, p[1], p[2], +p[5]); } }
  return out;
}
const median = a => { const s = a.filter(Number.isFinite).sort((x, y) => x - y); return s.length ? (s.length % 2 ? s[s.length >> 1] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : NaN; };
const wq = (rows, v, q = 0.5) => { const s = rows.map(r => [v(r), r.L]).filter(([x]) => !Number.isNaN(x)).sort((a, b) => a[0] - b[0]); const T = s.reduce((a, [, w]) => a + w, 0); let c = 0; for (const [x, w] of s) { c += w; if (c >= q * T) return x; } return NaN; };
function readRun(run, bk) {
  const { PM, BT } = bk, P = prices(run), rows = [];
  for (const y of YEARS) {
    const f = join(run, 'bld_summaries', `${y}.json.gz`); if (!existsSync(f)) { console.error(`⚠ ${run}: no bld_summaries/${y} — extract first`); continue; }
    const s = JSON.parse(gunzipSync(readFileSync(f))); const mk = P[y] || {}; if (!Object.keys(mk).length) { console.error(`⚠ ${run}: no prices for ${y}`); continue; }
    const mid = {}; for (const [t, ns] of Object.entries(MARKET)) { const c = s.countries[t], n = ns.map(x => x + ' Market').find(x => mk[x]); if (c?.market != null && n && !(c.market in mid)) mid[c.market] = n; }
    const fb = {}; for (const g of Object.keys(BASE)) fb[g] = median(Object.values(mk).map(m => m[g]));
    const price = (n, g) => (n && mk[n]?.[g]) || (Number.isFinite(fb[g]) ? fb[g] : BASE[g] || 0);
    const lead = Math.max(...Object.values(s.countries).map(c => (c.technologies_held || []).length)); const held = {};
    for (const b of s.bld_rows) {
      const gs = BT[b.type]; if (!gs || !(b.levels > 0) || !(b.rate > 0)) continue; const st = s.states[b.state], c = st && s.countries[st.country]; if (!c) continue;
      const wf = s.state_wf[b.state] || 0; if (!(wf > 0)) continue; const free = ((st.lab?.peas || 0) + (st.lab?.unemp || 0)) / wf;
      const techs = held[st.country] ||= new Set(c.technologies_held || []), act = new Set(b.pms), mn = mid[c.market], tk = techs.size / lead;
      const exp = b.pms.reduce((a, m) => a + (PM[m]?.outBase || 0), 0) * b.staffing, va = b.out.reduce((a, [g, q]) => a + q * (BASE[g] || 0), 0);
      const tau = exp > 0 ? Math.min(2, Math.max(0, va / exp - 1)) : 0, w = b.rate / POP_SIZE_PACKAGE;
      for (const { g, ms, ls } of gs) {
        const may = k => (!PM[k].techs.length || PM[k].techs.some(t => techs.has(t))) && (!PM[k].mains.length || PM[k].mains.some(m => act.has(m)));
        const plain = ms.filter(k => !ls.includes(k) && may(k)), autos = ls.filter(may); if (!autos.length) continue;
        const base = plain.length ? plain.reduce((a, k) => PM[k].wu > PM[a].wu ? k : a) : null;   // a mandated group has no plain method: zero is the reference
        const q = base ? PM[base] : { wu: 0, head: 0, gin: {}, gout: {} };
        const ev = autos.map(k => { const p = PM[k]; let cin = 0, gain = 0; for (const [gd, n] of Object.entries(p.gin)) cin += n * price(mn, gd); for (const [gd, n] of Object.entries(p.burn || {})) cin += n * price(mn, gd);
          for (const [gd, n] of Object.entries(q.gin)) cin -= n * price(mn, gd); for (const [gd, n] of Object.entries(p.gout)) gain += n * price(mn, gd);
          return { k, cin: cin * (1 + tau), gain: gain * (1 + tau), saved: w * (q.wu - p.wu), head: -p.head }; }).sort((a, b) => a.head - b.head || a.cin - b.cin);
        const on = ev.findIndex(e => act.has(e.k));
        ev.forEach((e, i) => { const prev = i ? ev[i - 1] : null;
          rows.push({ y, bt: b.type, g, k: e.k, fam: PM[e.k].fam, kind: PM[e.k].kind, L: b.levels, cin: e.cin, gain: e.gain, saved: e.saved, dcin: e.cin - (prev?.cin || 0), dgain: e.gain - (prev?.gain || 0), dsaved: e.saved - (prev?.saved || 0),
            on: on === i, onPlus: on >= i, newest: i === ev.length - 1, mandated: !base, lab: free < 0.03 ? 'scarce' : free < 0.10 ? 'tight' : 'plentiful', tech: tk >= 0.85 ? 'high' : tk >= 0.65 ? 'mid' : 'low', tag: st.country, priced: !!mn }); });
      }
    }
  }
  return rows;
}
const rho = (r, m = 1) => r.saved > 0 ? (m * r.cin - r.gain) / r.saved : Infinity;
const rhoInc = (r, m = 1) => r.dsaved > 0 ? (m * r.dcin - r.dgain) / r.dsaved : Infinity;
const share = (rows, f) => { let L = 0, A = 0; for (const r of rows) { L += r.L; if (f(r)) A += r.L; } return L > 0 ? A / L : NaN; };
const pc = v => Number.isFinite(v) ? (100 * v).toFixed(0) + '%' : '–', f2 = v => Number.isFinite(v) ? v.toFixed(2) : '–', k0 = n => !(n > 0) ? '–' : n >= 1e3 ? (n / 1e3).toFixed(1) + 'k' : Math.round(n) + '';
const JOUT = {};
for (const [label, runs] of ARMS) {
  const mod = MODS[label] || MODS['*']; if (!mod) throw new Error(`no --mod for arm ${label}`);
  const bk = book(mod), R = runs.map(r => readRun(r, bk)), med = fn => median(R.map(fn)), J = JOUT[label] = { runs: runs.length, mod, types: {}, newest: {} };
  console.log(`\n==================== ${label}: ${runs.length} run(s), methods from ${mod}`);
  for (const m of MULTS) {
    const tag = m === 1 ? 'as played' : `inputs × ${m}, everything else HELD (a first-order guess)`;
    // A · the goal's own reading: the newest step each owner holds
    console.log(`\n## A · CONTEMPORARY methods (the newest step its owner holds), ${tag}: share of levels where it pays (rho < 1)${m === 1 ? ' / share running it' : ''}`);
    console.log('kind        where                    ' + YEARS.map(y => String(y).padStart(m === 1 ? 10 : 6)).join(''));
    for (const kind of ['automation', 'transport']) for (const [nm, p] of [['everywhere', () => true], ['high technology', r => r.tech === 'high'], ['mid technology', r => r.tech === 'mid'], ['low technology', r => r.tech === 'low'],
      ['scarce labour', r => r.lab === 'scarce'], ['tight labour', r => r.lab === 'tight'], ['plentiful labour', r => r.lab === 'plentiful'], ['high tech × scarce', r => r.tech === 'high' && r.lab === 'scarce'], ['high tech × plentiful', r => r.tech === 'high' && r.lab === 'plentiful']]) {
      const cell = YEARS.map(y => { const sel = r => r.y === y && r.kind === kind && r.newest && !r.mandated && p(r); const a = med(rs => share(rs.filter(sel), r => rho(r, m) < 1)), b = med(rs => share(rs.filter(sel), r => r.on)); ((J.newest[m] ||= {})[`${kind}/${nm}`] ||= {})[y] = [a, b]; return m === 1 ? `${pc(a)}/${pc(b)}`.padStart(10) : pc(a).padStart(6); });
      console.log(`${kind.padEnd(11)} ${nm.padEnd(24)} ` + cell.join('')); }
    // B · type by type
    const keyOf = r => BY_KEY ? r.k : r.fam, all = new Map(); for (const rs of R) for (const r of rs) all.set(keyOf(r), r.kind);
    console.log(`\n## B · TYPE BY TYPE, ${tag}. rho = input cost ÷ wages saved, levels-weighted median; inc = the step over the next-lower one; pays = rho < 1;  hi·sc = high technology × scarce labour, hi·pl = × plentiful, lo = low technology`);
    console.log('type                          year  levels    rho    inc  | pays: all  hi·sc  hi·pl     lo' + (m === 1 ? '  | running: all  ran+  hi·sc  hi·pl     lo' : ''));
    for (const [t] of [...all].sort((a, b) => a[1].localeCompare(b[1]) || a[0].localeCompare(b[0]))) for (const y of YEARS) {
      const S = R.map(rs => rs.filter(r => r.y === y && keyOf(r) === t)); const L = median(S.map(s => s.reduce((a, r) => a + r.L, 0))); if (!(L > 0)) continue;
      const cut = { all: () => true, hs: r => r.tech === 'high' && r.lab === 'scarce', hp: r => r.tech === 'high' && r.lab === 'plentiful', lo: r => r.tech === 'low' };
      const M = fn => median(S.map(fn)), o = { levels: L, rho: M(s => wq(s, r => rho(r, m))), inc: M(s => wq(s, r => rhoInc(r, m))), pays: {}, runs: {}, ranPlus: M(s => share(s, r => r.onPlus)) };
      for (const [c, p] of Object.entries(cut)) { o.pays[c] = M(s => share(s.filter(p), r => rho(r, m) < 1)); o.runs[c] = M(s => share(s.filter(p), r => r.on)); }
      (((J.types[m] ||= {})[t] ||= {}))[y] = o;
      console.log(`${t.slice(0, 29).padEnd(29)} ${y} ${k0(L).padStart(7)} ${f2(o.rho).padStart(6)} ${f2(o.inc).padStart(6)}  |      ${pc(o.pays.all).padStart(5)}  ${pc(o.pays.hs).padStart(5)}  ${pc(o.pays.hp).padStart(5)}  ${pc(o.pays.lo).padStart(5)}` +
        (m === 1 ? `  |         ${pc(o.runs.all).padStart(4)} ${pc(o.ranPlus).padStart(5)}  ${pc(o.runs.hs).padStart(5)}  ${pc(o.runs.hp).padStart(5)}  ${pc(o.runs.lo).padStart(5)}` : ''));
    }
  }
  // C · the instrument's own check: the method AI follows profit, so adoption should rise as rho falls
  console.log('\n## C · the check on this reading: of the levels that may run a method, the share running it or a higher step, by its rho (the method AI follows profit, so this should fall with rho)');
  const bands = [[-Infinity, 0.5], [0.5, 0.8], [0.8, 1], [1, 1.25], [1.25, 2], [2, Infinity]];
  for (const kind of ['automation', 'transport']) console.log(kind.padEnd(11) + bands.map(([a, b]) => { const p = r => r.kind === kind && !r.mandated && rho(r) >= a && rho(r) < b; return `  ${a === -Infinity ? '' : a}–${b === Infinity ? '' : b}: ${pc(med(rs => share(rs.filter(p), r => r.onPlus)))} of ${k0(med(rs => rs.filter(p).reduce((x, r) => x + r.L, 0)))}`; }).join(''));
}
if (JSON_OUT) writeFileSync(JSON_OUT, JSON.stringify(JOUT));
