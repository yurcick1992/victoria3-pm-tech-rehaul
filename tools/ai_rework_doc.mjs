// The AI rework's rule table as markdown, from the rule modules themselves (so the doc cannot drift from the code):
//   node tools/ai_rework_doc.mjs [config/mod_config.<book>.json]  > table on stdout (with a book: which rules it switches on, its params)
import { readFileSync } from 'node:fs';
import { allRules } from './ai_rework_rules/index.mjs';
const book = process.argv[2] ? JSON.parse(readFileSync(process.argv[2], 'utf8').replace(/^﻿/, '')) : null;
const on = new Set(book?.ai_rework?.rules || []);
const P = new Proxy(book?.ai_rework?.params || {}, { get: (o, k) => typeof k === 'string' ? (k in o ? o[k] : `params.${k}`) : undefined });
const rules = allRules(P);
const groups = [...new Set(rules.map(r => r.group))];
const esc = s => String(s).replace(/\|/g, '\\|').replace(/\n/g, ' ');
const out = [];
for (const g of groups) {
  out.push(`\n### ${g}\n`, `| rule | class | file · object | what it does and why | edits${book ? ' | in the book' : ''} |`, `|---|---|---|---|---|${book ? '---|' : ''}`);
  for (const r of rules.filter(r => r.group === g)) {
    const objs = [...new Set(r.edits.map(e => (e.obj || '(file)') + (e.key ? '.' + e.key : '')))].join(', ');
    out.push(`| \`${r.id}\` | ${r.cls} | \`${r.file.replace(/^common\//, '')}\` · ${esc(objs)} | ${esc(r.why)} | ${r.edits.length}${book ? ` | ${on.has(r.id) ? 'yes' : '—'}` : ''} |`);
  }
}
if (book) out.push('', `Params: ${JSON.stringify(book.ai_rework?.params || {})}`, '', ...Object.entries(book.ai_rework?._how || {}).map(([k, v]) => `- \`${k}\`: ${v}`),
  '', 'AI defines:', ...Object.entries(book._ai_rework_defines || {}).map(([k, v]) => `- \`NAI.${k}\` = ${book.ai_defines[k]}: ${v}`));
console.log(out.join('\n'));
