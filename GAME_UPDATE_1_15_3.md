# The 1.15.3 update register — game 1.15.2 → 1.15.3, mod 1.1.2 → 1.1.3

One line per change the update raises: its id, its class, what changed, what of ours it touches, the decision and its status, and where it is
argued. The procedure is the `game-update` skill (`.claude/skills/game-update/SKILL.md`); the coupling inventory and the reference tables are
ON_GAME_UPDATE.md §2 and §5. Opened 2026-12-06. It closes at the 1.1.3 release with every line DONE, RULED-and-built, DEFERRED or DROPPED.
**Closed 2026-12-07: mod 1.1.3 released on the Workshop (tag `v1.1.3` on `75481a6f`; BALANCE_FRAMEWORK §10.144).**

**Classes:** **N** new · **R** removed or renamed · **C** changed value · **B** engine behaviour · **T** a task of the pass itself.
**Statuses:** **OPEN** (to find out or to decide) · **RULED §x** (decided, not built) · **DONE** · **DEFERRED** (with where to) · **DROPPED**.

**The plan for the pass** (ROADMAP "The plan for December 2026", BALANCE_FRAMEWORK §10.142, the user 2026-12-06): mod 1.1.3 carries game
1.15.3's hotfix changes and a fix for shipyards (construction and operation; supply ships and the navy share the cause). Order: the merge (this
register), an n = 1 of vanilla against the mod on 1.15.3, the shipyard diagnosis in a session of its own if the problem persists (with a 3 v 3 or
2 v 2), the release through the `release` skill. Mod 1.2 is built on 1.15.3; its 1.15.2 measurements are kept, not re-made (§10.142 item 5).

