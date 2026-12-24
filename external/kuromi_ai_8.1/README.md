# Kuromi's AI

## Overview

This is my personal mod to improve upon the base game AI's behavior. The goal is to make the AI more competent at interacting with the game's mechanics and narrative contents to create a more emergent sandbox. The mod focuses on the economy and politics, but also touches on diplomacy and military where I see fit.

In principle this mod does not make gameplay changes. Any parameter used by autonomous construction is unchanged. Law petition events check for `ai_will_do`, those are also off limits. The mod can be added / removed without breaking saves.

## Full change log

### Rework wanted construction

Fixed an issue where AI's calculation of wanted construction double counts the income from investment pool transfer.

Allow AI to spend more than 15% income on construction if they have excess income.

Changed the construction multiplier from diplomatic pacts to only affect the income portion of the calculation. This means investment pool would be unaffected.

Raised the cap of 200 construction from income that was introduced in 1.8 to 600.

Removed -25% wanted construction multiplier from Traditionalism.

Removed -25-50% wanted construction multiplier from having an economic strategy other than Industrialize or Expand Resource Industries.

Removed -90% wanted construction multiplier from having Preserve Mandate of Heaven as political strategy.

AI now wants 25% less construction before researching Steel-Frame Buildings.

AI now wants 28% less construction before researching Urban Planning.

Removed AI's construction scaling with population that was introduced in 1.8.

Removed increased wanted construction capacity granted by power rank and journal entries.

### Market and PM management

Lowered the base score for PMs to 350. This means score multipliers (such as labor saving) have a smaller impact on buildings at level 1.

Lowered the weight for value of goods produced from 0.25 to 0.05. This makes PM choices less dependent on economic strategy, removing variables from a fragile system.

Lowered the score multiplier for PM employment changes from 2.0 to 0.15.

Lowered the score multiplier for PM change that would reduce a shortage from 10 to 5. This is specifically to prevent government admins from reverting to the paper-less PM. Doing so would cause bureaucracy shortages that trigger more government admins to be built.

The evaluation multiplier for a PM that creates shortages is increased from 0.01 to 0.95. This is to make AI create demand for goods that doesn't yet exist on the market. If the switch is not successful or the shortage cannot be fulfilled, it can be switched back with relatively little harm.

For valuation of a PM that uses an expensive goods, the score penalty is raised to -0.75 for untradeable ones. Unlike the parameter for increasing output penalty, the price parameter is not triggered if the goods doesn't yet exist in the market. This means AI can still switch PM to create demand for a new goods, but is discouraged from exacerbating an ongoing shortage.

Removed the stickiness when upgrading production methods. This is specifically to fix barracks PMs not getting upgraded, since the relative benefit is too small.

Reduced the stickiness when downgrading production methods from 0.75 to 0.95. Aeroplanes and tanks are considered downgrades.

Increased the valuation for military goods PM from 1.0 to 1.5 times its value. Aeroplanes and tanks are less profitable than automobiles and need the additional score to get produced. This score is set excessively high intentionally to allow aeroplanes to be produced when automobiles have a price of +50%.

Lowered the evaluation score for wanted goods from +0.5 to +0.25. This weight was causing high throughput industries (steel, engine) to receive too much weight. In testing, this change noticeably improves GDP, especially towards endgame and full employment, when the construction loop is less important.

Increased the evaluation score for wanted goods with a high price (+25%) from +0.75 to +2.0 per value of goods produced when determining government constructions. This is one of the few weights that only affect government construction and are scriptable via AI strategy.

Added a negative AI value for shopkeeper's share in a building. This means Public Traded is valued higher than Privately Owned.

Added an AI value for naval foritification invasion defense so AI would upgrade the naval fortification PMs.

