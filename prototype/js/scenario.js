/* Leuthen, 5 December 1757 — the two armies at eleven in the morning.
   Positions are kilometres east/south of Leuthen church. Facing in degrees: 0 east, 90 south, 180 west.
   Strengths follow the usual totals: about 33,000 Prussians (21,000 foot, 11,000 horse, 71 heavy guns)
   against about 65,000 Austrians and auxiliaries (84 battalions, 144 squadrons). */
(function () {
  'use strict';
  const L = (globalThis.LEU = globalThis.LEU || {});

  const P = [
    { id: 'king', look: 'king', call: 'the King', pl: 0, wing: 'hq', kind: 'hq', name: 'The King', cmd: 'Frederick II', men: 60, q: 1.3, mor: 140, k: [-2.3, -2.45], face: 0,
      comp: 'The King, his aides and an escort of Garde du Corps', note: 'Every order rides out from here. Keep him close to the fight and out of reach of it.' },

    { id: 'wedel', look: 'pruInf', n: 3, call: 'Wedel’s advance guard', pl: 0, wing: 'van', kind: 'inf', sub: 'gren', name: 'Wedel’s Advance Guard', short: 'Wedel', cmd: 'Maj. Gen. von Wedel', men: 1600, q: 1.4, mor: 128, k: [-1.85, -2.62], face: 0,
      comp: 'IR 26 Meyerinck (2 bns), IR 13 Itzenplitz (1 bn)', note: 'The point of the spear. Each man carries sixty rounds.' },
    { id: 'bevern', look: 'pruGren', n: 6, call: 'Bevern’s grenadiers', pl: 1, wing: 'van', kind: 'inf', sub: 'gren', name: 'Bevern’s Grenadiers', short: 'Bevern', cmd: 'Prince Karl of Bevern', men: 3000, q: 1.32, mor: 122, k: [-2.75, -2.55], face: 0,
      comp: '6 battalions, four of them grenadiers', note: 'Posted to guard the cavalry of the right against a countercharge.' },

    { id: 'zcuir', look: 'pruCuir', n: 23, call: 'Zieten’s cuirassiers', pl: 1, wing: 'zieten', kind: 'cav', sub: 'cuir', name: 'Zieten’s Cuirassiers', short: 'Zieten Cuir.', cmd: 'Lt. Gen. von Zieten', men: 2000, q: 1.4, mor: 122, k: [-2.5, -2.05], face: 0,
      comp: '23 squadrons, among them the Garde du Corps and Gens d’armes', note: 'The heavy horse of the right wing.' },
    { id: 'zdrag', look: 'pruDrag', n: 20, call: 'Zieten’s dragoons', pl: 1, wing: 'zieten', kind: 'cav', sub: 'drag', name: 'Zieten’s Dragoons', short: 'Zieten Drag.', cmd: 'Lt. Gen. von Zieten', men: 1700, q: 1.3, mor: 115, k: [-3.1, -2.05], face: 0,
      comp: '20 squadrons: Normann, Czettritz and two more dragoon regiments', note: '' },
    { id: 'zhus', look: 'pruHusRed', n: 10, call: 'the Zieten Hussars', pl: 1, wing: 'zieten', kind: 'cav', sub: 'huss', name: 'Zieten Hussars', short: 'Zieten Huss.', cmd: 'Lt. Gen. von Zieten', men: 900, q: 1.22, mor: 110, k: [-1.95, -2.05], face: 0,
      comp: 'Hussar Regiment No. 2, 10 squadrons', note: 'Zieten’s own regiment.' },

    { id: 'm1', look: 'pruGuard', n: 5, call: 'the Guards', pl: 1, wing: 'first', kind: 'inf', sub: 'gren', name: 'The Guards Brigade', short: 'Guards', cmd: 'Prince Moritz of Anhalt-Dessau', men: 2600, q: 1.35, mor: 125, k: [-2.7, -3.05], face: 0,
      comp: 'First line, right: Garde (IR 15), Grenadier-Garde (IR 6) and line battalions, 5 bns', note: 'Captain von Möllendorf’s guardsmen forced the churchyard of Leuthen.' },
    { id: 'm2', look: 'pruInf', n: 5, call: 'the right centre of the first line', pl: 0, wing: 'first', kind: 'inf', sub: 'line', name: 'First Line, right centre', short: '1st Line R', cmd: 'Prince Moritz of Anhalt-Dessau', men: 2600, q: 1.15, mor: 110, k: [-3.25, -3.05], face: 0,
      comp: '5 battalions of musketeers', note: '' },
    { id: 'm3', look: 'pruInf', n: 5, call: 'the left centre of the first line', pl: 0, wing: 'first', kind: 'inf', sub: 'line', name: 'First Line, left centre', short: '1st Line L', cmd: 'Lt. Gen. von Retzow', men: 2600, q: 1.15, mor: 110, k: [-3.8, -3.05], face: 0,
      comp: '5 battalions of musketeers', note: '' },
    { id: 'm4', look: 'pruInf', n: 5, call: 'Retzow’s left wing', pl: 0, wing: 'first', kind: 'inf', sub: 'line', name: 'First Line, left', short: 'Retzow', cmd: 'Lt. Gen. von Retzow', men: 2600, q: 1.15, mor: 110, k: [-4.35, -3.05], face: 0,
      comp: '5 battalions of musketeers', note: 'The refused wing of the oblique order: last into the fight.' },

    { id: 's1', look: 'pruInf', n: 6, call: 'the right of the second line', pl: 0, wing: 'second', kind: 'inf', sub: 'line', name: 'Second Line, right', short: '2nd Line R', cmd: 'Lt. Gen. von Forcade', men: 3100, q: 1.1, mor: 105, k: [-3.4, -2.55], face: 0,
      comp: '6 battalions', note: 'Many of these men were beaten at Breslau a fortnight ago.' },
    { id: 's2', look: 'pruInf', n: 5, call: 'the left of the second line', pl: 0, wing: 'second', kind: 'inf', sub: 'line', name: 'Second Line, left', short: '2nd Line L', cmd: 'Lt. Gen. von Forcade', men: 2600, q: 1.1, mor: 105, k: [-4.0, -2.55], face: 0,
      comp: '5 battalions', note: '' },

    { id: 'dcuir', look: 'pruCuir', n: 25, call: 'Driesen’s cuirassiers', pl: 1, wing: 'driesen', kind: 'cav', sub: 'cuir', name: 'Driesen’s Cuirassiers', short: 'Driesen Cuir.', cmd: 'Lt. Gen. von Driesen', men: 2200, q: 1.4, mor: 122, k: [-3.0, -3.55], face: 0,
      comp: '25 squadrons of cuirassiers', note: 'On the day they waited out of sight behind the Sophienberg.' },
    { id: 'bayr', look: 'pruBayr', n: 20, call: 'the Bayreuth Dragoons', pl: 1, wing: 'driesen', kind: 'cav', sub: 'drag', name: 'Bayreuth Dragoons and Puttkamer Hussars', short: 'Bayreuth', cmd: 'Lt. Gen. von Driesen', men: 1700, q: 1.42, mor: 124, k: [-3.7, -3.55], face: 0,
      comp: 'Dragoon Regiment No. 5 (10 sqns), Hussar Regiment No. 4 (10 sqns)', note: 'The Bayreuth Dragoons broke twenty battalions at Hohenfriedberg in 1745.' },

    { id: 'eug1', look: 'pruHusBrown', n: 15, call: 'Württemberg’s hussars', pl: 1, wing: 'eugen', kind: 'cav', sub: 'huss', name: 'Württemberg’s Hussars', short: 'Eugen Huss.', cmd: 'Prince Eugen of Württemberg', men: 1250, q: 1.2, mor: 108, k: [-1.25, -2.45], face: 0,
      comp: 'Werner and Warnery Hussars, 15 squadrons', note: 'They took Borne at dawn. In plain view before Frobelwitz they keep Austrian eyes on the wrong flank.' },
    { id: 'eug2', look: 'pruHusMix', n: 15, call: 'the Seydlitz Hussars', pl: 1, wing: 'eugen', kind: 'cav', sub: 'huss', name: 'Seydlitz Hussars and Württemberg Dragoons', short: 'Eugen Drag.', cmd: 'Prince Eugen of Württemberg', men: 1250, q: 1.2, mor: 108, k: [-1.45, -3.05], face: 0,
      comp: '15 squadrons of hussars and dragoons', note: '' },

    { id: 'brum', look: 'pruArt', call: 'the Brummers', pl: 1, wing: 'art', kind: 'art', sub: 'siege', name: 'The Brummers', short: 'Brummers', cmd: 'The artillery train', men: 220, guns: 10, q: 1.2, mor: 100, k: [-5.0, -2.85], face: 0,
      comp: '10 fortress 12-pounders hauled from Glogau', note: 'Slow to move, and they outrange every gun the Austrians brought.' },
    { id: 'hb1', look: 'pruArt', call: 'the heavy battery of the right', pl: 0, wing: 'art', kind: 'art', sub: 'heavy', name: 'Heavy Battery, right', short: 'Battery R', cmd: 'The artillery train', men: 520, guns: 30, q: 1.2, mor: 100, k: [-3.75, -2.8], face: 0,
      comp: '30 heavy field guns', note: '' },
    { id: 'hb2', look: 'pruArt', call: 'the heavy battery of the left', pl: 0, wing: 'art', kind: 'art', sub: 'heavy', name: 'Heavy Battery, left', short: 'Battery L', cmd: 'The artillery train', men: 540, guns: 31, q: 1.2, mor: 100, k: [-4.45, -2.8], face: 0,
      comp: '31 heavy field guns', note: '' }
  ];

  const A = [
    { id: 'hqA', look: 'ausStaff', call: 'the Austrian headquarters', pl: 0, wing: 'hq', kind: 'hq', name: 'Prince Charles and Daun', cmd: 'Prince Charles of Lorraine', men: 80, q: 1, mor: 120, k: [0.08, -0.45], face: 180,
      comp: 'Austrian headquarters by the windmill of Leuthen', note: 'Their riders carry every order. Charles expects the attack on his right.' },

    { id: 'lu1', look: 'ausCuir', n: 18, call: 'Lucchesi’s first line of cuirassiers', pl: 0, wing: 'aright', kind: 'cav', sub: 'cuir', name: 'Lucchesi’s Cuirassiers, first line', short: 'Lucchesi I', cmd: 'Gen. Count Lucchesi', men: 2700, q: 1.1, mor: 105, k: [1.0, -6.05], face: 180,
      comp: '18 squadrons', note: 'Lucchesi has asked for help all morning, sure the blow will fall on him.' },
    { id: 'lu2', look: 'ausCuir', n: 18, call: 'Lucchesi’s second line of cuirassiers', pl: 0, wing: 'aright', kind: 'cav', sub: 'cuir', name: 'Lucchesi’s Cuirassiers, second line', short: 'Lucchesi II', cmd: 'Gen. Count Lucchesi', men: 2700, q: 1.1, mor: 105, k: [1.65, -5.6], face: 180, comp: '18 squadrons', note: '' },
    { id: 'lu3', look: 'ausDrag', n: 18, call: 'Lucchesi’s dragoons', pl: 1, wing: 'aright', kind: 'cav', sub: 'drag', name: 'Lucchesi’s Dragoons', short: 'Lucchesi Drag.', cmd: 'Gen. Count Lucchesi', men: 2600, q: 1.0, mor: 100, k: [1.1, -5.05], face: 180, comp: '18 squadrons', note: '' },
    { id: 'rn', look: 'ausInf', n: 6, call: 'the garrison of Nippern', pl: 0, wing: 'aright', kind: 'inf', sub: 'line', name: 'Right Wing at Nippern', short: 'Nippern', cmd: 'FZM von Kheul', men: 2900, q: 1.05, mor: 102, k: [0.22, -5.78], face: 180,
      comp: '6 battalions with grenadier companies in the village', note: '' },
    { id: 'r1', look: 'ausInf', n: 5, call: 'the northern brigade of the right wing', pl: 0, wing: 'aright', kind: 'inf', sub: 'line', name: 'Right Wing, north', short: 'Right N', cmd: 'FZM von Kheul', men: 2450, q: 1.0, mor: 100, k: [0.25, -4.7], face: 180, comp: '5 battalions', note: '' },
    { id: 'r2', look: 'ausInf', n: 5, call: 'the southern brigade of the right wing', pl: 0, wing: 'aright', kind: 'inf', sub: 'line', name: 'Right Wing, south', short: 'Right S', cmd: 'FZM von Kheul', men: 2450, q: 1.0, mor: 100, k: [0.15, -3.5], face: 180, comp: '5 battalions', note: '' },

    { id: 'c1', look: 'ausInf', n: 5, call: 'the brigade at Frobelwitz', pl: 0, wing: 'acentre', kind: 'inf', sub: 'line', name: 'Centre at Frobelwitz', short: 'Frobelwitz', cmd: 'FZM Colloredo', men: 2450, q: 1.0, mor: 100, k: [0.0, -2.25], face: 180, comp: '5 battalions astride the Breslau road', note: '' },
    { id: 'c2', look: 'ausInf', n: 4, call: 'the first line of the centre', pl: 0, wing: 'acentre', kind: 'inf', sub: 'line', name: 'Centre, first line', short: 'Centre I', cmd: 'FZM Colloredo', men: 1950, q: 1.0, mor: 100, k: [-0.05, -1.2], face: 180, comp: '4 battalions', note: '' },
    { id: 'c3', look: 'ausInf', n: 4, call: 'the second line of the centre', pl: 0, wing: 'acentre', kind: 'inf', sub: 'line', name: 'Centre, second line', short: 'Centre II', cmd: 'FZM Colloredo', men: 1950, q: 1.0, mor: 100, k: [0.7, -2.6], face: 180, comp: '4 battalions', note: '' },
    { id: 'cl', look: 'ausInfRed', n: 4, call: 'the garrison of Leuthen', pl: 0, wing: 'acentre', kind: 'inf', sub: 'line', name: 'Leuthen Garrison', short: 'Leuthen', cmd: 'FZM Colloredo', men: 1950, q: 1.05, mor: 108, k: [0.0, 0.0], face: 180,
      comp: '4 battalions, among them Rot-Würzburg in the walled churchyard', note: 'The churchyard wall has a round turret at each corner.' },
    { id: 'c4', look: 'ausInf', n: 4, call: 'the brigade south of Leuthen', pl: 0, wing: 'acentre', kind: 'inf', sub: 'line', name: 'Centre, south of Leuthen', short: 'Centre S', cmd: 'FZM Colloredo', men: 1950, q: 1.0, mor: 100, k: [-0.08, 0.62], face: 180, comp: '4 battalions', note: '' },

    { id: 'ar1', look: 'ausGren', n: 6, call: 'Arenberg’s first column', pl: 0, wing: 'areserve', kind: 'inf', sub: 'gren', name: 'Arenberg’s Reserve, first column', short: 'Arenberg I', cmd: 'FML Duke of Arenberg', men: 3200, q: 1.1, mor: 108, k: [1.35, -2.7], face: 180,
      comp: '6 battalions of German, Walloon and Hungarian foot', note: 'The army’s reserve. Whichever flank it marches to, the other is on its own.' },
    { id: 'ar2', look: 'ausGren', n: 7, call: 'Arenberg’s second column', pl: 0, wing: 'areserve', kind: 'inf', sub: 'gren', name: 'Arenberg’s Reserve, second column', short: 'Arenberg II', cmd: 'FML Duke of Arenberg', men: 3200, q: 1.1, mor: 108, k: [1.45, -3.5], face: 180, comp: '7 battalions', note: '' },
    { id: 's1a', look: 'ausCuir', n: 17, call: 'Serbelloni’s cuirassiers', pl: 1, wing: 'areserve', kind: 'cav', sub: 'cuir', name: 'Serbelloni’s Cuirassiers', short: 'Serbelloni I', cmd: 'Gen. Count Serbelloni', men: 2400, q: 1.05, mor: 102, k: [1.0, -0.75], face: 180, comp: '17 squadrons of the left-wing cavalry', note: '' },
    { id: 's2a', look: 'ausDrag', n: 17, call: 'Serbelloni’s dragoons', pl: 1, wing: 'areserve', kind: 'cav', sub: 'drag', name: 'Serbelloni’s Dragoons', short: 'Serbelloni II', cmd: 'Gen. Count Serbelloni', men: 2400, q: 1.05, mor: 102, k: [1.05, -1.5], face: 180, comp: '17 squadrons of the left-wing cavalry', note: '' },

    { id: 'b1', look: 'bavInf', n: 5, call: 'the first Bavarian brigade', pl: 0, wing: 'nadasdy', kind: 'inf', sub: 'aux', name: 'Bavarians, first brigade', short: 'Bavarians I', cmd: 'Count Seyssel d’Aix', men: 2100, q: 0.8, mor: 75, k: [-0.1, 1.2], face: 180, comp: '5 battalions of Bavarian auxiliaries', note: '' },
    { id: 'b2', look: 'bavInf', n: 5, call: 'the second Bavarian brigade', pl: 0, wing: 'nadasdy', kind: 'inf', sub: 'aux', name: 'Bavarians, second brigade', short: 'Bavarians II', cmd: 'Count Seyssel d’Aix', men: 2100, q: 0.8, mor: 75, k: [-0.12, 1.82], face: 180, comp: '5 battalions of Bavarian auxiliaries', note: '' },
    { id: 'w1', look: 'wurInf', n: 7, call: 'the Württembergers at Sagschütz', pl: 1, wing: 'nadasdy', kind: 'inf', sub: 'aux', name: 'Württembergers at Sagschütz', short: 'Württemb. I', cmd: 'Lt. Gen. von Spiznass', men: 3000, q: 0.68, mor: 60, k: [-0.34, 2.42], face: 165,
      comp: '7 battalions of Württemberg auxiliaries', note: 'Protestant troops hired out to Catholic Austria. They mutinied before they marched.' },
    { id: 'w2', look: 'wurInf', n: 7, call: 'the Württembergers on the Kiefernberg', pl: 1, wing: 'nadasdy', kind: 'inf', sub: 'aux', name: 'Württembergers on the Kiefernberg', short: 'Württemb. II', cmd: 'Lt. Gen. von Spiznass', men: 3000, q: 0.68, mor: 60, k: [-0.4, 3.0], face: 135,
      comp: '7 battalions behind an abatis of felled firs', note: 'The end of the Austrian line, held by its least willing men.' },
    { id: 'f1', look: 'hunInf', n: 5, call: 'Forgách’s northern brigade', pl: 0, wing: 'nadasdy', kind: 'inf', sub: 'line', name: 'Forgách’s Brigade, north', short: 'Forgách I', cmd: 'FML Forgách', men: 2500, q: 1.0, mor: 100, k: [0.5, 1.5], face: 180, comp: '5 battalions of Austrian and Hungarian foot', note: '' },
    { id: 'f2', look: 'hunInf', n: 5, call: 'Forgách’s southern brigade', pl: 0, wing: 'nadasdy', kind: 'inf', sub: 'line', name: 'Forgách’s Brigade, south', short: 'Forgách II', cmd: 'FML Forgách', men: 2500, q: 1.0, mor: 100, k: [0.55, 2.25], face: 180, comp: '5 battalions of Austrian and Hungarian foot', note: '' },
    { id: 'od', look: 'ausDrag', n: 24, call: 'O’Donnell’s dragoons', pl: 1, wing: 'nadasdy', kind: 'cav', sub: 'drag', name: 'O’Donnell’s Dragoons', short: 'O’Donnell', cmd: 'Gen. Count Nádasdy', men: 3400, q: 1.0, mor: 98, k: [0.6, 2.85], face: 90, comp: '24 squadrons facing south toward Gohlau', note: '' },
    { id: 'no', look: 'saxon', n: 22, call: 'the Saxon light horse', pl: 0, wing: 'nadasdy', kind: 'cav', sub: 'huss', name: 'Saxon Chevaulegers and Hussars', short: 'Saxons', cmd: 'Gen. Count Nádasdy', men: 2000, q: 0.9, mor: 80, k: [1.35, 2.8], face: 90,
      comp: 'Prinz Karl, Prinz Albrecht and Graf Brühl Chevaulegers with two hussar regiments', note: 'Mauled at Borne at dawn, where their general Nostitz was mortally wounded.' },
    { id: 'bu', look: 'ausCuir', n: 23, call: 'Buccow’s cuirassiers', pl: 1, wing: 'nadasdy', kind: 'cav', sub: 'cuir', name: 'Buccow’s Cuirassiers', short: 'Buccow', cmd: 'Gen. Baron Buccow', men: 3200, q: 1.15, mor: 110, k: [0.95, 0.95], face: 180, comp: 'Cuirassiers, dragoons and carabiniers, 23 squadrons', note: '' },

    { id: 'a1', look: 'ausArt', call: 'the battery at Nippern', pl: 0, wing: 'aart', kind: 'art', sub: 'field', name: 'Battery at Nippern', short: 'Guns', cmd: '', men: 180, guns: 12, q: 1, mor: 90, k: [0.0, -5.4], face: 180, comp: '12 field guns', note: '' },
    { id: 'a2', look: 'ausArt', call: 'the battery at Frobelwitz', pl: 0, wing: 'aart', kind: 'art', sub: 'field', name: 'Battery at Frobelwitz', short: 'Guns', cmd: '', men: 180, guns: 12, q: 1, mor: 90, k: [-0.18, -2.55], face: 180, comp: '12 field guns', note: '' },
    { id: 'a3', look: 'ausArt', call: 'the windmill battery', pl: 0, wing: 'aart', kind: 'art', sub: 'field', name: 'Windmill Battery', short: 'Guns', cmd: '', men: 180, guns: 12, q: 1, mor: 90, k: [-0.2, -0.62], face: 180, comp: '12 field guns', note: '' },
    { id: 'a4', look: 'ausArt', call: 'the battery of the left', pl: 0, wing: 'aart', kind: 'art', sub: 'field', name: 'Battery of the left', short: 'Guns', cmd: '', men: 150, guns: 10, q: 1, mor: 90, k: [-0.32, 1.5], face: 180, comp: '10 field guns', note: '' },
    { id: 'a5', look: 'ausArt', call: 'the Kiefernberg battery', pl: 0, wing: 'aart', kind: 'art', sub: 'field', name: 'Kiefernberg Battery', short: 'Guns', cmd: '', men: 210, guns: 14, q: 0.9, mor: 80, k: [-0.52, 3.14], face: 135, comp: '14 guns behind the abatis', note: 'The Austrians left their heavy guns in Breslau.' }
  ];

  const wings = {
    van: { name: 'Advance guard', who: 'Wedel and Bevern' },
    zieten: { name: 'Zieten’s horse', who: 'Right-wing cavalry' },
    first: { name: 'First line', who: 'Prince Moritz' },
    second: { name: 'Second line', who: 'Forcade' },
    driesen: { name: 'Driesen’s horse', who: 'Left-wing cavalry' },
    eugen: { name: 'Eugen’s hussars', who: 'Reserve cavalry' },
    art: { name: 'The guns', who: 'Heavy artillery' }
  };

  /* What Frederick did, for the optional overlay (km from Leuthen). */
  const fredericksMarch = {
    route: [[-2.9, -2.6], [-2.95, -1.2], [-2.85, 0.2], [-2.6, 1.5], [-2.1, 2.5], [-1.55, 3.1]],
    blows: [[[-1.5, 3.05], [-0.5, 2.9]], [[-0.6, 2.3], [-0.3, 0.5]]],
    feint: [[-1.3, -2.5], [-0.7, -2.4]]
  };

  const history = {
    prussianLoss: 6344, prussianKilled: 1141, prussianWounded: 5118,
    austrianLoss: 22000, austrianKW: 10000, austrianPrisoners: 12000,
    guns: 116, colours: 51, breslau: 17000,
    start: 660, end: 1020
  };

  L.SCN = { P, A, wings, fredericksMarch, history, title: 'Leuthen', date: '5 December 1757' };
})();
