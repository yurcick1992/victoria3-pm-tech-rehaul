# No Free Upgrades: An industrial realism overhaul — changelog

## 1.2.0 (for Victoria 3 1.15.3)

*Unlike all my other public communication, this changelog is AI-generated. Claude wrote it from the mod's repository and design record.*

Mod 1.2.0 rebalances the whole economy for game 1.15, turns mines, fishing, whaling and oil into tiered buildings, gives research back to vanilla and merges Kuromi's AI. It is built on the same game version as 1.1.3. **Start a new campaign:** 1.2.0 sets up its 1836 map only at the start of a game, and campaigns begun on 1.1.3 are untested. Known issues are in `KNOWN_ISSUES.md`.

Mines, fishing, whaling and oil

* Each main production method of the Coal, Iron, Lead, Sulfur, Copper and Gold Mines, Fishing Wharves, Whaling Stations and Oil Rigs is now its own building, as the factories' methods already were: 32 buildings in all.
* They are named after the ground they reach:
  * mines: Shallow (tier 0), Pumped (1), Deep (2) and Deep-Level (3);
  * Fishing Wharves: Inshore, Deep-Sea and Distant-Water; Whaling Stations: Shore, Deep-Sea and Modern;
  * Oil Wells: Shallow (tier 1) and Deep (2).
* Each rung has slots of its own in a state. In total a state has twice vanilla's slots (oil: one and a half times), split equally between the rungs.
* A newer rung opens ground the older one cannot reach, so the two work side by side. From tier 1 on, a level's main output is the same on every rung (40 coal or ore, 60 oil); tier 0 makes about half. What rises is the cost: 400, 400, 520 and 676 points for mines, 200, 200 and 260 for fishing and whaling. Oil Wells cost 275 points (400 before).
* Deep Mines run their pumps on engines and Deep-Level Mines on engines and oil, in place of some of the tools.
* Deep-Sea Fishing Wharves and Whaling Stations can switch from clippers to steamers without construction.
* Every Gold Mine rung mints 500 a level, so a fully built deposit mints what vanilla's does.
* The 1836 map gives each country the mines and fleets that make vanilla's output.

Factories

* A rung one tier up now makes 2.35 times the output (1.1.3: 2.2), from the same step in inputs (1.64) and in cost (1.9).
* Factories cost 2.1 times as much: a tier-1 rung 1,260 or 1,680 points (1.1.3: 600 or 800), tier 2 2,394 or 3,192, tier 3 4,549 or 6,065. Arts Academies cost 442 to 3,032.
* Tier-0 and tier-1 rungs of textiles, furniture, glass, tools, motors, arms, artillery and munitions need 10% more inputs, so that old plants give way sooner. Fertilizer Plants need 17% fewer inputs and Paper Mills 8% fewer, on every tier.
* Motor Industries have a new Tier 1 rung, Compound Engines (60 engines from 49.5 steel a level), unlocked by Pumping Engines. Steam Engines moved to Tier 0.
* Electric and Diesel Engines need a quarter of the electricity and oil they would otherwise use, and more steel (and copper) instead: an engine's energy is paid where the engine runs, not where it is made.

Crafts and secondary methods

* A craft level costs 66 points (6).
* Crafts now have secondary lines: Bakeries can make liquor (Pot Stills), Handsewn Clothes luxury clothes, Handcrafted Furniture luxury furniture and Forest Glass porcelain. The last three first turn a half (porcelain: a third) of their output into the luxury good and, with Mechanized Workshops, all of it.
* Secondary lines such as Craftsman Sewing, Luxury Furniture, Ceramics or Tank Production now grow with the rung's tier, and their names show it ("Ceramics (Tier 2)"). In 1.1.3 every rung made the same amount.
* Factory power methods (Water-tube Boiler, Rotary Valve Engine, Assembly Lines) buy engines instead of tools, except in Motor Industries.
* Automation needs fewer goods, by type:
  * three quarters: farm tools, threshers, tractors and fences;
  * half: the textile looms, Automated Bakery, Automatic Bottle Blowers, refrigerated storage and rail cars, Flash Freezing, Rail Log Carts, Rail Transportation in mines and plantations, tanker cars;
  * a quarter: Assembly Lines, chainsaws, and the steam donkey, water-tube boiler and rotary valve engine.

