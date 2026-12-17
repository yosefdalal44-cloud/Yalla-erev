'use strict';
/* ================= חדר: כל אחד מהטלפון שלו =================
   המארגן פותח חדר ומקבל קוד + QR. החברים סורקים ומצטרפים מהדפדפן.
   המארגן הוא "המוח": הוא שומר את מצב המשחק ומשדר אותו לכולם, וכל שחקן שולח רק פעולות (הצבעה, תשובה, לחיצה).
   בחדר אחד אפשר לעבור בין כל המשחקים מכל המסלולים.
   חיבור בזמן אמת: Supabase Realtime (Broadcast + Presence), בלי טבלאות ובלי מסד נתונים.
   בלי הגדרות ב-room-config.js: מצב בדיקה שעובד רק בין לשוניות באותו מכשיר. */

const RT = window.YE_RT || {};
const rtLive = () => !!(RT.url && RT.key);
const loaded = {};
function loadScript(src) {
  return loaded[src] || (loaded[src] = new Promise((ok, bad) => {
    const s = document.createElement('script'); s.src = src; s.onload = ok;
    s.onerror = () => { delete loaded[src]; bad(new Error('load')); };
    document.head.appendChild(s);
  }));
}
const rid = () => Math.random().toString(36).slice(2, 10);
const fmtCode = c => c.slice(0, 3) + ' ' + c.slice(3);
// קישור בצורת /r/123456: מתאים בהמשך גם לפתיחה ישירה באפליקציה (Universal Links / App Links)
const webOrigin = () => window.YE_WEB_ORIGIN || location.origin;
const roomUrl = c => webOrigin() + '/r/' + c;

/* ---------- שכבת התקשורת ---------- */
async function rtOpen(code, me, onMsg, onPres, onUp) {
  if (rtLive()) {
    await loadScript('/vendor/supabase.js?v=14');
    const sb = window.YE_SB || (window.YE_SB = window.supabase.createClient(RT.url, RT.key, { auth: { persistSession: false, autoRefreshToken: false }, realtime: { params: { eventsPerSecond: 20 } } }));
    const ch = sb.channel('ye-room-' + code, { config: { broadcast: { self: false }, presence: { key: me.id } } });
    ch.on('broadcast', { event: 'm' }, ({ payload }) => onMsg(payload));
    ch.on('presence', { event: 'sync' }, () => onPres(Object.keys(ch.presenceState())));
    await new Promise((ok, bad) => {
      let first = true;
      const t = setTimeout(() => first && bad(new Error('timeout')), 12000);
      ch.subscribe(st => {
        if (st === 'SUBSCRIBED') {
          ch.track({ n: me.name, h: !!me.host });
          if (first) { first = false; clearTimeout(t); ok(); } else onUp();
        } else if (first && st === 'CHANNEL_ERROR') { first = false; clearTimeout(t); bad(new Error(st)); }
      });
    });
    return { send: p => ch.send({ type: 'broadcast', event: 'm', payload: p }), close: () => sb.removeChannel(ch) };
  }
  // מצב בדיקה: BroadcastChannel בין לשוניות, עם "נוכחות" מדומה
  const bc = new BroadcastChannel('ye-room-' + code), seen = {};
  const beat = () => bc.postMessage({ _p: me.id });
  const pres = () => { const now = Date.now(); onPres(Object.keys(seen).filter(k => now - seen[k] < 5000).concat(me.id)); };
  bc.onmessage = e => {
    const d = e.data;
    if (d._p) { const isNew = !seen[d._p] || Date.now() - seen[d._p] > 5000; seen[d._p] = Date.now(); if (isNew) pres(); return; }
    if (d._bye) { delete seen[d._bye]; pres(); return; }
    onMsg(d);
  };
  beat(); const iv = setInterval(() => { beat(); pres(); }, 1500);
  const bye = () => bc.postMessage({ _bye: me.id });
  addEventListener('pagehide', bye);
  return { send: p => bc.postMessage(p), close: () => { bye(); clearInterval(iv); bc.close(); removeEventListener('pagehide', bye); } };
}

/* ---------- מצב החדר ----------
   R = {role: host|player, code, me:{id,name}, s: state, online:[ids], conn, skew, ui:{}}
   s (משודר לכולם): {host, ph: open|closed, players:[{id,name}], game: null|id, g: מצב המשחק, on:[ids], now} */
let R = null;
const P = () => R.s.players;
const pName = id => { const p = R && R.s && R.s.players.find(x => x.id === id); return p ? p.name : ''; };
const nm = id => esc(pName(id));
/* לשון זכר/נקבה בחדר: כל משתתף מסמן גבר/אישה (לא חובה; בלי סימון מוצג "זכר/נקבה") */
const pgen = id => { const p = R && R.s && R.s.players.find(x => x.id === id); return p ? p.g : null; };
const rgc = (t, youId) => gx(t, pgen(youId), pgen(other(youId)));
const rgi = (id, m, f) => gx(`{${m}|${f}}`, pgen(id));
function roomGSel() {
  const g = LS.get('myG', null);
  return `<div class="gsel" role="radiogroup" aria-label="איך לפנות אליך">${[['m', 'גבר'], ['f', 'אישה']].map(([k, n]) => `<button type="button" role="radio" aria-checked="${g === k}" class="${g === k ? 'on' : ''}" onclick="LS.set('myG','${k}');this.parentNode.querySelectorAll('button').forEach(b=>{const on=b===this;b.classList.toggle('on',on);b.setAttribute('aria-checked',on)})">${n}</button>`).join('')}</div><p class="hint" style="margin:2px 0 0">כדי שהקלפים בזוגות יפנו אליך בלשון הנכונה</p>`;
}
const isOn = id => !R || R.online.includes(id) || (R.role !== 'host' && R.s && R.s.on && R.s.on.includes(id));
const amHost = () => !!R && R.role === 'host';
const myId = () => R.me.id;
const onIds = () => P().filter(p => p.id === R.s.host || isOn(p.id)).map(p => p.id);
const turnId = (i, list) => { const l = list || P().map(p => p.id); return l.length ? l[((i % l.length) + l.length) % l.length] : null; };
const flowStyle = 'style="background:var(--flow);box-shadow:0 6px 0 var(--flow-d)"';
const blueStyle = 'style="background:var(--blue);box-shadow:0 6px 0 #1d5bb0"';

const TRACK = {
  flow: { n: 'זורמת או לא זורמת', c: 'f', btn: `class="btn" ${flowStyle}` },
  groups: { n: 'קבוצות', c: 'g', btn: 'class="btn gold"' },
  couples: { n: 'זוגות', c: 'c', btn: 'class="btn pink"' },
  spicy: { n: 'זוגות 18+', c: 's', btn: 'class="btn"' }
};
const curGame = () => R && R.s && R.s.game ? RG[R.s.game] : null;
const curTrack = () => { const g = curGame(); return g ? g.tr : 'flow'; };
const mainBtn = (label, on, extra = '') => `<button ${TRACK[curTrack()].btn} onclick="${on}" ${extra}>${label}</button>`;
const ghostBtn = (label, on, extra = '') => `<button class="btn ghost" onclick="${on}" ${extra}>${label}</button>`;
const card = (inner, cls = '', attr = '') => `<div class="card ${TRACK[curTrack()].c} ${cls}" ${attr}>${inner}</div>`;
const A = (a, d) => `roomA('${a}'${d === undefined ? '' : typeof d === 'number' ? ',' + d : `,'${d}'`})`;
const waitLine = t => `<p class="note" style="text-align:center">${t}</p>`;

/* ---------- רכיבים ---------- */
function ptsBoard(pts) {
  const all = P().map(p => [p, pts[p.id] || 0]).sort((a, b) => b[1] - a[1]);
  if (!all.some(x => x[1] > 0)) return '';
  return `<div class="scores">${all.map(([p, x], i) => `<span class="sc ${p.id === myId() ? 'me' : ''}">${i === 0 && x > 0 ? '👑 ' : ''}${esc(p.name)}<em>${x}</em></span>`).join('')}</div>`;
}
function crownCard(pts, title) {
  const all = P().map(p => [p, pts[p.id] || 0]).sort((a, b) => b[1] - a[1]);
  const top = all.length && all[0][1] > 0 ? all.filter(x => x[1] === all[0][1]) : [];
  return card(`<span class="who">${title}</span><div class="q huge">${top.length ? '👑 ' + top.map(x => esc(x[0].name)).join(' ו') : 'אין מנצחים הפעם'}</div>
  <ul class="list">${all.map(([p, x]) => `<li><span>${esc(p.name)}</span><span>${x}</span></li>`).join('')}</ul>`);
}
function votedChips(g, list) {
  const on = list || onIds();
  return `<p class="note" style="text-align:center">ענו ${on.filter(id => g.sec[id] != null).length} מתוך ${on.length}</p>
  <div class="chips" style="justify-content:center">${on.map(id => `<span class="chip vchip ${g.sec[id] != null ? 'done' : ''}">${g.sec[id] != null ? '✓ ' : ''}${nm(id)}</span>`).join('')}</div>`;
}
const timerEl = (g, low = 10) => g.end ? `<div class="meter"><i data-bar="${g.end}" data-dur="${g.dur}" style="width:100%"></i></div><div class="timer" data-end="${g.end}" data-low="${low}">${Math.ceil(g.dur / 1000)}</div>` : '';
// משחקים ביחד: ניקוד משותף, ומי בתור נבחר באקראי והוגן מבין המחוברים
const coopBoard = (g, target) => `<div class="scores"><span class="sc coop">ביחד<em>${g.score}${target ? '/' + target : ''}</em></span><span class="sc">סיבוב<em>${(g.round || 0) + 1}</em></span>${g.best && !target ? `<span class="sc">שיא לסיבוב<em>${g.best}</em></span>` : ''}</div>`;
function roomPick(g) { const [p, b] = fairNext(onIds(), g.bag, g.cur); g.cur = p; g.bag = b; }
function allIn(g, list) { const l = (list || onIds()).filter(id => P().some(p => p.id === id)); return l.length > 0 && l.every(id => g.sec[id] != null); }
function startTimer(g, sec) { g.dur = sec * 1000; g.end = Date.now() + g.dur; }

/* ================= המשחקים =================
   לכל משחק: tr (מסלול), n (שם), d (תיאור), min/max שחקנים, init(g), view(g) → html, act(g, a, d, x), timeUp(g) (רשות)
   x = {from (מי לחץ), host (האם זה המארגן), gate(id, kind, fn): ניסיון חינם / תשלום אצל המארגן} */
const RG = {};

/* ---------- זורמת או לא זורמת ---------- */
RG.flow = {
  tr: 'flow', n: 'זורמת או לא זורמת', d: 'קלף אצל כולם, כל אחד מצביע בסוד', min: 2,
  init: g => Object.assign(g, { ph: 'pick', v: 'w', n: 0, read: 0, sec: {}, pts: {} }),
  view(g) {
    const v = FV[g.v];
    if (g.ph === 'pick') return card(`<span class="who">איזו גרסה?</span><div class="q">כל אחד מצביע בסוד מהטלפון</div><p class="hint">מי שעונה כמו הרוב מקבל נקודה. בשני שחקנים: אם עניתם אותו דבר, שניכם מקבלים נקודה.</p>`) +
      (amHost() ? `<div class="two"><button class="btn pink" onclick="${A('v', 'w')}">${FV.w.title}<br><small style="font-weight:500">${FV.w.who}</small></button><button class="btn" ${blueStyle} onclick="${A('v', 'm')}">${FV.m.title}<br><small style="font-weight:500">${FV.m.who}</small></button></div>` : waitLine('המארגן בוחר גרסה...'));
    if (g.ph === 'card') {
      const mine = g.sec[myId()];
      return ptsBoard(g.pts) + card(`<span class="who">קלף ${g.n} · ${nm(turnId(g.read))} מקריא/ה</span><div class="q fl-q">${flQ(g.q)}</div>
      <div class="bigvote"><button class="y ${mine === 1 ? 'on' : ''}" onclick="${A('vote', 1)}">🌊<b>${v.yes}</b></button><button class="n ${mine === 0 ? 'on' : ''}" onclick="${A('vote', 0)}">🚩<b>${v.no}</b></button></div>
      <p class="hint">${mine == null ? 'ההצבעה סודית עד שכולם עונים' : 'הצבעת! אפשר לשנות עד החשיפה'}</p>`) + votedChips(g) +
        (amHost() ? mainBtn('לחשוף עכשיו', A('reveal'), Object.keys(g.sec).length ? '' : 'disabled') + ghostBtn('קלף אחר', A('skip')) : '');
    }
    if (g.ph === 'reveal') {
      const ids = Object.keys(g.sec), yes = ids.filter(id => g.sec[id] === 1), no = ids.filter(id => g.sec[id] === 0), two = ids.length === 2, maj = g.maj;
      const head = ids.length < 2 ? 'רק הצבעה אחת' : two ? (maj == null ? 'לא מתואמים!' : 'יש התאמה! +1 לשניכם') : maj == null ? 'תיקו! אין נקודות' : `הרוב ${maj ? v.yesP : v.noP}`;
      const m = g.sec[myId()];
      const my = m == null || maj == null || ids.length < 2 ? '' : m === maj ? '<p class="me-res ok">+1 לך! ענית כמו הרוב</p>' : '<p class="me-res">את/ה במיעוט. תסביר/י למה 😄</p>';
      return ptsBoard(g.pts) + card(`<p class="hint" style="margin:0">${esc(g.q)}</p><div class="q">${head}</div>${my}
      <div class="reveal fl-rv"><div class="y"><small>🌊 ${v.yesP} (${yes.length})</small><b>${yes.map(nm).join(', ') || '-'}</b></div><div class="n"><small>🚩 ${v.noP} (${no.length})</small><b>${no.map(nm).join(', ') || '-'}</b></div></div>
      <p class="hint" style="margin-top:12px">${maj == null ? 'כל צד נותן משפט אחד להגנתו.' : two ? 'אותה תשובה. ספרו למה.' : 'מי שבמיעוט מסביר/ה למה'}</p>`) +
        (amHost() ? mainBtn('הקלף הבא', A('next')) + ghostBtn('סיום והכתרה', A('end')) : waitLine('המארגן מעביר לקלף הבא'));
    }
    if (g.ph === 'end') return crownCard(g.pts, v.crown) + (amHost() ? mainBtn('עוד סיבוב, מאפסים נקודות', A('again')) : '');
  },
  act(g, a, d, x) {
    const draw1 = () => x.gate('flow', 'card', () => { g.q = draw('flow' + g.v, FV[g.v].list()); g.n++; g.ph = 'card'; g.sec = {}; g.maj = null; });
    let auto = false;
    if (a === 'vote' && g.ph === 'card') { g.sec[x.from] = d ? 1 : 0; if (onIds().length >= 2 && allIn(g)) { a = 'reveal'; auto = true; } else return; }
    if (!x.host && !auto) return;
    if (a === 'v') { g.v = d === 'm' ? 'm' : 'w'; return draw1(); }
    if (a === 'skip') return draw1();
    if (a === 'next') { g.read++; return draw1(); }
    if (a === 'reveal' && g.ph === 'card') {
      const ids = Object.keys(g.sec), yes = ids.filter(id => g.sec[id] === 1), no = ids.filter(id => g.sec[id] === 0);
      g.maj = yes.length > no.length ? 1 : no.length > yes.length ? 0 : null;
      if (ids.length >= 2 && g.maj != null) (g.maj ? yes : no).forEach(id => g.pts[id] = (g.pts[id] || 0) + 1);
      g.ph = 'reveal';
    }
    if (a === 'end') g.ph = 'end';
    if (a === 'again') { g.pts = {}; g.ph = 'pick'; }
  }
};

/* ---------- קבוצות: אמת או חובה (בקבוק שבוחר באקראי מי בתור) ---------- */
function rRingIds(g) { const ids = P().map(p => p.id); return g.ring.filter(id => ids.includes(id)).concat(ids.filter(id => !g.ring.includes(id))); }
RG.gtod = {
  tr: 'groups', n: 'אמת או חובה', d: 'בקבוק בוחר באקראי מי בתור, ומי שנבחר בוחר מהטלפון שלו', min: 2,
  init: g => Object.assign(g, { ph: 'spin', lvl: 0, i: 0, tc: {}, ring: shuffle(P().map(p => p.id)), bag: [], cur: null, rot: 0, from: 0, t0: 0 }),
  view(g) {
    const t = g.cur, mine = t === myId(), can = mine || amHost();
    const tabs = todTabs(g.lvl, amHost() ? i => A('lvl', i) : null);
    const ids = rRingIds(g), el = Date.now() - (R.skew || 0) - g.t0, left = spinLeft(g.t0, R.skew || 0);
    const ring = spinRing(ids.map(nm), g.ph === 'spin' ? -1 : ids.indexOf(t), el, g.from, g.rot);
    if (g.ph !== 'spin' && left > 0 && R.ui.spun !== g.i) { R.ui.spun = g.i; spinTicks(left); }
    if (g.ph === 'spin') return TOD_SIGN + tabs + ring + waitLine('מי בתור? הבקבוק בוחר באקראי, וכל אחד יוצא לפני שמישהו חוזר') + mainBtn('🍾 סובבים את הבקבוק', A('spin'));
    if (g.ph === 'choose') return tabs + ring + `<div ${afterAttr(left)}>` + todPick(mine ? rgi(t, 'אתה', 'את') + '!' : nm(t), mine ? 'אמת או חובה?' : `${nm(t)} ${rgi(t, 'בוחר', 'בוחרת')}...`) +
      (can ? todBtns(A('pick', 't'), A('pick', 'd'), todStreak(g.tc, t) >= TOD_MAX_T ? g.i : null, rgi(t, 'פחדן', 'פחדנית')) + ghostBtn('לסובב שוב', A('spin')) : '') + '</div>';
    return todCard(g.t, g.lvl, nm(t), g.q) +
      (can ? mainBtn('🍾 עשינו! מי הבא?', A('done')) : waitLine(`מחכים ש${nm(t)} יבצע/תבצע`));
  },
  act(g, a, d, x) {
    if (a === 'lvl' && x.host) { g.lvl = d; return; }
    if (a === 'spin' && (g.ph === 'spin' || (g.ph === 'choose' && (x.host || x.from === g.cur)))) {
      const [p, b] = fairNext(onIds(), g.bag, g.cur); g.bag = b; g.cur = p;
      const ids = rRingIds(g); g.ring = ids;
      g.from = g.rot; g.rot = spinRot(g.rot, ids.indexOf(p), ids.length); g.t0 = Date.now(); g.i++; g.ph = 'choose'; return;
    }
    if (!(x.host || x.from === g.cur)) return;
    if (a === 'pick' && g.ph === 'choose') (d !== 't' || todStreak(g.tc, g.cur) < TOD_MAX_T) && x.gate('gtod', 'card', () => { g.t = d === 't' ? 't' : 'd'; todMark(g.tc = g.tc || {}, g.cur, g.t); g.q = draw('gt' + g.t + g.lvl, (g.t === 't' ? C.gTruth : C.gDare)[g.lvl]); g.ph = 'card'; });
    if (a === 'done' && g.ph === 'card') g.ph = 'spin';
  }
};

