/* June 1757: an episode of war by letter. Rules and words only; nothing here touches the screen.
   Each game hides a truth (how many men Daun has, which wing is weak, which letter is a lie). Letters are written from it.
   Every lie carries a clue the player can find, and the ending shows all of it. */
(function () {
  'use strict';
  const F = (globalThis.FRD = globalThis.FRD || {});
  const WINGS = ['left', 'centre', 'right'], SIZES = [34, 44, 54], LIARS = ['miller', 'intercept', 'deserter'];
  const say = { 25: 'twenty-five', 30: 'thirty', 34: 'thirty-four', 35: 'thirty-five', 40: 'forty', 44: 'forty-four', 45: 'forty-five', 50: 'fifty', 54: 'fifty-four', 60: 'sixty' };
  const cap = s => s[0].toUpperCase() + s.slice(1);
  const wingAt = { left: 'by the Planian road', centre: 'above Chotzemitz', right: 'on the heights by Krzeczhorz' };

  function rng(seed) { let a = seed | 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  function newGame(seed, truth) {
    const r = rng(seed), pick = a => a[Math.floor(r() * a.length)]; r();
    const T = truth || {}; T.men = T.men || pick(SIZES); T.weak = T.weak || pick(WINGS); T.liar = T.liar || pick(LIARS); T.lie = T.lie || pick(WINGS.filter(w => w !== T.weak));
    return { v: 1, seed: seed | 0, truth: T, evening: 0, choices: {}, verdicts: {}, result: null };
  }

  /* ---------- the evenings ---------- */
  const EVENINGS = [
    { date: '8 June', place: 'Camp before Prague', letters: ['bevern'], ask: 'What do you answer Bevern?', key: 'answer', king: 'prague',
      options: [
        { id: 'press', name: 'Press him', text: 'Snap at Daun’s outposts. He will think the King as rash as ever.' },
        { id: 'stand', name: 'Stand where you are', text: 'Give nothing away, in ground or in temper.' },
        { id: 'back', name: 'Fall back toward me', text: 'Give up Kuttenberg and its stores. Daun will smell fear.' }] },
    { date: '10 June', place: 'Camp before Prague', letters: ['miller', 'zieten'], ask: 'Zieten’s hussars can do one thing. What?', key: 'ride', king: 'prague',
      options: [
        { id: 'count', name: 'Count his fires', text: 'All night in the woods, to learn his true number.' },
        { id: 'follow', name: 'Follow his wagons', text: 'Learn whether the miller’s story is true.' },
        { id: 'show', name: 'Be seen everywhere', text: 'Learn nothing, but make Daun certain that you are coming.' }] },
    { date: '12 June', place: 'Camp before Prague', letters: ['report', 'intercept'], ask: 'Bevern has 20,000 men. How many do you take to him?', key: 'force', king: 'prague',
      options: [
        { id: 'ten', name: '10,000, tonight', text: 'The siege holds. Daun will call it rash.' },
        { id: 'twenty', name: '20,000, in two days', text: 'A better army, and a thin siege. If you do not win, Prague is lost. Daun will call it careful.' },
        { id: 'thirty', name: '30,000. Give up the siege', text: 'The strongest army you can have. But Prague goes free, so only a crushing victory would be worth it. Daun will call it alarm.' }] },
    { date: '15 June', place: 'With Bevern at Kaurzim', letters: ['keith', 'deserter'], ask: 'A courier can be careless and get himself caught. What does he carry?', key: 'ruse', king: 'kaurzim',
      options: [
        { id: 'left', name: '“We attack his left”', text: 'He will believe it of a king he thinks bold.' },
        { id: 'right', name: '“We attack his right”', text: 'He will believe it of a king he thinks bold.' },
        { id: 'retreat', name: '“We fall back on Prague”', text: 'He may come down off his hills after you, but only if he already thinks you afraid.' },
        { id: 'none', name: 'Nothing', text: 'Let him go on thinking whatever he thinks.' }] },
    { date: '16 June', place: 'On the march to Planian', letters: ['daun'], ask: 'There is time for one more ride. Which wing should Zieten look at?', key: 'look', king: 'kaurzim',
      options: [
        { id: 'left', name: 'His left', text: 'By the Planian road, nearest to you.' },
        { id: 'centre', name: 'His centre', text: 'Above the village of Chotzemitz.' },
        { id: 'right', name: 'His right', text: 'The far heights, by Krzeczhorz.' }] },
    { date: '17 June', place: 'Planian, the eve of battle', letters: ['look'], key: 'plan', king: 'planian', battle: true },
  ];

  /* what Daun makes of the King: he starts out remembering Prague */
  const NERVE = { press: 2, stand: 0, back: -2, show: 1, ten: 1, twenty: -1, thirty: -2 };
  const nerve = c => 1 + (NERVE[c.answer] || 0) + (NERVE[c.ride] || 0) + (NERVE[c.force] || 0);
  const opinion = c => { const n = nerve(c); return n >= 2 ? 'bold' : n <= -1 ? 'timid' : 'unsure'; };
  /* where he looks for the blow: a wing, 'all' (watching everything) or 'down' (he has left his hills to chase you) */
  function mind(c) {
    const o = opinion(c), r = c.ruse;
    if (r === 'left' || r === 'right') return { bit: o === 'bold', looks: o === 'bold' ? r : 'all' };
    if (r === 'retreat') return { bit: o === 'timid', looks: o === 'timid' ? 'down' : 'all' };
    return { bit: false, looks: o === 'bold' ? 'right' : o === 'timid' ? 'left' : 'all' };
  }

  /* ---------- the letters ---------- */
  const WHO = {
    bevern: ['The Duke of Bevern', 'Honest and uneasy. He always counts high.'], zieten: ['General von Zieten', 'Hussar. Reports only what he has seen himself, so he counts low.'],
    miller: ['A miller of Czaslau', 'Unknown to you. Came on foot.'], intercept: ['Daun, to Prince Charles in Prague', 'Taken from a rider near the city walls.'],
    keith: ['Field Marshal Keith', 'Old friend. Never flatters you.'], deserter: ['An Austrian grenadier', 'Came over in the night. Deserters say what they think you want, or what they were told to say.'],
    daun: ['Daun, to Vienna', 'Found on a dead courier, who fought hard to keep it.'], report: ['General von Zieten', 'He went himself.'], look: ['General von Zieten', 'He went himself.'],
  };
  function letter(S, id) {
    const T = S.truth, c = S.choices, lie = T.liar === id, L = { id, from: WHO[id][0], about: WHO[id][1], lie: false }, says = lie ? T.lie : T.weak;
    if (id === 'bevern') return { ...L, sent: 'Kuttenberg, 7 June', at: 'czaslau', claim: `Daun has ${say[T.men + 6]} thousand men`,
      text: `Sire, Daun lies about Czaslau with ${say[T.men + 6]} thousand men, and more arrive each day. I have twenty thousand.\n\nHe wants for nothing. His ovens smoke day and night, and our pickets can smell the bread.\n\nI beg Your Majesty to believe that I do not exaggerate.`,
      truth: `He had ${say[T.men]} thousand. Bevern counted high, as he always does.` };
    if (id === 'miller') return { ...L, lie, sent: lie ? 'Says he left Czaslau this morning' : 'Says he left Czaslau three days ago', at: 'czaslau', road: ['czaslau', 'prague'], judge: true, claim: lie ? 'Daun is retreating' : 'Daun is staying, and digging in',
      text: lie ? 'I saw it with my own eyes at sunrise today, your honour, before I set out to walk here. The Austrians are leaving Czaslau! Wagons, guns and all, away to the east.\n\nThe officers were weeping. A small army could chase them to Vienna.'
        : 'Three days I have walked, your honour, sleeping in barns. The Austrians are not leaving Czaslau. They took my mill, and my flour, and paid in paper.\n\nTheir officers ask everybody about the hills by the Kolin road.',
      truth: lie ? 'A lie, and Daun paid for it. No man walks 86 kilometres between sunrise and evening.' : 'True. Three days is what the walk takes.' };
    if (id === 'zieten') return { ...L, sent: 'The woods by Czaslau, 9 June', at: 'czaslau', claim: `Zieten has seen ${say[T.men - 9]} thousand`,
      text: `I have counted ${say[T.men - 9]} thousand with my own eyes. There is a wood behind them that I could not see into.\n\nTheir horses are fat. Mine are not.`, truth: `True as far as it went. There were ${say[T.men]} thousand, and the rest were behind the wood.` };
    if (id === 'report') {
      const o = { count: { sent: 'Czaslau, 11 June', claim: `Daun has ${say[T.men]} thousand men`, text: `Two nights on my belly, and I have it. ${cap(say[T.men])} thousand, near enough. I would wager my horse on it.\n\nThey have begun to move toward the Kolin road.`, truth: 'Exactly right.' },
        follow: { sent: 'Czaslau, 11 June', claim: 'Daun is not retreating', text: `I followed the wagons. They go east empty and come back full of flour. Daun is not leaving. He is moving up toward the Kolin road.\n\n${T.liar === 'miller' ? 'Nobody in Czaslau has heard of your miller.' : 'The miller is an honest man. His mill is full of Croats.'}`, truth: 'Exactly right.' },
        show: { sent: 'Czaslau, 11 June', claim: 'Daun expects the King in person', text: 'We let ourselves be seen in five villages and stole a general’s dinner. By tonight all their camp will say the King is coming.\n\nThe dinner was excellent.', truth: 'It worked. Daun was more certain than ever that you meant to attack.' } }[c.ride];
      return { ...L, ...o, at: 'kuttenberg' };
    }
    if (id === 'intercept') return { ...L, lie, sent: 'Dated 11 June', at: 'kuttenberg', judge: true, claim: `Daun’s ${says} is weak`, wing: says,
      text: `My Prince, hold out a little longer. I shall take post on the hills south of the Kolin road.\n\nOne thing troubles me: my ${says} will be thin ${wingAt[says]} until more guns come up.\n\n${lie ? 'Marshal Browne rides beside me as I write, in good health, and sends you his compliments.' : 'I am grieved to hear that Marshal Browne’s wound grows worse. Give him my hand, if he still knows his friends.'}`,
      truth: lie ? 'A lie, written to be caught. Marshal Browne was not riding beside Daun. He lay dying inside Prague.' : `True. And Browne did lie dying in Prague, as the letter says.` };
    if (id === 'keith') {
      const t = { ten: 'All is quiet. Prince Charles has forty-odd thousand men in there and has not noticed that ten thousand of ours are gone.\n\nThey have begun to eat their horses. Give me three weeks and you may have the city.', twenty: 'I have lit fires tonight for twenty thousand men who are not here. Prince Charles has started counting them.\n\nIf you win, he will never dare come out. If you do not, I cannot hold him.', thirty: 'The siege guns are on the river and the trenches are empty. Prague rang every bell it has.\n\nYou have your army, Sire. I hope Daun is worth it.' }[c.force];
      return { ...L, sent: 'Prague, 14 June', at: 'prague', claim: { ten: 'The siege is holding', twenty: 'The siege is thin', thirty: 'Prague is free' }[c.force], text: t, truth: 'True, every word.' };
    }
    if (id === 'deserter') return { ...L, lie, sent: 'Crossed the lines last night', at: 'hills', judge: true, claim: `Daun’s ${says} is weak`, wing: says,
      text: lie ? `Mercy, sir. I ran because we starve. Eight days without a crust, the whole army, I swear it!\n\nI stood on the ${says}, ${wingAt[says]}. Nobody has dug there and the guns have no powder. Go there, sir. They will run.`
        : `I did not run from hunger, sir. The bread is good. I ran from my sergeant.\n\nI stood on the ${says}, ${wingAt[says]}. The ground is too wide for us, and we were told to light double fires to hide it.`,
      truth: lie ? 'A lie he was sent to tell. Bevern could smell the Austrian bread from his pickets. That army was not starving.' : 'True. Well fed, badly treated, and telling what he saw.' };
    if (id === 'daun') {
      const m = mind(c), o = opinion(c), r = c.ruse, view = { bold: 'The King of Prussia is what he always was: a gambler who cannot leave the table.', timid: 'The King of Prussia is a frightened man. Prague has cost him his nerve.', unsure: 'I confess that I cannot read the King of Prussia this month.' }[o];
      const body = m.looks === 'down' ? 'We have taken his order to retreat, and it is just what I expected of him. I shall come down into the plain and follow him. My generals beg me to stay on the hills. I have been careful all my life. Not today.'
        : r === 'retreat' ? 'We have taken an order for his retreat. I do not believe a word of it. I stay on my hills with my reserve in the middle, watching every side.'
        : (r === 'left' || r === 'right') ? (m.bit ? `We have taken his order of battle. He means to strike my ${r}. It is so like him that I believe it, and my reserve stands behind my ${r} tonight.` : 'We have taken an order of battle, and I think we were meant to. I keep my reserve in the middle and watch every side.')
        : m.looks === 'all' ? 'I keep my reserve in the middle and watch every side.' : m.looks === 'right' ? 'He will try to go round my right, because he always goes round somebody’s right. My reserve waits for him there.' : 'If he comes at all, it will be along the road against my left, where it is easiest. My reserve stands there.';
      return { ...L, sent: 'The hills by Kolin, 16 June', at: 'hills', claim: m.looks === 'down' ? 'Daun is coming down to chase you' : m.looks === 'all' ? 'Daun is watching every side' : `Daun expects you on his ${m.looks}`, text: view + '\n\n' + body, truth: 'Genuine. Nobody dies to protect a forgery.' };
    }
    if (id === 'look') { const w = c.look, thin = w === T.weak, down = mind(c).looks === 'down';
      return { ...L, sent: 'This evening', at: 'hills', claim: `Daun’s ${w} is ${thin ? 'weak' : 'strong'}`, wing: thin ? w : null, strong: thin ? null : w, text: `I have been within pistol shot of his ${w}, ${wingAt[w]}.\n\n${thin ? 'It is thin. One line, no ditch, and half the fires have nobody at them.' : 'It is solid. Two lines, and guns with a clear field. I should not like to walk up to it.'}${down ? '\n\nBut he is leaving the hills, Sire! His columns are on the slope with their drums beating.' : ''}`, truth: 'Exactly right.' }; }
  }
  const lettersFor = S => EVENINGS[S.evening].letters.map(id => letter(S, id));
  const allLetters = S => EVENINGS.slice(0, S.evening + 1).flatMap(e => e.letters).map(id => letter(S, id));

  function choose(S, id) { const e = EVENINGS[S.evening]; if (e.battle || !e.options.some(o => o.id === id)) return false; S.choices[e.key] = id; S.evening++; return true; }
  function judge(S, id, v) { S.verdicts[id] = v; }

  /* ---------- the battle ---------- */
  const SHOW = [
    { id: 'feint', name: 'A loud attack somewhere else', text: 'Best when he does not know where the blow will fall.' },
    { id: 'hide', name: 'A march hidden by the smoke and corn', text: 'Always of some use.' },
    { id: 'open', name: 'Everything, at once, in the open', text: 'Fast. Good on level ground, costly against a hill.' }];
  const HOLD = [
    { id: 'horse', name: 'Zieten’s cavalry', text: 'Turns a victory into a rout.' },
    { id: 'foot', name: 'Four battalions of grenadiers', text: 'Saves the army if the day goes wrong.' },
    { id: 'none', name: 'Nothing', text: 'Every man strikes the first blow.' }];
  const FORCE = { ten: 30, twenty: 40, thirty: 50 };

  function odds(S, p) {
    const T = S.truth, m = mind(S.choices), mine = FORCE[S.choices.force], down = m.looks === 'down', why = []; let k = Math.pow(mine / T.men, .7) * 1.15;
    const add = (f, good, bad) => { k *= f; if (f !== 1) why.push({ f, text: f > 1 ? good : bad }); };
    why.push({ f: Math.pow(mine / T.men, .7), text: `You brought ${say[mine]} thousand men against ${say[T.men]} thousand.` });
    if (down) why.push({ f: 1.28, text: 'Daun had come down from his hills to chase you, and met you on level ground.' }); else add(.78, '', 'His men stood uphill, and yours had to climb.');
    if (p.blow === T.weak) add(1.25, `You struck his ${p.blow}, which was the weak wing.`); else add(down ? .8 : .86, '', `You struck his ${p.blow}, which was strong. His ${T.weak} was the weak wing.`);
    if (down) { /* his reserve is on the road with everyone else */ } else if (m.looks === 'all') add(.92, '', 'His reserve stood in the middle, ready to go anywhere.'); else if (m.looks === p.blow) add(.74, '', `He expected you on his ${p.blow}, and his reserve was waiting there.`); else add(1.2, `He looked for you on his ${m.looks}. His reserve stood in the wrong place.`);
    if (p.show === 'feint') down ? add(.93, '', 'Your feint lost an hour. He was already on the march, and off balance.') : m.looks === p.blow ? add(.96, '', 'Your feint fooled nobody. He already knew where to look.') : add(1.12, 'Your feint kept his eyes on the wrong hill.');
    if (p.show === 'hide') add(1.05, 'The smoke and tall corn hid your march for a precious hour.');
    if (p.show === 'open') down ? add(1.06, 'You went straight at him before he could form his line.') : add(.9, '', 'He watched you come the whole way.');
    if (p.hold === 'none') add(1.08, 'Every man you had was in the first blow.');
    return { k, why, down };
  }
  function fight(S, p) {
    if (!EVENINGS[S.evening].battle || S.result) return null;
    const T = S.truth, c = S.choices, R = { plan: p }; let g;
    if (p.decline) { R.k = null; R.tier = 'declined'; R.why = []; R.lost = 1; R.his = 1; }
    else {
      const o = odds(S, p); R.k = o.k; R.down = o.down; g = o.k;
      R.tier = g >= 1.4 ? 'rout' : g >= 1.05 ? 'win' : g >= .88 ? 'draw' : g >= .66 ? 'loss' : 'disaster';
      if (R.tier === 'win' && p.hold === 'horse' && g >= 1.25) { R.tier = 'rout'; o.why.push({ f: 1.1, text: 'You had Zieten’s cavalry still fresh when their line broke.' }); }
      if (R.tier === 'disaster' && p.hold === 'foot') { R.tier = 'loss'; o.why.push({ f: 1.1, text: 'Your grenadiers held the road, and the army got away.' }); }
      R.why = o.why.map(w => ({ good: w.f >= 1, w: Math.abs(Math.log(w.f)), text: w.text })).sort((a, b) => b.w - a.w).slice(0, 4);
      const mine = FORCE[c.force]; R.lost = Math.round(mine * { rout: .13, win: .2, draw: .27, loss: .33, disaster: .45 }[R.tier] * (p.hold === 'none' && g < .88 ? 1.15 : 1)); R.his = Math.round(T.men * { rout: .38, win: .24, draw: .19, loss: .16, disaster: .11 }[R.tier]);
    }
    const won = R.tier === 'rout' || R.tier === 'win'; R.prague = c.force === 'thirty' ? 'free' : won ? 'falls' : c.force === 'ten' && R.tier === 'draw' ? 'holds' : 'free';
    /* 3 a triumph, 2 a success, 1 survival, 0 a failure */
    R.score = R.tier === 'rout' ? (c.force === 'thirty' ? 2 : 3) : R.tier === 'win' ? (c.force === 'thirty' ? 1 : 2) : R.tier === 'draw' || R.tier === 'declined' ? 1 : 0;
    /* if you walked away, was a won battle there to be had? */
    if (p.decline) R.best = Math.max(...WINGS.flatMap(blow => SHOW.map(s => odds(S, { blow, show: s.id, hold: 'horse' }).k)));
    S.result = R; return R;
  }

  const TITLE = { rout: 'The hills are yours', win: 'A hard victory', draw: 'Neither won', loss: 'Beaten', disaster: 'The ruin of an army', declined: 'No battle' };
  function account(S) {
    const R = S.result, c = S.choices, p = R.plan, T = S.truth, m = mind(c), out = [];
    if (p.decline) {
      out.push('Before dawn the drums stayed silent. The army turned its back on the hills of Kolin and marched west through the wet corn, and the grenadiers, who had made their wills, did not know whether to laugh or curse.');
      out.push(m.looks === 'down' ? 'Daun, already down in the plain with his whole army strung out behind him, found nothing in front of him but trampled corn and a few cold fires.' : R.best >= 1.05 ? 'Up on the heights Daun shut his telescope and thanked God. He, and only he, knew how badly his line was drawn.' : 'Up on the heights stood a trap with its jaws open. It closed on nothing.');
    } else {
      out.push(R.down ? 'The sun rose on a sight nobody had looked for: Daun, the careful man, down in the open corn with his drums beating, hunting a king who had stopped running.' : 'The morning of the 18th came up white and hot. On the long hills above the Kolin road the Austrian bayonets lay like a second horizon.');
      out.push({ feint: 'First came the noise: guns, hussars and trumpets, all of it for show. Then, behind the thunder, the true blow.', hide: 'Through smoke and shoulder-high corn the blue columns slid along, silent as a river under ice.', open: 'You hid nothing. The whole line went forward under the open sky, flags out, as if on parade at Potsdam.' }[p.show]
        + ` It fell on the ${p.blow}, ${wingAt[p.blow]}.` + (p.blow === T.weak ? ' There the white coats stood one line deep, and there the line bent like a green branch.' : ' There two lines waited behind their guns, and the first blue battalion simply disappeared.'));
      if (!R.down) out.push(m.looks === p.blow ? 'And behind it, drawn up and waiting since dawn, stood the whole of Daun’s reserve. He had known. He had known all night.' : m.looks === 'all' ? 'Daun sent his reserve running from the centre. It came late, and out of breath, but it came.' : `Daun’s reserve stood on the ${m.looks}, a mile away, guarding a door that nobody meant to open.`);
      out.push({ rout: 'By four o’clock it was not a battle but a flood, white coats pouring down the far slope with the evening sun behind them. The road to Vienna lay open and empty.',
        win: 'It was won by inches, and paid for by regiments. At dusk the blue line stood on the crest, too tired to cheer.',
        draw: 'Seven times the line went up, and seven times it came down. Night fell between the two armies like a judge who could not decide.',
        loss: 'Toward evening the Austrian horse came over the hill, and the line that had never broken broke. You rode among the runaways with your sword out, until an aide asked whether you meant to take the hill alone.',
        disaster: 'Whole battalions lay down in their ranks in the trampled corn, as neatly as they had marched. When you called for the Guard, there were not enough left of it to answer.' }[R.tier]);
    }
    return out;
  }
  function after(S) {
    const R = S.result, c = S.choices;
    if (R.tier === 'declined') return `You still have your army, but not the summer. Daun follows a day behind, and ${c.force === 'thirty' ? 'Prague is already free' : 'within the week the siege must be raised'}. The war will be long.`;
    if (R.tier === 'rout' && c.force !== 'thirty') return 'Prague opens its gates before the month is out, and forty thousand men lay down their arms. In Vienna they talk of peace. The French, who were about to march, find reasons to wait.';
    if (R.tier === 'rout') return 'Daun’s army is gone. Prince Charles still has his, free behind the walls of Prague, but he has nobody left to help him. Vienna asks, very politely, what terms you have in mind.';
    if (R.tier === 'win') return R.prague === 'falls' ? 'Daun draws off toward Moravia, bruised and in good order. Prague, with no more hope of rescue, will starve before August.' : 'Daun draws off toward Moravia. But Prince Charles has walked out of Prague, and there will be two Austrian armies by autumn.';
    if (R.tier === 'draw') return R.prague === 'holds' ? 'Daun stays on his hill and you stay below it. The siege goes on, for now. He can afford to wait. You cannot.' : 'Daun stays on his hill. Prince Charles comes out of Prague on the third day, and Bohemia must be given up.';
    return 'The siege of Prague is raised, and you leave Bohemia by the road you came. All over Europe men who feared you in May are sharpening their pens and their swords. Remember this: from now on, they will believe you can be beaten.';
  }
  const HISTORY = 'Frederick thought Bevern exaggerated. He joined him with too few men, about 34,000 in all, and on 18 June tried to march round Daun’s right in plain view. Daun saw it and moved his reserve. Frederick lost more than 13,000 men, and with them Bohemia.';

  F.june = { EVENINGS, WINGS, SHOW, HOLD, FORCE, SIZES, LIARS, TITLE, HISTORY, wingAt, newGame, letter, lettersFor, allLetters, choose, judge, opinion, mind, odds, fight, account, after };
})();
