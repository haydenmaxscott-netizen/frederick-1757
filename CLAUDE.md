# Frederick 1757

A browser strategy game. The player is Frederick the Great from 18 April to 31 December 1757, on a painted map of 26 provinces plus East Prussia.
He is the general, not the army: he chooses where to fight and makes the battle plan. **He never controls units.**
The question at the heart of it: he cannot face everyone, so whom does he fight, where, and what does he give up?

## Decisions already made
- **Plain JavaScript, no build step, no framework.** It must run by double-clicking `index.html`, so use classic `<script>` tags. ES modules and `fetch` fail from a plain file.
- **Rules apart from drawing.** `js/rules` and `js/data` never touch the screen and never call `Math.random`; a test enforces it. State is plain JSON. `js/view` reads the state and changes it only through the functions in `FRD.campaign`.
- **One main army.** From stage 2 Frederick may leave one or two detached corps, each with a single standing order such as "hold Silesia".
- **East Prussia is an inset.** That front runs itself; the player hears by letter.
- **Battles are not watched** in this version. A plan of 3 or 4 choices, a quick result, the factors that decided it, then a short account in flowery language.
- **Battles are not tied to real sites.** Rossbach, Leuthen and Kolin are places to lure an enemy to.
- **Rulers stay small:** five or six, two traits each. One unrest number per province.
- **The screen stays quiet.** One status line, one panel at a time. The last prototype was far too cluttered. Before adding anything to the screen, look for something to remove.
- **History must be honest.** Every figure goes in `SOURCES.md` as sourced, estimated or invented.

**Left out on purpose:** dynasties, marriages, equipping regiments, detailed economies, 3D, unit control in battle, other generals. Suggest additions; do not build them unasked.

## Under test: war by letter (December 2026)
The owner found stage 1 too close to Master of Command. The proposed new heart is **letters and reputation**: the player never sees the enemy, judges reports that may be false, and shapes what the enemy commander believes of him.
`june.html` is a ten-minute test of that idea, separate from stage 1. **Do not build stage 2 until the owner has played it and chosen.** If it is chosen, straggler counts, forced marches and detailed supply go.
Rules for letters: every lie carries a clue the player can find, and the ending always reveals the truth.

## Stages: stop after each so the owner can play
1. Map and marching — **built**
2. Enemy armies, supply, scouting
3. Choosing ground, battle plans, results. If this is not fun, fix it before stage 4
4. Rulers, alliances, holding provinces

From stage 2, scripted campaigns must show that no strategy always wins (target: none above about 65%, at least three workable), and that following history is possible but not forced.

## Where things are
| Path | What |
|---|---|
| `js/data/places.js` | Provinces, towns, roads. Edit this, then bake |
| `js/data/geo.js`, `assets/*.webp` | **Baked. Do not edit by hand** |
| `js/data/history.js` | Where Frederick really was |
| `js/rules/map.js` | Projection, routes, which province a point is in |
| `js/rules/campaign.js` | Calendar, marching, one day at a time. Tuning numbers are in `RULE` |
| `js/view/` | The painted map and the interface |
| `tools/bake_map.py` | Makes the borders, road courses and three painted seasons from real terrain |
| `june.html`, `css/june.css`, `js/june/` | The June 1757 episode: `rules.js` has rules and words, `desk.js` draws |
| `prototype/` | The earlier real-time battle of Leuthen. Keep it working and unchanged. `sim.js` may become the watchable battle; its AI only knows Leuthen |

## Commands
    node --test tests/*.test.js                   rules, under a second
    node tests/browser.js [folder]                plays the real page, desktop and phone; needs Playwright
    node tests/june-browser.js [folder]           the same for the June episode
    python3 tools/bake_map.py CACHE june          the episode's closer map
    python3 tools/bake_map.py CACHE geo           after changing places.js
    python3 tools/bake_map.py CACHE summer        then each season (also autumn, winter; run all three at once)

The projection is written twice, in `tools/bake_map.py` and `js/rules/map.js`. Change both or neither.

## Working
Commit after each working step. Test at desktop and phone size. The owner wants honest feedback: say when something is not fun or is getting too big.
