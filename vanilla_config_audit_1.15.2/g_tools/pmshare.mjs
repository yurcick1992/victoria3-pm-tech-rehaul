import fs from 'fs'; import zlib from 'zlib';
const [,, sess, pre, btRe] = process.argv; const re=new RegExp(btRe); const out={};
for (const r of fs.readdirSync(sess).filter(d=>/^run\d+/.test(d))) {
  const dir=`${sess}/${r}/save_summaries`; if(!fs.existsSync(dir)) continue; const f=fs.readdirSync(dir).find(x=>x.startsWith(pre+'_')); if(!f) continue;
  const j=JSON.parse(zlib.gunzipSync(fs.readFileSync(`${dir}/${f}`)).toString());
  for (const c of Object.values(j.countries)) for (const [bt,b] of Object.entries(c.buildings||{})) { if(!re.test(bt)) continue; out[bt]=out[bt]||{lv:0,pr:0,pms:{}}; out[bt].lv+=b.levels; out[bt].pr+=b.profit; for (const [pm,n] of Object.entries(b.pms||{})) out[bt].pms[pm]=(out[bt].pms[pm]||0)+n; }
}
for (const [k,v] of Object.entries(out)) console.log(pre, k, 'levels', v.lv, 'profit/lv', (v.pr/v.lv).toFixed(0), JSON.stringify(v.pms));
