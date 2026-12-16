// AI-LEVER SCORE (FINDINGS F344): node tools/testbed/ledger/ai_rating_score.mjs <ai_rating.mjs JSON>. Scores arms from ai_rating.mjs's JSON: every standard as a ratio to the canon arm's mean (higher is better), then the weighted sum.
import { readFileSync } from 'node:fs';
const R = JSON.parse(readFileSync(process.argv[2]));
const W = { gdp: 0.45, mil: 0.30, infra: 0.125, auto: 0.125 };
const arms = [...new Set(R.map(r => r.setup))];
const mean = a => a.reduce((x, y) => x + y, 0) / a.length;
const A = {};
for (const s of arms) { const rs = R.filter(r => r.setup === s);
  A[s] = { n: rs.length, gdp: mean(rs.map(r => r.meanGdp + r.meanBonus)), bonus: mean(rs.map(r => r.meanBonus)), g1935: mean(rs.map(r => r.gdp1935)),
    army: mean(rs.map(r => r.army1900 + r.army)), navy: mean(rs.map(r => r.navy1900 + r.navy)),
    infra: mean(rs.map(r => r.infra1900 + r.infraEnd)), infraShare: mean(rs.map(r => (r.infra1900 + r.infraEnd) / (r.infraTot1900 + r.infraTotEnd))),
    autoShare: mean(rs.map(r => r.autoBad / r.autoRun)), aAuto: mean(rs.map(r => r.autoBadAuto / r.autoRun)), aNone: mean(rs.map(r => r.autoBadNone / r.autoRun)), auto: mean(rs.map(r => r.autoBad)), autoRun: mean(rs.map(r => r.autoRun)), autoLoss: mean(rs.map(r => r.autoLoss)),
    runs: rs.map(r => r.label) }; }
const c = A.canon;
const b = x => (x / 1e9).toFixed(2), k = x => (x / 1e3).toFixed(0), f = x => x.toFixed(2);
// weights: the user's order (2026-12-15) — GDP most, the military somewhat less, infrastructure and automation a lot less, about equal.
console.log('arm    n | GDP mean £bn (+hoard bonus) 1935 | army PP k, navy PP k (1900 + 1936) | infra deficit (1900 + 1936) | inefficient automation choice: levels / eligible = share (automating where it loses + other methods where a better one pays), £k/wk lost | scores gdp mil infra auto | TOTAL');
const rows = [];
for (const [s, a] of Object.entries(A)) {
  const sc = { gdp: a.gdp / c.gdp, mil: (a.army / c.army + a.navy / c.navy) / 2, infra: (1 - a.infraShare) / (1 - c.infraShare), auto: (1 - a.autoShare) / (1 - c.autoShare) };
  const tot = Object.entries(W).reduce((x, [key, w]) => x + w * sc[key], 0); rows.push([s, a, sc, tot]); }
rows.sort((x, y) => y[3] - x[3]);
for (const [s, a, sc, tot] of rows) console.log(`${s.padEnd(6)} ${a.n} | ${b(a.gdp)} (+${b(a.bonus)}) ${b(a.g1935)} | ${k(a.army)} ${k(a.navy)} | ${a.infra.toFixed(0)} = ${(100 * a.infraShare).toFixed(2)}% | ${a.auto.toFixed(0)} / ${a.autoRun.toFixed(0)} = ${(100 * a.autoShare).toFixed(1)}% (${(100 * a.aAuto).toFixed(1)} + ${(100 * a.aNone).toFixed(1)}), ${k(a.autoLoss)} | ${f(sc.gdp)} ${f(sc.mil)} ${f(sc.infra)} ${f(sc.auto)} | ${f(tot)}   [${a.runs.join(' ')}]`);
