'use strict';
/* בעל הבית: משחק אסטרטגיה של קבוצות נגד קבוצות. ערים, כסף, הימורים וקלפי קומבינה.
   טלפון אחד: בשלבים הסודיים מעבירים לקפטן של כל קבוצה. החוקים: app/בעל-הבית-חוקי-המשחק.pdf */
(function () {
  /* ---------- נתונים ---------- */
  const LV = [
    { n: 'עיירות', st: '⭐', def: 0, bet: 100, tq: 20, tw: 60, dare: 0 },
    { n: 'ערים', st: '⭐⭐', def: 1, bet: 200, tq: 15, tw: 45, dare: 0 },
    { n: 'ערים גדולות', st: '⭐⭐⭐', def: 1, bet: 300, tq: 12, tw: 40, dare: 1 },
    { n: 'כרכים', st: '👑', def: 2, bet: 400, tq: 10, tw: 30, dare: 2 }
  ];
  const HQ_LV = { n: 'מטה', st: '🏢', def: 2, bet: 500, tq: 12, tw: 40, dare: 1 };
  const CITIES = [
    ['מצפה רמון', 0, 100, 'חייל חינם בכל סיבוב'], ['קצרין', 0, 100], ['ירוחם', 0, 100], ['זכרון יעקב', 0, 100],
    ['טבריה', 1, 150], ['נהריה', 1, 150], ['אשקלון', 1, 150], ['רחובות', 1, 150],
    ['באר שבע', 2, 200], ['נתניה', 2, 200], ['אשדוד', 2, 200], ['אילת', 2, 250, 'פטורה ממס הכנסה'],
    ['חיפה', 3, 250], ['ראשון לציון', 3, 250], ['תל אביב', 3, 300, 'יוקר מחיה: 50 ₪ לסיבוב'], ['ירושלים', 3, 300, 'בוחרים סוג קרב פעם אחת']
  ];
  const TEAMS = [
    { n: 'הפלאפלים', ic: '🧆', c: '#f2a93b' }, { n: 'האבטיחים', ic: '🍉', c: '#ef4f6a' },
    { n: 'החריפים', ic: '🌶️', c: '#3fc47a' }, { n: 'הלימונים', ic: '🍋', c: '#4ea3ff' }
  ];
  const CARDS = {
    freeze: { ic: '🧊', n: 'הקפאה', p: 200, d: 'קבוצה אחת לא תוקפת בסיבוב הזה', now: 1 },
    spy: { ic: '👂', n: 'מודיע', p: 150, d: 'רואים כמה כסף יש לקבוצה אחרת', now: 1 },
    tax: { ic: '💸', n: 'מס הכנסה', p: 200, d: 'העשירה ביותר משלמת 20% לבנק', now: 1 },
    shield: { ic: '🛡️', n: 'מגן', p: 250, d: 'מבטל התקפה אחת עליכם' },
    reroll: { ic: '🔄', n: 'הגרלה חוזרת', p: 100, d: 'מסובבים שוב את גלגל הקרב' },
    loan: { ic: '🏦', n: 'הלוואה מהשוק האפור', p: 0, d: 'מקבלים 500 עכשיו, מחזירים 700 בסיבוב הבא', now: 1 },
    allin: { ic: '⚡', n: 'הכל או כלום', p: 150, d: 'הבנק מכפיל את הקופה בהתקפה שלכם' }
  };
  const NEWS = [
    { t: 'מיתון!', d: 'כל ההכנסות מהערים בחצי בסיבוב הזה', inc: .5 },
    { t: 'בום נדל"ן בכרכים', d: 'הכנסה כפולה מחיפה, ראשון, תל אביב וירושלים', top: 2 },
    { t: 'שביתה', d: 'אסור לקנות חיילים בסיבוב הזה', noSold: 1 },
    { t: 'מלחמת מחירים', d: 'חיילים ב־50 ₪ בלבד בסיבוב הזה', sold: 50 },
    { t: 'עונת תיירות', d: 'אילת מכניסה פי 3', eilat: 3 },
    { t: 'מענק לעסקים קטנים', d: 'כל קבוצה מקבלת עוד 200 ₪', gift: 200 },
    { t: 'שקט בשוק', d: 'סיבוב רגיל. בלי הפתעות' },
    { t: 'מבצע סוף עונה', d: 'קלפי קומבינה בחצי מחיר', cardHalf: 1 }
  ];
  const BATTLES = [
    { id: 'trivia', ic: '🧠', n: 'טריוויה' }, { id: 'charades', ic: '🎭', n: 'פנטומימה' },
    { id: 'show', ic: '🎤', n: 'שואו טיים' }, { id: 'dare', ic: '🔥', n: 'סולם חובה' }, { id: 'tt', ic: '🕵️', n: 'שקר אחד' }
  ];

  let B = null; // מצב המשחק. נשמר גם ב־localStorage כדי שאפשר יהיה להמשיך
  const save = () => { try { LS.set('bh', B); } catch (e) {} };
  const nis = n => Math.round(n).toLocaleString('he-IL') + ' ₪';
  const live = () => B.teams.filter(t => !t.out);
  const tm = i => B.teams[i];
  const tName = i => `${tm(i).ic} ${tm(i).n}`;
  const cityLv = c => LV[c.lv];
  const owns = (ti, lv) => B.cities.some(c => c.own === ti && c.lv === lv);
  const canLv = (ti, lv) => lv === 0 || owns(ti, lv - 1);
  const soldPrice = () => B.news.sold || 100;
  const cardPrice = k => Math.round(CARDS[k].p * (B.news.cardHalf ? .5 : 1));
  const tier = c => c < 400 ? 'על הפנים' : c < 1200 ? 'בסדר' : 'עשירים';
  const cityInc = c => {
    let v = c.inc;
    if (B.news.inc) v *= B.news.inc;
    if (B.news.top && c.lv === 3) v *= B.news.top;
    if (B.news.eilat && c.n === 'אילת') v *= B.news.eilat;
    if (c.own >= 0 && B.cities.filter(x => x.own === c.own && x.lv === c.lv).length >= 3) v *= 2;
    return Math.round(v);
  };
  const worth = ti => {
    const t = tm(ti); let w = t.cash - (t.debt || 0);
    B.cities.filter(c => c.own === ti).forEach(c => { w += c.inc * 4; });
    [0, 1, 2, 3].forEach(lv => { if (B.cities.filter(c => c.own === ti && c.lv === lv).length >= 3) w += 500; });
    return w;
  };

  function R(html) { G.bhx = 1; render(html); }
  const top = t => `<header class="bar"><button class="icon" onclick="bhExit()" aria-label="יציאה">→</button><h1>${t}</h1><span class="pill bh-rd">${B && B.round ? `סיבוב ${B.round}/${B.max}` : 'בעל הבית'}</span></header>`;
  window.bhExit = () => { stopTimer(); go(menu); };

  /* ---------- לוח הערים: סולם מהקל לכבד ---------- */
  function board(hi) {
    const rows = [3, 2, 1, 0].map(lv => `<div class="bh-row"><span class="bh-lv">${LV[lv].st}<small>${LV[lv].n}</small></span><div class="bh-cells">${B.cities.filter(c => c.lv === lv).map(c => {
      const o = c.own >= 0 ? tm(c.own) : null;
      return `<span class="bh-city ${o ? 'own' : ''} ${hi === c.n ? 'hi' : ''}" style="${o ? `--tc:${o.c}` : ''}"><b>${o ? o.ic + ' ' : ''}${esc(c.n)}</b><small>${c.inc} ₪${c.sold ? ` · 🛡${c.sold}` : ''}</small></span>`;
    }).join('')}</div></div>`).join('');
    const hq = `<div class="bh-hqs">${B.teams.map((t, i) => `<span class="bh-hq ${t.out ? 'out' : ''}" style="--tc:${t.c}">🏢 ${t.ic}<small>${t.out ? 'יצאו מהעסק' : `🛡${t.hqs} · ${tier(t.cash)}${t.skip ? ' · מושבתים' : ''}`}</small></span>`).join('')}</div>`;
    return `<div class="bh-board">${rows}${hq}</div>`;
  }

  /* ---------- הגדרה ---------- */
  function setup() {
    const saved = LS.get('bh', null);
    const n = S.players.length, maxT = Math.min(4, n);
    G.bhT = Math.min(G.bhT || 2, maxT); G.bhLen = G.bhLen || 'full';
    if (!G.bhTeams || G.bhTeams.length !== G.bhT) G.bhTeams = split(G.bhT);
    R(`${top('בעל הבית')}
    <div class="card g bh-intro"><div class="bh-logo">🏢</div><h2 class="disp">מי בעל הבית פה?</h2>
    <p>קונים ערים, עושים כסף, מהמרים בסוד ומשתלטים על המטה של היריבים. הקבוצה האחרונה שנשארת עם מטה, או העשירה ביותר בסוף, היא בעל הבית.</p></div>
    ${saved && !saved.done ? `<button class="btn gold" onclick="bhResume()">להמשיך את המשחק השמור (סיבוב ${saved.round})</button>` : ''}
    <h2 class="sec">כמה קבוצות?</h2>
    <div class="opts">${[2, 3, 4].map(k => `<button class="${G.bhT === k ? 'on' : ''}" ${k > maxT ? 'disabled' : ''} onclick="bhT(${k})">${k}</button>`).join('')}</div>
    <h2 class="sec">אורך המשחק</h2>
    <div class="opts"><button class="${G.bhLen === 'short' ? 'on' : ''}" onclick="bhLen('short')">קצר · 4 סיבובים</button><button class="${G.bhLen === 'full' ? 'on' : ''}" onclick="bhLen('full')">מלא · ${G.bhT === 4 ? 5 : 6} סיבובים</button></div>
    <h2 class="sec">הקבוצות <small class="note">(הראשון בכל קבוצה הוא הקפטן)</small></h2>
    <div class="bh-teams">${G.bhTeams.map((ps, i) => `<div class="bh-tm" style="--tc:${TEAMS[i].c}"><b>${TEAMS[i].ic} ${TEAMS[i].n}</b><span>${ps.map((p, j) => j ? esc(p) : `👑 ${esc(p)}`).join(' · ')}</span></div>`).join('')}</div>
    <button class="btn ghost" onclick="bhShuffle()">🔀 לערבב קבוצות</button>
    <button class="btn gold" onclick="bhStart()">יאללה, מתחילים</button>
    <p class="note">טלפון אחד: בשלבים הסודיים מעבירים את הטלפון לקפטן של כל קבוצה, והוא מחליט עם הקבוצה בלחישה.</p>`);
  }
  function split(k) { const s = shuffle(S.players), out = Array.from({ length: k }, () => []); s.forEach((p, i) => out[i % k].push(p)); return out; }
  window.bhT = k => { G.bhT = k; G.bhTeams = split(k); setup(); };
  window.bhLen = l => { G.bhLen = l; setup(); };
  window.bhShuffle = () => { G.bhTeams = split(G.bhT); setup(); };
  window.bhResume = () => { B = LS.get('bh', null); if (!B) return setup(); toast('ממשיכים מאיפה שעצרתם'); roundStart(true); };

  window.bhStart = () => {
    const k = G.bhT;
    B = {
      teams: G.bhTeams.map((ps, i) => ({ ...TEAMS[i], ps, cash: 1000, hqs: 3, out: 0, skip: 0, cards: [], debt: 0 })),
      cities: CITIES.map(([n, lv, inc, sp]) => ({ n, lv, inc, sp: sp || '', own: -1, sold: 0 })),
      round: 0, max: G.bhLen === 'short' ? 4 : (k === 4 ? 5 : 6), news: {}, market: [], jlm: 0, log: []
    };
    // כל קבוצה מקבלת עיירה אחת מרמה 1
    shuffle(B.cities.filter(c => c.lv === 0)).slice(0, k).forEach((c, i) => { c.own = i; });
    refillMarket();
    save();
    const lines = B.teams.map((t, i) => `<li><b>${t.ic} ${t.n}</b>: המטה, 3 חיילים, 1,000 ₪ ו${esc(B.cities.find(c => c.own === i).n)}</li>`).join('');
    R(`${top('בעל הבית')}<div class="card g"><h2 class="disp">מתחילים!</h2><ul class="bh-ul">${lines}</ul>
    <p class="hint">הכסף של כל קבוצה סודי. כולם רואים רק אם היא "עשירים", "בסדר" או "על הפנים".</p></div>
    ${board()}<button class="btn gold" onclick="bhRound()">לסיבוב הראשון</button>`);
  };
  function refillMarket() { const keys = Object.keys(CARDS); while (B.market.length < 3) B.market.push(rnd(keys)); }

  /* ---------- 1. משכורת ומבזק ---------- */
  window.bhRound = () => { B.round++; roundStart(false); };
  function roundStart(resumed) {
    if (!resumed) {
      B.news = B.round === 1 ? NEWS[6] : rnd(NEWS);
      B.frozen = []; B.plans = {};
      B.teams.forEach((t, i) => {
        if (t.out) return;
        let inc = 200 + (B.news.gift || 0);
        B.cities.filter(c => c.own === i).forEach(c => { inc += cityInc(c); if (c.n === 'תל אביב') inc -= 50; if (c.n === 'מצפה רמון') c.sold++; });
        t.cash += inc; t.lastInc = inc;
        if (t.debt) { // החזר הלוואה
          if (t.cash >= t.debt) { t.cash -= t.debt; t.debtMsg = `החזרתם הלוואה של ${nis(t.debt)}`; }
          else { const c = B.cities.filter(x => x.own === i).sort((a, b) => b.inc - a.inc)[0]; if (c) { c.own = -1; c.sold = 0; } t.debtMsg = c ? `לא היה לכם כסף להחזיר את ההלוואה, ו${c.n} עברה לבנק` : 'לא היה לכם כסף להחזיר את ההלוואה'; t.cash = Math.max(0, t.cash - t.debt); t.skip = Math.max(t.skip, 2); }
          t.debt = 0;
        }
        // חבילת סיוע
        if (!B.cities.some(c => c.own === i) && t.cash < 200) { t.cash += 400; t.aid = 1; } else t.aid = 0;
      });
      save();
    }
    R(`${top('מבזק')}<div class="card g bh-news"><span class="bh-tag">📰 מבזק · סיבוב ${B.round}</span><h2 class="disp">${B.news.t}</h2><p>${B.news.d}</p></div>
    <p class="note">💰 כל הקבוצות קיבלו משכורת: 200 ₪ מהמטה ועוד ההכנסות מהערים. הסכומים סודיים.${B.teams.some(t => t.aid && !t.out) ? ' 🛟 קבוצה בלי ערים ובלי כסף קיבלה חבילת סיוע של 400 ₪.' : ''}</p>
    ${board()}<button class="btn gold" onclick="bhAuction()">למכרז 🔨</button>`);
  }

  /* ---------- 2. מכרז סגור ---------- */
  window.bhAuction = () => {
    const free = B.cities.filter(c => c.own < 0);
    if (!free.length) { toast('אין ערים פנויות. עוברים להחלטות'); return secretStart(); }
    const lvs = [...new Set(free.map(c => c.lv))].sort().slice(0, 2);
    B.lots = shuffle(free.filter(c => lvs.includes(c.lv))).slice(0, 2).map(c => c.n);
    B.bids = {}; B.bidQ = live().map(t => B.teams.indexOf(t));
    R(`${top('מכרז')}<div class="card g"><span class="bh-tag">🔨 מכרז סגור</span><h2 class="disp">${B.lots.map(esc).join(' · ')}</h2>
    <p>כל קפטן מציע בסוד על כל עיר. המינימום הוא פי 2 מההכנסה של העיר. ההצעה הגבוהה זוכה ומשלמת. אפשר להציע רק על עיר שאתם רשאים לעלות אליה בסולם.</p></div>
    ${board()}<button class="btn gold" onclick="bhBidNext()">להעביר לקפטן הראשון</button>`);
  };
  window.bhBidNext = () => {
    if (!B.bidQ.length) return auctionReveal();
    const ti = B.bidQ[0];
    capPass(ti, 'מכרז', () => bidScreen(ti));
  };
  function bidScreen(ti) {
    const t = tm(ti);
    G.bhBid = G.bhBid && G.bhBid.ti === ti ? G.bhBid : { ti, v: B.lots.map(() => 0) };
    const total = G.bhBid.v.reduce((a, b) => a + b, 0);
    R(`${top(tName(ti))}${cashBox(ti)}
    ${B.lots.map((n, k) => { const c = B.cities.find(x => x.n === n), ok = canLv(ti, c.lv), min = c.inc * 2;
      return `<div class="bh-lot"><b>${LV[c.lv].st} ${esc(n)}</b><small>${c.inc} ₪ לסיבוב${c.sp ? ' · ' + esc(c.sp) : ''}</small>${ok ? stepper(`bhBidSet(${k},`, G.bhBid.v[k], min, 50) : '<span class="note">🔒 צריך קודם עיר מהרמה שמתחת</span>'}</div>`; }).join('')}
    <p class="note">סה"כ הצעות: ${nis(total)}${total > t.cash ? ' · <b class="bh-bad">אין לכם מספיק כסף</b>' : ''}</p>
    <button class="btn gold" ${total > t.cash ? 'disabled' : ''} onclick="bhBidDone()">לנעול הצעה 🔒</button>`);
  }
  window.bhBidSet = (k, v) => { G.bhBid.v[k] = v; bidScreen(G.bhBid.ti); };
  window.bhBidDone = () => { const ti = G.bhBid.ti; B.bids[ti] = G.bhBid.v.slice(); G.bhBid = null; B.bidQ.shift(); save(); cover(B.bidQ.length ? 'להעביר לקפטן הבא' : 'לחשיפת המכרז', 'bhBidNext()'); };
  function auctionReveal() {
    const res = B.lots.map((n, k) => {
      const c = B.cities.find(x => x.n === n);
      const bs = Object.entries(B.bids).map(([ti, v]) => [+ti, v[k]]).filter(x => x[1] >= c.inc * 2 && tm(x[0]).cash >= x[1]).sort((a, b) => b[1] - a[1]);
      if (!bs.length) return `<li>${esc(n)}: אף אחד לא הציע. העיר נשארת פנויה.</li>`;
      let win = bs[0]; const tie = bs.filter(x => x[1] === win[1]);
      if (tie.length > 1) win = rnd(tie); // תיקו: הגרלה (באב טיפוס, במקום שאלה מהירה)
      c.own = win[0]; tm(win[0]).cash -= win[1];
      return `<li><b>${esc(n)}</b> ← ${tName(win[0])} ב־${nis(win[1])}${tie.length > 1 ? ' (תיקו, הוכרע בהגרלה)' : ''}</li>`;
    });
    save();
    R(`${top('תוצאות המכרז')}<div class="card g"><span class="bh-tag">🔨 נמכר!</span><ul class="bh-ul">${res.join('')}</ul></div>${board()}
    <button class="btn gold" onclick="bhSecret()">להחלטות הסודיות 🤫</button>`);
  }

  /* ---------- 3. החלטות בסוד ---------- */
  function secretStart() { B.secQ = live().map(t => B.teams.indexOf(t)); save(); window.bhSecretNext(); }
  window.bhSecret = secretStart;
  window.bhSecretNext = () => {
    if (!B.secQ.length) return battlesStart();
    const ti = B.secQ[0];
    capPass(ti, 'החלטות סודיות', () => { G.bhP = { ti, sold: {}, target: null, bet: 0, merc: 0, allin: 0, bought: 0 }; tm(ti).skip ? rescue(ti) : plan(); });
  };
  function rescue(ti) {
    const q = triviaQ();
    G.bhRes = q;
    R(`${top(tName(ti))}<div class="card g"><span class="bh-tag">🚫 אתם מושבתים (${tm(ti).skip} תורות)</span><h2>שאלת הצלה: תשובה נכונה מחזירה לכם את התור</h2><p class="q">${esc(q.q)}</p></div>
    <div class="bh-ans">${q.opts.map((o, k) => `<button class="btn ghost" onclick="bhRescue(${k})">${esc(o)}</button>`).join('')}</div>`);
  }
  window.bhRescue = k => {
    const t = tm(G.bhP.ti), ok = G.bhRes.opts[k] === G.bhRes.a;
    if (ok) { t.skip = 0; toast('✅ נכון! התור שלכם חזר'); } else toast(`❌ התשובה: ${G.bhRes.a}`);
    plan();
  };
  function plan() {
    const P = G.bhP, ti = P.ti, t = tm(ti);
    const mine = B.cities.filter(c => c.own === ti);
    const sp = soldPrice(), spend = spent();
    const left = t.cash - spend;
    const targets = targetList(ti);
    const tg = P.target;
    const lvl = tg ? (tg.hq != null ? HQ_LV : LV[tg.lv]) : null;
    R(`${top(tName(ti))}${cashBox(ti, left)}
    ${B.news.noSold ? '<p class="note">🪧 שביתה: אי אפשר לקנות חיילים בסיבוב הזה</p>' : `<h2 class="sec">🛡 חיילים להגנה (${sp} ₪ לחייל)</h2>
    <div class="bh-list">${[{ n: 'המטה', hq: 1, sold: t.hqs }].concat(mine).map(c => { const key = c.hq ? '#hq' : c.n; return `<div class="bh-li"><span><b>${c.hq ? '🏢 ' : ''}${esc(c.n)}</b><small>יש ${c.hq ? t.hqs : c.sold}${P.sold[key] ? ` + ${P.sold[key]}` : ''}</small></span>${stepper(`bhSold('${esc(key)}',`, P.sold[key] || 0, 0, 1, 0, 6)}</div>`; }).join('')}</div>`}
    <h2 class="sec">🃏 קלפי קומבינה <small class="note">(עד 2 ביד)</small></h2>
    <div class="bh-cards">${B.market.map((k, i) => `<button class="bh-card" ${t.cards.length >= 2 || P.bought || cardPrice(k) > left ? 'disabled' : ''} onclick="bhBuy(${i})"><i>${CARDS[k].ic}</i><b>${CARDS[k].n}</b><small>${CARDS[k].d}</small><em>${cardPrice(k) ? cardPrice(k) + ' ₪' : 'חינם'}</em></button>`).join('')}</div>
    ${t.cards.length ? `<p class="note">ביד שלכם: ${t.cards.map((k, i) => CARDS[k].now ? `<button class="chip bh-play" onclick="bhPlay(${i})">${CARDS[k].ic} ${CARDS[k].n} · להפעיל</button>` : `<span class="chip">${CARDS[k].ic} ${CARDS[k].n}</span>`).join(' ')}</p>` : ''}
    <h2 class="sec">🎯 מטרה לסיבוב הזה</h2>
    ${t.skip ? `<p class="note">🚫 אתם מושבתים בסיבוב הזה ולא תוקפים. נשארו ${t.skip} תורות.</p>` : `<div class="bh-list">
      <button class="bh-li bh-tg ${!tg ? 'on' : ''}" onclick="bhTarget(-1)"><span><b>😴 שקט תעשייתי</b><small>לא תוקפים ומקבלים 150 ₪</small></span></button>
      ${targets.map((x, k) => `<button class="bh-li bh-tg ${tg && tg.key === x.key ? 'on' : ''}" onclick="bhTarget(${k})"><span><b>${x.hq != null ? '🏢 המטה של ' + tName(x.hq) : `${LV[x.lv].st} ${esc(x.n)} (${tName(x.own)})`}</b><small>${x.hq != null ? `🛡${tm(x.hq).hqs} +2 הגנה · 2 מתוך 3 אתגרים` : `🛡${x.sold} +${LV[x.lv].def} הגנה · ${x.inc} ₪ לסיבוב`} · מינימום ${nis((x.hq != null ? HQ_LV : LV[x.lv]).bet)}</small></span></button>`).join('')}
      ${!targets.length ? '<p class="note">אין עדיין ערים של יריבים שאתם יכולים לתקוף. צריך לטפס בסולם (מכרזים).</p>' : ''}
      ${B.round < 3 ? '<p class="note">🏢 התקפה על מטה אפשרית מסיבוב 3, ורק למי שמחזיק כרך.</p>' : ''}
    </div>`}
    ${tg ? `<h2 class="sec">💰 ההימור שלכם</h2>${stepper('bhBet(', P.bet, lvl.bet, 50, lvl.bet, Math.max(lvl.bet, t.cash - spendNoBet()))}
      <h2 class="sec">⚔️ שכירי חרב להתקפה (${sp} ₪, עד 3)</h2>${B.news.noSold ? '<p class="note">שביתה: אין שכירי חרב</p>' : stepper('bhMerc(', P.merc, 0, 1, 0, 3)}
      ${t.cards.includes('allin') ? `<label class="bh-chk"><input type="checkbox" ${P.allin ? 'checked' : ''} onchange="bhAllin(this.checked)"> ⚡ להפעיל "הכל או כלום" (הבנק מכפיל את הקופה)</label>` : ''}` : ''}
    <button class="btn gold" ${left < 0 ? 'disabled' : ''} onclick="bhPlanDone()">${left < 0 ? 'אין מספיק כסף' : 'לנעול החלטות 🔒'}</button>`);
  }
  const spendNoBet = () => { const P = G.bhP; const n = Object.values(P.sold).reduce((a, b) => a + b, 0) + P.merc; return n * soldPrice() + (P.bought || 0); };
  const spent = () => spendNoBet() + (G.bhP.target ? G.bhP.bet : 0);
  function targetList(ti) {
    const out = B.cities.filter(c => c.own >= 0 && c.own !== ti && !tm(c.own).out && canLv(ti, c.lv)).map(c => ({ ...c, key: c.n }));
    if (B.round >= 3 && owns(ti, 3)) B.teams.forEach((t, i) => { if (i !== ti && !t.out) out.push({ hq: i, key: '#hq' + i }); });
    return out;
  }
  window.bhSold = (key, v) => { G.bhP.sold[key] = v; plan(); };
  window.bhTarget = k => {
    const P = G.bhP;
    if (k < 0) { P.target = null; P.bet = 0; P.merc = 0; return plan(); }
    P.target = targetList(P.ti)[k];
    const min = (P.target.hq != null ? HQ_LV : LV[P.target.lv]).bet;
    P.bet = Math.max(P.bet, min); plan();
  };
  window.bhBet = v => { G.bhP.bet = v; plan(); };
  window.bhMerc = v => { G.bhP.merc = v; plan(); };
  window.bhAllin = v => { G.bhP.allin = v ? 1 : 0; plan(); };
  window.bhBuy = i => {
    const P = G.bhP, t = tm(P.ti), k = B.market[i];
    t.cards.push(k); P.bought = cardPrice(k); B.market.splice(i, 1); refillMarket();
    toast(`${CARDS[k].ic} ${CARDS[k].n} אצלכם ביד`); plan();
  };
  window.bhPlay = i => {
    const P = G.bhP, t = tm(P.ti), k = t.cards[i];
    const others = live().map(x => B.teams.indexOf(x)).filter(x => x !== P.ti);
    if (k === 'loan') { t.cards.splice(i, 1); t.cash += 500; t.debt = (t.debt || 0) + 700; toast('🏦 קיבלתם 500 ₪. בסיבוב הבא מחזירים 700'); return plan(); }
    if (k === 'tax') {
      t.cards.splice(i, 1);
      const eil = B.cities.find(c => c.n === 'אילת').own;
      const rich = live().map(x => B.teams.indexOf(x)).filter(x => x !== eil).sort((a, b) => tm(b).cash - tm(a).cash)[0];
      if (rich == null) { toast('אין על מי להטיל מס'); return plan(); }
      const fee = Math.round(tm(rich).cash * .2); tm(rich).cash -= fee;
      B.log.push(`💸 מס הכנסה: ${tName(rich)} שילמו ${nis(fee)}`);
      toast(rich === P.ti ? `💸 אופס, אתם העשירים. שילמתם ${nis(fee)}` : `💸 ${tName(rich)} שילמו ${nis(fee)} מס`); return plan();
    }
    // קלפים שצריך לבחור בהם קבוצה
    G.bhPick = i;
    R(`${top(CARDS[k].ic + ' ' + CARDS[k].n)}<div class="card g"><h2>על איזו קבוצה?</h2></div>${others.map(o => `<button class="btn ghost" onclick="bhPickT(${o})">${tName(o)}</button>`).join('')}<button class="btn ghost" onclick="bhPlanBack()">ביטול</button>`);
  };
  window.bhPlanBack = () => plan();
  window.bhPickT = o => {
    const P = G.bhP, t = tm(P.ti), k = t.cards[G.bhPick];
    t.cards.splice(G.bhPick, 1);
    if (k === 'freeze') { B.frozen.push(o); toast(`🧊 ${tName(o)} מוקפאים בסיבוב הזה`); return plan(); }
    if (k === 'spy') {
      R(`${top('👂 מודיע')}<div class="card g"><p class="hint">רק אתם רואים את זה</p><h2 class="disp">${tName(o)}</h2><div class="q huge">${nis(tm(o).cash)}</div><p>${tm(o).cards.length ? 'ויש להם ביד ' + tm(o).cards.length + ' קלפים' : 'ואין להם קלפים ביד'}</p></div><button class="btn gold" onclick="bhPlanBack()">חזרה להחלטות</button>`);
    }
  };
  window.bhPlanDone = () => {
    const P = G.bhP, t = tm(P.ti);
    const n = Object.values(P.sold).reduce((a, b) => a + b, 0);
    t.cash -= n * soldPrice() + P.merc * soldPrice() + (P.bought || 0);
    Object.entries(P.sold).forEach(([k, v]) => { if (k === '#hq') t.hqs += v; else B.cities.find(c => c.n === k).sold += v; });
    if (!P.target && !t.skip) t.cash += 150;
    B.plans[P.ti] = P.target && !t.skip ? { key: P.target.key, hq: P.target.hq, bet: P.bet, merc: P.merc, allin: P.allin } : null;
    if (t.skip && !P.target) { /* מושבתים: התור נספר */ t.skipUsed = 1; }
    G.bhP = null; B.secQ.shift(); save();
    cover(B.secQ.length ? 'להעביר לקפטן הבא' : 'לקרבות! ⚔️', 'bhSecretNext()');
  };

  /* ---------- 4. קרבות ---------- */
  function battlesStart() {
    B.teams.forEach(t => { if (t.skipUsed) { t.skip = Math.max(0, t.skip - 1); t.skipUsed = 0; } });
    B.bQ = Object.keys(B.plans).map(Number).filter(i => B.plans[i]).sort((a, b) => tm(a).cash - tm(b).cash);
    save(); nextBattle();
  }
  function nextBattle() {
    if (!B.bQ.length) return summary();
    const ai = B.bQ.shift(), pl = B.plans[ai], a = tm(ai);
    if (a.out) return nextBattle();
    if (B.frozen.includes(ai)) { return R(`${top('הקפאה')}<div class="card g"><h2 class="disp">🧊 ${tName(ai)} מוקפאים</h2><p>מישהו הפעיל עליכם קלף הקפאה. ההתקפה שלכם מבוטלת, והכסף חוזר אליכם.</p></div><button class="btn gold" onclick="bhNextB()">להמשך</button>`); }
    let city = null, di;
    if (pl.hq != null) { di = pl.hq; if (tm(di).out) return skipB(`${tName(di)} כבר יצאו מהעסק. ההתקפה מבוטלת.`); }
    else { city = B.cities.find(c => c.n === pl.key); di = city.own; if (di === ai) return skipB(`${esc(city.n)} כבר שלכם. ההתקפה מבוטלת.`); if (di < 0 || tm(di).out) return skipB(`${esc(city.n)} כבר לא של אף קבוצה. ההתקפה מבוטלת.`); }
    const bet = Math.min(pl.bet, a.cash);
    if (bet <= 0) return skipB(`ל${tName(ai)} אין כסף להימור. ההתקפה מבוטלת.`);
    a.cash -= bet;
    G.bhB = { ai, di, city: city ? city.n : null, hq: pl.hq != null, pot: bet, aIn: bet, dIn: 0, merc: pl.merc, allin: pl.allin, wins: [0, 0], games: [] };
    if (pl.allin) { const k = a.cards.indexOf('allin'); if (k >= 0) a.cards.splice(k, 1); else G.bhB.allin = 0; }
    save(); defenderTurn();
  }
  window.bhNextB = () => nextBattle();
  function skipB(msg) { R(`${top('קרבות')}<div class="card g"><p>${msg}</p></div><button class="btn gold" onclick="bhNextB()">להמשך</button>`); }
  const where = b => b.hq ? `המטה של ${tName(b.di)}` : esc(b.city);
  function defenderTurn() {
    const b = G.bhB, d = tm(b.di);
    const lv = b.hq ? HQ_LV : LV[B.cities.find(c => c.n === b.city).lv];
    R(`${top('מבצע השתלטות')}<div class="card g bh-vs"><span class="bh-tag">⚔️ ${lv.st} ${where(b)}</span>
    <h2 class="disp">${tName(b.ai)} רוצים להשתלט על ${where(b)}</h2>
    <div class="bh-pot">הימור התוקפים<b>${nis(b.aIn)}</b>${b.allin ? '<small>⚡ הכל או כלום: הבנק מכפיל את הקופה</small>' : ''}</div>
    <p>${tName(b.di)}, מה עושים?</p></div>
    ${d.cards.includes('shield') ? `<button class="btn ok" onclick="bhDef('shield')">🛡️ להפעיל מגן ולבטל את ההתקפה</button>` : ''}
    <button class="btn gold" onclick="bhDef('call')">✋ מקבלים: שמים ${nis(Math.min(b.aIn, d.cash))}${d.cash < b.aIn ? ' (כל מה שיש)' : ''}</button>
    ${d.cash > b.aIn ? `<button class="btn pink" onclick="bhDef('double')">✌️ מכפילים: שמים ${nis(Math.min(b.aIn * 2, d.cash))}</button>` : ''}
    ${b.hq ? '' : `<button class="btn ghost" onclick="bhDef('fold')">🏳️ מוותרים על ${esc(b.city)} בלי קרב</button>`}`);
  }
  window.bhDef = m => {
    const b = G.bhB, a = tm(b.ai), d = tm(b.di);
    if (m === 'shield') { d.cards.splice(d.cards.indexOf('shield'), 1); a.cash += b.aIn; save(); return skipB(`🛡️ ${tName(b.di)} הפעילו מגן. ההתקפה בוטלה, ו${tName(b.ai)} קיבלו את ההימור בחזרה.`); }
    if (m === 'fold') { a.cash += b.aIn; transfer(b, b.ai); save(); return skipB(`🏳️ ${tName(b.di)} ויתרו. ${esc(b.city)} עוברת ל${tName(b.ai)} בלי קרב, וההימור חוזר.`); }
    const put = Math.min(m === 'double' ? b.aIn * 2 : b.aIn, d.cash);
    d.cash -= put; b.dIn = put; b.pot += put;
    if (put > b.aIn) {
      const need = put - b.aIn;
      return R(`${top('הכפלה!')}<div class="card g"><h2 class="disp">✌️ ${tName(b.di)} הכפילו</h2><p>${tName(b.ai)}, כדי להמשיך צריך להוסיף ${nis(need)}. אם נסוגים, ההימור שלכם הולך למגינים.</p></div>
      ${a.cash >= need ? `<button class="btn gold" onclick="bhMatch(1)">💪 משווים (${nis(need)})</button>` : `<p class="note">אין לכם ${nis(need)}. אפשר להמשיך עם כל מה שיש (${nis(a.cash)}).</p><button class="btn gold" onclick="bhMatch(1)">💪 הכל פנימה</button>`}
      <button class="btn ghost" onclick="bhMatch(0)">🏃 נסוגים</button>`);
    }
    save(); wheel();
  };
  window.bhMatch = yes => {
    const b = G.bhB, a = tm(b.ai), d = tm(b.di);
    if (!yes) { d.cash += b.pot; lostTurns(b.ai, b.aIn); save(); return skipB(`🏃 ${tName(b.ai)} נסוגו. ${tName(b.di)} לוקחים קופה של ${nis(b.pot)}.`); }
    const add = Math.min(b.dIn - b.aIn, a.cash); a.cash -= add; b.aIn += add; b.pot += add; save(); wheel();
  };

  /* גלגל הקרב */
  function wheel(spun) {
    const b = G.bhB;
    if (!spun) b.type = rnd(BATTLES).id;
    const bt = BATTLES.find(x => x.id === b.type);
    const jl = B.cities.find(c => c.n === 'ירושלים').own, jUse = !B.jlm && (jl === b.ai || jl === b.di);
    const rr = [b.ai, b.di].filter(i => tm(i).cards.includes('reroll'));
    R(`${top(b.hq ? `מבצע על המטה · ${b.wins[0]}:${b.wins[1]}` : 'גלגל הקרב')}<div class="card g bh-wheel"><div class="bh-spin">${BATTLES.map(x => `<i class="${x.id === b.type ? 'on' : ''}">${x.ic}</i>`).join('')}</div>
    <span class="bh-tag">הקופה: ${nis(b.pot)}</span><h2 class="disp">${bt.ic} ${bt.n}</h2><p>${tName(b.ai)} נגד ${tName(b.di)} על ${where(b)}</p></div>
    ${rr.map(i => `<button class="btn ghost" onclick="bhReroll(${i})">🔄 ${tName(i)}: הגרלה חוזרת</button>`).join('')}
    ${jUse ? `<button class="btn ghost" onclick="bhJlm()">👑 ${tName(jl)} (ירושלים): לבחור סוג קרב</button>` : ''}
    <button class="btn gold" onclick="bhPlayB()">יאללה, לקרב!</button>`);
  }
  window.bhReroll = i => { const c = tm(i).cards; c.splice(c.indexOf('reroll'), 1); const b = G.bhB; let n; do n = rnd(BATTLES).id; while (n === b.type); b.type = n; wheel(true); };
  window.bhJlm = () => { R(`${top('👑 ירושלים')}<div class="card g"><h2>בוחרים סוג קרב (פעם אחת במשחק)</h2></div>${BATTLES.map(x => `<button class="btn ghost" onclick="bhJlmPick('${x.id}')">${x.ic} ${x.n}</button>`).join('')}`); };
  window.bhJlmPick = id => { B.jlm = 1; G.bhB.type = id; wheel(true); };

  /* ---------- מיני משחקים. כל אחד מחזיר ניקוד 0–5 לכל צד ---------- */
  window.bhPlayB = () => { const b = G.bhB; b.raw = [0, 0]; b.side = 0; ({ trivia: trivStart, charades: wordStart, show: wordStart, dare: dareStart, tt: ttStart })[b.type](); };
  const lvOf = b => b.hq ? HQ_LV : LV[B.cities.find(c => c.n === b.city).lv];
  const sideT = s => s === 0 ? G.bhB.ai : G.bhB.di;

  function triviaQ() {
    const all = (window.TRIVIA_CATS || []).flatMap(c => c.q);
    const line = draw('bhTriv', all).split('|');
    return { q: line[0], a: line[1], opts: shuffle(line.slice(1)) };
  }
  function trivStart() { const b = G.bhB; b.qn = 0; b.raw[b.side] = 0; R(`${top('🧠 טריוויה')}<div class="card g"><h2 class="disp">${tName(sideT(b.side))}</h2><p>5 שאלות, ${lvOf(b).tq} שניות לכל שאלה. רק הקבוצה הזאת עונה.</p></div><button class="btn gold" onclick="bhTQ()">מוכנים</button>`); }
  window.bhTQ = () => {
    const b = G.bhB, q = triviaQ(); b.q = q;
    R(`${top(`🧠 ${tName(sideT(b.side))} · ${b.qn + 1}/5`)}<div class="card g"><div class="bh-timer" id="bht">${lvOf(b).tq}</div><p class="q">${esc(q.q)}</p></div>
    <div class="bh-ans">${q.opts.map((o, k) => `<button class="btn ghost" onclick="bhTA(${k})">${esc(o)}</button>`).join('')}</div>`);
    timer(lvOf(b).tq, l => { const e = $('#bht'); if (e) e.textContent = l; }, () => bhTA(-1));
  };
  window.bhTA = k => {
    stopTimer(); const b = G.bhB, ok = k >= 0 && b.q.opts[k] === b.q.a;
    if (ok) b.raw[b.side]++;
    b.qn++;
    toast(ok ? '✅ נכון!' : `❌ ${b.q.a}`);
    if (b.qn < 5) return setTimeout(bhTQ, 700);
    if (b.side === 0) { b.side = 1; return setTimeout(trivStart, 700); }
    setTimeout(() => battleEnd(b.raw[0], b.raw[1]), 700);
  };

  function wordPool() {
    const b = G.bhB;
    if (b.type === 'charades') return C.charades || [];
    const W = C.words || {}; return Object.keys(W).filter(k => k !== 'adult' && !/18|adult/.test(k)).flatMap(k => W[k].w);
  }
  function wordStart() {
    const b = G.bhB, isCh = b.type === 'charades';
    b.cnt = 0;
    R(`${top(isCh ? '🎭 פנטומימה' : '🎤 שואו טיים')}<div class="card g"><h2 class="disp">${tName(sideT(b.side))}</h2>
    <p>שחקן אחד ${isCh ? 'מציג בלי מילים' : 'מסביר בלי להגיד את המילה'}, והקבוצה שלו מנחשת. ${lvOf(b).tw} שניות. כל 2 מילים = נקודה.</p></div>
    <button class="btn gold" onclick="bhW0()">מוכנים, להתחיל</button>`);
  }
  window.bhW0 = () => {
    const b = G.bhB, pool = wordPool(); b.w = draw('bhW' + b.type, pool);
    R(`${top(`${tName(sideT(b.side))}`)}<div class="card g"><div class="bh-timer" id="bht">${lvOf(b).tw}</div><div class="q huge" id="bhw">${esc(b.w)}</div><p class="hint">ניחשו: <b id="bhc">0</b></p></div>
    <button class="btn ok" onclick="bhW(1)">✓ ניחשו</button><button class="btn ghost" onclick="bhW(0)">דלג</button>`);
    timer(lvOf(b).tw, l => { const e = $('#bht'); if (e) e.textContent = l; }, wordEnd);
  };
  window.bhW = ok => {
    const b = G.bhB; if (ok) { b.cnt++; beep(880, .08); }
    b.w = draw('bhW' + b.type, wordPool());
    const w = $('#bhw'), c = $('#bhc'); if (w) w.textContent = b.w; if (c) c.textContent = b.cnt;
  };
  function wordEnd() {
    const b = G.bhB; b.raw[b.side] = Math.min(5, Math.ceil(b.cnt / 2));
    if (b.side === 0) { b.side = 1; R(`${top('הזמן נגמר')}<div class="card g"><h2>${tName(b.ai)} ניחשו ${b.cnt} מילים</h2></div><button class="btn gold" onclick="bhWNext()">תורם של ${tName(b.di)}</button>`); }
    else battleEnd(b.raw[0], b.raw[1]);
  }
  window.bhWNext = () => wordStart();

  function dareStart() { const b = G.bhB; b.rung = 0; b.side = 0; dareCard(); }
  function dareCard() {
    const b = G.bhB, lvl = Math.min(2, lvOf(b).dare + Math.floor(b.rung / 2));
    const d = draw('bhD' + lvl, (C.gDare || [[]])[lvl] || C.gDare[0]);
    R(`${top(`🔥 סולם חובה · שלב ${Math.floor(b.rung / 2) + 1}/3`)}<div class="card g"><span class="bh-tag">${tName(sideT(b.side))} שולחים שחקן</span><p class="q">${esc(d)}</p><p class="hint">מי שמסרבת ראשונה מפסידה. אחרי כל סבב החובה מתחממת.</p></div>
    <button class="btn ok" onclick="bhDare(1)">💪 ביצעו</button><button class="btn no" onclick="bhDare(0)">🐔 מסרבים</button>`);
  }
  window.bhDare = ok => {
    const b = G.bhB;
    if (!ok) { const r = [0, 0]; r[1 - b.side] = 4; return battleEnd(r[0], r[1]); }
    b.rung++; b.side = 1 - b.side;
    if (b.rung >= 6) return battleEnd(2, 2);
    dareCard();
  };

  function ttStart() { const b = G.bhB; b.side = 0; ttCard(); }
  function ttCard() {
    const b = G.bhB, topic = draw('bhTT', C.ttTopics || ['על עצמך']);
    R(`${top('🕵️ שקר אחד')}<div class="card g"><span class="bh-tag">${tName(sideT(b.side))} מספרים</span><p>שחקן אחד מהקבוצה מספר שתי אמיתות ושקר אחד על:</p><p class="q">${esc(topic)}</p><p class="hint">${tName(sideT(1 - b.side))} צריכים לזהות את השקר. זיהוי = 4 נקודות.</p></div>
    <button class="btn ok" onclick="bhTT(1)">🎯 זיהו את השקר</button><button class="btn ghost" onclick="bhTT(0)">😈 לא זיהו</button>`);
  }
  window.bhTT = hit => {
    const b = G.bhB; if (hit) b.raw[1 - b.side] += 4;
    if (b.side === 0) { b.side = 1; return ttCard(); }
    battleEnd(b.raw[0], b.raw[1]);
  };

  /* ---------- סוף קרב ---------- */
  function battleEnd(ra, rd) {
    stopTimer();
    const b = G.bhB, lv = lvOf(b), a = tm(b.ai), d = tm(b.di);
    const city = b.city ? B.cities.find(c => c.n === b.city) : null;
    const dSold = Math.min(3, b.hq ? d.hqs : city.sold), aSold = Math.min(3, b.merc);
    const A = ra + aSold, D = rd + dSold + lv.def;
    const aWin = A > D;
    b.games.push(aWin ? 0 : 1);
    if (b.hq) {
      b.wins[aWin ? 0 : 1]++;
      if (b.wins[0] < 2 && b.wins[1] < 2) {
        return R(`${top(`מבצע על המטה · ${b.wins[0]}:${b.wins[1]}`)}${scoreCard(ra, rd, aSold, dSold, lv, A, D)}<div class="card g"><h2>${aWin ? tName(b.ai) : tName(b.di)} לקחו את האתגר</h2><p>על המטה נלחמים 2 מתוך 3. ממשיכים לאתגר הבא.</p></div><button class="btn gold" onclick="bhHQnext()">לאתגר הבא</button>`);
      }
    }
    const win = b.hq ? (b.wins[0] >= 2 ? 0 : 1) : (aWin ? 0 : 1);
    const wi = win === 0 ? b.ai : b.di, li = win === 0 ? b.di : b.ai;
    const prize = b.pot * (b.allin ? 2 : 1);
    tm(wi).cash += prize;
    const lost = win === 0 ? b.dIn : b.aIn;
    const sk = lostTurns(li, lost);
    let msg = '';
    if (win === 0) msg = transfer(b, b.ai);
    if (win === 0 && city) city.sold = Math.min(3, b.merc);
    save();
    R(`${top('תוצאה')}${scoreCard(ra, rd, aSold, dSold, lv, A, D)}
    <div class="card g bh-res"><div class="bh-logo">${win === 0 ? '🏆' : '🛡️'}</div><h2 class="disp">${win === 0 ? `${tName(b.ai)} השתלטו על ${where(b)}!` : `${tName(b.di)} החזיקו מעמד!`}</h2>
    <p>${tName(wi)} לוקחים קופה של <b>${nis(prize)}</b>${b.allin ? ' (כולל הכפלה מהבנק)' : ''}.</p>${msg}
    ${sk ? `<p class="bh-bad">💸 ${tName(li)} הפסידו ${nis(lost)} ומושבתים ל־${sk} ${sk === 1 ? 'תור' : 'תורות'} התקפה.</p>` : ''}</div>
    <button class="btn gold" onclick="bhNextB()">${B.bQ.length ? 'לקרב הבא' : 'לסיכום הסיבוב'}</button>`);
  }
  window.bhHQnext = () => { wheel(); };
  function scoreCard(ra, rd, aS, dS, lv, A, D) {
    const b = G.bhB;
    return `<div class="bh-score"><div><b>${tName(b.ai)}</b><span>אתגר ${ra}</span><span>שכירי חרב +${aS}</span><em>${A}</em></div><div><b>${tName(b.di)}</b><span>אתגר ${rd}</span><span>חיילים +${dS} · הגנה +${lv.def}</span><em>${D}</em></div></div>`;
  }
  function lostTurns(ti, lost) {
    const t = tm(ti); let k = 0;
    if (lost >= 800 || t.cash < 0) k = 2; else if (lost >= 300) k = 1;
    if (t.cash < 0) t.cash = 0;
    if (k) t.skip = Math.min(2, Math.max(t.skip, k));
    return k;
  }
  function transfer(b, to) {
    if (!b.hq) { const c = B.cities.find(x => x.n === b.city); c.own = to; c.sold = 0; return ''; }
    const d = tm(b.di), t = tm(to);
    d.out = 1; t.cash += d.cash; d.cash = 0; t.cards = t.cards.concat(d.cards).slice(0, 3); d.cards = [];
    B.cities.forEach(c => { if (c.own === b.di) c.own = to; });
    return `<p><b>🏢 ${tName(b.di)} יצאו מהעסק!</b> כל הכסף והערים שלהם עברו ל${tName(to)}. השחקנים שלהם מצטרפים כ"יועצים" לקבוצה שהם בוחרים.</p>`;
  }

  /* ---------- 5. סיכום סיבוב וסוף משחק ---------- */
  function summary() {
    B.plans = {}; save();
    const alive = live();
    const end = alive.length <= 1 || B.round >= B.max;
    R(`${top(`סוף סיבוב ${B.round}`)}<div class="card g"><span class="bh-tag">📊 דירוג עושר</span><ul class="bh-ul">${B.teams.map((t, i) => `<li>${tName(i)}: ${t.out ? 'יצאו מהעסק' : `${tier(t.cash)} · ${B.cities.filter(c => c.own === i).length} ערים${t.skip ? ` · 🚫 מושבתים ${t.skip}` : ''}`}</li>`).join('')}</ul>
    ${B.log.length ? `<p class="hint">${B.log.splice(0).join('<br>')}</p>` : ''}</div>
    ${board()}
    <button class="btn gold" onclick="${end ? 'bhFinal()' : 'bhRound()'}">${end ? '👑 לטקס: מי בעל הבית?' : `לסיבוב ${B.round + 1}`}</button>`);
  }
  window.bhFinal = () => {
    B.done = 1; save();
    const alive = live().map(t => B.teams.indexOf(t));
    const ranked = B.teams.map((t, i) => i).sort((x, y) => (tm(y).out ? -1e9 : worth(y)) - (tm(x).out ? -1e9 : worth(x)));
    const champ = alive.length === 1 ? alive[0] : ranked[0];
    G.bhRev = 0; G.bhRank = ranked.slice().reverse(); G.bhChamp = champ; G.bhKO = alive.length === 1;
    finalStep();
  };
  function finalStep() {
    const r = G.bhRank, k = G.bhRev;
    const shown = r.slice(0, k);
    const done = k >= r.length;
    R(`${top('מי בעל הבית?')}<div class="card g bh-final"><span class="bh-tag">${G.bhKO ? '🏢 נשאר רק מטה אחד' : '💰 חושפים את הכסף הסודי'}</span>
    <ul class="bh-ul">${shown.map(i => `<li class="${done && i === G.bhChamp ? 'win' : ''}"><b>${tName(i)}</b> ${tm(i).out ? 'יצאו מהעסק' : `מזומן ${nis(tm(i).cash)} · שווי ${nis(worth(i))}`}</li>`).join('')}</ul>
    ${done ? `<div class="bh-logo">👑</div><h2 class="disp">${tName(G.bhChamp)}</h2><p>הם בעל הבית!</p>` : ''}</div>
    ${done ? `<button class="btn gold" onclick="bhAgain()">משחק חדש</button><button class="btn ghost" onclick="bhExit()">חזרה למשחקים</button>` : `<button class="btn gold" onclick="bhRev()">${k ? 'הבאים בתור...' : 'לחשוף את המקום האחרון'}</button>`}`);
    if (done) { beep(660, .15); setTimeout(() => beep(880, .3), 160); }
  }
  window.bhRev = () => { G.bhRev++; finalStep(); };
  window.bhAgain = () => { LS.set('bh', null); B = null; G.bhTeams = null; setup(); };

  /* ---------- עזרים לממשק ---------- */
  function capPass(ti, title, cont) {
    const t = tm(ti);
    G.bhCont = cont;
    R(`${top(title)}<div class="card g bh-pass" style="--tc:${t.c}"><p class="hint">מעבירים את הטלפון לקפטן של</p><div class="q huge">${t.ic} ${t.n}</div><p class="hint">👑 ${esc(t.ps[0])} ${t.ps.length > 1 ? 'והקבוצה' : ''}. כל השאר לא מסתכלים!</p></div>
    <button class="btn gold" onclick="bhCont()">זה אנחנו, להמשיך</button>`);
  }
  window.bhCont = () => G.bhCont();
  function cover(label, fn) {
    R(`${top('🤫')}<div class="card g bh-pass"><div class="bh-logo">🔒</div><h2>ננעל!</h2><p class="hint">לא להראות לאף אחד. מעבירים הלאה.</p></div><button class="btn gold" onclick="${fn}">${label}</button>`);
  }
  function cashBox(ti, left) {
    const t = tm(ti);
    return `<div class="bh-cash" style="--tc:${t.c}"><span>${t.ic} הקופה שלכם</span><b>${nis(left == null ? t.cash : left)}</b>${t.lastInc ? `<small>הכנסה בסיבוב הזה: ${nis(t.lastInc)}${t.debt ? ` · חוב: ${nis(t.debt)}` : ''}${t.debtMsg ? ' · ' + t.debtMsg : ''}</small>` : ''}</div>`;
  }
  function stepper(call, v, min, step, floor, max) {
    const lo = floor != null ? floor : 0;
    const dn = v <= lo ? lo : (v - step < min ? lo : v - step);
    const up = v < min ? min : v + step;
    return `<div class="bh-step"><button onclick="${call}${dn})" ${v <= lo ? 'disabled' : ''} aria-label="פחות">−</button><b>${step >= 50 || min >= 50 ? nis(v) : v}</b><button onclick="${call}${up})" ${max != null && up > max ? 'disabled' : ''} aria-label="יותר">+</button></div>`;
  }

  window.bhGame = () => { B = null; G.bhx = 1; gate('bh', 'round', setup); };
})();
