// R: job satisfaction (workforce-weighted) and the share of workforce with job_satisfaction < 0 (job-seekers), by workplace class:
// the canon's rungs by tier (crafts apart), merged hosts by host tier; vanilla buildings by building group class.
import { readFileSync, readdirSync } from 'node:fs';
const D = 'C:/Users/User/AppData/Local/Temp/claude/8d67a24e417e0478/3ecec124-8d4f-4df7-b5ec-ace7bd258375/scratchpad/cfgtests/melt/';
const cfg = JSON.parse(readFileSync('C:/claude-code/victoria 3 PM and tech rehaul/config/mod_config.1.2.d5.1.json', 'utf8'));
const tier = {}; for (const ind of cfg.industries) for (const t of ind.tiers || []) if (t.key && !t.method_of) tier[t.key] = t.craft ? 'craft' : 't' + t.era;
const cls = (bt) => tier[bt] ?? (/subsistence|_farm|plantation|ranch|rice_paddy|vineyard|_mine|logging|fishing|whaling|oil_rig|rubber/.test(bt) ? 'primary' : /government|university|barrack|conscription|naval|construction|port|railway|power_plant|trade_center|urban_center|financial|manor|company|monument|canal/.test(bt) ? 'gov/infra/urban' : 'other industry');
for (const f of ['c1916', 'v1916', 'v1928']) {
  const d = JSON.parse(readFileSync(D + f + '.json', 'utf8')); const agg = {};
  for (const p of d.pops) { const b = d.bld[p.wp]; if (!b) continue; if (p.t === 'peasants' || p.t === 'slaves') continue;
    const k = f.startsWith('c') ? cls(b.t) : cls(b.t).replace(/^t\d|craft/, 'x'); const a = (agg[k] ??= { wf: 0, js: 0, neg: 0, hi: 0 });
    a.wf += p.wf; a.js += p.js * p.wf; if (p.js < 0) a.neg += p.wf; if (p.js >= 500) a.hi += p.wf; }
  console.log(`== ${f}`); for (const [k, a] of Object.entries(agg).sort()) console.log(`  ${k.padEnd(16)} workforce ${(a.wf / 1e6).toFixed(2)}M  mean satisfaction ${(a.js / a.wf).toFixed(0).padStart(5)}  job-seekers (<0) ${(100 * a.neg / a.wf).toFixed(1)}%  >=500 ${(100 * a.hi / a.wf).toFixed(1)}%`);
}
