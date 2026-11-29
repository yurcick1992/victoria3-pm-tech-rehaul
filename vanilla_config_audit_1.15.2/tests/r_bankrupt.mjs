// R2: bankruptcies by size - each (run, tag, last_bankruptcy_date), the country's share of world GDP in the first summary that shows it.
import { readdirSync, readFileSync } from 'node:fs'; import { gunzipSync } from 'node:zlib'; import { join } from 'node:path';
const ROOT = 'C:/claude-code/victoria 3 PM and tech rehaul/tools/testbed/sessions/';
for (const [arm, sess] of Object.entries({ vanilla: '20261119_210048_g1152-vanilla8', canon: '20261128_183605_g1152-1.2.d5.1-n6' })) {
  const seen = new Map(); let runs = 0;
  for (const run of readdirSync(ROOT + sess).filter(d => d.startsWith('run'))) {
    const dir = join(ROOT, sess, run, 'save_summaries'); let files; try { files = readdirSync(dir).filter(f => f.endsWith('.json.gz')).sort(); } catch { continue; } runs++;
    for (const f of files) { const s = JSON.parse(gunzipSync(readFileSync(join(dir, f))));
      let wg = 0; for (const c of Object.values(s.countries)) wg += c.gdp || 0;
      for (const c of Object.values(s.countries)) if (c.last_bankruptcy_date) { const k = `${run}|${c.tag}|${c.last_bankruptcy_date}`;
        if (!seen.has(k)) seen.set(k, { share: (c.gdp || 0) / wg, tag: c.tag, date: c.last_bankruptcy_date, rank: c.country_type }); } } }
  const all = [...seen.values()]; const big = all.filter(x => x.share >= 0.005).sort((a, b) => b.share - a.share);
  const sumShare = all.reduce((a, x) => a + x.share, 0);
  console.log(`== ${arm}: ${runs} runs, ${all.length} bankruptcies (${(all.length / runs).toFixed(1)} a run); sum of world-GDP shares ${(100 * sumShare / runs).toFixed(2)}% a run; >=0.5% of world GDP: ${big.length}`);
  console.log('   largest:', big.slice(0, 15).map(x => `${x.tag} ${x.date} ${(100 * x.share).toFixed(1)}%`).join(', '));
  const byDec = {}; for (const x of all) { const d = x.date.slice(0, 3) + '0'; byDec[d] = (byDec[d] || 0) + 1; } console.log('   by decade:', JSON.stringify(byDec));
}