/* ---------- קבוצות: מי אני / פנטומימה / שואו טיים (כולם ביחד, ניקוד משותף) ---------- */
function wordView(g, cfg) {
  const t = g.cur, mine = t === myId(), host = amHost(), target = cfg.target && cfg.target(g);
  if (g.ph === 'set') return cfg.setView(g);
  if (g.ph === 'ready') {
    const blitz = cfg.blitz && cfg.blitz(g);
    return coopBoard(g, target) + card(`${cfg.artR ? cfg.artR(g) : ''}${blitz ? '<span class="tag blitz">סיבוב בזק · ניקוד כפול</span>' : `<span class="who">${cfg.whoR || 'התור של'}</span>`}<p class="hint">${cfg.roleT}</p><div class="q huge">${nm(t)}</div><p class="hint">${typeof cfg.how === 'function' ? cfg.how(g) : cfg.how}</p>`, cfg.cls ? cfg.cls + '-ready' : '') +
      (host && cfg.secOpts ? waSecOpts({ cur: g.sec || 60, f: k => A('sec', k) }) : '') +
      (mine || host ? mainBtn(mine ? 'מוכן/ה? יאללה' : `להתחיל בשביל ${nm(t)}`, A('start')) : waitLine(`מחכים ש${nm(t)} ילחץ/תלחץ "מוכן"`)) +
      (host ? `<div class="two">${ghostBtn('מישהו אחר', A('other'))}${cfg.setView ? ghostBtn('הגדרות', A('set')) : ''}</div>` : '');
  }
  if (g.ph === 'play') {
    const sees = cfg.sees(g, t), marks = cfg.marks(g, t, myId()), n = g.got.filter(w => w[1]).length;
    return timerEl(g, 5) + card(`<span class="who">${nm(t)} ${cfg.doing}</span>
      ${sees ? `${cfg.wordH ? cfg.wordH(g.w) : `<div class="q huge" id="wd">${esc(g.w)}</div>`}${marks ? '<p class="hint">ימינה ✓ נכון · שמאלה ✗ דילוג</p>' : ''}` : `<div class="q">${cfg.blind(g, t)}</div>${cfg.artB ? cfg.artB(g) : ''}`}
      <p class="hint">ניחשתם עד עכשיו: ${n}</p>`, (marks ? 'sw ' : '') + (cfg.cls ? cfg.cls + '-play' : ''), marks ? 'id="wc"' : '') +
      (marks ? `<div class="two"><button class="btn ok" onclick="${A('mark', 1)}">נכון</button><button class="btn ghost" onclick="${A('mark', 0)}">דילוג</button></div>` : '');
  }
  if (g.ph === 'sum') {
    const y = g.got.filter(w => w[1]).length, pts = cfg.pts(g), edit = host || mine;
    return coopBoard(g, target) + card(`${cfg.sumHead || '<span class="who">נגמר הזמן</span>'}<div class="q">${nm(t)} ${rgi(t, 'הביא', 'הביאה')} לקופה: <bdi dir="ltr">${pts > 0 ? '+' : ''}${pts}</bdi></div>
      ${edit ? '<p class="hint">טעות בסימון? לוחצים על מילה כדי לתקן.</p>' : ''}
      <ul class="list">${g.got.map(([w, ok], i) => `<li class="${ok ? 'y' : 'n'}" ${edit ? `onclick="${A('fix', i)}" style="cursor:pointer"` : ''}><span>${esc(w)}</span><span>${ok ? '✓' : '✗'}</span></li>`).join('') || '<li><span>לא היו מילים בסיבוב</span><span></span></li>'}</ul>`) +
      (edit ? mainBtn(`אישור${y ? ' ניקוד' : ''}, מי הבא?`, A('apply')) : waitLine('מחכים לאישור הניקוד'));
  }
  if (g.ph === 'win') return card(`${cfg.winArt ? cfg.winArt() : ''}<span class="who">עשיתם את זה ביחד! 🎉</span><div class="q huge">${g.round} סיבובים</div><p class="hint">הגעתם ל־${g.score} נקודות, היעד היה ${target}</p>
    <p class="me-res ${g.rec ? 'ok' : ''}">${g.rec ? (g.old ? `שיא חדש! השיא הקודם היה ${g.old} סיבובים` : 'זה השיא שלכם. בפעם הבאה מנסים לשבור אותו') : `השיא שלכם: ${g.old} סיבובים. עוד ניסיון?`}</p>`) +
    (host ? mainBtn('עוד משחק, לשבור את השיא', A('again')) : '');
}
function wordAct(g, a, d, x, cfg) {
  if (!g.cur || !P().some(p => p.id === g.cur)) roomPick(g);
  const t = g.cur, lead = x.host || x.from === t;
  if (a === 'set' && x.host) { g.end = 0; g.ph = 'set'; return; }
  if (g.ph === 'set') return cfg.setAct && cfg.setAct(g, a, d, x);
  if (a === 'other' && x.host && g.ph === 'ready') { roomPick(g); return; }
  if (a === 'sec' && x.host && g.ph === 'ready' && cfg.secOpts) { g.sec = d; LS.set('waSec', d); return; }
  if (a === 'start' && g.ph === 'ready' && lead) return x.gate(cfg.id, 'round', () => {
    g.got = []; g.k = 0; g.w = cfg.word(g); g.ph = 'play'; startTimer(g, cfg.sec(g));
  });
  if (a === 'mark' && g.ph === 'play' && cfg.marks(g, t, x.from)) {
    if (d && typeof d === 'object') { if (d.k !== g.k) return; d = d.ok; } // שני אנשים לחצו על אותה מילה: נספר פעם אחת
    g.got.push([g.w, d ? 1 : 0]); g.k++; g.w = cfg.word(g); return;
  }
  if (a === 'fix' && g.ph === 'sum' && lead && g.got[d]) { g.got[d][1] = g.got[d][1] ? 0 : 1; return; }
  if (a === 'apply' && g.ph === 'sum' && lead) {
    const pts = cfg.pts(g);
    g.score = Math.max(0, g.score + pts); g.best = Math.max(g.best || 0, pts); g.round = (g.round || 0) + 1;
    if (cfg.target && g.score >= cfg.target(g)) {
      const r = LS.get('ts_rec', {}), tg = cfg.target(g); g.old = r[tg] || 0; g.rec = !g.old || g.round < g.old;
      if (g.rec) { r[tg] = g.round; LS.set('ts_rec', r); }
      g.ph = 'win'; return;
    }
    roomPick(g); g.ph = 'ready'; return;
  }
  if (a === 'again' && x.host && g.ph === 'win') { g.score = 0; g.round = 0; roomPick(g); g.ph = 'ready'; }
}
function wordGameDef(id, n, d, cfg) {
  cfg = Object.assign({ id, sec: () => 60, pts: g => g.got.filter(w => w[1]).length }, cfg);
  return {
    tr: 'groups', n, d, min: 3, cfg,
    init: g => { g.score = 0; g.best = 0; g.bag = []; g.cur = null; roomPick(g); g.round = 0; g.ph = 'ready'; if (cfg.init) cfg.init(g); },
    view: g => wordView(g, cfg), act: (g, a, dd, x) => wordAct(g, a, dd, x, cfg),
    timeUp: g => { if (g.ph === 'play') g.ph = 'sum'; }
  };
}
RG.whoami = wordGameDef('whoami', 'מי אני?', 'כולם רואים את השם חוץ ממי שמנחש', {
  roleT: 'מנחש/ת', doing: 'מנחש/ת', how: g => `כל השאר רואים את השם בטלפון שלהם ומתארים בלי להגיד אותו. ${waSecLbl(g.sec || 60)} לסיבוב.`,
  secOpts: 1, sec: g => g.sec || 60, init: g => { g.sec = LS.get('waSec', 60); },
  word: () => draw('whoami', C.whoAmI), artR: () => waArt(), artB: () => waArt(1), wordH: w => waTag(w),
  sees: (g, t) => t !== myId(), marks: (g, t, from) => from !== t,
  blind: () => 'את/ה מנחש/ת! תקשיב/י לחברים 👂'
});
RG.charades = wordGameDef('charades', 'פנטומימה', 'רק מי שמציג רואה את המילה', {
  roleT: 'מציג/ה', doing: 'מציג/ה', how: 'רק מי שמציג רואה את המילה בטלפון. בלי מילים ובלי קולות, רק תנועות! 60 שניות.',
  word: () => draw('charades', C.charades), cls: 'ch', whoR: '🎬 בכיכוב', artR: () => chArt(), artB: () => chArt(1), wordH: w => chTitle(w),
  sumHead: '<div class="ch-end">סוף</div>',
  sees: (g, t) => t === myId(), marks: (g, t, from) => from === t,
  blind: (g, t) => `מנחשים! ${nm(t)} מציג/ה 🎭`
});
const tsB = g => g.cfg.blitz && (g.round || 0) % 4 === 3;
RG.taspir = wordGameDef('taspir', 'שואו טיים', 'מסבירים מילים ומגיעים ביחד ליעד', {
  roleT: 'מסביר/ה', doing: 'מסביר/ה',
  cls: 'ts', whoR: '🎤 על הבמה', artR: () => tsArt(), artB: () => tsArt(1), winArt: () => tsArt(),
  sumHead: '<span class="who">👏 מחיאות כפיים!</span>',
  how: g => tsB(g) ? '20 שניות בלבד, כל ניחוש שווה 2 נקודות!' : `רק מי שמסביר רואה את המילה. ${g.cfg.sec} שניות, אסור להגיד את המילה.`,
  init: g => { g.ph = 'set'; g.cfg = { sec: TS.sec, target: TS.target, pen: TS.pen, blitz: TS.blitz }; },
  sees: (g, t) => t === myId(), marks: (g, t, from) => from === t,
  blind: (g, t) => `מנחשים! ${nm(t)} מסביר/ה 🗣️`,
  target: g => g.cfg.target, blitz: tsB,
  sec: g => tsB(g) ? 20 : g.cfg.sec,
  pts: g => { const y = g.got.filter(w => w[1]).length, n = g.got.length - y; return y * (tsB(g) ? 2 : 1) - (g.cfg.pen ? n : 0); },
  word: g => { G.list = g.list; return tsWord(); },
  setView(g) {
    if (!amHost()) return card(`<span class="who">שואו טיים</span><div class="q">המארגן בוחר הגדרות...</div><p class="hint">כשיגיע התור שלך להסביר, המילים יופיעו רק אצלך.</p>`);
    const keys = Object.keys(W), cw = customWords();
    const chip = (k, label, extra = '') => `<button class="cat ${TS.cats.includes(k) ? 'on' : ''} ${extra}" onclick="${A('cat', k)}">${label}</button>`;
    return `<h2 class="sec">קטגוריות</h2>
    <div class="cats">${chip('mix', 'מיקס של הכול', 'mixc')}${keys.filter(k => !W[k].adult).map(k => chip(k, W[k].name)).join('')}${chip('adult', '18+', 'adultc')}${chip('custom', 'הקטגוריה שלנו' + (cw.length ? ` (${cw.length})` : ''), 'customc')}</div>
    <details class="cbox" ${TS.cats.includes('custom') && cw.length < 5 ? 'open' : ''}><summary>הקטגוריה שלנו: כותבים מילים משלכם</summary>
    <textarea id="cw" class="inp" rows="4" placeholder="דוד של יוסי, הטיול לאילת..." oninput="TS.custom=this.value;tsSave()">${esc(TS.custom)}</textarea></details>
    <h2 class="sec">אורך סיבוב</h2><div class="opts">${[30, 60, 90].map(k => `<button class="${TS.sec === k ? 'on' : ''}" onclick="${A('sec', k)}">${k} שנ׳</button>`).join('')}</div>
    <h2 class="sec">היעד המשותף</h2><div class="opts">${[20, 30, 50].map(k => `<button class="${TS.target === k ? 'on' : ''}" onclick="${A('target', k)}">${k} נק׳</button>`).join('')}</div>
    <label class="tg"><input type="checkbox" id="tsbl" ${TS.blitz ? 'checked' : ''} onchange="TS.blitz=this.checked;tsSave()"><span><b>סיבובי בזק</b><small>כל סיבוב רביעי: 20 שניות וניקוד כפול</small></span></label>
    <label class="tg"><input type="checkbox" id="tspn" ${TS.pen ? 'checked' : ''} onchange="TS.pen=this.checked;tsSave()"><span><b>מינוס על דילוג</b><small>כל דילוג מוריד נקודה</small></span></label>
    <button class="btn gold" onclick="${A('go')}">מתחילים</button>`;
  },
  setAct(g, a, d, x) {
    if (!x.host) return;
    if (a === 'cat') {
      if (d === 'adult' && !TS.cats.includes('adult') && !LS.get('age18', false)) return roomAge();
      if (d === 'mix') TS.cats = TS.cats.includes('mix') ? [] : ['mix'];
      else { TS.cats = TS.cats.filter(k => k !== 'mix'); TS.cats = TS.cats.includes(d) ? TS.cats.filter(k => k !== d) : [...TS.cats, d]; }
      tsSave();
    }
    if (a === 'sec') { TS.sec = d; tsSave(); }
    if (a === 'target') { TS.target = d; tsSave(); }
    if (a === 'go') {
      if (TS.cats.includes('custom') && customWords().length < 5) return toast('צריך לפחות 5 מילים בקטגוריה שלכם');
      const l = tsList(); if (l.length < 5) return toast('בחרו לפחות קטגוריה אחת');
      g.list = l; g.cfg = { sec: TS.sec, target: TS.target, pen: TS.pen, blitz: TS.blitz }; g.score = 0; g.round = 0; roomPick(g); g.ph = 'ready';
    }
  }
});
function roomAge() {
  const m = $('#modal');
  m.innerHTML = `<div class="sheet"><div class="q" style="text-align:center">כולם כאן מעל 18?</div><p class="note" style="text-align:center">בקטגוריה הזאת יש מילים רמזניות למבוגרים.</p>
  <button class="btn" onclick="LS.set('age18',true);closeModal();roomA('cat','adult')">כן, כולם מעל 18</button><button class="btn ghost" onclick="closeModal();roomRender()">לא, בלי 18+</button></div>`;
  m.hidden = false;
}

/* ---------- קבוצות: טריוויה ----------
   שלושה מצבים: ביחד (רוב החבורה צודק = נקודה משותפת), שתי קבוצות (רוב הקבוצה צודק = נקודה לקבוצה), כל אחד לעצמו */