**The patch notes**: Paradox's "Hotfix 1.15.3 is now LIVE!" of 2026-12-01 (Tuesday), checksum `c055`, read through the PatchBot mirror
(https://patchbot.io/games/victoria-3/articles/2439-hotfix-1153-is-now-live-not-for-problem-reports; the Steam news item is
https://store.steampowered.com/news/app/529340/view/680768104678034493). Sections: Features 3, Improvements 10, AI 1, Balance 12, Content 8,
Interface 10, Modding 8, Bugfixes 24.

## Phase 0–1 — the versions kept, the intake

- **X01** · T · keep 1.15.2 · DONE 2026-11-19 (GAME_UPDATE_1_15_2 W02): `C:\claude-code\vic3_game_1.15.2`. Its `launcher-settings.json` is also
  copied to `launcher\` (2026-12-06) so `replay_canon_chain.mjs` reads the version label from it.
- **X02** · T · keep 1.15.3 · DONE 2026-12-06 12:13: installed by the user 12:07 local (Steam build 27028128, `checksum.txt`
  `a52349965a45f1778b7a2c790324c055`, the notes' `c055`; exe sha256 `E7FE351A1428A6FC402C3C3369E682671A3483C76CEBC1969DF50C84E8056A25`). Kept at
  `C:\claude-code\vic3_game_1.15.3` (350 MB: `game\common`, `events`, `map_data`, `localization`, `gui`, `binaries\victoria3.exe` +
  `checksum.txt`, `launcher\launcher-settings.json` "1.15.3 (Ivan-Chai)", `binaries_hash.txt`). No `script_docs` dump; the exe strings stand in.
- **X03** · T · the version boundary · DONE (ON_GAME_UPDATE §3): the last session on 1.15.2 is `20261206_104446_g1152-wage-probe4` (ended
  11:07); no session has run on 1.15.3. Every vanilla reference is 1.15.2's until a 1.15.3 vanilla run replaces it. **Replaced 2026-12-08**
  (step 10, F330): `VANILLA_REF`, `VANILLA_WALL_REF`, `measured_base_wages.json` and the noise catalogue are vanilla 1.15.3's eight
  centuries `20261207_120618_g1153-vanilla8`.
- **X04** · T · the intake · DONE: `node tools/game_diff.mjs C:\claude-code\vic3_game_1.15.2\game C:\claude-code\vic3_game_1.15.3\game` (1,709
  lines; the session's scratchpad). The good order (54), the pop types (15) and the interest groups (8) are unchanged: the save readers read
  1.15.3 saves as 1.15.2's. **40 of the 1.2 build's owned vanilla files changed** (byte comparison of the two trees): the amendments file,
  `buildings/06_urban_center`, 15 `company_types` files, 7 `history/buildings` files, `history/pops/10_india`, `journal_entries/00_liberalism`,
  `laws/01_education_system`, `scripted_effects/00_scripted_effects`, 9 `state_traits` files, `static_modifiers/00_code_static_modifiers`,
  `technology/technologies/10_production` and `30_society`. A 1.1.2 or a 1.2 build made on 1.15.2 overrides all of them with 1.15.2's copies
  until rebuilt (ON_GAME_UPDATE §1 point 1).

## The changes, item by item

**Files we own — carried into the build on rebuild (mechanical; the release build's file diff, X42, shows each):**
- **X10** · C · companies (Balance 5, the diff: 41 company types): Krupp from arms to munition plants (its `ai_construction_targets` level 5 in
  the Ruhr moves with it); Schneider's extensions from automotive and shipyards to electrics and tooling; Allatini, Douro, CGV, FCM re-pointed;
  nine companies `category = bureaucrat_owned`; more home-state `is_incorporated` tests; Siemens & Halske on telephone; Ilva on the open-hearth
  process; the Bombay Burmah and Imperial Ethiopian Railways triggers rewritten · `emit_companies.mjs` re-derives every company from the
  installed file (§10.64: every rung of each industry): +626 list tokens (1.15.2: +620), +184 `ai_construction_targets` entries (+186), 63
  OR-wrapped triggers, 59 levels-in-region tests per rung · DONE (mechanical on rebuild).
- **X11** · C · the 1836 map (Content 2–3, Balance 9–10, the diff: 18 states): America's arms, munitions and explosives move to their historical
  states (arms to West Virginia and New Jersey, a munition plant to New York, Leblanc explosives to Delaware, Pennsylvania's munition plant
  gone); naval administration levels raised (Home Counties 60 → 85, Holland 15 → 19, Venetia 2 → 4, Ingria 14 → 22, Cherson 12 → 19, three
  North African states 2 → 3) and a new one in Finland (Uusimaa); Paraguay's farms self-owned; Piratini's trade centre; South Australia's
  fishing wharf moved with a province · the converted start re-tiers vanilla's map every build (CLAUDE.md §5.4): `extract_start.ps1` reads 724
  split-industry factories, no DRIFT line; the craft seeding keeps 3,480 levels over 157 city states and takes its pops from slightly different
  states (6,856,740 peasants in the same state against 6,854,740; 103,260 from other states against 105,260), the moves in America and
  Russia · DONE (mechanical). The navy readings: vanilla itself starts with more naval administration (sailors) on 1.15.3.
- **X12** · C · laws, institutions, static modifiers (Balance 1, Modding 1): army model and bureaucracy laws give officers, soldiers, aristocrats
  and bureaucrats flat political strength per person in place of multipliers (`base_values` loses its officer and soldier multipliers);
  farmers, clergy and academics get flat adds from Homesteading, Peasant Proprietorship, Religious Schools, the Schools institution and the
  free-speech laws · we own `laws/01_education_system` (the protected Tsar's draw: still vanilla's, the protected-vanilla lint passes) and
  `static_modifiers/00_code_static_modifiers` · DONE (rebuilt; no economic coupling).
- **X13** · C · journal entries and events (Content 1, Bugfixes 1, 12): the USA starts with Freedom of Trade and Freedom of Thought
  (`je_liberalism_1` hidden for the USA); the Springtime of the Peoples' reactionary victory; Meiji, French pretenders, Kafiristan, Finland's
  formation · we own `journal_entries/00_liberalism` (A11, one token rewrite, unchanged) and `scripted_effects/00_scripted_effects` (A25) ·
  DONE (rebuilt; the reference counts held).
- **X14** · C · state traits (Balance 7, Modding 6): 16 mountain traits gain `technology_modifier = { technologies = { dynamite } modifier = {
  state_construction_mult = 0.05 } }` (the construction penalty eased once dynamite is researched) · the 1.2 build owns 12 trait files (deposit
  references, the hydro traits of §10.89): all 16 new blocks carried (counted in `mod_d52g1153`); the 1.1 build owns four, which carry their 6,
  the rest vanilla's own · DONE. Dynamite arrives with our research pace (an explosives-industry entry; in 1.2 also mining workers,
  §10.129), so the bonus follows the country's own industry.
- **X15** · C · state regions (Content 4–5): bananas move from Morocco and mainland Portugal to the Canary Islands and Cape Verde; the Canaries'
  arable land 7 → 33 · we own `map_data/state_regions` for the dams (re-emitted from the installed game) · DONE (in the build).
- **X16** · C · Brazilian Portuguese building names (vanilla's translation of the motor industry, "Indústrias Automotivas" → "Indústrias de
  Motores") · our tiered names reuse vanilla's translations · DONE (follows on rebuild; no changelog line, as a minor repeg).

**Found by the build:**
- **X20** · N · the power plant's AI desire (Improvements 5: "private construction favors power plants in industrialized, populous states";
  the diff: `ai_value` + `state_has_building_group_levels(bg_manufacturing)` × 100 × population ÷ 1M (at most 2), at most 8,000) · it counts
  the crafts (`bg_pmr_crafts` sits under light industry under manufacturing): landmine L48 failed the first build. The standing rule (§10.109.4:
  vanilla's group level counts take the crafts out, by native counts) applies: `emit_vanilla_refs.mjs` G8 rewrites the count to
  `pmr_manufacturing_levels_nc` (manufacturing minus craft levels), in the build's own copy of `06_urban_center.txt` (commit `346c5eff`).
  **Superseded by Q1's ruling the same day (§10.143): the term is held out** — G8 removes it, one asserted match, and the power plant's block
  equals vanilla 1.15.2's but for our 1,600-point cost (checked by diff on the canon's build); TIER_REFERENCE_AUDIT G8 · DONE.

**Engine and content changes, no coupling to the economy (phase 3: unchanged):**
- **X30** · N · two treaty articles, Become Protectorate and Become Tributary, with the AI's `ai_become_subject_value` (Features 1, Modding 3) ·
  the map and the subjects (the shortlist's territory) · DONE (no coupling; read in the n = 1 as the map).
- **X31** · B · trade centres auto-expand when trade capacity runs out; `can_downsize`, `trade_capacity_delta` (Improvements 4, Modding 2, 4) ·
  our trade weights move about twice vanilla's goods per unit of capacity (§10.88), so the trigger fires later than in vanilla; the trade
  centre is vanilla's building · DONE (passes through; F-reading: trade-centre levels in the n = 1).
- **X32** · C · ship modules: the best module of each kind and most utility modules gated on a technology (76 modifications); troop ships carry
  2 (from 1.25) and invade better; protected cruisers 60, armored 70 · the military tree runs behind vanilla's anchors in the mod (F318: no
  tech-era-5 military technology in any 1.1.1 or 1.2 run), so mod navies fit fewer top modules than vanilla's · DONE (no coupling to build;
  **a reading for the shipyard and navy diagnosis**).
- **X33** · B · AI army splinters (AI 1); multiplayer hand-over; bulk building actions and Always Privatize; the construction-queue menu and
  three `CONSTRUCTION_QUEUE_INCREMENT_BULK_*` defines (interface); involvement in neighbouring regions by interest tier (the define
  `INTEREST_CAPITAL_NEIGHBOR_TARGET_INVOLVEMENT` removed; neither book sets it); incorporation by shared tradition (a new define); formations
  inheriting cultures; personal unions' governance laws · DONE (no coupling).
- **X34** · N · the modding additions (Modding 1–8): per-pop-type `country_<pop>_pol_str_add`, `trade_capacity_delta`, `ai_become_subject_value`,
  `can_downsize`, `inherit_primary_culture`, state traits' `technology_modifier`, `neighbor_involvement`, army/navy modifier tags · adoption
  (phase 4): `technology_modifier` could tie a state trait's effect to a technology (the hydro traits lost their electricity bonus to the dams,
  §10.89; §10.110.2 closes any bonus to every electricity source) — no; `can_downsize` — no (no artificial limits, §1.4) · DONE (none adopted).

## Phase 2 — breakage: the mod builds and is correct

- **X40** · T · the extracts (routine step 3) · `extract_start.ps1`: 724 split-industry factories, no DRIFT line; `extract_vanilla.ps1`: 122
  buildings, 203 method groups, 450 methods, `ui/vanilla.js` byte-identical to 1.15.2's (no method moved) · DONE.
- **X41** · T · the regeneration (step 5), both lines.
  - **The 1.1 line (mod 1.1.3's book):** `node tools/replay_canon_chain.mjs --prefix g1153`, then the five recorded 1.15 steps (bz, dcu, ra, il;
    `build.ps1 -SaveTo g1153il -NoDeploy` of the il book; aw with `--game C:/claude-code/vic3_game_1.15.3/game --mod mod_g1153il`) →
    `config/mod_config.g1153-canon-bz-dcu-ra-il-aw.json` + twin. **Field diff against the shipped book `697d4869`: the two `tech_ai_weights`
    record labels and the derived `wage_pct` (58) and `target_be` (38); the tree twin identical.** The proof replay on the kept 1.15.2
    (`--prefix r1152`) shows the same `wage_pct` / `target_be` drift against the 1.15.2 replay book: they derive from
    `config/measured_base_wages.json`, re-baselined on vanilla 1.15.2 the day after that replay (F274); they feed the debug names' "Recipe BE"
    and the solvency lint, not the game. Against `r1152` the 1.15.3 il book has 0 changed fields of 2,135. The six restored and twelve declined
    AI weights are 1.15.2's lists.
  - **The 1.2 line:** `node tools/make_book12.mjs --prefix g1153d52 --name g1153-replay-1.2.d5.2` with `1.2.d5.2`'s recorded flags → field
    diff against the canon (`2e0771b6`): 2 changed fields of 3,120, the same two labels.
  - So **vanilla 1.15.3 moves nothing either book stores**; no canonisation (as 1.15.2's Q1). Every key of both books' `ai_defines` and
    `game_defines` is in 1.15.3's defines · DONE.
- **X42** · T · the builds · the il book (`mod_g1153il`), after X20's rule: MOD CHECKS PASSED, PREFLIGHT PASSED (L48 included), VANILLA NAMES,
  DLC gates (148 files, 27 gated, every gate kept), LINT, negative goods, solvency, tech content, start conversion, the era rule, PM
  combinations; the BOM on `06_urban_center.txt` kept (L53). The canon `1.2.d5.2`: `-DryRun` and `-SaveTo d52g1153` pass the same.
  **The release build of the 1.1 book on 1.15.3 (`mod_g1153rel`) against the v1.1.2 release** (tag `v1.1.2`, comments, BOM and line ends
  ignored): 41 files differ, every one a 1.15.3 change of X10–X16 or X20. **The emitters have not drifted:** the same book built by today's
  emitters on the kept 1.15.2 (`mod_g1152chk`, with X20's rule set aside, the snapshot's `gfx` borrowed from the installed game by a
  junction, removed after) reproduces v1.1.2 exactly — 0 files differ · DONE.
- **X43** · T · the 1836 pop-identity snapshot (step 6; `config/measured_1836_pop_identity.json`, the craft seeding) · it is 1.15.2's (W45);
  1.15.3's 1836 moves naval administrations, American factories and Paraguay's ownership, so the 1836.2.1 state may move a little · OPEN: the
  control leg 1836 → 1836.4.1 ran as run 1 of `20261206_130808_g1153-alt-vanilla1-canon1`, but the harness deleted its 1836.2.1 save after
  summarising it (only each run's latest save is kept, §10.142 item 8; the summary is no melt). The leg is re-run with `-KeepSaves` after the
  batch (five minutes), before the release build; the batch's canon run builds on 1.15.2's snapshot (W45), a small difference in where the
  crafts' pops come from. **Re-run 2026-12-06 19:16 with `-KeepSaves`** (`20261206_191652_g1153-vanilla-1836-keep`, its 1836.2.1 and
  1836.3.1 saves kept); the 1.15.3 snapshot made from the 1836.2.1 melt differs little from 1.15.2's (29 culture or religion picks, e.g.
  Bhopal's and Free Frankfurt's clergy; 133 shares moved by more than 0.01; pop sizes by a few). It replaces
  `config/measured_1836_pop_identity.json` after `20261206_192029_g1153-1.1.3.d1-n1` ends (the build reads it: CLAUDE.md §5.1 rule 7), so
  1.1.3.d1's century is built on 1.15.2's snapshot and the release build on 1.15.3's — the crafts' pop sources move a little · **DONE
  2026-12-06 22:40**: copied after the century ended; `build.ps1 -DryRun -Config config\mod_config.1.1.3.d1.json` passes on it.
- **X44** · T · the smoke test (step 9) · the n = 1 serves as it: the init marker, the version line, `error.log` class by class against the
  vanilla run beside it (CLAUDE.md §2.12) · `1.2.d5.2` DONE (2026-12-06: init marker and version line present, every `error.log` class
  vanilla's by the walk, F325 §7); the 1.1 book (what 1.1.3 ships) **DONE 2026-12-06** on `1.1.3.d1`'s century
  (`20261206_192029_g1153-1.1.3.d1-n1`, F326 §5): init marker and version line present; every class on an owned or vanilla path inside
  vanilla 1.15.2's counts; one line through our `zzz_pm_rehaul_research_place.txt:12` into vanilla's `00_ai_triggers.txt:579` (a country
  without a capital), as in earlier canons' runs, harmless.
- `supported_game_version` is "1.15.*" already; the mod's own `version` becomes 1.1.3 at release (the `release` skill).

## Phase 6 — re-measure

- **X50** · T · the n = 1 on 1.15.3, vanilla against the mod (§10.142 item 4): whether the shipyard shortfall persists (F315: the tiered books
  built a fifth to a half of vanilla's shipyards; mod 1.1.1's Britain ran short of supply ships in 4 of 15 runs) · OPEN (Q2). Readings:
  `supply_ships.mjs`, shipyard levels and naval-logistics levels by country and year, ship counts; X31's trade centres; X11's naval
  administrations; X32's modules as context. **Played 2026-12-06 (`20261206_130808_g1153-alt-vanilla1-canon1`, F325): the shortfall
  persists on `1.2.d5.2`** — Britain's shipyards empty in 1860–1868 after a wholesale switch to metal shipbuilding, supply ships follow. ⚠ The
  mod arm was the wrong book for 1.1.3 (Q2's correction below); the 1.1 book on 1.15.3 is unmeasured · OPEN for 1.1.3: the 1.1 book's run,
  then the fix (the user's test arm `1.1.3.d1`: a method weight on the industrial and modern ports; `make_book12.mjs --port-weight`, built
  for the 1.2 chain; the base book to confirm). **Played 2026-12-06 19:21–22:27 (`20261206_192029_g1153-1.1.3.d1-n1`, F326): `1.1.3.d1`
  (the 1.1 book + shipyard AI value 3000 + port method weights 20,000) brings the world's shipyards, steam ports and supply ships to vanilla
  1.15.3's level; Britain 2 years under 1,000 supply ships, as vanilla; the USA and Russia below vanilla; past the barrier on the USA, as
  mod 1.1.1 runs often were.** The 1.1 book without the fix on 1.15.3 has no run. **Two more centuries and one vanilla played 2026-12-06
  23:30 → 12-07 08:37 (`20261206_233043_g1153-1.1.3.d1-plus2-vanilla1`, F327; `1.1.3.d1` n = 3 against vanilla 1.15.3 n = 2): the world's
  staffed shipyards, steam ports and supply ships at 0.86–0.94× vanilla's in 1935; Britain's fleet support about half of vanilla's, yet
  under 1,000 available supply ships in only 2 / 3 / 6 years (vanilla 2 / 1); the USA about 0.65× vanilla's supply ships; all three mod runs
  past the barrier, vanilla one of two.** · DONE 2026-12-07: the user, "Ship now." — `1.1.3.d1` is mod 1.1.3 (BALANCE_FRAMEWORK §10.144); the
  release build `75481a6f`.

## Phase 5 — the questions (2026-12-06)

- **Q1** · X20, the power plant's new AI desire · the user's standing rule for vanilla AI changes (§10.122): *"always yes, unless they affect
  us, and discuss details if they do"*. It touches us: power plants cost 1,600 points in the mod (4 × vanilla, §10.89.1), so the desire pulls
  more private capital per plant; the dams compete with coal plants for the same demand; power plants are exempt infrastructure whose AI
  value is set to get them built (§10.92.1). Options: (a) pass it through with the crafts out (built); (b) hold vanilla 1.15.2's desire.
  Recommendation (a) · **RULED 2026-12-06: (b), hold 1.15.2's desire** (BALANCE_FRAMEWORK §10.143); built (X20).
- **Q2** · the n = 1's arms · which mod arm plays beside vanilla 1.15.3: the 1.1 book (`697d4869`, what 1.1.3 ships) or the canon
  `1.2.d5.2`, or both; with the control leg of X43 · **RULED 2026-12-06: the canon `1.2.d5.2` against vanilla 1.15.3, n = 1 each, with the
  control leg** (the user's go-ahead in the same answer, about 6.5 h). **Corrected by the user after the runs (2026-12-06):** *"1.1.3 is
  1.1.2 with 1.15.3 compatch and shipyard fix. This means that it shouldn't have included all 1.2 canonised stuff."* Every 1.1.3 test and
  build starts from the 1.1 book; its debug books are numbered `1.1.3.dN`.
