// Minimal Paradox script parser: returns array of [key, op, value] where value is string or array (block)
import fs from 'fs';
export function tokenize(src){
  const toks=[]; let i=0; const n=src.length;
  while(i<n){
    const c=src[i];
    if(c==='#'){ while(i<n && src[i]!=='\n') i++; continue; }
    if(/\s/.test(c) || c==='﻿'){ i++; continue; }
    if(c==='{'||c==='}'){ toks.push(c); i++; continue; }
    if(c==='"'){ let j=i+1; while(j<n && src[j]!=='"') j++; toks.push(src.slice(i,j+1)); i=j+1; continue; }
    if('=<>!?'.includes(c)){ let j=i; while(j<n && '=<>!?'.includes(src[j])) j++; toks.push(src.slice(i,j)); i=j; continue; }
    let j=i; while(j<n && !/\s/.test(src[j]) && !'{}=<>!?#"'.includes(src[j])) j++; toks.push(src.slice(i,j)); i=j;
  }
  return toks;
}
export function parse(src){
  const t=tokenize(src); let p=0;
  function block(){
    const out=[];
    while(p<t.length && t[p]!=='}'){
      let k=t[p++];
      if(k==='{'){ p--; const v=val(); out.push([null,null,v]); continue; }
      if(p<t.length && /^[=<>!?]+$/.test(t[p])){ const op=t[p++]; const v=val(); out.push([k,op,v]); }
      else out.push([k,null,null]);
    }
    return out;
  }
  function val(){ if(t[p]==='{'){ p++; const b=block(); p++; return b; } return t[p++]; }
  return block();
}
export function get(b,k){ const e=b.find(x=>x[0]===k); return e?e[2]:undefined; }
export function getAll(b,k){ return b.filter(x=>x[0]===k).map(x=>x[2]); }
export const prices={ammunition:50,small_arms:60,artillery:70,tanks:80,aeroplanes:80,manowars:70,ironclads:80,grain:20,fish:20,fabric:20,wood:20,groceries:30,clothes:30,furniture:30,paper:30,services:30,transportation:30,electricity:30,merchant_marine:50,clippers:60,steamers:70,silk:40,dye:40,sulfur:50,coal:30,iron:40,lead:40,copper:40,hardwood:40,rubber:40,oil:40,engines:60,steel:50,glass:40,fertilizer:30,tools:40,explosives:50,porcelain:70,meat:30,fruit:30,liquor:30,wine:50,tea:50,coffee:50,sugar:30,tobacco:40,opium:50,automobiles:100,telephones:70,radios:80,luxury_clothes:60,luxury_furniture:60,gold:100,fine_art:200};
export function goodsValue(b){ if(!b) return 0; let s=0; for(const [k,,v] of b){ const m=/^goods_input_(.+)_add$/.exec(k||''); if(m) s+=parseFloat(v)*(prices[m[1]]??NaN); } return s; }
