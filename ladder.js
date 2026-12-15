'use strict';
/* ================= סולמות ופיתויים (זוגות) =================
   לוח של 50 משבצות. מטילים קובייה בתורות. כל משבצת מקפיצה קלף (💬 שאלה, 💋 נשיקה, 🎯 משימה).
   סולם 🪜 = מפנקים את בן/בת הזוג ומטפסים. נחש 🐍 = פיתוי: עושים משימה נועזת ונשארים, או מוותרים ויורדים.
   6 בקובייה = עוד תור. מי שמגיע ראשון/ה ל־50 בוחר/ת פרס. עיצוב "גן הפיתויים" (body.cpx[data-cp=ladder]). */
const LD_SP = () => S.mode === 'spicy';
/* ב־18+ (אחרי חצות) הלוח מערבב את קלפי הסולמות עם החפיסה הנועזת: 💬 אמת, 🔥 חובה, 💞 אתגר לשניכם */
let LD_SPP = null;
const LD = () => {
  if (!LD_SP()) return window.LADDER;
  if (LD_SPP) return LD_SPP;
  const L = window.LADDER, P = C.spicy[0], fix = a => a.map(x => x.split('הקלף הבא').join('התור הבא'));
  return LD_SPP = { q: L.q.concat(fix(P.t)), k: L.k.concat(fix(P.d)), t: L.t.concat(fix(P.c)), up: L.up, sn: L.sn, pz: L.pz };
};
const LD_KIND_SP = { q: { ic: '💬', n: 'אמת', col: '#b98cff' }, k: { ic: '🔥', n: 'חובה', col: '#ff4f7b' }, t: { ic: '💞', n: 'אתגר לשניכם', col: '#e6b66a' } };
const ldK = k => (LD_SP() && LD_KIND_SP[k]) || LD_KIND[k];
const ldBar = () => LD_SP() ? `<header class="bar"><button class="icon" onclick="go(spChoice)" aria-label="חזרה">→</button><h1>סולמות ופיתויים</h1><button class="pill stop" onclick="SP.back='ld';spStop()">עצירה</button></header>` : bar('סולמות ופיתויים');
const LD_END = 50;
const LD_UP = { 4: 16, 9: 32, 22: 38, 27: 46 };
const LD_SN = { 19: 2, 26: 14, 36: 24, 43: 21, 49: 33 };
const LD_KIND = { q: { ic: '💬', n: 'שאלה', col: '#8b6cff' }, k: { ic: '💋', n: 'נשיקה', col: '#ff4f7b' }, t: { ic: '🎯', n: 'משימה', col: '#ffab2e' },
  up: { ic: '🪜', n: 'סולם', col: '#f5c06a' }, sn: { ic: '🐍', n: 'פיתוי', col: '#2fd39a' } };
const ldType = n => LD_UP[n] ? 'up' : LD_SN[n] ? 'sn' : ['q', 'k', 't'][(n + Math.floor((n - 1) / 10)) % 3];
/* מיקום משבצת על הלוח: 10 טורים × 5 שורות, מתחילים בפינה הימנית התחתונה ומתפתלים למעלה */
function ldXY(n) {
  if (n <= 0) return null;
  const r = Math.floor((n - 1) / 10), c = (n - 1) % 10, xi = r % 2 ? c : 9 - c, yi = 4 - r;
  return [xi * 100 + 50, yi * 120 + 60];
}
const ldName = i => esc(S.couple[i]);
/* קלף מופנה למי שבתור (i). %P = בן/בת הזוג */
const ldTx = (t, i) => esc(gc(t, i)).split('%P').join(ldName(1 - i));

