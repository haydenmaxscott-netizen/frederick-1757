# Sources

Every figure in the game is marked here as **sourced**, **estimated** or **invented**. Where sources disagree, the choice is explained.

How far each source was checked:
- **Read**: the page or data itself was opened.
- **Summary**: seen only in a search summary. To be checked against the page before it matters to play.

## Read
| What | Source |
|---|---|
| Frederick's movements, most dates | Thomas Carlyle, *History of Friedrich II of Prussia*, Book XVIII (Project Gutenberg 2118, [copy on GitHub](https://github.com/GITenberg/History-of-Friedrich-II-of-Prussia---Volume-18_2118)) |
| Shape of the land | Terrain Tiles, "terrarium" elevation, [AWS open data](https://registry.opendata.aws/terrain-tiles/), originally by Mapzen from SRTM, EU-DEM and others |
| Rivers, lakes, coasts, outline of Bohemia and Moravia | [Natural Earth](https://www.naturalearthdata.com/), public domain |

## Summary only
| What | Source |
|---|---|
| Pirna 26 July; Kerspleben and Buttstädt, 17 September to 3 October | [Kronoskaf, Seven Years War Project](https://www.kronoskaf.com/syw/) |
| Column strengths in April | [Obscure Battles, Prague 1757](http://obscurebattles.blogspot.com/2024/03/prague-1757.html) |

## Stage 1 figures
| Figure | Value | Status |
|---|---|---|
| Army at Dresden, 18 April | 60,000 | Sourced: Carlyle, the King's column *including* Moritz of Dessau. Obscure Battles gives 39,600 + 19,300 = 58,900 |
| Start on 18 April | | Sourced as the day Schwerin's column moved. The King himself marched on the 20th. His headquarters was at Lockwitz, just outside Dresden |
| Steady march | 20 km a day, rest days included | Estimated, from Dresden to Erfurt in about 13 days |
| Forced march | 32 km a day | Estimated, tuned until Frederick's dated marches could be repeated |
| Hills, passes, autumn and winter slowing | see `RULE` in `js/rules/campaign.js` and the constants in `js/rules/map.js` | Estimated |
| Tiredness, men falling out, how many return | see `RULE` | Invented, to make a forced march a real choice |
| Season changes, 10 October and 25 November | | Estimated |
| Itinerary days marked `E` in `js/data/history.js` | | Estimated between dated stops |

**Check:** `tests/marching.test.js` marches the player's army through Frederick's whole year. It is never more than two days late.
A caution: he often marched with far fewer men (13,000 in November), and small armies move faster. The game does not model that yet.

## The map
| Item | Status |
|---|---|
| Town positions | Sourced from general knowledge of the modern towns, two decimals; not checked one by one against a gazetteer |
| Province borders | Estimated. Grown by computer along ridges and rivers from real towns. Bohemia and Moravia follow the modern Czech border, which is close to the old one, with Glatz outside it. **Not** traced from a 1757 map |
| Grouping into 26 provinces | Invented for play. "Circle" (*Kreis*) was a real unit in Bohemia and Saxony, but our outlines are not the real Circles |
| Roads | Estimated. The towns joined are a judgement; the course is the easiest way over the real ground, not a surveyed road |
| Woods | Invented, though thicker on high ground |
| Who held what in April 1757; rulers; faith; people | General knowledge, not yet checked at source. Must be checked before stage 4 uses it |
| Fortresses | General knowledge, partly supported by Kronoskaf summaries. Königgrätz is not one: its modern works came later |

## Known disagreements
- **Klosterzeven:** 8 or 10 September 1757.
- **Russian army:** 55,000 to 75,000.
- **Leuthen:** Prussia 33,000 (used in the prototype) or 36,000; Austria 65,000 in modern accounts, 80,000 in Carlyle.
- **Schwerin's column in April:** 34,300 or 44,000.

## The June episode (`june.html`)
| Item | Status |
|---|---|
| The siege of Prague; Browne dying inside; Bevern watching Daun; Kolin on 18 June; Frederick leaving with 10,000 and Moritz following with 4,000; about 34,000 engaged and 13,773 lost | Sourced: Carlyle, read. Browne's wound and death, and Keith at the siege, are general knowledge |
| Every letter, the miller, the grenadier, the forged reports | **Invented** |
| Daun's strength of 34,000, 44,000 or 54,000 | Invented as a range. Accounts of the real battle commonly give 44,000 to 54,000 (general knowledge, to be checked) |
| Taking 20,000 or 30,000 men from the siege | Invented choices |
| Daun's opinion of Frederick, the battle odds, losses | Invented, balanced by `tests/june.test.js` |
| The drawing of the field | A diagram, not a survey. Daun on the hills south of the road, facing north, is right |

## Fonts
Spectral and UnifrakturMaguntia, SIL Open Font License; licences are in `assets/fonts/`.