const TR_RMODES = [['coop', '🤝', 'כולם ביחד', 'אם רוב החבורה צודקת, צדקנו'], ['teams', '⚔️', 'שתי קבוצות', 'רוב הקבוצה צודק = נקודה לקבוצה'], ['solo', '👤', 'כל אחד לעצמו', 'תשובה נכונה = נקודה אישית']];
const trTeamOf = (g, id) => !g || !g.teams ? -1 : g.teams[0].includes(id) ? 0 : g.teams[1].includes(id) ? 1 : -1;
function trFixTeams(g) {
  const on = onIds();
  if (!g.teams) g.teams = trSplit(on);
  g.teams = g.teams.map(t => t.filter(id => P().some(p => p.id === id)));
  on.forEach(id => { if (trTeamOf(g, id) < 0) g.teams[g.teams[0].length <= g.teams[1].length ? 0 : 1].push(id); });
}
const trRClock = g => g.end ? `<div class="tr-clock" data-ring="${g.end}" data-rdur="${g.dur}" style="--p:1"><b class="timer" data-end="${g.end}" data-low="5">${Math.ceil(g.dur / 1000)}</b></div>` : '';
// "רוב צודק": לפחות חצי מאלה שענו, ולפחות תשובה נכונה אחת
const trMaj = (g, ids) => { const a = ids.filter(id => g.sec[id] != null), r = a.filter(id => g.sec[id] === g.ok).length; return { r, t: ids.length, win: r > 0 && r * 2 >= a.length }; };
RG.trivia = {
  tr: 'groups', n: 'טריוויה ישראלית', d: 'ביחד, בקבוצות או כל אחד לעצמו', min: 2,
  init: g => Object.assign(g, { ph: 'start', mode: LS.get('trRMode', 'coop'), cats: (LS.get('trCfg', {}).cats || []), pts: {}, n: 0, score: 0, ts: [0, 0], teams: trSplit(P().map(p => p.id)) }),
  view(g) {
    const tm = g.mode === 'teams';
    if (g.ph === 'start') {
      if (tm && amHost()) trFixTeams(g);
      const teams = tm && g.teams ? `<div class="tr-vs">${[0, 1].map(i => trTeamBox(i, g.teams[i].length, trTeamOf(g, myId()) === i, g.teams[i].map(nm).join(' · '))).join('<span class="vs">VS</span>')}</div>` : '';
      if (!amHost()) return `<div class="tr-hero"><div class="tr-logo">?</div><div><b>ערב טריוויה</b><small>${TR_RMODES.find(m => m[0] === g.mode)[2]}</small></div></div>${teams}
        ${tm && trTeamOf(g, myId()) >= 0 ? `<p class="tr-res ok">את/ה ב${TR_TEAMS[trTeamOf(g, myId())].ic} ${TR_TEAMS[trTeamOf(g, myId())].n}</p>` : ''}${waitLine('המארגן בוחר מצב ונושאים')}`;
      return `<div class="tr-hero"><div class="tr-logo">?</div><div><b>ערב טריוויה</b><small>כל אחד עונה בסוד מהטלפון שלו, 20 שניות לשאלה</small></div></div>
      <div class="tr-modes three">${TR_RMODES.map(([k, ic, n, d]) => `<button class="${g.mode === k ? 'on' : ''}" onclick="${A('mode', k)}"><span>${ic}</span><b>${n}</b><small>${d}</small></button>`).join('')}</div>
      ${teams}${tm ? ghostBtn('🔀 לערבב קבוצות', A('mix'), 'style="min-height:46px;font-size:16px"') : ''}
      <h2 class="sec">נושאים</h2>${trCatChips(g.cats, id => A('cat', id))}` + mainBtn('יאללה, שאלה ראשונה!', A('next'));
    }
    if (g.ph === 'end') {
      if (g.mode === 'solo') return crownCard(g.pts, 'אלופי הטריוויה') + (amHost() ? mainBtn('משחק חדש', A('again')) : '');
      if (tm) {
        const [a, b] = g.ts, w = a === b ? -1 : a > b ? 0 : 1;
        return `<div class="card g tr-end"><div class="tr-trophy">${w < 0 ? '🤝' : '🏆'}</div><span class="who">${w < 0 ? 'תיקו!' : 'המנצחים'}</span><div class="q huge">${w < 0 ? 'שתי הקבוצות שוות' : `${TR_TEAMS[w].ic} ${TR_TEAMS[w].n}`}</div>
        <div class="tr-vs">${[0, 1].map(i => trTeamBox(i, g.ts[i], w === i, g.teams[i].map(nm).join(' · '))).join('<span class="vs">VS</span>')}</div></div>` + (amHost() ? mainBtn('משחק חדש', A('again')) : '');
      }
      const [ic, msg] = trVerdict(g.n ? g.score / g.n : 0);
      return `<div class="card g tr-end"><div class="tr-trophy">${ic}</div><span class="who">סוף הסבב</span><div class="tr-big">${g.score}<small>/${g.n}</small></div><div class="q">${msg}</div></div>` + (amHost() ? mainBtn('משחק חדש', A('again')) : '');
    }
    const mine = g.sec[myId()], rev = g.ph === 'rev', myT = trTeamOf(g, myId()), c = { cat: g.cat, q: g.q, opts: g.opts };
    const board = g.mode === 'solo' ? ptsBoard(g.pts) : tm ? `<div class="tr-vs sm">${trTeamBox(0, g.ts[0], myT === 0)}<span class="vs">${g.n}</span>${trTeamBox(1, g.ts[1], myT === 1)}</div>`
      : `<div class="tr-board"><span>צדקנו</span><b>${g.score}</b><small>מתוך ${g.n - (rev ? 0 : 1)}</small></div>`;
    const cls = i => (mine === i ? 'picked ' : '') + (rev && i === g.ok ? 'right' : '') + (rev && mine === i && i !== g.ok ? ' wrong' : '');
    const who = i => rev ? ` <small class="who-ans">${Object.keys(g.sec).filter(id => g.sec[id] === i).map(nm).join(', ')}</small>` : '';
    let foot;
    if (!rev) foot = `<p class="hint">${mine == null ? (tm && myT >= 0 ? `עונים בשביל ${TR_TEAMS[myT].ic} ${TR_TEAMS[myT].n}` : 'בחרו תשובה') : 'נעול! מחכים לאחרים'}</p>`;
    else if (g.mode === 'solo') foot = mine === g.ok ? '<p class="tr-res ok">+1 לך!</p>' : mine == null ? '<p class="hint">לא ענית בזמן</p>' : '<p class="tr-res">לא הפעם</p>';
    else if (tm) foot = `<div class="tr-rres">${[0, 1].map(i => `<span class="t${i} ${g.res[i].win ? 'ok' : ''}">${TR_TEAMS[i].ic} ${g.res[i].r}/${g.res[i].t} ${g.res[i].win ? '+1' : '✗'}</span>`).join('')}</div>`;
    else foot = `<p class="tr-res ${g.res.win ? 'ok' : ''}">${g.res.r} מתוך ${g.res.t} צדקו · ${g.res.win ? 'צדקנו! 🎉' : 'לא הפעם 🙈'}</p>`;
    return board + (rev ? '' : trRClock(g)) + trCard(c, `שאלה ${g.n}`, g.opts.map((o, i) => trChoice(i, o, cls(i), rev ? '' : A('ans', i), who(i))).join(''), foot) +
      (rev ? (amHost() ? mainBtn('השאלה הבאה', A('next')) + ghostBtn('סיום והכתרה', A('end')) : waitLine('המארגן מעביר לשאלה הבאה')) : votedChips(g) + (amHost() ? ghostBtn('לחשוף עכשיו', A('reveal')) : ''));
  },
  act(g, a, d, x) {
    if (a === 'ans' && g.ph === 'q' && g.sec[x.from] == null) { g.sec[x.from] = d; if (allIn(g)) this.timeUp(g); return; }
    if (!x.host) return;
    if (a === 'mode' && g.ph === 'start') { g.mode = d; LS.set('trRMode', d); if (d === 'teams') trFixTeams(g); }
    if (a === 'mix' && g.ph === 'start') { g.teams = trSplit(onIds()); }
    if (a === 'cat' && g.ph === 'start') { g.cats = trToggleCat(g.cats, d); LS.set('trCfg', Object.assign({}, LS.get('trCfg', {}), { cats: g.cats })); }
    if (a === 'next') x.gate('trivia', 'card', () => {
      if (g.mode === 'teams') trFixTeams(g);
      const t = trParse(draw(trKey(g.cats), trList(g.cats)));
      Object.assign(g, { cat: t.cat, q: t.q, opts: t.opts, ok: t.ok, sec: {}, res: null }); g.n++; g.ph = 'q'; startTimer(g, 20);
    });
    if (a === 'reveal') this.timeUp(g);
    if (a === 'end') { g.end = 0; g.ph = 'end'; }
    if (a === 'again') Object.assign(g, { pts: {}, n: 0, score: 0, ts: [0, 0], ph: 'start' });
  },
  timeUp(g) {
    if (g.ph !== 'q') return; g.end = 0; g.ph = 'rev';
    if (g.mode === 'solo') Object.keys(g.sec).forEach(id => { if (g.sec[id] === g.ok) g.pts[id] = (g.pts[id] || 0) + 1; });
    else if (g.mode === 'teams') { g.res = g.teams.map(t => trMaj(g, t.filter(id => onIds().includes(id) || g.sec[id] != null))); g.res.forEach((r, i) => { if (r.win) g.ts[i]++; }); }
    else { g.res = trMaj(g, onIds().filter(id => true)); if (g.res.win) g.score++; }
  }
};

/* ---------- קבוצות: מי הכי סביר ש... (טקס פרסים) ----------
   כל אחד מצביע בסוד מהטלפון שלו. מי שקיבל הכי הרבה קולות זוכה בפרס של הקלף, ובסוף מכתירים.
   קבוצות: אחרי ההצבעה הקבוצה שבתור מנחשת (כל אחד מהקבוצה יכול ללחוץ), טעתה = גניבה לקבוצה השנייה */
const LK_RMODES = [['solo', '🥇', 'כל אחד לעצמו', 'מי שנבחר הכי הרבה פעמים מנצח'], ['teams', '⚔️', 'שתי קבוצות', 'קבוצה מנחשת את מי החבר׳ה בחרו']];
RG.likely = {
  tr: 'groups', n: 'מי הכי סביר ש...', d: 'כל אחד מצביע בסוד, ומי שנבחר הכי הרבה זוכה', min: 3,
  init: g => Object.assign(g, { ph: 'start', mode: LS.get('lkRMode', 'solo'), cats: (LS.get('lkCfg', {}).cats || []), len: (LS.get('lkCfg', {}).len || 8), n: 0, aw: {}, hist: {}, ts: [0, 0], teams: trSplit(P().map(p => p.id)) }),
  view(g) {
    const tm = g.mode === 'teams', myT = trTeamOf(g, myId());
    const teamsBox = (pts, hi) => `<div class="tr-vs ${pts ? 'sm' : ''}">${[0, 1].map(i => trTeamBox(i, pts ? g.ts[i] : g.teams[i].length, hi(i), pts ? '' : g.teams[i].map(nm).join(' · '))).join(`<span class="vs">${pts ? g.n + '/' + g.len : 'VS'}</span>`)}</div>`;
    const dots = `<div class="tr-dots">${Array.from({ length: g.len }, (_, k) => `<i class="${k < g.n - 1 || (k === g.n - 1 && g.ph === 'rev') ? 'done' : ''} ${k === g.n - 1 ? 'cur' : ''}"></i>`).join('')}</div>`;
    const lead = () => { const all = P().map(p => [p, g.aw[p.id] || 0]).filter(x => x[1]).sort((a, b) => b[1] - a[1]); return all.length ? `<div class="scores">${all.map(([p, x], i) => `<span class="sc ${p.id === myId() ? 'me' : ''}">${i === 0 ? '👑 ' : ''}${esc(p.name)}<em>${x}🏆</em></span>`).join('')}</div>` : ''; };
    const names = (cls, act, dis = []) => `<div class="lk-names">${P().map(p => `<button class="${cls(p.id)}" ${dis.includes(p.id) ? 'disabled' : `onclick="${A(act, p.id)}"`}>${esc(p.name)}${p.id === myId() ? ' (אני)' : ''}</button>`).join('')}</div>`;
    if (g.ph === 'start') {
      if (tm && amHost()) trFixTeams(g);
      const hero = `<div class="tr-hero lk-hero"><div class="lk-logo">🏆</div><div><b>טקס הפרסים</b><small>${amHost() ? 'כל אחד מצביע בסוד מהטלפון שלו' : LK_RMODES.find(m => m[0] === g.mode)[2]}</small></div></div>`;
      const teams = tm ? teamsBox(0, i => myT === i) : '';
      if (!amHost()) return hero + teams + (tm && myT >= 0 ? `<p class="tr-res ok">את/ה ב${TR_TEAMS[myT].ic} ${TR_TEAMS[myT].n}</p>` : '') + waitLine('המארגן בוחר מצב וחפיסות');
      return hero + `<div class="tr-modes">${LK_RMODES.map(([k, ic, n, d]) => `<button class="${g.mode === k ? 'on' : ''}" onclick="${A('mode', k)}"><span>${ic}</span><b>${n}</b><small>${d}</small></button>`).join('')}</div>
      ${teams}${tm ? ghostBtn('🔀 לערבב קבוצות', A('mix'), 'style="min-height:46px;font-size:16px"') : ''}
      <h2 class="sec">חפיסות</h2>${lkCatChips(g.cats, id => A('cat', id))}
      <h2 class="sec">כמה פרסים בטקס?</h2><div class="opts" style="justify-content:flex-start">${[5, 8, 12].map(k => `<button class="${g.len === k ? 'on' : ''}" onclick="${A('len', k)}">${k}</button>`).join('')}</div>` + mainBtn('יאללה, מתחילים את הטקס!', A('next'));
    }
    if (g.ph === 'end') {
      let teams = '';
      if (tm) { const [a, b] = g.ts, w = a === b ? -1 : a > b ? 0 : 1; teams = `<div class="card g tr-end"><span class="who">${w < 0 ? 'תיקו בין הקבוצות!' : 'הקבוצה המנצחת'}</span><div class="q">${w < 0 ? '🤝' : `${TR_TEAMS[w].ic} ${TR_TEAMS[w].n}`}</div>${teamsBox(1, i => w === i)}</div>`; }
      return lkCeremony(P().map(p => [p.id, esc(p.name)]), g.aw, g.hist) + teams + (amHost() ? mainBtn('עוד טקס!', A('again')) : waitLine('המארגן מחליט מה הלאה'));
    }
    const board = tm ? teamsBox(1, i => (g.ph === 'guess' && g.turn === i) || (g.ph === 'steal' && g.turn !== i)) : '';
    if (g.ph === 'q') {
      const mine = g.sec[myId()];
      return dots + lkQ(g.cat, g.q, g.n, g.len, `<p class="lk-voter">${mine == null ? '🤫 מי הכי סביר? ההצבעה סודית' : '✓ הצבעת! אפשר לשנות עד החשיפה'}</p>${names(id => mine === id ? 'on' : '', 'vote')}`) + votedChips(g) +
        (amHost() ? ghostBtn('לסגור את הקלפי', A('reveal'), Object.keys(g.sec).length ? '' : 'disabled') + ghostBtn('קלף אחר', A('skip')) : '');
    }
    if (g.ph === 'guess' || g.ph === 'steal') {
      const st = g.ph === 'steal', tt = st ? 1 - g.turn : g.turn, mine = myT === tt;
      return board + `<div class="tr-turn t${tt} ${st ? 'steal' : ''}">${st ? '🔥 גניבה! ' : ''}${TR_TEAMS[tt].ic} <b>${TR_TEAMS[tt].n}</b><small>${st ? `${nm(g.guess)} לא נכון. ניחוש נכון = נקודה לכם` : 'כולם הצביעו! את מי החבר׳ה בחרו?'}</small></div>` +
        lkQ(g.cat, g.q, g.n, g.len, mine ? `<p class="lk-voter">מתייעצים בקבוצה, ומישהו אחד לוחץ</p>${names(id => id === g.guess ? 'no' : '', 'guess', st ? [g.guess] : [])}` : `<p class="lk-voter">${TR_TEAMS[tt].ic} ${TR_TEAMS[tt].n} מנחשים...</p>`) +
        (amHost() ? ghostBtn('לדלג על הניחוש', A('skipg')) : '');
    }
    if (g.ph === 'drum') {
      const res = tm ? `<p class="hint">${g.res.top.includes(g.guess) ? `${TR_TEAMS[g.turn].ic} ניחשו נכון! +1` : g.sGuess && g.res.top.includes(g.sGuess) ? `${TR_TEAMS[1 - g.turn].ic} גניבה מוצלחת! +1` : 'אף קבוצה לא ניחשה'}</p>` : '';
      return board + `<div class="card g lk-drum">${lkHead(g.cat, g.n, g.len)}<span class="lk-pre">והפרס על</span><div class="q">${esc(g.q)}</div><span class="lk-pre">הולך ל...</span>${LK_ENV}${res}</div>` +
        (amHost() ? `<button class="btn gold lk-open" onclick="${A('open')}">✉️ לפתוח את המעטפה</button>` : waitLine('המארגן פותח את המעטפה...'));
    }
    const r = g.res, last = g.n >= g.len, meWin = r.win.includes(myId());
    return board + dots + `<div class="card g lk-rev">${lkHead(g.cat, g.n, g.len)}<span class="lk-pre">מי הכי סביר ש...</span><p class="lk-q">${esc(g.q)}</p>
      <div class="lk-win">${r.win.length ? '🏆 ' + r.win.map(nm).join(' ו') : '🤷 הקולות התפזרו'}</div>
      ${meWin ? '<p class="me-res">זה את/ה! תסביר/י למה זה לא נכון 😄</p>' : `<p class="hint">${r.win.length > 1 ? 'תיקו! הפרס מתחלק' : r.win.length ? 'עכשיו הזוכה מסביר/ה למה זה לא נכון 😄' : 'אין זוכה בקלף הזה'}</p>`}
      ${lkBars(r.rows, nm, r.win)}</div>` + lead() +
      (amHost() ? mainBtn(last ? 'לטקס הסיום 🏆' : 'הפרס הבא', A('next')) + (last ? '' : ghostBtn('סיום והכתרה', A('end'))) : waitLine('המארגן מעביר לפרס הבא'));
  },
  act(g, a, d, x) {
    const tm = g.mode === 'teams';
    if (a === 'vote' && g.ph === 'q') { if (!P().some(p => p.id === d)) return; g.sec[x.from] = d; if (allIn(g)) this.close(g); return; }
    if ((a === 'guess') && (g.ph === 'guess' || g.ph === 'steal')) {
      const tt = g.ph === 'steal' ? 1 - g.turn : g.turn;
      if (trTeamOf(g, x.from) !== tt && !x.host) return;
      if (!P().some(p => p.id === d)) return;
      if (g.ph === 'guess') { g.guess = d; if (g.res.top.includes(d)) { g.ts[g.turn]++; g.ph = 'drum'; } else g.ph = 'steal'; }
      else if (d !== g.guess) { g.sGuess = d; if (g.res.top.includes(d)) g.ts[1 - g.turn]++; g.ph = 'drum'; }
      return;
    }
    if (!x.host) return;
    if (a === 'mode' && g.ph === 'start') { g.mode = d; LS.set('lkRMode', d); if (d === 'teams') trFixTeams(g); }
    if (a === 'mix' && g.ph === 'start') g.teams = trSplit(onIds());
    if (a === 'cat' && g.ph === 'start') { g.cats = lkToggleCat(g.cats, d); LS.set('lkCfg', Object.assign({}, LS.get('lkCfg', {}), { cats: g.cats })); }
    if (a === 'len' && g.ph === 'start') { g.len = d; LS.set('lkCfg', Object.assign({}, LS.get('lkCfg', {}), { len: d })); }
    const nx = () => x.gate('likely', 'card', () => {
      if (tm) trFixTeams(g);
      const t = lkParse(draw(lkKey(g.cats), lkList(g.cats)));
      Object.assign(g, { cat: t.cat, q: t.q, sec: {}, res: null, guess: null, sGuess: null }); g.n++; g.turn = (g.n - 1) % 2; g.ph = 'q';
    });
    if (a === 'next') { if (g.n >= g.len && g.ph === 'rev') g.ph = 'end'; else nx(); }
    if (a === 'skip' && g.ph === 'q') { g.n--; nx(); }
    if (a === 'reveal' && g.ph === 'q' && Object.keys(g.sec).length) this.close(g);
    if (a === 'skipg' && (g.ph === 'guess' || g.ph === 'steal')) g.ph = 'drum';
    if (a === 'open' && g.ph === 'drum') { g.ph = 'rev'; g.res.win.forEach(id => { g.aw[id] = (g.aw[id] || 0) + 1; (g.hist[id] = g.hist[id] || []).push(g.q); }); }
    if (a === 'end') g.ph = 'end';
    if (a === 'again') Object.assign(g, { n: 0, aw: {}, hist: {}, ts: [0, 0], ph: 'start' });
  },
  close(g) { g.res = lkTally(g.sec); g.ph = g.mode === 'teams' ? 'guess' : 'drum'; }
};

