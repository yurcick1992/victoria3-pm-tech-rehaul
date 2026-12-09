// Shared classification for the wage-response readers (2026-12-06, F323).
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
export const load = f => JSON.parse(gunzipSync(readFileSync(f)));
// private producing buildings: everything that sells goods, minus what does not set its own wage on profit
const EXCL = /^building_(subsistence|urban_center|government_administration|university|barracks|naval_base|conscription|army_|naval_|construction|manor_house|financial_district|company_|monument|canal|trade_center|power_bloc|skyscraper|military|port$|railway$|dam_)/;
export const isPrivate = (type, sales) => !EXCL.test(type) && sales > 0;
export const DELTA = 0.10;
// one row -> derived fields
export function row(r) {
  const [id, type, state, levels, staffing, rate, sales, cost, profit, cash, hire] = r;
  const wages = sales - cost - profit, va = sales - cost;
  const f = levels > 0 ? staffing / levels : 0;
  const margin = sales - profit > 0 ? profit / (sales - profit) : 0;   // profit over expenses (inputs + wages)
  const e = staffing > 0 ? (levels - staffing) / staffing : Infinity;
  const pays = wages > 0 && staffing > 0 && e * (va / wages - 1 - DELTA) > DELTA;
  return { id, type, state, levels, staffing, rate, sales, cost, profit, wages, va, f, margin, pays, cash, hire };
}
// Free labour = the unemployed + peasants + subsistence workers, less the half of the subsistence jobs Serfdom or Manorialism locks in
// an incorporated state (d.prot, extractions from 2026-12-09 on; older ones carry none and read as before).
export const freeLabour = (d, s) => { const [, fr] = d.states[s]; return Math.max(0, fr - 0.5 * ((d.prot || {})[s] || 0)); };
export function stateClass(d) {
  const out = {};
  for (const [s, [wf]] of Object.entries(d.states)) { const fr = freeLabour(d, s); out[s] = wf <= 0 ? 'none' : fr / wf < 0.03 ? 'scarce' : fr / wf < 0.10 ? 'tight' : 'plentiful'; }
  return out;
}
export const med = a => { if (!a.length) return NaN; const s = [...a].sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
export const pct = (n, d) => d ? (100 * n / d).toFixed(1) + '%' : '-';
