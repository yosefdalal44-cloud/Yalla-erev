'use strict';
/* ================= חדר: כל אחד מהטלפון שלו =================
   המארגן פותח חדר ומקבל קוד + QR. החברים סורקים ומצטרפים מהדפדפן.
   המארגן הוא "המוח": שומר את מצב המשחק ומשדר אותו לכולם. כל שחקן שולח רק את ההצבעה שלו.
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
const roomUrl = c => location.origin + '/r/' + c;

/* ---------- שכבת התקשורת ---------- */
// me = {id, name, host}. onMsg(payload), onPres(ids[]), onUp() נקרא בכל התחברות (גם אחרי ניתוק).
async function rtOpen(code, me, onMsg, onPres, onUp) {
  if (rtLive()) {
    await loadScript('/vendor/supabase.js?v=12');
    const sb = window.YE_SB || (window.YE_SB = window.supabase.createClient(RT.url, RT.key, { auth: { persistSession: false, autoRefreshToken: false } }));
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

/* ---------- מצב החדר ---------- */
let R = null; // {role, code, me, link, online:[], s: state, ...}
// s (משודר לכולם): {ph: lobby|card|reveal|end, v, q, n, players:[{id,name}], voted:[ids], votes:{id:0|1} (רק בחשיפה), pts:{id:n}, read: id}
const pName = id => { const p = R && R.s.players.find(x => x.id === id); return p ? p.name : ''; };
const isOn = id => !R || R.online.includes(id);
// רינדור בלי להריץ שוב את אנימציית הקלף כשרק פרטים קטנים השתנו (מישהו הצביע וכו')
function rRender(html) {
  const k = R && R.s ? R.s.ph + ':' + R.s.n : '';
  document.body.classList.toggle('room-still', !!k && k === R.lastK);
  if (R) R.lastK = k; render(html);
}
const flowBtn = 'style="background:var(--flow);box-shadow:0 6px 0 var(--flow-d)"';

function roomBar(t) {
  return `<header class="bar"><button class="icon" onclick="roomLeaveAsk()" aria-label="יציאה מהחדר">→</button><h1>${t}</h1><span class="pill room-pill">חדר <bdi dir="ltr">${fmtCode(R.code)}</bdi></span></header>`;
}
function roomTestNote() {
  return rtLive() ? '' : `<p class="note warn">מצב בדיקה: השרת עוד לא מחובר, אז החדר עובד רק בין לשוניות באותו מכשיר.</p>`;
}
function roomLeaveAsk() {
  const host = R && R.role === 'host';
  const m = $('#modal');
  m.innerHTML = `<div class="sheet" role="dialog" aria-modal="true"><div class="q" style="text-align:center">${host ? 'לסגור את החדר?' : 'לצאת מהחדר?'}</div>
  <p class="note" style="text-align:center">${host ? 'המשחק ייגמר אצל כולם.' : 'אפשר לחזור בכל רגע עם אותו קוד.'}</p>
  <button class="btn no" onclick="roomLeave()">${host ? 'לסגור את החדר' : 'לצאת'}</button>
  <button class="btn ghost" onclick="closeModal()">להישאר</button></div>`;
  m.hidden = false;
}
function roomLeave() {
  closeModal();
  if (R) {
    if (R.role === 'host') { R.s.ph = 'closed'; roomPush(); try { sessionStorage.removeItem('ye_room_host'); } catch (e) {} }
    else try { sessionStorage.removeItem('ye_room_join'); } catch (e) {}
    const c = R.conn; R = null; setTimeout(() => c && c.close(), 300);
  }
  history.replaceState(null, '', '/');
  go(home);
}

/* ================= צד המארגן ================= */
function roomHostSetup() {
  S.mode = 'flow';
  const name = LS.get('roomName', '');
  render(`${barHome('כל אחד מהטלפון שלו')}
  <div class="card f"><span class="who">איך זה עובד</span>
  <p>פותחים חדר, והחברים סורקים את הברקוד עם המצלמה. בלי להוריד כלום.</p>
  <p>הקלף מופיע אצל כולם, וכל אחד מצביע <b>בסוד</b> מהטלפון שלו. כשכולם הצביעו, רואים מי זורם ומי לא. מי שעונה כמו הרוב מקבל נקודה.</p></div>
  ${roomTestNote()}
  <form onsubmit="roomCreate(event)"><input id="rn" class="inp" placeholder="השם שלך" maxlength="16" autocomplete="off" value="${esc(name)}" style="margin-top:14px">
  <button class="btn" ${flowBtn}>לפתוח חדר</button></form>`);
}
async function roomCreate(e) {
  e && e.preventDefault();
  const name = $('#rn').value.trim(); if (!name) return shake($('#rn'));
  LS.set('roomName', name);
  const code = String(Math.floor(100000 + Math.random() * 900000));
  const me = { id: 'h' + rid(), name, host: true };
  const s = { ph: 'lobby', v: 'w', q: '', n: 0, players: [{ id: me.id, name }], voted: [], votes: {}, pts: {}, read: me.id, host: me.id };
  roomHostStart(code, me, s, {});
}
async function roomHostStart(code, me, s, myVotes) {
  R = { role: 'host', code, me, s, online: [me.id], hv: myVotes };
  render(`${roomBar('פותחים חדר...')}<div class="card f"><p class="hint">מתחברים...</p></div>`);
  try {
    R.conn = await rtOpen(code, me, roomHostMsg, ids => { if (!R) return; const a = ids.slice().sort().join(); if (a === R.online.slice().sort().join()) return; R.online = ids; roomHostRender(true); }, roomPush);
  } catch (err) { R = null; toast('לא הצלחנו לפתוח חדר. בדקו את האינטרנט'); return go(roomHostSetup); }
  history.replaceState(null, '', '/?host=' + code);
  roomPush(); roomHostRender();
}
function roomSave() { try { sessionStorage.setItem('ye_room_host', JSON.stringify({ code: R.code, me: R.me, s: R.s, hv: R.hv, t: Date.now() })); } catch (e) {} }
function roomPush() {
  if (!R || R.role !== 'host') return;
  roomSave();
  const s = Object.assign({}, R.s);
  if (s.ph !== 'reveal' && s.ph !== 'end') s.votes = {}; // ההצבעות נשארות סודיות עד החשיפה
  R.conn && R.conn.send({ t: 'state', s });
}
function roomHostMsg(m) {
  if (!R || R.role !== 'host' || !m) return;
  if (m.t === 'hello' && m.id && m.name) {
    const name = String(m.name).slice(0, 16), p = R.s.players.find(x => x.id === m.id);
    if (p) p.name = name; else if (R.s.players.length < 15) { R.s.players.push({ id: m.id, name }); beep(880, .08); }
    else return R.conn.send({ t: 'full', id: m.id });
    roomPush(); roomHostRender(true);
  }
  if (m.t === 'vote' && m.n === R.s.n && R.s.ph === 'card' && R.s.players.some(x => x.id === m.id)) {
    roomVote(m.id, m.v ? 1 : 0);
  }
}
function roomVote(id, v) {
  R.hv[id] = v;
  if (!R.s.voted.includes(id)) R.s.voted.push(id);
  roomPush();
  const need = R.s.players.filter(p => isOn(p.id)).map(p => p.id);
  if (need.length >= 2 && need.every(x => R.s.voted.includes(x))) { clearTimeout(R.auto); R.auto = setTimeout(roomReveal, 900); }
  roomHostRender(true);
}
function roomHostRender(soft) {
  if (!R || R.role !== 'host') return;
  if (soft && $('#modal') && !$('#modal').hidden) return;
  const s = R.s, v = FV[s.v];
  if (s.ph === 'lobby') {
    let qr = '';
    try { const q = qrcode(0, 'M'); q.addData(roomUrl(R.code)); q.make(); qr = q.createSvgTag({ cellSize: 5, margin: 2, scalable: true }); } catch (e) {}
    const n = s.players.length;
    return rRender(`${roomBar('החדר פתוח')}
    <div class="card f room-card"><span class="who">סורקים עם המצלמה</span>
    <div class="qr" aria-label="ברקוד להצטרפות">${qr}</div>
    <p class="hint">או נכנסים ל־${esc(location.host)} ומקלידים את הקוד</p>
    <div class="room-code" dir="ltr">${fmtCode(R.code)}</div>
    <button class="btn ghost" style="min-height:48px;font-size:17px" onclick="roomShare()">לשלוח קישור בוואטסאפ</button></div>
    ${roomTestNote()}
    <div class="sec">מי בחדר (${n}/15)</div>
    <ul class="list plist">${s.players.map(p => `<li><span><i class="dot ${isOn(p.id) ? 'on' : ''}"></i>${esc(p.name)}${p.id === R.me.id ? ' (את/ה)' : ''}</span>${p.id === R.me.id ? '' : `<button class="x" onclick="roomKick('${p.id}')" aria-label="הוצאת ${esc(p.name)}">×</button>`}</li>`).join('')}</ul>
    <div class="two"><button class="btn ${s.v === 'w' ? 'pink' : 'ghost'}" onclick="R.s.v='w';roomPush();roomHostRender()">${FV.w.title}<br><small style="font-weight:500">${FV.w.who}</small></button><button class="btn ${s.v === 'm' ? '' : 'ghost'}" ${s.v === 'm' ? 'style="background:var(--blue);box-shadow:0 6px 0 #1d5bb0"' : ''} onclick="R.s.v='m';roomPush();roomHostRender()">${FV.m.title}<br><small style="font-weight:500">${FV.m.who}</small></button></div>
    <button class="btn" ${flowBtn} ${n < 2 ? 'disabled' : ''} onclick="roomNext()">${n < 2 ? 'מחכים שמישהו יצטרף...' : `יאללה, מתחילים (${n})`}</button>`);
  }
  if (s.ph === 'card') {
    const mine = s.voted.includes(R.me.id) ? R.hv[R.me.id] : null;
    const on = s.players.filter(p => isOn(p.id) || s.voted.includes(p.id));
    return rRender(`${roomBar(v.title)}${roomBoard()}
    <div class="card f"><span class="who">קלף ${s.n} · ${esc(pName(s.read))} מקריא/ה</span><div class="q">${esc(s.q)}</div>
    ${voteBtns(mine, 'roomMyVote')}</div>
    <p class="note" style="text-align:center">הצביעו ${s.voted.length} מתוך ${on.length}</p>
    <div class="chips" style="justify-content:center">${on.map(p => `<span class="chip vchip ${s.voted.includes(p.id) ? 'done' : ''}">${s.voted.includes(p.id) ? '✓ ' : ''}${esc(p.name)}</span>`).join('')}</div>
    <button class="btn" ${flowBtn} ${s.voted.length ? '' : 'disabled'} onclick="roomReveal()">לחשוף עכשיו</button>
    <button class="btn ghost" onclick="roomNext(true)">קלף אחר</button>`);
  }
  if (s.ph === 'reveal') return rRender(`${roomBar(v.title)}${roomBoard()}${revealCard()}
    <button class="btn" ${flowBtn} onclick="roomNext()">הקלף הבא</button>
    <button class="btn ghost" onclick="roomEnd()">סיום והכתרה</button>`);
  if (s.ph === 'end') return rRender(`${roomBar(v.title)}${endCard()}
    <button class="btn" ${flowBtn} onclick="roomAgain()">עוד סיבוב, מאפסים נקודות</button>
    <button class="btn ghost" onclick="roomLeave()">לסגור את החדר</button>`);
}
function roomShare() {
  const url = roomUrl(R.code), text = `בואו לשחק איתי "זורמת או לא זורמת" ביאללה ערב! קוד החדר: ${fmtCode(R.code)}`;
  if (navigator.share) return navigator.share({ title: 'יאללה ערב', text, url }).catch(() => {});
  open('https://wa.me/?text=' + encodeURIComponent(text + '\n' + url), '_blank');
}
function roomKick(id) {
  R.s.players = R.s.players.filter(p => p.id !== id); delete R.s.pts[id];
  R.conn.send({ t: 'kick', id }); roomPush(); roomHostRender();
}
function roomNext(skip) {
  gate('flow', 'card', () => {
    const s = R.s;
    if (!skip && s.ph !== 'lobby') { const ids = s.players.map(p => p.id); const i = ids.indexOf(s.read); s.read = ids[(i + 1) % ids.length]; }
    s.q = draw('flow' + s.v, FV[s.v].list()); s.n++; s.ph = 'card'; s.voted = []; s.votes = {}; R.hv = {};
    clearTimeout(R.auto); roomPush(); roomHostRender();
  });
}
function roomMyVote(v) { if (R.s.ph === 'card') roomVote(R.me.id, v); }
function roomReveal() {
  const s = R.s; if (s.ph !== 'card') return;
  clearTimeout(R.auto);
  s.votes = {}; s.voted.forEach(id => s.votes[id] = R.hv[id]);
  const yes = s.voted.filter(id => s.votes[id] === 1), no = s.voted.filter(id => s.votes[id] === 0);
  const maj = yes.length > no.length ? 1 : no.length > yes.length ? 0 : null;
  s.maj = maj;
  if (s.voted.length >= 2 && maj != null) (maj ? yes : no).forEach(id => s.pts[id] = (s.pts[id] || 0) + 1);
  s.ph = 'reveal'; roomPush(); roomHostRender(); roomRevealFx();
}
function roomEnd() { R.s.ph = 'end'; roomPush(); roomHostRender(); beep(880, .15); setTimeout(() => beep(1175, .15), 160); setTimeout(() => beep(1568, .35), 320); }
function roomAgain() { R.s.pts = {}; R.s.ph = 'lobby'; roomPush(); roomHostRender(); }

/* ---------- רכיבים משותפים למארגן ולשחקנים ---------- */
function voteBtns(mine, fn) {
  const v = FV[R.s.v];
  return `<div class="bigvote"><button class="y ${mine === 1 ? 'on' : ''}" onclick="${fn}(1)">👍<b>${v.yes}</b></button><button class="n ${mine === 0 ? 'on' : ''}" onclick="${fn}(0)">👎<b>${v.no}</b></button></div>
  <p class="hint">${mine == null ? 'ההצבעה סודית עד שכולם עונים' : 'הצבעת! אפשר לשנות עד החשיפה'}</p>`;
}
function roomBoard() {
  const s = R.s, all = s.players.map(p => [p, s.pts[p.id] || 0]).sort((a, b) => b[1] - a[1]);
  if (!all.some(x => x[1] > 0)) return '';
  return `<div class="scores">${all.map(([p, x], i) => `<span class="sc ${p.id === R.me.id ? 'me' : ''}">${i === 0 && x > 0 ? '👑 ' : ''}${esc(p.name)}<em>${x}</em></span>`).join('')}</div>`;
}
function revealCard() {
  const s = R.s, v = FV[s.v], ids = Object.keys(s.votes);
  const yes = ids.filter(id => s.votes[id] === 1), no = ids.filter(id => s.votes[id] === 0);
  const two = ids.length === 2, maj = s.maj;
  const head = ids.length < 2 ? 'רק הצבעה אחת' : two ? (maj == null ? 'לא מתואמים!' : 'יש התאמה! +1 לשניכם') : maj == null ? 'תיקו! אין נקודות' : `הרוב ${maj ? v.yesP : v.noP}`;
  const mineV = s.votes[R.me.id];
  const myLine = mineV == null ? '' : maj == null || ids.length < 2 ? '' : mineV === maj ? '<p class="me-res ok">+1 לך! ענית כמו הרוב</p>' : '<p class="me-res">את/ה במיעוט. תסביר/י למה 😄</p>';
  return `<div class="card f"><p class="hint" style="margin:0">${esc(s.q)}</p><div class="q">${head}</div>${myLine}
  <div class="reveal"><div><small>${v.yes} (${yes.length})</small><b>${yes.map(id => esc(pName(id))).join(', ') || '-'}</b></div><div><small>${v.no} (${no.length})</small><b>${no.map(id => esc(pName(id))).join(', ') || '-'}</b></div></div>
  <p class="hint" style="margin-top:12px">${maj == null ? 'כל צד נותן משפט אחד להגנתו.' : two ? 'אותה תשובה. ספרו למה.' : 'מי שבמיעוט מסביר/ה למה'}</p></div>`;
}
function endCard() {
  const s = R.s, v = FV[s.v], all = s.players.map(p => [p, s.pts[p.id] || 0]).sort((a, b) => b[1] - a[1]);
  const top = all.length && all[0][1] > 0 ? all.filter(x => x[1] === all[0][1]) : [];
  return `<div class="card f"><span class="who">${v.crown}</span><div class="q huge">${top.length ? '👑 ' + top.map(x => esc(x[0].name)).join(' ו') : 'אין מנצחים הפעם'}</div>
  <ul class="list">${all.map(([p, x]) => `<li><span>${esc(p.name)}</span><span>${x}</span></li>`).join('')}</ul></div>`;
}
function roomRevealFx() {
  const s = R.s, mine = s.votes[R.me.id];
  if (mine != null && s.maj != null && Object.keys(s.votes).length >= 2 && mine === s.maj) { beep(990, .12); setTimeout(() => beep(1320, .15), 120); buzz(60); }
  else beep(520, .15);
}

/* ================= צד השחקן ================= */
function roomJoinScreen(code, err) {
  S.mode = 'flow';
  const name = LS.get('roomName', '');
  render(`${barHome('הצטרפות לחדר')}
  <div class="card f"><span class="who">יאללה ערב</span><p>חברים פתחו חדר של <b>זורמת או לא זורמת</b>. מכניסים שם ונכנסים. בלי להוריד כלום.</p></div>
  ${err ? `<p class="note warn">${err}</p>` : ''}
  <form onsubmit="roomJoin(event)">
  <input id="rc" class="inp code-inp" inputmode="numeric" pattern="[0-9 ]*" maxlength="7" placeholder="קוד החדר (6 ספרות)" autocomplete="off" dir="ltr" value="${code ? fmtCode(code) : ''}" style="margin-top:14px">
  <input id="rn" class="inp" placeholder="השם שלך" maxlength="16" autocomplete="off" value="${esc(name)}" style="margin-top:10px">
  <button class="btn" ${flowBtn}>להיכנס לחדר</button></form>`);
  const f = code ? $('#rn') : $('#rc'); if (f && !f.value) f.focus();
}
async function roomJoin(e) {
  e && e.preventDefault();
  const code = $('#rc').value.replace(/\D/g, ''), name = $('#rn').value.trim();
  if (code.length !== 6) return shake($('#rc'));
  if (!name) return shake($('#rn'));
  LS.set('roomName', name);
  let saved = null; try { saved = JSON.parse(sessionStorage.getItem('ye_room_join') || 'null'); } catch (x) {}
  const id = saved && saved.code === code ? saved.id : 'p' + rid();
  roomPlayerStart(code, { id, name });
}
async function roomPlayerStart(code, me) {
  try { sessionStorage.setItem('ye_room_join', JSON.stringify({ code, id: me.id, name: me.name })); } catch (x) {}
  R = { role: 'player', code, me, s: null, online: [], my: {} };
  history.replaceState(null, '', '/r/' + code);
  roomWait('מתחברים לחדר...');
  const hello = () => R && R.conn && R.conn.send({ t: 'hello', id: me.id, name: me.name });
  try {
    R.conn = await rtOpen(code, me, roomPlayerMsg, ids => { if (R) R.online = ids; }, hello);
  } catch (err) { R = null; return roomJoinScreen(code, 'לא הצלחנו להתחבר. בדקו את האינטרנט ונסו שוב.'); }
  hello();
  let tries = 0;
  R.hi = setInterval(() => {
    if (!R || R.role !== 'player') return;
    if (R.s && R.s.players.some(p => p.id === me.id)) return clearInterval(R.hi);
    if (++tries === 4) roomWait('מחכים למארגן...', 'לא מצאנו עדיין את החדר. ודאו שהקוד נכון ושהמסך של המארגן פתוח.');
    if (tries > 40) { clearInterval(R.hi); const c = R.conn; R = null; c && c.close(); roomJoinScreen(code, 'החדר לא נמצא. בדקו את הקוד עם המארגן.'); }
    hello();
  }, 2500);
}
function roomWait(t, sub) {
  render(`${roomBar('יאללה ערב')}<div class="card f"><div class="q">${t}</div>${sub ? `<p class="hint">${sub}</p>` : '<div class="spin" aria-hidden="true"></div>'}</div>`);
}
function roomPlayerMsg(m) {
  if (!R || R.role !== 'player' || !m) return;
  if ((m.t === 'kick' || m.t === 'full') && m.id === R.me.id) {
    const c = R.conn; clearInterval(R.hi); R = null; c && c.close();
    try { sessionStorage.removeItem('ye_room_join'); } catch (x) {}
    history.replaceState(null, '', '/');
    render(`${barHome('יאללה ערב')}<div class="card f"><div class="q">${m.t === 'full' ? 'החדר מלא (15 משתתפים)' : 'המארגן הוציא אותך מהחדר'}</div></div><button class="btn" ${flowBtn} onclick="go(home)">לדף הבית</button>`);
    return;
  }
  if (m.t !== 'state' || !m.s) return;
  const prev = R.s; R.s = m.s;
  if (prev && prev.n !== m.s.n) R.my = {};
  if (!m.s.players.some(p => p.id === R.me.id)) { if (m.s.ph !== 'closed') R.conn.send({ t: 'hello', id: R.me.id, name: R.me.name }); return; }
  if (m.s.ph === 'reveal' && (!prev || prev.ph !== 'reveal')) roomRevealFx();
  if (m.s.ph === 'card' && prev && prev.n !== m.s.n) buzz(40);
  roomPlayerRender();
}
function roomPlayerRender() {
  if (!R || !R.s) return;
  if ($('#modal') && !$('#modal').hidden) return;
  const s = R.s, v = FV[s.v], host = pName(s.host);
  if (s.ph === 'closed') {
    const c = R.conn; R = null; c && c.close();
    try { sessionStorage.removeItem('ye_room_join'); } catch (x) {}
    history.replaceState(null, '', '/');
    return rRender(`${barHome('יאללה ערב')}<div class="card f"><div class="q">המארגן סגר את החדר</div><p class="hint">היה כיף? אפשר לפתוח ערב משלכם.</p></div><button class="btn" ${flowBtn} onclick="go(home)">לדף הבית</button>`);
  }
  if (s.ph === 'lobby') return rRender(`${roomBar('את/ה בחדר!')}
    <div class="card f"><span class="who">${v.title}</span><div class="q">מחכים ש${esc(host)} יתחיל/תתחיל</div><div class="spin" aria-hidden="true"></div>
    <p class="hint">כשהקלף יופיע, מצביעים בסוד מהטלפון. מי שעונה כמו הרוב מקבל נקודה.</p></div>
    <div class="sec">מי בחדר (${s.players.length})</div>
    <div class="chips">${s.players.map(p => `<span class="chip">${esc(p.name)}${p.id === R.me.id ? ' (את/ה)' : ''}</span>`).join('')}</div>`);
  if (s.ph === 'card') {
    const mine = s.voted.includes(R.me.id) && R.my[s.n] != null ? R.my[s.n] : null;
    return rRender(`${roomBar(v.title)}${roomBoard()}
    <div class="card f"><span class="who">קלף ${s.n} · ${esc(pName(s.read))} מקריא/ה</span><div class="q">${esc(s.q)}</div>
    ${voteBtns(mine, 'roomPlayerVote')}</div>
    <p class="note" style="text-align:center">הצביעו ${s.voted.length} מתוך ${s.players.length}</p>`);
  }
  if (s.ph === 'reveal') return rRender(`${roomBar(v.title)}${roomBoard()}${revealCard()}<p class="note" style="text-align:center">${esc(host)} מעביר/ה לקלף הבא</p>`);
  if (s.ph === 'end') return rRender(`${roomBar(v.title)}${endCard()}<p class="note" style="text-align:center">תודה ששיחקת! רוצים ערב משלכם?</p><button class="btn" ${flowBtn} onclick="roomLeave()">לדף הבית</button>`);
}
function roomPlayerVote(v) {
  if (!R || !R.s || R.s.ph !== 'card') return;
  R.my[R.s.n] = v;
  if (!R.s.voted.includes(R.me.id)) R.s.voted.push(R.me.id);
  R.conn.send({ t: 'vote', id: R.me.id, n: R.s.n, v });
  buzz(30); roomPlayerRender();
}

/* ---------- כניסה ישירה מקישור / רענון ---------- */
(function roomBoot() {
  const q = new URLSearchParams(location.search);
  const pm = location.pathname.match(/^\/r\/(\d{6})\/?$/);
  const code = pm ? pm[1] : (q.get('room') || '').replace(/\D/g, ''), hostCode = (q.get('host') || '').replace(/\D/g, '');
  if (hostCode) {
    let h = null; try { h = JSON.parse(sessionStorage.getItem('ye_room_host') || 'null'); } catch (e) {}
    if (h && h.code === hostCode && Date.now() - h.t < 12 * 3600e3) { S.mode = 'flow'; return roomHostStart(h.code, h.me, h.s, h.hv || {}); }
    history.replaceState(null, '', '/'); return home();
  }
  if (pm || q.has('room')) {
    let j = null; try { j = JSON.parse(sessionStorage.getItem('ye_room_join') || 'null'); } catch (e) {}
    S.mode = 'flow';
    if (j && j.code === code) return roomPlayerStart(code, { id: j.id, name: j.name });
    return roomJoinScreen(code.length === 6 ? code : '');
  }
  home();
})();
