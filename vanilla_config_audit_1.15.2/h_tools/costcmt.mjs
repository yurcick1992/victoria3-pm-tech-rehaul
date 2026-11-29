import fs from 'fs'; import {prices} from './pdx.mjs';
for (const f of ['00_ship_modifications.txt','01_utility_modifications.txt']){
const L=fs.readFileSync('C:/claude-code/vic3_game_1.15.2/game/common/ship_modifications/'+f,'utf8').split(/\r?\n/);
let name='';
for(let i=0;i<L.length;i++){
  const m0=/^(\w+) = \{/.exec(L[i]); if(m0) name=m0[1];
  const m=/construction_goods = \{ # (\d+)/.exec(L[i]);
  if(m){ let s=0,j=i+1; while(!/^\s*\}/.test(L[j])){ const g=/goods_input_(\w+)_add = ([\d.]+)/.exec(L[j]); if(g) s+=prices[g[1]]*parseFloat(g[2]); j++; }
    if(Math.abs(s-+m[1])>0.5) console.log(f, i+1, name, 'comment', m[1], 'actual', s); }
}}
