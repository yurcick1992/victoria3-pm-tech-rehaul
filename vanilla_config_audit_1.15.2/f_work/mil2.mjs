import zlib from 'zlib'; import fs from 'fs'; import path from 'path';
const sess = process.argv[2]; const tags = (process.argv[3]||'GBR,FRA,USA,PRU,GER,RUS,AUS,SPA,TUR,JAP,SWE,POR,DEN,BEL,NET,SAR,BRZ,CHI').split(',');
const years = ['1850','1880','1910','1935'];
const rows = {};
for (const run of fs.readdirSync(sess).filter(d=>/^run\d+/.test(d))) {
  const sd = path.join(sess, run, 'save_summaries'); if (!fs.existsSync(sd)) continue;
  for (const f of fs.readdirSync(sd)) {
    let d; try { d = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(sd,f)))); } catch(e){ continue; }
    const y = d.provenance.date.slice(0,4); if (!years.includes(y)) continue;
    for (const t of tags) { const c = d.countries[t]; if (!c) continue;
      const b = c.buildings||{}; const L = k => (b[k]?.levels)||0; const bb=c.building_budget||{}; const e=bb.expense_by_category||{};
      const inc = bb.income||0; const mil=(e.military_goods||0)+(e.military_wages||0);
      const k=t+' '+y; const money=(c.money||0)/1e6; const credit=(c.credit||0)/1e6; (rows[k] ||= []).push({gdp:c.gdp/1e6, inc:inc/1e3, mil:mil/1e3, share: inc? mil/inc:0, bar:L('building_barrack'), nav:L('building_naval_administration'), log:L('building_naval_logistics_center'), fort:L('building_naval_fortification'), con:L('building_conscription_center'), sub:(e.subsidies||0)/1e3, pop:(c.population_incorporated||0)/1e6, mon:money, mg: c.gdp? money*1e6/c.gdp:0, milg: c.gdp? mil*52/c.gdp:0, cons:(e.construction_goods||0)/1e3, gov:((e.government_goods||0)+(e.government_wages||0))/1e3});
    }
  }
}
const med = a => { const s=[...a].sort((x,y)=>x-y); return s[Math.floor(s.length/2)]; };
console.log('tag year n | gdp£M inc£k/wk mil£k/wk mil/inc | barracks navadm logist navfort | subs£k govexp£k constr£k | incPopM');
for (const k of Object.keys(rows).sort()) { const r=rows[k]; const m = f=>med(r.map(x=>x[f]));
  console.log(`${k} ${r.length} | ${m('gdp').toFixed(0)} ${m('inc').toFixed(0)} ${m('mil').toFixed(0)} ${m('share').toFixed(2)} | ${m('bar')} ${m('nav')} ${m('log')} ${m('fort')} | ${m('sub').toFixed(1)} ${m('gov').toFixed(0)} ${m('cons').toFixed(0)} | ${m('pop').toFixed(1)} | money£M ${m('mon').toFixed(1)} money/GDP ${m('mg').toFixed(2)} mil/GDP ${m('milg').toFixed(3)}`); }
