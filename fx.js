/* ================= צלילים ואפקטים (fx.js) =================
   הכל מסונתז ב־Web Audio: אין קבצי קול, האפליקציה נשארת קלה.
   כפתור השתקה כללי (LS ye_mute) בפינת כל מסך. נטען אחרי app.js ו־room.js. */
(function () {
  let ctx = null, last = 0, muted = !!LS.get('mute', false);
  const now = () => (ctx ? ctx.currentTime : 0);
  function wake() { try { const r = ctx && ctx.resume(); r && r.catch && r.catch(() => {}); } catch (e) {} }
  function ac() {
    if (muted) return null;
    try {
      ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
      if (ctx.state !== 'running') wake();
      return ctx;
    } catch (e) { return null; }
  }
  // טון בודד: גל, עוצמה, גלישת תדר (slide), ויברטו (vib)
  function tone(f, d, o) {
    o = o || {}; const a = ac(); if (!a) return;
    const t = a.currentTime + (o.at || 0), osc = a.createOscillator(), g = a.createGain();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(f, t);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + d);
    if (o.vib) { const l = a.createOscillator(), lg = a.createGain(); l.frequency.value = o.vib; lg.gain.value = o.vd || f * .03; l.connect(lg); lg.connect(osc.frequency); l.start(t); l.stop(t + d); }
    let out = g;
    if (o.lp) { const fl = a.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = o.lp; g.connect(fl); out = fl; }
    const v = o.vol == null ? .16 : o.vol;
    g.gain.setValueAtTime(.0001, t);
    g.gain.exponentialRampToValueAtTime(v, t + Math.min(.012, d / 4));
    g.gain.exponentialRampToValueAtTime(.0001, t + d);
    osc.connect(g); out.connect(a.destination);
    osc.start(t); osc.stop(t + d + .02);
    last = performance.now();
  }
  let nbuf = null;
  // רעש מסונן: וּוּש, הפיכת קלף, תוף, חותמת
  function noise(d, o) {
    o = o || {}; const a = ac(); if (!a) return;
    if (!nbuf) { nbuf = a.createBuffer(1, a.sampleRate, a.sampleRate); const c = nbuf.getChannelData(0); for (let i = 0; i < c.length; i++) c[i] = Math.random() * 2 - 1; }
    const t = a.currentTime + (o.at || 0), s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
    s.buffer = nbuf; f.type = o.ft || 'bandpass'; f.Q.value = o.q || 1;
    f.frequency.setValueAtTime(o.f || 1500, t);
    if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t + d);
    const v = o.vol == null ? .2 : o.vol;
    g.gain.setValueAtTime(.0001, t);
    g.gain.exponentialRampToValueAtTime(v, t + (o.att || .01));
    g.gain.exponentialRampToValueAtTime(.0001, t + d);
    s.connect(f); f.connect(g); g.connect(a.destination);
    s.start(t, Math.random() * .5); s.stop(t + d + .02);
    last = performance.now();
  }
  const seq = (notes, gap, o) => notes.forEach((f, i) => tone(f, i === notes.length - 1 ? (o && o.lastD) || .32 : (o && o.d) || .11, Object.assign({}, o, { at: i * gap })));

  const SFX = {
    tap() { tone(1400, .035, { type: 'triangle', vol: .045 }); },
    flip() { noise(.16, { f: 2400, to: 700, q: .8, vol: .14 }); tone(1800, .02, { vol: .04, at: .1 }); },
    pop() { tone(500, .08, { to: 1100, vol: .14 }); },
    correct() { seq([880, 1320], .1, { type: 'triangle', vol: .14, lastD: .22 }); },
    wrong() { tone(200, .28, { type: 'sawtooth', to: 140, vol: .08, lp: 900 }); },
    stamp() { noise(.14, { ft: 'lowpass', f: 380, vol: .45, att: .004 }); tone(95, .16, { vol: .22 }); },
    whoosh() { noise(.35, { f: 400, to: 3000, q: .7, vol: .12, att: .12 }); },
    drum(ms) { const n = Math.round((ms || 900) / 45); for (let i = 0; i < n; i++) noise(.05, { ft: 'lowpass', f: 600, vol: .07 + .13 * i / n, att: .003, at: i * .045 }); },
    reveal() { SFX.drum(650); setTimeout(() => seq([784, 1046, 1568], .09, { type: 'triangle', vol: .13, lastD: .45 }), 660); },
    chime() { seq([1046, 1568], .08, { vol: .1, lastD: .4 }); },
    win() { seq([523, 659, 784, 1046], .13, { type: 'triangle', vol: .15, lastD: .55 }); [2093, 2637, 3136].forEach((f, i) => tone(f, .12, { vol: .035, at: .55 + i * .07 })); },
    sting() { tone(196, .35, { type: 'sawtooth', vol: .07, lp: 700 }); tone(185, .5, { type: 'sawtooth', vol: .07, lp: 700, at: .28 }); },
    go() { seq([660, 660, 660, 1320], .32, { vol: .13, d: .1, lastD: .35 }); },
    // קולות מצחיקים, במינון עדין
    boing() { tone(160, .38, { to: 420, vib: 18, vd: 40, vol: .13 }); },
    slideDown() { tone(1300, .45, { to: 260, vol: .09, type: 'triangle' }); },
    slideUp() { tone(300, .35, { to: 1300, vol: .09, type: 'triangle' }); },
    sadTrombone() { [392, 370, 349].forEach((f, i) => tone(f, .32, { type: 'sawtooth', vib: 5, vd: 4, vol: .07, lp: 1100, at: i * .34 })); tone(330, .9, { type: 'sawtooth', vib: 6, vd: 8, vol: .07, lp: 1100, at: 1.02 }); },
    squeak() { tone(1700, .07, { to: 2600, vol: .07 }); tone(2400, .09, { to: 1500, vol: .07, at: .08 }); },
    kiss() { noise(.05, { f: 2500, q: 3, vol: .12, att: .003 }); tone(900, .09, { to: 1800, vol: .05, at: .02 }); },
    cuckoo() { tone(784, .16, { vol: .1, type: 'triangle' }); tone(622, .28, { vol: .1, type: 'triangle', at: .2 }); },
  };

  // קונפטי קליל ב־DOM. מכבד "הפחתת תנועה"
  function confetti(n) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const box = document.createElement('div'); box.className = 'fx-conf'; box.setAttribute('aria-hidden', 'true');
    const cols = ['#ffc233', '#ff5d8f', '#6c5ce7', '#12a594', '#ffffff', '#ff8a3d'];
    for (let i = 0; i < (n || 70); i++) {
      const s = document.createElement('i');
      s.style.cssText = `left:${Math.random() * 100}%;background:${cols[i % cols.length]};--dx:${(Math.random() - .5) * 160}px;--r:${(Math.random() * 3 + 1) * 360}deg;animation-delay:${Math.random() * .35}s;animation-duration:${1.6 + Math.random() * 1.2}s;${i % 3 ? '' : 'border-radius:50%;'}`;
      box.appendChild(s);
    }
    document.body.appendChild(box); setTimeout(() => box.remove(), 3400);
  }
  function flash(kind) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const el = document.createElement('div'); el.className = 'fx-flash ' + (kind || 'ok'); el.setAttribute('aria-hidden', 'true');
    document.body.appendChild(el); setTimeout(() => el.remove(), 600);
  }
  // ממשק נוח לקוד המשחקים
  window.SFX = SFX;
  window.fxWin = (big) => { SFX.win(); confetti(big ? 110 : 70); buzz([60, 40, 140]); };
  window.fxOk = () => { SFX.correct(); flash('ok'); };
  window.fxNo = (funny) => { funny ? SFX.boing() : SFX.wrong(); flash('no'); };
  window.fxConfetti = confetti;
  window.fxFlash = flash;

  // beep הישן עובר דרך המנוע החדש: מכבד השתקה, בלי "קליקים"
  window.beep = function (f, d) { tone(f, d, { vol: .16 }); };
  // רטט: נשאר גם כשמושתק (אפשר לכבות רק את הקול)

  /* ---------- כפתור השתקה כללי ---------- */
  function muteBtn() {
    return `<button type="button" class="icon fx-mute" onclick="fxToggleMute()" aria-pressed="${muted}" aria-label="${muted ? 'הפעלת צלילים' : 'השתקת צלילים'}">${muted ? '🔇' : '🔊'}</button>`;
  }
  window.fxToggleMute = function () {
    muted = !muted; LS.set('mute', muted);
    if (muted) { sil && sil.pause(); } else unlock();
    document.querySelectorAll('.fx-mute').forEach(b => { b.textContent = muted ? '🔇' : '🔊'; b.setAttribute('aria-pressed', muted); b.setAttribute('aria-label', muted ? 'הפעלת צלילים' : 'השתקת צלילים'); });
    if (!muted) SFX.pop();
    toast(muted ? 'הצלילים כבויים' : 'הצלילים פועלים');
  };
  function placeMute() {
    const app = document.getElementById('app'); if (!app) return;
    const b = app.querySelector('header.bar');
    if (b) { if (!b.querySelector('.fx-mute')) b.insertAdjacentHTML('beforeend', muteBtn()); }
    else if (!app.querySelector('.fx-mute')) app.insertAdjacentHTML('afterbegin', `<div class="fx-mute-float">${muteBtn()}</div>`);
  }

  /* ---------- כל קלף חדש: הפיכה רכה + צליל ---------- */
  let sig = '';
  function cardFx() {
    const app = document.getElementById('app'); if (!app) return;
    const card = app.querySelector('.card .q') ? app.querySelector('.card .q').closest('.card') : null;
    const inGame = (typeof R !== 'undefined' && R && R.s && R.s.game) || (S.mode && app.querySelector('header.bar') ? S.mode : '');
    const s = card ? (inGame || '') + '|' + card.textContent.replace(/\d+/g, '').slice(0, 160) : '';
    if (s === sig) return;
    sig = s;
    if (!card || !inGame) return;
    if (getComputedStyle(card).animationName === 'none') { card.classList.add('fx-in'); }
    if (performance.now() - last > 180) SFX.flip();
  }

  const _render = window.render;
  window.render = function (html) { _render(html); try { placeMute(); cardFx(); } catch (e) {} };

  /* ---------- חדרים: צליל לפי שלב, בכל הטלפונים ---------- */
  let rk = '';
  const PH = {
    rev: 'reveal', reveal: 'reveal', res: 'reveal', fxr: 'reveal',
    win: 'win', end: 'win', named: 'drum', duel: 'sting', drum: 'drum', steal: 'boing',
  };
  if (typeof window.rRender === 'function') {
    const _rr = window.rRender;
    window.rRender = function (html) {
      _rr(html);
      try {
        const s = R && R.s, g = s && s.g, k = s && g ? s.game + ':' + g.ph + ':' + (g.k || g.n || g.q || g.i || '') : '';
        if (k && k !== rk) {
          const p = rk.split(':'); rk = k;
          if (p[0] === s.game && p[1] === g.ph) return;
          const fx = PH[g.ph];
          if (fx === 'win') window.fxWin(); else if (fx === 'drum') SFX.drum(500); else if (fx) SFX[fx]();
        } else if (!k) rk = '';
      } catch (e) {}
    };
  }

  /* ---------- פתיחת הקול ב־iOS ----------
     1. iOS מאשר קול רק בתוך touchend/click, לא ב־pointerdown: שם יוצרים ומעירים את ה־AudioContext.
     2. מתג השקט באייפון משתיק Web Audio. audioSession 'playback' (iOS 17+) עוקף אותו,
        ובגרסאות ישנות מנגנים לופ שקט ב־<audio>, שמעביר את הדף למצב "ניגון". כפתור ההשתקה שלנו נשאר הקובע. */
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {}
  const isIOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  let sil = null;
  function silentWav() {
    const n = 4410, b = new ArrayBuffer(44 + n * 2), v = new DataView(b), w = (o, t) => [...t].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
    w(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, 44100, true); v.setUint32(28, 88200, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, n * 2, true);
    return URL.createObjectURL(new Blob([b], { type: 'audio/wav' }));
  }
  function unlock() {
    if (muted) return;
    const a = ac(); if (!a) return;
    try { const s = a.createBufferSource(); s.buffer = a.createBuffer(1, 1, 22050); s.connect(a.destination); s.start(0); } catch (e) {}
    if (isIOS && !navigator.audioSession && !sil) {
      try { sil = new Audio(silentWav()); sil.loop = true; sil.setAttribute('playsinline', ''); sil.setAttribute('x-webkit-airplay', 'deny'); sil.volume = 0.01; sil.play().catch(() => { sil = null; }); } catch (e) { sil = null; }
    } else if (sil && sil.paused) sil.play().catch(() => {});
  }
  ['touchend', 'click', 'keydown'].forEach(t => document.addEventListener(t, unlock, { passive: true, capture: true }));
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { sil && sil.pause(); }
    else if (ctx && ctx.state !== 'running' && !muted) wake();
  });

  /* ---------- טאץ' עדין בלחיצה על כפתורים ---------- */
  document.addEventListener('pointerdown', e => {
    if (!muted && ctx && ctx.state !== 'running') wake();
    const b = e.target.closest && e.target.closest('.btn,.game,.choice,.opts button,.chip[onclick]');
    if (b && !b.disabled && !b.classList.contains('fx-mute')) SFX.tap();
  }, { passive: true });
  try { placeMute(); } catch (e) {}
})();