/* ---------- קבוצות: המרגל ---------- */
function spyTally(g) {
  const cnt = {}; Object.values(g.sec).forEach(id => cnt[id] = (cnt[id] || 0) + 1);
  return Object.entries(cnt).sort((a, b) => b[1] - a[1]);
}
// כמה הודעות סודיות כבר הגיעו בסיבוב הזה (כל טלפון מחשב לבד לפי שעון הסיום)
function spyDk(g) {
  if (!g.ai || g.ph !== 'talk' || !g.end) return g.ph === 'talk' ? 0 : (g.drops || []).length;
  const left = (g.end + (R.skew || 0) - Date.now()) / 1000;
  return (g.drops || []).filter(t => left <= t).length;
}
RG.spy = {
  tr: 'groups', n: 'המרגל', d: 'כל אחד רואה את התפקיד שלו בטלפון, ומצביעים בסוד', min: 3,
  init: g => Object.assign(g, { ph: 'set', spies: 1, min: 5, pts: {}, ai: LS.get('spyAI', true) }),
  view(g) {
    const n = P().length;
    if (g.ph === 'set') return ptsBoard(g.pts) + card(`${spyStamp('סודי ביותר')}${SPY_ICON}<span class="who">תיק משימה</span><p>כל אחד מקבל בטלפון שלו את אותו מקום. המרגל לא יודע מה המקום.</p><p class="hint">שואלים שאלות על המקום. בסוף כולם מצביעים בסוד מי המרגל.</p>
      ${amHost() ? `<h2 class="sec">כמה מרגלים?</h2><div class="opts">${[1, 2].map(k => `<button class="${g.spies === k ? 'on' : ''}" ${k === 2 && n < 6 ? 'disabled style="opacity:.4"' : `onclick="${A('spies', k)}"`}>${k}</button>`).join('')}</div>
      <h2 class="sec">זמן לחקירה</h2><div class="opts">${[3, 5, 8].map(k => `<button class="${g.min === k ? 'on' : ''}" onclick="${A('min', k)}">${k} דק׳</button>`).join('')}</div>
      <button class="ai-toggle ${g.ai ? 'on' : ''}" role="switch" aria-checked="${!!g.ai}" onclick="LS.set('spyAI',${!g.ai});${A('ai', g.ai ? 0 : 1)}"><span class="sw"></span><span><b>האפליקציה משחקת</b><small>${g.ai ? `${SPY_DROPS[g.min]} הודעות סודיות לכל אחד: רמזים למרגל, מלכודות לשאר` : 'בלי הודעות סודיות, משחק קלאסי'}</small></span></button>` : g.ai ? '<p class="hint">🕵️ האפליקציה משחקת: בדרך יגיעו הודעות סודיות לטלפון שלך</p>' : ''}`, 'dossier') +
      (amHost() ? `<button class="btn gold" onclick="${A('go')}">לחלק תפקידים</button>` : waitLine('המארגן מחלק תפקידים...'));
    const spy = g.spy.includes(myId()), show = R.ui.role;
    const role = `<button class="card g role dossier ${show && spy ? 'is-spy' : ''}" onclick="R.ui.role=!R.ui.role;roomRender()">${show ? spyStamp(spy ? 'מרגל' : 'סוכן') + (spy ? `${SPY_ICON}<div class="q huge">את/ה המרגל/ת</div><p class="hint">אל תיחשף/י! נסה/י לנחש את המקום.</p>` : `<p class="hint">המקום הוא</p><div class="q huge place">${esc(g.place)}</div><p class="hint">אל תגלו אותו!</p>`) + '<small>לחצו להסתרה</small>' : '<div class="q">🤫 התפקיד שלך</div><small>לחצו לראות, בלי שאחרים יציצו</small>'}</button>`;
    if (g.ph === 'talk') {
      const dk = spyDk(g), mine = [];
      for (let k = 0; k < dk; k++) mine.push(spy ? spyIntel(g.place, k, g.opts) : (g.traps[myId()] || [])[k]);
      const open = R.ui.intel;
      const intel = g.ai ? (dk ? `<button class="card g role dossier intel ${R.ui.seen === dk ? '' : 'fresh'}" onclick="R.ui.intel=!R.ui.intel;R.ui.seen=${dk};roomRender()">${open ? spyStamp('לעיניך בלבד') + mine.filter(Boolean).map(it => `<div class="intel-row">${spyIntelHtml(it, spy)}</div>`).reverse().join('') + '<small>לחצו להסתרה</small>' : `<div class="env">✉️</div><div class="q">${R.ui.seen === dk ? 'ההודעות הסודיות שלך' : 'הגיעה הודעה סודית!'}</div><small>${dk} מתוך ${g.drops.length} · לחצו לפתוח, בלי שיציצו</small>`}</button>`
        : `<p class="hint" style="text-align:center">✉️ הודעה סודית ראשונה בדרך...</p>`) : '';
      const t = g.turn, me = myId();
      return `<div class="radar"><i class="sweep"></i>${timerEl(g, 10)}</div>` + intel +
        spyTurnHtml(t.from === me ? 'את/ה' : nm(t.from), t.to === me ? '<b class="me">אותך</b>' : `את <b>${nm(t.to)}</b>`, t.q, `<div class="two"><button class="btn ghost" onclick="${A('nq', 1)}">שאלה אחרת</button><button class="btn" onclick="${A('nq', 0)}">ענו, לשאלה הבאה</button></div>`) +
        (g.ai ? `<div class="drops">${g.drops.map((_, k) => `<i class="${k < dk ? 'done' : ''}"></i>`).join('')}</div>` : '') + role +
        (amHost() ? `<button class="btn gold" onclick="${A('vote0')}">להצבעה על המרגל</button>` : '');
    }
    if (g.ph === 'vote') {
      const mine = g.sec[myId()];
      return role + card(`<span class="who">מי המרגל?</span><div class="q">מצביעים בסוד</div>
        <div class="pick-list">${P().filter(p => p.id !== myId()).map(p => `<button class="${mine === p.id ? 'on' : ''}" onclick="${A('vote', p.id)}">${esc(p.name)}</button>`).join('')}</div>`, 'dossier') + votedChips(g) +
        (amHost() ? ghostBtn('לחשוף עכשיו', A('reveal')) : '');
    }
    return ptsBoard(g.pts) + card(`${spyStamp(g.caught ? 'נתפס' : 'חמק')}${SPY_ICON}<p class="hint">${g.spy.length > 1 ? 'המרגלים היו' : 'המרגל היה'}</p><div class="q huge">${g.spy.map(nm).join(' ו')}</div>
      <div class="q">${g.caught ? 'נתפס! 🎉' : 'המרגל ניצח! 🕵️'}</div><p class="hint">המקום היה: <b>${esc(g.place)}</b></p>
      <ul class="list">${spyTally(g).map(([id, k]) => `<li><span>${nm(id)}</span><span>${k} ${k === 1 ? 'קול' : 'קולות'}</span></li>`).join('')}</ul>
      <p class="hint">מי שהצביע נכון: +1. מרגל שלא נתפס: +2.</p>`, 'dossier spy-rev') + (amHost() ? `<button class="btn gold" onclick="${A('again')}">סיבוב חדש</button>` : '');
  },
  // כל טלפון בודק לבד אם הגיעה הודעה סודית חדשה, ואז רוטט ומציג אותה
  tick(g) {
    if (g.ph !== 'talk' || !g.ai) { R.ui.dk = R.ui.seen = null; return; }
    const dk = spyDk(g);
    if (R.ui.dk == null) { R.ui.dk = dk; return; }
    if (dk > R.ui.dk) { R.ui.dk = dk; R.ui.intel = false; beep(1200, .08); setTimeout(() => beep(1500, .12), 120); buzz([80, 60, 80]); roomRender(); }
  },
  act(g, a, d, x) {
    let auto = false;
    if (a === 'vote' && g.ph === 'vote' && d !== x.from && P().some(p => p.id === d)) { g.sec[x.from] = d; if (allIn(g)) { a = 'reveal'; auto = true; } else return; }
    if (a === 'nq' && g.ph === 'talk' && g.turn) { const t = g.turn; g.turn = d ? { from: t.from, to: t.to, q: draw('spyAsk', window.SPY_ASK) } : spyTurn(P().map(p => p.id), t.to, t.from); return; }
    if (!x.host && !auto) return;
    if (a === 'spies') g.spies = d;
    if (a === 'min') g.min = d;
    if (a === 'ai') g.ai = !!d;
    if (a === 'go' && g.ph === 'set') x.gate('spy', 'round', () => {
      const ids = P().map(p => p.id); g.place = draw('spy', C.spy); g.spy = shuffle(ids).slice(0, Math.min(g.spies, Math.max(1, ids.length - 4)));
      g.drops = g.ai ? spyDropsAt(g.min) : []; g.opts = spyPick4(g.place); g.traps = {};
      const bag = shuffle(window.SPY_TRAPS || []);
      ids.filter(id => !g.spy.includes(id)).forEach((id, j) => { g.traps[id] = g.drops.map((_, k) => bag[(j * g.drops.length + k) % bag.length]); });
      g.turn = spyTurn(ids, rnd(ids)); g.sec = {}; g.ph = 'talk'; startTimer(g, g.min * 60);
    });
    if (a === 'vote0' && g.ph === 'talk') this.timeUp(g);
    if (a === 'reveal' && g.ph === 'vote') {
      const rows = spyTally(g), mx = rows.length ? rows[0][1] : 0, top = rows.filter(r => r[1] === mx).map(r => r[0]);
      g.caught = mx > 0 && top.length === 1 && g.spy.includes(top[0]);
      Object.keys(g.sec).forEach(id => { if (!g.spy.includes(id) && g.spy.includes(g.sec[id])) g.pts[id] = (g.pts[id] || 0) + 1; });
      if (!g.caught) g.spy.forEach(id => g.pts[id] = (g.pts[id] || 0) + 2);
      g.ph = 'rev';
    }
    if (a === 'again') g.ph = 'set';
  },
  timeUp(g) { if (g.ph === 'talk') { g.end = 0; g.sec = {}; g.ph = 'vote'; } }
};

/* ---------- קבוצות: אמת ושקר ---------- */
const tlVoters = g => onIds().filter(id => id !== g.teller);
RG.tt = {
  tr: 'groups', n: 'אמת ושקר', d: 'שני קלפים, סיפור אחד אמיתי ואחד בלוף. כולם מצביעים בסוד', min: 3,
  init: g => Object.assign(g, { ph: 'start', cats: LS.get('tlCfg', {}).cats || [], rounds: LS.get('tlCfg', {}).rounds || 1, n: 0, pts: {}, st: { fool: {}, det: {} }, sec: {} }),
  view(g) {
    const list = P().map(p => [p.id, esc(p.name)]), me = myId(), mine = g.teller === me, t = nm(g.teller);
    const board = tlBoard(list, g.pts, me);
    const dots = g.total ? `<div class="tr-dots">${Array.from({ length: g.total }, (_, k) => `<i class="${k < g.n - 1 || (k === g.n - 1 && g.ph === 'rev') ? 'done' : ''} ${k === g.n - 1 ? 'cur' : ''}"></i>`).join('')}</div>` : '';
    if (g.ph === 'start') {
      const hero = `<div class="card g tl-hero">${TL_ART}<b class="tl-logo">אמת <i>ושקר</i></b><small>שני קלפים. סיפור אחד אמיתי, אחד בלוף. כל אחד מצביע מהטלפון שלו</small></div>`;
      if (!amHost()) return hero + `<div class="tl-howbox"><b>איך משחקים?</b>${TL_HOW}</div>` + waitLine('המארגן בוחר נושאים');
      return hero + `<h2 class="sec">נושאים</h2>${tlChips(g.cats, id => A('cat', id))}
      <h2 class="sec">כמה תורות לכל שחקן?</h2><div class="opts" style="justify-content:flex-start">${[1, 2, 3].map(k => `<button class="${g.rounds === k ? 'on' : ''}" onclick="${A('rounds', k)}">${k}</button>`).join('')}</div>
      <div class="tl-howbox"><b>איך משחקים?</b>${TL_HOW}</div>` + mainBtn('🃏 לחלק קלפים', A('next'));
    }
    if (g.ph === 'end') return tlEndHtml(list, g.pts, g.st) + board + (amHost() ? mainBtn('עוד משחק!', A('again')) : waitLine('המארגן מחליט מה הלאה'));
    if (g.ph === 'pick') {
      if (!mine) return dots + board + card(`<span class="who">🃏 תור ${g.n} מתוך ${g.total}</span><div class="q">${t} מסתכל/ת על הקלפים ובוחר/ת בסוד...</div>${tlBacks()}<p class="hint">מה אמת ומה בלוף? עוד רגע נשמע</p>`, 'tl-turn') +
        (amHost() ? ghostBtn(`לדלג על ${t}`, A('skip')) : '');
      const tr = g.truth;
      return dots + card(`<span class="who">🤫 רק את/ה רואה את זה</span><div class="q">על איזה קלף תספר/י את <u>האמת</u>?</div>
        <div class="tl-pair">${g.cards.map((c, i) => tlPC(i, c, { on: A('pick', i), cls: tr == null ? '' : i === tr ? 'pk-t' : 'pk-l', tag: tr == null ? '' : i === tr ? 't' : 'l' })).join('')}</div>
        <p class="hint">${tr == null ? 'לוחצים על קלף האמת. על השני ממציאים סיפור משכנע' : `על קלף ${TL_L[tr]} אמת, ועל קלף ${TL_L[1 - tr]} בלוף. תכינו סיפור טוב 😏`}</p>`, 'tl-turn') +
        mainBtn('🔒 נעלתי, להראות לכולם', A('lock'), tr == null ? 'disabled' : '') + (g.swap ? '' : ghostBtn('🔄 קלפים אחרים (פעם אחת)', A('swap')));
    }
    if (g.ph === 'tell') {
      return dots + board + card(`<span class="who">🎤 ${mine ? 'תורך לספר!' : t + ' מספר/ת'}</span><div class="q">שני סיפורים, אחד מהם בלוף</div>
        <div class="tl-pair">${g.cards.map((c, i) => tlPC(i, c, { tag: mine ? (i === g.truth ? 't' : 'l') : '' })).join('')}</div>
        <p class="hint">${mine ? 'ספר/י על קלף א ואז על קלף ב, בביטחון מלא. רק את/ה רואה את הסימון' : 'מקשיבים טוב 👀 ההצבעה נפתחת כשהסיפור נגמר'}</p>`, 'tl-turn') +
        (mine || amHost() ? mainBtn('🗳️ סיימתי לספר, להצבעה', A('vote')) : waitLine(`מחכים ש${t} יסיים/תסיים לספר`));
    }
    if (g.ph === 'vote') {
      const v = g.sec[me], vs = tlVoters(g);
      return dots + card(`<span class="who">🗳️ הצבעה סודית</span><div class="q">${mine ? 'מחכים שכולם יצביעו... 😬' : `איזה סיפור של ${t} הוא <u>הבלוף</u>?`}</div>
        <div class="tl-pair">${g.cards.map((c, i) => tlPC(i, c, mine ? { tag: i === g.truth ? 't' : 'l' } : { on: A('v', i), cls: 'vote ' + (v === i ? 'voted' : '') })).join('')}</div>
        ${mine ? '' : `<p class="hint">${v == null ? 'לוחצים על הקלף שלדעתך הומצא' : '✓ הצבעת! אפשר לשנות עד החשיפה'}</p>`}`, 'tl-turn') +
        votedChips(g, vs) + (amHost() ? ghostBtn('לחשוף עכשיו', A('reveal'), Object.keys(g.sec).length ? '' : 'disabled') : '');
    }
    const last = g.n >= g.total, gain = g.pts[me] - (g.prev[me] || 0);
    return dots + card(`${tlRevHead(g.res, t)}${tlRevCards(g.cards, g.truth, g.sec, nm)}${gain ? `<p class="me-res ok">+${gain} ז׳יטונים לך!</p>` : ''}`, 'tl-turn') + board +
      (amHost() || mine ? mainBtn(last ? '👑 להכתרה' : 'התור הבא', A('next')) + (last || !amHost() ? '' : ghostBtn('סיום והכתרה', A('end'))) : waitLine('מחכים לתור הבא'));
  },
  act(g, a, d, x) {
    const lead = x.host || x.from === g.teller;
    const turn = () => x.gate('tt', 'card', () => {
      g.order = g.order.filter(id => P().some(p => p.id === id));
      const k = g.n % g.order.length;
      Object.assign(g, { teller: g.order[k], cards: tlPair(g.cats), truth: null, swap: 0, sec: {}, res: null, ph: 'pick' }); g.n++;
    });
    if (g.ph === 'start' && x.host) {
      if (a === 'cat') { g.cats = tlToggle(g.cats, d); LS.set('tlCfg', Object.assign({}, LS.get('tlCfg', {}), { cats: g.cats })); }
      if (a === 'rounds') { g.rounds = d; LS.set('tlCfg', Object.assign({}, LS.get('tlCfg', {}), { rounds: d })); }
      if (a === 'next') { Object.assign(g, { order: shuffle(onIds()), n: 0, pts: {}, st: { fool: {}, det: {} } }); g.total = g.order.length * g.rounds; turn(); }
      return;
    }
    if (a === 'pick' && g.ph === 'pick' && x.from === g.teller) g.truth = d ? 1 : 0;
    if (a === 'swap' && g.ph === 'pick' && x.from === g.teller && !g.swap) { g.swap = 1; g.truth = null; g.cards = tlPair(g.cats); }
    if (a === 'lock' && g.ph === 'pick' && x.from === g.teller && g.truth != null) g.ph = 'tell';
    if (a === 'vote' && g.ph === 'tell' && lead) { g.sec = {}; g.ph = 'vote'; }
    if (a === 'v' && g.ph === 'vote' && x.from !== g.teller) { g.sec[x.from] = d ? 1 : 0; if (allIn(g, tlVoters(g))) a = 'reveal'; else return; }
    if (a === 'reveal' && g.ph === 'vote' && Object.keys(g.sec).length) { g.prev = Object.assign({}, g.pts); g.res = tlScore(g.pts, g.st, g.teller, g.truth, g.sec); g.ph = 'rev'; return; }
    if (a === 'next' && g.ph === 'rev' && lead) { if (g.n >= g.total) g.ph = 'end'; else turn(); }
    if (a === 'skip' && x.host && (g.ph === 'pick' || g.ph === 'tell')) { if (g.n >= g.total) g.ph = 'end'; else turn(); }
    if (a === 'end' && x.host) g.ph = 'end';
    if (a === 'again' && x.host) Object.assign(g, { ph: 'start', n: 0, pts: {}, st: { fool: {}, det: {} }, total: 0 });
  }
};

