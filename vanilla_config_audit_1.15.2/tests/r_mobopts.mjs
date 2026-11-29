// R: active mobilisation options - share of army formations (that have any option active, i.e. mobilised) carrying each option.
import { readFileSync } from 'node:fs';
const D = 'C:/Users/User/AppData/Local/Temp/claude/8d67a24e417e0478/3ecec124-8d4f-4df7-b5ec-ace7bd258375/scratchpad/cfgtests/melt/';
for (const f of ['v1916', 'v1928', 'c1916']) {
  const d = JSON.parse(readFileSync(D + f + '.json', 'utf8'));
  const armies = d.forms.filter(x => x.type === 'army'); const mob = armies.filter(x => x.opts.length);
  const cnt = {}; for (const a of mob) for (const o of a.opts) cnt[o] = (cnt[o] || 0) + 1;
  // units in mobilised formations
  console.log(`== ${f}: ${armies.length} armies, ${mob.length} with options active`);
  console.log('  ', Object.entries(cnt).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k.replace('mobilization_option_', '')} ${(100 * n / mob.length).toFixed(0)}%`).join(', '));
}
