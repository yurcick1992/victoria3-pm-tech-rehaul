// THE ERA-RULE LINTER — landmine L31. Every four-rung config, on every build, against THE ERA RULE
// (user-ruled 2026-09-13; BALANCE_FRAMEWORK §10.78; the header of tools/lib_tier4_spec.mjs):
//
//   node tools/lint_tier_eras.mjs [--config <path>] [--tree <path>] [--census]
//
//   1. PLACEMENT — every rung's narrative era (t.era) sits within ERA_TOLERANCE of the narrative era its gate
//      technology's GAME era implies through the book's own `era_game_era` (1 → e0, 2 → e1, 3 → e1, 4 → e2,
//      5 → e3), eras strictly increase within an industry (one rung per era), and no rung sits outside 0..N-1.
//      The technology's era is read from the config's PAIRED TREE (the L20 twin), i.e. the era the mod SHIPS —
//      an ERA_MOVES move counts, a vanilla era the tree overrode does not.
//   2. THE ERA-KEYED BOOK (A/B books only, `_ab` present) — the ladder is a function of the rung's ERA and of
//      nothing else: output_qty = vanilla first-method output × A^era, input value = vanilla first-method input
//      value × lift × B^era (over the rung's own mix; value checked, not quantities), building_cost = anchor
//      (flat), anchor × C^era (`_ab.cost_ratio`) or anchor × m_era from the per-era list (`_ab.cost_ladder`),
//      ai_value = the era list or AI_BASE × ratio^era. `--A-for` / `--tiers-for`
//      industries are checked only for monotonicity (their multipliers are ruled per industry).
//   3. UNIFORM EFFECTIVENESS — within every industry, output per level and value added per level at base prices
//      strictly INCREASE with era. "Late tiers are uniformly more effective than earlier ones" is the design's
//      claim about what an era number MEANS; a book where it fails has mislabelled a rung.
//
// WHY A LINT AND NOT ONLY THE GENERATOR: the generator can only guard the books it writes. A hand-edited config,
// a book from an older generator (every book before 2026-09-13 keyed the ladder on the rung index — automotive's
// e2 rung carried an 1836 rung's recipe, FINDINGS F111), or a spec edit that quietly re-orders a placement are
// all invisible to it. This reads the ARTIFACT, like verify_pms.mjs and lint_solvency.mjs, and build.ps1 THROWS
// on a non-zero exit. A six-rung book (no `era_game_era`) is not in scope: it says so and exits 0.
//
// ⚠ It needs the game files for check 2 (the vanilla first-method recipe is the ladder's anchor); with VIC3_GAME
//   unset it uses the default Steam path. Check 1 and 3 need only the config and its tree.
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..');
const GAME = process.env.VIC3_GAME || 'C:/Program Files (x86)/Steam/steamapps/common/Victoria 3/game';
const arg = (k, d) => { const i = process.argv.indexOf(k); return i >= 0 ? process.argv[i + 1] : d; };
const CFG_PATH = arg('--config', process.env.MOD_CONFIG || 'config/mod_config.json');
const abs = p => (p.match(/^([A-Za-z]:[\\/]|\/)/) ? p : join(REPO, p));
const cfg = JSON.parse(readFileSync(abs(CFG_PATH), 'utf8'));
const sfx = (() => { const m = CFG_PATH.replace(/\\/g, '/').match(/mod_config\.(.+)\.json$/); return m ? '.' + m[1] : ''; })();
const TREE_PATH = arg('--tree', `config/tech_tree_options${sfx}.json`);
const CENSUS = process.argv.includes('--census');
const TOL = 1;   // ERA_TOLERANCE — the spec's constant, restated here because this reads the artifact, not the spec