/* ---------- זוגות ---------- */
const coupleIds = () => P().slice(0, 2).map(p => p.id);
const other = id => coupleIds().find(x => x !== id);
const csc = g => `<div class="scores">${coupleIds().map((id, i) => `<span class="sc ${id === myId() ? 'me' : ''}">${nm(id)}<em>${g.sc[i]}</em></span>`).join('')}</div>`;
function textAsk(g, label, waitFor) {
  const mine = g.sec[myId()];
  return mine != null ? `<p class="me-res ok">✓ נשלח: ${esc(mine)}</p><p class="hint">מחכים לתשובה של ${waitFor}</p>` :
    `<input id="ans" class="inp" placeholder="${label}" maxlength="40" autocomplete="off" onkeydown="if(event.key==='Enter')roomText()"><button class="btn pink" onclick="roomText()">לשלוח</button>`;
}
function roomText() { const el = $('#ans'), v = el && el.value.trim(); if (!v) return shake(el); roomA('ans', v); }

RG.wheel = {
  tr: 'couples', n: 'גלגל הלב', d: 'כל אחד בתורו מסובב, והגלגל מופיע אצל שניכם', min: 2, max: 2,
  init: g => Object.assign(g, { t: Math.random() < .5 ? 0 : 1, hearts: 0, ph: 'spin', rot: 0, from: 0, t0: 0, bag: [], cat: null, n: 0 }),
  view(g) {
    const ids = coupleIds(), t = ids[g.t], mine = t === myId(), can = mine || amHost();
    const el = Date.now() - (R.skew || 0) - g.t0, left = Math.max(0, WH_MS - el);
    if (g.ph === 'card' && left > 0 && R.ui.whS !== g.n) { R.ui.whS = g.n; whTicks(g.from, g.rot, el); }
    const top = whHead(g.hearts, nm(t)) + whRule(g.rule) + whWheel({ from: g.from, to: g.rot, el, spun: g.ph === 'card', on: g.ph === 'spin' && can ? A('spin') : '' });
    if (g.ph === 'spin') return top + (can ? `<p class="wh-call">${mine ? `${rgi(t, 'תורך', 'תורך')}. ${rgi(t, 'מוכן', 'מוכנה')}?` : `התור של ${nm(t)}`}</p>` + mainBtn('סובב אותי', A('spin'), 'style="font-size:22px"') : waitLine(`מחכים ש${nm(t)} ${rgi(t, 'יסובב', 'תסובב')} את הגלגל`));
    const c = WH()[g.cat], who = mine ? rgi(t, 'אתה מבצע', 'את מבצעת') : `${nm(t)} ${rgi(t, 'מבצע', 'מבצעת')}`, d = rgc(c.d, t);
    if (c.secret && !mine) return top + `<div ${afterAttr(left)}>` + whCard(c, who, null, `משימה סודית ל${nm(t)}. רק ${rgi(t, 'הוא יודע', 'היא יודעת')} מה צריך לעשות עד סוף הערב 😏`) + (amHost() ? ghostBtn('להמשיך', A('done', 1)) : '') + '</div>';
    return top + `<div ${afterAttr(left)}>` + whCard(c, who, rgc(g.q, t), c.secret ? `${rgi(t, 'זכור', 'זכרי')} את המשימה. ${nm(other(t))} לא ${rgi(other(t), 'רואה', 'רואה')} אותה` : d, c.timer ? timerEl(g, 10) : '') +
      (c.timer && !g.end ? ghostBtn(`⏱️ להפעיל ${c.timer} שניות`, A('timer')) : '') +
      mainBtn(c.secret ? 'שמרתי בסוד 🤫' : c.rule ? 'החוק בתוקף 📜' : 'עשינו! 💞', A('done', 1)) + `<div class="two">${ghostBtn('קלף אחר', A('other'))}${ghostBtn('ויתור, התור עובר', A('done', 0))}</div></div>`;
  },
  act(g, a, d, x) {
    const t = coupleIds()[g.t];
    if (a === 'spin' && g.ph === 'spin' && (x.host || x.from === t)) return x.gate('wheel', 'card', () => whPick(g));
    if (a === 'other' && g.ph === 'card') return x.gate('wheel', 'card', () => { g.q = draw('wh' + g.cat, WH()[g.cat].cards); g.t0 = 0; g.end = 0; });
    if (a === 'timer' && g.ph === 'card' && WH()[g.cat].timer) return startTimer(g, WH()[g.cat].timer);
    if (a === 'done' && g.ph === 'card') {
      const c = WH()[g.cat];
      if (g.rule && --g.rule.left <= 0) g.rule = null;
      if (d && c.rule) g.rule = { who: nm(t), q: esc(rgc(g.q, t)), left: WH_RULE_LEN };
      if (d) g.hearts++; g.t = 1 - g.t; g.ph = 'spin'; g.t0 = 0; g.end = 0;
    }
  }
};
RG.knowme = {
  tr: 'couples', n: 'כמה את/ה מכיר/ה אותי', d: 'עונים ומנחשים בו זמנית, כל אחד בטלפון שלו', min: 2, max: 2,
  init: g => Object.assign(g, { t: 0, sc: [0, 0], ph: 'start' }),
  view(g) {
    if (g.ph === 'start') return card(`<span class="who">איך משחקים</span><div class="q">אחד עונה על עצמו, השני מנחש. בו זמנית!</div><p class="hint">כל אחד כותב בטלפון שלו, ואז רואים אם זה תואם.</p>`) + mainBtn('שאלה ראשונה', A('next'));
    const a0 = coupleIds()[g.t], gs = other(a0), meA = myId() === a0;
    if (g.ph === 'ans') return csc(g) + card(`<span class="who">${meA ? 'עונים על עצמך' : `מנחשים מה ${nm(a0)} ${rgi(a0, 'יענה', 'תענה')}`}</span><div class="q">${esc(g.q)}</div>
      ${textAsk(g, meA ? 'התשובה שלך' : 'הניחוש שלך', nm(meA ? gs : a0))}`);
    return csc(g) + card(`<div class="q">${esc(g.q)}</div><div class="reveal"><div><small>${nm(a0)} ${rgi(a0, 'ענה', 'ענתה')}</small><b>${esc(g.sec[a0])}</b></div><div><small>${nm(gs)} ${rgi(gs, 'ניחש', 'ניחשה')}</small><b>${esc(g.sec[gs])}</b></div></div>
      <p class="hint" style="margin-top:14px">${nm(a0)}, זה נחשב?</p>`) +
      (meA || amHost() ? `<div class="two"><button class="btn ok" onclick="${A('score', 1)}">בול! נקודה</button><button class="btn ghost" onclick="${A('score', 0)}">פספוס</button></div>` : waitLine(`${nm(a0)} ${rgi(a0, 'מחליט', 'מחליטה')} אם זה נחשב`));
  },
  act(g, a, d, x) {
    const ids = coupleIds(), a0 = ids[g.t];
    const nx = () => x.gate('knowme', 'card', () => { g.q = draw('km', C.knowMe); g.sec = {}; g.ph = 'ans'; });
    if (a === 'next' && g.ph === 'start') return nx();
    if (a === 'ans' && g.ph === 'ans' && ids.includes(x.from)) { g.sec[x.from] = String(d).slice(0, 40); if (allIn(g, ids)) g.ph = 'rev'; return; }
    if (a === 'score' && g.ph === 'rev' && (x.host || x.from === a0)) { if (d) g.sc[1 - g.t]++; g.t = 1 - g.t; nx(); }
  }
};
RG.deep = {
  tr: 'couples', n: 'שאלות עומק', d: 'שלוש רמות, מקליל ועד הכי עמוק', min: 2, max: 2,
  init: g => Object.assign(g, { lvl: 0, t: 0, ph: 'start' }),
  view(g) {
    const tabs = `<div class="tabs">${LV.map((n, i) => `<button class="${i === g.lvl ? 'on' : ''}" onclick="${A('lvl', i)}">${n}</button>`).join('')}</div>`;
    if (g.ph === 'start') return tabs + card(`<span class="who">שאלות עומק</span><div class="q">בוחרים רמה ומתחילים</div>`) + mainBtn('שאלה ראשונה', A('next'));
    return tabs + card(`<span class="who">${nm(coupleIds()[g.t])} עונה</span><div class="q">${esc(rgc(g.q, coupleIds()[g.t]))}</div><p class="hint">אחרי התשובה, גם השני יכול להגיב</p>`) + mainBtn('השאלה הבאה', A('next'));
  },
  act(g, a, d, x) {
    const nx = () => x.gate('deep', 'card', () => { g.q = draw('deep' + g.lvl, C.deep[g.lvl]); g.ph = 'q'; });
    if (a === 'lvl') { g.lvl = d; return nx(); }
    if (a === 'next') { if (g.ph === 'q') g.t = 1 - g.t; nx(); }
  }
};
RG.ctod = {
  tr: 'couples', n: 'אמת או חובה זוגי', d: 'רומנטי, מצחיק וקצת מביך', min: 2, max: 2,
  init: g => Object.assign(g, { t: 0, sc: [0, 0], ph: 'choose' }),
  view(g) {
    const t = coupleIds()[g.t], mine = t === myId();
    if (g.ph === 'choose') return csc(g) + card(`<span class="who">התור של ${nm(t)}</span><div class="q">${mine ? 'אמת או חובה?' : `${nm(t)} ${rgi(t, 'בוחר', 'בוחרת')}...`}</div><p class="hint">ביצעת? נקודה. ויתרת? התור עובר.</p>`) +
      (mine || amHost() ? `<div class="two ct-two"><button class="btn ct-bt" onclick="${A('pick', 't')}"><b>אמת</b><small>עונים בכנות</small></button><button class="btn pink ct-bd" onclick="${A('pick', 'd')}"><b>חובה</b><small>עושים, בלי תירוצים</small></button></div>` : '');
    return csc(g) + card(`<span class="tag ${g.k}">${g.k === 't' ? 'אמת' : 'חובה'}</span><p class="hint">${roleLine(g.k, nm(t), nm(other(t)), pgen(t), pgen(other(t)))}</p><div class="q">${esc(rgc(g.q, t))}</div>`) +
      `<div class="two"><button class="btn ok" onclick="${A('done', 1)}">בוצע</button><button class="btn ghost" onclick="${A('done', 0)}">ויתור</button></div>`;
  },
  act(g, a, d, x) {
    const t = coupleIds()[g.t];
    if (a === 'pick' && g.ph === 'choose' && (x.host || x.from === t)) x.gate('ctod', 'card', () => { g.k = d === 't' ? 't' : 'd'; g.q = draw('ct' + g.k, g.k === 't' ? C.cTruth : C.cDare); g.ph = 'card'; });
    if (a === 'done' && g.ph === 'card') { if (d) g.sc[g.t]++; g.t = 1 - g.t; g.ph = 'choose'; }
  }
};
RG.cwyr = {
  tr: 'couples', n: 'מה הייתם מעדיפים', d: 'בוחרים בסתר, כל אחד בטלפון שלו', min: 2, max: 2,
  init: g => Object.assign(g, { match: 0, total: 0, ph: 'start' }),
  view(g) {
    const sc = `<div class="scores"><span class="sc">התאמות<em>${g.match}/${g.total}</em></span></div>`;
    if (g.ph === 'start') return card(`<span class="who">מה הייתם מעדיפים</span><div class="q">כל אחד בוחר בסתר</div><p class="hint">ורואים כמה אתם מתואמים</p>`) + mainBtn('שאלה ראשונה', A('next'));
    if (g.ph === 'pick') {
      const mine = g.sec[myId()];
      return sc + card(`<span class="who">בוחרים בסתר</span><div class="q">מה עדיף?</div>
      <div class="choices"><button class="choice ${mine === 0 ? 'picked' : ''}" onclick="${A('pick', 0)}">${esc(rgc(g.q[0], myId()))}</button><span class="or">או</span><button class="choice ${mine === 1 ? 'picked' : ''}" onclick="${A('pick', 1)}">${esc(rgc(g.q[1], myId()))}</button></div>
      <p class="hint">${mine == null ? '' : 'בחרת! מחכים לבחירה השנייה'}</p>`);
    }
    const ids = coupleIds(), m = g.sec[ids[0]] === g.sec[ids[1]];
    return sc + card(`<div class="q">${m ? 'מתואמים!' : 'דעות שונות'}</div>
      <div class="reveal">${ids.map(id => `<div><small>${nm(id)}</small><b>${esc(rgc(g.q[g.sec[id]], id))}</b></div>`).join('')}</div>
      <p class="hint" style="margin-top:12px">${m ? 'אתם על אותו גל.' : 'כל אחד מסביר בחצי דקה למה הוא צודק.'}</p>`) + mainBtn('השאלה הבאה', A('next'));
  },
  act(g, a, d, x) {
    const ids = coupleIds();
    if (a === 'next' && g.ph !== 'pick') return x.gate('cwyr', 'card', () => { g.q = draw('cwyr', C.cWyr).split('|'); g.sec = {}; g.ph = 'pick'; });
    if (a === 'pick' && g.ph === 'pick' && ids.includes(x.from)) {
      g.sec[x.from] = d ? 1 : 0;
      if (allIn(g, ids)) { g.total++; if (g.sec[ids[0]] === g.sec[ids[1]]) g.match++; g.ph = 'rev'; }
    }
  }
};
RG.mem = {
  tr: 'couples', n: 'הזיכרון שלנו', d: 'כל אחד כותב בסתר, ואז משווים', min: 2, max: 2,
  init: g => Object.assign(g, { sc: [0, 0], ph: 'start' }),
  view(g) {
    if (g.ph === 'start') return card(`<span class="who">הזיכרון שלנו</span><div class="q">מי זוכר יותר?</div><p class="hint">כל אחד כותב את התשובה שלו בסתר, ואז מחליטים מי צדק.</p>`) + mainBtn('שאלה ראשונה', A('next'));
    const ids = coupleIds();
    if (g.ph === 'ans') return csc(g) + card(`<span class="who">כל אחד כותב בסתר</span><div class="q">${esc(gx(g.q))}</div>${textAsk(g, gx('מה {אתה זוכר|את זוכרת}?', pgen(myId())), nm(other(myId())))}`);
    return csc(g) + card(`<div class="q">${esc(gx(g.q))}</div><div class="reveal">${ids.map(id => `<div><small>${nm(id)}</small><b>${esc(g.sec[id])}</b></div>`).join('')}</div><p class="hint" style="margin-top:12px">מי צדק?</p>`) +
      `<div class="two">${ids.map((id, i) => `<button class="btn pink" onclick="${A('who', i)}">${nm(id)}</button>`).join('')}</div>
      <div class="two"><button class="btn ok" onclick="${A('who', 2)}">שנינו</button><button class="btn ghost" onclick="${A('who', -1)}">אף אחד</button></div>`;
  },
  act(g, a, d, x) {
    const ids = coupleIds();
    const nx = () => x.gate('mem', 'card', () => { g.q = draw('mem', C.cMemory); g.sec = {}; g.ph = 'ans'; });
    if (a === 'next' && g.ph === 'start') return nx();
    if (a === 'ans' && g.ph === 'ans' && ids.includes(x.from)) { g.sec[x.from] = String(d).slice(0, 40); if (allIn(g, ids)) g.ph = 'rev'; return; }
    if (a === 'who' && g.ph === 'rev') { if (d === 2) { g.sc[0]++; g.sc[1]++; } else if (d >= 0) g.sc[d]++; nx(); }
  }
};

