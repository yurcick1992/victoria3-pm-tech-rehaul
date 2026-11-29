import zlib from 'zlib'; import fs from 'fs'; import path from 'path';
const game='C:/claude-code/vic3_game_1.15.2/game/common/buildings';
const costv={construction_cost_very_high:800,construction_cost_high:600,construction_cost_medium:400,construction_cost_low:200,construction_cost_very_low:100};
const bt={};
for (const f of fs.readdirSync(game)) { const t=fs.readFileSync(path.join(game,f),'utf8'); let cur=null;
  for (const line of t.split(/\r?\n/)) { let m=line.match(/^(building_[a-z0-9_]+)\s*=\s*\{/); if(m){cur=m[1]; bt[cur]={};continue;}
    if(!cur) continue; m=line.match(/^\tbuilding_group\s*=\s*(\S+)/); if(m) bt[cur].g=m[1]; m=line.match(/^\trequired_construction\s*=\s*(\S+)/); if(m) bt[cur].c=costv[m[1]]??Number(m[1]); } }
const cls = g => ({bg_staple_crops:'agri(farms)',bg_ranching:'ranching',bg_plantations:'plantations',bg_light_industry:'light ind',bg_heavy_industry:'heavy ind',bg_military_industry:'military ind',bg_mining:'mining',bg_logging:'logging',bg_fishing:'fishing',bg_oil_extraction:'oil',bg_rubber:'rubber'})[g];
const sess=process.argv[2]; const years=['1850','1880','1910','1935'];
const acc={}; const mil={};
for (const run of fs.readdirSync(sess).filter(d=>/^run\d+/.test(d))) { const sd=path.join(sess,run,'save_summaries'); if(!fs.existsSync(sd)) continue;
  for (const f of fs.readdirSync(sd)) { let d; try{d=JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(sd,f))));}catch(e){continue;}
    const y=d.provenance.date.slice(0,4); if(!years.includes(y)) continue;
    for (const c of Object.values(d.countries)) for (const [k,b] of Object.entries(c.buildings||{})) { const info=bt[k]; if(!info) continue; const cl=cls(info.g); if(!cl) continue;
      const key=y+' '+cl; const a=(acc[key] ||= {lv:0,pr:0,pts:0,sales:0,va:0,n:0, loss:0}); a.lv+=b.levels||0; a.pr+=b.profit||0; a.pts+=(b.levels||0)*(info.c||0); a.sales+=b.goods_sales||0; a.va+=(b.goods_sales||0)-(b.goods_cost||0); a.sub=(a.sub||0)+(b.subsidised_levels||0); a.vo=(a.vo||0)+(b.va_out||0); a.st=(a.st||0)+(b.staffing||0); if((b.profit||0)<0) a.loss+=b.levels||0;
    } } }
console.log('year class | levels | profit/level/wk | profit per 1000 pts/wk | VA(sales-inputs)/level | share of levels in loss-making country-types | subsidised levels');
for (const k of Object.keys(acc).sort()) { const a=acc[k]; console.log(`${k} | ${a.lv} | ${(a.pr/a.lv).toFixed(0)} | ${(a.pr/a.pts*1000).toFixed(0)} | ${(a.va/a.lv).toFixed(0)} | ${(a.loss/a.lv).toFixed(2)} | ${a.sub} | va_out/lvl ${(a.vo/a.lv).toFixed(0)} | profit/va_out ${(a.pr/a.vo).toFixed(2)}`); }