Farms, plantations and logging

* Farms, Livestock Ranches and Vineyards cost 480 points, plantations 550, Logging Camps and Rubber Plantations 275 (200 before).
* Fertilizers, Chemical Fertilizers, Automatic Irrigation, Mechanized Slaughterhouses and Electric Saw Mills need their technology to be known anywhere in the world, not in the country that uses them.
* Automatic Irrigation also burns coal. The new Diesel Pump Irrigation (Compression Ignition) makes the same output with half the engines and less fuel.
* Irrigated Banana Plantations make 55 fruit a level (40). In vanilla, irrigation never paid for them.

Cities

* Gas Streetlights burn 0.1 coal (2) and save 250 laborers. Electric Streetlights burn 0.5 coal (2), still make 1 electricity, and need 50 engineers (250) and 500 fewer laborers.
* Arcades burn 1 coal instead of 1 electricity.

Research

* Research is vanilla's again. Removed: the 113 research journal entries, the cut to base innovation, the innovation cap and universities, and the cut to six flat research bonuses.
* Kept: the three new technologies, Vulcanization in tech era 4, and Conveyors as a prerequisite of Compression Ignition.
* Pumpjacks is now called Pumping Engines and needs Rotary Valve Engine instead of Dynamite.

AI

* Merged [Kuromi's AI](https://steamcommunity.com/sharedfiles/filedetails/?id=3227982912) 8.1, with Kuromi's permission. It changes how the AI handles diplomacy, wars, laws, politics, spending and the navy. Where it and the mod's tiers disagree, the tiers win. Do not run it beside this mod.
* The AI chooses production methods by profit alone, no longer for the value they produce or the jobs they create or cut.
* The AI builds more when its investment pool is large, not only when the pool's income is.
* Investors weigh a building's expected profit twice as much, and its industrial goods half as much.
* The AI's desire to build a factory rung is now 200, 500, 2,420 and 5,856 for tiers 0 to 3 (1,000, 1,000, 3,000 and 5,000); a building with two main methods has its own figure. Plantations, Logging Camps, Fishing Wharves and Oil Wells have 2,500 (1,000), Shallow Mines 500.
* AI companies take the newest rung for their industry charters, and companies of a single industry renew the charter when a better rung is unlocked. In 1.1.3 they took the oldest and kept it.
* The AI prefers the Wooden and Steel Passenger Carriages.
* Gone with the research rework: the extra weight for finishing technologies and for schools, and game 1.13's research weights on six technologies.

Fixes (these issues were also in 1.1.3)

* Valencia no longer starts with too many Pulp Pressing levels, and New York's extra Bakeries of 1836 no longer depend on a DLC.
* No building consumes a good it makes. Before, urban centres could buy their own electricity and engine works their own engines, which misled the AI's profit forecasts.

Interface

* The research entries' journal group is gone, so the journal no longer needs a long scroll.
* The new mines, wharves and wells have names in every language of the game.

Modding

* The mod now replaces 190 vanilla files whole (1.1.3: 164). The list is in the repository's README.
* The keys of vanilla's mines, wharves, stations and rigs belong to their first rungs.

Not yet in 1.2.0

* Buildings that run only on electricity can still be built without it (see the known issues).
* The map visualisation of the State Assets mod is planned to become part of this one in 1.2.1.
* The dams' texts are still in English in every language.

Testing and balance

* On Victoria 3 1.15.3, mod 1.2.0 played ten automated 1836–1936 campaigns with full telemetry (observer runs, no player) against eight of vanilla.
* World GDP ended the 1930s at 0.98 times vanilla's, from 0.67 to 1.33 by campaign; the mod aims for 0.90 to 1.00. No leading economy piled up capital as in 1.1.3.
* Unemployed and peasants were 48% of the world's workforce at the end (the aim is 50%; for reference, vanilla: 37%). What misses its aim is in the known issues.

## 1.1.3 (for Victoria 3 1.15.3)

*Unlike all my other public communication, this changelog is AI-generated. Claude wrote it from the mod's repository and design record.*

Mod 1.1.3 brings mod 1.1.2 to Victoria 3 1.15.3 and makes the AI build more shipyards and steam ports. The design, recipes, costs and research of 1.1.2 are otherwise unchanged. Small adjustments that only follow vanilla 1.15.3's own renames and moves are not listed. Known issues are in `KNOWN_ISSUES.md`.

Game 1.15.3

* Built on vanilla 1.15.3: its changes to the companies, the 1836 map, state traits, state regions, laws and journal entries come through, on the vanilla files the mod replaces too.

AI

* Shipyards: the AI's desire to build them is 3,000 (1.1.2 and vanilla: 1,000).
* Ports: the AI prefers the Industrial Port and Modern Port methods (an AI weight of 20,000 on each), so the market has buyers for the steamships the shipyards make.
* Why: in mod 1.1.1's tests on Victoria 3 1.15.1 Britain ended with about 0.6 of vanilla's supply ships and ran out of them in 4 of 15 campaigns. In mod 1.1.3's tests the world's staffed shipyards, steam ports and supply ships ended at 0.86–0.94 of vanilla 1.15.3's in 1935, and Britain never ran short, though it kept about half of vanilla's shipyards and supply ships.
* Power Plants keep vanilla 1.15.2's building desire. Vanilla 1.15.3 adds a pull toward industrial, populous states (up to +8,000); the mod leaves it out, since its power plants cost four times vanilla's and compete with its dams for the same demand.

Modding

* The mod now also replaces common/production_methods/11_private_infrastructure.txt, for the port methods' AI weights: 164 vanilla files in all.

Not yet in 1.1.3

* Buildings that run only on electricity can still be built without it (see the known issues).
* The balance has not been retuned for game 1.15 (see Testing and balance below).

Testing and balance

* On Victoria 3 1.15.3, mod 1.1.3 played three automated 1836–1936 campaigns with full telemetry (observer runs, no player) against two of vanilla 1.15.3.
* The balance is otherwise 1.1.1's: the world economy ends larger than intended, and capital piles up in the leading economies. The figures are in the known issues. The retune is planned for mod 1.2.

## 1.1.2 (for Victoria 3 1.15.2)

*Unlike all my other public communication, this changelog is AI-generated. Claude wrote it from the mod's repository and design record.*

Mod 1.1.2 brings mod 1.1.1 to Victoria 3 1.15.2. The design, recipes, costs, research marks and AI values of 1.1.1 are unchanged, except where 1.15.2 changed something the mod takes from vanilla. Small adjustments that only follow vanilla 1.15.2's own renames and moves are not listed. Known issues are in `KNOWN_ISSUES.md`.

Testing and balance

* On Victoria 3 1.15.2, mod 1.1.2 played one automated 1836–1846 campaign (an observer run, no player) beside one of vanilla 1.15.2, to check that it loads and runs. It has not been measured over a century on 1.15.2 yet.
* The balance is 1.1.1's. Mod 1.1.1 has now played fifteen automated 1836–1936 campaigns with full telemetry against fifteen of vanilla 1.15.1, alternating on one machine. World GDP ended the 1930s at 1.19 times vanilla 1.15.1's, where the mod aims for slightly less than vanilla's. Britain, the USA, France, the Low Countries and Germany, taken together, had 4.8% of their workforce unemployed or peasants in the 1930s (for reference, vanilla 1.15.1: 4.8%), where the mod aims for more; the world as a whole kept 33% (vanilla 1.15.1: 30%). The known issues give the detail.
* The retune for game 1.15 is planned for mod 1.2.

Game 1.15.2

* Built on vanilla 1.15.2. With mod 1.1.1, the 46 vanilla files the mod replaces that 1.15.2 changed still loaded as their 1.15.1 copies, so these 1.15.2 changes did not apply. They are now 1.15.2's copies with the mod's edits:
  * the companies (each historical company tied to its home state, the basic companies' AI condition, MALAXA on Motor Industries, Kharitonenko and Son partly owned by Aristocrats);
  * the 1836 map (below);
  * Single-Party State's new choice of the dominant party and its amendments, and the new regime-change rules;
  * the communism and Tsar's points journal entries, Russia's events, script values and progress bars, the static modifiers;
  * the AI strategies (see AI below).
* On Victoria 3 1.15.2, mod 1.1.1 lacked the eleven new party-dominance amendments, the effect that sets the dominant party and the condition regime change now checks, so Single-Party State's choice of party and regime change could fail with it. 1.1.2 has them.
* The 1836 start follows vanilla 1.15.2's map, which changed in 153 states: among the mod's industries, China's glassworks spread over more states, Britain's food industry grows (Leinster 4 to 16 levels), no food industry starts with Pot Stills, and paper, furniture, arms, steel and motor levels move in a few states. Each factory is on the rung its method belongs to, and the crafts follow the new map.
* The food industries' Pot Stills and Patent Stills follow vanilla 1.15.2's: Pot Stills 4.92 glass and no copper, making 59.58 liquor and taking 17.87 groceries a level (1.1.1: 3.93 glass, 0.98 copper, 71.5 liquor, 29.79 groceries); Patent Stills 4.92 glass and 4.92 copper, making 89.38 liquor and taking 23.83 groceries (6.89 glass, 2.95 copper, 119.17 liquor, 47.66 groceries).

AI

* Vanilla 1.15.2's AI changes come through unchanged, among them its fix to company formation, a reordering of the AI's war targets and new limits on how far its political agendas roll back revolutionary laws.
* Vanilla 1.15.2 makes private investment pull much harder toward the buildings a country's companies aim for (four times as hard). In the mod a company aims for every rung of its industries, older ones included, so this may draw investment into older plants in a company's home states. It will be measured for mod 1.2.

Interface

* The mod's name in the game's launcher now reads like its Workshop title, with the game and mod versions: [1.15] No Free Upgrades: An industrial realism overhaul. Version 1.1.2.

Not yet in 1.1.2

* Four buildings run only on electricity, and they can still be built in a state without electricity (see the known issues). A build condition is still planned for a later version.
* The balance has not been retuned for 1.15 (see Testing and balance above).

## 1.1.1 (for Victoria 3 1.15.1)

*Unlike all my other public communication, this changelog is AI-generated. Claude wrote it from the mod's repository and design record.*

Mod 1.1.1 brings mod 1.1 to Victoria 3 1.15.1. The design, recipes, costs, research marks and AI values of 1.1 are unchanged, except where 1.15.1 changed something the mod takes from vanilla. Small adjustments that only follow vanilla 1.15.1's own renames and moves are not listed. Known issues are in `KNOWN_ISSUES.md`. The full changelog against vanilla 1.15.1 is on the [Paradox forum](https://forum.paradoxplaza.com/forum/threads/mod-no-free-upgrades-an-industrial-realism-overhaul.1947073/).

Testing and balance

* Mod 1.1.1 played ten automated 1836–1936 campaigns with full telemetry (observer runs, no player) against ten of vanilla 1.15.1, alternating on one machine in the same days.
* The balance is still mod 1.0's, carried over to game 1.15 without retuning.
* World GDP ended the 1930s at 1.18 times vanilla 1.15.1's (1.02 to 1.36 across the ten campaigns), where the mod aims for slightly less than vanilla's. Most of the gap is vanilla's own change: vanilla 1.15.1's world ends about 9% poorer than vanilla 1.15.0's, while the mod's ends the same size on both versions.
* Britain, the USA, France, the Low Countries and Germany, taken together, had only 3.6% of their workforce unemployed or peasants in the 1930s (for reference, vanilla 1.15.1: 4.8%), where the mod aims for more than an unmodded game. The world as a whole kept 34% (vanilla 1.15.1: 30%). Capital piled up unspent in Britain or Germany in three of the ten campaigns. The known issues give the detail.
* A century took 1.09 times as long to play as vanilla 1.15.1's (177 minutes against 163).
* The retune for game 1.15 is planned for mod 1.2.

Game 1.15.1

* Built on vanilla 1.15.1. With mod 1.1.0, the 31 vanilla files the mod replaces that 1.15.1 changed still loaded as their 1.15.0 copies, so these 1.15.1 changes did not apply. They are now 1.15.1's copies with the mod's edits:
   * the copper deposits of 1.15.1's map (48 raised, 8 new);
   * the AI strategies (shipyard subsidies; radios, telephones and oil as goods the AI wants in high supply; mine subsidies in industrial expansion);
   * Russia's 1836 history (Chelyabinsk's iron mine, financial district and pops), the communism, Russia and Tsar's points journal entries and buttons, and the progress bars;
   * a higher AI research weight for Pumpjacks (see AI below).
* Tier 2 Electrics Industries (Telephone Production) follows vanilla 1.15.1's recipe: 39.4 iron, 29.5 copper and 29.5 tools a level (1.1.0: 19.7 iron, 59 copper, 19.7 tools), at the same input value.
* The food industries' Pot Stills and Patent Stills follow vanilla 1.15.1's: Pot Stills 3.93 glass and 0.98 copper a level (1.1.0: 2.95 and 1.97), Patent Stills 6.89 glass and 2.95 copper (5.9 and 3.93).

AI

* Vanilla 1.15.1 gives the AI more research priority for seven technologies, mostly once it holds late military or naval technologies. Six of them are ones the mod's research entries already advance by industry, so a further push is not needed, and they keep their earlier AI research weights (game 1.13's, as in mod 1.1): Combustion Engine, Electrical Generation, Oil Turbine, Percussion Cap, Radio and Telephone. Pumpjacks, which has no research entry, takes vanilla 1.15.1's.
* The other technologies vanilla 1.15.0 reweighted keep vanilla's weights, as in mod 1.1.
* Dams are no longer subsidised by default, as vanilla 1.15.1 did for railways, ports and power plants (their building group, Private Infrastructure), so a new dam starts without a subsidy.
* Every AI strategy still lists the dams among its subsidies, but under vanilla 1.15.1's new rule that is a ceiling: the AI subsidises a dam only while the dam loses money and its electricity is needed. In mod 1.1.1's tests almost no dam was subsidised, and only a few percent of railway and power-plant levels and a fifth to a quarter of port levels were, the same as in vanilla 1.15.1. On 1.15.0 every level of all four was subsidised, in both.

