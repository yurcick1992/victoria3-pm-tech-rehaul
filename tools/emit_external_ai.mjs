// AN EXTERNAL AI MOD MERGED INTO THE BOOK'S BUILD (the user, 2026-12-02; first use the book 1.2.d6a, Kuromi's AI 8.0).
//
//   node tools/emit_external_ai.mjs <mod dir> <config> --stage base --base-dir <dir>   build.ps1, right before the AI subsidy policy
//   node tools/emit_external_ai.mjs <mod dir> <config> --stage post                     build.ps1, after emit_ai_construction (the last
//                                                                                       content emitter that touches what it merges)
// A book without `external_ai` emits nothing and the build is unchanged.
//
// The merge rule (the user, 2026-12-02): where the external mod clearly contradicts our AI values or other decisions, the tiers' values
// take precedence (vanilla, which it is built on, has no tiers); otherwise follow the external mod. How each kind of file is merged:
//   * A file on a VANILLA path (Kuromi: the full 00_default_strategy.txt, 40_subjects_knowledge_sharing.txt, ip4_election_rigging.txt) is
//     written into the build at --stage base, BEFORE every emitter that reads that path, so they transform the external text instead of
//     vanilla's: emit_vanilla_refs rewrites its tiered references (its count assertions hold or the build throws), emit_ai_construction adds
//     the pool-size term (§10.135) to its construction target at the book's `income_term`. build.ps1 reads ai_strategy_default's subsidies
//     from it too (Kuromi: power plant, railway and port wants_to_have, no shipyard).
//   * The administrative strategies the external mod REPLACEs (Kuromi: six of seven) are spliced into vanilla's 01_admin_strategies.txt
//     (written to --base-dir); build.ps1's subsidy policy and emit_ai_schooling / emit_ai_treaty_ports then edit that text as they edit
//     vanilla's, so the book's dam subsidies and its other admin-strategy rulings sit on the external blocks.
//   * INJECTs into technologies' ai_weight (Kuromi: five): the head of our ai_weight (vanilla's terms, or the 1.13.11 weights of
//     §10.111.3) gives way to the external block; our research-entry multipliers and finish boost that follow it stay (the tiers' rule).
//   * Every other file (new names: kai_*.txt) is copied verbatim at --stage post. A copied INJECT or REPLACE whose target the BUILD
//     defines (a file we own) is checked: if our definition differs from vanilla's in a key the external block sets (INJECT) or anywhere
//     (REPLACE), the build throws - a contradiction to rule, not to resolve silently.
//   * Defines: a key set both by the book and by the external defines file throws (the book must drop it, as 1.2.d6a drops the method AI's),
//     unless the book lists it in `external_ai.book_defines` ("NAI.KEY"): then the external line is removed from the copied file and the
//     book's value stands (Kuromi*, 1.2.d7a: our employment term over his, the user 2026-12-12).
//   * Every external line that names a tiered vanilla building key or a vanilla main method in a form our reference fix rewrites throws
//     (Kuromi: none; `has_potential_resource = building_iron_mine` is a form the fix leaves as written, DEP_KEEP_LINE).
// The external copy is read from external/<folder> in the repository where present, else from the book's `path` (lib_external_ai.mjs);
// either way it is pinned by its layout fingerprint (run_schedule.ps1's Get-ModLayoutSha: every file's path and size).
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync, statSync } from 'node:fs';
import { join, dirname, relative, sep } from 'node:path';
import { createHash } from 'node:crypto';
import { externalRoot, amendText, bookAmendments } from './lib_external_ai.mjs';

const args = process.argv.slice(2);
const opt = k => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const [MOD, CFGP] = args.filter((a, i) => !a.startsWith('--') && !(i > 0 && args[i - 1].startsWith('--')));
const STAGE = opt('--stage'), BASE_DIR = opt('--base-dir');
const GAME = process.env.VIC3_GAME || 'C:/Program Files (x86)/Steam/steamapps/common/Victoria 3/game';
const die = m => { console.error('emit_external_ai: ' + m); process.exit(1); };
const unbom = s => s.replace(/^\uFEFF/, '');
const rd = p => unbom(readFileSync(p, 'utf8')).replace(/\r\n/g, '\n');
const wr = (p, s) => { mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, '\uFEFF' + s); };
if (!MOD || !CFGP || !['base', 'post'].includes(STAGE)) die('usage: <mod dir> <config> --stage base --base-dir <dir> | --stage post');
const cfg = JSON.parse(unbom(readFileSync(CFGP, 'utf8')));
const X = cfg.external_ai;
if (!X) { console.log('external ai: none in this book'); process.exit(0); }
if (STAGE === 'base' && !BASE_DIR) die('--stage base needs --base-dir');

