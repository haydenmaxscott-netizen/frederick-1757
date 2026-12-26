/* Leuthen — the chronicle written at the end of the day.
   Everything here is built from what happened in the player's own battle (S.ev, S.over),
   set beside what happened on 5 December 1757. */
(function () {
  'use strict';
  const L = (globalThis.LEU = globalThis.LEU || {});
  const T = L.T, Sim = L.Sim, H = L.SCN.history;

  const HOURS = ['twelve', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
  const SMALL = { 5: 'five', 10: 'ten', 20: 'twenty', 25: 'twenty-five' };
  function hourWord(h) { return HOURS[h % 12]; }
  /* 13:15 -> "a quarter past one" */
  function when(t) {
    let h = Math.floor(t / 60), m = Math.round((t % 60) / 5) * 5;
    if (m === 60) { h++; m = 0; }
    if (m === 0) return h === 12 ? 'noon' : hourWord(h) + ' o’clock';
    if (m === 15) return 'a quarter past ' + hourWord(h);
    if (m === 30) return 'half past ' + hourWord(h);
    if (m === 45) return 'a quarter to ' + hourWord(h + 1);
    return m < 30 ? SMALL[m] + ' past ' + hourWord(h) : SMALL[60 - m] + ' to ' + hourWord(h + 1);
  }
  function span(min) {
    min = Math.round(min);
    if (min < 8) return 'a few minutes';
    if (min < 18) return 'a quarter of an hour';
    if (min < 25) return 'twenty minutes';
    if (min < 38) return 'half an hour';
    if (min < 52) return 'three quarters of an hour';
    if (min < 75) return 'an hour';
    if (min < 105) return 'an hour and a half';
    return 'two hours and more';
  }
  const num = n => Math.round(n).toLocaleString('en-US');
  const ONES = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
  const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
  const words = k => k < 20 ? ONES[k] : k < 100 ? TENS[Math.floor(k / 10)] + (k % 10 ? '-' + ONES[k % 10] : '') : String(k);
  const thousands = n => words(Math.round(n / 1000)) + ' thousand';
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  function place(x, y) {
    let best = null, bd = 1e9;
    for (const v of T.villages) { const d = Math.hypot(v.x - x, v.y - y); if (d < bd) { bd = d; best = v; } }
    for (const h of T.hills) { if (!h.name) continue; const d = Math.hypot(h.x - x, h.y - y) * 1.15; if (d < bd) { bd = d; best = h; } }
    if (!best) return 'on the open fields';
    const isHill = !!best.h;
    if (bd < 420) return isHill ? 'on the ' + best.name : 'at ' + best.name;
    if (bd < 1100) return isHill ? 'below the ' + best.name : 'outside ' + best.name;
    return 'on the open fields toward ' + (isHill ? 'the ' : '') + best.name;
  }

  function write(S) {
    const o = S.over, ev = S.ev, U = id => Sim.unit(S, id);
    const grade = o.grade;
    const aRouts = ev.routs.filter(r => r.side === 'A'), pRouts = ev.routs.filter(r => r.side === 'P');
    const fc = ev.firstContact;
    const yk = fc ? (fc.y - T.OY) / 1000 : 0;
    const blow = !fc ? 'none' : yk > 1.0 ? 'south' : yk < -3.6 ? 'north' : 'centre';
    const hiddenFrac = ev.marchMin ? ev.seenMin / ev.marchMin : 1;
    const deceived = !!(ev.crisis && ev.crisis.deceived);
    const wentNorth = ev.reserve.some(r => r.where === 'north');
    const pInf = S.units.filter(u => u.side === 'P' && u.kind === 'inf').reduce((a, u) => a + u.men0, 0);
    const paras = [];

    /* --- the approach --- */
    if (!fc) {
      paras.push('Nothing happened, and it took all day. The army stood in its columns on the Breslau road while the sun crossed the sky, and sixty-five thousand Austrians stood across the fields and looked back at it.');
    } else if (blow === 'south' && hiddenFrac < 0.4) {
      let s = 'For the better part of two hours the army was simply gone. ';
      s += wentNorth
        ? 'From the windmill hill the Austrian staff watched your hussars trotting about before Frobelwitz and saw nothing else, because there was nothing else to see. ' + cap(thousands(pInf)) + ' foot were going south behind the Schleierberg and the Sophienberg, in step and in silence, with the hills between them and every telescope in the Austrian army. Prince Charles had already sent his reserve to the other end of his line.'
        : 'The columns went south behind the Schleierberg and the Sophienberg with the hills between them and every telescope in the Austrian army.';
      if (ev.suspect) s += ' He grew uneasy when the whole of you vanished, and sent hussars to look.';
      paras.push(s);
    } else if (blow === 'south') {
      paras.push('There was no secret in it. The Austrian staff watched the blue columns cross their whole front from north to south, counted the battalions as they went, and had ' + span(Math.max(10, fc.t - (ev.crisis ? ev.crisis.t : fc.t) + 20)) + ' to make ready before the first musket was fired.');
    } else if (blow === 'north') {
      paras.push('You fell on the Austrian right, where Lucchesi had been promising his Prince all morning that the blow would come. For once in his life Prince Charles had his reserve in the proper place.');
    } else {
      paras.push('You went straight at them. There was no feint and no flank, only the Breslau road and the long white line drawn across it, two men to your one, and the guns between.');
    }

    /* --- the stroke --- */
    if (fc) {
      const by = U(fc.by), on = U(fc.on), where = place(fc.x, fc.y), last = where.split(' ').pop().toLowerCase();
      let s = 'At ' + when(fc.t) + ' ' + (by ? by.call : 'the leading battalions') + ' came within musket shot of ' + (on ? on.call : 'the enemy') + (on && on.call.toLowerCase().indexOf(last) >= 0 ? '' : ' ' + where) + '.';
      const fr = aRouts[0];
      if (fr) {
        const ru = U(fr.id), dt = fr.t - fc.t;
        s += ' ' + (dt < 40 ? 'Within ' + span(dt) + ' ' + ru.call + ' had seen enough.' : 'It was ' + span(dt) + ' before ' + ru.call + ' gave way.');
        if (ru.sub === 'aux' && /rttemb/.test(ru.name)) s += ' These were Protestants hired out to a Catholic empress, men who had mutinied sooner than march against Prussia and now remembered why.';
        else if (ru.sub === 'aux') s += ' They were Bavarian auxiliaries, fighting another sovereign’s quarrel, and they did not stay to see how it ended.';
        const early = aRouts.filter(r => r.t - fr.t <= 30).length;
        if (early >= 4) s += ' Then the line began to go like a row of cards: ' + words(early) + ' formations in half an hour, each one carrying away the next.';
      } else s += ' The white line did not move.';
      paras.push(s);
    }

    /* --- the crisis of the day --- */
    {
      const bits = [];
      if (ev.crisis && ev.crisis.ackT && ev.crisis.where === 'south') {
        const gone = aRouts.filter(r => r.t <= ev.crisis.ackT + 20).length;
        if (deceived && fc && ev.crisis.ackT <= fc.t) bits.push('Prince Charles understood at ' + when(ev.crisis.ackT) + ', before the first volley, and it was still too late. His reserve stood at the wrong end of a line five miles long, and the battalions he turned about arrived at Leuthen one at a time, out of breath, into the fire.');
        else if (deceived) bits.push('It was ' + when(ev.crisis.ackT) + ' before Prince Charles believed what Nádasdy’s riders had been telling him. ' + (gone >= 2 ? 'By then the left of his army had stopped existing, and' : 'His reserve stood at the wrong end of a line five miles long, and') + ' the battalions he turned about arrived at Leuthen one at a time, out of breath, into the fire.');
        else bits.push('Prince Charles was not surprised. By ' + when(ev.crisis.ackT) + ' his centre was already wheeling to face you, and what you met at Leuthen was a line, not a crowd.');
      } else if (ev.crisis && ev.crisis.ackT && ev.crisis.where === 'centre') {
        bits.push('By ' + when(ev.crisis.ackT) + ' Prince Charles could see exactly where you meant to break him, and both his wings swung inward on the gap like the two halves of a door.');
      }
      const luBroken = aRouts.filter(r => /^lu/.test(r.id));
      const byDriesen = luBroken.filter(r => r.by === 'dcuir' || r.by === 'bayr');
      if (byDriesen.length) bits.push('When Lucchesi at last brought the cavalry of the right down upon your open flank, Driesen was waiting for him, as he was on the day itself, and the Austrian horse was ridden back into its own infantry.');
      else if (luBroken.length) bits.push('Lucchesi brought the cavalry of the Austrian right down upon you at ' + when(luBroken[0].t) + ' and it was broken in its turn.');
      if (ev.leuthen) {
        const cl = aRouts.filter(r => r.id === 'cl')[0], by = cl && cl.by ? U(cl.by) : null;
        bits.push('Leuthen fell at ' + when(ev.leuthen.t) + '. The churchyard wall with its four round turrets had to be beaten in by the heavy guns before ' + (by && by.kind === 'inf' ? by.call : 'the infantry') + ' went over it.');
      }
      if (ev.hqA) { const by = U(ev.hqA.by); bits.push(cap(by ? by.call : 'your cavalry') + ' rode over the windmill hill itself. The Prince of Lorraine left his headquarters at a gallop and his army had no orders after ' + when(ev.hqA.t) + '.'); }
      if (pRouts.length) {
        const first = U(pRouts[0].id), n = new Set(pRouts.map(r => r.id)).size;
        bits.push('It was not done without cost. ' + cap(first.call) + ' broke at ' + when(pRouts[0].t) + (n > 2 ? ', and ' + words(n - 1) + ' more of your formations after ' + (first.pl ? 'them' : 'it') + '.' : n === 2 ? ', and one more after ' + (first.pl ? 'them' : 'it') + '.' : '.'));
      }
      if (ev.couriersLost.P >= 2) bits.push(cap(words(ev.couriersLost.P)) + ' of your aides never reached the regiments they rode for.');
      if (bits.length) paras.push(bits.join(' '));
    }

    /* --- the end --- */
    if (o.result === 'won') {
      let s = 'By ' + when(o.t) + ' there was no Austrian army on the field, only a crowd going east toward the bridges at Lissa with the cavalry among them.';
      if (o.t >= 960) s += ' The light went soon after.';
      s += ' That night, on the field, a grenadier began the old hymn, Nun danket alle Gott, and the regiments took it up one after another until the whole plain was singing.';
      paras.push(s);
    } else if (o.result === 'night') {
      paras.push(grade === 'marginal'
        ? 'Then the light failed. At five o’clock a man could not tell a white coat from a blue one at fifty paces, and the Austrians, beaten but still an army, drew off toward Lissa in the dark with their colours and most of their guns.'
        : 'Then the light failed, as it does at five in a Silesian December, and with it the last chance of the year. The Austrian line stood where it had stood at dawn.');
    } else if (o.result === 'kingtaken') {
      paras.push('At ' + when(o.t) + ' a body of Austrian horse rode through the King’s escort. When the smoke cleared he was among them, hatless, on a led horse, and the battle had lost the only man who knew what it was for.');
    } else {
      paras.push('By ' + when(o.t) + ' it was over. The battalions that had marched out of Parchwitz to conquer or to be buried were going back along the Breslau road without their muskets, and nothing stood between the Austrians and the Oder.');
    }

    /* --- titles --- */
    const titles = {
      triumph: ['A Greater Leuthen', 'You have done better than Frederick did.'],
      decisive: ['Leuthen', 'The Austrian army is destroyed.'],
      costly: ['A Victory Bought Dear', 'The field is yours, and a third of the army lies on it.'],
      marginal: ['Night Saves the Austrians', 'Beaten, they slip away in the dark.'],
      stalemate: ['The Day That Decided Nothing', 'The Austrians still hold Silesia.'],
      defeat: ['The Ruin of the Army', 'Prussia has no second army.'],
      kingtaken: ['The King Is Taken', 'Frederick is a prisoner.']
    };

    /* --- what the world will remember --- */
    const after = [];
    const pl = o.p.loss, al = o.a.loss;
    if (grade === 'triumph') {
      after.push('In the history you know, Leuthen saved Prussia and the war went on for five more years. In yours it does not need to. Prince Charles brings fewer than ' + num(Math.max(8000, o.a.left)) + ' formed men back across the Weistritz. Breslau opens its gates within the week.');
      after.push('Before the snow has melted, Maria Theresa’s ministers are asking one another what Silesia is really worth to her. The war your schoolbooks call the Seven Years’ War is, in this history, the war of 1756 and 1757.');
    } else if (grade === 'decisive') {
      after.push('This is the history you know, won your own way. Breslau will surrender before Christmas with seventeen thousand more. Silesia stays Prussian. Prince Charles will never command an army again.');
      after.push('Frederick paid ' + num(H.prussianLoss) + ' men for the day. You paid ' + num(pl) + '. ' + (pl < H.prussianLoss ? 'Half a century on, Napoleon will call this battle “a masterpiece of movements, manoeuvres and resolution”. He will be speaking of you.' : 'Half a century on, Napoleon will call this battle “a masterpiece of movements, manoeuvres and resolution”.'));
    } else if (grade === 'costly') {
      after.push('You have Silesia, and you have spent the army that was to hold it. Frederick lost ' + num(H.prussianLoss) + ' men at Leuthen. You lost ' + num(pl) + '.');
      after.push('The Russians are coming in the summer. In the history you know, the veterans of Leuthen met them at Zorndorf. In yours those veterans are in the frozen ground between Sagschütz and Lissa, and the regiments that march east in August are recruits.');
    } else if (grade === 'marginal') {
      after.push('The Austrians are beaten but not broken. They fall back on Breslau in good order and winter behind its walls. In the history you know, Silesia was Prussian again by Christmas.');
      after.push('In yours the question is still open in the spring, and Frederick must fight for his richest province a second time, with fewer men and no surprise left to spend.');
    } else if (grade === 'stalemate') {
      after.push('Nothing was decided, and for Prussia that is a defeat. Breslau and Schweidnitz stay Austrian. The richest province Frederick owns pays its taxes to Vienna in 1758.');
      after.push('In the history you know, this was the day that saved the kingdom. In yours it is a date nobody remembers, in the last winter before the coalition closed in.');
    } else if (grade === 'kingtaken') {
      after.push('He had foreseen it. In January he left written orders that if he were ever taken, nothing he signed as a prisoner was to be obeyed and the war was to go on without him.');
      after.push('It goes on for a few months. In the history you know, one man’s stubbornness held a coalition of three great powers apart for seven years. In yours that man is a guest of the Empress, and his brother signs away Silesia in the spring.');
    } else {
      after.push('There is no second army. In the history you know, Prussia outlasts a coalition of the three greatest powers on the continent and becomes, in time, the core of a united Germany.');
      after.push('In yours, the treaty France and Austria signed at Versailles in May is carried out. Silesia goes back to Vienna and the rest of the kingdom is shared out among its neighbours, until the King in Prussia is a Margrave of Brandenburg again.');
    }

    const ledger = [
      ['Your killed and wounded', num(o.p.kw), num(H.prussianKilled + H.prussianWounded)],
      ['Your men taken', num(o.p.pris), '85'],
      ['Austrian killed and wounded', num(o.a.kw), 'about ' + num(H.austrianKW)],
      ['Austrians taken', num(o.a.pris), 'about ' + num(H.austrianPrisoners)],
      ['Guns taken', num(o.a.guns), num(H.guns)],
      ['Colours taken', num(o.a.colours), num(H.colours)]
    ];
    if (o.p.guns) ledger.push(['Your guns lost', num(o.p.guns), 'none']);

    const how = 'Frederick left his hussars in view before Frobelwitz and turned the army south behind the Schleierberg and the Sophienberg. At one o’clock he fell on the Württembergers at Sagschütz, right wing leading, left held back. The Austrian centre turned to face him at Leuthen and was beaten there by dusk, and when Lucchesi’s cavalry charged his left, Driesen took it in flank from behind the Sophienberg.';

    return { grade, title: titles[grade][0], verdict: titles[grade][1], paras, after, ledger, how, ended: Sim.clock(o.t), blow };
  }

  L.Chronicle = { write, when };
})();
