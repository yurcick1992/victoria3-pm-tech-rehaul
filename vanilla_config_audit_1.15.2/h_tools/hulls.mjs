import fs from 'fs'; import {parse,get,goodsValue} from './pdx.mjs';
const st=parse(fs.readFileSync('C:/claude-code/vic3_game_1.15.2/game/common/ship_types/00_ship_types.txt','utf8'));
const mods={}; for(const f of ['00_ship_modifications.txt','01_utility_modifications.txt']) for(const [n,,b] of parse(fs.readFileSync('C:/claude-code/vic3_game_1.15.2/game/common/ship_modifications/'+f,'utf8'))) mods[n]=b;
const mv=(b,k)=>{const m=get(b,'modifier')||[]; const e=m.find(x=>x[0]===k); return e?parseFloat(e[2]):0;};
console.log('type | cat | tech | mcc | hull£ | light£ | high£ | CP light/high | PP | hull dmg L/H | HP L/H | speed L/H | crew | materiel mix');
for(const [n,,b] of st){
  const mc=parseFloat(get(b,'modification_construction_cost')||0);
  const hull=goodsValue(get(b,'construction_goods'));
  const slots=get(b,'modifications')||[]; let L=0,H=0,levL=0,levH=0, hdL=mv(b,'ship_hull_damage_add'),hdH=hdL, hpL=mv(b,'ship_hit_points_max_add'),hpH=hpL, spL=mv(b,'ship_movement_speed_add'),spH=spL;
  for(const [sn,,list] of slots){ if(sn.includes('utility')) continue; const names=list.map(x=>x[0]); const l=mods[names[0]], h=mods[names[names.length-1]];
    L+=goodsValue(get(l,'construction_goods')); H+=goodsValue(get(h,'construction_goods')); levL+=1; levH+=names.length;
    hdL+=mv(l,'ship_hull_damage_add'); hdH+=mv(h,'ship_hull_damage_add'); hpL+=mv(l,'ship_hit_points_max_add'); hpH+=mv(h,'ship_hit_points_max_add'); spL+=mv(l,'ship_movement_speed_add'); spH+=mv(h,'ship_movement_speed_add'); }
  const base=parseFloat(get(b,'base_construction_cost')||0);
  const cpL=(base+mc*levL)*1.05**levL, cpH=(base+mc*levH)*1.05**levH;
  const tech=(get(b,'unlocking_technologies')||[]).map(x=>x[0]).join(',');
  const mat=(get(b,'materiel_goods')||[]).map(([k,,v])=>k.replace('goods_input_','').replace('_add','')+v).join('+');
  console.log([n.replace('ship_type_',''),get(b,'ai_ship_category').replace('ai_ship_category_',''),tech,mc,hull,L,H,Math.round(cpL)+'/'+Math.round(cpH),mv(b,'ship_power_projection_add'),hdL+'/'+hdH,hpL+'/'+hpH,spL+'/'+spH,mv(b,'ship_crew_max_add'),mat].join(' | '));
}