// ---- the external copy, pinned ------------------------------------------------------------------------------------------------
let ROOT; try { ROOT = externalRoot(X); } catch (e) { die(e.message); }  // the repository's copy first (lib_external_ai.mjs)
console.log(`external ai (${X.name}): read from ${ROOT}`);
const walk = d => readdirSync(d).flatMap(n => { const p = join(d, n); return statSync(p).isDirectory() ? walk(p) : [p]; });
const all = walk(ROOT);
{ // Get-ModLayoutSha: "\rel\path:size;" over files sorted by full name (PowerShell's ordinal-ignore-case sort)
  const ent = all.map(p => ({ k: '\\' + relative(ROOT, p).split(sep).join('\\'), n: statSync(p).size }))
    .sort((a, b) => { const x = a.k.toLowerCase(), y = b.k.toLowerCase(); return x < y ? -1 : x > y ? 1 : 0; });
  const got = createHash('sha256').update(ent.map(e => `${e.k}:${e.n};`).join(''), 'utf8').digest('hex').slice(0, 16);
  if (got !== X.layout_sha) die(`${ROOT}: layout fingerprint ${got}, the book pins ${X.layout_sha} - not the copy the book was made for`);
}
const files0 = all.map(p => ({ abs: p, rel: relative(ROOT, p).split(sep).join('/') }))
  .filter(f => /^(common|events|localization|gfx|gui)\//.test(f.rel) && /\.(txt|yml)$/.test(f.rel));
// `external_ai.exclude` (2026-12-16, the Kuromi* ablation books 1.2.d8d-x*): path prefixes of the external mod's files left out of the
//   merge, so a book can be the external AI minus one group of its files. Diagnostic books only. Each prefix must match at least one file
//   (a prefix that matches nothing throws: a silent no-op would make the ablation arm the unablated one); the dropped files are printed.
const EXCL = X.exclude || [];
for (const p of EXCL) if (!files0.some(f => f.rel.startsWith(p))) die(`external_ai.exclude "${p}": matches none of the external mod's files`);
const files = files0.filter(f => !EXCL.some(p => f.rel.startsWith(p)));
if (EXCL.length) console.log(`external ai (${X.name}): ${files0.length - files.length} file(s) excluded by the book: ${files0.filter(f => !files.includes(f)).map(f => f.rel).join(', ')}`);
// the external text as the build uses it: the book's amendments (`external_ai.amend`, §10.158) applied, the copy in external/ untouched
try { bookAmendments(X, files.map(f => f.rel)); } catch (e) { die(e.message); }
const AMENDED = [], xtCache = new Map();
const xt = f => { if (!xtCache.has(f.rel)) xtCache.set(f.rel, amendText(X, f.rel, rd(f.abs), AMENDED)); return xtCache.get(f.rel); };
try { for (const f of files) xt(f); } catch (e) { die(e.message); }
if (AMENDED.length) console.log(`external ai (${X.name}): ${AMENDED.length} amendment(s) applied: ${AMENDED.join(', ')}`);
const vanillaPath = f => existsSync(join(GAME, f.rel));
const ADMIN = 'common/ai_strategies/01_admin_strategies.txt';
const isAdminReplace = f => /^common\/ai_strategies\//.test(f.rel) && !vanillaPath(f) && /^REPLACE:ai_strategy_/m.test(xt(f)) &&
  [...xt(f).matchAll(/^REPLACE:(ai_strategy_\w+)/gm)].every(m => new RegExp(`^${m[1]}\\s*=\\s*\\{`, 'm').test(rd(join(GAME, ADMIN))));
const isTechInject = f => /^common\/technology\/technologies\//.test(f.rel) && !vanillaPath(f);

// top-level blocks of a text: [{ head, name, start, end }]
function blocks(t) {
  const out = []; const re = /^((?:INJECT|REPLACE|TRY_INJECT|TRY_REPLACE|REPLACE_OR_CREATE|INJECT_OR_CREATE):)?([A-Za-z0-9_.]+)\s*=\s*\{/gm; let m;
  while ((m = re.exec(t))) {
    let i = m.index + m[0].length, d = 1;
    while (i < t.length && d > 0) { const c = t[i]; if (c === '#') { while (i < t.length && t[i] !== '\n') i++; continue; } if (c === '"') { i++; while (i < t.length && t[i] !== '"') i++; } else if (c === '{') d++; else if (c === '}') d--; i++; }
    if (d) die(`unbalanced block ${m[2]}`);
    out.push({ op: m[1] ? m[1].slice(0, -1) : null, name: m[2], start: m.index, end: i, text: t.slice(m.index, i) });
    re.lastIndex = i;
  }
  return out;
}
// the depth-1 keys of a block body -> their text, comments dropped
function keysOf(blockText) {
  const body = blockText.slice(blockText.indexOf('{') + 1, blockText.lastIndexOf('}')).replace(/#[^\n]*/g, '');
  const out = new Map(); const re = /([A-Za-z0-9_.:@]+)\s*(=|<=|>=|<|>|\?=)\s*/g; let i = 0;
  while (i < body.length) {
    re.lastIndex = i; const m = re.exec(body); if (!m) break;
    let j = re.lastIndex;
    if (body[j] === '{') { let d = 1; j++; while (j < body.length && d > 0) { if (body[j] === '{') d++; else if (body[j] === '}') d--; j++; } }
    else if (body[j] === '"') { j++; while (j < body.length && body[j] !== '"') j++; j++; }
    else { while (j < body.length && !/\s/.test(body[j])) j++; }
    const k = m[1]; out.set(k, (out.has(k) ? out.get(k) + ' ; ' : '') + body.slice(m.index, j).replace(/\s+/g, ' ').trim());
    i = j;
  }
  return out;
}
const squeeze = s => s.replace(/#[^\n]*/g, '').replace(/\s+/g, ' ').trim();

// ---------------------------------------------------------------------------------------------------------- --stage base
if (STAGE === 'base') {
  const wrote = [];
  for (const f of files.filter(vanillaPath)) {
    const out = join(MOD, f.rel);
    if (existsSync(out)) die(`${f.rel}: the build already has this file before the external stage - re-order the build`);
    wr(out, xt(f)); wrote.push(f.rel);
  }
  // the admin strategies: vanilla's file with the external REPLACE blocks spliced in
  let admin = rd(join(GAME, ADMIN)); const spliced = [];
  for (const f of files.filter(isAdminReplace)) {
    const t = xt(f), bl = blocks(t);
    const rest = squeeze(bl.reduceRight((s, b) => s.slice(0, b.start) + s.slice(b.end), t));
    if (rest) die(`${f.rel}: content outside its REPLACE blocks (${rest.slice(0, 80)}) - not a pure strategy replacement`);
    for (const b of bl) {
      if (b.op !== 'REPLACE') die(`${f.rel}: ${b.op || 'a plain definition'} ${b.name} among the admin REPLACEs`);
      const vb = blocks(admin).filter(v => v.name === b.name);
      if (vb.length !== 1) die(`${ADMIN}: ${b.name} found ${vb.length} times`);
      admin = admin.slice(0, vb[0].start) + b.text.replace(/^REPLACE:/, '') + admin.slice(vb[0].end);
      spliced.push(b.name);
    }
  }
  wr(join(BASE_DIR, ADMIN), admin);
  console.log(`external ai (${X.name}), base: ${wrote.length} vanilla-path file(s) written for the emitters to transform (${wrote.join(', ')}); ` +
    `${spliced.length} admin strategies spliced into ${join(BASE_DIR, ADMIN)} (${spliced.join(', ')})`);
  process.exit(0);
}

// ---------------------------------------------------------------------------------------------------------- --stage post
const report = [];
// 1. every vanilla-path file must still be in the build (an emitter transformed it, or it stands verbatim)
for (const f of files.filter(vanillaPath)) if (!existsSync(join(MOD, f.rel))) die(`${f.rel}: written at the base stage and gone from the build`);

// 2. technologies' ai_weight
const techFiles = readdirSync(join(MOD, 'common/technology/technologies')).filter(n => n.endsWith('.txt')).map(n => join(MOD, 'common/technology/technologies', n));
for (const f of files.filter(isTechInject)) {
  for (const b of blocks(xt(f))) {
    if (b.op !== 'INJECT') die(`${f.rel}: ${b.op || 'a plain definition'} ${b.name} - only INJECTs into ai_weight are merged`);
    const k = keysOf(b.text); if (k.size !== 1 || !k.has('ai_weight')) die(`${f.rel}: INJECT:${b.name} sets ${[...k.keys()].join(', ')} - only ai_weight is merged`);
    const hit = techFiles.filter(p => new RegExp(`^${b.name} = \\{`, 'm').test(rd(p)));
    if (hit.length !== 1) die(`technology ${b.name}: defined in ${hit.length} of the build's technology files`);
    const raw = readFileSync(hit[0], 'utf8'), bom = raw.startsWith('\uFEFF'), crlf = /\r\n/.test(raw); let t = rd(hit[0]);
    const tb = blocks(t).find(x => x.name === b.name);
    const aw = /\n\tai_weight = \{\n/.exec(tb.text); if (!aw) die(`${b.name}: no ai_weight block at depth 1 in ${hit[0]}`);
    const a0 = tb.start + aw.index + aw[0].length;                       // first line of our ai_weight body
    const ours = t.slice(a0); const cut = ours.search(/^\t\t# pmr_/m);
    const endAw = (() => { let i = a0, d = 1; while (d > 0) { if (t[i] === '{') d++; else if (t[i] === '}') d--; i++; } return i - 1; })();
    const headEnd = cut >= 0 && a0 + cut < endAw ? a0 + cut : t.lastIndexOf('\n', endAw) + 1;
    const head = t.slice(a0, headEnd);
    const inj = b.text.slice(b.text.indexOf('ai_weight'));
    const injBody = inj.slice(inj.indexOf('{') + 1, inj.lastIndexOf('}', inj.lastIndexOf('}') - 1)).replace(/^\n/, '').replace(/\s*$/, '\n');
    t = t.slice(0, a0) + injBody + (head.endsWith('\n\n') ? '\n' : '') + t.slice(headEnd);
    writeFileSync(hit[0], (bom ? '\uFEFF' : '') + (crlf ? t.replace(/\n/g, '\r\n') : t));
    report.push(`${b.name}: ai_weight head [${squeeze(head).slice(0, 60)}] -> the external block; our multipliers kept`);
  }
}

// 3. the remaining files, verbatim, with their INJECT/REPLACE targets checked against what we own
const ownedDefs = new Map();   // folder -> Map(name -> { text, file })
const ownedIn = folder => {
  if (ownedDefs.has(folder)) return ownedDefs.get(folder);
  const m = new Map(), d = join(MOD, folder);
  if (existsSync(d)) for (const p of walk(d).filter(p => p.endsWith('.txt'))) for (const b of blocks(rd(p))) if (!b.op) m.set(b.name, { text: b.text, file: relative(MOD, p).split(sep).join('/') });
  ownedDefs.set(folder, m); return m;
};
const vanillaDef = (folder, name) => {
  const d = join(GAME, folder); if (!existsSync(d)) return null;
  for (const p of walk(d).filter(p => p.endsWith('.txt'))) { const b = blocks(rd(p)).find(x => x.name === name && !x.op); if (b) return b.text; }
  return null;
};
// the depth-1 sub-block `key = { ... }` of a block's text, as text (null when absent)
const subBlock = (blockText, key) => { const m = new RegExp(`\\n\\t${key} = \\{`).exec(blockText); if (!m) return null;
  let i = m.index + m[0].length, d = 1; while (d > 0 && i < blockText.length) { if (blockText[i] === '#') { while (blockText[i] !== '\n') i++; continue; } if (blockText[i] === '{') d++; else if (blockText[i] === '}') d--; i++; }
  return { start: m.index + 1, end: i, text: blockText.slice(m.index + 1, i) }; };
const lineKey = l => l.replace(/#.*/, '').trim();
// `external_ai.book_defines`: "NS.KEY" names the book sets in place of the external mod's (Kuromi*: our method AI's employment term over
//   his, the user 2026-12-12). Each is removed from the external defines file, so the book's value is the only one the game reads; each must
//   be found exactly once over the external defines files, and the book must set it (or the build throws).
const BOOK_DEFS = X.book_defines || [];
const dropped = new Map(BOOK_DEFS.map(k => [k, 0]));
// `external_ai.exclude_define_prefixes` (2026-12-16, the Kuromi* define-family ablation books): "NS.PREFIX" - every line of that namespace whose
//   key starts with PREFIX is removed from the external defines files (vanilla's value, or the book's, then stands); each prefix must remove at
//   least one line, or the build throws (the arm would be the unablated one); the count per prefix is printed, never the values
const EXDP = X.exclude_define_prefixes || [], exdpCount = new Map(EXDP.map(p => [p, 0]));
function dropBookDefines(rel, t) {
  for (const b of blocks(t).reverse()) {
    let bt = b.text;
    for (const k of BOOK_DEFS) {
      const [ns, key] = k.split('.'); if (ns !== b.name) continue;
      const re = new RegExp(`^[ \\t]*${key}[ \\t]*=[^\\n]*\\n`, 'gm'); const n = (bt.match(re) || []).length;
      if (n) { bt = bt.replace(re, ''); dropped.set(k, dropped.get(k) + n); report.push(`${rel}: ${k} dropped, the book's value used`); }
    }
    for (const p of EXDP) { const [ns, pre] = p.split('.'); if (ns !== b.name) continue;   // after the book's own defines are taken out
      const re = new RegExp(`^[ \\t]*${pre}[A-Z0-9_]*[ \\t]*=[^\\n]*\\n`, 'gm'); const n = (bt.match(re) || []).length;
      if (n) { bt = bt.replace(re, ''); exdpCount.set(p, exdpCount.get(p) + n); } }
    t = t.slice(0, b.start) + bt + t.slice(b.end);
  }
  return t;
}
const copied = [];
for (const f of files.filter(f => !vanillaPath(f) && !isAdminReplace(f) && !isTechInject(f))) {
  const out = join(MOD, f.rel);
  if (existsSync(out)) die(`${f.rel}: the build already has a file of that name`);
  let t = xt(f); const folder = dirname(f.rel);
  if (/^common\/defines\//.test(f.rel)) t = dropBookDefines(f.rel, t);
  for (const b of blocks(t).filter(b => b.op).reverse()) {
    const own = ownedIn(folder).get(b.name); if (!own) continue;     // a vanilla definition we do not own: the external block applies as published
    const van = vanillaDef(folder, b.name);
    if (!van) die(`${f.rel}: ${b.op}:${b.name} targets a definition of ours (${own.file}) that vanilla does not have`);
    if (/REPLACE/.test(b.op)) { if (squeeze(own.text) !== squeeze(van)) die(`${f.rel}: REPLACE:${b.name} would discard our changes to it in ${own.file}`); continue; }
    const ok = keysOf(own.text), vk = keysOf(van);
    let bt = b.text; const merged = [];
    for (const k of keysOf(b.text).keys()) {
      if ((ok.get(k) || '') === (vk.get(k) || '')) continue;
      // our change to this key: mergeable only when it is purely ADDED lines (our block = vanilla's + whole lines); those lines are carried
      //   onto the external block after the same preceding line; anything else is a contradiction to rule
      const os = subBlock(own.text, k), vs = subBlock(van, k), xs = subBlock(bt, k);
      if (!os || !vs || !xs) die(`${f.rel}: INJECT:${b.name} sets ${k}, which ${own.file} changes from vanilla's - a contradiction to rule`);
      const ol = os.text.split('\n'), vl = vs.text.split('\n').map(lineKey).filter(Boolean);
      const adds = []; let vi = 0;
      for (let i = 0; i < ol.length; i++) { const lk = lineKey(ol[i]); if (!lk) continue; if (vi < vl.length && lk === vl[vi]) { vi++; continue; } adds.push({ line: ol[i], after: vi ? vl[vi - 1] : null }); }
      if (vi !== vl.length || !adds.length) die(`${f.rel}: INJECT:${b.name} sets ${k}, which ${own.file} changes from vanilla's beyond added lines - a contradiction to rule`);
      let xl = xs.text.split('\n');
      for (const a of adds) {
        const at = a.after === null ? 0 : xl.findIndex(l => lineKey(l) === a.after);
        if (at < 0) die(`${f.rel}: INJECT:${b.name}.${k}: our added line "${lineKey(a.line)}" follows "${a.after}", which the external block lacks - a contradiction to rule`);
        xl.splice(at + 1, 0, a.line); merged.push(lineKey(a.line));
      }
      bt = bt.slice(0, xs.start) + xl.join('\n') + bt.slice(xs.end);
    }
    if (bt !== b.text) { t = t.slice(0, b.start) + bt + t.slice(b.end); report.push(`${b.op}:${b.name} lands on our ${own.file}; our added line(s) carried onto it: ${merged.join(' | ')}`); }
    else report.push(`${b.op}:${b.name} lands on our ${own.file} (keys we left vanilla's)`);
  }
  wr(out, t); copied.push(f.rel);
}

// 4. defines: no key set both by the book and by the external files
{
  for (const [p, n] of exdpCount) { if (!n) die(`external_ai.exclude_define_prefixes ${p}: removed no line`); report.push(`defines: ${n} line(s) of ${p}* removed (exclude_define_prefixes)`); }
  const ours = new Map(); for (const [k, v] of Object.entries(cfg.ai_defines || {})) ours.set('NAI.' + k, v);
  for (const [ns, kv] of Object.entries(cfg.game_defines || {})) for (const [k, v] of Object.entries(kv)) ours.set(ns + '.' + k, v);
  const extDefs = files.some(f => /^common\/defines\//.test(f.rel));   // none when the book excludes them (an ablation book): 0 expected
  for (const [k, n] of dropped) { if (n !== (extDefs ? 1 : 0)) die(`external_ai.book_defines ${k}: found ${n} time(s) in the external defines files, ${extDefs ? 1 : 0} expected`);
    if (!ours.has(k)) die(`external_ai.book_defines ${k}: the book does not set it`); }
  for (const f of files.filter(f => /^common\/defines\//.test(f.rel)))
    for (const b of blocks(xt(f))) for (const k of keysOf(b.text).keys()) if (ours.has(`${b.name}.${k}`) && !dropped.has(`${b.name}.${k}`)) die(`${f.rel}: ${b.name}.${k} is set by the book too (${ours.get(`${b.name}.${k}`)}) - the book must drop it`);
}

// 5. tiered references in what the external mod brought (the transformed vanilla-path files went through emit_vanilla_refs)
{
  const tiered = new Set(), mains = new Set();
  for (const ind of cfg.industries || []) { if (ind.disabled) continue; const ts = ind.tiers || [];
    if (ts.length > 1) { const r0 = ts.filter(t => !t.method_of).sort((a, b) => a.era - b.era)[0]; if (r0) tiered.add(r0.key); }
    for (const t of ts) if (t.vanilla_pm) mains.add(t.vanilla_pm); }
  const KEEP = /has_potential_resource\s*=|num_potential_resources\s*\(|force_resource_discovery\s*=|^\s*type\s*=|default_building\s*=/;
  const bad = [];
  for (const rel of [...copied, ...files.filter(isAdminReplace).map(f => f.rel), ...files.filter(isTechInject).map(f => f.rel)]) {
    const src = files.find(f => f.rel === rel); const lines = xt(src).split('\n');
    lines.forEach((l, i) => { const code = l.replace(/#.*/, ''); for (const m of code.matchAll(/\b(building_[a-z0-9_]+|pm_[a-z0-9_]+)\b/g))
      if ((tiered.has(m[1]) || mains.has(m[1])) && !KEEP.test(code)) bad.push(`${rel}:${i + 1} ${m[1]}`); });
  }
  if (bad.length) die(`external lines name a tiered building or a vanilla main method the reference fix would rewrite:\n  ${bad.join('\n  ')}`);
}
console.log(`external ai (${X.name}), post: ${copied.length} file(s) copied verbatim; ${report.length} merge(s):\n  ${report.join('\n  ')}`);