/* ---------- זוגות 18+ ---------- */
RG.spicy = {
  tr: 'spicy', n: 'זוגות 18+', d: 'אמת, חובה, אתגרים ופנטזיות בסוד, כל אחד בטלפון שלו', min: 2, max: 2,
  init: g => Object.assign(g, { ph: 'age', sec: {}, n: 0, t: 0, kept: 0, safe: SP.safe }),
  view(g) {
    const ids = coupleIds();
    const head = t => `<div class="sp-head"><b>${t}</b><button class="pill stop" onclick="${A('stop')}">עצירה</button></div>`;
    if (g.ph === 'age') return card(`${SP_ROPE}<div class="q">החדר הזה רק לגיל 18 ומעלה</div><ul class="sp-rules"><li>שניכם מעל גיל 18 ושניכם רוצים לשחק</li><li>על כל קלף אפשר לדלג, בלי הסבר ובלי לחץ</li><li>מילת ביטחון אחת עוצרת הכול, בכל רגע</li></ul>
      ${amHost() ? `<h2 class="sec">מילת ביטחון</h2><input id="sw" class="inp" value="${esc(g.safe)}" maxlength="16" autocomplete="off"><p class="hint">מי שאומר אותה, הכול עוצר. בלי שאלות.</p>` : ''}`, 'sp-gate') +
      (amHost() ? mainBtn('שנינו מעל 18, נכנסים', `roomA('age',$('#sw').value.trim())`) : waitLine('מחכים לאישור גיל אצל המארגן'));
    if (g.ph === 'lvl') {
      const mine = g.sec[myId()];
      return card(`<div class="q">עד כמה חם בא לך הערב?</div><p class="hint">הבחירה סודית. משחקים ברמה הנמוכה מבין שניכם, כך שאף אחד לא נדחף מעבר למה שנוח לו.</p>
        <div class="choices sp-heat">${spHeatBtns(mine, k => A('lvl', k))}</div>
        <p class="hint">${mine == null ? '' : 'בחרת! מחכים לבחירה השנייה'}</p>`);
    }
    if (g.ph === 'stop') return card(`<div class="q">עצרנו. הכול בסדר.</div><p>מילת הביטחון: <b>${esc(g.safe)}</b>. היא עובדת תמיד, גם באמצע קלף.</p><p class="hint">רגע לנשום, לשתות מים ולשאול אחד את השני מה שלומו. ממשיכים רק אם שניכם באמת רוצים.</p>`) +
      mainBtn('ממשיכים', A('deck')) + (amHost() ? ghostBtn('מספיק להערב', A('_menu')) : '');
    if (g.ph === 'deck') return head('אחרי חצות') + spMisBar(g.mis) + `<div class="deck" onclick="${A('draw')}">${spBack()}</div>
      <p class="hint" style="text-align:center">מרימים קלף: אמת, חובה, אתגר לשניכם, פנטזיה או משימה. מילת ביטחון: ${esc(g.safe)}</p>`;
    if (g.ph === 'card') {
      const who = g.kind === 'c' ? 'שניכם' : nm(ids[g.t]);
      return head('אחרי חצות') + spMisBar(g.mis) + `<div class="card s sp-kc">${spKind(g.kind)}<span class="tag k${g.kind}">${KIND[g.kind]} · ${who}</span>${g.kind === 'c' ? '' : `<p class="hint">${roleLine(g.kind, nm(ids[g.t]), nm(other(ids[g.t])), pgen(ids[g.t]), pgen(other(ids[g.t])))}</p>`}${g.kind === 'm' ? `<p class="hint">לשלושת הקלפים הבאים</p>` : ''}<div class="q">${esc(g.kind === 'c' ? gx(g.q) : rgc(g.q, ids[g.t]))}</div>${timerEl(g, 10)}</div>
        ${g.kind === 'c' && !g.end ? ghostBtn('טיימר דקה', A('timer')) : ''}
        <div class="two"><button class="btn ghost" onclick="${A('next', 0)}">דילוג</button><button class="btn" onclick="${A('next', 1)}">${g.kind === 'm' ? 'קיבלתי' : 'עשינו'}</button></div>`;
    }
    if (g.ph === 'fx') {
      const mine = g.sec[myId()];
      return head('אחרי חצות') + card(`<span class="tag kf">התאמת פנטזיות</span><div class="q">${esc(rgc(g.q, myId()))}</div><p class="hint">בא לך לנסות את זה איתי? עונים בסתר. אם אין התאמה, לא נגלה מי אמר לא.</p>
        ${mine == null ? `<div class="two"><button class="btn ghost" onclick="${A('fx', 0)}">לא בשבילי</button><button class="btn" onclick="${A('fx', 1)}">כן</button></div>` : '<p class="me-res">✓ ענית. מחכים לתשובה השנייה</p>'}`);
    }
    if (g.ph === 'fxr') return head('אחרי חצות') + `<div class="card s match${g.match ? ' yes' : ''}">${g.match ? `<span class="tag kf">יש התאמה</span><div class="q">${esc(gx(g.q))}</div><p class="hint">שניכם אמרתם כן. מתי מתכננים?</p>` : `<div class="q">לא הפעם</div><p class="hint">אין התאמה בפנטזיה הזאת. ממשיכים הלאה, בלי שאלות.</p>`}</div>` + mainBtn('לקלף הבא', A('next', 0));
  },
  act(g, a, d, x) {
    const ids = coupleIds();
    if (a === 'stop' && g.ph !== 'age' && g.ph !== 'lvl') { g.end = 0; g.ph = 'stop'; return; }
    if (a === 'age' && g.ph === 'age' && x.host) { LS.set('age18', true); if (d) { g.safe = String(d).slice(0, 16); SP.safe = g.safe; LS.set('safe', g.safe); } g.sec = {}; g.lvl = 0; g.max = 0; g.ph = 'deck'; return; }
    if (a === 'lvl' && g.ph === 'lvl' && ids.includes(x.from)) {
      g.sec[x.from] = d; if (allIn(g, ids)) { g.lvl = Math.min(...ids.map(id => g.sec[id])); g.max = Math.max(...ids.map(id => g.sec[id])); g.sec = {}; g.ph = 'deck'; } return;
    }
    if (g.ph === 'age' || g.ph === 'lvl') return;
    if (a === 'deck') { g.ph = 'deck'; return; }
    if (a === 'down') { g.lvl = Math.max(0, g.lvl - 1); g.ph = 'deck'; return; }
    if (a === 'set' && d <= g.max) { g.lvl = d; return; }
    if (a === 'timer') { startTimer(g, 60); return; }
    if (a === 'fx' && g.ph === 'fx' && ids.includes(x.from)) { g.sec[x.from] = d ? 1 : 0; if (allIn(g, ids)) { g.match = ids.every(id => g.sec[id] === 1); g.sec = {}; g.ph = 'fxr'; } return; }
    if (a === 'next' && (g.ph === 'card' || g.ph === 'fxr')) {
      if (g.kind !== 'm' && g.mis && --g.mis.left <= 0) g.mis = null;
      if (g.kind === 'm' && d) g.mis = { who: nm(ids[g.t]), q: esc(rgc(g.q, ids[g.t])), left: SP_MIS_LEN };
      if (d) g.kept++; if (g.kind !== 'c' && g.kind !== 'f') g.t = 1 - g.t; a = 'draw';
    }
    if (a === 'draw' && g.ph !== 'fx') x.gate('spicy', 'card', () => {
      g.n++; g.end = 0; const L = C.spicy[g.lvl];
      g.kind = spKindPick(g.n, L, g.mis && g.mis.left > 0);
      g.q = draw('sp' + g.lvl + g.kind, L[g.kind]); g.sec = {}; g.ph = g.kind === 'f' ? 'fx' : 'card';
    });
  }
};

/* ---------- קבוצות: לחישות ----------
   האפליקציה לוחשת שאלה לטלפון של שחקן אחד. הוא בוחר שם ואומר אותו בקול, ושניהם נכנסים לדו־קרב של עד 10 שניות.
   מי שנלחש עליו מנצח = השאלה נחשפת אצל כולם. תיקו = מי שנלחש עליו מנצח. מי שנלחש עליו מקבל את הלחישה הבאה. */
const LW_MODES = [['nice', '💛', 'פרגונים', 'שאלות שמחמיאות'], ['spicy', '😈', 'סכסוכים', 'עוקצני ומצחיק, בלי לפגוע באמת'], ['hot', '🔥', 'סכסוכים 18+', 'נועז ומיני, רק למבוגרים']];
function lwAge() {
  if (LS.get('age18', false)) return roomA('mode', 'hot');
  const m = $('#modal');
  m.innerHTML = `<div class="sheet"><div class="q" style="text-align:center">כולם כאן מעל 18?</div><p class="note" style="text-align:center">בסכסוכים 18+ יש שאלות נועזות ומיניות. משחקים רק אם כולם בחדר מבוגרים ומרגישים בנוח.</p>
  <button class="btn" onclick="LS.set('age18',true);closeModal();roomA('mode','hot')">כן, כולם מעל 18</button><button class="btn ghost" onclick="closeModal();roomRender()">לא, בלי 18+</button></div>`;
  m.hidden = false;
}
const LW_CH = {
  finger: { ic: '☝️', n: 'אצבע מזל', d: 'שניכם שמים אצבע על המסך ולא מרימים. האפליקציה בוחרת מנצח באקראי' },
  rps: { ic: '✊', n: 'אבן, נייר ומספריים', d: 'כל אחד בוחר בסוד בטלפון שלו' },
  taps: { ic: '⚡', n: 'הקשה מטורפת', d: '10 שניות. מי שמקיש יותר פעמים מנצח' }
};
const LW_COL = [['#ff4f6d', 'אדום'], ['#2f7de8', 'כחול'], ['#ffc233', 'צהוב'], ['#1fbf72', 'ירוק'], ['#a35bff', 'סגול']];
const LW_RPS = { r: ['✊', 'אבן'], p: ['✋', 'נייר'], s: ['✌️', 'מספריים'] };
const LW_CD = 3000, LW_LEN = 10000;
const lwHostNow = () => Date.now() - (R.skew || 0);
function lwOwn() {
  const el = $('#lwq'), v = el && el.value.trim();
  if (!v || v.length < 4) return shake(el);
  R.ui.lwW = 0; roomA('own', v); roomRender();
}
function lwUi(g) { if (!R.ui.lw || R.ui.lw.k !== g.k) R.ui.lw = { k: g.k }; return R.ui.lw; }
function lwNextWho(g) {
  const on = onIds(), rc = id => g.rc[id] || 0, min = Math.min(...on.map(rc));
  if (g.t && on.includes(g.t) && rc(g.t) <= min + 1) { g.cur = g.t; return; }
  roomPick(g);
}
function lwDuelStart(g, pick) {
  let ch = pick;
  if (!LW_CH[ch] || !g.chs.includes(ch)) { const [c, b] = fairNext(g.chs, g.chBag, g.ch); g.chBag = b; ch = c; }
  Object.assign(g, { ph: 'duel', ch, k: rid(), sec: {}, hold: {}, pickAt: 0, draw: 0, go: 0, end: 0, seq: null, tc: null });
  if (ch === 'taps') { g.go = Date.now() + LW_CD; g.end = g.go + LW_LEN + 1500; }
}
function lwResolve(g, win) {
  Object.assign(g, { ph: 'res', win, rev: !!win && win === g.t, end: 0, pickAt: 0 });
  g.hist.push({ q: g.q, t: g.t, f: g.cur, rev: g.rev });
  g.cnt[g.t] = (g.cnt[g.t] || 0) + 1;
}
function lwTap(e) {
  e && e.preventDefault();
  const g = R.s.g; if (!g || g.ph !== 'duel' || g.ch !== 'taps') return;
  const u = lwUi(g), t = lwHostNow() - g.go;
  if (t < 0 || t > LW_LEN || u.sent) return;
  u.n = (u.n || 0) + 1; buzz(6); window.SFX && SFX.pop();
  const el = document.getElementById('lwn'); if (el) el.textContent = u.n;
  const b = document.getElementById('lwt'); if (b) { b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); }
}
function lwHold(on, e) {
  const g = R.s.g; if (!g || g.ph !== 'duel' || g.ch !== 'finger') return;
  const u = lwUi(g);
  if (on) {
    e && e.preventDefault();
    if (u.hold) return;
    u.hold = 1; u.x = e ? e.clientX : 0; u.y = e ? e.clientY : 0;
    const up = () => { document.removeEventListener('pointerup', up); document.removeEventListener('pointercancel', up); lwHold(0); };
    document.addEventListener('pointerup', up); document.addEventListener('pointercancel', up);
    buzz(20); roomA('h', 1); roomRender();
  } else if (u.hold) { u.hold = 0; roomA('h', 0); roomRender(); }
}
const lwVs = g => `<div class="lw-vs"><span class="${g.win === g.cur ? 'w' : ''}">${nm(g.cur)}<small>לחש/ה</small></span><i>⚔️</i><span class="${g.win === g.t ? 'w' : ''}">${nm(g.t)}<small>נלחש/ה</small></span></div>`;
RG.whisper = {
  tr: 'groups', n: 'לחישות', d: 'לחישה סודית, שם בקול, ודו־קרב על חשיפת השאלה', min: 3,
  init: g => Object.assign(g, { ph: 'start', mode: LS.get('lwMode', 'nice') === 'hot' ? 'spicy' : LS.get('lwMode', 'nice'), chs: (x => x.length ? x : Object.keys(LW_CH))(LS.get('lwCh', Object.keys(LW_CH)).filter(k => LW_CH[k])), hist: [], rc: {}, cnt: {}, bag: [], chBag: [], n: 0 }),
  view(g) {
    const me = myId(), M = LW_MODES.find(m => m[0] === g.mode), duelist = [g.cur, g.t].includes(me);
    const demo = R.demo ? '<p class="note warn lw-demo">🤖 מצב הדגמה: נועה, רון ומאיה הם בוטים. בערב אמיתי כל אחד משחק מהטלפון שלו.</p>' : '';
    const hero = demo + `<div class="lw-hero"><div class="lw-logo">🤫</div><div><b>לחישות</b><small>${M[1]} ${M[2]}</small></div></div>`;
    if (g.ph === 'start') {
      const rules = `<div class="card g lw-rules"><span class="who">איך משחקים</span><ol>
        <li>האפליקציה לוחשת שאלה לטלפון של מישהו אחד. רק הוא רואה אותה.</li>
        <li>הוא בוחר שם ואומר אותו <b>בקול</b>. כולם שומעים רק את השם.</li>
        <li>מי שנלחש עליו בוחר דו־קרב: אצבע מזל, אבן נייר ומספריים או הקשה מטורפת. אם הוא מנצח, השאלה נחשפת אצל כולם.</li>
        <li>תיקו? מי שנלחש עליו מנצח. והלחישה הבאה עוברת אליו.</li></ol></div>`;
      if (!amHost()) return hero + rules + waitLine('המארגן בוחר מצב ואתגרים');
      return hero + `<div class="tr-modes three">${LW_MODES.map(([k, ic, n, d]) => `<button class="${g.mode === k ? 'on' : ''}" onclick="${k === 'hot' ? 'lwAge()' : A('mode', k)}"><span>${ic}</span><b>${n}</b><small>${d}</small></button>`).join('')}</div>
      <h2 class="sec">אתגרים בדו־קרב (מי שנלחש עליו בוחר)</h2>
      <div class="lw-chs">${Object.entries(LW_CH).map(([k, c]) => `<button class="${g.chs.includes(k) ? 'on' : ''}" onclick="${A('ch', k)}"><span>${c.ic}</span><b>${c.n}</b></button>`).join('')}</div>` + rules + mainBtn('יאללה, ללחישה הראשונה 🤫', A('next'));
    }
    if (g.ph === 'pick') {
      if (R.ui.lwN !== g.n) { R.ui.lwN = g.n; R.ui.lwW = 0; }
      if (me === g.cur && !g.src && !R.ui.lwW) return `<div class="card g lw-secret"><span class="who">🤫 ${esc(pName(me))}, תורך ללחוש</span><div class="q">איזו לחישה?</div>
        <div class="lw-src"><button onclick="${A('src', 'bank')}"><span>🎲</span><b>שאלה מהמאגר</b><small>האפליקציה בוחרת לך שאלה</small></button>
        <button onclick="R.ui.lwW=1;roomRender();setTimeout(()=>{const t=$('#lwq');t&&t.focus()},50)"><span>✍️</span><b>לחישה אישית</b><small>כותבים שאלה משלך</small></button></div></div>`;
      if (me === g.cur && R.ui.lwW) return `<div class="card g lw-secret"><span class="who">✍️ לחישה אישית</span>
        <p class="hint">כותבים שאלה שמתחילה ב"מי פה..." או "עם מי...". רק את/ה ${g.mode === 'nice' ? 'תראה אותה, אלא אם יחשפו אותה. שיהיה משהו טוב 💛' : 'תראה אותה, אלא אם יחשפו אותה.'}</p>
        <textarea id="lwq" class="inp lw-ta" maxlength="140" rows="3" placeholder="מי פה..."></textarea></div>` + mainBtn('ללחוש את זה 🤫', 'lwOwn()') + ghostBtn('חזרה', 'R.ui.lwW=0;roomRender()');
      if (me === g.cur) return `<div class="card g lw-secret"><span class="who">🤫 ${g.own ? 'השאלה שכתבת' : 'לחישה רק בשבילך'}</span><div class="q">${esc(g.q)}</div>
        <p class="hint">בוחרים שם, ואומרים אותו בקול. רק את השם!</p>
        <div class="lk-names">${P().filter(p => p.id !== me).map(p => `<button onclick="${A('name', p.id)}">${esc(p.name)}</button>`).join('')}</div></div>` +
        `<div class="two">${ghostBtn('🔀 שאלה אחרת', A('skipq'), 'style="min-height:48px;font-size:16px"')}${ghostBtn('✍️ לחישה אישית', 'R.ui.lwW=1;roomRender();setTimeout(()=>{const t=$(\'#lwq\');t&&t.focus()},50)', 'style="min-height:48px;font-size:16px"')}</div>`;
      return hero + `<div class="card g lw-wait"><div class="lw-ear">👂</div><div class="q">${g.src ? `${nm(g.cur)} ${rgi(g.cur, 'קיבל', 'קיבלה')} לחישה...` : `תור ${nm(g.cur)} ללחוש...`}</div><p class="hint">${g.src ? `רק ${nm(g.cur)} ${rgi(g.cur, 'רואה', 'רואה')} את השאלה. עוד רגע נשמע שם.` : `${rgi(g.cur, 'בוחר', 'בוחרת')} שאלה מהמאגר או לחישה אישית`}</p></div>` +
        (amHost() ? ghostBtn('לדלג על התור', A('skipturn')) : '');
    }
    if (g.ph === 'named') {
      const sub = me === g.cur ? 'עכשיו להגיד את השם בקול! 📢' : me === g.t ? `זה את/ה! 😳 ${g.mode === 'nice' ? 'משהו טוב נאמר עליך.' : 'משהו נאמר עליך...'} נצח/י בדו־קרב כדי לגלות מה` : `רק ${nm(g.cur)} ${rgi(g.cur, 'יודע', 'יודעת')} מה השאלה`;
      return `<div class="card g lw-named"><span class="who">${nm(g.cur)} ${rgi(g.cur, 'בחר', 'בחרה')} ב...</span><div class="lw-big">${nm(g.t)}</div><p class="hint">${sub}</p></div>` +
        (duelist || amHost() ? mainBtn('לדו־קרב ⚔️', A('duel')) : waitLine('מחכים לדו־קרב...'));
    }
    if (g.ph === 'choose') {
      return lwVs(g) + `<div class="card g lw-pick"><span class="who">⚔️ ${me === g.t ? 'את/ה בוחר/ת את הדו־קרב' : nm(g.t) + ' ' + rgi(g.t, 'בוחר', 'בוחרת') + ' את הדו־קרב'}</span>
        ${me === g.t ? '<p class="hint">תבחר/י במה יש לך הכי הרבה סיכוי לנצח ולגלות את השאלה</p>' : ''}
        <div class="lw-chs pick">${g.chs.map(k => `<button ${me === g.t || amHost() ? `onclick="${A('pickch', k)}"` : 'disabled'}><span>${LW_CH[k].ic}</span><b>${LW_CH[k].n}</b><small>${LW_CH[k].d}</small></button>`).join('')}
        <button class="rnd" ${me === g.t || amHost() ? `onclick="${A('pickch', 'rnd')}"` : 'disabled'}><span>🎲</span><b>הפתעה</b><small>האפליקציה מגרילה</small></button></div></div>` +
        (me !== g.t && amHost() ? waitLine('בתור מארגן אפשר גם לבחור במקומו') : me !== g.t ? waitLine('מחכים לבחירה...') : '');
    }
    if (g.ph === 'duel') {
      const c = LW_CH[g.ch], u = lwUi(g), head = lwVs(g) + `<div class="lw-ch"><span>${c.ic}</span><b>${c.n}</b><small>${c.d}</small></div>`;
      const skip = amHost() ? ghostBtn('לדלג על הדו־קרב (השאלה נשארת סוד)', A('skipduel'), 'style="min-height:46px;font-size:15px"') : '';
      if (g.ch === 'taps') {
        if (!duelist) return head + `<div class="lw-countdown" data-ring="${g.go + LW_LEN}" data-rdur="${LW_LEN}"><div class="timer" data-end="${g.go + LW_LEN}" data-low="3">10</div></div>` + waitLine('מי יקיש יותר? 🔥') + skip;
        return head + `<div class="timer lw-tt" data-end="${g.go + LW_LEN}" data-low="3">10</div>
          <button id="lwt" class="lw-tap" onpointerdown="lwTap(event)"><b id="lwn">${u.n || 0}</b><small>${lwHostNow() < g.go ? 'מתכוננים...' : 'להקיש! להקיש!'}</small></button>` + skip;
      }
      if (g.ch === 'rps') {
        const mine = g.sec[me];
        const drawN = g.draw ? `<p class="tr-res">תיקו! ${g.draw > 1 ? '(' + g.draw + ') ' : ''}עוד פעם</p>` : '';
        if (!duelist) return head + drawN + `<div class="lw-rps watch">${[g.cur, g.t].map(id => `<span>${nm(id)}<i>${g.sec[id] ? '✓' : '🤔'}</i></span>`).join('')}</div>` + skip;
        return head + drawN + `<div class="lw-rps">${Object.entries(LW_RPS).map(([k, [ic, n]]) => `<button class="${mine === k ? 'on' : ''}" ${mine ? 'disabled' : `onclick="${A('rps', k)}"`}><span>${ic}</span>${n}</button>`).join('')}</div>` +
          waitLine(mine ? `בחרת! מחכים ל${nm(me === g.cur ? g.t : g.cur)}...` : 'בוחרים בסוד') + skip;
      }
      // אצבע מזל
      const both = g.hold[g.cur] && g.hold[g.t];
      const st = [g.cur, g.t].map((id, i) => `<span class="${g.hold[id] ? 'on' : ''}" style="--c:${LW_COL[i ? 1 : 0][0]}">${nm(id)}<i>${g.hold[id] ? '☝️' : '…'}</i></span>`).join('');
      if (!duelist) return head + `<div class="lw-rps watch fg">${st}</div>` + waitLine(both ? 'בוחרים... 🥁' : 'מחכים ששניהם ישימו אצבע') + skip;
      const col = LW_COL[me === g.cur ? 0 : 1][0];
      return head + `<div class="lw-pad ${u.hold ? 'on' : ''} ${both ? 'go' : ''}" style="--c:${col}" onpointerdown="lwHold(1,event)">${u.hold ? `<i class="lw-dot" style="left:${u.x}px;top:${u.y}px"></i>` : ''}<b>${u.hold ? (both ? 'לא להרים! בוחרים... 🥁' : 'מחכים לאצבע השנייה') : 'שימו אצבע כאן ☝️'}</b></div>
        <div class="lw-rps watch fg">${st}</div>` + skip;
    }
    if (g.ph === 'res') {
      const meWin = g.win === me;
      const rpsLine = g.ch === 'rps' && g.sec[g.cur] && g.sec[g.t] ? `<p class="hint">${nm(g.cur)} ${LW_RPS[g.sec[g.cur]][0]} מול ${LW_RPS[g.sec[g.t]][0]} ${nm(g.t)}</p>` : '';
      const tapLine = g.ch === 'taps' ? `<p class="hint">${nm(g.cur)} ${g.sec[g.cur] || 0} הקשות מול ${g.sec[g.t] || 0} של ${nm(g.t)}</p>` : '';
      const head = lwVs(g) + `<div class="lw-wbox">${g.win ? `🏆 ${nm(g.win)} ${rgi(g.win, 'ניצח', 'ניצחה')}!${meWin ? ' (זה את/ה!)' : ''}` : 'הדו־קרב בוטל'}</div>` + rpsLine + tapLine;
      const q = g.rev ? `<div class="card g lw-reveal"><span class="who">${g.own ? 'השאלה ש' + nm(g.cur) + ' ' + rgi(g.cur, 'כתב', 'כתבה') : 'השאלה הייתה'}</span><div class="q">${esc(g.q)}</div><p class="hint">והתשובה: ${nm(g.t)} ${M[1]}</p></div>`
        : `<div class="card g lw-wait"><div class="lw-ear">🔒</div><div class="q">השאלה נשארת סוד</div><p class="hint">${me === g.t ? 'רק ' + nm(g.cur) + ' ' + rgi(g.cur, 'יודע', 'יודעת') + '... ' : ''}${g.mode !== 'nice' ? 'בסוף הערב כל אחד יוכל לגלות מה לחשו עליו' : ''}</p></div>`;
      const anyway = !g.rev && g.mode === 'nice' && me === g.cur ? mainBtn('לגלות בכל זאת 💛', A('reveal')) : '';
      return head + q + anyway + (amHost() ? mainBtn('הלחישה הבאה 🤫', A('next')) + ghostBtn('סיום ותוצאות', A('end')) : waitLine(`הלחישה הבאה הולכת ל${nm(g.t)}`));
    }
    // סיום
    const all = P().map(p => [p, g.cnt[p.id] || 0]).sort((a, b) => b[1] - a[1]);
    const mine = g.hist.filter(h => h.t === me), u = R.ui;
    return hero + `<div class="card g lw-end"><span class="who">${g.mode === 'nice' ? 'מי קיבל הכי הרבה פרגונים' : 'על מי לחשו הכי הרבה'}</span>
      <div class="q huge">${all.length && all[0][1] ? '👑 ' + all.filter(x => x[1] === all[0][1]).map(x => esc(x[0].name)).join(' ו') : '🤷'}</div>
      <ul class="list">${all.map(([p, x]) => `<li><span>${esc(p.name)}</span><span>${x}</span></li>`).join('')}</ul></div>
      <div class="card g lw-mine"><span class="who">${g.mode === 'nice' ? 'מה לחשו עליי 💛' : 'תגלו לי הכל 😈'}</span>
      ${!mine.length ? '<p class="hint">הפעם לא לחשו עליך. בסיבוב הבא! 😉</p>' : u.lwAll ? `<ul class="lw-list">${mine.map(h => `<li>${esc(h.q)}<small>${nm(h.f)}${h.rev ? '' : ' · היה סוד עד עכשיו'}</small></li>`).join('')}</ul>` : `<p class="hint">לחשו עליך ${mine.length} פעמים. רק את/ה רואה את זה בטלפון שלך.</p><button class="btn ghost" onclick="R.ui.lwAll=1;roomRender()">לגלות 👀</button>`}</div>` +
      (amHost() ? mainBtn('עוד סיבוב!', A('again')) : waitLine('המארגן מחליט מה הלאה'));
  },
  act(g, a, d, x) {
    const duel = [g.cur, g.t];
    if (a === 'name' && g.ph === 'pick' && x.from === g.cur) { if (!P().some(p => p.id === d) || d === g.cur) return; g.t = d; g.ph = 'named'; return; }
    if (a === 'skipq' && g.ph === 'pick' && x.from === g.cur) { g.own = 0; g.src = 'bank'; g.q = draw('lw_' + g.mode, WHISPER[g.mode]); return; }
    if (a === 'own' && g.ph === 'pick' && x.from === g.cur) { const t = String(d || '').trim().slice(0, 140); if (t) { g.q = t; g.own = 1; g.src = 'own'; } return; }
    if (a === 'src' && g.ph === 'pick' && x.from === g.cur && d === 'bank') { if (g.own) { g.own = 0; g.q = draw('lw_' + g.mode, WHISPER[g.mode]); } g.src = 'bank'; return; }
    if (a === 'duel' && g.ph === 'named' && (duel.includes(x.from) || x.host)) { if (g.chs.length > 1) g.ph = 'choose'; else lwDuelStart(g); return; }
    if (a === 'pickch' && g.ph === 'choose' && (x.from === g.t || x.host)) return lwDuelStart(g, d);
    if (a === 'reveal' && g.ph === 'res' && x.from === g.cur && g.mode === 'nice') { g.rev = 1; g.hist[g.hist.length - 1].rev = true; return; }
    if (g.ph === 'duel' && duel.includes(x.from)) {
      if (a === 'd' && g.sec[x.from] == null) {
        g.sec[x.from] = d;
        if (g.ch === 'taps' && g.sec[g.cur] != null && g.sec[g.t] != null) { const a1 = +g.sec[g.cur] || 0, b1 = +g.sec[g.t] || 0; lwResolve(g, a1 > b1 ? g.cur : g.t); }
        return;
      }
      if (a === 'rps' && LW_RPS[d] && !g.sec[x.from]) {
        g.sec[x.from] = d;
        const p = g.sec[g.cur], q = g.sec[g.t];
        if (p && q) {
          if (p === q) { g.sec = {}; g.draw++; return; }
          lwResolve(g, { r: 's', p: 'r', s: 'p' }[p] === q ? g.cur : g.t);
        }
        return;
      }
      if (a === 'h' && g.ch === 'finger') {
        g.hold[x.from] = d ? 1 : 0;
        if (g.hold[g.cur] && g.hold[g.t]) { if (!g.pickAt) { g.pickAt = Date.now() + 2200 + Math.random() * 1200; g.end = g.pickAt; } }
        else { g.pickAt = 0; g.end = 0; }
        return;
      }
    }
    if (!x.host) return;
    if (a === 'mode' && g.ph === 'start' && LW_MODES.some(m => m[0] === d)) { g.mode = d; LS.set('lwMode', d); }
    if (a === 'ch' && g.ph === 'start') { const s = g.chs.includes(d) ? g.chs.filter(k => k !== d) : g.chs.concat(d); if (!s.length) return toast('צריך לפחות אתגר אחד'); g.chs = s; g.chBag = []; LS.set('lwCh', s); }
    const nx = () => x.gate('whisper', 'card', () => {
      if (g.ph !== 'start') lwNextWho(g); else roomPick(g);
      g.rc[g.cur] = (g.rc[g.cur] || 0) + 1;
      Object.assign(g, { q: draw('lw_' + g.mode, WHISPER[g.mode]), own: 0, src: null, t: null, win: null, rev: false, sec: {}, ph: 'pick', end: 0 }); g.n++;
    });
    if (a === 'next' && (g.ph === 'start' || g.ph === 'res')) nx();
    if (a === 'skipturn' && g.ph === 'pick') { g.t = null; nx(); }
    if (a === 'skipduel' && g.ph === 'duel') lwResolve(g, null);
    if (a === 'end') g.ph = 'end';
    if (a === 'again') Object.assign(g, { ph: 'start', hist: [], rc: {}, cnt: {}, n: 0, t: null });
  },
  timeUp(g) {
    if (g.ph !== 'duel') return;
    if (g.ch === 'taps') { const a1 = +g.sec[g.cur] || 0, b1 = +g.sec[g.t] || 0; return lwResolve(g, a1 > b1 ? g.cur : g.t); }
    if (g.ch === 'finger' && g.pickAt && g.hold[g.cur] && g.hold[g.t]) return lwResolve(g, Math.random() < .5 ? g.cur : g.t);
  },
  tick(g) {
    lwBots(g);
    if (g.ph !== 'duel') return;
    if (g.ch === 'taps' && [g.cur, g.t].includes(myId())) {
      const u = lwUi(g), t = lwHostNow() - g.go, s = document.querySelector('#lwt small');
      if (s) { const tx = t < 0 ? 'מתכוננים... ' + Math.ceil(-t / 1000) : t <= LW_LEN ? 'להקיש! להקיש!' : 'נגמר!'; if (s.textContent !== tx) s.textContent = tx; }
      if (t > LW_LEN + 150 && !u.sent) { u.sent = 1; roomA('d', u.n || 0); }
    }
  }
};


