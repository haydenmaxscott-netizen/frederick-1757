/* Provinces, towns and roads of the 1757 campaign map.
   Coordinates are the real ones (modern towns, decimal degrees). Names are the German forms used in the 1757 accounts.
   Province outlines are baked by tools/bake_map.py from the terrain and are estimates; see SOURCES.md. */
(function () {
  'use strict';
  const F = (globalThis.FRD = globalThis.FRD || {});

  /* power: who holds it in April 1757. faith and culture are shown now and matter from stage 4. */
  const provinces = {
    brandenburg: { name: 'Brandenburg', power: 'prussia', seat: 'berlin', faith: 'Lutheran, with a Calvinist court', culture: 'Brandenburger',
      note: 'The heart of the kingdom, and nearly bare of troops while the army is away.' },
    magdeburg:   { name: 'Duchy of Magdeburg', power: 'prussia', seat: 'magdeburg', faith: 'Lutheran', culture: 'Saxon',
      note: 'The strongest place in the kingdom. If all goes wrong, the court and the treasure go here.' },
    halberstadt: { name: 'Principality of Halberstadt', power: 'prussia', seat: 'halberstadt', faith: 'Lutheran', culture: 'Saxon',
      note: 'Open country below the Harz, on the road any army from Hanover must take.' },
    pomerania:   { name: 'Pomerania', power: 'prussia', seat: 'stettin', faith: 'Lutheran', culture: 'Pomeranian',
      note: 'Stettin guards the mouth of the Oder. The Swedes have wanted it back since 1720.' },
    neumark:     { name: 'Neumark', power: 'prussia', seat: 'kustrin', faith: 'Lutheran', culture: 'Brandenburger',
      note: 'Sand, pine and marsh beyond the Oder. As a prince, Frederick was held prisoner in Küstrin.' },
    glogau:      { name: 'Lower Silesia', power: 'prussia', seat: 'glogau', faith: 'Lutheran and Catholic', culture: 'Silesian',
      note: 'The road between Berlin and Breslau runs through it.' },
    breslau:     { name: 'Middle Silesia', power: 'prussia', seat: 'breslau', faith: 'Lutheran and Catholic', culture: 'Silesian',
      note: 'The richest land Frederick took in 1740, and the prize Maria Theresa means to win back.' },
    schweidnitz: { name: 'The Silesian Hills', power: 'prussia', seat: 'schweidnitz', faith: 'Lutheran, with Catholic villages', culture: 'Silesian',
      note: 'The new fortress of Schweidnitz holds the magazines for any march into Bohemia.' },
    neisse:      { name: 'Upper Silesia', power: 'prussia', seat: 'neisse', faith: 'Catholic', culture: 'Silesian and Polish',
      note: 'Catholic country with old ties to Vienna. Neisse and Kosel keep it.' },
    glatz:       { name: 'County of Glatz', power: 'prussia', seat: 'glatz', faith: 'Catholic', culture: 'Bohemian German',
      note: 'A bowl of hills with a fortress in the middle. It opens on Bohemia, Moravia and Silesia alike.' },
    leipzig:     { name: 'Leipzig Circle', power: 'saxony', held: 'prussia', seat: 'leipzig', faith: 'Lutheran', culture: 'Saxon',
      note: 'A rich trading city, under Prussian occupation since last autumn and paying dearly for it.' },
    wittenberg:  { name: 'Wittenberg and Torgau', power: 'saxony', held: 'prussia', seat: 'torgau', faith: 'Lutheran', culture: 'Saxon',
      note: 'The Elbe crossings that join Saxony to Berlin and Magdeburg.' },
    dresden:     { name: 'Meissen Circle', power: 'saxony', held: 'prussia', seat: 'dresden', faith: 'Lutheran, with a Catholic court', culture: 'Saxon',
      note: 'Dresden is Frederick’s base. The Elector has gone to Warsaw; his queen remains in the palace.' },
    erzgebirge:  { name: 'The Ore Mountains', power: 'saxony', held: 'prussia', seat: 'chemnitz', faith: 'Lutheran', culture: 'Saxon',
      note: 'Mining towns and hard passes. Armies cross into Bohemia here, but slowly.' },
    upperlusatia:{ name: 'Upper Lusatia', power: 'saxony', held: 'prussia', seat: 'bautzen', faith: 'Lutheran', culture: 'Saxon and Sorbian',
      note: 'The hinge of the war: whoever stands here stands between Saxony and Silesia.' },
    lowerlusatia:{ name: 'Lower Lusatia', power: 'saxony', held: 'prussia', seat: 'lubben', faith: 'Lutheran', culture: 'Saxon and Sorbian',
      note: 'Heath and the wet woods of the Spree. The short way from Lusatia to Berlin.' },
    thuringia:   { name: 'Thuringia', power: 'states', seat: 'erfurt', faith: 'Lutheran, but Catholic Erfurt', culture: 'Thuringian',
      note: 'A patchwork of small courts. The French road into Saxony runs through it.' },
    leitmeritz:  { name: 'Leitmeritz Circle', power: 'austria', seat: 'leitmeritz', faith: 'Catholic', culture: 'Bohemian German',
      note: 'Hops, vines and steep hills along the Elbe. Frederick won at Lobositz here last October.' },
    prague:      { name: 'Central Bohemia', power: 'austria', seat: 'prague', faith: 'Catholic', culture: 'Czech and German',
      note: 'The country around the Bohemian capital. Prague is a large, old-fashioned fortress with an army’s worth of stores inside.' },
    kolin:       { name: 'Eastern Bohemia', power: 'austria', seat: 'kolin', faith: 'Catholic', culture: 'Czech',
      note: 'Open, rolling farmland on the high road from Prague to Vienna.' },
    koniggratz:  { name: 'Königgrätz Circle', power: 'austria', seat: 'koniggratz', faith: 'Catholic', culture: 'Czech and German',
      note: 'The plain behind the Silesian passes, and Austria’s usual gathering place.' },
    eger:        { name: 'Western Bohemia', power: 'austria', seat: 'eger', faith: 'Catholic', culture: 'Bohemian German',
      note: 'Forest country in the west, off the main roads of the war.' },
    tabor:       { name: 'Southern Bohemia', power: 'austria', seat: 'tabor', faith: 'Catholic', culture: 'Czech',
      note: 'Ponds, forest and poor roads. Frederick lost half an army to hunger here in 1744.' },
    moravia:     { name: 'Moravia', power: 'austria', seat: 'olmutz', faith: 'Catholic', culture: 'Moravian',
      note: 'The open door to Vienna, with Olmütz as its lock.' },
    austria:     { name: 'Lower Austria', power: 'austria', seat: 'vienna', faith: 'Catholic', culture: 'Austrian',
      note: 'Vienna. No Prussian king has ever brought an army this far.' },
    swedpom:     { name: 'Swedish Pomerania', power: 'sweden', seat: 'stralsund', faith: 'Lutheran', culture: 'Pomeranian',
      note: 'Sweden’s last corner of Germany. Quiet, for now.' },
  };
  const eastPrussia = { name: 'East Prussia', power: 'prussia', faith: 'Lutheran', culture: 'Prussian',
    note: 'Some six hundred kilometres from Silesia. Field Marshal Lehwaldt must hold it alone if the Russians come.' };

  /* id: name, longitude, latitude, province, rank (1 always labelled, 2 nearer, 3 nearest), kind */
  const T = `
berlin|Berlin|13.40|52.52|brandenburg|1|town
potsdam|Potsdam|13.06|52.40|brandenburg|3|town
frankfurt|Frankfurt|14.55|52.34|brandenburg|2|town
prenzlau|Prenzlau|13.86|53.32|brandenburg|3|town
ruppin|Neuruppin|12.81|52.92|brandenburg|3|town
magdeburg|Magdeburg|11.63|52.13|magdeburg|1|fort
halle|Halle|11.97|51.48|magdeburg|2|town
stendal|Stendal|11.86|52.60|magdeburg|3|town
halberstadt|Halberstadt|11.05|51.90|halberstadt|2|town
stettin|Stettin|14.55|53.43|pomerania|1|fort
anklam|Anklam|13.69|53.86|pomerania|2|town
stargard|Stargard|15.05|53.34|pomerania|3|town
kolberg|Kolberg|15.57|54.18|pomerania|2|fort
kustrin|Küstrin|14.65|52.59|neumark|2|fort
landsberg|Landsberg|15.24|52.73|neumark|3|town
crossen|Crossen|15.10|52.05|neumark|3|town
glogau|Glogau|16.09|51.66|glogau|2|fort
sagan|Sagan|15.32|51.62|glogau|3|town
bunzlau|Bunzlau|15.57|51.26|glogau|3|town
liegnitz|Liegnitz|16.16|51.21|glogau|2|town
parchwitz|Parchwitz|16.37|51.27|glogau|3|town
breslau|Breslau|17.04|51.11|breslau|1|fort
neumarkt|Neumarkt|16.59|51.17|breslau|3|town
leuthen|Leuthen|16.77|51.15|breslau|2|field
brieg|Brieg|17.47|50.86|breslau|3|fort
schweidnitz|Schweidnitz|16.49|50.84|schweidnitz|2|fort
landeshut|Landeshut|16.03|50.78|schweidnitz|3|town
hirschberg|Hirschberg|15.73|50.90|schweidnitz|3|town
neisse|Neisse|17.33|50.47|neisse|2|fort
oppeln|Oppeln|17.92|50.67|neisse|3|town
kosel|Kosel|18.15|50.33|neisse|3|fort
ratibor|Ratibor|18.22|50.09|neisse|3|town
glatz|Glatz|16.65|50.44|glatz|2|fort
leipzig|Leipzig|12.37|51.34|leipzig|1|town
weissenfels|Weissenfels|11.97|51.20|leipzig|3|town
rossbach|Rossbach|11.92|51.26|leipzig|2|field
naumburg|Naumburg|11.81|51.15|leipzig|3|town
wittenberg|Wittenberg|12.65|51.87|wittenberg|2|town
torgau|Torgau|13.00|51.56|wittenberg|2|town
dresden|Dresden|13.74|51.05|dresden|1|fort
pirna|Pirna|13.94|50.96|dresden|3|town
meissen|Meissen|13.47|51.16|dresden|3|town
grossenhain|Grossenhain|13.53|51.29|dresden|3|town
freiberg|Freiberg|13.34|50.91|erzgebirge|3|town
chemnitz|Chemnitz|12.92|50.83|erzgebirge|2|town
plauen|Plauen|12.14|50.50|erzgebirge|3|town
bautzen|Bautzen|14.42|51.18|upperlusatia|2|town
gorlitz|Görlitz|14.99|51.15|upperlusatia|2|town
zittau|Zittau|14.81|50.90|upperlusatia|3|town
lubben|Lübben|13.89|51.94|lowerlusatia|2|town
guben|Guben|14.72|51.95|lowerlusatia|3|town
erfurt|Erfurt|11.03|50.98|thuringia|1|town
gotha|Gotha|10.71|50.95|thuringia|3|town
weimar|Weimar|11.33|50.98|thuringia|3|town
leitmeritz|Leitmeritz|14.13|50.53|leitmeritz|2|town
aussig|Aussig|14.04|50.66|leitmeritz|3|town
kommotau|Kommotau|13.42|50.46|leitmeritz|3|town
budin|Budin|14.13|50.40|leitmeritz|3|town
reichenberg|Reichenberg|15.06|50.77|leitmeritz|3|town
prague|Prague|14.42|50.08|prague|1|fort
jungbunzlau|Jungbunzlau|14.91|50.41|prague|3|town
kolin|Kolin|15.20|50.03|kolin|2|field
czaslau|Czaslau|15.39|49.91|kolin|3|town
deutschbrod|Deutschbrod|15.58|49.61|kolin|3|town
chrudim|Chrudim|15.80|49.95|kolin|3|town
koniggratz|Königgrätz|15.83|50.21|koniggratz|2|town
trautenau|Trautenau|15.91|50.56|koniggratz|3|town
nachod|Nachod|16.16|50.42|koniggratz|3|town
leitomischl|Leitomischl|16.31|49.87|koniggratz|3|town
eger|Eger|12.37|50.08|eger|2|fort
karlsbad|Karlsbad|12.87|50.23|eger|3|town
pilsen|Pilsen|13.38|49.75|eger|2|town
tabor|Tabor|14.66|49.41|tabor|2|town
budweis|Budweis|14.47|48.97|tabor|2|town
iglau|Iglau|15.59|49.40|moravia|3|town
olmutz|Olmütz|17.25|49.59|moravia|1|fort
brunn|Brünn|16.61|49.20|moravia|2|fort
znaim|Znaim|16.05|48.86|moravia|3|town
troppau|Troppau|17.90|49.94|moravia|3|town
vienna|Vienna|16.37|48.21|austria|1|fort
stralsund|Stralsund|13.08|54.31|swedpom|1|fort`;
  const towns = {};
  for (const line of T.trim().split('\n')) {
    const [id, name, lon, lat, prov, rank, kind] = line.split('|');
    towns[id] = { id, name, lon: +lon, lat: +lat, prov, rank: +rank, kind };
  }

  /* a-b, or a-b! for a mountain pass. Which towns were joined is estimated; the course of each road is baked over the terrain. */
  const roads = `
berlin-potsdam berlin-frankfurt berlin-prenzlau berlin-ruppin berlin-lubben berlin-kustrin potsdam-magdeburg potsdam-wittenberg potsdam-ruppin
ruppin-stendal stendal-magdeburg frankfurt-kustrin frankfurt-guben frankfurt-crossen frankfurt-lubben prenzlau-stettin prenzlau-anklam prenzlau-ruppin
magdeburg-halberstadt magdeburg-halle magdeburg-wittenberg halberstadt-halle halberstadt-erfurt halle-leipzig halle-rossbach halle-wittenberg
stettin-anklam stettin-stargard stargard-kolberg stargard-landsberg stettin-kustrin anklam-stralsund kustrin-landsberg landsberg-crossen
crossen-guben crossen-glogau crossen-sagan sagan-guben sagan-glogau sagan-bunzlau sagan-gorlitz bunzlau-gorlitz bunzlau-liegnitz bunzlau-hirschberg
glogau-liegnitz glogau-parchwitz liegnitz-parchwitz parchwitz-neumarkt liegnitz-neumarkt liegnitz-schweidnitz neumarkt-leuthen leuthen-breslau
breslau-schweidnitz breslau-brieg brieg-neisse brieg-oppeln oppeln-kosel kosel-ratibor oppeln-neisse neisse-kosel neisse-glatz schweidnitz-glatz schweidnitz-neisse
schweidnitz-landeshut landeshut-hirschberg landeshut-trautenau! hirschberg-gorlitz glatz-nachod! ratibor-troppau neisse-troppau! glatz-leitomischl!
leipzig-weissenfels leipzig-wittenberg leipzig-torgau leipzig-grossenhain leipzig-chemnitz weissenfels-rossbach weissenfels-naumburg rossbach-naumburg naumburg-weimar
weimar-erfurt erfurt-gotha wittenberg-torgau wittenberg-lubben torgau-grossenhain torgau-lubben torgau-meissen grossenhain-dresden grossenhain-bautzen grossenhain-lubben meissen-dresden
meissen-freiberg dresden-pirna dresden-bautzen dresden-freiberg freiberg-chemnitz chemnitz-plauen plauen-naumburg plauen-eger! chemnitz-kommotau! pirna-aussig! pirna-bautzen
bautzen-gorlitz bautzen-lubben bautzen-zittau gorlitz-zittau gorlitz-guben zittau-reichenberg! zittau-leitmeritz! lubben-guben
aussig-leitmeritz aussig-kommotau kommotau-budin kommotau-karlsbad leitmeritz-budin leitmeritz-jungbunzlau budin-prague reichenberg-jungbunzlau jungbunzlau-prague jungbunzlau-koniggratz
prague-kolin prague-pilsen prague-tabor kolin-czaslau kolin-koniggratz kolin-chrudim czaslau-chrudim czaslau-deutschbrod deutschbrod-iglau deutschbrod-tabor
chrudim-koniggratz chrudim-leitomischl koniggratz-trautenau koniggratz-nachod koniggratz-leitomischl trautenau-nachod leitomischl-olmutz leitomischl-brunn
eger-karlsbad karlsbad-pilsen eger-pilsen pilsen-budweis tabor-budweis iglau-znaim iglau-brunn iglau-tabor brunn-olmutz brunn-znaim olmutz-troppau brunn-vienna znaim-vienna budweis-znaim`
    .trim().split(/\s+/).map(s => { const pass = s.endsWith('!'); const [a, b] = s.replace('!', '').split('-'); return { a, b, pass }; });

  const powers = {
    prussia: { name: 'Prussia', ruler: 'Frederick II', col: '#2f5a93' },
    austria: { name: 'Austria', ruler: 'Maria Theresa', col: '#b5423a' },
    saxony:  { name: 'Saxony', ruler: 'Frederick Augustus II', col: '#4f7f58' },
    sweden:  { name: 'Sweden', ruler: 'Adolf Frederick', col: '#c79a2e' },
    states:  { name: 'the smaller German states', ruler: null, col: '#8a6d8f' },
  };
  F.places = { provinces, towns, roads, powers, eastPrussia };
})();