/* ---------- ציור הלוח ---------- */
function ldSnake(a, b, k) {
  const [x1, y1] = ldXY(a), [x2, y2] = ldXY(b), dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy), nx = -dy / L, ny = dx / L;
  const waves = Math.max(2, Math.round(L / 110)), amp = 24, pts = [];
  for (let i = 0; i <= 40; i++) { const t = i / 40, o = Math.sin(t * Math.PI * waves) * amp * Math.sin(Math.PI * Math.min(1, t * 1.15)); pts.push([x1 + dx * t + nx * o, y1 + dy * t + ny * o]); }
  const d = 'M' + pts.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L');
  const ang = Math.atan2(pts[1][1] - pts[0][1], pts[1][0] - pts[0][0]) * 180 / Math.PI + 180;
  return `<g class="ld-sn" style="--i:${k}"><path d="${d}" class="ld-sn-sh"/><path d="${d}" class="ld-sn-b"/><path d="${d}" class="ld-sn-sc"/>
  <g transform="translate(${x1.toFixed(1)} ${y1.toFixed(1)}) rotate(${ang.toFixed(1)})"><path class="ld-sn-tg" d="M28 0h16l6-5M44 0l6 5"/><ellipse rx="27" ry="20" class="ld-sn-hd"/><ellipse cx="8" cy="-8.5" rx="6.5" ry="7" fill="#fff"/><ellipse cx="8" cy="8.5" rx="6.5" ry="7" fill="#fff"/><ellipse cx="10.5" cy="-8.5" rx="2.6" ry="5" fill="#0b1f16"/><ellipse cx="10.5" cy="8.5" rx="2.6" ry="5" fill="#0b1f16"/><circle cx="-14" cy="0" r="2.4" fill="#f5c06a" opacity=".8"/></g></g>`;
}
function ldLadder(a, b) {
  const [x1, y1] = ldXY(a), [x2, y2] = ldXY(b), dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy), nx = -dy / L * 17, ny = dx / L * 17;
  const rail = s => `M${(x1 + nx * s).toFixed(1)} ${(y1 + ny * s).toFixed(1)}L${(x2 + nx * s).toFixed(1)} ${(y2 + ny * s).toFixed(1)}`;
  const n = Math.floor(L / 34), rungs = Array.from({ length: n }, (_, i) => { const t = (i + .7) / (n + .4), x = x1 + dx * t, y = y1 + dy * t; return `M${(x - nx).toFixed(1)} ${(y - ny).toFixed(1)}L${(x + nx).toFixed(1)} ${(y + ny).toFixed(1)}`; }).join('');
  return `<g class="ld-lad"><path d="${rail(1)}${rail(-1)}${rungs}" class="ld-lad-sh"/><path d="${rungs}" class="ld-lad-r"/><path d="${rail(1)}${rail(-1)}" class="ld-lad-s"/></g>`;
}
let LD_SVG = {};
function ldBoardArt() {
  const sk = LD_SP() ? 's' : 'c';
  if (LD_SVG[sk]) return LD_SVG[sk];
  const cells = Array.from({ length: LD_END }, (_, i) => {
    const n = i + 1, [x, y] = ldXY(n), k = ldType(n), end = n === LD_END;
    return `<div class="ld-c ld-${end ? 'end' : k}" style="left:${(x - 50) / 10}%;top:${(y - 60) / 6}%"><b>${n}</b><i>${end ? '👑' : k === 'up' || k === 'sn' ? '' : ldK(k).ic}</i></div>`;
  }).join('');
  const art = Object.entries(LD_UP).map(([a, b]) => ldLadder(+a, b)).join('') + Object.entries(LD_SN).map(([a, b], i) => ldSnake(+a, b, i)).join('');
  return LD_SVG[sk] = `${cells}<svg class="ld-ov" viewBox="0 0 1000 600" aria-hidden="true"><defs>
    <linearGradient id="ldSn" x1="0" x2="1"><stop offset="0" stop-color="#0f7a52"/><stop offset=".5" stop-color="#3ff0a8"/><stop offset="1" stop-color="#0f7a52"/></linearGradient>
    <radialGradient id="ldHd" cx=".35" cy=".35"><stop offset="0" stop-color="#7dffc6"/><stop offset="1" stop-color="#0d6a47"/></radialGradient>
    <linearGradient id="ldLd" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stop-color="#ffe3a3"/><stop offset=".5" stop-color="#f5c06a"/><stop offset="1" stop-color="#b47a26"/></linearGradient></defs>${art}</svg>`;
}
/* אסימון: עיגול מבריק עם האות הראשונה. כששניהם באותה משבצת, זזים קצת הצידה */
function ldTokPos(i, p, o) {
  if (p <= 0) return [i ? 80 : 92, 113];
  const [x, y] = ldXY(p), same = p === o;
  return [(x + (same ? (i ? -22 : 22) : 0)) / 10, (y + (same ? (i ? 14 : -14) : 0)) / 6];
}
function ldTok(i) {
  const [l, t] = ldTokPos(i, G.pos[i], G.pos[1 - i]);
  return `<div class="ld-tok t${i} ${G.t === i && G.ph !== 'end' ? 'me' : ''}" id="ldt${i}" style="left:${l}%;top:${t}%"><span>${esc(S.couple[i].slice(0, 1))}</span></div>`;
}
function ldMoveTok(i, p, cls) {
  const el = document.getElementById('ldt' + i); if (!el) return;
  const [l, t] = ldTokPos(i, p, G.pos[1 - i]);
  el.classList.remove('hop', 'climb', 'slide'); void el.offsetWidth; if (cls) el.classList.add(cls);
  el.style.left = l + '%'; el.style.top = t + '%';
}
function ldHit() { const p = G.pos[G.t]; if (G.ph !== 'card' || !p) return ''; const [x, y] = ldXY(p); return `<div class="ld-hit" style="left:${(x - 50) / 10}%;top:${(y - 60) / 6}%;--lc:${ldK(G.card.k).col}"></div>`; }
const ldBoard = () => `<div class="ld-board"><div class="ld-grid">${ldBoardArt()}${ldHit()}<div class="ld-start">התחלה</div>${ldTok(0)}${ldTok(1)}</div></div>`;
const ldHead = () => `<div class="ld-head">${[0, 1].map(i => `<span class="ld-pl t${i} ${G.t === i ? 'on' : ''}"><i>${esc(S.couple[i].slice(0, 1))}</i><b>${ldName(i)}</b><em>${G.pos[i] || 'התחלה'}${G.pos[i] ? `<small>/${LD_END}</small>` : ''}</em></span>`).join('<span class="ld-vs">💞</span>')}</div>`;
/* קובייה: 3×3 נקודות */
const LD_PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
const ldFace = v => Array.from({ length: 9 }, (_, i) => `<i class="${LD_PIPS[v].includes(i) ? 'on' : ''}"></i>`).join('');

