import fs from 'fs'; import zlib from 'zlib';
// per-run average levels / staffing / profit of building types matching re, at save index (year - 1836)
const [,, sess, setupRe, year, btRe] = process.argv; const re = new RegExp(btRe); const sre = new RegExp(setupRe);
const agg = {}; let runs = 0;
const read = p => { const b = fs.readFileSync(p); return JSON.parse((b[0] === 0x1f ? zlib.gunzipSync(b) : b).toString()); };
for (const r of fs.readdirSync(sess).filter(d => /^run\d+/.test(d) && sre.test(d))) {
  const dir = `${sess}/${r}/save_summaries`; if (!fs.existsSync(dir)) continue;
  const pre = String(+year - 1836).padStart(4, '0');
  const ff = fs.readdirSync(dir).find(x => x.startsWith(pre + '_')); if (!ff) continue;
  let pick; try { pick = read(`${dir}/${ff}`); } catch (e) { continue; }
  runs++;
  for (const c of Object.values(pick.countries)) for (const [bt, b] of Object.entries(c.buildings || {})) {
    if (!re.test(bt)) continue; const a = agg[bt] ||= { lv: 0, st: 0, pr: 0 }; a.lv += b.levels; a.st += b.staffing; a.pr += b.profit;
  }
}
for (const [k, a] of Object.entries(agg)) console.log(year, k, 'runs', runs, 'levels/run', (a.lv / runs).toFixed(0), 'staffing', (a.st / a.lv).toFixed(2), 'profit/lv', (a.pr / a.lv).toFixed(0));
