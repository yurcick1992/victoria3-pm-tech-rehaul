# No Free Upgrades: An industrial realism overhaul — known issues

Issues a player may notice in the current release, version 1.1.3 for Victoria 3 1.15.3. Each line goes when a release fixes it; the fix is
then in `CHANGELOG.md`.

*Like the 1.1.3 changelogs, this list is AI-generated. Claude wrote it from the mod's repository and test records.*

Mechanical

* Four buildings run only on electricity: Tier 3 Explosives Factory, Tier 2 Motor Industries, Tier 3 Automotive Industries and Tier 3 Arts Academy. They can be built in a state that produces no electricity, and they cannot run there. Before building one, make sure the state has a power plant, a dam or electric streetlights. A build condition is planned for a later version.
* The research journal entries share one group, "Tech Advancements and Inventions". The journal shows it above the other blocks, and it cannot be collapsed. Over a campaign it fills with possible and completed entries, so reaching the blocks below it takes a long scroll.
* A research journal entry (other than the military and naval ones) appears only once the country's literacy reaches the line for its technology's era: 25% for era 1, 35% for era 2, 45% for era 3, 55% for era 4 and 65% for era 5. Below that the entry is simply missing, with nothing saying why; an entry already open pauses, and its progress bar gives the line.

Balance

* Capital piles up unspent in the leading industrial economies. The mod means capital to stay scarce, so that the money finds use in costly modern plants rather than piling up. In each of mod 1.1.3's three test campaigns one leading economy held an unspent investment pool above its yearly GDP on average over 1927–1936, with almost no unemployed or peasants left: the USA once (1.5 times its GDP), Britain twice (1.4 and 1.5 times). For reference, Britain did the same in one of vanilla 1.15.3's two campaigns (1.4 times). In the mod the USA, and in some campaigns France and Germany, also end with pools near or above their yearly GDP; vanilla 1.15.3's USA and Germany end under a third.
* Depeasantation is too easy in the leading industrial economies. The mod aims to make leaving subsistence farming and unemployment harder than in an unmodded game, because every modern job needs capital to build. In mod 1.1.3's tests the world as a whole still had about 33% of its workforce unemployed or peasants in the 1930s (for reference, vanilla 1.15.3: 28–32%). But in two of the three campaigns the USA ended with about 1% and Britain with 1–3% (vanilla 1.15.3's USA: about 1%).
* The world economy ends larger than intended. The mod aims for a world GDP slightly below an unmodded game's, because modernising costs capital. In mod 1.1.3's tests world GDP ended the 1930s at £5.8–7.5bn (for reference, vanilla 1.15.3's two campaigns: £5.1bn and £5.9bn), about 1.1 times vanilla's.
* Shipyards and supply ships are fewer than in vanilla. Mod 1.1.3 makes the AI keener to build shipyards and to switch ports to steam, and in its tests the world's staffed shipyards, steam ports and supply ships ended at 0.86–0.94 of vanilla 1.15.3's. Britain built about half of vanilla's shipyards and supply ships (about 21,000 supply ships in 1935 against 41,000), but never ran short; the USA had about two thirds of vanilla's supply ships.
* Old plants are not pushed out as strongly as intended. The design retires an old plant when newer plants' output pushes its prices down relative to wages. In mod 1.1.3's tests industrial goods fell to 0.76 of their 1900 price by 1935 (for reference, vanilla 1.15.3: 0.94), yet an industry two tiers behind a better plant in its own market still kept 103% of its workers over ten years. In mod 1.1.1's tests only the heavy and war industries shrank in that position (to 71%; vanilla 1.15.1: 102%), and in the 1930s about an eighth of textile and furniture workers were still on plants two or more tiers behind the best in their market. Older textile and furniture plants stay profitable on their luxury clothes and luxury furniture lines long after newer tiers exist.
* Competition through trade is weak. Cheaper goods made in other markets hardly push a backward industry out: in mod 1.1.1's tests such an industry kept 116% of its workers over ten years (for reference, vanilla 1.15.1: 114%), and many markets have little or no trade capacity.
* Research is uneven between the trees. Over half of the research journal entries cover the production tree, so that tree runs ahead of its intended pace while the military tree falls far behind. In mod 1.1.1's tests no country held a single last-era military technology by 1936 in any of the ten campaigns. For reference, Britain ended with 164 technologies (vanilla 1.15.1: 168): 58 production (vanilla 52), 43 military (54) and 62 society (62).

How 1.1.3 was tested

* Mod 1.1.3 is mod 1.1.2 on Victoria 3 1.15.3, with a fix for shipyards and ports. It played three automated 1836–1936 campaigns (observer runs, no player) against two of vanilla 1.15.3. Figures marked "1.1.3" come from them.
* Mod 1.1.1 played fifteen automated 1836–1936 campaigns against fifteen of vanilla 1.15.1, alternating on one machine. Figures marked "1.1.1" come from the first ten, on Victoria 3 1.15.1.
* The balance is still mod 1.0's. Mod 1.0 was tuned on Victoria 3 1.13 and confirmed there over 64 automated campaigns against 56 of vanilla; mods 1.1 to 1.1.3 carry it over to game 1.15 without retuning. The retune for game 1.15 is planned for mod 1.2.
