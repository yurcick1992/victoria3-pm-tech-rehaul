import fs from 'fs';
const G = 'C:/claude-code/vic3_game_1.15.2/game/common/';
const price = {}; let cur=null;
for (const line of fs.readFileSync(G+'goods/00_goods.txt','utf8').split(/\r?\n/)) { let m=line.match(/^([a-z_]+) = \{/); if(m) cur=m[1]; m=line.match(/^\tcost = (\d+)/); if(m&&cur) price[cur]=+m[1]; }
for (const f of fs.readdirSync(G+'production_methods').filter(f=>f.endsWith('.txt'))) {
  const lines = fs.readFileSync(G+'production_methods/'+f,'utf8').split(/\r?\n/); let pm='';
  lines.forEach((l,i)=>{ let m=l.match(/^([a-zA-Z0-9_-]+) = \{/); if(m) pm=m[1];
    m=l.match(/goods_(input|output)_([a-z_]+)_add = (-?[\d.]+)\s*#\s*(-?\d+)/);
    if(m){ const v=(+m[3])*price[m[2]]; if (Math.abs(v-(+m[4]))>0.5) console.log(`${f}:${i+1} ${pm} ${m[2]} ${m[3]}×${price[m[2]]}=${v} comment ${m[4]}`); }
  });
}
