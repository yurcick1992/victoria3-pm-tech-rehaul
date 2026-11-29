// share of levels on each automation PM for munition plants vs arms/artillery (same automation PMs), vanilla saves
import fs from 'fs'; import zlib from 'zlib';
const sess = process.argv[2]; const idx = process.argv.slice(3);
const out = {};
for (const r of fs.readdirSync(sess).filter(d=>/^run\d+/.test(d))) {
  const dir = `${sess}/${r}/save_summaries`; if (!fs.existsSync(dir)) continue;
  for (const pre of idx) {
    const f = fs.readdirSync(dir).find(x=>x.startsWith(pre+'_')); if (!f) continue;
    const j = JSON.parse(zlib.gunzipSync(fs.readFileSync(`${dir}/${f}`)).toString());
    const date = j.world?.date || j.provenance?.date || pre;
    for (const c of Object.values(j.countries)) for (const [bt, b] of Object.entries(c.buildings||{})) {
      if (!/munition|arms_industry|artillery/.test(bt)) continue;
      const k = `${pre} ${bt}`; out[k] ||= {levels:0, pms:{}, profit:0};
      out[k].levels += b.levels; out[k].profit += b.profit||0;
      for (const [pm, n] of Object.entries(b.pms||{})) if (/automation|rotary|assembly|watertube/.test(pm)) out[k].pms[pm]=(out[k].pms[pm]||0)+n;
    }
  }
}
for (const [k,v] of Object.entries(out).sort()) { const auto = Object.entries(v.pms).filter(([p])=>!/disabled/.test(p)).reduce((a,[,n])=>a+n,0); console.log(k, 'levels', v.levels, 'automated', auto, (100*auto/v.levels).toFixed(1)+'%', JSON.stringify(v.pms)); }
