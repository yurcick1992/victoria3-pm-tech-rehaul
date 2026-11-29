import fs from 'fs'; import {parse,get,getAll,goodsValue} from './pdx.mjs';
const dir='C:/claude-code/vic3_game_1.15.2/game/common/ship_modifications/';
const keysSeen={};
for(const f of ['00_ship_modifications.txt','01_utility_modifications.txt']){
  const top=parse(fs.readFileSync(dir+f,'utf8'));
  for(const [name,,b] of top){
    if(!Array.isArray(b)) { console.log('NONBLOCK',name); continue; }
    for(const [k] of b) keysSeen[k]=(keysSeen[k]||0)+1;
    const type=get(b,'type'); const mod=get(b,'modifier')||[];
    const cg=goodsValue(get(b,'construction_goods')); const mg=goodsValue(get(b,'materiel_goods'));
    const aw=get(b,'ai_weight'); let awS='';
    if(Array.isArray(aw)) awS=aw.map(([k,o,v])=>Array.isArray(v)?`${k}{${v.map(x=>x.join('')).join(' ')}}`:`${k}${o}${v}`).join(' '); else awS=String(aw);
    const tech=get(b,'unlocking_technologies'); const techS=Array.isArray(tech)?tech.map(x=>x[0]).join(','):'';
    const inc=getAll(b,'incompatible_with').join(',');
    const modS=mod.map(([k,o,v])=>`${k.replace('ship_','')}=${v}`).join(' ');
    console.log([f.slice(0,2),name,type?.replace('ship_mod_slot_',''),'cg='+cg,'mg='+mg,'aw['+awS+']',techS,inc?'inc:'+inc:'',modS].join(' | '));
  }
}
console.log(JSON.stringify(keysSeen));