(For entries below, "wants" means AI will prioritize introducing a goods to the market via a building or trade if it doesn't exist yet. It also gives a small bonus when evaluating building / PM candidates.)

Goods stances no longer care about population. This used to prevent micro states from employing their entire population in trade centers. With employment changes in 1.9, it is less important.

Made AI strategies that wants to export a type of goods only adopt that stance if the goods are not expensive in the market. This stops AI strategy that wants to export iron from overwritting the default strategy that wants to keep iron price low. Now it would only export iron after bringing the price down.

Made AI want small arms after researching Line Infantry (instead of Napoleonic Warfare).

Made AI want construction goods appropriate to their technology (minus fabric).

Removed man-o-wars and ironclads from wanted goods. They are deprecated since 1.13.

Tweaked the trigger for wanting wood, hardwood, iron, steel, engine to match the needs of naval technologies.

Made AI under Placate the Masses strategy disfavor opium only if Opium Crisis journal entry is active.

Made AI under Expand Resource Industries, Plantation Economy and Colonial Extraction want to export rubber. Technically rubber is not in the same building group as plantations, and are affected by different decrees. But geographically the two overlaps a lot.

AI under Agricultural Investments no longer wants to export liquor. Countries with Sunni, Shite or Ibadi religion no longer wants to export wine. Countries with Hindu religion no longer wants to export meat.

AI under Industrialize wants to export heavy industry products: Tools, fertilizer, explosives, steel, engines, automobiles, telephones, radios. The last 4 are enabled once these goods are invented.

### Economic strategies

Raised the income-to-expenses ratio required for higher priority AI spendings. Recently the priority for universities has been raised to 'should-have', which overburdened this spending category in my opinion.

Massively reduced the building score for universities while a country's innovation is below the innovation cap. For some reason, universities is considered "critical" under said circumstances, which led to it receiving a 5x score multiplier. Lowering the score lessens the issue but does not fully solve it.

Increased AI value for consumption taxes from 10 to 150 per 1% income. This balances out the recently increased valuation for decrees.

Removed negative building type weights in economic strategies. In vanilla, agricultural strategies multiply the weight of industrial buildings by 25-50%. This prevented AI from obtaining government goods such as paper.

Removed building weights in default strategy.

Dialed back the positive building weights in Agricultural Investments and Plantation Economy. The AI still prefers those buildings, just to a less extreme degree.

Increased building weight for whaling and logging for AI with Agricultural Investments. Like other buildings prioritized by this strategy, these provide jobs with a low infrastructure usage.

Plantation Economy strategy is no longer eligible under isolationism.

Industrialize strategy is no longer eligible under Industry Banned or Extraction Economy.

Refactored strategy weights to be primarily based on literacy. In vanilla, countries outside of Europe and North America are strongly inclined (weighted 30 to 10) to pursue agricultural strategies. Unrecognized countries are also strongly discouraged from pursuing industrialization. I find this to be unnecessary railroading. Literacy cap for industrializing is lowered to 50%.

Removed Placate the Masses' strategy's altered tax level and building weights.

Made AI unable to select Placate the Masses strategy unless they start with it.

### Politics

Decreased AI's stickiness when reforming governments to 1.0. AI only reforms the government every 4-5 years. The radicals it creates would be minimal.

Increased AI's score multiplier for including a favored IG from 1.0 to 2.5 scaling with clout. This makes AI more focused on achieving their political strategy rather than maintaining legitimacy when reforming governments.

Removed rural folks from anti-interest groups in political strategies. For countries with Universal Suffrage, refusing to include rural folks in the government can cause low legitimacy.

Increased max regressiveness of various political strategies to 50.

Increased change law chance of generic strategies. In vanilla, AI would have a higher chance for law changes when threatened by an insurrection. That additional chance is now added to the base chance. The conservative strategy gained additional change law chance when threatened by an insurrection.

Increased the revolution aversion of generic strategies to compensate for the more frequent law changes. The new number is calculated thus: 100 - ((100 - Original revolution aversion) * (Original change law chance / New change law chance) * 0.4). This should make AI tiptoe around civil wars more.

For the special political strategies that modernizes aggressively, increased the revolution aversion so they don't instantly run into civil wars or coups.

Lowered the minimum base success chance before AI would consider changing a law across the board to 10%.

Completely rewrote political strategy weights to be primarily based on IG clout rather than just the ruler's ideology. The IGs' clout is added to the weight if they have a matching type or leader ideology. The ruler's IG gets an additional weight based on "Legitimacy from including the Head of State In Government". All political strategies now start with -10 base weight to discourage choosing a strategy with little support.

(Law weights)

When Russia doesn't have Traditionalism, they will no longer try to pass Agrarianism due to a missing check.

Added an AI weight for abolishing Consumption-Based Taxation / Land-Based Taxation by 1000 once the ratio of peasants drop below 75%.

Added an AI weight for transitioning from Per-Capita Taxation to Proportional Taxation by 1000 once GDP per capita exceeds 1.5 pounds. Going the opposite way also has -1000 weight.

Added AI weight for Commercialized Agriculture as an alternative way to get out of Serfdom.

Fixed a mistake in AI weight for Peasant Proprietorship that referenced movement support for Commercialized Agriculture instead.

Countries that have a claim on adjacent decentralized countries are encouraged to pass Frontier Colonization.

Qing will try to abolish Monarchy when Fragile Unity drops to 3 or below. When they have the nationalist strategy, the progressiveness is raised to 100.

When bureaucracy cost is above 30% of normalized income, lowered AI weight by 1000 if a new law would introduce additional institutions.

Disabled AI election rigging. The vanilla behavior is to rig elections randomly, which lowers legitimacy for no reason.

### Diplomacy

Countries now gain up to 200 support for secessions of their own culture, scaling with fervor.

The max active region stances now no longer counts strategic regions in which the country has an incorporated state. This frees up Russia to do things in both Europe and Asia.

The max active region stances is no longer capped at 10.

Added 50 score for adjacent strategic regions to enable more natural expansions into neighbors.

Economic Imperialism diplomatic strategy now adds region score to regions containing unrecognized countries. Score for domineering attitude no longer requires adjacency. This encourages countries without colonies to expand overseas.

Minor powers can now have regional objectives in any regions they hold territory, not just the capital region. This makes South America more volatile.

Changed conquer regional stance to only gain bonus score from Expand Core Territory diplomatic strategy if the region is adjacent. Otherwise AI would try to conquer the whole world.

The Acquire a State regional objective now picks the most wanted states to conquer.

Removed the 1.5 times multiplier to antagonize score from belonging to different power blocs. This made great powers too reluctant to reconcile once each creates their own power blocs.

Reduced AI's ideological opinion's effect on attitudes. It now maxes out at -25/50. This means countries are less sensitive to ideological differences when deciding whether to reconcile.

Fixed various befriend triggers that had the actor and target backwards. The conditions are also relaxed from requiring cordial relation to above poor.

USA now tries to befriend Britain for Oregon, instead of Canada.

Raised the baseline maneuvers limit during a diplomatic play from 35% to 50%.

Removed regime change wargoal score towards a rival's subject because it makes little sense.

Russia's score for liberating Bulgaria now only applies during the Great Eastern Crisis.

Changed subject value for Great Game to include every country in the region. Lowered the score from 50 to 25. Moved the score from make subject to subject value, so that it applies to transfer subjects as well.

Great Game involved countries now subjugate Persia and Korea according to the JEs, instead of conquering them piecemeal.

AI will no longer demand investment rights from countries that are subjects. The treaty would break if the country does not have diplomatic autonomy. Also fixed incorrect triggers that intended to check the defender, but actually checked the attacker instead.

AI's undesirable infamy level, which grows with Nationalism / Pan-Nationalism, is capped at 50.

Made AI only willing to start knowledge sharing if the subject is a direct subject with more than 40% of the overlord's population.

### State value

Lowered the navy size threshold at which a great power would value a strait from 100 to 50.

Countries along the Baltics, Black Sea, and Gulf of Persia now values their respective strait much more.

Replaced AI state value trigger for border states with a simpler one. This was showing up as the top item in script profiler.

For subject value, replaced the state value part with a simplified version. For one, state value for non-adjacent states is too low. It's also better for performance.

The USA state value for Oregon is now activated by The Oregon Border Dispute JE. Previously it was only activated by a failed treaty, which meant the USA was uninterested in conquering it if Britain kept the relation low enough that the treaty could not be offered.

### Technology

Increased weight for pre-requisite technologies for Railways. Railways already had increased weight in vanilla. But Railways remains invisible to AI until its pre-requisites are researched.

Increased weight for Steam Turbine. The Coal-Fire Plant PM almost doubles AI score for building power plants, which is important for era 4.

### Military

The maximum military size from population and rank is capped at 4/2 per state owned. This limits the military size of high population density countries that struggles with tax capacity.

Great powers and major powers navy scaling with coastal population now has a minimum of 50%/20%. This is to ensure that Germany and Austria maintains a naval presence.

Fixed a bug that causes landlocked countries to not scale army size with income.

Made the income factor in wanted army / navy size calculation account for current tax rate. This is to prevent a feedback loop between tax changes and military sizes.

Being on the British Isles no longer shifts the balance from army to navy. Britain is already heavily weighted towards navy due to its long coasts. They do not need even more navy.

Made Paraguay want to build up 20 barracks according to their journal entry. Though the AI is unlikely to actually pursue this.

Changed wanted navy size modifier trigger from pursuing an isolationist strategy to having a variant of the isolationism law. The value is changed from -25% to -50%.

Removed -75% navy size multiplier from from having Preserve Mandate of Heaven as political strategy.

Low country rank and recognition no longer affects wanted navy size. Navy is a large contributing factor to a country's prestige. Tying navy size to country rank could create a feedback loop.

Merchant navy law now reduces wanted navy size by 34%. This is intended to represent countries with little oversea ambitions, and replaces the effects from country rank.

Stopped AI from building troopships. Shifted the weight to screening ships (cruisers).

Increased marine formation size to scale with marine capacity.

Lowered the threshold for AI to put utility mods on ship templates.

Made the amount of wanted supply ships increase with technology because later game units consume more supply. It starts with 40x the wanted navy size (vanilla is 20x) and increases to 80x.

Made AI very reluctant to exceed their supply ship capacity when giving orders.

Lowered the minimum front importance from 50 to 25. Increased the importance of allied HQ from 0.25 to 0.5. This makes Britain more willing to send troops overseas to help allies and its colonies.

Increased score for transporting troops with a fleet that carries marine from 0.1 to 0.9. AI's carrying capacity is concentrated in 2 fleets. Sometimes you have to use those for transportation.

Lowered the importance of defending coastal regions from 0.5/3.0 to 0.33/1.33. This stops AI from having too much garrison for coastal HQs. It also stops AI from pulling too many defenders for a naval invasion, leaving other fronts underdefended.

Increased the maximum army formation size to 200. This enables naval invasions with bigger formations.

Increased the mobilization options expense ratio from 1.0 to 2.0.

Increased AI value for flat unit offense and defense from 100 to 200. This makes the AI more willing to activate mobilization options in the support equipment group.

Decreased AI value for unit morale recovery from 5000 to 3000. This makes the AI less willing to activate mobilization options in the supplements group.

Increased AI value for kill rate and recovery rate from 5000 to 10000. This makes the AI more willing to activate mobilization options in the medical support group.

Made AI deactivate First Aid mobilization options after researching Field Hospitals and at peace. Because the options are mutually exclusive, one must be turned off before the other can be activated.

Decreased AI value for military formation movement speed from 10000 to 3000. This makes the AI less willing to activate mobilization options in the transportation group.

Added AI value for battle occupation so that the recon line of mobilization options will be picked.

### Country-specific content

#### Japan

Meiji Restoration political strategy now also favors Petite Bourgeoisie IG.

The Meiji Restoration political strategy is now eligible as soon as the emporor is restored, instead of waiting for the modernization JE. This is important because AI strategies are rerolled upon ruler change, at which point the modernization JE is not active yet.

The Meiji Restoration political strategy now uses a different mechanism to keep armed forces out of the government for the Retire the Samurai JE.

Limited the Meiji Restoration political strategy to Emperor Meiji. Under Oligarchy, the strategy causes legitimacy problems for other emperors if they were to alienate their own interest groups.

Japan will no longer click the Petition for Imperial Restoration button before completing imperial marriage while pursuing Kobu Gattai.

Japan will no longer click the Revise Reform Strategy button after Kobu Gattai becomes impossible due to failing The Imperial Marriage.

Japan will no longer revert to Bakufu while having the Honorable Restoration JE or after restoring the emperor.

Japan is encouraged to pass laws necessary for abolishing the Edo system after the restoration.

Increased the negative score for trade privilege from The Imperial Marriage so that Japan can break the Dejima trade.

### Other changes

Increased AI's desired innovation generation threshold to 2.0 times the innovation cap.

Increased AI's excessive innovation generation threshold to 2.5 times the innovation cap.

Lowered AI's institution spending from 0.015 + 0.005 per institution, to 0.001 + 0.004 per institution. The goal of lowering base weight is to encourage AI to invest in new institutions as they are unlocked, as opposed to spending all the budget on the first institution leaving nothing for the latecomers.

Lowered AI's threshold for downgrading institutions from 2.0 to 1.2.

Changed AI weight for construction sectors in states with at least 250k population to only apply to states with iron potential.

Lowered base AI weight for placing government administration.

Added AI weight for placing government administration in states with less than +5 tax capacity.

Added even more AI weight for placing government administration in states scaling with the ratio of tax capacity usage to tax capacity generated.

Changed AI evaluation for lacking qualificaiton for government buildings from -90% to -40% to stop Japan from building government admins in Hokkaido.

Set AI weight for power bloc statue to 0 if monument effects are not enabled in the game rule. AI will build them regardless, but not spammed everywhere.

In the case of an Indian civil war, Britain is far less likely to give up without a fight.
