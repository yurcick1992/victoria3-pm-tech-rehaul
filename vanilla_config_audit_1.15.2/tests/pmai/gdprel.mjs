// World GDP (sum of countries' gdp) and world U* per leg, at each yearly date after the start, relative to the c_van leg of the same save.
//   node gdprel.mjs <session> [<session> ...]
import { readFileSync } from 'node:fs'; import { readdirSync } from 'node:fs'; import { join } from 'node:path';
const ROOT='C:/claude-code/victoria 3 PM and tech rehaul';const L=await import('file:///'+encodeURI(ROOT+'/tools/testbed/ledger/lib_sumidx.mjs'));
const legs=[];
for(const SESS of process.argv.slice(2)){const sd=join(L.SESSIONS,SESS);const sch=JSON.parse(readFileSync(join(sd,'schedule.json'),'utf8'));
 for(const rd of readdirSync(sd).filter(x=>/^run\d+_/.test(x)).sort()){const r=sch.runs[+/^run(\d+)/.exec(rd)[1]-1];const idx=L.indexRun(join(sd,rd));if(Object.keys(idx).length<2)continue;
  const ys={};for(const [d,p] of Object.entries(idx)){if(!/\.1\.1$/.test(d))continue;const s=L.readSum(p);let g=0,wf=0,u=0;for(const c of Object.values(s.countries)){g+=+c.gdp||0;const w=Object.values(c.workforce_by_profession||{}).reduce((a,b)=>a+b,0);wf+=w;u+=(c.workforce_by_profession?.peasants||0)+(+c.pop_statistics?.population_unemployed_workforce||0);}ys[+d.split('.')[0]]={g,u:u/wf};}
  legs.push({sess:SESS.slice(0,15),save:r._save||('S'+String(r.continue_save).split('__')[2].slice(0,4)),setup:rd.replace(/^run\d+_/,'').replace(/^m_/,''),ys});}}
const by={};for(const l of legs)(by[l.save]??=[]).push(l);
for(const [sv,ls] of Object.entries(by)){const v=ls.find(l=>new RegExp('^('+(process.env.CTRL||'c_van')+')$').test(l.setup));if(!v)continue;const yrs=Object.keys(v.ys).map(Number).sort();console.log(`\n== ${sv}  (c_van world GDP £bn ${yrs.map(y=>y+': '+(v.ys[y].g/1e9).toFixed(2)).join(', ')})`);
 for(const l of ls){if(l===v)continue;console.log('  '+l.setup.padEnd(14)+yrs.slice(1).map(y=>l.ys[y]?`${y}: GDP ${(100*(l.ys[y].g/v.ys[y].g-1)).toFixed(1).padStart(5)}%  U* ${(100*l.ys[y].u).toFixed(1)} vs ${(100*v.ys[y].u).toFixed(1)}`:`${y}: -`).join('   '));}}
