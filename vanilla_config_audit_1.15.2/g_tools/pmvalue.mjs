import fs from 'fs';
const G = 'C:/claude-code/vic3_game_1.15.2/game/common/';
const goodsTxt = fs.readFileSync(G+'goods/00_goods.txt','utf8');
const price = {};
let cur=null;
for (const line of goodsTxt.split(/\r?\n/)) {
  let m = line.match(/^([a-z_]+) = \{/); if (m) cur=m[1];
  m = line.match(/^\tcost = (\d+)/); if (m && cur) price[cur]=+m[1];
}
// crude block parser
function parse(txt){
  txt = txt.replace(/^\uFEFF/,'').replace(/#[^\n]*/g,'');
  const toks = txt.match(/\{|\}|=|"[^"]*"|[^\s{}=]+/g)||[];
  let i=0;
  function block(){ const out=[]; while(i<toks.length){ const t=toks[i++]; if(t==='}') return out; if(toks[i]==='='){ i++; if(toks[i]==='{'){ i++; out.push([t, block()]); } else out.push([t, toks[i++]]); } else if (t==='{'){ out.push(['_', block()]); } else out.push([t,null]); } return out; }
  return block();
}
const dir = G+'production_methods/';
const rows=[];
for (const f of fs.readdirSync(dir).filter(f=>f.endsWith('.txt'))) {
  const top = parse(fs.readFileSync(dir+f,'utf8'));
  for (const [name, body] of top) {
    if (!Array.isArray(body)) continue;
    let inV=0, outV=0, other=[], emp=0, goods=[];
    function walk(b, path){
      for (const [k,v] of b){
        if (Array.isArray(v)) walk(v, path.concat(k));
        else {
          let m=k.match(/^goods_(input|output)_(.+)_add$/);
          if (m && path.includes('building_modifiers')){ const p=price[m[2]]; const val=(+v)*(p??NaN); if(m[1]==='input') inV+=val; else outV+=val; goods.push(`${m[1][0]}:${m[2]}=${v}`); }
          else if (/^building_employment_/.test(k)) emp+=(+v);
          else if (path.some(p=>/modifiers/.test(p)) ) other.push(`${k}=${v}`);
        }
      }
    }
    walk(body, []);
    rows.push({f, name, inV, outV, net: outV-inV, emp, goods: goods.join(' '), other: other.join(' ')});
  }
}
const mode = process.argv[2]||'neg';
for (const r of rows) {
  if (mode==='neg' && !(r.inV>0 && r.net<=0)) continue;
  console.log([r.f, r.name, 'in', r.inV, 'out', r.outV, 'net', r.net, 'emp', r.emp, '|', r.goods, '|', r.other].join(' '));
}
