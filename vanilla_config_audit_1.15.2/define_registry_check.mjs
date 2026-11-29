import {readFileSync, writeFileSync} from 'fs';
const G='C:/claude-code/vic3_game_1.15.2/game/common/defines/';
const files=['00_defines.txt','00_ai.txt','00_graphics.txt','00_interfaces.txt','00_audio.txt','00_shaders.txt','jomini/00_tooltips.txt','jomini/fog_of_war.txt','jomini/rivers.txt'];
const fileKeys=new Map(); // ns+key -> {ns,key,file,line,val}
for(const f of files){ const L=readFileSync(G+f,'utf8').replace(/^\uFEFF/,'').split(/\r?\n/); let ns=null, depth=0;
  L.forEach((l,i)=>{ const s=l.replace(/#.*/,''); const m=/^\s*(N[A-Za-z]+)\s*=\s*\{/.exec(s); if(depth===0&&m){ns=m[1];}
    const k=/^\s*([A-Z][A-Z_0-9]*)\s*=\s*(.*)$/.exec(s); if(depth===1&&k&&ns){ fileKeys.set(ns+k[1],{ns,key:k[1],file:f,line:i+1,val:k[2].trim()}); }
    depth+= (s.match(/\{/g)||[]).length-(s.match(/\}/g)||[]).length; if(depth===0) ns=null; }); }
const nss=[...new Set([...fileKeys.values()].map(v=>v.ns))].sort((a,b)=>b.length-a.length);
const reg=readFileSync(process.env.TEMP+'/cfgaudit/defreg.txt','utf8').trim().split(/\r?\n/).map(s=>s.replace('AVCDefineRegistryHelper_',''));
const regSet=new Set(reg); const engineOnly=[]; const unknownNs=[];
for(const r of reg){ if(fileKeys.has(r)) continue; let hit=null; for(const n of nss){ if(r.startsWith(n)&&/^[A-Z]/.test(r.slice(n.length))){hit=n;break;} } if(hit) engineOnly.push(hit+'.'+r.slice(hit.length)); else unknownNs.push(r); }
const dead=[...fileKeys.entries()].filter(([k])=>!regSet.has(k)).map(([k,v])=>`${v.ns}.${v.key} (${v.file}:${v.line} = ${v.val})`);
writeFileSync(process.env.TEMP+'/cfgaudit/engine_only.txt',engineOnly.join('\n')+'\n--- unknown namespace ---\n'+unknownNs.join('\n'));
writeFileSync(process.env.TEMP+'/cfgaudit/dead_in_files.txt',dead.join('\n'));
const byNs={}; for(const v of fileKeys.values()) byNs[v.ns]=(byNs[v.ns]||0)+1;
console.log('file keys',fileKeys.size,byNs); console.log('registered',reg.length,'engine-only',engineOnly.length,'unknown-ns',unknownNs.length,'dead-in-files',dead.length);
const eoNs={}; for(const e of engineOnly){const n=e.split('.')[0]; eoNs[n]=(eoNs[n]||0)+1;} console.log(eoNs);
