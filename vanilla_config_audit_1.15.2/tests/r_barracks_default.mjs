// R1 barracks training methods by decade; R2 country-years in default (money < -credit) and bankruptcies. Reads yearly save summaries.
import { readdirSync, readFileSync } from 'node:fs'; import { gunzipSync } from 'node:zlib'; import { join } from 'node:path';
const ROOT = 'C:/claude-code/victoria 3 PM and tech rehaul/tools/testbed/sessions/';
const ARMS = { vanilla: '20261119_210048_g1152-vanilla8', canon: '20261128_183605_g1152-1.2.d5.1-n6' };
const TRAIN = ['pm_no_organization','pm_general_training','pm_advanced_tactics','pm_streamlining','pm_nco_incorporation','pm_mobile_warfare'];
for (const [arm, sess] of Object.entries(ARMS)) {
  const byDec = {}; const def = { cy: 0, cyGdp: 0, worldGdp: 0, bankrupt: new Set(), cyMajor: 0, ex: [] };
  for (const run of readdirSync(ROOT + sess).filter(d => d.startsWith('run'))) {
    const dir = join(ROOT, sess, run, 'save_summaries'); let files; try { files = readdirSync(dir).filter(f => f.endsWith('.json.gz')); } catch { continue; }
    for (const f of files) {
      const s = JSON.parse(gunzipSync(readFileSync(join(dir, f))));
      const year = +String(s.provenance?.date || '').slice(0, 4); if (!year) continue;
      const dec = Math.floor(year / 10) * 10; byDec[dec] ??= { lv: 0, pm: {} };
      let wg = 0; for (const c of Object.values(s.countries)) wg += c.gdp || 0;
      for (const c of Object.values(s.countries)) {
        const b = c.buildings?.building_barrack; if (b?.pms) for (const [pm, n] of Object.entries(b.pms)) if (TRAIN.includes(pm) || pm.includes('training') || pm.includes('organization') || pm.includes('tactics') || pm.includes('streamlining') || pm.includes('nco') || pm.includes('mobile_warfare')) { byDec[dec].pm[pm] = (byDec[dec].pm[pm] || 0) + n; }
        if (b) byDec[dec].lv += b.levels;
        if (c.money < 0 && -c.money > (c.credit || 0)) { def.cy++; def.cyGdp += c.gdp || 0; if ((c.gdp || 0) > 0.01 * wg) { def.cyMajor++; if (def.ex.length < 12) def.ex.push(`${run}:${c.tag}@${year}`); } }
        if (c.last_bankruptcy_date) def.bankrupt.add(`${run}:${c.tag}:${c.last_bankruptcy_date}`);
      }
      def.worldGdp += wg;
    }
  }
  console.log(`\n== ${arm} (${sess})`);
  for (const [d, v] of Object.entries(byDec).sort()) { const tot = Object.values(v.pm).reduce((a, b) => a + b, 0) || 1;
    console.log(d, 'barracks levels', v.lv, '|', Object.entries(v.pm).sort((a,b)=>b[1]-a[1]).map(([k, n]) => `${k.replace('pm_','')} ${(100*n/tot).toFixed(0)}%`).join(', ')); }
  console.log(`in default (money < -credit): ${def.cy} country-years, holding ${(100*def.cyGdp/def.worldGdp).toFixed(2)}% of summed world GDP; country-years of countries >1% of world GDP: ${def.cyMajor} ${def.ex.join(' ')}`);
  console.log(`distinct bankruptcies recorded: ${def.bankrupt.size}`);
}