Not yet in 1.1.1

* Four buildings run only on electricity, and they can still be built in a state without electricity (see the known issues). A build condition is still planned for a later version.
* The balance has not been retuned for 1.15 (see Testing and balance above).


## 1.1.0 (for Victoria 3 1.15)

*Unlike all my other public communication, this changelog is AI-generated. Claude wrote it from the mod's repository and design record.*

Mod 1.1 brings mod 1.0 to Victoria 3 1.15 "Ivan-Chai". It requires game 1.15 and does not run on 1.13. The design, recipes, costs, research marks and AI values of 1.0 are unchanged, except where 1.15 added something the mod has to take in, mostly copper. Small adjustments that only follow vanilla 1.15's own renames and moves are not listed. Known issues are in `KNOWN_ISSUES.md`. The full changelog against vanilla 1.15 is on the [Paradox forum](https://forum.paradoxplaza.com/forum/threads/mod-no-free-upgrades-an-industrial-realism-overhaul.1947073/).


Testing and balance

* Mod 1.1 was neither measured nor tuned as thoroughly as mod 1.0. Mod 1.0 played 64 automated 1836–1936 campaigns with full telemetry (48 of 1.0 itself and 16 of its 0.99 pre-release; observer runs with no player) against 56 of vanilla. This was done after balance finalisation to ensure that the targets are met.
* Mod 1.1 carries that balance over to game 1.15 without retuning it. On 1.15 it was tested with one automated campaign beside one of vanilla 1.15.0 and several hours of manual play.
* The proper way would be to measure the mod on 1.15, rebalance it, and measure again to make sure the targets are met. That is planned for mod 1.2 and should take about a month; vanilla 1.15 will likely get a couple of hotfixes in the meantime.

