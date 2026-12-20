/**
 * Valuable Pokémon cards from any era, checked daily for the news page's all-time top 20
 * (TCGdex card ids: <set id>-<card number>). Ids TCGdex doesn't know are skipped.
 * The weekly news task may add cards here when a new card breaks into the top tier.
 */
export const CARD_WATCHLIST: string[] = [
  // Base and Neo
  "base1-4", "base1-2", "base1-15", "neo4-107", "neo4-113", "neo4-108", "neo1-9",
  // e-Card
  "ecard2-149", "ecard2-H11", "ecard3-146", "ecard3-149", "ecard3-H30", "ecard3-H17",
  // EX era Gold Stars and ex
  "ex6-108", "ex6-105", "ex7-107", "ex7-108", "ex7-109", "ex8-107", "ex10-105", "ex10-100",
  "ex13-103", "ex13-104", "ex15-100", "ex15-101", "ex16-100", "ex16-101",
  // Later vintage
  "col1-SL4", "dp6-148", "xy6-105", "xy6-104", "xy12-108",
  // Sun & Moon
  "sm9-165", "sm9-170", "sm9-161", "sm12-245", "sm115-SV49", "sm11-222", "sm10-199",
  // Sword & Shield
  "swsh7-215", "swsh7-218", "swsh7-203", "swsh7-205", "swsh8-271", "swsh9-TG30", "swsh11-TG30",
  "swsh12pt5-GG70", "swsh10-179",
  // Scarlet & Violet
  "sv03.5-199", "sv03.5-205", "sv08.5-161", "sv08.5-156", "sv08-238", "sv04.5-234", "sv06-214",
  // Mega Evolution
  "me02.5-284", "me02.5-290", "me01-180", "me01-178", "me02-125",
  "30th-159", "30th-160", "30th-161",
];