/* ---------- לחישות: מצב הדגמה מטלפון אחד, עם 3 שחקנים בוטים (בלי חדר ובלי אינטרנט) ---------- */
function lwDemo() {
  const name = LS.get('roomName', '') || 'אני', me = { id: 'hme', name, g: LS.get('myG', null), host: true };
  const bots = [['bnoa', 'נועה 🤖', 'f'], ['bron', 'רון 🤖', 'm'], ['bmay', 'מאיה 🤖', 'f']].map(([id, n, g]) => ({ id, name: n, g }));
  const players = [{ id: me.id, name, g: me.g }].concat(bots);
  R = { role: 'host', code: '000000', me, demo: 1, online: players.map(p => p.id), ui: {}, skew: 0, conn: { send() {}, close() {} },
    s: { host: me.id, ph: 'open', players, game: null, g: null } };
  roomTicker(); roomHostAct(me.id, '_game', 'whisper');
}
const lwIsBot = id => !!R && !!R.demo && id && id[0] === 'b';
function lwBotLater(key, ms, fn) {
  const k = R.ui.bk || (R.ui.bk = {}); if (k[key]) return; k[key] = 1;
  setTimeout(() => { if (R && R.demo && R.s.game === 'whisper') fn(); }, Math.max(0, ms));
}
function lwBots(g) {
  if (!R || !R.demo || R.role !== 'host') return;
  const act = (id, a, d) => roomHostAct(id, a, d), rnd = (a, b) => a + Math.random() * (b - a), K = g.n + ':' + g.ph + ':' + (g.k || '');
  if (g.ph === 'pick' && lwIsBot(g.cur)) lwBotLater(K + 'p', rnd(1800, 3200), () => {
    const gg = R.s.g; if (gg.ph !== 'pick') return;
    act(gg.cur, 'src', 'bank');
    const others = P().filter(p => p.id !== gg.cur).map(p => p.id), pick = Math.random() < .5 ? myId() : rnd2(others);
    act(gg.cur, 'name', pick);
  });
  if (g.ph === 'named' && lwIsBot(g.cur) && lwIsBot(g.t)) lwBotLater(K + 'n', 2500, () => R.s.g.ph === 'named' && act(R.s.g.cur, 'duel'));
  if (g.ph === 'choose' && lwIsBot(g.t)) lwBotLater(K + 'c', rnd(1200, 2200), () => R.s.g.ph === 'choose' && act(R.s.g.t, 'pickch', 'rnd'));
  if (g.ph !== 'duel') return;
  [g.cur, g.t].filter(lwIsBot).forEach(id => {
    if (g.ch === 'taps') lwBotLater(K + id, g.go + LW_LEN + 200 - Date.now(), () => { const gg = R.s.g; if (gg.ph === 'duel' && gg.k === g.k) act(id, 'd', Math.round(rnd(32, 62))); });
    if (g.ch === 'rps' && !g.sec[id]) lwBotLater(K + id + (g.draw || 0), rnd(700, 2200), () => { const gg = R.s.g; if (gg.ph === 'duel' && gg.k === g.k && !gg.sec[id]) act(id, 'rps', rnd2(['r', 'p', 's'])); });
    if (g.ch === 'finger' && !g.hold[id]) lwBotLater(K + id + 'h', rnd(500, 1200), () => { const gg = R.s.g; if (gg.ph === 'duel' && gg.k === g.k && !gg.hold[id]) act(id, 'h', 1); });
  });
}
const rnd2 = a => a[Math.floor(Math.random() * a.length)];
const ROOM_ORDER = [['flow', ['flow']], ['groups', ['gtod', 'whisper', 'whoami', 'trivia', 'likely', 'spy', 'taspir', 'tt', 'charades']], ['couples', ['wheel', 'knowme', 'deep', 'ctod', 'cwyr', 'mem']], ['spicy', ['spicy']]];

/* ================= מנוע החדר ================= */
function roomA(a, d) {
  if (!R || !R.s) return;
  if (R.role === 'host') return roomHostAct(R.me.id, a, d);
  if (a === 'mark' && R.s.g) d = { k: R.s.g.k, ok: d };
  R.conn.send({ t: 'act', id: R.me.id, a, d });
  buzz(20);
}
function roomHostAct(from, a, d) {
  const s = R.s, host = from === s.host;
  if (a === '_game' && host && RG[d]) {
    const def = RG[d], n = s.players.length;
    if (n < (def.min || 2)) return toast(`צריך לפחות ${def.min} משתתפים`);
    if (def.max && n > def.max) return toast('המשחק הזה לשניים בדיוק');
    S.mode = def.tr; s.game = d; s.g = { sec: {} }; def.init(s.g); R.ui = {};
  } else if (a === '_menu' && host) { s.game = null; s.g = null; S.mode = 'flow'; }
  else if (s.game && s.g) {
    const def = RG[s.game]; S.mode = def.tr;
    const x = { from, host, gate: (id, kind, fn) => gate(id, kind, () => { fn(); roomPush(); roomRender(); }) };
    def.act.call(def, s.g, a, d, x);
  } else return;
  roomPush(); roomRender();
}