Game 1.15

* Built on vanilla 1.15.0. The vanilla files the mod replaces are now 1.15's own copies with the mod's edits, so 1.15's map, AI strategies, companies, events and journal entries come through.
* The 1836 start is converted from vanilla 1.15's, and its crafts are topped up to vanilla 1.15's output.

Copper

* Five rungs now use copper, where vanilla 1.15's methods use it, at the same input value: Electric Sewing Machines (2.4 a level), Tier 2 Motor Industries (8.2), Tier 1 and Tier 2 Munition Plants (6 and 11.1), Tier 2 Electrics Industries (59).
* Secondary and automation methods use vanilla 1.15's copper, sized like the rest of their recipe.
* **Bronze artillery:** the Tier 0 and Tier 1 Artillery Foundry can switch to Bronze Cannons and Bronze Smoothbores without construction, at the input value of the iron method (12.8 copper and 19.2 hardwood a level at Tier 0, 24 and 24 at Tier 1).
* Dams: 6 tools, 3 engines and 4.5 copper per 300 electricity (1.0: 6 tools and 6 engines), at the same value at base prices.
* Trade: one unit of trade capacity moves 12 copper (£480 at base prices; vanilla 5).
* Electric Streetlights are as in 1.0, with no copper. Power Plants keep vanilla's recipes, now including copper, at 1,600 points.