/* ---------- זרימה ---------- */
const ldSave = () => LS.set('ld', { pos: G.pos, t: G.t, st: G.st, n: G.n });
function ladder() {
  const sv = LS.get('ld', null);
  render(`${ldBar()}<div class="ld-hero">${LD_HERO}<b>סולמות ופיתויים</b><small>${LD_SP() ? 'לוח 18+ · ' : 'לוח זוגי נועז · '}${LD().q.length + LD().k.length + LD().t.length + LD().up.length + LD().sn.length} קלפים חדשים</small></div>
  <div class="ld-rules">
    <p><span>🎲</span>מטילים קובייה בתורות ומתקדמים על לוח של 50 משבצות. 6 = עוד תור.</p>
    <p><span>${LD_SP() ? '💬🔥💞' : '💬💋🎯'}</span>${LD_SP() ? 'כל משבצת מקפיצה קלף מאחרי חצות: אמת, חובה או אתגר לשניכם.' : 'כל משבצת מקפיצה קלף: שאלה, נשיקה או משימה.'}</p>
    <p><span>🪜</span>נחתם על סולם? מפנקים את בן/בת הזוג ומטפסים למעלה.</p>
    <p><span>🐍</span>נחש = פיתוי. עושים משימה נועזת ונשארים, או מוותרים ויורדים.</p>
    <p><span>👑</span>מי שמגיע ראשון ל־50 בוחר פרס, והשני חייב לשלם.</p>
  </div>
  ${sv && sv.pos ? `<button class="btn" onclick="ldStart(1)">להמשיך: ${ldName(0)} ב־${sv.pos[0] || 'התחלה'}, ${ldName(1)} ב־${sv.pos[1] || 'התחלה'}</button><button class="btn ghost" onclick="ldStart(0)">משחק חדש</button>`
    : `<button class="btn ld-cta" onclick="ldStart(0)">🎲 מתחילים</button>`}
  <p class="note" style="text-align:center">על כל קלף אפשר לוותר, בלי הסברים.${LD_SP() ? ` מילת ביטחון: <b>${esc(SP.safe)}</b>` : ''}</p>`);
}
function ldStart(cont) {
  const sv = cont ? LS.get('ld', null) : null;
  G = { id: 'ladder', pos: sv ? sv.pos : [0, 0], t: sv ? sv.t : Math.random() < .5 ? 0 : 1, st: sv ? sv.st : { up: [0, 0], sn: [0, 0], sl: [0, 0] }, n: sv ? sv.n : 0, ph: 'roll', die: 5 };
  ldSave(); ldView();
}
function ldView() {
  const nm = ldName(G.t), top = `${ldBar()}${ldHead()}${ldBoard()}`;
  if (G.ph === 'roll' || G.ph === 'move') return render(`${top}<div class="ld-act"><p class="ld-call">${nm}, ${gi(G.t, 'תורך', 'תורך')} להטיל</p>
    <button class="ld-die ${G.ph === 'move' ? 'off' : ''}" id="ldDie" onclick="ldRoll()" aria-label="להטיל קובייה">${ldFace(G.die)}</button>
    <p class="ld-hint" id="ldHint">${G.ph === 'move' ? '' : 'לוחצים על הקובייה'}</p></div>`);
  if (G.ph === 'card') {
    const c = G.card, K = ldK(c.k), q = ldTx(c.q, G.t), p2 = ldName(1 - G.t);
    const head = c.k === 'up' ? `סולם! ${nm} ${gi(G.t, 'מפנק', 'מפנקת')} ומטפס${gi(G.t, '', 'ת')} ל־${LD_UP[G.pos[G.t]]}`
      : c.k === 'sn' ? `נחש! ${nm} ${gi(G.t, 'יכול', 'יכולה')} להחליק ל־${LD_SN[G.pos[G.t]]}... או לעמוד בפיתוי`
      : `${nm} ${gi(G.t, 'נחת', 'נחתה')} על ${G.pos[G.t]}`;
    const btns = c.k === 'up' ? `<button class="btn" onclick="ldUp(1)">פינקתי! לטפס 🪜</button><div class="two"><button class="btn ghost" onclick="ldOther()">קלף אחר</button><button class="btn ghost" onclick="ldUp(0)">מוותר${gi(G.t, '', 'ת')}, ${gi(G.t, 'נשאר', 'נשארת')}</button></div>`
      : c.k === 'sn' ? `<button class="btn" onclick="ldSn(1)">עשיתי! ${gi(G.t, 'נשאר', 'נשארת')} למעלה 💪</button><div class="two"><button class="btn ghost" onclick="ldOther()">קלף אחר</button><button class="btn ghost ld-slide" onclick="ldSn(0)">מוותר${gi(G.t, '', 'ת')}, יורד${gi(G.t, '', 'ת')} 🐍</button></div>`
      : `<button class="btn" onclick="ldNext()">עשינו! ${K.ic}</button><div class="two"><button class="btn ghost" onclick="ldOther()">קלף אחר</button><button class="btn ghost" onclick="ldNext()">ויתור</button></div>`;
    return render(`${top}<p class="ld-land">${head}</p><div class="card c ld-card ld-k-${c.k}" style="--lc:${K.col}"><div class="ld-chip"><i>${K.ic}</i><b>${K.n}</b></div><span class="who">${c.k === 'up' ? `מפנקים את ${p2}` : LD_SP() && c.k === 't' ? 'שניכם ביחד' : `${nm} ${gi(G.t, c.k === 'q' && LD_SP() ? 'עונה' : 'מבצע', c.k === 'q' && LD_SP() ? 'עונה' : 'מבצעת')}`}</span><div class="q">${q}</div></div>${btns}`);
  }
  if (G.ph === 'anim') return render(`${top}<div class="ld-act"><p class="ld-call">${G.msg || ''}</p></div>`);
}
function ldRoll() {
  if (G.ph !== 'roll') return;
  gate(LD_SP() ? 'spicy' : 'ladder', 'card', () => {
    G.ph = 'move'; const v = 1 + Math.floor(Math.random() * 6), el = $('#ldDie');
    if (el) el.classList.add('off', 'roll');
    let k = 0; const fl = setInterval(() => { if (el) el.innerHTML = ldFace(1 + Math.floor(Math.random() * 6)); if (++k % 2) SFX.tap(); }, 70);
    buzz(20);
    setTimeout(() => {
      clearInterval(fl); G.die = v; if (el) { el.innerHTML = ldFace(v); el.classList.remove('roll'); el.classList.add('land'); }
      SFX.pop(); const h = $('#ldHint'); if (h) h.innerHTML = `יצא <b>${v}</b>${v === 6 ? ' · עוד תור אחרי הקלף!' : ''}`;
      ldWalk(v);
    }, 760);
  });
}
function ldWalk(v) {
  const i = G.t, from = G.pos[i], to = Math.min(LD_END, from + v);
  for (let s = from + 1; s <= to; s++) setTimeout(() => { ldMoveTok(i, s, 'hop'); beep(700 + s * 12, .04); }, 380 + (s - from - 1) * 260);
  setTimeout(() => {
    G.pos[i] = to; G.n++;
    if (to === LD_END) return ldWin(i);
    const k = ldType(to); if (to > 34 && from <= 34) toast('🔥 נכנסתם לאזור הלוהט של הלוח');
    G.card = { k, q: draw('ld' + k, LD()[k]) }; G.ph = 'card'; ldSave();
    if (k === 'sn') SFX.sting(); else if (k === 'up') SFX.chime(); else if (k === 'k') SFX.kiss(); else SFX.flip();
    ldView();
  }, 380 + (to - from) * 260 + 250);
}
function ldOther() { gate(LD_SP() ? 'spicy' : 'ladder', 'card', () => { G.card.q = draw('ld' + G.card.k, LD()[G.card.k]); ldView(); }); }
function ldNext() {
  const again = G.die === 6;
  G.ph = 'roll'; if (!again) G.t = 1 - G.t; else toast('🎲 יצא 6: עוד תור!');
  ldSave(); ldView();
}
function ldJump(to, cls, msg, ms) {
  const i = G.t; G.ph = 'anim'; G.msg = msg; ldView();
  setTimeout(() => ldMoveTok(i, to, cls), 60);
  setTimeout(() => { G.pos[i] = to; ldNext(); }, ms);
}
function ldUp(ok) {
  const i = G.t, p = G.pos[i];
  if (!ok) return ldNext();
  G.st.up[i]++; fxOk(); SFX.whoosh();
  ldJump(LD_UP[p], 'climb', `🪜 ${ldName(i)} ${gi(i, 'מטפס', 'מטפסת')} ל־${LD_UP[p]}!`, 1300);
}
function ldSn(ok) {
  const i = G.t, p = G.pos[i];
  if (ok) { G.st.sn[i]++; fxOk(); toast(`💪 ${S.couple[i]} ${gi(i, 'עמד', 'עמדה')} בפיתוי`); return ldNext(); }
  G.st.sl[i]++; SFX.boing();
  ldJump(LD_SN[p], 'slide', `🐍 ${ldName(i)} ${gi(i, 'מחליק', 'מחליקה')} ל־${LD_SN[p]}...`, 1500);
}
function ldWin(w) {
  LS.set('ld', null); G.ph = 'end'; G.w = w;
  G.pz = shuffle(LD().pz).slice(0, 3);
  setTimeout(() => { try { fxWin(); fxConfetti(); } catch (e) {} }, 200);
  ldEnd();
}
function ldEnd() {
  const w = G.w, l = 1 - w, s = G.st;
  render(`${ldBar()}<div class="card c ld-win"><div class="ld-crown">👑</div><div class="q huge">${ldName(w)} ${gi(w, 'ניצח', 'ניצחה')}!</div>
  <div class="ld-stats"><span>🪜 <b>${s.up[0] + s.up[1]}</b> סולמות</span><span>💪 <b>${s.sn[0] + s.sn[1]}</b> פיתויים שעמדו בהם</span><span>🐍 <b>${s.sl[0] + s.sl[1]}</b> החלקות</span></div>
  ${G.prize == null ? `<p class="hint">${ldName(w)}, ${gi(w, 'בחר', 'בחרי')} פרס. ${ldName(l)} ${gi(l, 'חייב', 'חייבת')} לשלם:</p>
  <div class="ld-pz">${G.pz.map((p, i) => `<button onclick="G.prize=${i};SFX.reveal();ldEnd()"><i>🎁</i>${ldTx(p, w)}</button>`).join('')}</div>`
    : `<div class="ld-got"><small>${ldName(l)} ${gi(l, 'חייב', 'חייבת')} ל${ldName(w)}:</small><b>${ldTx(G.pz[G.prize], w)}</b></div>`}</div>
  ${G.prize == null ? '' : `<button class="btn dc-cta" onclick="dcOpen(${w}, 'ladder', 'ldEnd()')">💌 ${ldName(w)}, ${gi(w, 'חתום', 'חתמי')} על הדייט הבא</button><button class="btn ghost" onclick="ldStart(0)">🎲 עוד משחק</button><button class="btn ghost" onclick="go(${LD_SP() ? 'spChoice' : 'menu'})">${LD_SP() ? 'לאחרי חצות' : 'לתפריט המשחקים'}</button>`}`);
}

