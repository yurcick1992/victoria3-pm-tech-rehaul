// The AI rework's rule modules (tools/emit_ai_rework.mjs). Each module's default export is a function of the book's params (P) returning
// its rules; ids are unique over all modules.
import construction from './construction.mjs';
import economy from './economy.mjs';
import politics from './politics.mjs';
import diplomacy_military from './diplomacy_military.mjs';
import recognition from './recognition.mjs';
export function allRules(P) {
  const all = [construction, economy, politics, diplomacy_military, recognition].flatMap(m => m(P));
  const seen = new Set(); for (const r of all) { if (seen.has(r.id)) throw new Error(`ai_rework: rule id ${r.id} twice`); seen.add(r.id); }
  return all;
}