Research

* 1.15's two new flat research bonuses are cut to a third: Russisch-Baltische Waggon-Fabrik (innovation cap +15 → +5) and The Social Revolution (+25 → +8.33).

AI

* In vanilla 1.15, some journal entries increase the AI's desire to build certain industries (The Five-Year Plan and others). These increases now apply to every rung of those industries except the crafts.
* The AI chooses its manufacturing-decree states without counting crafts.

Content

* Crafts are excluded from 1.15's new level counts: The Five-Year Plan's light-industry goal, the Tsar's Favorite's industry mission and the AI's decree states.
* 1.15's new companies, events, journal entries and modifiers that name a tiered industry cover all its rungs, as in 1.0.
* The Automated Bakery requires electricity, like every other method that consumes it.

Fixes

* Crafts can no longer satisfy an interest group's demand to expand Light Industries.
* The Socialism research entries were titled "socialism" in lowercase.
* Company bonuses now name a merged building by its tier span ("Tier 2-3. Textile Mills") instead of its first method.

Interface

* Research entries are in their own journal group, Tech Advancements and Inventions.
* The canals (Suez, Panama) and the dam surveys share another, Great Works.

Modding

* The mod replaces 163 vanilla files whole (146 in 1.0) and the folder common/history/buildings.
* Level counts that exclude crafts use the engine's own counters, not script loops.

