// THE GROWTH OF PRODUCTIVE CAPITAL, 1866–1906, AGAINST WHERE A CENTURY ENDS (2026-12-18, F354) — the reading behind the size of a cost change.
//   Capital = Σ levels × construction cost over every building with a cost, world. To compare books whose COSTS differ it is re-priced at a common
//   book's costs: the manufacturing points are divided by <mfgDiv>, the agricultural ones by <agrDiv> (1.2.d5.1 against 1.2.d4: 1.25, 2).
//   g = 100 · ln(K1906 ÷ K1866) ÷ 40, % a year. Per run: g, world GDP, the worst leader's pool ÷ GDP and U* at 1936, the years under 5% U*.
// ⚠ Directional: a correlation across books and seeds, not a test; a cost change also moves prices (CLAUDE.md §2.8).
// usage: node tools/testbed/ledger/capital_growth.mjs <label>=<group>[:<setup>]@<book|vanilla>[@<mfgDiv>,<agrDiv>] [...]
import fs from 'node:fs'; import path from 'node:path'; import { usableRuns } from './lib_runs.mjs'; import { indexRun, firstOf, readSum, SESSIONS, ROOT, med } from './lib_sumidx.mjs';
import { manufacturingList } from './lib_industries.mjs'; import { requiredConstruction } from '../../vanilla_construction.mjs';
const J = f => JSON.parse(fs.readFileSync(f, 'utf8').replace(/^\uFEFF/, '')); const LEAD = ['GBR', 'USA', 'FRA', 'GER'];
const costs = book => { const RC = { ...requiredConstruction() }, M = new Set(); if (book === 'vanilla') return { RC, M }; const cfg = J(path.join(ROOT, `config/mod_config.${book}.json`));
  for (const [k, v] of Object.entries(cfg.building_required_construction || {})) if (+v) RC[k] = +v; const mf = new Set(manufacturingList(cfg).list.map(i => i.id));
  for (const I of cfg.industries) if (!I.disabled) for (const t of I.tiers) if (!t.method_of) { RC[t.key] = t.building_cost; if (mf.has(I.id)) M.add(t.key); } return { RC, M }; };
const uOf = c => { const p = c.pop_statistics || {}; const s = +p.population_salaried_workforce || 0, o = (+p.population_unemployed_workforce || 0) + (+p.population_subsisting_workforce || 0) * 1e5; return [o, s + o]; };
console.log('arm      g 1866-1906  mfg share  GDP 1936 £bn  U* world 1913/1936  worst pool÷GDP 1936   first under 5% U*: USA / GBR / GER');
for (const a of process.argv.slice(2)) { const [label, rest] = [a.slice(0, a.indexOf('=')), a.slice(a.indexOf('=') + 1)]; const [grp, book, div] = rest.split('@'); const [md, ad] = (div || '1,1').split(',').map(Number);
  const [sess, setup] = grp.split(':'); const { RC, M } = costs(book); const u = usableRuns(SESSIONS, sess, setup || ''); for (const d of u.dropped) console.log('EXCLUDED', d.run, d.reason); const G = [];
  for (const rel of u.runs) { const idx = indexRun(path.join(SESSIONS, rel)); if (!firstOf(idx, 1866) || !firstOf(idx, 1936)) { console.log('EXCLUDED', rel, 'no 1866 or 1936 summary'); continue; } const K = {}; const at = {}, un = {};
    for (let y = 1866; y <= 1936; y++) { const f = firstOf(idx, y); if (!f) continue; const s = readSum(idx[f]); const W = { gdp: 0, o: 0, t: 0, pool: ['', 0] };
      for (const [tag, c] of Object.entries(s.countries)) { const [o, t] = uOf(c); W.gdp += +c.gdp || 0; W.o += o; W.t += t; const L = tag === 'NGF' || tag === 'PRU' ? 'GER' : tag;
        if (LEAD.includes(L) && t > 0) { if (o / t < 0.05 && !un[L]) un[L] = y; if (c.gdp > 0 && LEAD.includes(tag) && c.investment_pool / c.gdp > W.pool[1]) W.pool = [tag, c.investment_pool / c.gdp]; }
        if (y === 1866 || y === 1906) for (const [k, b] of Object.entries(c.buildings || {})) { const r = +RC[k]; if (!(r > 0)) continue; const q = (K[y] ||= { m: 0, x: 0 }); const p = (b.levels || 0) * r;
          if (M.has(k)) q.m += p / md; else q.x += p / (/farm|ranch|plantation|vineyard/.test(k) ? ad : 1); } }
      at[y] = W; }
    const T = y => K[y].m + K[y].x, g = 100 * Math.log(T(1906) / T(1866)) / 40, e = at[1936]; G.push(g); const pc = w => w ? (100 * w.o / w.t).toFixed(0) : '—';
    console.log(`${label.padEnd(8)} ${g.toFixed(2).padStart(6)} ${(100 * (K[1906].m - K[1866].m) / (T(1906) - T(1866))).toFixed(0).padStart(11)}% ${(e.gdp / 1e9).toFixed(2).padStart(11)} ${(pc(at[1913]) + '% / ' + pc(e) + '%').padStart(18)} ${(e.pool[0] + ' ' + e.pool[1].toFixed(2)).padStart(18)}      ${['USA', 'GBR', 'GER'].map(t => un[t] || '—').join(' / ')}`); }
  console.log(`${label.padEnd(8)} median g ${med(G).toFixed(2)} (n = ${G.length})`); }
