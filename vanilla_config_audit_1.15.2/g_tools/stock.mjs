import fs from 'fs'; import zlib from 'zlib';
const G='C:/claude-code/vic3_game_1.15.2/game/common/';
const cc={construction_cost_canal:5000,construction_cost_monument:2500,construction_cost_very_high:800,construction_cost_high:600,construction_cost_medium:400,construction_cost_low:200,construction_cost_very_low:100,construction_cost_construction_sector:25,construction_cost_sagrada_familia:6000};
const cost={};
for (const f of fs.readdirSync(G+'buildings').filter(f=>f.endsWith('.txt'))) { let cur=null; for (const l of fs.readFileSync(G+'buildings/'+f,'utf8').replace(/^\uFEFF/,'').split(/\r?\n/)) { let m=l.match(/^(building_[a-z_]+) = \{/); if(m) cur=m[1]; m=l.match(/required_construction = ([a-z_0-9]+)/); if(m&&cur) cost[cur]=cc[m[1]]??+m[1]; } }
const [,, sess, pre] = process.argv; let tot=0, idle=0, pp=0, ppidle=0; let runs=0;
for (const r of fs.readdirSync(sess).filter(d=>/^run\d+/.test(d))) {
  const dir=`${sess}/${r}/save_summaries`; if(!fs.existsSync(dir)) continue; const f=fs.readdirSync(dir).find(x=>x.startsWith(pre+'_')); if(!f) continue; runs++;
  const j=JSON.parse(zlib.gunzipSync(fs.readFileSync(`${dir}/${f}`)).toString());
  for (const c of Object.values(j.countries)) for (const [bt,b] of Object.entries(c.buildings||{})) { const k=cost[bt]; if(!k) continue; tot+=b.levels*k; idle+=(b.levels-b.staffing)*k; if(bt==='building_power_plant'){pp+=b.levels*k; ppidle+=(b.levels-b.staffing)*k;} }
}
console.log(pre, 'runs', runs, 'stock/run', Math.round(tot/runs), 'idle/run', Math.round(idle/runs), 'pp stock/run', Math.round(pp/runs), 'pp idle/run', Math.round(ppidle/runs), 'pp idle share of stock', (100*ppidle/tot).toFixed(2)+'%', 'pp share of all idle', (100*ppidle/idle).toFixed(1)+'%');