Not yet in 1.1

* Buildings that run only on electricity can still be built without it (see the known issues).
* The balance has not been retuned for 1.15 (see Testing and balance above).


## 1.0.0 (for Victoria 3 1.13)

Every change below is against vanilla Victoria 3 1.13. Known issues are in `KNOWN_ISSUES.md`.


Features

* Production: a building for every technology step
   * Seventeen manufacturing industries no longer modernise by switching their main production method: Food Industries, Textile Mills, Furniture Manufacturies, Glassworks, Tooling Workshops, Paper Mills, Fertilizer Plants, Explosives Factory, Steel Mills, Motor Industries, Automotive Industries, Arms Industries, Artillery Foundry, Munition Plants, Synthetics Plants, Electrics Industries and Arts Academy.
   * Each of vanilla's main production methods in these industries is now its own building, a rung, with vanilla's name, staffing and icon: 56 rungs in 50 buildings. Up to four rungs per industry, on tiers anchored at 1836, 1875, 1905 and 1940; late industries start late.
   * Modernising now means constructing the newer plant. An older plant is never forbidden or penalised: it loses its market when the newer rungs' output pushes its price down relative to wages.
   * A rung one tier up makes 2.2 times the output for 1.64 times the input value and costs 1.9 times as much to build, so it earns more per worker and slightly more per construction point. Also, more modern tiers are able to stay profitable under lower output prices.
   * A tier-1 rung makes its vanilla method's output from inputs worth 20% more (Motor Industries: the same inputs) and costs the vanilla building's 600 or 800 points (Arts Academy 400). A tier-0 rung makes two thirds of that from two thirds of the inputs.
   * A technology that unlocked a main method now unlocks that method's rung. The Artillery Foundry is now unlocked by Artillery instead of Gunsmithing.
   * Every company with an industry can build all of its rungs except the craft, and its throughput bonuses reach them.