/* איור הפתיחה: נחש מתפתל סביב סולם זהב, עם תפוח */
const LD_HERO = `<svg viewBox="0 0 200 150" aria-hidden="true"><defs><linearGradient id="ldHg" x1="0" x2="1"><stop offset="0" stop-color="#0f7a52"/><stop offset=".5" stop-color="#3ff0a8"/><stop offset="1" stop-color="#0f7a52"/></linearGradient>
  <linearGradient id="ldHl" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stop-color="#ffe3a3"/><stop offset="1" stop-color="#b47a26"/></linearGradient><radialGradient id="ldAp" cx=".35" cy=".3"><stop offset="0" stop-color="#ff8aa0"/><stop offset=".6" stop-color="#e0194a"/><stop offset="1" stop-color="#7a0a25"/></radialGradient></defs>
  <ellipse cx="100" cy="140" rx="70" ry="7" fill="#000" opacity=".35"/>
  <g stroke="url(#ldHl)" stroke-width="6" stroke-linecap="round"><path d="M78 138L92 10M122 138L108 10"/><path d="M80 120h38M82 100h34M84 80h31M86 60h28M88 40h25M90 22h21" stroke-width="4.5"/></g>
  <path d="M60 128C150 120 150 100 100 96S40 74 100 66 158 46 106 36 70 20 96 14" fill="none" stroke="#062a1c" stroke-width="15" stroke-linecap="round" opacity=".5" transform="translate(2 3)"/>
  <path d="M60 128C150 120 150 100 100 96S40 74 100 66 158 46 106 36 70 20 96 14" fill="none" stroke="url(#ldHg)" stroke-width="13" stroke-linecap="round"/>
  <path d="M60 128C150 120 150 100 100 96S40 74 100 66 158 46 106 36 70 20 96 14" fill="none" stroke="#f5c06a" stroke-width="2.2" stroke-dasharray="2 7" stroke-linecap="round" opacity=".8"/>
  <g transform="translate(97 13) rotate(-20)"><ellipse rx="13" ry="10" fill="#2fd39a"/><circle cx="4" cy="-4" r="3" fill="#fff"/><circle cx="4.8" cy="-4" r="1.5" fill="#0b1f16"/><path d="M12 2h9l3-3M21 2l3 3" stroke="#ff4f7b" stroke-width="2" fill="none" stroke-linecap="round"/></g>
  <g transform="translate(152 108)"><circle r="17" fill="url(#ldAp)"/><path d="M0-16q2-9 9-11" stroke="#6b3d12" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M3-20q10-9 16 0q-9 6-16 0z" fill="#2fd39a"/><ellipse cx="-6" cy="-6" rx="4" ry="6" fill="#fff" opacity=".35" transform="rotate(30 -6 -6)"/></g>
  <path class="cp-tw" d="M36 30l2 5 5 1-4 3 1 5-4-3-4 3 1-5-4-3 5-1z" fill="#f5c06a"/><path class="cp-tw t2" d="M170 40l1.5 3.5 3.5.5-2.6 2.4.7 3.6-3.1-1.8-3.1 1.8.7-3.6-2.6-2.4 3.5-.5z" fill="#f5c06a"/>
  <text x="40" y="104" font-size="18">💋</text></svg>`;

/* מאז 15.12 המשחק נמצא רק באחרי חצות (18+), לא בתפריט הזוגות. נכנסים דרך spChoice */
