# No Free Upgrades: An industrial realism overhaul — known issues

Issues a player may notice in the current release, version 1.2.0 for Victoria 3 1.15.3. Each line goes when a release fixes it; the fix is
then in `CHANGELOG.md`.

*Like the 1.2.0 changelogs, this list is AI-generated. Claude wrote it from the mod's repository and test records.*

Mechanical

* Four buildings run only on electricity: Tier 3 Explosives Factory, Tier 2 Motor Industries, Tier 3 Automotive Industries and Tier 3 Arts Academy. They can be built in a state that produces no electricity, and they cannot run there. Before building one, make sure the state has a power plant, a dam or electric streetlights. A build condition is planned for a later version.
* A company mandate chosen by the player covers only one tier of an industry. For factories this matters little, since the latest tier is always the best. For mines, fishing, whaling and oil it matters more, since older tiers stay useful beside newer ones.

Balance

* Depeasantation is still too easy in the USA. The mod aims to keep about 15% of its workforce unemployed or peasants in the 1930s; in mod 1.2.0's tests 2% were left (for reference, vanilla 1.15.3: 2%). The world as a whole is near its aim of 50%, at 48% (vanilla: 37%).
* Old plants are not pushed out as strongly as intended. Industrial goods fell to 0.83 of their 1900 price by 1935, where the mod aims for 0.75 or less (for reference, vanilla 1.15.3: 0.94). An industry two tiers behind a better plant in its own market kept 119% of its workers over ten years (vanilla: 125%).
* Competition through trade is weak. Cheaper goods made in other markets hardly push a backward industry out: such an industry kept 122% of its workers over ten years (for reference, vanilla 1.15.3: 119%).
* Campaigns differ widely. World GDP ended between 0.67 and 1.33 times vanilla's average (0.98 in the middle), depending on which great powers take off.
* The AI builds a much smaller navy than it wants, likely because supply ships fill its shipyards. As a consequence, it keeps very obsolete warships and pays many idle sailors. No significant effect on naval performance or economy found; left as is.

How 1.2.0 was tested

* Mod 1.2.0 played ten automated 1836–1936 campaigns (observer runs, no player) on Victoria 3 1.15.3, against eight of vanilla. All figures come from them.