* Artisan crafts
   * The first rung of Food Industries, Textile Mills, Furniture Manufacturies, Glassworks, Tooling Workshops and Paper Mills is an artisan craft: Bakeries, Handsewn Clothes, Handcrafted Furniture, Forest Glass, Crude Tools and Pulp Pressing.
   * A craft level employs 500 workers (30% shopkeepers, 70% laborers), costs 6 construction points, makes 60% of its vanilla method's output per worker, has no economy of scale, and hires down to a productivity of 2.
   * Crafts have their own building group, Crafts, under Light Industry. Companies do not build crafts or form from them, and crafts carry no secondary production methods.
* Merged methods
   * Six steps that are a recipe change rather than a new kind of plant are a second main method of the building below them, switched without construction: vanilla's Baking Powder, Electric Sewing Machines, Paper Bleaching, Improved Fertilizers and Electric Arc Process, and the new Spray Finishing. Historically each of these was a retrofit of an existing plant costing roughly 5–20% of a new plant; a step that cost more than about 30% stays a separate building.
   * A building with two main methods is named by its tier span ("Tier 1-2. Paper Mills") and costs the geometric midpoint of the two rungs' costs.
* New technologies
   * Added Spray Finishing (furniture), Continuous Web Processing (paper) and Catalytic Synthesis (fertilizer), tech era 5, each unlocking the top rung of its industry, with new technology and production method icons.
* Secondary and automation methods
   * Each industry has its own copy of vanilla's secondary and automation methods, one recipe for all its rungs, sized on its tier-2 rung.
   * A building offers only the methods it can run beside its main method: none that would take a good or a job below zero, none judged incompatible (14 pairs).
   * An automation that is the same thing as a main method comes with it as the only choice: Mechanized Looms with Sewing Machines, Automatic Power Looms with Electric Sewing Machines, Assembly Lines with Mass Production.
* Electricity
   * Electric Streetlights in urban centres now burn 2 coal and produce 1 electricity, staffed by 250 engineers, instead of consuming 3 electricity.
   * Power Plants now cost 1,600 construction points (vanilla 400).
* Hydroelectric dams
   * Added 122 historical hydroelectric projects as four new buildings: Mountain Power Station and River Dam (300 electricity a level), Great Mountain Scheme and Great River Dam (600). Levels cost 4,800 to 9,000 points and need Electrical Generation, Steam Turbine or Arc Welding.
   * A dam is built only on its site, up to the site's levels, which are resource slots in its state region.
   * A site must be surveyed first, through a decision that costs bureaucracy for 12 to 36 months. A survey by the owner's family of countries opens the site to that family; one by an outside investor opens it to that investor only.
   * The owner, its overlords and holders of investment rights may build dams, through the government or private investors.
   * Eleven dams add arable land, end an irrigation penalty or grant a flood or drought trait.
* Research: technology follows industry
   * Base innovation and the innovation cap's base reduced from 50 to 25; the cap's literacy term from 150 to 25; universities produce a sixth of their vanilla innovation.
   * Added 113 research journal entries that grant research toward a technology: 34 for the rungs, 25 for production technologies outside the ladder, 6 for land units, 10 for ships, 11 for laws that spread from other countries and 27 for the country's condition (colonies, a civilizing mission, administration, cities, universities, financial districts, chemical industries).
   * An entry fills one stage every 36 months while its condition holds (land units: 12 months), and each stage grants half the technology's tech-era base cost, for up to 20 stages.
   * An industry entry's mark is 25,000 workers for a tier-1 rung's technology, 75,000 for tier 2 and 235,000 for tier 3 (half that for arms, artillery, munitions, explosives and synthetics), halved once a country outside Isolationism holds the technology.
   * Entries pause while literacy is under 25%, 35%, 45%, 55% or 65% for tech eras 1–5; land-unit and ship entries ignore literacy.
