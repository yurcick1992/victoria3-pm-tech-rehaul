// lib_text_save.mjs - a minimal reader of a plain-text Victoria 3 save (a debug-mode game writes saves as text; a melted save reads the
// same): one top-level section into nested objects. Used by tools/profit_button_model.mjs. (tools/testbed/save_method_diff.mjs carries its
// own copy of the two functions.)
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';

// the save's text, from a .v3 text file or a gzipped copy (the sessions keep saves gzipped)
export function loadText(p) { const b = readFileSync(p); return (p.endsWith('.gz') ? gunzipSync(b) : b).toString('latin1'); }

export function section(txt, name) {
  const re = new RegExp(`^${name}=\\{$`, 'm');
  const m = re.exec(txt);
  if (!m) throw new Error('no section ' + name);
  let i = m.index + m[0].length, depth = 1;
  const start = i;
  let inq = false;   // find the matching brace (quotes respected)
  for (; i < txt.length; i++) {
    const c = txt.charCodeAt(i);
    if (c === 34) inq = !inq;
    else if (!inq) { if (c === 123) depth++; else if (c === 125) { depth--; if (!depth) break; } }
  }
  return parse(txt.slice(start, i));
}

// parse "k=v k={...} v v v" into an object; repeated keys become arrays; a bare-value block becomes an array
export function parse(s) {
  let i = 0; const n = s.length;
  const ws = () => { while (i < n) { const c = s.charCodeAt(i); if (c === 32 || c === 9 || c === 10 || c === 13) i++; else break; } };
  const tok = () => {
    ws();
    if (i >= n) return null;
    const c = s[i];
    if (c === '{' || c === '}' || c === '=') { i++; return c; }
    if (c === '"') { const j = s.indexOf('"', i + 1); const t = s.slice(i + 1, j); i = j + 1; return { q: t }; }
    let j = i;
    while (j < n) { const d = s.charCodeAt(j); if (d === 32 || d === 9 || d === 10 || d === 13 || d === 61 || d === 123 || d === 125) break; j++; }
    const t = s.slice(i, j); i = j; return t;
  };
  const val = t => (typeof t === 'object' ? t.q : (t !== '' && !isNaN(+t) ? +t : t));
  function block() {
    const obj = {}; const arr = []; let isArr = false;
    for (;;) {
      const t = tok();
      if (t === null || t === '}') break;
      if (t === '{') { arr.push(block()); isArr = true; continue; }
      const save = i; const nx = tok();
      if (nx === '=') {
        const v = tok();
        const value = v === '{' ? block() : val(v);
        const k = typeof t === 'object' ? t.q : t;
        if (k in obj) { if (!Array.isArray(obj[k]) || !obj[k].__multi) { const a = [obj[k]]; a.__multi = true; obj[k] = a; } obj[k].push(value); }
        else obj[k] = value;
      } else { i = save; arr.push(val(t)); isArr = true; }
    }
    return isArr && !Object.keys(obj).length ? arr : obj;
  }
  return block();
}