if (!Array.isArray(cfg.era_game_era)) {
  console.log(`lint_tier_eras: ${CFG_PATH} carries no era_game_era (not a four-rung book) — the era rule is not in scope for it. OK.`);
  process.exit(0);
}
if (!existsSync(abs(TREE_PATH))) { console.error(`lint_tier_eras: no paired tree ${TREE_PATH} (landmine L20) — the era rule cannot be checked without the shipping technology eras`); process.exit(1); }
const tree = JSON.parse(readFileSync(abs(TREE_PATH), 'utf8'));
const opt = tree.options.find(o => o.ships) || tree.options[0];
const TECH_ERA = Object.fromEntries(opt.techs.map(t => [t.id, t.era]));
const N = cfg.era_game_era.length;
const GE = cfg.era_game_era;                     // narrative era -> game era
const eraOfGameEra = ge => { if (ge <= 1) return 0; const i = GE.findIndex(g => g >= ge); return i < 0 ? N - 1 : i; };   // the gap (era 2) rounds UP
// prices, the vanilla recipe anchor, the construction anchors — as make_ab_config reads them
const PRICE = {}; for (const l of readFileSync(join(REPO, 'tools/goods_prices.tsv'), 'utf8').split(/\r?\n/)) { const m = l.trim().split(/\t|\s+/); if (m.length >= 2 && +m[1] > 0) PRICE[m[0]] = +m[1]; }
const val = o => Object.entries(o || {}).reduce((s, [g, q]) => s + q * (PRICE[g] || 0), 0);
const ANCH = { construction_cost_low: 200, construction_cost_medium: 400, construction_cost_high: 600, construction_cost_very_high: 800 };
let PM = null;
const vanillaRec = pm => {
  if (!PM) { PM = {}; const strip = s => s.replace(/^\uFEFF/, '').replace(/#.*$/mg, ''); const dir = join(GAME, 'common/production_methods'); if (!existsSync(dir)) return null;
    for (const f of readdirSync(dir)) { let depth = 0, name = null, buf = ''; for (const l of strip(readFileSync(join(dir, f), 'utf8')).split(/\r?\n/)) { if (depth === 0) { const m = l.match(/^\s*([A-Za-z0-9_\-]+)\s*=\s*\{/); if (m) { name = m[1]; buf = ''; } } if (name) buf += l + '\n'; for (const ch of l) { if (ch === '{') depth++; else if (ch === '}') { depth--; if (depth === 0 && name) { PM[name] = buf; name = null; } } } } } }
  const b = pm && PM[pm]; if (!b) return null; const io = { in: {}, out: {} };
  for (const m of b.matchAll(/goods_(input|output)_([a-z_]+)_add\s*=\s*(-?[\d.]+)/g)) io[m[1] === 'input' ? 'in' : 'out'][m[2]] = +m[3];
  return io;
};

const faults = [], notes = [], rows = [];
const AB = cfg._ab || null;
for (const ind of cfg.industries || []) {
  if (ind.disabled) continue;
  const tiers = [...(ind.tiers || [])].filter(t => !t.model_only).sort((a, b) => (a.era ?? 0) - (b.era ?? 0));
  if (!tiers.length) continue;
  // ⭐ A VARIANT (`variant: true`, make_variant_config.mjs, §10.108.2) is a second main method of its rung at the rung's own tier: it is no
  //   step of the ladder, so the one-rung-per-era order and the rising output below read the ladder without it; it is checked against its
  //   own record in section 4b, and like any rung by the era rule in section 2 (output, input value, cost and ai_value by its era).
  const ladder = tiers.filter(t => !t.variant);
  // ---- 1. placement ---------------------------------------------------------------------------------------------
  tiers.forEach(t => {
    const e = t.era, k = ladder.indexOf(t);
    if (!Number.isInteger(e) || e < 0 || e > N - 1) { faults.push(`${ind.id} ${t.key}: era ${e} outside 0..${N - 1}`); return; }
    if (k > 0 && !(e > ladder[k - 1].era)) faults.push(`${ind.id} ${t.key}: era ${e} not above the rung below (e${ladder[k - 1].era}) — one rung per era`);
    const ge = t.tech ? TECH_ERA[t.tech] : 1;
    if (ge == null) { faults.push(`${ind.id} ${t.key}: technology ${t.tech} is not in the paired tree`); return; }
    const imp = eraOfGameEra(ge); const d = e - imp;
    rows.push({ ind: ind.id, era: e, tech: t.tech || '(none)', ge, imp, d, out: t.output_qty, cost: t.building_cost, aiv: t.ai_value });
    if (Math.abs(d) > TOL) faults.push(`${ind.id} ${t.key}: sits at e${e} but its technology ${t.tech} is game era ${ge} → e${imp}, ${Math.abs(d)} eras off (tolerance ±${TOL})`);
  });
  // ---- 5. THE DEPOSIT RUNGS (`deposit: true`, make_deposit_config.mjs, the mod 1.2 book; BALANCE_FRAMEWORK §10.115) -----------------
  //   Not on the A/B ladder and not "more effective with era" by design: output is FLAT from the highest 1836-map rung up, inputs give equal
  //   value added at base prices, cost is vanilla's on the 1836-map rungs and × the cost step above them. Checked against the `_deposits`
  //   record (a hand edit fails) and against those three rules; placement (section 1) applies as to any rung.
  if (ind.deposit) {
    const DR = cfg._deposits || {}, R = (DR.industries || {})[ind.id];
    if (!R) { faults.push(`${ind.id}: a deposit industry with no _deposits record — regenerate with make_deposit_config`); continue; }
    const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    // ⭐ THE SAIL FLEETS' STEAM SWITCH (§10.148, `_deposits.industries[id].switch`): the sail rung carries vanilla's steam method as a variant,
    //   and the rungs above it are flat against THAT method (vanilla's own recipe), not against the sail rung. Both are checked against
    //   vanilla's method itself, so the record cannot drift from the game.
    const SW = R.switch || null;
    let swT = null;
    if (SW) {
      if (!(DR.sail_steam && (DR.sail_steam.industries || []).includes(ind.id))) faults.push(`${ind.id}: a switch recorded without _deposits.sail_steam naming the industry`);
      swT = tiers.find(t => t.key === SW.key);
      const host = ladder.find(t => t.key === SW.host);
      if (!swT || !swT.variant || swT.method_of !== SW.host) faults.push(`${ind.id}: the switch ${SW.key} is not carried as a variant of ${SW.host}`);
      else if (!host) faults.push(`${ind.id}: the switch's host ${SW.host} is not a rung`);
      else {
        if (swT.era !== host.era) faults.push(`${ind.id} ${swT.key}: the switch sits at e${swT.era}, its host at e${host.era}`);
        if (swT.output_qty !== SW.output_qty || !same(swT.inputs, SW.inputs) || swT.tech !== SW.tech) faults.push(`${ind.id} ${swT.key}: output/inputs/technology differ from the switch record — hand-edited?`);
        const v = vanillaRec(swT.vanilla_pm), g = swT.output_good || ind.output_good;
        if (v && (v.out[g] !== swT.output_qty || !same(Object.fromEntries(Object.entries(v.in).sort()), Object.fromEntries(Object.entries(swT.inputs).sort()))))
          faults.push(`${ind.id} ${swT.key}: not vanilla's ${swT.vanilla_pm} (${JSON.stringify(v)}) — §10.148 puts vanilla's own recipe on the switch`);
        const emp = Object.values(swT.employment || {}).reduce((s, x) => s + x, 0);
        if (emp !== +DR.workers_per_level) faults.push(`${ind.id} ${swT.key}: ${emp} workers a level, the ruling says ${DR.workers_per_level}`);
        notes.push(`${ind.id} e${swT.era}: ${swT.key} switches ${SW.host} to ${swT.vanilla_pm} on ${swT.tech} (§10.148) — vanilla's recipe, ${swT.output_qty} ${g}`);
      }
    }
    for (const t of tiers.filter(x => x.variant && !(SW && x.key === SW.key))) faults.push(`${ind.id} ${t.key}: a variant on a deposit that no _deposits switch records`);
    ladder.forEach((t, k) => {
      const r = R.rungs[k];
      if (!r || r.key !== t.key) { faults.push(`${ind.id} ${t.key}: not the _deposits record's rung ${k}`); return; }
      if (t.output_qty !== r.output_qty || !same(t.inputs, r.inputs) || t.building_cost !== r.building_cost) faults.push(`${ind.id} ${t.key}: output/inputs/cost differ from the _deposits record — hand-edited?`);
      const emp = Object.values(t.employment || {}).reduce((s, x) => s + x, 0);
      if (emp !== +DR.workers_per_level) faults.push(`${ind.id} ${t.key}: ${emp} workers a level, the ruling says ${DR.workers_per_level} (§10.115, §10.124 item 6)`);
      if (k >= R.map_rungs) {
        const top = swT || ladder[R.map_rungs - 1], g = t.output_good || ind.output_good;
        if (t.output_qty !== top.output_qty) faults.push(`${ind.id} ${t.key}: output ${t.output_qty}, flat output says ${swT ? `the switch's (§10.148)` : `the highest 1836-map rung's`} ${top.output_qty}`);
        const vaT = t.output_qty * (PRICE[g] || 0) - val(t.inputs), vaTop = top.output_qty * (PRICE[g] || 0) - val(top.inputs);
        if (Math.abs(vaT - vaTop) > 0.03 * Math.abs(vaTop) + 2) faults.push(`${ind.id} ${t.key}: value added £${vaT.toFixed(0)} a level, equal value added says £${vaTop.toFixed(0)}`);
      }
    });
    notes.push(`${ind.id}: a deposit (${ladder.length} rungs, ${R.map_rungs} on the 1836 map, slots × ${R.slot_mult}) — checked against its _deposits record, flat output and equal value added`);
    continue;
  }
  // ---- 3. uniform effectiveness --------------------------------------------------------------------------------
  for (let k = 1; k < ladder.length; k++) {
    const a = ladder[k - 1], b = ladder[k];
    const vaA = (a.output_qty || 0) * (PRICE[a.output_good || ind.output_good] || 0) - val(a.inputs), vaB = (b.output_qty || 0) * (PRICE[b.output_good || ind.output_good] || 0) - val(b.inputs);
    if (!(b.output_qty > a.output_qty)) faults.push(`${ind.id}: e${b.era} makes ${b.output_qty} against e${a.era}'s ${a.output_qty} — a later era must out-produce the one below`);
    if (!(vaB > vaA)) faults.push(`${ind.id}: e${b.era} adds £${vaB.toFixed(0)} a level against e${a.era}'s £${vaA.toFixed(0)} — a later era must add more value per level at base prices`);
  }
  // ---- 4. merged rungs (`method_of`, BALANCE_FRAMEWORK §10.91.2, make_merge_config.mjs) ---------------------------
  //   A merged rung is a second main method of the rung directly below it, recorded in `_merge.pairs`. The record is the
  //   contract: a `method_of` the record does not name, or a record the config does not carry out, is a hand edit.
  const MP = cfg._merge && cfg._merge.pairs ? cfg._merge.pairs[ind.id] : null;
  for (const t of tiers) {
    if (!t.method_of || t.variant) continue;
    const h = tiers.find(x => x.key === t.method_of);
    if (!MP || MP.added !== t.key || MP.host !== t.method_of) faults.push(`${ind.id} ${t.key}: method_of ${t.method_of} with no matching _merge record — regenerate with make_merge_config`);
    if (!h) { faults.push(`${ind.id} ${t.key}: method_of names ${t.method_of}, which is not a rung of ${ind.id}`); continue; }
    if (h.method_of || h.craft) faults.push(`${ind.id} ${t.key}: its host ${h.key} is itself ${h.craft ? 'a craft rung' : 'merged'}`);
    const k = ladder.indexOf(t); if (ladder[k - 1] !== h) faults.push(`${ind.id} ${t.key}: merged into ${h.key}, which is not the rung directly below it`);
    if (!t.tech) faults.push(`${ind.id} ${t.key}: a merged rung needs a technology to gate its method`);
  }
  // ---- 4b. variants (`variant: true`, make_variant_config.mjs, §10.108.2): the record `_method_variants` is the contract ------------------
  const VR = (cfg._method_variants && cfg._method_variants.variants && cfg._method_variants.variants[ind.id]) || [];
  for (const t of tiers.filter(x => x.variant)) {
    const h = tiers.find(x => x.key === t.method_of), r = VR.find(x => x.key === t.key);
    if (!r) { faults.push(`${ind.id} ${t.key}: a variant with no _method_variants record — regenerate with make_variant_config`); continue; }
    if (!h) { faults.push(`${ind.id} ${t.key}: variant of ${t.method_of}, which is not a rung of ${ind.id}`); continue; }
    if (h.method_of || h.craft || h.variant) faults.push(`${ind.id} ${t.key}: its host ${h.key} is not a building of its own`);
    if (r.host !== h.key || t.era !== h.era) faults.push(`${ind.id} ${t.key}: recorded on ${r.host}, carried on ${h.key} at e${t.era} against the host's e${h.era} — a variant sits at its host's tier`);
    if (JSON.stringify(t.inputs) !== JSON.stringify(r.inputs)) faults.push(`${ind.id} ${t.key}: inputs differ from the _method_variants record — hand-edited?`);
    const vt = val(t.inputs), vh = val(h.inputs);
    if (Math.abs(vt - vh) > 0.005 * vh + 1) faults.push(`${ind.id} ${t.key}: input value £${vt.toFixed(0)} against its host's £${vh.toFixed(0)} — a variant runs at its host's input value (§10.108.2)`);
    if (t.output_qty !== h.output_qty || t.building_cost !== h.building_cost || t.ai_value !== h.ai_value) faults.push(`${ind.id} ${t.key}: output, cost or ai_value differs from its host ${h.key}`);
    if (!t.tech) faults.push(`${ind.id} ${t.key}: a variant needs a technology to gate its method`);
    notes.push(`${ind.id} e${t.era}: ${t.key} is a variant of ${h.key} (§10.108.2) — at the host's input value £${vh.toFixed(0)}, checked against its record`);
  }
  for (const r of VR) if (!tiers.some(t => t.key === r.key && t.variant)) faults.push(`${ind.id}: _method_variants records ${r.key}, which the config does not carry`);
  if (MP && !tiers.some(t => t.method_of === MP.host && t.key === MP.added)) faults.push(`${ind.id}: _merge records ${MP.added} as a method of ${MP.host}, which the config does not carry`);
  if (MP) notes.push(`${ind.id}: e${MP.added_era} is a second main method of the e${MP.host_era} building — ` + (MP.cost_rule === 'own'
    ? `the host's cost checked as its own era's (cost_rule own), its ai_value as the geometric midpoint of the two rungs'`
    : `the host's cost and ai_value checked as the geometric midpoint of the two rungs'`)
    + (MP.ai_rule === 'cond' ? ` — ⚠ ai_value instead CONDITIONAL (ai_rule cond): its own era's, the merged rung's with ${MP.tech}${MP.ai_probe ? ` (PROBE ${MP.ai_probe.join('/')})` : ''}` : ''));
  // ---- 2. the era-keyed book ----------------------------------------------------------------------------------
  if (!AB) continue;
  const A = +AB.A, B = +AB.B, lift = +(AB.in0 ?? 1), in0only = !!AB.in0_only;
  // ⭐ --in-ladder (2026-09-20): the input ladder may be an explicit per-era LIST (`_ab.in_ladder`) instead of B^k,
  //   exactly as cost may be (`_ab.cost_ladder`). Below the anchor (k < 0) the list is extended geometrically from
  //   its own first step — the same rule the generator uses, and identical to B^k for a geometric ladder.
  //   ⚠ Taught the field rather than bypassed: without it every rung of such a book fails, which is the guard working.
  const inL = Array.isArray(AB.in_ladder) ? AB.in_ladder : null;
  const inMul = k => inL ? (k >= 0 ? inL[Math.min(k, inL.length - 1)] : Math.pow(inL[1], k)) : Math.pow(B, k);
  // ⭐ --in0-level (2026-09-18): the era-0 input LEVEL is per industry, not one scalar, so the rule this linter
  //   recomputes is `vanilla × lift_i × B^era` with lift_i from _ab.in0_per_industry. Without this the lint FAILS on
  //   every rung of a levelled book, which is the guardrail working - it must be taught the field, never bypassed.
  const perInd = AB.in0_per_industry || null;
  const special = (AB.A_for && AB.A_for[ind.id]) || (AB.tiers_for && AB.tiers_for[ind.id]);
  if (special) { notes.push(`${ind.id}: per-industry multipliers (--A-for / --tiers-for) — ladder checked for monotonicity only`); continue; }
  // ⭐⭐ --anchor-for (2026-09-19, FINDINGS F148 §9): the ladder's ×1 is a NAMED rung, not necessarily the first, so the
  //   exponent counts from that rung's era — output and input value alone; cost and ai_value stay on the absolute era.
  //   Without this the lint FAILS on every rung of an anchor-shifted industry, which is the guardrail working: teach it the
  //   field, never bypass it.
  //   ⭐ The anchor era may name a rung the industry does not have (user-ruled 2026-09-19): the origin is the named era either
  //   way, and the anchor RECIPE falls back to the first rung's vanilla method — the generator's own rule, mirrored here.
  const aEra = (AB.anchor_for && AB.anchor_for[ind.id] != null) ? +AB.anchor_for[ind.id] : null;
  const first = (aEra != null && tiers.find(t => t.era === aEra)) || tiers[0];
  // an INSERTED anchor rung (make_tier4_config --insert): the rung below's vanilla method × anchor_scale, the generator's own rule
  const r0 = first.anchor_from ? (() => { const q = vanillaRec(first.anchor_from.vanilla_pm), s = +first.anchor_from.scale; if (!q) return null;
    return { in: Object.fromEntries(Object.entries(q.in).map(([g, x]) => [g, x * s])), out: Object.fromEntries(Object.entries(q.out).map(([g, x]) => [g, x * s])) }; })() : vanillaRec(first.vanilla_pm);
  if (first.anchor_from) notes.push(`${ind.id}: anchored on an inserted rung (${first.key}) — its anchor recipe is ${first.anchor_from.vanilla_pm} × ${first.anchor_from.scale}`);
  if (!r0) { notes.push(`${ind.id}: vanilla recipe for ${first.vanilla_pm || (first.anchor_from || {}).vanilla_pm} unreadable (game files absent?) — book multipliers not checked`); continue; }
  // ⚠⚠ 0 unless --anchor-for names it — NOT `first.era`: the four industries with no e0 rung are keyed on the absolute era
  //   (the era rule, §10.78 rule 3; keying them on their own first rung is the F111 bug).
  const ORIGIN = aEra != null ? aEra : 0;
  if (aEra != null) notes.push(`${ind.id}: ladder anchored on e${ORIGIN} (--anchor-for) — output/input checked as A^(era−${ORIGIN}), cost and ai_value on the absolute era`);
  const good = first.output_good || ind.output_good; const out0 = r0.out[good]; const I0 = val(r0.in);
  const anchor = ANCH[(ind.building || {}).required_construction || ind.required_construction];
  for (const t of tiers) {
    const e = t.era, k = e - ORIGIN;
    // ⭐ A CRAFT RUNG (BALANCE_FRAMEWORK §10.91.1, make_artisan_config.mjs) is not on the A/B ladder: its recipe, staffing and cost are
    //   the craft table's, recorded in `_artisan.recipes`. Checked against that RECORD (a hand edit fails), its base cost against the
    //   era rule's e0 cost it was divided from, and its ai_value like any rung. Taught the field rather than bypassed.
    if (t.craft) {
      const ART = cfg._artisan || {}, R = (ART.recipes || {})[ind.id];
      if (!R || R.key !== t.key) { faults.push(`${ind.id} ${t.key}: a craft rung with no _artisan record — regenerate with make_artisan_config`); continue; }
      const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
      if (e !== 0) faults.push(`${ind.id} ${t.key}: a craft rung at e${e} — crafts are e0 rungs`);
      if (t.output_qty !== R.output_qty || !same(t.inputs, R.inputs) || !same(t.employment, R.employment) || +t.workforce_mult !== +R.workforce_mult || t.building_cost !== R.building_cost)
        faults.push(`${ind.id} ${t.key}: the craft rung differs from its _artisan record (output/inputs/staffing/workforce_mult/cost) — hand-edited?`);
      if (anchor) { const ce = (AB.anchor_cost && aEra != null) ? (e - ORIGIN) : e; const C = AB.cost_ratio ?? A; const L = Array.isArray(AB.cost_ladder) ? AB.cost_ladder : null;
        const K1 = AB.cost1 != null ? +AB.cost1 : 1;   // --cost1 (2026-10-14): one multiplier on every rung's cost
        const wantBase = AB.cost_flat ? Math.round(anchor * K1) : L ? Math.round(anchor * K1 * L[Math.min(ce, L.length - 1)]) : Math.round(anchor * K1 * Math.pow(C, ce));
        if (R.base_cost !== wantBase) faults.push(`${ind.id} ${t.key}: the craft cost was divided from ${R.base_cost}, the era rule's e0 cost is ${wantBase}`);
        if (t.building_cost !== Math.round(R.base_cost / (+ART.cost_div || 1))) faults.push(`${ind.id} ${t.key}: building_cost ${t.building_cost} is not ${R.base_cost} ÷ ${ART.cost_div}`); }
      const steepC = AB.ai_steep && AB.ai_steep.industries.includes(ind.id) ? AB.ai_steep.ratio : null;
      // `_artisan.craft_ai` (make_artisan_config --craft-ai, user-ruled 2026-10-02) is the crafts' own desire, in place of the era rule's e0
      const wantAivC = ART.craft_ai != null ? Math.round(+ART.craft_ai)
        : (AB.ai_ladder && !steepC) ? Math.round(AB.ai_ladder[Math.min(e, AB.ai_ladder.length - 1)]) : Math.round((AB.ai_base ?? 1000) * Math.pow(steepC || A, e));
      if (t.ai_value !== wantAivC) faults.push(`${ind.id} e${e}: ai_value ${t.ai_value}, ${ART.craft_ai != null ? '_artisan.craft_ai' : 'the era rule'} says ${wantAivC}`);
      notes.push(`${ind.id} e0: a craft rung (${ART.staffing} staffing) — checked against its _artisan record, not the A/B ladder`);
      continue;
    }
    // ⭐ --down-step (2026-10-01, F197): below the anchor (k < 0) output AND input value are both s^k, the anchor's margin kept
    const down = (AB.down_step != null && k < 0) ? Math.pow(+AB.down_step, k) : null;
    const wantOut = Math.round(out0 * (down != null ? down : Math.pow(A, k)) * 10) / 10;
    if (Math.abs(t.output_qty - wantOut) > 0.051 + 0.002 * wantOut) faults.push(`${ind.id} e${e}: output ${t.output_qty}, the era rule says ${wantOut} (vanilla ${out0} × ${down != null ? AB.down_step + '^' + k + ' (--down-step)' : A + '^' + k}) — keyed on something other than the era`);
    // --in0-anchored: the SLID set (named in _ab.anchor_for) carries its own lift; everything else the scalar in0
    // ⭐ --in1-pop (2026-10-01, F197): the anchor and every rung below it of a pop-good industry carry the pop lift
    const popLow = AB.in1_pop != null && Array.isArray(AB.in1_pop_industries) && AB.in1_pop_industries.includes(ind.id) && k <= 0;
    // ⭐ --in0-for (2026-10-13, §10.101): the named industry's whole ladder carries its own lift (motor:1 — the engines unlifted)
    const forI = AB.in0_for && AB.in0_for[ind.id] != null ? +AB.in0_for[ind.id] : null;
    const liftI = forI != null ? forI : popLow ? +AB.in1_pop : perInd && perInd[ind.id] != null ? +perInd[ind.id] : ((AB.in0_anchored != null && aEra != null) ? +AB.in0_anchored : lift);
    // ⭐ --in-low (2026-12-22, §10.171): the named industries' anchor and the rungs below it take one more multiplier on their input value
    const low = AB.in_low && k <= 0 && AB.in_low.industries.includes(ind.id) ? +AB.in_low.mult : 1;
    const wantIn = low * I0 * (in0only ? (k === 0 ? liftI : 1) : liftI) * (down != null ? down : inMul(k)); const gotIn = val(t.inputs);
    if (Math.abs(gotIn - wantIn) > 0.03 * wantIn + 1) faults.push(`${ind.id} e${e}: input value £${gotIn.toFixed(0)}, the era rule says £${wantIn.toFixed(0)} (vanilla £${I0.toFixed(0)} × ${liftI}${forI != null ? ' (--in0-for)' : popLow ? ' (--in1-pop)' : ''}${low !== 1 ? ' × ' + low + ' (--in-low)' : ''} × ${down != null ? AB.down_step + '^' + k + ' (--down-step)' : inL ? inMul(k).toFixed(3) + ' at ladder index ' + k : B + '^' + k})`);
    // ⭐ --mix-scale (the quarter, §10.116 ruling 3): a scaled good's share of the rung's input value is the scaled mix's share, not vanilla's
    if (AB.mix_scale && t.vanilla_pm && AB.mix_scale[t.vanilla_pm]) {
      const q = vanillaRec(t.vanilla_pm), sc = AB.mix_scale[t.vanilla_pm];
      if (q) { const mix = Object.fromEntries(Object.entries(q.in).map(([g, x]) => [g, x * (sc[g] ?? 1)])); const mv = val(mix);
        for (const g of Object.keys(sc)) { const want = mix[g] * (PRICE[g] || 0) / mv, got = ((t.inputs || {})[g] || 0) * (PRICE[g] || 0) / (gotIn || 1);
          if (Math.abs(want - got) > 0.01) faults.push(`${ind.id} e${e}: ${g} is ${(got * 100).toFixed(1)}% of the input value, the scaled mix (× ${sc[g]}, --mix-scale) says ${(want * 100).toFixed(1)}%`); } }
      notes.push(`${ind.id} e${e}: ${t.vanilla_pm}'s mix scaled (${Object.entries(sc).map(([g, m]) => g + ' × ' + m).join(', ')}) before the value is spread — checked`);
    }
    // cost: flat (§10.61), or anchor × C^era where C is the book's own cost ratio (`_ab.cost_ratio`, the cost-slope books of
    // 2026-09-14) and A by default (capacity-priced, the canon)
    // ... or anchor × m_era from an explicit per-era list (`_ab.cost_ladder`, 2026-09-16 — one era's cost moved on its own, or a changed A/B gain-matched per era)
    // a merge host's cost and ai_value are the geometric midpoint of its own era's and the merged rung's (§10.91.2)
    const mergedIn = MP && MP.host === t.key ? tiers.find(x => x.key === MP.added) : null;
    if (anchor) { const C = AB.cost_ratio ?? A; const L = Array.isArray(AB.cost_ladder) ? AB.cost_ladder : null;
      const costAt = e2 => { const ce = (AB.anchor_cost && aEra != null) ? (e2 - ORIGIN) : e2;   // --anchor-cost: the cost exponent follows the anchor
        const K1 = AB.cost1 != null ? +AB.cost1 : 1;   // --cost1 (2026-10-14): one multiplier on every rung's cost
        return AB.cost_flat ? Math.round(anchor * K1) : L ? Math.round(anchor * K1 * L[Math.min(ce, L.length - 1)]) : Math.round(anchor * K1 * Math.pow(C, ce)); };
      // `_merge.pairs[ind].cost_rule === 'own'` (make_merge_config --host-cost, 2026-10-03, F211 §4): the host keeps its own era's cost
      const ownCost = mergedIn && MP.cost_rule === 'own';
      const wantCost = mergedIn && !ownCost ? Math.round(Math.sqrt(costAt(e) * costAt(mergedIn.era))) : costAt(e);
      if (t.building_cost !== wantCost) faults.push(`${ind.id} e${e}: building_cost ${t.building_cost}, the era rule says ${wantCost} (anchor ${anchor}${AB.cost1 != null ? ' × cost1 ' + AB.cost1 : ''} × ${L ? L[e] + ' by era' : C + '^' + e}${mergedIn ? (ownCost ? ', the host\'s own (cost_rule own)' : `, the midpoint with e${mergedIn.era}`) : ''})`); }
    const steep = AB.ai_steep && AB.ai_steep.industries.includes(ind.id) ? AB.ai_steep.ratio : null;
    const aivAt = e2 => (AB.ai_ladder && !steep) ? Math.round(AB.ai_ladder[Math.min(e2, AB.ai_ladder.length - 1)]) : Math.round((AB.ai_base ?? 1000) * Math.pow(steep || A, e2));
    // `_merge.pairs[ind].ai_rule === 'cond'` (make_merge_config --ai-rule cond, 2026-10-16): the host carries its OWN era's ai_value and
    // `ai_value_cond { tech: the merged rung's technology, value: the merged rung's era value }`; a probe book's `ai_probe` [lo, hi] replaces both
    // `ai_rule === 'own'` (make_merge_config --ai-own, 2026-12-20, §10.169): the host keeps its own era's value throughout, no condition
    const condAi = mergedIn && MP.ai_rule === 'cond', ownAi = mergedIn && MP.ai_rule === 'own';
    const wantAiv = ownAi ? aivAt(e) : condAi ? (MP.ai_probe ? MP.ai_probe[0] : aivAt(e)) : mergedIn ? Math.round(Math.sqrt(aivAt(e) * aivAt(mergedIn.era))) : aivAt(e);
    if (t.ai_value !== wantAiv) faults.push(`${ind.id} e${e}: ai_value ${t.ai_value}, the era rule says ${wantAiv}${condAi ? ' (conditional rule: the host\'s own era value)' : ownAi ? ' (ai_rule own: the host\'s own era value)' : mergedIn ? ` (the midpoint with e${mergedIn.era})` : ''}`);
    if (condAi) { const wantCond = MP.ai_probe ? MP.ai_probe[1] : aivAt(mergedIn.era);
      if (wantCond === wantAiv) { if (t.ai_value_cond) faults.push(`${ind.id} e${e}: ai_value_cond present where the two rungs' values are equal (${wantAiv})`); }
      else if (!t.ai_value_cond || t.ai_value_cond.value !== wantCond || t.ai_value_cond.tech !== mergedIn.tech)
        faults.push(`${ind.id} e${e}: ai_value_cond ${JSON.stringify(t.ai_value_cond || null)}, the conditional rule says {tech: ${mergedIn.tech}, value: ${wantCond}}`); }
    else if (t.ai_value_cond) faults.push(`${ind.id} e${e}: ai_value_cond carried without _merge ai_rule 'cond'`);
  }
}
if (AB && AB.keyed_by !== 'era') notes.push(`_ab.keyed_by is '${AB.keyed_by || 'unset'}' — a book from before the era pass (2026-09-13); its ladder was keyed on the rung index unless the checks above pass`);

if (CENSUS) {
  console.log(`ERA CENSUS of ${CFG_PATH} (tree ${TREE_PATH}) — era_game_era ${GE.join('/')}, tolerance ±${TOL}`);
  console.log('  industry     era  technology                 game era  → era   off   output    cost  ai_value');
  for (const r of rows) console.log('  ' + r.ind.padEnd(12) + ' e' + r.era + '   ' + r.tech.padEnd(26) + String(r.ge).padStart(6) + '      e' + r.imp + '   ' + (r.d ? (r.d > 0 ? '+' : '') + r.d : ' 0').padStart(3) + String(r.out).padStart(9) + String(r.cost).padStart(8) + String(r.aiv).padStart(9));
}
for (const n of notes) console.log('  note: ' + n);
if (faults.length) {
  console.error(`ERA-RULE LINT FAILED (L31) — ${faults.length} fault(s) in ${CFG_PATH}:\n  ` + faults.join('\n  '));
  console.error('  The rule: BALANCE_FRAMEWORK §10.78 / tools/lib_tier4_spec.mjs. Regenerate the book (make_tier4_config → make_tier4_techs → make_ab_config) rather than hand-editing.');
  process.exit(1);
}
console.log(`ERA-RULE LINT PASSED (L31): ${rows.length} rungs of ${CFG_PATH} — every rung within ±${TOL} of its technology's era, one rung per era, output and value added rising with era${AB ? ', the A/B book keyed on era' : ''}.`);
