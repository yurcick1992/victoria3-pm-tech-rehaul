import fs from 'fs'; import zlib from 'zlib';
const [,, sess, pre] = process.argv; let cash=0, lv=0, gdp=0, pool=0, runs=0; const byb={};
for (const r of fs.readdirSync(sess).filter(d=>/^run\d+/.test(d))) {
  const dir=`${sess}/${r}/save_summaries`; if(!fs.existsSync(dir)) continue; const f=fs.readdirSync(dir).find(x=>x.startsWith(pre+'_')); if(!f) continue; runs++;
  const j=JSON.parse(zlib.gunzipSync(fs.readFileSync(`${dir}/${f}`)).toString());
  for (const c of Object.values(j.countries)) { gdp+=c.gdp||0; pool+=c.investment_pool||0; for (const [bt,b] of Object.entries(c.buildings||{})) { cash+=b.cash||0; lv+=b.levels; const g=bt.replace(/building_/,''); byb[g]=byb[g]||{c:0,l:0}; byb[g].c+=b.cash||0; byb[g].l+=b.levels; } }
}
console.log(pre, 'runs', runs, 'building cash/run', Math.round(cash/runs), 'gdp/run', Math.round(gdp/runs), 'cash/gdp', (cash/gdp).toFixed(3), 'pool/gdp', (pool/gdp).toFixed(3), 'cash per level', Math.round(cash/lv));
console.log(Object.entries(byb).sort((a,b)=>b[1].c-a[1].c).slice(0,10).map(([k,v])=>`${k} ${Math.round(v.c/runs)} (${Math.round(v.c/v.l)}/lv)`).join(' | '));