* Trade
   * One unit of trade capacity now moves more of compact or valuable goods: about £340, £480, £680 or £960 of goods at base prices by class, instead of £200–300. Bulk and perishable goods are unchanged.
   * The world-market monopoly markup now applies only above 99% of world exports. In vanilla it added 7–20% to the world price of almost every traded good.


AI

* The AI's desire to build a rung rises with its tier: 1,000 for tiers 0 and 1, 3,000 for tier 2, 5,000 for tier 3, 800 for a craft.
* Changed seven investment-AI construction defines so the AI spends a large investment pool more readily on costly buildings.
* The AI finishes a technology it has nearly paid for: +10,000 research weight at 99% of its cost.
* The AI schools its people: every administrative strategy scores the Education institution at +100, and school laws get +500 enactment weight while a country has none.
* The AI no longer subsidises Tooling Workshops and Explosives Factory buildings.
* The AI always subsidises dams, surveys dam sites by itself (at most one new survey every 30 days) and builds them eagerly.


Balance

* Reduced four flat research bonuses to a third: Philips, Advanced Research III, Geographic Study Undertaken and Investing in the Future (Cuba).
* Vulcanization moved from tech era 3 to 4.
* Conveyors is now a prerequisite of Compression Ignition.
* Removed the electricity bonus from Niagara Falls, Krka Falls, Angara River, Trondhjemsfjorden and Hardangerfjorden; the dams replace them.
* Middle Egypt and Upper Egypt start with Basin Irrigation (−10% agriculture) and Blue Nile with Rain-fed Plain (−20%); the Nile dams end them, except in Upper Egypt.
* Efficient Canning Practices (Food Standardization 3) makes 85 groceries instead of 70.


Content

* The 1836 start is vanilla's map with each factory on the rung its method belongs to. Craft factories become ten craft levels per vanilla level and are topped up per country to vanilla's output; their workers start as shopkeepers and laborers instead of untyped pops.
* Starting technologies are vanilla's.
* 159 companies now list every rung of their industries except the craft, and their bonuses, formation requirements and AI targets follow.
* Vanilla events, journal entries, decisions, laws, buttons and modifiers that name a tiered industry now count its rungs (63 vanilla files). Among the visible changes: the art journal entries complete on one academy of their tier instead of a share of all academies, and Industry Banned demolishes every rung of a banned industry.


Interface

* Tiered buildings are named after their rung: "Tier 2. Glassworks (Crystal Glass)", "Tier 0 craft. Paper Mills (Pulp Pressing)". The number is the rung's tier, not the tech tree's era.
* Every main production method group is titled "Base".
* Research entries share one style: requirements read "<what>: <mark> (now <figure>)", and the progress bar's tooltip lists every condition.
* Dam decisions state their requirements as sentences, and each dam site has a state trait describing it.
* Tiered buildings and methods use vanilla's translations; texts the mod adds are in English.


Performance

* Dams are capped by resource slots and research entries are placed by script, which keeps the mod's cost per game tick low.
* Over sixteen campaigns alternated with sixteen vanilla ones, a century with the mod took about as long to play as vanilla (×1.01).


Modding

* The mod replaces 146 vanilla files whole and the folder common/history/buildings; the list is in the repository's README.
* The vanilla building keys of the 17 industries belong to their first rungs; vanilla's methods of these buildings stay defined but unused.
* Added scripted triggers, effects and modifier types for testing and boosting an industry across its rungs.
* The monopoly threshold is set through NEconomy.WORLD_MARKET_MONOPOLY_THRESHOLD.
* The mod never unlocks DLC content and was tested with every DLC disabled.
* The mod is built by a generator from a configuration file; its source, tools and design record are public and dedicated to the public domain (CC0 1.0).