/* ---------- מסכים משותפים ---------- */
function roomBar(t) {
  const back = amHost() && R.s && R.s.game ? `onclick="roomA('_menu')" aria-label="לבחירת משחק"` : `onclick="roomLeaveAsk()" aria-label="יציאה מהחדר"`;
  return `<header class="bar"><button class="icon" ${back}>→</button><h1>${t}</h1><span class="pill room-pill">${R.demo ? '🤖 הדגמה' : `חדר <bdi dir="ltr">${fmtCode(R.code)}</bdi>`}</span></header>`;
}
function roomTestNote() {
  return rtLive() ? '' : `<p class="note warn">מצב בדיקה: השרת עוד לא מחובר, אז החדר עובד רק בין לשוניות באותו מכשיר.</p>`;
}
// רינדור ששומר טקסט שמקלידים, ולא מריץ שוב את אנימציית הקלף כשרק פרטים קטנים השתנו
function rRender(html) {
  const g = R.s.g;
  const k = (R.s.game || '') + ':' + (g ? [g.ph, g.n, g.q, g.i, g.t, g.cur, g.k, g.w].join('|') : '');
  const keep = {}; let foc = null;
  document.querySelectorAll('#app input[id], #app textarea[id]').forEach(el => { keep[el.id] = el.type === 'radio' || el.type === 'checkbox' ? el.checked : el.value; });
  if (document.activeElement && document.activeElement.id) foc = document.activeElement.id;
  const same = k === R.lastK;
  R.lastK = k;
  render(html);
  document.body.classList.toggle('room-still', same);
  if (same) {
    Object.keys(keep).forEach(id => { const el = document.getElementById(id); if (!el) return; if (el.type === 'radio' || el.type === 'checkbox') el.checked = keep[id]; else el.value = keep[id]; });
    if (foc) { const el = document.getElementById(foc); if (el) el.focus(); }
  }
  const wc = document.getElementById('wc'); if (wc) swipe(wc, r => roomA('mark', r ? 1 : 0));
  roomTick();
}
function roomRender() {
  if (!R || !R.s) return;
  if ($('#modal') && !$('#modal').hidden) return;
  const s = R.s;
  if (s.ph === 'closed') return roomClosed('המארגן סגר את החדר');
  if (!s.players.some(p => p.id === myId())) return;
  const def = curGame();
  S.mode = def ? def.tr : 'flow';
  if (!def) return rRender(amHost() ? roomLobbyHost() : roomLobbyPlayer());
  rRender(roomBar(def.n) + (def.view.call(def, s.g) || ''));
}
function roomLobbyHost() {
  const s = R.s, n = s.players.length;
  let qr = '';
  try { const q = qrcode(0, 'M'); q.addData(roomUrl(R.code)); q.make(); qr = q.createSvgTag({ cellSize: 5, margin: 2, scalable: true }); } catch (e) {}
  const big = R.ui.qr != null ? R.ui.qr : n < 2;
  return `${roomBar('החדר פתוח')}
  <div class="card f room-card"><span class="who">מזמינים חברים</span>
  ${big ? `<div class="qr" aria-label="ברקוד להצטרפות">${qr}</div><p class="hint">סורקים עם המצלמה, או נכנסים ל־<bdi dir="ltr" style="white-space:nowrap">${esc(webOrigin().replace(/^https?:\/\//, ''))}</bdi> ומקלידים את הקוד</p>` : ''}
  <div class="room-code" dir="ltr">${fmtCode(R.code)}</div>
  <div class="two"><button class="btn ghost" style="min-height:48px;font-size:16px" onclick="roomShare()">שליחה בוואטסאפ</button><button class="btn ghost" style="min-height:48px;font-size:16px" onclick="R.ui.qr=${!big};roomRender()">${big ? 'להסתיר ברקוד' : 'להציג ברקוד'}</button></div></div>
  ${roomTestNote()}
  <div class="sec">מי בחדר (${n}/15)</div>
  <ul class="list plist">${s.players.map(p => `<li><span><i class="dot ${isOn(p.id) ? 'on' : ''}"></i>${esc(p.name)}${p.id === R.me.id ? ' (את/ה)' : ''}</span>${p.id === R.me.id ? '' : `<button class="x" onclick="roomKick('${p.id}')" aria-label="הוצאת ${esc(p.name)}">×</button>`}</li>`).join('')}</ul>
  ${n < 2 ? '<p class="note" style="text-align:center">מחכים שמישהו יצטרף...</p>' : ''}
  <div class="sec">בוחרים משחק</div>
  ${ROOM_ORDER.map(([tr, list]) => `<div class="rg-track"><b class="rg-t rg-${TRACK[tr].c}">${TRACK[tr].n}</b>${list.map(id => {
    const g = RG[id], ok = n >= (g.min || 2) && (!g.max || n <= g.max);
    return `<button class="game rg-game" ${ok ? `onclick="roomA('_game','${id}')"` : 'disabled'}><span><b>${g.n}</b><small>${ok ? g.d : g.max ? 'רק לשני משתתפים בדיוק' : `צריך לפחות ${g.min} משתתפים`}</small></span></button>`;
  }).join('')}</div>`).join('')}`;
}
function roomLobbyPlayer() {
  const s = R.s;
  return `${roomBar('את/ה בחדר!')}
  <div class="card f"><span class="who">יאללה ערב</span><div class="q">מחכים ש${nm(s.host)} יבחר/תבחר משחק</div><div class="spin" aria-hidden="true"></div>
  <p class="hint">המשחק יופיע כאן לבד. בכל משחק רואים את מה שצריך, ועונים בסוד מהטלפון.</p></div>
  <div class="sec">מי בחדר (${s.players.length})</div>
  <div class="chips">${s.players.map(p => `<span class="chip">${esc(p.name)}${p.id === R.me.id ? ' (את/ה)' : ''}</span>`).join('')}</div>`;
}
function roomClosed(t) {
  const c = R && R.conn; if (R && R.hi) clearInterval(R.hi); R = null; c && c.close();
  try { sessionStorage.removeItem('ye_room_join'); } catch (x) {}
  history.replaceState(null, '', '/');
  S.mode = null;
  render(`${barHome('יאללה ערב')}<div class="card f"><div class="q">${t}</div><p class="hint">היה כיף? אפשר לפתוח ערב משלכם.</p></div><button class="btn" ${flowStyle} onclick="go(home)">לדף הבית</button>`);
}
function roomLeaveAsk() {
  const host = amHost(), m = $('#modal');
  m.innerHTML = `<div class="sheet" role="dialog" aria-modal="true"><div class="q" style="text-align:center">${host ? 'לסגור את החדר?' : 'לצאת מהחדר?'}</div>
  <p class="note" style="text-align:center">${host ? 'המשחק ייגמר אצל כולם.' : 'אפשר לחזור בכל רגע עם אותו קוד.'}</p>
  <button class="btn no" onclick="roomLeave()">${host ? 'לסגור את החדר' : 'לצאת'}</button>
  <button class="btn ghost" onclick="closeModal();roomRender()">להישאר</button></div>`;
  m.hidden = false;
}
function roomLeave() {
  closeModal();
  if (R) {
    if (R.role === 'host') { R.s.ph = 'closed'; clearTimeout(R.pt); R.conn && R.conn.send({ t: 'state', s: R.s }); try { sessionStorage.removeItem('ye_room_host'); } catch (e) {} }
    else try { sessionStorage.removeItem('ye_room_join'); } catch (e) {}
    if (R.hi) clearInterval(R.hi);
    const c = R.conn; R = null; setTimeout(() => c && c.close(), 300);
  }
  history.replaceState(null, '', '/');
  go(home);
}

/* ---------- טיימרים: המארגן קובע זמן סיום, כל טלפון סופר לבד ---------- */
let roomIv = null;
function roomTick() {
  if (!R || !R.s) return;
  const skew = R.skew || 0, now = Date.now();
  document.querySelectorAll('[data-end]').forEach(el => {
    const l = Math.max(0, Math.ceil((+el.dataset.end + skew - now) / 1000)), low = +el.dataset.low || 10;
    const txt = l >= 60 ? mmss(l) : String(l);
    if (el.textContent !== txt) { el.textContent = txt; if (l > 0 && l <= 5) beep(700, .08); }
    el.className = 'timer' + (l <= low ? ' low' : '');
  });
  document.querySelectorAll('[data-ring]').forEach(el => { const l = Math.max(0, (+el.dataset.ring + skew - now) / +el.dataset.rdur); el.style.setProperty('--p', l); el.classList.toggle('low', l * el.dataset.rdur <= 5000); });
  document.querySelectorAll('[data-bar]').forEach(el => { el.style.width = Math.max(0, (+el.dataset.bar + skew - now) / +el.dataset.dur * 100) + '%'; });
  { const def = curGame(); if (def && def.tick && R.s.g) def.tick.call(def, R.s.g); }
  if (amHost() && R.s.g && R.s.g.end && now >= R.s.g.end) {
    const def = curGame(); R.s.g.end = 0;
    beep(400, .6); buzz([200, 100, 300]);
    if (def && def.timeUp) def.timeUp.call(def, R.s.g);
    roomPush(); roomRender();
  }
}
function roomTicker() { if (!roomIv) roomIv = setInterval(roomTick, 250); }

/* ================= צד המארגן ================= */
function roomHostSetup() {
  const name = LS.get('roomName', '');
  S.mode = 'flow';
  render(`${barHome('כל אחד מהטלפון שלו')}
  <div class="card f"><span class="who">איך זה עובד</span>
  <p>פותחים חדר, והחברים סורקים את הברקוד עם המצלמה. בלי להוריד כלום.</p>
  <p>בוחרים כל משחק מכל המסלולים. כל אחד רואה בטלפון שלו את מה שהוא צריך ועונה <b>בסוד</b>: הצבעות, תשובות, התפקיד במרגל או המילה בפנטומימה.</p>
  <p class="hint">רק מי שפותח את החדר משלם. החברים משחקים בחינם.</p></div>
  ${roomTestNote()}
  <form onsubmit="roomCreate(event)"><input id="rn" class="inp" placeholder="השם שלך" maxlength="16" autocomplete="off" value="${esc(name)}" style="margin-top:14px">${roomGSel()}
  <button class="btn" ${flowStyle}>לפתוח חדר</button></form>`);
}
function roomCreate(e) {
  e && e.preventDefault();
  const name = $('#rn').value.trim(); if (!name) return shake($('#rn'));
  LS.set('roomName', name);
  const code = String(Math.floor(100000 + Math.random() * 900000));
  const g = LS.get('myG', null), me = { id: 'h' + rid(), name, g, host: true };
  roomHostStart(code, me, { host: me.id, ph: 'open', players: [{ id: me.id, name, g }], game: null, g: null });
}
async function roomHostStart(code, me, s) {
  R = { role: 'host', code, me, s, online: [me.id], ui: {}, skew: 0 };
  render(`<header class="bar"><h1>פותחים חדר...</h1></header><div class="card f"><div class="spin" aria-hidden="true"></div></div>`);
  try {
    R.conn = await rtOpen(code, me, roomHostMsg, ids => {
      if (!R) return; const a = ids.slice().sort().join(); if (a === R.online.slice().sort().join()) return;
      R.online = ids; roomPush(); roomRender();
    }, roomPush);
  } catch (err) { R = null; toast('לא הצלחנו לפתוח חדר. בדקו את האינטרנט'); return go(roomHostSetup); }
  history.replaceState(null, '', '/?host=' + code);
  roomTicker(); roomPush(); roomRender();
}
function roomPush() {
  if (!R || R.role !== 'host') return;
  R.s.on = R.online; R.s.now = Date.now();
  try { sessionStorage.setItem('ye_room_host', JSON.stringify({ code: R.code, me: R.me, s: R.s, t: Date.now() })); } catch (e) {}
  // כמה שינויים ברצף נשלחים כהודעה אחת (חוסך הודעות בשרת)
  if (!R.pt) R.pt = setTimeout(() => { if (!R) return; R.pt = null; R.s.now = Date.now(); R.conn && R.conn.send({ t: 'state', s: R.s }); }, 60);
}
function roomHostMsg(m) {
  if (!R || R.role !== 'host' || !m || !m.id) return;
  const s = R.s;
  if (m.t === 'hello' && m.name) {
    const name = String(m.name).slice(0, 16), g = m.g === 'm' || m.g === 'f' ? m.g : null, p = s.players.find(x => x.id === m.id);
    if (p) { p.name = name; p.g = g; }
    else if (s.players.length < 15) { s.players.push({ id: m.id, name, g }); beep(880, .08); }
    else return R.conn.send({ t: 'full', id: m.id });
    if (!R.online.includes(m.id)) R.online = R.online.concat(m.id);
    roomPush(); roomRender(); return;
  }
  if (m.t === 'act' && s.players.some(p => p.id === m.id) && typeof m.a === 'string' && m.a[0] !== '_') roomHostAct(m.id, m.a, m.d);
}
function roomShare() {
  const url = roomUrl(R.code), text = `בואו לשחק איתי ביאללה ערב! קוד החדר: ${fmtCode(R.code)}`;
  if (navigator.share) return navigator.share({ title: 'יאללה ערב', text, url }).catch(() => {});
  open('https://wa.me/?text=' + encodeURIComponent(text + '\n' + url), '_blank');
}
function roomKick(id) {
  R.s.players = R.s.players.filter(p => p.id !== id);
  R.conn.send({ t: 'kick', id }); roomPush(); roomRender();
}

/* ================= צד השחקן ================= */
function roomJoinScreen(code, err) {
  S.mode = 'flow';
  const name = LS.get('roomName', '');
  render(`${barHome('הצטרפות לחדר')}
  <div class="card f"><span class="who">יאללה ערב</span><p>חברים פתחו חדר משחקים. מכניסים שם ונכנסים. בלי להוריד כלום.</p></div>
  ${err ? `<p class="note warn">${err}</p>` : ''}
  <form onsubmit="roomJoin(event)">
  <input id="rc" class="inp code-inp" inputmode="numeric" pattern="[0-9 ]*" maxlength="7" placeholder="קוד החדר (6 ספרות)" autocomplete="off" dir="ltr" value="${code ? fmtCode(code) : ''}" style="margin-top:14px">
  <input id="rn" class="inp" placeholder="השם שלך" maxlength="16" autocomplete="off" value="${esc(name)}" style="margin-top:10px">${roomGSel()}
  <button class="btn" ${flowStyle}>להיכנס לחדר</button></form>`);
  const f = code ? $('#rn') : $('#rc'); if (f && !f.value) f.focus();
}
function roomJoin(e) {
  e && e.preventDefault();
  const code = $('#rc').value.replace(/\D/g, ''), name = $('#rn').value.trim();
  if (code.length !== 6) return shake($('#rc'));
  if (!name) return shake($('#rn'));
  LS.set('roomName', name);
  let saved = null; try { saved = JSON.parse(sessionStorage.getItem('ye_room_join') || 'null'); } catch (x) {}
  const id = saved && saved.code === code ? saved.id : 'p' + rid();
  roomPlayerStart(code, { id, name, g: LS.get('myG', null) });
}
async function roomPlayerStart(code, me) {
  try { sessionStorage.setItem('ye_room_join', JSON.stringify({ code, id: me.id, name: me.name, g: me.g })); } catch (x) {}
  R = { role: 'player', code, me, s: null, online: [], ui: {}, skew: 0 };
  history.replaceState(null, '', '/r/' + code);
  roomWait('מתחברים לחדר...');
  const hello = () => R && R.conn && R.conn.send({ t: 'hello', id: me.id, name: me.name, g: me.g });
  try {
    R.conn = await rtOpen(code, me, roomPlayerMsg, ids => { if (R) R.online = ids; }, hello);
  } catch (err) { R = null; return roomJoinScreen(code, 'לא הצלחנו להתחבר. בדקו את האינטרנט ונסו שוב.'); }
  hello(); roomTicker();
  let tries = 0;
  R.hi = setInterval(() => {
    if (!R || R.role !== 'player') return;
    if (R.s && R.s.players.some(p => p.id === me.id)) { clearInterval(R.hi); R.hi = null; return; }
    if (++tries === 4) roomWait('מחכים למארגן...', 'לא מצאנו עדיין את החדר. ודאו שהקוד נכון ושהמסך של המארגן פתוח.');
    if (tries > 40) { const c = R.conn; clearInterval(R.hi); R = null; c && c.close(); return roomJoinScreen(code, 'החדר לא נמצא. בדקו את הקוד עם המארגן.'); }
    hello();
  }, 2500);
}
function roomWait(t, sub) {
  render(`<header class="bar"><button class="icon" onclick="roomLeave()" aria-label="יציאה">→</button><h1>יאללה ערב</h1></header><div class="card f"><div class="q">${t}</div>${sub ? `<p class="hint">${sub}</p>` : '<div class="spin" aria-hidden="true"></div>'}</div>`);
}
function roomPlayerMsg(m) {
  if (!R || R.role !== 'player' || !m) return;
  if ((m.t === 'kick' || m.t === 'full') && m.id === R.me.id) return roomClosed(m.t === 'full' ? 'החדר מלא (15 משתתפים)' : 'המארגן הוציא אותך מהחדר');
  if (m.t !== 'state' || !m.s) return;
  const prev = R.s; R.s = m.s; R.skew = Date.now() - (m.s.now || Date.now());
  if (m.s.ph !== 'closed' && !m.s.players.some(p => p.id === R.me.id)) { R.conn.send({ t: 'hello', id: R.me.id, name: R.me.name, g: R.me.g }); return; }
  if (!prev || prev.game !== m.s.game) R.ui = {};
  const pg = prev && prev.g, g = m.s.g;
  if (g && pg && g.ph !== pg.ph) buzz(40);
  roomRender();
}

/* ---------- כניסה ישירה מקישור / רענון ---------- */
(function roomBoot() {
  const q = new URLSearchParams(location.search);
  const pm = location.pathname.match(/^\/r\/(\d{6})\/?$/);
  const code = pm ? pm[1] : (q.get('room') || '').replace(/\D/g, ''), hostCode = (q.get('host') || '').replace(/\D/g, '');
  // קישור סודי להדגמה (לא מופיע באפליקציה): /?lwdemo
  // קישור סודי לאיפוס ניסיון ורכישות (לבדיקות בלבד): /?reset
  if (q.has('reset')) { history.replaceState(null, '', '/'); resetDemo(); }
  if (q.has('lwdemo')) { history.replaceState(null, '', '/'); S.mode = 'groups'; return lwDemo(); }
  if (hostCode) {
    let h = null; try { h = JSON.parse(sessionStorage.getItem('ye_room_host') || 'null'); } catch (e) {}
    if (h && h.code === hostCode && h.s && h.s.players && Date.now() - h.t < 12 * 3600e3) return roomHostStart(h.code, h.me, h.s);
    history.replaceState(null, '', '/'); return home();
  }
  if (pm || q.has('room')) {
    let j = null; try { j = JSON.parse(sessionStorage.getItem('ye_room_join') || 'null'); } catch (e) {}
    if (j && j.code === code) return roomPlayerStart(code, { id: j.id, name: j.name, g: j.g || null });
    return roomJoinScreen(code.length === 6 ? code : '');
  }
  home();
})();
