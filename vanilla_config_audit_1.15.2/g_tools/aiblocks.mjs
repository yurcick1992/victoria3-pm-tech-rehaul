// print every top-level object's ai_* blocks (brace-matched), skipping the standard petitions template
import fs from 'fs';
const [,, dir, keyRe='^(ai_[a-z_]+|ai_weight)$', skipPetition='1'] = process.argv;
const files = fs.statSync(dir).isDirectory() ? fs.readdirSync(dir).filter(f=>f.endsWith('.txt')).map(f=>dir+'/'+f) : [dir];
const re = new RegExp(keyRe);
for (const f of files) {
  const txt = fs.readFileSync(f,'utf8').replace(/^\uFEFF/,'');
  const lines = txt.split(/\r?\n/);
  let depth=0, top=null, cap=null, capDepth=0, buf=[], startLine=0;
  lines.forEach((l,i)=>{
    const code = l.replace(/#.*/,'');
    if (depth===0) { const m=code.match(/^([A-Za-z0-9_.:-]+)\s*=\s*\{/); if (m) top=m[1]; }
    if (!cap) { const m = code.match(/^\s*([a-z_]+)\s*=\s*(\{|[-\d.]+)/); if (m && depth>=1 && re.test(m[1])) { if (m[2]!=='{') { console.log(`${f.split('/').pop()}:${i+1} [${top}] ${l.trim()}`); } else { cap=m[1]; capDepth=depth; buf=[l]; startLine=i+1; } } }
    else buf.push(l);
    for (const ch of code) { if (ch==='{') depth++; else if (ch==='}') depth--; }
    if (cap && depth===capDepth) {
      const body = buf.join('\n');
      const norm = body.replace(/#.*$/mg,'').replace(/\s+/g,' ').trim();
      const isPet = /^ai_enact_weight_modifier = \{ value = 0 if = \{ limit = \{ ai_has_enact_weight_modifier_journal_entries = yes \} add = 750 \} \}$/.test(norm);
      if (!(skipPetition==='1' && isPet)) console.log(`--- ${f.split('/').pop()}:${startLine} [${top}] ${cap}\n${body}`);
      cap=null;
    }
  });
}
