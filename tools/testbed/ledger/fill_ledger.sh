#!/usr/bin/env bash
# THE BATCH LEDGER'S DATA FILL FOR ONE CONFIGURATION, AS ONE COMMAND (promoted from the session scratchpad 2026-10-02; it pays off the README's
# "not yet a single command" TODO for the data half). It runs every data script in the README's order on the arm's COMPLETE runs against the
# vanilla reference of lib_runs.mjs (VANILLA_REF, n=56 since 2026-11-08; the wall clock against VANILLA_WALL_REF); the prose half (lede / incidents / footer .html, tokens.json, title.txt) is written by hand afterwards,
# then `node tools/testbed/ledger/fill_assemble.mjs <outDir>` and `node tools/testbed/ledger/fill_verify.mjs <outDir>` (exit 0 = publishable).
#
#   bash tools/testbed/ledger/fill_ledger.sh <session> <setup> <book> <outName>
#   e.g. bash tools/testbed/ledger/fill_ledger.sh 20261002_120946_e1a12-ai1135-n2 e1a12-ai1135 config/mod_config.e1a12-ai1135-artmerge.json out_e1a12_ai1135
#
# ⚠ (superseded 2026-10-08: "ONE session per report") — analyse_gdp_gap, fill_tierchoice and fill_obsolescence now read the same group
#   through lib_runs, so every panel is on the same runs. (input_price_flags and misplaced_capital read run-folder groups through lib_runs
#   too, checked 2026-11-12; check their run counts in the output all the same.)
# ⚠ A run counts when its meta.json says it reached its own until date with no abandoned_reason (landmine L17); a run BROKEN on the register is
#   still complete and is reported, not dropped (the F161 / F209 precedent) — say so in the prose.
#
# ⭐⭐ A GROUP OF RUNS, NOT ONLY ONE SESSION (2026-10-08, user: "support random grouping of similar-config runs"). <session> may be a
#   COMMA LIST of session names and/or single `<session>/runNNN_<setup>` folders; every step reads the same group (lib_runs.mjs: L17/L34-
#   usable runs only, printed). ⭐ THE GROUP MUST BE ONE FAMILY (user-ruled 2026-10-08: identical builds are not required — "it should
#   belong to the same family … shouldn't have different tier or building structure", while different ladder coefficients and before/after
#   minor-bugfix builds may pool): lib_runs.configFamilies() compares each run's config STRUCTURE (enabled industries, rung keys, eras, crafts,
#   merged methods) and the fill STOPS on more than one family — ALLOW_MIXED=1 overrides. Inside a family it PRINTS every distinct config and
#   build, so the prose can say what was pooled. ⚠ The steps take ONE <book> for costs, eras and labels: with coefficient variants in the group,
#   pass the book most runs used and say so — the per-run register (criteria.mjs) reads each run's own config.
#   e.g. bash tools/testbed/ledger/fill_ledger.sh 20261005_154629_jex-n16,20261006_193418_jex-n8-v16 jex config/mod_config.e1a12-ai1135-tex1140-jex-artmerge.json out_jex_n16
set -u
cd "$(dirname "$0")/../../.."
[ $# -eq 4 ] || { echo "usage: fill_ledger.sh <session[,session|session/runNNN_setup…]> <setup> <book> <outName>"; exit 1; }
SESSION=$1; SETUP=$2; BOOK=$3; OUT=tools/testbed/ledger/$4
L=tools/testbed/ledger; S=tools/testbed/sessions
# the vanilla reference (lib_runs.mjs, ONE definition): VANS = every reading but the wall clock (n=56 since 2026-11-08),
# VANW = the wall clock (the most recent same-harness vanilla; summer play times are not today's reference, FINDINGS F248)
# ⭐ Both can be OVERRIDDEN from the environment (2026-10-26): VANS_OVERRIDE / VANW_OVERRIDE = a comma list of sessions (and/or
#   <session>/runNNN_vanilla folders) — e.g. every vanilla run with telemetry for VANS, and an ALTERNATING batch's own vanilla for VANW
#   (mod-only wall-clock readings are directional; only within-session comparisons against an alternating control are reliable).
#   Sessions holding two arms are fine: every vanilla list below is read with the setup `vanilla`.
VANS=${VANS_OVERRIDE:-$(node -e "import('./tools/testbed/ledger/lib_runs.mjs').then(m=>console.log(m.VANILLA_REF))")} || exit 1
VANW=${VANW_OVERRIDE:-$(node -e "import('./tools/testbed/ledger/lib_runs.mjs').then(m=>console.log(m.VANILLA_WALL_REF))")} || exit 1
[ -f "$BOOK" ] || { echo "no such book: $BOOK"; exit 1; }
# ⭐ MOD_BUILD (2026-11-22): the BUILD of the book the runs played, for the readers that read the game's files through it — the workforce groups'
#   method employment (fill_emp, report_data2), the deposits' slots (fill_deposits, misplaced_capital). Default mod/ (the canon); a named book's
#   alternate build otherwise (e.g. MOD_BUILD=mod_m12b): mod/ lacks the 1.2 book's deposit rungs and their methods.
MOD_BUILD=${MOD_BUILD:-mod}
[ -d "$MOD_BUILD" ] || { echo "no such build folder: $MOD_BUILD (MOD_BUILD)"; exit 1; }
mkdir -p "$OUT"
group_runs() {      # $1 group spec, $2 setup → comma-separated sess/run of the USABLE runs (lib_runs), the exclusions printed on stderr
  node -e "import('./$L/lib_runs.mjs').then(({usableRuns})=>{const r=usableRuns('$S','$1','$2');for(const d of r.dropped)console.error('  EXCLUDED '+d.run+': '+d.reason);console.log(r.runs.join(','))}).catch(e=>{console.error(e.message);process.exit(1)})"
}
MOD=$(group_runs "$SESSION" "$SETUP") || exit 1
VAN=$(group_runs "$VANS" "vanilla") || exit 1
VANWRUNS=$(group_runs "$VANW" "vanilla") || exit 1   # the wall-clock vanilla as RUN folders: a two-arm session must not hand its mod runs to report_perf
[ -n "$MOD" ] || { echo "no usable run of setup $SETUP in $SESSION"; exit 1; }
node -e "import('./$L/lib_runs.mjs').then(({configFamilies})=>{const f=configFamilies('$S','$MOD'.split(','));for(const x of f){console.log('  family '+x.family+' x'+x.runs.length+': '+x.configs.length+' config(s), '+x.builds.length+' build(s)');for(const c of x.configs)console.log('    config '+String(c.sha).slice(0,16)+' x'+c.runs+'  '+c.path);if(x.changed.length)console.log('    ! config file changed since the run (structure read from today\'s file): '+x.changed.join(' '))}if(f.length>1&&process.env.ALLOW_MIXED!=='1'){console.error('MORE THAN ONE FAMILY (different tier/building structure) IN THE GROUP; ALLOW_MIXED=1 to report it anyway');process.exit(1)}})" || exit 1
echo "$MOD" > "$OUT/_mod.txt"; echo "$VAN" > "$OUT/_van.txt"
echo "MOD runs: $MOD"; echo "VAN runs: $(echo "$VAN" | tr ',' '\n' | wc -l)"
step() { echo; echo "=== $*"; "$@" || echo "!!! FAILED ($?): $*"; }
step node $L/analyse_gdp_gap.mjs --session $SESSION --setup $SETUP --config $BOOK --out $OUT
step node $L/report_data.mjs --mod $MOD --van $VAN --nb none --config $BOOK --out $OUT
step node $L/report_data2.mjs --mod $MOD --van $VAN --config $BOOK --out $OUT --mod-build "$MOD_BUILD"
step node $L/report_perf.mjs $(echo $MOD | tr ',' '\n' | sed "s|^|$S/|") $(echo $VANWRUNS | tr ',' '\n' | sed "s|^|$S/|") --json $OUT/perf_raw.json
# the three wall-clock clusters (user-ruled 2026-10-07) — fill_build_perf tags each run, the grade is the median over clusters 1 + 2
step node $L/wall_clusters.mjs "$SETUP=$SESSION:$SETUP" "vanilla=$VANW:vanilla" --json $OUT/wall_clusters.json
step node $L/fill_build_perf.mjs $OUT
step node $L/fill_consts.mjs $OUT --mod $MOD --van $VAN --nb none
step node $L/fill_emp.mjs $OUT --mod $MOD --config $BOOK --mod-build "$MOD_BUILD"
step node $L/fill_payback.mjs $OUT --mod $MOD --config $BOOK
step node $L/fill_research.mjs $OUT --mod $MOD --van $VAN --config $BOOK
step node $L/fill_tierchoice.mjs $OUT --session $SESSION --setup $SETUP --config $BOOK
step node $L/fill_indecomp.mjs $OUT --mod $MOD --van $VAN --config $BOOK
step node $L/fill_obsolescence.mjs $OUT --session $SESSION --setup $SETUP --config $BOOK
# ⭐ the input-price red flags (BALANCE_FRAMEWORK §10.94): prose, highlighted inline in the verdict — every report carries it
#   with vanilla's line beside it: at the ruled thresholds vanilla throws ~21 SWING flags a century run, so a book's count needs it. The yearly
#   vanilla reference is the eleven-tag set (v9+ summaries; the pinned n=16 is v8 and prices nothing) — the prose names it as such
#   ⭐ 2026-10-08 (user: the listing "is at least 100 times too large to be readable"): the flag-by-flag listing goes to redflags_full.html, KEPT
#   beside the report and off the page; the page carries redflag_metrics.mjs's card (problem market-years, chronic markets) and the 3–15-sentence
#   summary the redflag-summary skill writes from redflags_digest.md into redflags_summary.html
#   ⭐ 2026-10-26: the vanilla twin is VANW — the same-harness vanilla (the alternating batch's n=16 by default), whose runs carry the yearly GW
#   lines, so both sides read the MARKET source; the September eleven-tag n=4 read only the summaries' production (BACKLOG F, the red-flag twin).
step node $L/input_price_flags.mjs "$SETUP=$SESSION:$SETUP" --ref "vanilla (same-harness, $(echo "$VANWRUNS" | tr ',' '\n' | grep -c .) runs)=$VANW:vanilla" --yearly --html $OUT/redflags_full.html --json $OUT/redflags.json --list 0
step node $L/redflag_metrics.mjs $OUT
# ⭐ THE SCORECARD (BALANCE_FRAMEWORK §10.104, 2026-10-24; ONE TABLE since §10.104.1, 2026-10-29): criteria.mjs on the same group against the
#   same vanilla, each run on its own config, plus the readers whose lines the lede used to carry in prose — the backward-industry test
#   (laggard_pressure, against the same vanilla), the technology census (tech_census, on the book's tree twin), misplaced capital (mod only, by
#   ruling) — and the old-plant census; fill_scorecard renders the one table (it replaces fill_register + fill_goals).
#   (misplaced_capital took whole sessions only until 2026-11-12: a `<session>/runNNN` group was cut at its last '/'. Fixed.)
TREE=$(echo "$BOOK" | sed 's/mod_config\./tech_tree_options./')
[ -f "$TREE" ] || TREE=config/tech_tree_options.json
# CRITERIA_CONSENSUS=all (2026-11-14, not the ruled form): the scorecard reads every usable run, broken ones included — only for a batch whose
#   every run crosses a hard line the reference crosses too (game 1.15's runoff line); the scorecard and the loss line say so.
step node $L/criteria.mjs --arm "$SESSION:$SETUP" --van "$VANS:vanilla" ${CRITERIA_CONSENSUS:+--consensus $CRITERIA_CONSENSUS} --json $OUT/criteria.json --quiet
step node $L/laggard_pressure.mjs $BOOK "$SETUP=$SESSION:$SETUP" "vanilla=$VANS:vanilla" --json $OUT/laggards.json
step node $L/tech_census.mjs "$SETUP=$SESSION:$SETUP" "vanilla=$VANS:vanilla" --tree $TREE --json $OUT/tech.json
step node $L/misplaced_capital.mjs --batch "$SETUP:$SESSION:$SETUP" --mod-map "$MOD_BUILD" --json $OUT/misplaced.json
step node $L/fill_old_plants.mjs $OUT --mod $MOD --config $BOOK
# ⭐ AUTO-DOWNSIZING (BALANCE_FRAMEWORK §10.107.6, 2026-11-07): two scorecard lines and a section by tier in each view. The vanilla side is
#   every VANS run that carried the downsizing poll (telemetry v15 on); a run without the poll is left out and printed, never read as zero.
#   ⚠ The like-for-like measures read the runs' own built mod (the scheduler's build folder, overwritten by the next batch) and vanilla's
#   files from VIC3_GAME: after a game patch, point VIC3_GAME at a copy of the version the batch ran on.
#   ⚠ (2026-11-12) when that build folder is gone the reader throws; DOWNSIZE_MOD_PATH=<dir> names a build of the same book on the same game
#   version to read instead (its --mod-path), and the prose says so.
step node $L/downsize_telemetry.mjs "$SETUP=$MOD" "vanilla=$VAN" --config $BOOK --types 0 ${DOWNSIZE_MOD_PATH:+--mod-path "$DOWNSIZE_MOD_PATH"} --json $OUT/downsize.json
step node $L/fill_downsizing.mjs $OUT
# ⭐ THE TIERED DEPOSITS (2026-11-22, F285; landmine L55): their own section in both views and three scorecard lines — read as addition, never
#   through the manufacturing tier panels; slots from the BUILD's map (MOD_BUILD). A book without deposits writes a card saying so.
step node $L/fill_deposits.mjs $OUT --mod $MOD --van $VAN --config $BOOK --map "$MOD_BUILD"
# ⭐ PRICES BY GOODS CLASS, DECADE BY DECADE (2026-11-22, §10.128, F285 §5; the user's "Option A"): five classes by market and in aggregate,
#   the chart above the pages that replaced the single building-input chart. Its main chart is the loss's price term (criteria.mjs reads it through the same lib_prices.mjs).
step node $L/fill_prices.mjs $OUT --mod $MOD --van $VAN
# the dams inside their slots (§3.3; breaches must be 0; not run on the 1.2 batches before 2026-11-24, FINDINGS F298): one whole session at a time
for s in $(echo "$SESSION" | tr "," "\n" | sed "s|/.*||" | sort -u); do step node $L/dam_slots.mjs "$s:$SETUP" --list 5 | tee -a $OUT/dam_slots.txt; done
# ⭐ THE 1836 START (goal tier 2) AND BUILD HEALTH (goal tier 3), BALANCE_FRAMEWORK §10.145–146: one scorecard line each, silent when clean.
#   ⚠ Both read against vanilla on the SAME game version: VANS_OVERRIDE when VANILLA_REF is another version's (F329).
step node $L/start_fidelity.mjs --arm "$SETUP=$SESSION:$SETUP" --ref "$VANS:vanilla" --json $OUT/start.json
step node $L/health.mjs --arm "$SETUP=$SESSION:$SETUP" --ref "$VANS:vanilla" --json $OUT/health.json
step node $L/fill_scorecard.mjs $OUT --config $BOOK
echo; echo "data filled in $OUT — now write lede.html incidents.html footer.html tokens.json title.txt, and redflags_summary.html with the"
echo "redflag-summary skill (.claude/skills/redflag-summary/SKILL.md, from redflags_digest.md); then fill_assemble + fill_verify, and copy redflags_full.html"
echo "into the session folder beside REPORT.html"
