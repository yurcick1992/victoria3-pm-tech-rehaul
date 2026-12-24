# Changelog

Changelogs prior to Database Entry Modes are omitted.

## Version 6.0

Updated to support 1.12.1 base game.

Fixed incorrect usages of the trigger is_initiator when checking diplomatic play support.

Reduced revolution aversion slightly to bring it in line with vanilla.

Tweaked political strategy weights to factor in "Legitimacy from including the Head of State In Government".

Undid changes to the pre-condition for Preserve Mandate of Heaven strategy. 1.12 reduced the weight for the strategy when the Fragile Unity bar is low, which largely serves the same purpose.

Undid changes to getting off Traditionalism and Serfdom. These changes were originally made when the vanilla movement triggers were bugged. The bug in question had been fixed. With the modernization movement broadened in 1.12, I am willing to give it another chance. (Honestly I'm just tired of keeping these up to date every time a new JE that cares about them gets added.)

Undid changes to Brazil's abolition of slavery.

Undid changes to subject payments since subjects now go bankrupt less often.

## Version 7.0

Updated to support 1.13.0 base game.

Undid a number of changes to military until I could test the new systems properly.

Changed the construction multiplier from diplomatic pacts to only affect the income portion of the calculation. This means investment pool would be unaffected.

## Version 7.1

Updated to support 1.13.8 base game.

Made Paraguay want to build up 20 barracks according to their journal entry. Though the AI is unlikely to actually pursue this.

Merchant navy law now reduces wanted navy size by 50%. This replaces the effect from country rank.

Removed man-o-war and ironclads from wanted goods list. 1.13 effectively removed them from the game.

Updated a number of checks for laws and institutions to be more appropriate. This encourages Japan to stay with Terakoya while bureaucracy is a concern.

Lowered the subsidies for ports from must-have to wants-to-have. After 1.13, convoys are no longer needed for market connection.

Lowered the score multiplier for PM change that would reduce a shortage from 10 to 5. This is specifically to prevent government admins from reverting to the paper-less PM. Doing so would cause bureaucracy shortages that trigger more government admins to be built.

Lowered AI's desire for white peace from 2 to 1 per week. This reverts it to 1.12 level.

## Version 7.2

Disabled AI election rigging. The vanilla behavior is to rig elections randomly, which lowers legitimacy for no reason.

Stopped AI from cosntructing troopships. AI is not programmed to treat them differently from a regular cruiser, and will use them in combat or raiding fleets.

Stopped AI from constructing ships that require aeroplanes when aeroplanes don't exist in the market.

AI will no longer demand investment rights from countries that are subjects. The treaty would break if the country does not have diplomatic autonomy. Also fixed incorrect triggers that intended to check the defender, but actually checked the attacker instead.

Military size from population and rank now acts as a lower bound, rather than adding to the income factor. The maximum military size from population is capped at 9/4.5 per state. This limits the military size of high population density countries that struggles with tax capacity.

Increased the military size scaling with income by about 20% to compensate the aforementioned change.

Great powers and major powers navy scaling with coastal population now has a minimum of 25%/10%. This is to ensure that Austria maintains a naval presence.

Reduced how much merchant navy reduces wanted navy size from 50% to 34%.

Removed construction scaling with gold reserves. This was originally added in a verison where AI tended to underbuild construction sectors. That no longer seems to be a problem now.

Increased the max regressivenss of various political strategies to 50.

Increased the max regressivenss of nationalist political strategy to 100.

## Version 7.3

Updated to support 1.13.9 base game.

Made the amount of wanted supply ships increase with technology because later game units consume more supply. It starts with 15 times the wanted navy size (vanilla is 20) and increases to 80.

Made AI very reluctant to exceed their supply ship capacity when giving orders.

Made AI no longer build monitors and coastal defense ships. AI cannot utilize them properly.

Lowered the threshold for AI to put utility mods on ship templates.

Increased the amount of wanted navy for great powers and major powers that have a low ratio of coastal population.

Made AI prefer building government administration in states with a high ratio of tax capacity usage to tax capacity generated. Previously all states with a deficit received equal score. The new calculation is better at anticipating new PMs and population growth.

Lowered the desired institution spending multiplier from 0.007 to 0.004.

Removed regime change wargoal score from leftist economic laws because the wargoal does not change economic laws.

Tweaked PM weights so that AI can produce aeroplanes and tanks.

Tweaked a number of goods stances.

Undid the change to domestic construction bias. AI now incorporates states so it became less necessary.

## Version 7.4

Default strategy now modifies the original file instead of using INJECT. This is because certain fields in the default strategy, specifically `subsidies` and `fleet_compositions` are not INJECTable.

Tweaked wanted military sizes from population to be capped lower but once again additive to the income factor.

Set wanted marine size to 0. There is currently a bug where embarked marines can block AI from constructing military buildings.

Russia's score for liberating Bulgaria now only applies during the Great Eastern Crisis.

Reduced the number of fleets that AI would create, especially the additional fleets triggered by navy model laws. This means countries with smaller navy will concentrate them in fewer fleets instead of many tiny ones.

Increased the chance for the conservative political strategy to pass laws when an insurrection is brewing.

Removed the regressiveness change to the egalitarian strategy. The change was originally made because Vanguardists are pro-Technocracy. They can still go the Single-Party State route.

For the special political strategies that modernizes aggressively, increased the revolution aversion so they don't instantly run into civil wars or coups.

For the Meiji Restoration political strategy, the max regressiveness is increased to 50 so that it can pass Closed Borders if necessary.

The Meiji Restoration political strategy is now eligible as soon as the emporor is restored. This is important because AI strategies are rerolled upon ruler change, at which point the modernization JE is not active yet.

The Meiji Restoration political strategy now uses a different mechanism to keep armed forces out of the government for the Retire the Samurai JE.

Limited the Meiji Restoration political strategy to Emperor Meiji. Under Oligarchy, the strategy causes legitimacy problems for other emperors due to their interest groups.

Japan will no longer click the Petition for Imperial Restoration button before completing imperial marriage while pursuing Kobu Gattai.

Japan will no longer click the Revise Reform Strategy button after Kobu Gattai becomes impossible due to failing The Imperial Marriage.

Japan will no longer revert to Bakufu while having the Honorable Restoration JE.

Increased the negative score for trade privilege from The Imperial Marriage so that Japan can break the Dejima trade.

Slightly reduced the AI weight for including wanted IGs in the government so that legitimacy is not tanked badly.

Raised the income-to-expenses ratio required for higher priority AI spendings. Recently the priority for universities has been raised to 'should-have', which overburdened this spending category in my opinion.

Increased AI value for consumption taxes from 10 to 150 per 1% income. This balances out the recently increased valuation for decrees.

Increased the wanted army formation size to 125 so that naval invasions can use bigger armies without activating conscription.

Added AI value for battle occupation so that the recon line of mobilization options will be picked.

Slightly increased AI value for morale recovery and formation movement speed.

Added an AI value for naval foritification invasion defense so AI would upgrade the naval fortification PMs.

Added AI weight for Commercialized Agriculture as an alternative way to get out of Serfdom.

Fixed a mistake in AI weight for Peasant Proprietorship that referenced movement support for Commercialized Agriculture instead.

Lowered the threshold for how much bureaucracy spending is considered too much when passing institution laws.

## Version 7.5

The max active region stances now no longer counts strategic regions in which the country has an incorporated state. This frees up Russia to do things in both Europe and Asia.

The max active region stances now scales with naval power projection, instead of the number of ships.

The max active region stances is no longer capped at 10.

Added 50 score for adjacent strategic regions to enable more natural expansions into neighbors.

Fixed a bug that made every country wants an interest in the Balkans. The trigger should only target Russia.

Removed the 1.5 times multiplier to antagonize score from belonging to different power blocs. This made great powers too reluctant to reconcile once each creates their own power blocs.

Removed the changes to infamy limit that are below 50.

Removed rural folks from anti-interest groups in political strategies. For countries with Universal Suffrage, refusing to include rural folks in the government can cause low legitimacy.

## Version 8.0

Updated to support 1.15.0 base game.

Undid some navy related changes that were incorporated / adjusted in 1.14.

Added a step to smooth out the wanted supply ship progression with technology.

Made AI deactivate First Aid mobilization options after researching Field Hospitals and at peace. Because the options are mutually exclusive, one must be turned off before the other can be activated.

Massively reduced the building score for universities while a country's innovation is below the innovation cap. For some reason, universities is considered "critical" under said circumstances, which led to it receiving a 5x score multiplier. Lowering the score lessens the issue but does not fully solve it.

Lowered max progressiveness of the nationalist political strategy back to 50.

Qing will try to abolish Monarchy when Fragile Unity drops to 3 or below. When they have the nationalist strategy, the progressiveness is raised to 100.

Liberal political strategy no longer factors in egalitarian ideologies like State Socialists. Egalitarian political strategy now captures said ideologies, but exclude the revolutionary socialists.

Meiji Restoration political strategy now also favors Petite Bourgeoisie IG.

Meiji Restoration political strategy's max progressiveness is slightly lowered from 100 to 75.

The USA state value for Oregon is now activated by The Oregon Border Dispute JE. Previously it was only activated by a failed treaty, which meant the USA was uninterested in conquering it, if Britain kept the relation low enough that the treaty could not be offered.

## Version 8.1

Updated to support 1.15.3 base game.

Countries now gain up to 200 support for secessions of their own culture, scaling with fervor.

Raised the baseline maneuvers limit during a diplomatic play from 35% to 50%.

Lowered the navy size threshold at which a country would value a strait from 100 to 50.

Countries along the Baltics, Black Sea, and Gulf of Persia now values their respective strait much more.

Replaced AI state value trigger for border states with a simpler one. This was showing up as the top item in script profiler.

For subject value, replaced the state value part with a simplified version. For one, state value for non-adjacent states is too low. It's also better for performance.

Changed subject value for Great Game to include every country in the region. Lowered the score from 50 to 25. Moved the score from make subject to subject value, so that it applies to transfer subjects as well.

Great Game involved countries now subjugate Persia and Korea according to the JEs, instead of conquering them piecemeal.

Minor powers can now have regional objectives in any regions they hold territory, not just the capital region. This makes South America more volatile.

Changed conquer regional stance to only gain bonus score from Expand Core Territory diplomatic strategy if the region is adjacent. Otherwise AI would try to conquer the whole world.

The Acquire a State regional objective now picks the most wanted states to conquer.

Fixed various befriend triggers that had the actor and target backwards. The conditions are also relaxed from requiring cordial relation to above poor.

USA now tries to befriend Britain for Oregon, instead of Canada.

Reduced AI's ideological opinion's effect on attitudes. It now maxes out at -25/50. This means countries are less sensitive to ideological differences when deciding whether to reconcile.

Undid some tweaks to infamy limit. The undesirable infamy level is capped at 50. The unacceptable infamy level is no longer capped, but cannot exceed 100.

Economic Imperialism diplomatic strategy now adds region score to regions containing unrecognized countries. Score for domineering attitude no longer requires adjacency. This encourages countries without colonies to expand overseas.

Increased marine formation size to scale with marine capacity.

Increased the amount of wanted supply ship in early game.

Stopped AI from building troopships. Shifted the weight to screening ships (cruisers).

Tweaked progressiveness and regressiveness according to the 1.15 changes to communism.

Japan is encouraged to pass laws necessary for abolishing the Edo system after the restoration.

Japan will no longer pass Bakufu once the emperor is restored.

Raised the radicalism threshold that a traditionalist ruled Japan would act to address Sonno Joi movement from 25% to 50%.

Countries that have a claim on adjacent decentralized countries are encouraged to pass Frontier Colonization.

Increased the mobilization options expense ratio from 1.0 to 2.0.

Lowered the minimum front importance from 50 to 25. Increased the importance of allied HQ from 0.25 to 0.5. This makes Britain more willing to send troops overseas to help allies and its colonies.

Increased score for transporting troops with a fleet that carries marine from 0.1 to 0.9. AI's carrying capacity is concentrated in 2 fleets. Sometimes you have to use those for transportation.

Lowered the importance of defending coastal regions from 0.5/3.0 to 0.33/1.33. This stops AI from having too much garrison for coastal HQs. It also stops AI from pulling too many defenders for a naval invasion, leaving other fronts underdefended.

Increased the maximum army formation size to 200. This enables naval invasions with bigger formations.

Tweaked weights related to labor saving PMs.

In the case of an Indian civil war, Britain is far less likely to give up without a fight.
