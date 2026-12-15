'use strict';
/* יאללה ערב: אב טיפוס. טלפון אחד, מעבירים מיד ליד. */
const C = window.CONTENT;
const app = document.getElementById('app');
const $ = s => document.querySelector(s);

/* ---------- עזרים ---------- */
const LS = {
  get(k, d) { try { const v = localStorage.getItem('ye_' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('ye_' + k, JSON.stringify(v)); } catch (e) {} }
};
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pools = {};
function draw(key, list) { if (!pools[key] || !pools[key].length) pools[key] = shuffle(list); return pools[key].pop(); }
const rnd = a => a[Math.floor(Math.random() * a.length)];

/* ---------- מי בתור: בחירה אקראית והוגנת + בקבוק מסתובב ----------
   fairNext: כל אחד יוצא פעם אחת לפני שמישהו חוזר, ואותו אחד לא יוצא פעמיים ברצף */
function fairNext(list, bag, last) {
  bag = (bag || []).filter(x => list.includes(x));
  if (!bag.length) { bag = shuffle(list); if (bag.length > 1 && bag[bag.length - 1] === last) bag.unshift(bag.pop()); }
  const p = bag.pop(); return [p, bag];
}
const SPIN_MS = 3400;
const afterAttr = left => left > 0 ? `class="after" style="--d:${left}ms"` : '';
const spinLeft = (t0, skew = 0) => Math.max(0, Math.round(SPIN_MS - (Date.now() - skew - t0)));
// זווית חדשה לבקבוק: כמה סיבובים מלאים ועצירה מול המנצח
function spinRot(from, idx, n) { const step = 360 / n; return Math.ceil(from / 360) * 360 + 360 * 4 + idx * step + (Math.random() - .5) * step * .4; }
const BOTTLE = `<svg viewBox="0 0 40 130" aria-hidden="true"><defs><linearGradient id="bgl" x1="0" x2="1"><stop offset="0" stop-color="#0b4d31"/><stop offset=".38" stop-color="#2fd18a"/><stop offset=".62" stop-color="#17945a"/><stop offset="1" stop-color="#083d27"/></linearGradient></defs><rect x="14" y="1" width="12" height="9" rx="2.5" fill="#ffc233"/><rect x="14" y="7" width="12" height="2" fill="#d99a00"/><path d="M15 10h10v24c0 7 11 11 11 23v63a8 8 0 0 1-8 8H12a8 8 0 0 1-8-8V57c0-12 11-16 11-23z" fill="url(#bgl)"/><rect x="4" y="70" width="32" height="30" fill="#fff4dc"/><rect x="4" y="70" width="32" height="4" fill="#ff3d9a"/><rect x="4" y="96" width="32" height="4" fill="#ff3d9a"/><path d="M20 78l2.4 5 5.4.6-4 3.7 1.1 5.3-4.9-2.7-4.9 2.7 1.1-5.3-4-3.7 5.4-.6z" fill="#ffc233"/><rect x="8.5" y="38" width="3.5" height="30" rx="1.75" fill="#fff" opacity=".4"/><rect x="8.5" y="103" width="3.5" height="12" rx="1.75" fill="#fff" opacity=".3"/></svg>`;
/* ring: שמות (כבר מוגנים), win: אינדקס המנצח או -1, el: כמה מ"ש עברו מתחילת הסיבוב, from/to: זוויות */
function spinRing(names, win, el, from, to) {
  const n = names.length, left = Math.max(0, SPIN_MS - el), going = left > 0;
  return `<div class="ring" style="--d:${left}ms;--from:${from}deg;--to:${to}deg">${names.map((x, i) => `<span class="rn ${i === win ? (going ? 'win' : 'won') : ''}" style="--a:${i * 360 / n}deg">${x}</span>`).join('')}
  <div class="bottle ${going ? 'go' : ''}" style="${going ? `animation-delay:-${el}ms` : ''}">${BOTTLE}</div></div>`;
}
// תקתוקים שמאטים, כמו בקבוק שמאט
function spinTicks(left) {
  for (let t = 0, gap = 60; t < left - 150; t += gap, gap *= 1.13) setTimeout(() => beep(1300, .025), t);
  setTimeout(() => { beep(880, .12); buzz(40); }, left);
}
/* לשון זכר/נקבה: {זכר|נקבה} = הפנייה למי שעונה ("אתה/את"), [זכר|נקבה] = מי שמדבר ("אני") */
function gx(t, you, me) {
  const pick = (m, f, g) => g === 'f' ? f : g === 'm' ? m : (f.startsWith(m) ? m + '/' + f.slice(m.length) : m + '/' + f);
  return String(t).replace(/\{([^|{}]*)\|([^|{}]*)\}/g, (_, m, f) => pick(m, f, you)).replace(/\[([^|\[\]]*)\|([^|\[\]]*)\]/g, (_, m, f) => pick(m, f, me));
}
/* מילה אחת לפי המין של בן/בת הזוג i */
const gi = (i, m, f) => gx(`{${m}|${f}}`, S.cg[i]);
/* קלף שמופנה לבן/בת הזוג i (והשני הוא ה"אני") */
const gc = (t, i) => gx(t, S.cg[i], S.cg[1 - i]);
function gSel(i) {
  const g = S.cg[i];
  return `<div class="gsel" id="g${i}" role="radiogroup" aria-label="לשון פנייה">${[['m', 'גבר'], ['f', 'אישה']].map(([k, n]) => `<button type="button" role="radio" aria-checked="${g === k}" class="${g === k ? 'on' : ''}" onclick="S.cg[${i}]='${k}';this.parentNode.querySelectorAll('button').forEach(b=>{const on=b===this;b.classList.toggle('on',on);b.setAttribute('aria-checked',on)})">${n}</button>`).join('')}</div>`;
}
function gOk() { for (const i of [0, 1]) if (!S.cg[i]) { toast('בחרו גבר או אישה ליד כל שם'); shake($('#g' + i)); return false; } LS.set('cg', S.cg); return true; }

let actx;
function beep(f, d) {
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    const o = actx.createOscillator(), g = actx.createGain();
    o.frequency.value = f; o.connect(g); g.connect(actx.destination);
    g.gain.setValueAtTime(.18, actx.currentTime);
    g.gain.exponentialRampToValueAtTime(.001, actx.currentTime + d);
    o.start(); o.stop(actx.currentTime + d);
  } catch (e) {}
}
function buzz(ms) { try { navigator.vibrate && navigator.vibrate(ms); } catch (e) {} }
function toast(t) { const el = $('#toast'); el.textContent = t; el.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => el.hidden = true, 2200); }
function shake(el) { if (!el) return; el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); }

let T = null;
function stopTimer() { if (T) { clearInterval(T); T = null; } }
function timer(sec, tick, end) {
  stopTimer(); let left = sec; tick(left, sec);
  T = setInterval(() => {
    left--; tick(left, sec);
    if (left > 0 && left <= 5) beep(700, .08);
    if (left <= 0) { stopTimer(); beep(400, .6); buzz([200, 100, 300]); end(); }
  }, 1000);
}
const mmss = s => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');

const THEME_CLS = { gtod: 'todx', taspir: 'tsx', tt: 'ttx', charades: 'chx' };
function render(html) {
  document.body.classList.toggle('spyx', !!G.spyx || (typeof R !== 'undefined' && !!R && !!R.s && R.s.game === 'spy'));
  document.body.classList.toggle('trx', !!G.trx || !!G.lkx || (typeof R !== 'undefined' && !!R && !!R.s && (R.s.game === 'trivia' || R.s.game === 'likely')));
  document.body.classList.toggle('lkx', !!G.lkx || (typeof R !== 'undefined' && !!R && !!R.s && R.s.game === 'likely'));
  document.body.classList.toggle('wax', G.id === 'whoami' || (typeof R !== 'undefined' && !!R && !!R.s && R.s.game === 'whoami'));
  // ערכות עיצוב למשחקי הקבוצות: בר ניאון, במה, בלש, קולנוע אילם
  const rg = typeof R !== 'undefined' && !!R && !!R.s ? R.s.game : null;
  for (const [id, cls] of Object.entries(THEME_CLS)) document.body.classList.toggle(cls, G.id === id || rg === id);
  // משחקי הזוגות: "ערב לאור נרות" משותף, עם צבע וסמל משלו לכל משחק (body.cpx + data-cp)
  const cp = S.mode === 'couples', cpId = cp ? (rg || CPID || '') : '';
  document.body.classList.toggle('cpx', cp);
  if (cpId) document.body.dataset.cp = cpId; else delete document.body.dataset.cp;
  if (cpId && CP_ART[cpId]) html = html.replace(/<div class="card c(?: [^"]*)?"[^>]*>/, m => m + cpArt(cpId));
  // זוגות 18+: "אחרי חצות" (body.spicy), גוון לפי רמת החום, מסכה בראש הקלף
  const sp = S.mode === 'spicy' || rg === 'spicy';
  document.body.classList.toggle('spicy', sp);
  const hl = sp ? 1 : null;
  if (sp && hl != null) document.body.dataset.heat = hl; else delete document.body.dataset.heat;
  if (sp) html = html.replace(/<div class="card s(?: (?!sp-gate|sp-kc)[^"]*)?"[^>]*>/, m => m + `<div class="sp-art">${SP_MASK}</div>`);
  // זורמת או לא: "שקיעה בחוף" (body.flx), גלויה עם שמש וגלים בראש הקלף
  const fl = rg === 'flow' || (!rg && S.mode === 'flow' && FLX);
  document.body.classList.toggle('flx', fl);
  if (fl) html = html.replace(/<div class="card f(?: [^"]*)?"[^>]*>/, m => m + FL_ART);
  // ערכת "לילה" (body.nx) לשער, לתפריטים ולמסכי החדר: כשאף ערכה אחרת לא פעילה
  const cl = document.body.classList;
  document.body.classList.toggle('nx', !(fl || sp || cp || ['spyx', 'trx', 'lkx', 'wax'].concat(Object.values(THEME_CLS)).some(c => cl.contains(c))));
  app.innerHTML = html;
}
let FLX = 0;
function go(fn) { stopTimer(); closeModal(); G.spyx = 0; G.trx = 0; G.lkx = 0; G.id = 0; FLX = fn === flowSetup || fn === flow ? 1 : 0; fn(); window.scrollTo(0, 0); }

/* ---------- מצב ---------- */
const S = {
  mode: null,
  couple: LS.get('couple', ['', '']),
  cg: LS.get('cg', [null, null]),
  players: LS.get('players', [])
};
let G = {};

/* ---------- מחירון: שבוע ניסיון, חודש, לכל החיים, 18+, הכל ---------- */
const PLANS = {
  month: { p: '14.90', t: 'חודש', d: 'כל המשחקים לזוגות, לקבוצות וזורמת, ל־30 יום' },
  life: { p: '29.90', t: 'לכל החיים', d: 'כל המשחקים לזוגות, לקבוצות וזורמת, לתמיד' },
  spicy: { p: '34.90', t: '18+ לכל החיים', d: 'שני המשחקים של "אחרי חצות", לתמיד' },
  all: { p: '49.90', t: 'הכל לכל החיים', d: 'כל המשחקים וגם 18+, לתמיד. חוסכים 14.90 ₪' }
};
const TRIAL_DAYS = 7;
const FREE = { card: 4, round: 1 };
const own = () => LS.get('own', {});
function trialLeft() {
  let t = LS.get('trial0', 0);
  if (!t) { t = Date.now(); LS.set('trial0', t); }
  return Math.max(0, t + TRIAL_DAYS * 864e5 - Date.now());
}
const ownMain = () => { const o = own(); return !!(o.life || o.all || (o.month || 0) > Date.now()); };
const ownSpicy = () => { const o = own(); return !!(o.spicy || o.all); };
const isOpen = () => S.mode === 'spicy' ? ownSpicy() : ownMain() || trialLeft() > 0;
function pillTxt() {
  if (S.mode === 'spicy') return ownSpicy() ? 'פתוח' : 'נעול';
  if (ownMain()) return 'פתוח';
  const d = Math.ceil(trialLeft() / 864e5);
  return d > 0 ? `שבוע ניסיון · ${d === 1 ? 'יום אחרון' : 'עוד ' + d + ' ימים'}` : 'ניסיון חינם';
}

function gate(id, kind, cont) {
  if (isOpen()) return cont();
  if (S.mode === 'spicy' || id === 'spicy') return paywall(cont);
  const used = LS.get('free_' + id, 0);
  if (used < FREE[kind]) { LS.set('free_' + id, used + 1); return cont(); }
  paywall(cont);
}

function bar(title) {
  const o = S.mode === 'spicy' ? ownSpicy() : ownMain();
  // תגית ניסיון רק כשנשארו יומיים או פחות (או כשהניסיון נגמר)
  const tl = trialLeft(), pill = !o && S.mode !== 'spicy' && tl <= 2 * 864e5;
  return `<header class="bar"><button class="icon" onclick="go(${S.mode === 'flow' ? 'flowSetup' : 'menu'})" aria-label="חזרה">→</button><h1>${title}</h1>${pill ? `<span class="pill">${pillTxt()}</span>` : ''}</header>`;
}

/* ---------- חלונית תשלום (הדמיה) ---------- */
function paywall(cont) {
  const fl = S.mode === 'flow', sp = S.mode === 'spicy', c = S.mode === 'couples' || sp;
  G._after = cont;
  const ids = sp ? ['spicy', 'all'] : ['month', 'life', 'all'];
  const best = sp ? 'all' : 'life';
  G._plan = best;
  const opt = k => `<button class="plan ${k === best ? 'on' : ''}" data-k="${k}" onclick="pickPlan('${k}')">
      ${k === best ? `<span class="tag">${sp ? 'הכי משתלם' : 'הכי פופולרי'}</span>` : k === 'all' ? '<span class="tag">חבילה</span>' : ''}
      <b>${PLANS[k].t}</b><span class="pp">${PLANS[k].p} <small>₪</small></span><span class="pd">${PLANS[k].d}</span></button>`;
  const m = $('#modal');
  m.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="pwt">
    <div id="pwt" class="disp" style="font-size:22px;text-align:center">${sp ? 'פותחים את 18+' : 'פותחים את כל המשחקים'}</div>
    <p class="note" style="text-align:center;margin:6px 0 12px">${sp ? '18+ נפתח רק בקנייה, בלי ניסיון חינם.' : 'שבוע הניסיון נגמר.'} תשלום אחד, בלי מנוי ובלי חיוב חוזר.</p>
    <div class="plans">${ids.map(opt).join('')}</div>
    <ul class="perks">
      <li>בלי הגבלת שחקנים, כמה חברים שבא לכם</li>
      <li>בחדר מכמה טלפונים רק מי שפותח את החדר צריך לקנות. כל השאר נכנסים בחינם</li>
      <li>בלי מנוי ובלי חיוב חוזר</li>
    </ul>
    <button id="pwb" class="btn ${c ? 'pink' : ''}" ${fl ? 'style="background:var(--flow);box-shadow:0 6px 0 var(--flow-d)"' : ''} onclick="pay()">לקנות ב־${PLANS[best].p} ₪</button>
    <button class="btn ghost" onclick="${typeof R !== 'undefined' && R ? 'closeModal();roomRender()' : sp ? 'closeModal()' : fl ? 'go(home)' : 'go(menu)'}">אולי אחר כך</button>
    <p class="demo">אב טיפוס: זה מסך לדוגמה, אין חיוב אמיתי.</p>
    <p class="lg-agree">בתשלום אתם מסכימים ל<button onclick="legalSheet('terms')">תנאי השימוש</button> ול<button onclick="legalSheet('privacy')">מדיניות הפרטיות</button></p>
  </div>`;
  m.hidden = false;
}
function pickPlan(k) {
  G._plan = k;
  document.querySelectorAll('.plan').forEach(b => b.classList.toggle('on', b.dataset.k === k));
  $('#pwb').textContent = `לקנות ב־${PLANS[k].p} ₪`;
}
function closeModal() { const m = $('#modal'); m.hidden = true; m.innerHTML = ''; m.classList.remove('lgm'); m.onclick = null; }
function pay() {
  const k = G._plan || 'life', o = own();
  if (k === 'month') o.month = Math.max(o.month || 0, Date.now()) + 30 * 864e5; else o[k] = 1;
  LS.set('own', o);
  closeModal(); fxWin();
  toast(k === 'month' ? 'נפתח לחודש! תהנו' : 'נפתח לתמיד! תהנו');
  const c = G._after; G._after = null; if (c) c();
}
function resetDemo() {
  try { Object.keys(localStorage).filter(k => /^ye_(free_|open_|own$|trial0$)/.test(k)).forEach(k => localStorage.removeItem(k)); } catch (e) {}
  toast('הניסיון והרכישות אופסו'); home();
}

/* ---------- שער ---------- */
const heroArt = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" aria-hidden="true"><defs><mask id="tdf3"><rect width="200" height="200" fill="#fff"/><g transform="rotate(16 128 74)"><rect x="94.0" y="40.0" width="68" height="68" rx="16.8" fill="#000" /></g></mask><mask id="tpf3"><rect width="200" height="200" fill="#fff"/><g transform="rotate(-14 78 108)"><circle cx="59.1" cy="89.1" r="6.3" fill="#000"/><circle cx="96.9" cy="89.1" r="6.3" fill="#000"/><circle cx="78.0" cy="108.0" r="6.3" fill="#000"/><circle cx="59.1" cy="126.9" r="6.3" fill="#000"/><circle cx="96.9" cy="126.9" r="6.3" fill="#000"/></g><g transform="rotate(16 128 74)"><circle cx="112.9" cy="58.9" r="5.0" fill="#000"/><circle cx="128.0" cy="74.0" r="5.0" fill="#000"/><circle cx="143.1" cy="89.1" r="5.0" fill="#000"/></g></mask></defs><g mask="url(#tpf3)"><g mask="url(#tdf3)"><g transform="rotate(-14 78 108)"><rect x="43.0" y="73.0" width="70" height="70" rx="15.4" fill="#fff" /></g></g><g transform="rotate(16 128 74)"><rect x="100.0" y="46.0" width="56" height="56" rx="12.32" fill="#fff" /></g></g><path d="M166 139 Q168.86 147.14 177 150 Q168.86 152.86 166 161 Q163.14 152.86 155 150 Q163.14 147.14 166 139Z" fill="#FFC94A"/><path d="M36 31 Q38.34 37.66 45 40 Q38.34 42.34 36 49 Q33.66 42.34 27 40 Q33.66 37.66 36 31Z" fill="#FFC94A"/></svg>`;

/* אמנות לכרטיסי המסלולים בשער, כל אחד בסגנון של העיצוב שלו */
const hmArt = k => ({
  c: `<svg viewBox="0 0 120 100" aria-hidden="true"><ellipse cx="60" cy="92" rx="44" ry="6" fill="#000" opacity=".35"/>
    <rect x="34" y="44" width="16" height="46" rx="3" fill="#fff3e2"/><rect x="58" y="34" width="16" height="56" rx="3" fill="#fff3e2"/><rect x="82" y="52" width="14" height="38" rx="3" fill="#fff3e2"/>
    <path d="M42 46v-5M66 36v-5M89 54v-5" stroke="#3a2418" stroke-width="1.6" stroke-linecap="round"/>
    ${CP_FLAME(42, 40, 1.05)}${CP_FLAME(66, 30, 1.2)}${CP_FLAME(89, 48, .95)}
    <path d="${CP_HEART}" transform="translate(18 30) scale(.55) rotate(-14)" fill="#ff6f91"/><path d="${CP_HEART}" transform="translate(104 22) scale(.42) rotate(12)" fill="#f5c06a"/></svg>`,
  g: `<svg viewBox="0 0 120 100" aria-hidden="true">
    <g fill="none" stroke-linecap="round" stroke-width="2.4"><path d="M24 74a40 40 0 0 1 8-48" stroke="#ff4fd8" opacity=".8"/><path d="M96 26a40 40 0 0 1-8 48" stroke="#39e07a" opacity=".8"/></g>
    <g transform="rotate(-38 60 52)"><rect x="52" y="30" width="16" height="44" rx="7" fill="#39e07a"/><rect x="55.5" y="16" width="9" height="18" rx="3" fill="#39e07a"/><rect x="54.5" y="12" width="11" height="6" rx="2" fill="#ffc94a"/><rect x="56" y="40" width="8" height="20" rx="3" fill="#fff" opacity=".35"/></g>
    <circle cx="20" cy="22" r="3" fill="#ffc94a"/><circle cx="102" cy="80" r="3" fill="#ff4fd8"/><rect x="96" y="14" width="6" height="6" rx="1.5" transform="rotate(20 99 17)" fill="#4d8dff"/><rect x="14" y="78" width="6" height="6" rx="1.5" transform="rotate(-18 17 81)" fill="#ffc94a"/>
    <path d="M100 44l2 5 5 1-4 3 1 5-4-3-4 3 1-5-4-3 5-1z" fill="#ffc94a"/></svg>`,
  f: `<svg viewBox="0 0 120 100" aria-hidden="true"><defs><linearGradient id="hmSun" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#ffd36e"/><stop offset="1" stop-color="#ff6f61"/></linearGradient><clipPath id="hmSea"><rect width="120" height="62"/></clipPath></defs>
    <circle cx="60" cy="62" r="30" fill="url(#hmSun)" clip-path="url(#hmSea)"/>
    <g fill="none" stroke-linecap="round"><path class="fl-wv" d="M6 66q9-7 18 0t18 0 18 0 18 0 18 0 18 0" stroke="#7ff2e1" stroke-width="3.4"/><path class="fl-wv w2" d="M14 78q8-6 16 0t16 0 16 0 16 0 16 0 16 0" stroke="#2fc4ae" stroke-width="3"/><path class="fl-wv" d="M26 89q7-5 14 0t14 0 14 0 14 0 14 0" stroke="#138f80" stroke-width="2.6"/></g>
    <g transform="translate(16 20) rotate(-10)"><circle r="12" fill="#12a594"/><path d="M-5 3V-2M-2 3h5.5a1.4 1.4 0 0 0 1.4-1.1l.9-4.3A1.4 1.4 0 0 0 4.4-4H1.6l.4-2.3a1 1 0 0 0-1.9-.7L-2-2z" fill="#fff" stroke="#fff" stroke-width=".6" stroke-linejoin="round"/></g>
    <g transform="translate(104 22) rotate(12)"><circle r="12" fill="#ff6f61"/><g transform="rotate(180)"><path d="M-5 3V-2M-2 3h5.5a1.4 1.4 0 0 0 1.4-1.1l.9-4.3A1.4 1.4 0 0 0 4.4-4H1.6l.4-2.3a1 1 0 0 0-1.9-.7L-2-2z" fill="#fff" stroke="#fff" stroke-width=".6" stroke-linejoin="round"/></g></g></svg>`,
  r: `<svg viewBox="0 0 120 100" aria-hidden="true"><rect x="22" y="18" width="40" height="70" rx="9" fill="#1a1640" stroke="#fff" stroke-width="3"/><rect x="29" y="30" width="26" height="26" rx="3" fill="#fff"/>
    <g fill="#1a1640"><rect x="32" y="33" width="7" height="7" rx="1"/><rect x="45" y="33" width="7" height="7" rx="1"/><rect x="32" y="46" width="7" height="7" rx="1"/><rect x="44" y="45" width="3" height="3"/><rect x="49" y="49" width="3" height="3"/><rect x="44" y="50" width="3" height="3"/></g>
    <rect x="36" y="64" width="12" height="3" rx="1.5" fill="#fff" opacity=".6"/>
    <rect x="72" y="36" width="26" height="46" rx="6" fill="#ffc94a"/><rect x="88" y="26" width="20" height="36" rx="5" fill="#ff6f91"/>
    <g stroke="#ffc94a" stroke-width="2.4" stroke-linecap="round" fill="none" class="cp-tw"><path d="M66 40q4 4 0 8"/><path d="M70 36q7 8 0 16"/></g></svg>`
})[k];
const LOGO_ICON = `<svg viewBox="0 0 200 200" aria-hidden="true">${heroArt.replace(/^<svg[^>]*>|<\/svg>$/g, '')}</svg>`;

function home() {
  S.mode = null;
  const tile = (k, fn, title, sub, tags) => `<button class="mode hm-${k}" onclick="go(${fn})"><span class="hm-art">${k === 's' ? SP_MASK : hmArt(k)}</span><span class="hm-tx"><b>${title}</b><small>${sub}</small><span class="hm-tags">${tags.map(t => `<i>${t}</i>`).join('')}</span></span><span class="go">‹</span></button>`;
  render(`<section class="hm-hero"><div class="hm-sky" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>
    <div class="hm-logo">${LOGO_ICON}</div>
    <h1>יאללה ערב</h1>
    <p>משחקי חברה בעברית לזוגות ולחבר׳ה.<br>טלפון אחד שעובר מיד ליד, או כל אחד מהטלפון שלו.</p>
  </section>
  <h2 class="hm-h">מה משחקים הערב?</h2>
  <div class="choose">
    ${tile('c', 'couplesSetup', 'זוגות', 'ערב לאור נרות: 6 משחקים לדייט בבית או בחוץ', ['2 משתתפים', '6 משחקים'])}
    ${tile('g', 'groupsSetup', 'קבוצות', 'אמת או חובה, מי אני, טריוויה, המרגל ועוד', ['3 עד 15', '9 משחקים'])}
    ${tile('f', 'flowSetup', 'זורמת או לא זורמת?', '"הוא מושלם, אבל..." כל אחד מחליט אם הוא זורם', ['2 עד 15', '360 קלפים'])}
    ${tile('s', 'spicyGate', 'זוגות 18+', 'אחרי חצות: שני משחקים, חפיסה נועזת ולוח סולמות ופיתויים', ['18+ בלבד', '2 משחקים'])}
  </div>
  <button class="hm-room" onclick="go(roomHostSetup)"><span class="hm-art">${hmArt('r')}</span><span><em>חדש</em><b>כל אחד מהטלפון שלו</b><small>פותחים חדר, החברים סורקים ברקוד ומשחקים ביחד. בכל המשחקים.</small></span></button>
  <button class="join-link" onclick="go(()=>roomJoinScreen(''))">קיבלתם קוד חדר מחברים? <b>להצטרפות</b></button>
  <h2 class="hm-h">איך זה עובד</h2>
  <ol class="how hm-how">
    <li><i>1</i><b>בוחרים מסלול</b><span>ומכניסים את השמות</span></li>
    <li><i>2</i><b>שבוע ניסיון חינם</b><span>כל המשחקים, בלי הרשמה</span></li>
    <li><i>3</i><b>אוהבים?</b><span>מארגן אחד פותח את כל הערב</span></li>
  </ol>
  <p class="foot lg-foot"><button onclick="legalSheet('terms')">תנאי שימוש</button> · <button onclick="legalSheet('privacy')">מדיניות פרטיות</button></p>
`);
}

/* ---------- הרשמה ---------- */
function couplesSetup() {
  S.mode = 'couples'; CPID = 0;
  const [a, b] = S.couple;
  render(`${barHome('זוגות')}
  <p class="note">איך קוראים לכם? ומי גבר ומי אישה, כדי שכל קלף יפנה אליכם בלשון הנכונה.</p>
  <h2 class="sec">שם ראשון</h2><input id="n1" class="inp" value="${esc(a)}" placeholder="למשל: נועה" maxlength="16" autocomplete="off">${gSel(0)}
  <h2 class="sec">שם שני</h2><input id="n2" class="inp" value="${esc(b)}" placeholder="למשל: איתי" maxlength="16" autocomplete="off">${gSel(1)}
  <button class="btn pink" onclick="saveCouple()">יאללה, למשחקים</button>`);
}
function barHome(t) { return `<header class="bar"><button class="icon" onclick="go(home)" aria-label="חזרה">→</button><h1>${t}</h1></header>`; }
function saveCouple() {
  const a = $('#n1').value.trim(), b = $('#n2').value.trim();
  if (!a) return shake($('#n1')); if (!b) return shake($('#n2'));
  if (a === b) { toast('צריך שני שמות שונים'); return shake($('#n2')); }
  if (!gOk()) return;
  S.couple = [a, b]; LS.set('couple', S.couple); go(menu);
}

function groupsSetup() {
  S.mode = 'groups';
  const n = S.players.length;
  render(`${barHome('קבוצות')}
  <p class="note">מכניסים את כל המשתתפים, 3 עד 15. כולם משחקים ביחד, בלי קבוצה נגד קבוצה.</p>
  <form class="row" onsubmit="addPlayer(event)"><input id="pn" class="inp" placeholder="שם משתתף" maxlength="16" autocomplete="off" ${n >= 15 ? 'disabled' : ''}><button class="icon" style="width:56px;height:56px;background:var(--gold);color:#2a1a00;font-size:28px" aria-label="הוספה">+</button></form>
  <div class="chips">${S.players.map((p, i) => `<span class="chip">${esc(p)}<button onclick="delPlayer(${i})" aria-label="הסרת ${esc(p)}">×</button></span>`).join('') || '<span class="note">עוד אין משתתפים</span>'}</div>
  <p class="note">${n}/15 משתתפים${n < 3 ? ` · צריך עוד ${3 - n}` : ''}</p>
  <button class="btn gold" ${n < 3 ? 'disabled' : ''} onclick="startGroups()">יאללה, למשחקים</button>`);
  const i = $('#pn'); if (i && !('ontouchstart' in window)) i.focus();
}
function addPlayer(e) {
  e.preventDefault();
  const v = $('#pn').value.trim();
  if (!v) return shake($('#pn'));
  if (S.players.includes(v)) { toast('השם הזה כבר ברשימה'); return shake($('#pn')); }
  if (S.players.length >= 15) return;
  S.players.push(v); LS.set('players', S.players); groupsSetup();
  const i = $('#pn'); if (i) i.focus();
}
function delPlayer(i) { S.players.splice(i, 1); LS.set('players', S.players); groupsSetup(); }
function startGroups() { go(menu); }

/* ---------- תפריט ---------- */
const GAMES = {
  couples: [
    { id: 'wheel', n: 'גלגל הלב', d: 'מסובבים בתורות: משימות נועזות ומילים חמות', f: wheel },
    { id: 'knowme', n: 'כמה את/ה מכיר/ה אותי', d: 'אחד עונה בסתר, השני מנחש. מי מכיר יותר?', f: knowMe },
    { id: 'deep', n: 'שאלות עומק', d: 'שלוש רמות, מקליל ועד הכי עמוק', f: deep },
    { id: 'ctod', n: 'אמת או חובה זוגי', d: 'רומנטי, מצחיק וקצת מביך', f: cTod },
    { id: 'cwyr', n: 'מה הייתם מעדיפים', d: 'בוחרים בסתר ומגלים כמה אתם מתואמים', f: cWyr },
    { id: 'mem', n: 'הזיכרון שלנו', d: 'מי זוכר יותר את הרגעים שלכם?', f: cMem }
  ],
  groups: [
    { id: 'gtod', n: 'אמת או חובה', d: 'מסובבים בקבוק שבוחר באקראי מי בתור', f: gTod },
    { id: 'whisper', n: 'לחישות', d: '📱 רק בחדר, כל אחד מהטלפון שלו: לחישה סודית ודו־קרב', f: lwSolo },
    { id: 'whoami', n: 'מי אני?', d: 'טלפון על המצח, כולם מתארים, 60 שניות', f: () => wordGame('whoami') },
    { id: 'trivia', n: 'טריוויה ישראלית', d: 'ביחד או בשתי קבוצות, מאות שאלות', f: trivia },
    { id: 'likely', n: 'מי הכי סביר ש...', d: 'כל אחד מצביע בסוד, ומי שנבחר הכי הרבה זוכה', f: likely },
    { id: 'spy', n: 'המרגל', d: 'לכולם אותו מקום, חוץ ממרגל אחד', f: spy },
    { id: 'taspir', n: 'שואו טיים', d: 'מסבירים מילים נגד השעון ומגיעים ביחד ליעד', f: taspir },
    { id: 'tt', n: 'אמת ושקר', d: 'שני קלפים, סיפור אחד אמיתי ואחד בלוף. מי יעבוד על כולם?', f: twoTruths },
    { id: 'charades', n: 'פנטומימה', d: 'בלי מילים, רק תנועות, 60 שניות', f: () => wordGame('charades') }
  ]
};

/* סמל לכל משחק קבוצתי בתפריט, בצבע של העיצוב שלו */
const GM_IC = {
  gtod: '<path d="M10.2 2h3.6v3.2l1.2 2.3V20a2 2 0 0 1-2 2h-2a2 2 0 0 1-2-2V7.5l1.2-2.3z" transform="rotate(-35 12 12)"/>',
  whisper: '<path d="M4 4h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-8l-5 4v-4H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z"/><path d="M9 10.5h6" stroke="#1a1035" stroke-width="2" stroke-linecap="round"/>',
  whoami: '<circle cx="12" cy="8" r="5.2"/><path d="M2.8 22c0-5 4.1-8 9.2-8s9.2 3 9.2 8z"/><text x="12" y="10.9" text-anchor="middle" font-size="8" font-weight="900" fill="#1a1035">?</text>',
  trivia: '<path d="M5 17.5a7 7 0 0 1 14 0z"/><rect x="3" y="18.5" width="18" height="3.5" rx="1.2"/><path d="M12 2v3M5.6 4.6l1.8 2.2M18.4 4.6l-1.8 2.2" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  likely: '<path d="M7 3h10v5a5 5 0 0 1-10 0zM10.5 13.5h3v3.5h-3zM7.5 18h9v3h-9z"/><path d="M7 5H4v1.5A3.5 3.5 0 0 0 7.5 10M17 5h3v1.5A3.5 3.5 0 0 1 16.5 10" fill="none" stroke="currentColor" stroke-width="1.8"/>',
  spy: '<path d="M3 11.5c3 1.2 15 1.2 18 0l-2.5-1.2-1.6-5c-.6-1.8-2.5-1.6-4.9-.5-2.4-1.1-4.3-1.3-4.9.5l-1.6 5z"/><circle cx="8" cy="17" r="3.3" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="16" cy="17" r="3.3" fill="none" stroke="currentColor" stroke-width="2"/><path d="M11.3 16.6h1.4" stroke="currentColor" stroke-width="2"/>',
  taspir: '<rect x="8.5" y="2" width="7" height="12" rx="3.5"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8 21.5h8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  tt: '<rect x="2.5" y="5" width="11" height="15.5" rx="2" transform="rotate(-12 8 12.7)"/><rect x="10.5" y="3.5" width="11" height="15.5" rx="2" transform="rotate(10 16 11)" fill="none" stroke="currentColor" stroke-width="2"/>',
  charades: '<path d="M3 10h18v10a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 20z"/><path d="M3 8.5L19.6 4l.8 3L3.8 11.4z"/><path d="M7 5l2.6 3.8M11.5 3.8l2.6 3.8M16 2.6l2.6 3.8" stroke="#1a1035" stroke-width="1.4"/>'
};
function menu() {
  CPID = 0;
  if (!S.mode) return home();
  if (S.mode === 'spicy') return spDeck();
  if (S.mode === 'flow') return home();
  const c = S.mode === 'couples';
  render(`<header class="bar"><button class="icon" onclick="go(${c ? 'couplesSetup' : 'groupsSetup'})" aria-label="עריכת שמות">→</button><h1>${c ? esc(S.couple[0]) + ' ו' + esc(S.couple[1]) : 'בוחרים משחק'}</h1><span class="pill ${ownMain() ? 'open' : ''}">${pillTxt()}</span></header>
  ${c ? CP_HERO + (typeof dcBanner === 'function' ? dcBanner() : '') : `<div class="together"><span class="gm-av">${S.players.slice(0, 5).map(p => `<i>${esc(p.slice(0, 1))}</i>`).join('')}${S.players.length > 5 ? `<i>+${S.players.length - 5}</i>` : ''}</span><span><b>${S.players.length} משחקים ביחד</b>${S.players.map(esc).join(' · ')}</span></div><h2 class="hm-h">בוחרים משחק</h2>`}
  <div class="games ${c ? 'c-mode' : 'g-mode'}">${GAMES[S.mode].map((g, i) => `<button class="game" data-g="${g.id}" onclick="startGame('${g.id}')"><span class="n">${c || !GM_IC[g.id] ? i + 1 : `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${GM_IC[g.id]}</svg>`}</span><span><b>${g.n}</b><small>${g.d}</small></span></button>`).join('')}</div>
  ${ownMain() ? '' : `<button class="btn ${c ? 'pink' : 'gold'}" onclick="paywall(menu)">לפתוח את הכל לתמיד ב־${PLANS.life.p} ₪</button>`}`);
}
/* לחישות עובד רק בחדר: לכל אחד צריך טלפון משלו כדי שהשאלה תגיע רק אליו */
function lwSolo() {
  render(`${bar('לחישות')}<div class="card g lw-solo"><div class="lw-ear">🤫</div><div class="q">לחישות משחקים כל אחד מהטלפון שלו</div>
  <p>האפליקציה לוחשת שאלה לטלפון של מישהו אחד, הוא אומר שם בקול, ושניהם נכנסים לדו־קרב על חשיפת השאלה.</p>
  <p class="hint">פותחים חדר, החברים סורקים את הברקוד, ובוחרים "לחישות" ברשימת המשחקים.</p></div>
  <button class="btn gold" onclick="go(roomHostSetup)">📱 לפתוח חדר</button>`);
}
function startGame(id) { const g = GAMES[S.mode].find(x => x.id === id); G = {}; CPID = S.mode === 'couples' ? id : 0; go(g.f); }

/* ---------- רכיבים משותפים ---------- */
function coupleScores() { return `<div class="scores">${S.couple.map((n, i) => `<span class="sc">${esc(n)}<em>${G.score[i]}</em></span>`).join('')}</div>`; }
// ניקוד משותף לכל החבורה (בלי קבוצה נגד קבוצה)
function coopScores(target) { return `<div class="scores"><span class="sc coop">ביחד<em>${G.score}${target ? '/' + target : ''}</em></span><span class="sc">סיבוב<em>${G.round + 1}</em></span>${G.best ? `<span class="sc">שיא לסיבוב<em>${G.best}</em></span>` : ''}</div>`; }
function coopPick() { const [p, b] = fairNext(S.players, G.bag, G.cur); G.cur = p; G.bag = b; }
function playerBoard() {
  const top = Object.entries(G.pts).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 4);
  return top.length ? `<div class="scores">${top.map(([n, p], i) => `<span class="sc">${i === 0 ? '👑 ' : ''}${esc(n)}<em>${p}</em></span>`).join('')}</div>` : '';
}
function pass(name, title, cont) {
  G._pass = cont;
  render(`${bar(title)}<div class="card ${S.mode === 'couples' ? 'c' : S.mode === 'spicy' ? 's' : S.mode === 'flow' ? 'f' : 'g'}"><p class="hint">מעבירים את הטלפון ל־</p><div class="q huge">${esc(name)}</div><p class="hint">ורק ${esc(name)} מסתכל/ת על המסך</p></div>
  <button class="btn" ${S.mode === 'flow' ? 'style="background:var(--flow);box-shadow:0 6px 0 var(--flow-d)"' : ''} onclick="G._pass()">זה אני, להמשיך</button>`);
}

/* ================= זוגות ================= */
/* עיצוב "ערב לאור נרות" (body.cpx). לכל משחק צבע (data-cp) וסמל משלו, שנכנס אוטומטית לראש הקלף */
let CPID = 0;
const CP_FLAME = (x, y, s = 1) => `<g class="cp-fl" transform="translate(${x} ${y}) scale(${s})"><ellipse cx="0" cy="-2" rx="11" ry="13" fill="#ffb347" opacity=".22"/><path d="M0-14C4-8 6-4 6 0a6 6 0 0 1-12 0c0-4 2-8 6-14z" fill="#ffc861"/><path d="M0-7c2 3 3 5 3 7a3 3 0 0 1-6 0c0-2 1-4 3-7z" fill="#fff4d6"/></g>`;
const CP_HEART = 'M0 9C0-3-18-5-18 7c0 11 18 19 18 25 0-6 18-14 18-25C18-5 0-3 0 9z';
const CP_ART = {
  knowme: `<path d="${CP_HEART}" transform="translate(66 30) scale(1.75) rotate(-10)" fill="var(--ca)"/>
    <path d="${CP_HEART}" transform="translate(96 30) scale(1.75) rotate(10)" fill="none" stroke="var(--cgold)" stroke-width="2.2"/>
    <text x="81" y="73" text-anchor="middle" class="cp-svq">?</text>
    <path class="cp-tw" d="M28 22l2 5 5 1-4 3 1 5-4-3-4 3 1-5-4-3 5-1z" fill="var(--cgold)"/><path class="cp-tw t2" d="M136 64l1.5 3.5 3.5.5-2.6 2.4.7 3.6-3.1-1.8-3.1 1.8.7-3.6-2.6-2.4 3.5-.5z" fill="var(--cgold)"/>`,
  deep: `<defs><mask id="cpMoon"><rect width="160" height="110" fill="#fff"/><circle cx="94" cy="36" r="27" fill="#000"/></mask></defs>
    <circle cx="80" cy="44" r="30" fill="var(--ca)" mask="url(#cpMoon)"/>
    <path class="cp-tw" d="M118 18l2 5 5 1-4 3 1 5-4-3-4 3 1-5-4-3 5-1z" fill="var(--cgold)"/><circle class="cp-tw t2" cx="132" cy="44" r="2.4" fill="var(--cgold)"/><circle class="cp-tw" cx="38" cy="26" r="2" fill="var(--cgold)"/>
    <g fill="none" stroke="var(--ca)" stroke-width="2.4" stroke-linecap="round" opacity=".8"><path d="M30 88q12-8 25 0t25 0 25 0 25 0"/><path d="M44 99q9-6 18 0t18 0 18 0 18 0" opacity=".55"/></g>`,
  ctod: `<g transform="translate(62 22) rotate(-16)"><path d="M-15 0h30q0 27-15 31Q-15 27-15 0z" fill="rgba(255,255,255,.08)" stroke="var(--cgold)" stroke-width="2.2"/><path d="M-13.4 12h26.8q-2 15-13.4 18Q-11.4 27-13.4 12z" fill="var(--ca)"/><path d="M0 31v24M-11 56h22" stroke="var(--cgold)" stroke-width="2.4" stroke-linecap="round"/></g>
    <g transform="translate(98 22) rotate(16)"><path d="M-15 0h30q0 27-15 31Q-15 27-15 0z" fill="rgba(255,255,255,.08)" stroke="var(--cgold)" stroke-width="2.2"/><path d="M-13.4 12h26.8q-2 15-13.4 18Q-11.4 27-13.4 12z" fill="var(--ct2)"/><path d="M0 31v24M-11 56h22" stroke="var(--cgold)" stroke-width="2.4" stroke-linecap="round"/></g>
    <g class="cp-tw" stroke="var(--cgold)" stroke-width="2.2" stroke-linecap="round"><path d="M80 4v9M70 8l4 6M90 8l-4 6"/></g>`,
  cwyr: `<g transform="translate(60 52) rotate(-13)"><rect x="-22" y="-32" width="44" height="62" rx="7" fill="var(--ca)"/><text x="0" y="10" text-anchor="middle" class="cp-svl">א</text></g>
    <g transform="translate(100 52) rotate(13)"><rect x="-22" y="-32" width="44" height="62" rx="7" fill="#2a1a22" stroke="var(--cgold)" stroke-width="2.2"/><text x="0" y="10" text-anchor="middle" class="cp-svl g">ב</text></g>
    <circle cx="80" cy="86" r="15" fill="#9b1c31"/><circle cx="80" cy="86" r="11" fill="none" stroke="#d4485e" stroke-width="1.5"/><text x="80" y="91" text-anchor="middle" class="cp-svo">או</text>`,
  chal: `<g class="cp-hg"><path d="M58 10h44M58 96h44" stroke="var(--cgold)" stroke-width="5" stroke-linecap="round"/>
    <path d="M63 12q0 26 17 41Q63 68 63 94h34q0-26-17-41 17-15 17-41z" fill="rgba(255,255,255,.07)" stroke="var(--cgold)" stroke-width="2.2"/>
    <path d="M67 22h26q-2 14-13 24-11-10-13-24z" fill="var(--ca)"/><path d="M80 52v28" stroke="var(--ca)" stroke-width="2" stroke-dasharray="3 3" class="cp-sand"/><path d="M66 93q2-12 14-15 12 3 14 15z" fill="var(--ca)"/></g>
    <path class="cp-tw" d="M124 26l2 5 5 1-4 3 1 5-4-3-4 3 1-5-4-3 5-1z" fill="var(--cgold)"/><path class="cp-tw t2" d="M34 70l1.5 3.5 3.5.5-2.6 2.4.7 3.6-3.1-1.8-3.1 1.8.7-3.6-2.6-2.4 3.5-.5z" fill="var(--cgold)"/>`,
  mem: `<g transform="translate(96 52) rotate(10)"><rect x="-30" y="-36" width="60" height="70" rx="3" fill="#e9dcc6"/><rect x="-25" y="-31" width="50" height="46" fill="#5a3b2e"/></g>
    <g transform="translate(70 54) rotate(-7)"><rect x="-32" y="-38" width="64" height="74" rx="3" fill="#fff8ec"/><rect x="-27" y="-33" width="54" height="48" fill="#3a2230"/>
    <circle cx="13" cy="-22" r="6" fill="var(--cgold)" opacity=".9"/><path d="${CP_HEART}" transform="translate(0 -14) scale(.62)" fill="var(--ca)"/><path d="M-27 8q14-9 27-2t27-3v12h-54z" fill="#2a1520"/><path d="M-14 26h28" stroke="#c9b79c" stroke-width="2" stroke-linecap="round"/></g>`
};
const cpArt = id => `<div class="cp-art" aria-hidden="true"><svg viewBox="0 0 160 110">${CP_ART[id]}</svg></div>`;
const CP_HERO = `<div class="cp-hero" aria-hidden="true"><svg viewBox="0 0 300 96">
  <ellipse cx="150" cy="92" rx="120" ry="6" fill="#000" opacity=".35"/>
  <rect x="98" y="38" width="22" height="54" rx="4" fill="#f3e6d0"/><rect x="98" y="38" width="22" height="7" rx="3.5" fill="#fff8ec"/>
  <rect x="139" y="24" width="22" height="68" rx="4" fill="#f3e6d0"/><rect x="139" y="24" width="22" height="7" rx="3.5" fill="#fff8ec"/>
  <rect x="180" y="46" width="22" height="46" rx="4" fill="#f3e6d0"/><rect x="180" y="46" width="22" height="7" rx="3.5" fill="#fff8ec"/>
  <path d="M109 38v-5M150 24v-5M191 46v-5" stroke="#2a1a14" stroke-width="1.6"/>
  ${CP_FLAME(109, 30)}${CP_FLAME(150, 16, 1.15)}${CP_FLAME(191, 38)}
  <path d="${CP_HEART}" transform="translate(60 54) scale(.5) rotate(-14)" fill="#ff6f91" opacity=".8"/><path d="${CP_HEART}" transform="translate(240 40) scale(.4) rotate(12)" fill="#f5c06a" opacity=".7"/></svg>
  <p>מדליקים נר, בוחרים משחק</p></div>`;


/* כמה את/ה מכיר/ה אותי */
function knowMe() { G = { turn: 0, score: [0, 0], rounds: 0 }; kmNext(); }
function kmNext() { gate('knowme', 'card', () => { G.q = draw('km', C.knowMe); kmAnswer(); }); }
function kmAnswer() {
  const s = S.couple[G.turn], g = S.couple[1 - G.turn];
  render(`${bar('כמה את/ה מכיר/ה אותי')}${coupleScores()}
  <div class="card c"><span class="who">${esc(s)} עונה בסתר</span><p class="hint">${esc(g)}, לא להציץ!</p>
  <div class="q">${esc(G.q)}</div><input id="in" class="inp" placeholder="התשובה שלך" autocomplete="off" maxlength="40"></div>
  <button class="btn pink" onclick="kmSave()">שמרתי, להעביר ל${esc(g)}</button>${G.rounds >= 2 ? `<button class="btn ghost" onclick="kmEnd()">🏁 לסיים ולהכתיר</button>` : ''}`);
}
function kmSave() {
  const v = $('#in').value.trim(); if (!v) return shake($('#in'));
  G.ans = v; const s = S.couple[G.turn], g = S.couple[1 - G.turn];
  render(`${bar('כמה את/ה מכיר/ה אותי')}${coupleScores()}
  <div class="card c"><span class="who">${esc(g)} ${gi(1 - G.turn, 'מנחש', 'מנחשת')}</span><p class="hint">מה ${esc(s)} ${gi(G.turn, 'ענה', 'ענתה')}?</p>
  <div class="q">${esc(G.q)}</div><input id="in" class="inp" placeholder="הניחוש שלך" autocomplete="off" maxlength="40"></div>
  <button class="btn pink" onclick="kmReveal()">לחשוף</button>`);
}
function kmReveal() {
  const v = $('#in').value.trim(); if (!v) return shake($('#in'));
  const s = S.couple[G.turn], g = S.couple[1 - G.turn];
  render(`${bar('כמה את/ה מכיר/ה אותי')}${coupleScores()}
  <div class="card c"><div class="q">${esc(G.q)}</div>
  <div class="reveal"><div><small>${esc(s)} ${gi(G.turn, 'ענה', 'ענתה')}</small><b>${esc(G.ans)}</b></div><div><small>${esc(g)} ${gi(1 - G.turn, 'ניחש', 'ניחשה')}</small><b>${esc(v)}</b></div></div>
  <p class="hint" style="margin-top:14px">${esc(s)}, זה נחשב?</p></div>
  <div class="two"><button class="btn ok" onclick="kmScore(1)">בול! נקודה</button><button class="btn ghost" onclick="kmScore(0)">פספוס</button></div>`);
}
function kmScore(ok) { G.rounds = (G.rounds || 0) + 1; if (ok) { G.score[1 - G.turn]++; fxOk(); } else SFX.boing(); G.turn = 1 - G.turn; kmNext(); }

/* שאלות עומק */
const LV = ['קליל', 'מעמיק', 'הכי עמוק'];
function deep() { G = { lvl: 0, turn: 0 }; dpNext(); }
function dpLevel(l) { G.lvl = l; dpNext(); }
function dpNext() {
  gate('deep', 'card', () => {
    G.q = draw('deep' + G.lvl, C.deep[G.lvl]);
    render(`${bar('שאלות עומק')}<div class="tabs" role="tablist">${LV.map((n, i) => `<button role="tab" class="${i === G.lvl ? 'on' : ''}" onclick="dpLevel(${i})">${n}</button>`).join('')}</div>
    <div class="card c"><span class="who">${esc(S.couple[G.turn])} עונה</span><div class="q">${esc(gc(G.q, G.turn))}</div><p class="hint">אחרי התשובה, גם השני יכול להגיב</p></div>
    <button class="btn pink" onclick="G.turn=1-G.turn;dpNext()">השאלה הבאה</button>`);
  });
}

/* אמת או חובה זוגי */
function cTod() { G = { turn: 0, score: [0, 0] }; ctChoose(); }
function ctChoose() {
  render(`${bar('אמת או חובה זוגי')}${coupleScores()}
  <div class="card c"><span class="who">התור של ${esc(S.couple[G.turn])}</span><div class="q">אמת או חובה?</div><p class="hint">ביצעת? נקודה. ויתרת? התור עובר.</p></div>
  <div class="two ct-two"><button class="btn ct-bt" onclick="ctCard('t')"><b>אמת</b><small>עונים בכנות</small></button><button class="btn pink ct-bd" onclick="ctCard('d')"><b>חובה</b><small>עושים, בלי תירוצים</small></button></div>`);
}
function ctCard(t) {
  gate('ctod', 'card', () => {
    const q = draw('ct' + t, t === 't' ? C.cTruth : C.cDare);
    render(`${bar('אמת או חובה זוגי')}${coupleScores()}
    <div class="card c"><span class="tag ${t}">${t === 't' ? 'אמת' : 'חובה'}</span><p class="hint">${roleLine(t, esc(S.couple[G.turn]), esc(S.couple[1 - G.turn]), S.cg[G.turn], S.cg[1 - G.turn])}</p><div class="q">${esc(gc(q, G.turn))}</div></div>
    <div class="two"><button class="btn ok" onclick="ctDone(1)">בוצע</button><button class="btn ghost" onclick="ctDone(0)">ויתור</button></div>`);
  });
}
function ctDone(ok) { if (ok) { G.score[G.turn]++; fxOk(); } else SFX.slideDown(); G.turn = 1 - G.turn; ctChoose(); }

/* מה הייתם מעדיפים */
function cWyr() { G = { match: 0, total: 0 }; cwNext(); }
function cwNext() { gate('cwyr', 'card', () => { G.q = draw('cwyr', C.cWyr).split('|'); G.pick = []; cwPick(0); }); }
function cwPick(i) {
  render(`${bar('מה הייתם מעדיפים')}<div class="scores"><span class="sc">התאמות<em>${G.match}/${G.total}</em></span></div>
  <div class="card c"><span class="who">${esc(S.couple[i])} ${gi(i, 'בוחר', 'בוחרת')} בסתר</span><div class="q">מה עדיף?</div>
  <div class="choices"><button class="choice" onclick="cwChoose(${i},0)">${esc(gc(G.q[0], i))}</button><span class="or">או</span><button class="choice" onclick="cwChoose(${i},1)">${esc(gc(G.q[1], i))}</button></div></div>`);
}
function cwChoose(i, c) {
  G.pick[i] = c;
  if (i === 0) return pass(S.couple[1], 'מה הייתם מעדיפים', () => cwPick(1));
  G.total++; const m = G.pick[0] === G.pick[1]; if (m) { G.match++; fxOk(); fxConfetti(40); } else SFX.cuckoo();
  render(`${bar('מה הייתם מעדיפים')}<div class="scores"><span class="sc">התאמות<em>${G.match}/${G.total}</em></span></div>
  <div class="card c"><div class="q">${m ? 'מתואמים!' : 'דעות שונות'}</div>
  <div class="reveal">${S.couple.map((n, k) => `<div><small>${esc(n)}</small><b>${esc(gc(G.q[G.pick[k]], k))}</b></div>`).join('')}</div>
  <p class="hint" style="margin-top:12px">${m ? 'אתם על אותו גל.' : 'כל אחד מסביר בחצי דקה למה הוא צודק.'}</p></div>
  <button class="btn pink" onclick="cwNext()">השאלה הבאה</button>`);
}

/* הזיכרון שלנו */
function cMem() { G = { score: [0, 0] }; mmNext(); }
function mmNext() {
  gate('mem', 'card', () => {
    G.q = draw('mem', C.cMemory);
    render(`${bar('הזיכרון שלנו')}${coupleScores()}
    <div class="card c"><span class="who">עונים ביחד בקול</span><div class="q">${esc(gx(G.q))}</div><p class="hint">כל אחד אומר את התשובה שלו. מי צדק?</p></div>
    <div class="two"><button class="btn pink" onclick="mmScore(0)">${esc(S.couple[0])}</button><button class="btn pink" onclick="mmScore(1)">${esc(S.couple[1])}</button></div>
    <div class="two"><button class="btn ok" onclick="mmScore(2)">שנינו</button><button class="btn ghost" onclick="mmScore(-1)">אף אחד</button></div>`);
  });
}
function mmScore(w) { if (w === 2) { G.score[0]++; G.score[1]++; } else if (w >= 0) G.score[w]++; if (w >= 0) fxOk(); else SFX.boing(); mmNext(); }

/* גלגל הלב: כל אחד בתורו מסובב, הגלגל בוחר סוג משימה (כל הסוגים יוצאים לפני שסוג חוזר, אף פעם לא פעמיים ברצף) */
const WH_MS = 5600;
const WH = () => window.WHEEL_CATS || [];
const WH_EASE = [.14, .78, .06, 1];
// נקודות על עקומת ההאטה, כדי שהתקתוקים יתאימו בדיוק למעבר בין הפלחים
const WH_CURVE = (() => { const [a, b, c, d] = WH_EASE, o = []; for (let i = 0; i <= 600; i++) { const t = i / 600, u = 1 - t; o.push([3 * u * u * t * a + 3 * u * t * t * c + t * t * t, 3 * u * u * t * b + 3 * u * t * t * d + t * t * t]); } return o; })();
function whRot(from, idx, n) { const st = 360 / n; return Math.ceil(from / 360) * 360 + 360 * 6 + (360 - idx * st) % 360 + (Math.random() - .5) * st * .6; }
function whTicks(from, to, el, n = WH().length) {
  const st = 360 / n; let last = Math.floor((from + st / 2) / st), prev = -99;
  for (const [x, y] of WH_CURVE) {
    const k = Math.floor((from + (to - from) * y + st / 2) / st);
    if (k !== last) { last = k; const t = x * WH_MS - el; if (t > 0 && t - prev > 38) { prev = t; setTimeout(() => { beep(1500, .018); buzz(6); whFlick(); }, t); } }
  }
  const end = WH_MS - el; if (end > 0) setTimeout(() => { [660, 880, 1100, 1320].forEach((f, i) => setTimeout(() => beep(f, i === 3 ? .3 : .09), i * 90)); buzz([40, 60, 80]); }, end);
}
// החץ קופץ בכל מעבר פלח
function whFlick() { const p = document.querySelector('.wh-ptr'); if (!p) return; p.classList.remove('flick'); void p.offsetWidth; p.classList.add('flick'); }
// לבבות וניצוצות שמתפוצצים מהגלגל ברגע הנחיתה
const WH_BURST = Array.from({ length: 18 }, (_, i) => `<i style="--a:${i * 20 + (i % 2) * 8}deg;--r:${(i % 3) * 18 + 54}%;--z:${(i % 4) * .18 + .7}">${['💖', '✨', '💗', '💋', '✨', '💕'][i % 6]}</i>`).join('');
let WH_SVG = '';
function whSvg() {
  if (WH_SVG) return WH_SVG;
  const cs = WH(), n = cs.length, st = 360 / n, P = (a, r) => `${(r * Math.sin(a * Math.PI / 180)).toFixed(2)} ${(-r * Math.cos(a * Math.PI / 180)).toFixed(2)}`;
  const sl = cs.map((c, i) => { const a0 = i * st - st / 2, a1 = a0 + st;
    return `<path d="M0 0L${P(a0, 100)}A100 100 0 0 1 ${P(a1, 100)}Z" fill="${c.col}"/>`; }).join('');
  const lb = cs.map((c, i) => `<g transform="rotate(${i * st})" fill="${c.ink || '#fff'}"><text y="-74" class="wh-ic">${c.ic}</text>${c.l.map((w, j) => `<text y="${(c.l.length === 1 ? -50 : -55) + j * 12}" class="wh-l">${w}</text>`).join('')}</g>`).join('');
  const sep = cs.map((_, i) => `<path d="M0 0L${P(i * st - st / 2, 100)}"/>`).join('');
  const bulbs = Array.from({ length: 20 }, (_, i) => `<circle class="wh-b ${i % 2 ? 't2' : ''}" cx="${(104 * Math.sin(i * 18 * Math.PI / 180)).toFixed(2)}" cy="${(-104 * Math.cos(i * 18 * Math.PI / 180)).toFixed(2)}" r="2.4"/>`).join('');
  return WH_SVG = `<svg viewBox="-112 -112 224 224" aria-hidden="true"><defs><radialGradient id="whSh" r=".5"><stop offset=".25" stop-color="#fff" stop-opacity=".22"/><stop offset=".7" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".35"/></radialGradient></defs>
  <circle r="109" fill="#2a1219"/>${sl}<circle r="100" fill="url(#whSh)"/><g stroke="#f5c06a" stroke-width="1.3" opacity=".75">${sep}</g>${lb}
  <circle r="104" fill="none" stroke="#f5c06a" stroke-width="5.5"/><g fill="#fff4d6">${bulbs}</g></svg>`;
}
const WH_HEART = 'M0 9C0-3-18-5-18 7c0 11 18 19 18 25 0-6 18-14 18-25C18-5 0-3 0 9z';
/* o: {from, to, el, spun, on} */
function whWheel(o) {
  const left = Math.max(0, WH_MS - o.el), go = o.spun && left > 0, st = 360 / (o.n || WH().length), h = st / 2 * Math.PI / 180;
  return `<div class="wh ${o.spun ? (left > 0 ? 'spun' : 'done') : ''}" style="--d:${o.spun ? left : 0}ms">
  <div class="wh-disc ${go ? 'go' : ''}" style="--from:${o.from}deg;--to:${o.to}deg;${go ? `animation-delay:-${o.el}ms` : ''}">${o.svg || whSvg()}</div>
  ${o.spun ? `<svg class="wh-glow" viewBox="-112 -112 224 224" aria-hidden="true"><path d="M0 0L${(-100 * Math.sin(h)).toFixed(2)} ${(-100 * Math.cos(h)).toFixed(2)}A100 100 0 0 1 ${(100 * Math.sin(h)).toFixed(2)} ${(-100 * Math.cos(h)).toFixed(2)}Z"/></svg>` : ''}
  ${o.spun && left > 0 ? `<div class="wh-burst" aria-hidden="true">${WH_BURST}</div>` : ''}
  <svg class="wh-ptr" viewBox="-22 -10 44 46" aria-hidden="true"><path d="${WH_HEART}" transform="translate(0 -4) scale(1.05)" fill="#f5c06a" stroke="#7a4a12" stroke-width="1.6"/></svg>
  <button class="wh-hub" ${o.on ? `onclick="${o.on}"` : 'disabled'} aria-label="סובב אותי"><svg viewBox="-22 -10 44 46" aria-hidden="true"><path d="${WH_HEART}" fill="#e0607e"/></svg></button></div>`;
}
const whHead = (hearts, name) => `<div class="wh-head"><span class="wh-hearts">💞 <b>${hearts}</b> ${hearts === 1 ? 'משימה' : 'משימות'} ביחד</span><span class="wh-turn">התור של <b>${name}</b></span></div>`;
const whCard = (c, who, q, d, extra = '') => `<div class="card c wh-card" style="--wc:${c.col}"><div class="wh-chip"><i>${c.ic}</i><b>${c.n}</b>${c.hot ? '<em>חם</em>' : ''}</div><span class="who">${who}</span>${q == null ? `<div class="q wh-sec">🤫</div>` : `<div class="q">${esc(q)}</div>`}<p class="hint">${d}</p>${extra}</div>`;
/* חוק בתוקף: פס קבוע למעלה עד שנגמרים התורות */
const whRule = r => r && r.left > 0 ? `<div class="wh-rule"><b>📜 חוק בתוקף ל${r.who}</b><span>${r.q}</span><small>${r.left === 1 ? 'תור אחרון' : `עוד ${r.left} תורות`}</small></div>` : '';
const WH_RULE_LEN = 3;
/* בוחר סוג משימה וקלף ומכין סיבוב חדש (משותף לטלפון אחד ולחדר) */
/* הגלגל נוטה לנשיקה ונועז: 60% להם, 40% לכל השאר, ואף פעם לא אותו פלח פעמיים ברצף */
const WH_HOT = ['kiss', 'bold'], WH_HOT_P = .6;
function whHotPick(g) {
  const cs = WH(), hot = cs.map((c, i) => WH_HOT.includes(c.id) ? i : -1).filter(i => i >= 0), rest = cs.map((_, i) => i).filter(i => !hot.includes(i));
  const pool = (Math.random() < WH_HOT_P ? hot : rest).filter(i => i !== g.cat);
  return pool.length ? rnd(pool) : rnd(cs.map((_, i) => i).filter(i => i !== g.cat));
}
function whPick(g) {
  const cs = WH(), c = whHotPick(g), b = g.bag;
  g.bag = b; g.cat = c; g.q = draw('wh' + c, cs[c].cards);
  g.from = g.rot; g.rot = whRot(g.rot, c, cs.length); g.t0 = Date.now(); g.n = (g.n || 0) + 1; g.ph = 'card';
}
function wheel() {
  const t = S.cg[0] !== S.cg[1] ? (Math.random() < .5 ? 0 : 1) : 0;
  G = { t, hearts: 0, rot: 0, from: 0, t0: 0, bag: [], cat: null, ph: 'spin' }; whView();
}
function whView() {
  const el = Date.now() - G.t0, left = Math.max(0, WH_MS - el), name = esc(S.couple[G.t]);
  const top = `${bar('גלגל הלב')}${whHead(G.hearts, name)}${whRule(G.rule)}${whWheel({ from: G.from, to: G.rot, el, spun: G.ph === 'card', on: G.ph === 'spin' ? 'whSpin()' : '' })}`;
  if (G.ph === 'spin') return render(`${top}<p class="wh-call">${name}, ${gi(G.t, 'תורך', 'תורך')}. ${gi(G.t, 'מוכן', 'מוכנה')}?</p><button class="btn pink wh-go" onclick="whSpin()">סובב אותי</button>${G.n ? `<button class="btn ghost wh-end" onclick="whFinal()">🌙 סיום הערב: מי יוזם את הדייט הבא?</button>` : ''}`);
  const c = WH()[G.cat], q = gc(G.q, G.t), d = gc(c.d, G.t), who = `${name} ${gi(G.t, 'מבצע', 'מבצעת')}`;
  if (c.secret && !G.peek) return render(`${top}<div ${afterAttr(left)}>${whCard(c, who, null, `רק ${name} ${gi(G.t, 'מסתכל', 'מסתכלת')} עכשיו על המסך. ${esc(S.couple[1 - G.t])}, להסתובב!`)}
  <button class="btn pink" onclick="G.peek=1;G.t0=0;whView()">זה אני, להציץ</button></div>`);
  render(`${top}<div ${afterAttr(left)}>${whCard(c, who, q, c.secret ? `${gi(G.t, 'זכור', 'זכרי')} את המשימה ו${gi(G.t, 'הסתר', 'הסתירי')} את המסך. בסוף הערב ${gi(G.t, 'תגלה', 'תגלי')} אם ${gi(G.t, 'הצלחת', 'הצלחת')}` : c.rule ? `${d}. ${gi(G.t, 'מקבל', 'מקבלת')}? החוק נכנס לתוקף` : d, c.timer ? '<div id="tm"></div>' : '')}
  ${c.timer ? `<button class="btn ghost" id="tb" onclick="whTimer(${c.timer})">⏱️ להפעיל ${c.timer} שניות</button>` : ''}
  <button class="btn pink" onclick="whDone(1)">${c.secret ? 'שמרתי בסוד 🤫' : c.rule ? 'החוק בתוקף 📜' : 'עשיתי! 💞'}</button>
  <div class="two"><button class="btn ghost" onclick="whOther()">קלף אחר</button><button class="btn ghost" onclick="whDone(0)">ויתור, התור עובר</button></div></div>`);
}
function whTimer(sec) {
  $('#tb').disabled = true;
  timer(sec, l => { const t = $('#tm'); if (t) t.innerHTML = `<div class="timer ${l <= 10 ? 'low' : ''}">${mmss(l)}</div>`; }, () => { toast('נגמר הזמן!'); buzz(200); });
}
function whSpin() {
  if (G.ph !== 'spin') return;
  gate('wheel', 'card', () => { whPick(G); whTicks(G.from, G.rot, 0); buzz(20); whView(); });
}
function whOther() { gate('wheel', 'card', () => { stopTimer(); G.q = draw('wh' + G.cat, WH()[G.cat].cards); G.t0 = 0; G.peek = 0; whView(); }); }
function whDone(ok) {
  stopTimer(); const c = WH()[G.cat];
  if (G.rule && --G.rule.left <= 0) G.rule = null;
  if (ok && c.rule) G.rule = { who: esc(S.couple[G.t]), q: esc(gc(G.q, G.t)), left: WH_RULE_LEN };
  if (ok) { G.hearts++; beep(990, .12); } G.t = 1 - G.t; G.ph = 'spin'; G.t0 = 0; G.peek = 0; whView();
}

/* ================= קבוצות ================= */
const SPICE = ['קליל', 'חצוף', 'ממש חצוף'];
const curPlayer = () => S.players[G.i % S.players.length];

/* אמת או חובה: הבקבוק בוחר באקראי מי בתור (לא לפי סדר ישיבה). עיצוב "בר ניאון" (body.todx) */
const todHot = l => '🌶️'.repeat(l + 1);
const TOD_SIGN = `<div class="tod-sign" aria-hidden="true"><span class="nt">אמת</span><i>או</i><span class="nd">חובה</span></div>`;
const todTabs = (lvl, click) => `<div class="tabs tod-tabs">${SPICE.map((n, i) => `<button class="${i === lvl ? 'on' : ''}" ${click ? `onclick="${click(i)}"` : 'disabled'}><span class="chili">${todHot(i)}</span>${n}</button>`).join('')}</div>`;
const todPick = (name, sub) => `<div class="card g tod-pick"><span class="who">🍾 הבקבוק בחר</span><div class="q huge tod-name">${name}</div><p class="hint">${sub}</p></div>`;
/* אחרי 2 "אמת" ברצף אותו שחקן חייב לבחור חובה. lock = מספר שבוחר עקיצה, stamp = "פחדן/ית" לפי מגדר אם יש */
const TOD_MAX_T = 2;
const TOD_TEASE = [
  'שתי אמיתות ברצף? זה כבר לא כנות, זו התחמקות מחובות 🐔',
  'מכונת האמת התחממה. נחה סיבוב. עכשיו עושים!',
  'הוועדה לבדיקת פחדנים התכנסה ופסקה: חובה.',
  'מספיק לדבר. הגיע הזמן לקום מהכיסא 😏',
  'עורך הדין שלך ביקש להפסיק לענות על שאלות. אז עושים משימה.',
  'האמת נגמרה במלאי. נשארה רק חובה, בטעם אומץ 🌶️'
];
const todBtns = (t, d, lock, stamp = 'פחדן/ית') => lock == null
  ? `<div class="two tod-two"><button class="btn tod-bt" onclick="${t}"><b>אמת</b><small>עונים בכנות</small></button><button class="btn tod-bd" onclick="${d}"><b>חובה</b><small>עושים, בלי תירוצים</small></button></div>`
  : `<p class="tod-tease">${TOD_TEASE[lock % TOD_TEASE.length]}</p><div class="two tod-two"><button class="btn tod-bt tod-lock" disabled aria-label="אמת נעול: כבר בחרת אמת פעמיים ברצף"><b>אמת</b><small>🔒 נעול לסיבוב הזה</small><span class="tod-stamp">${stamp}!</span></button><button class="btn tod-bd tod-must" onclick="${d}"><b>חובה</b><small>אין ברירה, יאללה 💪</small></button></div>`;
const todStreak = (m, k) => (m && m[k]) || 0;
function todMark(m, k, t) { m[k] = t === 't' ? todStreak(m, k) + 1 : 0; }
const todCard = (t, lvl, name, q) => `<div class="card g tod-card tod-${t}"><div class="tod-word">${t === 't' ? 'אמת' : 'חובה'}</div><span class="tod-lvl">${todHot(lvl)} ${SPICE[lvl]}</span><p class="tod-for">${name}</p><div class="q">${esc(q)}</div><p class="hint">לא בא לך? כולם ביחד ממציאים לך משימה קטנה אחרת</p></div>`;
function gTod() { G = { id: 'gtod', lvl: 0, tc: {}, ring: shuffle(S.players), bag: [], cur: null, last: null, rot: 0, from: 0, t0: 0 }; gtSpin(); }
function gtLevel(l) { G.lvl = l; G.cur ? gtChoose() : gtSpin(); }
const gtTabs = () => todTabs(G.lvl, i => `gtLevel(${i})`);
const gtRing = () => spinRing(G.ring.map(esc), G.cur ? G.ring.indexOf(G.cur) : -1, Date.now() - G.t0, G.from, G.rot);
function gtSpin() {
  G.cur = null;
  render(`${bar('אמת או חובה')}${TOD_SIGN}${gtTabs()}${gtRing()}
  <p class="note" style="text-align:center">מי בתור? הבקבוק בוחר באקראי, וכל אחד יוצא לפני שמישהו חוזר</p>
  <button class="btn gold tod-spin" onclick="gtGo()">🍾 סובבים את הבקבוק</button>`);
}
function gtGo() {
  const [p, bag] = fairNext(S.players, G.bag, G.last); G.bag = bag; G.last = p; G.cur = p;
  G.from = G.rot; G.rot = spinRot(G.rot, G.ring.indexOf(p), G.ring.length); G.t0 = Date.now();
  spinTicks(SPIN_MS); gtChoose();
}
function gtChoose() {
  if (todStreak(G.tc, G.cur) >= TOD_MAX_T) setTimeout(() => SFX.cuckoo(), spinLeft(G.t0) + 300);
  render(`${bar('אמת או חובה')}${gtTabs()}${gtRing()}
  <div ${afterAttr(spinLeft(G.t0))}>${todPick(esc(G.cur), 'אמת או חובה?')}
  ${todBtns("gtCard('t')", "gtCard('d')", todStreak(G.tc, G.cur) >= TOD_MAX_T ? G.n || 0 : null)}
  <button class="btn ghost" onclick="gtGo()">לסובב שוב</button></div>`);
}
function gtCard(t) {
  if (t === 't' && todStreak(G.tc, G.cur) >= TOD_MAX_T) return;
  gate('gtod', 'card', () => {
    todMark(G.tc, G.cur, t); G.n = (G.n || 0) + 1;
    const q = draw('gt' + t + G.lvl, (t === 't' ? C.gTruth : C.gDare)[G.lvl]);
    buzz(30);
    render(`${bar('אמת או חובה')}${todCard(t, G.lvl, esc(G.cur), q)}
    <button class="btn gold tod-spin" onclick="gtSpin()">🍾 עשינו! מי הבא?</button>`);
  });
}

/* משחקי מילים עם טיימר: מי אני, תאר ונחש, פנטומימה */
const WG = {
  whoami: { title: 'מי אני?', list: () => C.whoAmI, sec: 60, role: 'מחזיק/ה את הטלפון על המצח, מסך כלפי חוץ', how: 'מי את/ה? כולם רואים ומתארים בלי להגיד את השם. ניחשת? לוחצים "נכון". זמן הסיבוב נבחר למטה.' },
  describe: { title: 'תאר ונחש', list: () => C.describe, sec: 60, role: 'מתאר/ת, וכל השאר מנחשים', how: 'אסור להגיד את המילה, חלק ממנה או תרגום שלה.' },
  charades: { title: 'פנטומימה', list: () => C.charades, sec: 60, role: 'מציג/ה בפנטומימה, וכל השאר מנחשים', how: 'בלי מילים ובלי קולות. רק תנועות!' }
};
function wordGame(id) { G = { id, cfg: WG[id], score: 0, round: 0, best: 0, bag: [] }; coopPick(); wgReady(); }
function wgPlayer() { return G.cur; }
/* מי אני: עיצוב "הדמות המסתורית" (body.wax). צללית עם כובע וסימן שאלה, והשם על מדבקת "שלום, אני..." */
function waArt(sm) {
  return `<div class="wa-art ${sm ? 'sm' : ''}" aria-hidden="true"><i class="wa-f f1">?</i><i class="wa-f f2">?</i><i class="wa-f f3">?</i>
  <svg viewBox="0 0 200 210"><defs><linearGradient id="waB" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5b2a86"/><stop offset="1" stop-color="#2a1145"/></linearGradient>
  <radialGradient id="waS" cx=".5" cy=".55" r=".5"><stop offset="0" stop-color="#ffd23f" stop-opacity=".35"/><stop offset="1" stop-color="#ffd23f" stop-opacity="0"/></radialGradient></defs>
  <ellipse cx="100" cy="112" rx="98" ry="98" fill="url(#waS)"/>
  <path d="M22 210 Q24 150 100 142 Q176 150 178 210Z" fill="url(#waB)"/>
  <path d="M100 150 L72 150 L100 196 L128 150Z" fill="#1a0b2e" opacity=".55"/><path d="M84 146 L100 172 L116 146" fill="none" stroke="#ff4fa3" stroke-width="5" stroke-linejoin="round"/>
  <rect x="86" y="122" width="28" height="28" rx="8" fill="#3d1a63"/>
  <ellipse cx="100" cy="92" rx="40" ry="45" fill="url(#waB)"/>
  <path d="M60 64 Q62 24 100 24 Q138 24 140 64Z" fill="#1a0b2e"/><rect x="61" y="52" width="78" height="10" fill="#ff4fa3"/>
  <ellipse cx="100" cy="64" rx="66" ry="11" fill="#1a0b2e"/>
  <text x="100" y="124" text-anchor="middle" class="wa-qm">?</text></svg></div>`;
}
function waTag(w, id = 'wd') {
  const c = window.waCat ? waCat(w) : null;
  return `<div class="wa-tag"><div class="wa-th"><b>שלום!</b><small>אני...</small></div><div class="wa-tb">${c ? `<span class="wa-cat">${c.ic} ${c.n}</span>` : ''}<div class="wa-w" id="${id}">${esc(w)}</div></div></div>`;
}
const isWa = () => G.id === 'whoami';
/* פנטומימה: עיצוב "קולנוע אילם" (body.chx). קלאפר, כתוביות בין סצנות, ספירה לאחור של סרט ישן */
const isCh = () => G.id === 'charades';
function chArt(sm) {
  return `<div class="ch-art ${sm ? 'sm' : ''}" aria-hidden="true"><svg viewBox="0 0 160 124">
  <g class="ch-clap"><g transform="rotate(-12 22 40)"><rect x="18" y="26" width="124" height="18" rx="3" fill="#f4ecd8"/><path d="M34 26h14l-10 18H24zM62 26h14l-10 18H52zM90 26h14l-10 18H80zM118 26h14l-10 18h-14z" fill="#111"/></g></g>
  <rect x="18" y="46" width="124" height="18" rx="3" fill="#f4ecd8"/><path d="M34 46h14l-10 18H24zM62 46h14l-10 18H52zM90 46h14l-10 18H80zM118 46h14l-10 18h-14z" fill="#111"/>
  <circle cx="24" cy="44" r="5" fill="#bbb" stroke="#111" stroke-width="2"/>
  <rect x="18" y="64" width="124" height="56" rx="5" fill="#141414" stroke="#f4ecd8" stroke-width="3"/>
  <path d="M18 84h124M80 84v36" stroke="#f4ecd8" stroke-width="2" opacity=".7"/>
  <text x="112" y="79" text-anchor="middle" class="ch-svt">סצנה</text><text x="48" y="79" text-anchor="middle" class="ch-svt">טייק</text>
  <text x="112" y="110" text-anchor="middle" class="ch-svn">1</text><text x="48" y="110" text-anchor="middle" class="ch-svn">🤫</text></svg></div>`;
}
const chTitle = (w, id = 'wd') => `<div class="ch-title"><div class="ch-orn">✦ ━━━ ✦ ━━━ ✦</div><div class="ch-w" id="${id}">${esc(w)}</div><div class="ch-orn">✦ ━━━ ✦ ━━━ ✦</div></div>`;
const wgWordHtml = w => isWa() ? waTag(w) : isCh() ? chTitle(w) : null;
const WA_SECS = [[60, 'דקה'], [90, 'דקה וחצי'], [120, '2 דקות'], [180, '3 דקות']];
const waSecLbl = k => (WA_SECS.find(x => x[0] === k) || [0, k + ' שניות'])[1];
const wgSec = () => isWa() ? LS.get('waSec', 60) : G.cfg.sec;
const waSecOpts = on => `<h2 class="sec">כמה זמן לכל סיבוב?</h2><div class="opts wa-secs">${WA_SECS.map(([k, l]) => `<button class="${(on ? on.cur : wgSec()) === k ? 'on' : ''}" onclick="${on ? on.f(k) : `LS.set('waSec',${k});wgReady()`}">${l}</button>`).join('')}</div>`;
function wgReady() {
  const c = G.cfg, ch = isCh();
  render(`${bar(c.title)}${coopScores()}
  <div class="card g ${isWa() ? 'wa-ready' : ch ? 'ch-ready' : ''}">${isWa() ? waArt() : ch ? chArt() : ''}<span class="who">${ch ? '🎬 בכיכוב' : 'התור של'}</span><div class="q huge">${esc(wgPlayer())}</div><p>${c.role}</p><p class="hint">${c.how}</p></div>
  ${isWa() ? waSecOpts() : ''}
  <button class="btn gold" onclick="wgStart()">${ch ? '🎬 אקשן!' : 'מוכנים?'} ${isWa() ? waSecLbl(wgSec()) : c.sec + ' שניות'}</button>
  <button class="btn ghost" onclick="coopPick();wgReady()">מישהו אחר</button>`);
}
function wgStart() {
  gate(G.id, 'round', () => {
    G.got = []; G.word = draw(G.id, G.cfg.list());
    const wh = wgWordHtml(G.word);
    render(`${bar(G.cfg.title)}<div class="meter"><i id="mt" style="width:100%"></i></div><div class="timer" id="tm">${wgSec()}</div>
    <div class="card g ${isWa() ? 'wa-play' : isCh() ? 'ch-play' : ''}"><span class="who">${esc(wgPlayer())}${isCh() ? ' מציג/ה' : ''}</span>${wh ? `<div id="wbox">${wh}</div>` : `<div class="q huge" id="wd">${esc(G.word)}</div>`}</div>
    <div class="two"><button class="btn ghost" onclick="wgMark(0)">דלג</button><button class="btn ok" onclick="wgMark(1)">נכון!</button></div>`);
    timer(wgSec(), (l, s) => { const t = $('#tm'), m = $('#mt'); if (t) { t.textContent = l; t.className = 'timer' + (l <= 10 ? ' low' : ''); } if (m) m.style.width = (l / s * 100) + '%'; }, wgEnd);
  });
}
function wgMark(ok) {
  G.got.push([G.word, ok]); ok ? (beep(990, .1), fxFlash('ok')) : SFX.slideDown(); buzz(30);
  G.word = draw(G.id, G.cfg.list());
  const b = $('#wbox'); if (b) { b.innerHTML = wgWordHtml(G.word); return; }
  const w = $('#wd'); if (w) { w.textContent = G.word; w.style.animation = 'none'; void w.offsetWidth; w.style.animation = ''; }
}
function wgEnd() {
  const pts = G.got.filter(x => x[1]).length, rec = pts > G.best && G.round > 0, ch = isCh();
  G.score += pts; G.best = Math.max(G.best, pts);
  setTimeout(() => rec ? fxWin() : pts ? SFX.chime() : SFX.sadTrombone(), 700);
  render(`${bar(G.cfg.title)}
  <div class="card g ${isWa() ? 'wa-sum' : ch ? 'ch-sum' : ''}">${isWa() ? waArt(1) : ''}${ch ? '<div class="ch-end">סוף</div>' : '<span class="who">נגמר הזמן</span>'}<div class="q">${isWa() ? (pts ? `גיליתם ביחד ${pts === 1 ? 'זהות אחת' : pts + ' זהויות'}` : 'הזהות נשארה בגדר תעלומה 🕵️') : ch ? (pts ? `${pts === 1 ? 'סצנה אחת פוצחה' : pts + ' סצנות פוצחו'} 🎞️` : 'הקהל לא הבין כלום... קאט! 🎞️') : `ניחשתם ביחד ${pts} ${pts === 1 ? 'מילה' : 'מילים'}`}</div>
  <p class="hint">${rec ? '🔥 שיא חדש לסיבוב!' : `סך הכול הערב: ${G.score}`}</p>
  ${isWa() && G.got.length ? '<p class="hint">מי היית בסיבוב הזה:</p>' : ''}
  <ul class="list">${G.got.map(([w, ok]) => `<li class="${ok ? 'y' : 'n'}"><span>${esc(w)}</span><span>${ok ? '✓' : '✗'}</span></li>`).join('') || '<li><span>לא היו מילים בסיבוב</span><span></span></li>'}</ul></div>
  <button class="btn gold" onclick="G.round++;coopPick();wgReady()">${ch ? '🎬 הסצנה הבאה' : 'מי הבא?'}</button>`);
}

/* ===== טריוויה: ביחד (ברירת מחדל) או שתי קבוצות =====
   השאלות ב-trivia-content.js לפי קטגוריות. בקבוצות: עונים לסירוגין, ומי שטועה, לקבוצה השנייה יש "גניבה". */
const TR_TEAMS = [{ n: 'הפלאפלים', ic: '🧆' }, { n: 'האבטיחים', ic: '🍉' }];
const TR_L = ['א', 'ב', 'ג', 'ד'];
const TR_DEF = { mode: 'coop', cats: [], len: 10, sec: 30 };
const trCats = () => window.TRIVIA_CATS || [];
const trCat = id => trCats().find(c => c.id === id) || { n: 'טריוויה', ic: '❓' };
function trList(sel) { const all = trCats(), use = sel && sel.length ? all.filter(c => sel.includes(c.id)) : all; return (use.length ? use : all).flatMap(c => c.q.map(l => c.id + '#' + l)); }
const trKey = sel => 'tr:' + (sel && sel.length ? sel.slice().sort().join(',') : 'all');
function trParse(line) { const k = line.indexOf('#'), [q, ...o] = line.slice(k + 1).split('|'), opts = shuffle(o); return { cat: line.slice(0, k), q, opts, ok: opts.indexOf(o[0]) }; }
function trSplit(list) { const a = shuffle(list), t = [[], []]; a.forEach((p, i) => t[i % 2].push(p)); return t; }
function trCatChips(sel, on) {
  return `<div class="tr-cats"><button class="${sel.length ? '' : 'on'}" onclick="${on('all')}">🎲 הכול</button>${trCats().map(c => `<button class="${sel.includes(c.id) ? 'on' : ''}" onclick="${on(c.id)}">${c.ic} ${c.n}</button>`).join('')}</div>`;
}
function trToggleCat(sel, id) { if (id === 'all') return []; sel = sel.includes(id) ? sel.filter(x => x !== id) : [...sel, id]; return sel.length === trCats().length ? [] : sel; }
// כרטיס שאלה בסגנון שעשועון: קטגוריה, שאלה, ארבע תשובות עם אותיות
function trCard(cur, head, choices, foot = '') {
  const c = trCat(cur.cat);
  return `<div class="card g tr-q"><div class="tr-top"><span class="tr-chip">${c.ic} ${c.n}</span><span class="tr-num">${head}</span></div>
  <div class="q">${esc(cur.q)}</div><div class="choices tr-ch">${choices}</div>${foot}</div>`;
}
const trChoice = (i, txt, cls, click, extra = '') => `<button class="choice ${cls}" ${click ? `onclick="${click}"` : 'disabled'}><i class="tl">${TR_L[i]}</i><span>${esc(txt)}${extra}</span></button>`;
const trClock = (left, sec, attr = '') => `<div class="tr-clock" style="--p:${left / sec}" ${attr}><b id="tm">${left}</b></div>`;
const trTeamBox = (i, pts, on, names) => `<div class="tr-team t${i} ${on ? 'on' : ''}"><span class="ti">${TR_TEAMS[i].ic}</span><b>${TR_TEAMS[i].n}</b><em>${pts}</em>${names ? `<small>${names}</small>` : ''}</div>`;
function trVerdict(r) {
  return r >= .9 ? ['🏆', 'גאונים! אנציקלופדיה מהלכת'] : r >= .7 ? ['🔥', 'חבורה חזקה! כמעט מושלם'] : r >= .5 ? ['👏', 'יפה מאוד, יש על מה לבנות'] : r >= .3 ? ['🙂', 'לא רע, סבב נוסף ישפר'] : ['😅', 'נו, העיקר שנהניתם'];
}

function trivia() { G = { trx: 1, cfg: Object.assign({}, TR_DEF, LS.get('trCfg', {})) }; trSetup(); }
function trSave() { LS.set('trCfg', G.cfg); }
function trSet(k, v) {
  if (k === 'cat') G.cfg.cats = trToggleCat(G.cfg.cats, v); else G.cfg[k] = v;
  if (k === 'mode' && v === 'teams' && !G.teams) G.teams = trSplit(S.players);
  trSave(); trSetup();
}
function trSetup() {
  const c = G.cfg, tm = c.mode === 'teams';
  if (tm && !G.teams) G.teams = trSplit(S.players);
  render(`${bar('טריוויה ישראלית')}
  <div class="tr-hero"><div class="tr-logo">?</div><div><b>ערב טריוויה</b><small>${trList(c.cats).length} שאלות על ישראל ועל העולם</small></div></div>
  <div class="tr-modes">
    <button class="${tm ? '' : 'on'}" onclick="trSet('mode','coop')"><span>🤝</span><b>כולם ביחד</b><small>מתייעצים ועונים יחד, כמה נצליח?</small></button>
    <button class="${tm ? 'on' : ''}" onclick="trSet('mode','teams')"><span>⚔️</span><b>שתי קבוצות</b><small>קבוצה נגד קבוצה. טעיתם? הקבוצה השנייה יכולה לגנוב את הנקודה</small></button>
  </div>
  ${tm ? `<div class="tr-vs">${trTeamBox(0, G.teams[0].length, 0, G.teams[0].map(esc).join(' · '))}<span class="vs">VS</span>${trTeamBox(1, G.teams[1].length, 0, G.teams[1].map(esc).join(' · '))}</div>
  <button class="btn ghost tr-mix" onclick="G.teams=trSplit(S.players);trSetup()">🔀 לערבב קבוצות</button>` : ''}
  <h2 class="sec">נושאים</h2>${trCatChips(c.cats, id => `trSet('cat','${id}')`)}
  <div class="tr-row"><div><h2 class="sec">כמה שאלות?</h2><div class="opts">${[10, 20, 30].map(k => `<button class="${c.len === k ? 'on' : ''}" onclick="trSet('len',${k})">${k}</button>`).join('')}</div></div>
  <div><h2 class="sec">שעון לשאלה</h2><div class="opts">${[0, 15, 30, 60].map(k => `<button class="${c.sec === k ? 'on' : ''}" onclick="trSet('sec',${k})">${k ? k + '″' : 'בלי'}</button>`).join('')}</div></div></div>
  <button class="btn gold" onclick="trStart()">יאללה, מתחילים!</button>`);
}
function trStart() { Object.assign(G, { n: 0, score: 0, ts: [0, 0], log: [] }); trNext(); }
function trNext() {
  if (G.n >= G.cfg.len) return trEnd();
  gate('trivia', 'card', () => {
    G.cur = trParse(draw(trKey(G.cfg.cats), trList(G.cfg.cats)));
    G.n++; G.ans = null; G.miss = null; G.sAns = null; G.ph = 'q'; G.turn = (G.n - 1) % 2;
    trRender();
    if (G.cfg.sec) timer(G.cfg.sec, l => { const el = $('.tr-clock'); if (el) { el.style.setProperty('--p', l / G.cfg.sec); el.classList.toggle('low', l <= 5); $('#tm').textContent = l; } }, () => trAns(-1));
  });
}
function trAns(i) {
  const c = G.cur, ok = i === c.ok, tm = G.cfg.mode === 'teams';
  if (G.ph === 'q') {
    stopTimer(); G.ans = i;
    if (ok) { tm ? G.ts[G.turn]++ : G.score++; G.ph = 'rev'; trFx(1); }
    else if (tm) { G.miss = i; G.ph = 'steal'; trFx(0); }
    else { G.ph = 'rev'; trFx(0); }
  } else if (G.ph === 'steal') {
    G.sAns = i; if (ok) G.ts[1 - G.turn]++; G.ph = 'rev'; trFx(ok);
  }
  trRender();
}
function trFx(ok) { if (ok) fxOk(); else { fxNo(true); buzz(200); } }
function trRender() {
  const c = G.cur, tm = G.cfg.mode === 'teams', ph = G.ph, last = G.n >= G.cfg.len, t = G.turn, o = 1 - t;
  const board = tm ? `<div class="tr-vs sm">${trTeamBox(0, G.ts[0], (ph === 'steal' ? o : t) === 0 && ph !== 'rev')}<span class="vs">${G.n}/${G.cfg.len}</span>${trTeamBox(1, G.ts[1], (ph === 'steal' ? o : t) === 1 && ph !== 'rev')}</div>`
    : `<div class="tr-board"><span>צדקנו</span><b>${G.score}</b><small>מתוך ${G.n - (ph === 'q' ? 1 : 0)}</small></div>`;
  const dots = `<div class="tr-dots">${Array.from({ length: G.cfg.len }, (_, k) => `<i class="${k < G.n - 1 || (k === G.n - 1 && ph !== 'q') ? 'done' : ''} ${k === G.n - 1 ? 'cur' : ''}"></i>`).join('')}</div>`;
  let banner = '';
  if (tm && ph === 'q') banner = `<div class="tr-turn t${t}">${TR_TEAMS[t].ic} התור של <b>${TR_TEAMS[t].n}</b><small>${G.teams[t].map(esc).join(' · ')}</small></div>`;
  if (ph === 'steal') banner = `<div class="tr-turn t${o} steal">🔥 גניבה! <b>${TR_TEAMS[o].ic} ${TR_TEAMS[o].n}</b><small>${G.ans < 0 ? 'נגמר הזמן' : 'טעות'}. תשובה נכונה = נקודה לכם</small></div>`;
  const cls = i => {
    if (ph === 'q') return '';
    if (ph === 'steal') return i === G.miss ? 'wrong' : '';
    return (i === c.ok ? 'right' : '') + ((i === G.ans || i === G.sAns) && i !== c.ok ? ' wrong' : '');
  };
  const click = i => (ph === 'q' || (ph === 'steal' && i !== G.miss)) ? `trAns(${i})` : '';
  let res = '';
  if (ph === 'rev') {
    const ok = G.ans === c.ok || G.sAns === c.ok;
    res = tm ? `<p class="tr-res ${ok ? 'ok' : ''}">${G.ans === c.ok ? `+1 ל${TR_TEAMS[t].n}! ${TR_TEAMS[t].ic}` : G.sAns === c.ok ? `גניבה מוצלחת! +1 ל${TR_TEAMS[o].n} ${TR_TEAMS[o].ic}` : 'אף אחד לא צדק הפעם'}</p>`
      : `<p class="tr-res ${ok ? 'ok' : ''}">${ok ? 'צדקתם! 🎉' : G.ans < 0 ? 'נגמר הזמן ⏰' : 'לא הפעם 🙈'}</p>`;
  }
  render(`${bar('טריוויה ישראלית')}${board}${dots}${banner}
  ${ph === 'q' && G.cfg.sec ? trClock(G.cfg.sec, G.cfg.sec) : ''}
  ${trCard(c, `שאלה ${G.n}`, c.opts.map((x, i) => trChoice(i, x, cls(i), click(i))).join(''), res)}
  ${ph === 'rev' ? `<button class="btn gold" onclick="trNext()">${last ? 'לתוצאות 🏆' : 'השאלה הבאה'}</button>` : ph === 'q' && !tm ? `<p class="note" style="text-align:center">מתייעצים, ומי שמחזיק את הטלפון לוחץ</p>` : ''}
  ${ph !== 'rev' ? '' : `<button class="btn ghost" onclick="trEnd()">סיום עכשיו</button>`}`);
}
function trEnd() {
  stopTimer();
  const tm = G.cfg.mode === 'teams', n = G.n - (G.ph === 'q' || G.ph === 'steal' ? 1 : 0);
  let body;
  if (tm) {
    const [a, b] = G.ts, w = a === b ? -1 : a > b ? 0 : 1;
    body = `<div class="card g tr-end"><div class="tr-trophy">${w < 0 ? '🤝' : '🏆'}</div><span class="who">${w < 0 ? 'תיקו!' : 'המנצחים'}</span>
    <div class="q huge">${w < 0 ? 'שתי הקבוצות שוות' : `${TR_TEAMS[w].ic} ${TR_TEAMS[w].n}`}</div>
    <div class="tr-vs">${trTeamBox(0, a, w === 0, G.teams[0].map(esc).join(' · '))}<span class="vs">VS</span>${trTeamBox(1, b, w === 1, G.teams[1].map(esc).join(' · '))}</div></div>`;
  } else {
    const r = n ? G.score / n : 0, [ic, msg] = trVerdict(r), k = 'trBest_' + G.cfg.len, best = LS.get(k, 0), rec = n === G.cfg.len && G.score > best;
    if (rec) LS.set(k, G.score);
    body = `<div class="card g tr-end"><div class="tr-trophy">${ic}</div><span class="who">סוף הסבב</span>
    <div class="tr-big">${G.score}<small>/${n}</small></div><div class="q">${msg}</div>
    <p class="hint">${rec ? '✨ שיא חדש של החבורה!' : best ? `השיא שלכם ב־${G.cfg.len} שאלות: ${best}` : ''}</p></div>`;
  }
  render(`${bar('טריוויה ישראלית')}${body}
  <button class="btn gold" onclick="trStart()">עוד סבב!</button>
  ${tm ? `<button class="btn ghost" onclick="G.teams=trSplit(S.players);trStart()">🔀 קבוצות חדשות וסבב</button>` : ''}
  <button class="btn ghost" onclick="trSetup()">הגדרות</button>`);
  if (tm || G.score / Math.max(1, n) >= .7) fxWin(); else SFX.sadTrombone();
}

/* ===== מי הכי סביר ש...: טקס פרסים =====
   כל קלף = קטגוריה בטקס. כל אחד מצביע בסוד בתורו (מעבירים את הטלפון), והאפליקציה סופרת.
   מי שקיבל הכי הרבה קולות זוכה בפרס של הקלף. בסוף: מי שזכה בהכי הרבה פרסים הוא "הכי סביר" של הערב.
   קבוצות (רשות): אחרי ההצבעה, הקבוצה שבתור מנחשת את מי החבר׳ה בחרו. טעתה? לקבוצה השנייה יש גניבה. */
const LK_DEF = { mode: 'solo', cats: [], len: 8 };
const lkCats = () => window.LIKELY_CATS || [{ id: 'classic', n: 'קלאסיקות', ic: '😂', q: C.mostLikely }];
const lkCat = id => lkCats().find(c => c.id === id) || lkCats()[0];
function lkList(sel) { const all = lkCats(), use = sel && sel.length ? all.filter(c => sel.includes(c.id)) : all; return (use.length ? use : all).flatMap(c => c.q.map(l => c.id + '#' + l)); }
const lkKey = sel => 'lk:' + (sel && sel.length ? sel.slice().sort().join(',') : 'all');
const lkParse = line => { const k = line.indexOf('#'); return { cat: line.slice(0, k), q: line.slice(k + 1) }; };
function lkToggleCat(sel, id) { if (id === 'all') return []; sel = sel.includes(id) ? sel.filter(x => x !== id) : [...sel, id]; return sel.length === lkCats().length ? [] : sel; }
function lkCatChips(sel, on) {
  return `<div class="tr-cats lk-cats"><button class="${sel.length ? '' : 'on'}" onclick="${on('all')}">🎲 הכול</button>${lkCats().map(c => `<button class="${sel.includes(c.id) ? 'on' : ''}" onclick="${on(c.id)}">${c.ic} ${c.n}</button>`).join('')}</div>`;
}
// ספירה: [[מפתח, קולות], ...] מהגבוה לנמוך. זוכה: מי שבראש. תיקו של שניים = פרס משותף, שלושה ומעלה = הקולות התפזרו
function lkTally(votes) {
  const cnt = {}; Object.values(votes).forEach(k => cnt[k] = (cnt[k] || 0) + 1);
  const rows = Object.entries(cnt).sort((a, b) => b[1] - a[1]);
  const top = rows.length ? rows.filter(r => r[1] === rows[0][1]).map(r => r[0]) : [];
  return { rows, top, win: top.length && top.length <= 2 ? top : [] };
}
const LK_ENV = `<svg class="lk-env" viewBox="0 0 120 84" aria-hidden="true"><rect x="4" y="10" width="112" height="70" rx="8" fill="#f6e7c1"/><path d="M4 18l56 36 56-36" fill="none" stroke="#c9a45a" stroke-width="3"/><path class="flap" d="M4 18 Q4 10 12 10h96q8 0 8 8L60 50z" fill="#ead39a"/><circle cx="60" cy="50" r="11" fill="#b3122e"/><path d="M60 43l2.2 4.6 5 .7-3.6 3.5.9 5-4.5-2.4-4.5 2.4.9-5-3.6-3.5 5-.7z" fill="#ffd56b"/></svg>`;
const lkHead = (cat, n, len) => `<div class="tr-top"><span class="tr-chip">${lkCat(cat).ic} ${lkCat(cat).n}</span><span class="tr-num">פרס ${n}${len ? ' מתוך ' + len : ''}</span></div>`;
const lkQ = (cat, q, n, len, inner = '') => `<div class="card g lk-card">${lkHead(cat, n, len)}<span class="lk-pre">מי הכי סביר ש...</span><div class="q">${esc(q)}</div>${inner}</div>`;
// עמודות קולות: rows עם שמות מוכנים להצגה
function lkBars(rows, name, win) {
  const max = rows.length ? rows[0][1] : 1;
  return `<ul class="lk-bars">${rows.map(([k, n], i) => `<li class="${win.includes(k) ? 'w' : ''}" style="--w:${n / max};--i:${i}"><span>${name(k)}</span><b>${n}</b></li>`).join('')}</ul>`;
}
// טקס סיום: פודיום + רשימת זוכים עם הפרסים שלהם. list = [[מפתח, שם מוגן]]
function lkCeremony(list, aw, hist) {
  const all = list.map(([k, n]) => [k, n, aw[k] || 0]).sort((a, b) => b[2] - a[2]);
  const best = all.length ? all[0][2] : 0, champs = best ? all.filter(x => x[2] === best) : [];
  const pod = all.filter(x => x[2] > 0).slice(0, 3), order = [1, 0, 2].filter(i => pod[i]);
  return `<div class="card g lk-end"><div class="tr-trophy">🏆</div><span class="who">${champs.length > 1 ? 'תיקו בפסגה!' : 'הכי סביר של הערב'}</span>
  <div class="q huge">${champs.length ? champs.map(x => x[1]).join(' ו') : 'אף אחד לא זכה הפעם'}</div>
  ${champs.length ? `<p class="hint">${best} ${best === 1 ? 'פרס' : 'פרסים'}</p>` : ''}
  ${pod.length ? `<div class="lk-pod">${order.map(i => `<div class="p${i}"><span>${pod[i][1]}</span><i>${pod[i][2]}</i><em>${i + 1}</em></div>`).join('')}</div>` : ''}
  <ul class="lk-hist">${all.filter(x => (hist[x[0]] || []).length).map(([k, n]) => `<li><b>${n}</b>${hist[k].map(q => `<span>🏆 ${esc(q)}</span>`).join('')}</li>`).join('')}</ul></div>`;
}

function likely() { G = { lkx: 1, cfg: Object.assign({}, LK_DEF, LS.get('lkCfg', {})) }; lkSetup(); }
function lkSet(k, v) {
  if (k === 'cat') G.cfg.cats = lkToggleCat(G.cfg.cats, v); else G.cfg[k] = v;
  if (k === 'mode' && v === 'teams' && !G.teams) G.teams = trSplit(S.players);
  LS.set('lkCfg', G.cfg); lkSetup();
}
function lkSetup() {
  const c = G.cfg, tm = c.mode === 'teams';
  if (tm && !G.teams) G.teams = trSplit(S.players);
  render(`${bar('מי הכי סביר ש...')}
  <div class="tr-hero lk-hero"><div class="lk-logo">🏆</div><div><b>טקס הפרסים</b><small>כל אחד מצביע בסוד, והאפליקציה סופרת. ${lkList(c.cats).length} קלפים</small></div></div>
  <div class="tr-modes">
    <button class="${tm ? '' : 'on'}" onclick="lkSet('mode','solo')"><span>🥇</span><b>כל אחד לעצמו</b><small>מי שנבחר הכי הרבה פעמים, הוא ה״הכי סביר״ של הערב</small></button>
    <button class="${tm ? 'on' : ''}" onclick="lkSet('mode','teams')"><span>⚔️</span><b>שתי קבוצות</b><small>אחרי ההצבעה, קבוצה מנחשת את מי החבר׳ה בחרו</small></button>
  </div>
  ${tm ? `<div class="tr-vs">${trTeamBox(0, G.teams[0].length, 0, G.teams[0].map(esc).join(' · '))}<span class="vs">VS</span>${trTeamBox(1, G.teams[1].length, 0, G.teams[1].map(esc).join(' · '))}</div>
  <button class="btn ghost tr-mix" onclick="G.teams=trSplit(S.players);lkSetup()">🔀 לערבב קבוצות</button>` : ''}
  <button class="btn gold" onclick="lkStart()">יאללה, מתחילים את הטקס!</button>
  <details class="cbox cfg" ${CFG_OPEN ? 'open' : ''} ontoggle="CFG_OPEN=this.open"><summary>⚙️ הגדרות · ${c.len} פרסים · ${c.cats.length ? c.cats.length + ' חפיסות' : 'כל החפיסות'}</summary>
  <h2 class="sec">חפיסות</h2>${lkCatChips(c.cats, id => `lkSet('cat','${id}')`)}
  <h2 class="sec">כמה פרסים בטקס?</h2><div class="opts" style="justify-content:flex-start">${[5, 8, 12].map(k => `<button class="${c.len === k ? 'on' : ''}" onclick="lkSet('len',${k})">${k}</button>`).join('')}</div></details>
  <details class="cbox"><summary>איך משחקים?</summary><p class="note">קוראים את הקלף בקול. הטלפון עובר מיד ליד, וכל אחד בתורו בוחר בסוד מי הכי סביר. בסוף פותחים את המעטפה ומגלים מי זכה.</p></details>`);
}
function lkStart() { Object.assign(G, { n: 0, aw: {}, hist: {}, ts: [0, 0] }); lkNext(); }
function lkNext() {
  if (G.n >= G.cfg.len) return lkEnd();
  gate('likely', 'card', () => {
    const t = lkParse(draw(lkKey(G.cfg.cats), lkList(G.cfg.cats)));
    const k = G.n % S.players.length;
    Object.assign(G, { cat: t.cat, q: t.q, votes: {}, vi: 0, order: S.players.slice(k).concat(S.players.slice(0, k)), ph: 'pass', guess: null, sGuess: null, res: null });
    G.n++; G.turn = (G.n - 1) % 2; lkRender();
  });
}
// בחירה: הצבעה של מי שמחזיק את הטלפון, או ניחוש של קבוצה
function lkPick(i) {
  const name = S.players[i]; if (name == null) return;
  if (G.ph === 'vote') {
    G.votes[G.order[G.vi]] = name; G.vi++; beep(760, .06); buzz(25);
    if (G.vi < G.order.length) G.ph = 'pass';
    else { G.res = lkTally(G.votes); G.ph = G.cfg.mode === 'teams' ? 'guess' : 'drum'; beep(520, .1); setTimeout(() => beep(780, .15), 120); }
  } else if (G.ph === 'guess') {
    G.guess = name;
    if (G.res.top.includes(name)) { G.ts[G.turn]++; G.ph = 'drum'; trFx(1); } else { G.ph = 'steal'; trFx(0); }
  } else if (G.ph === 'steal') {
    if (name === G.guess) return; G.sGuess = name;
    if (G.res.top.includes(name)) { G.ts[1 - G.turn]++; trFx(1); } else trFx(0);
    G.ph = 'drum';
  }
  lkRender();
}
function lkOpen() {
  G.ph = 'rev'; G.res.win.forEach(n => { G.aw[n] = (G.aw[n] || 0) + 1; (G.hist[n] = G.hist[n] || []).push(G.q); });
  SFX.reveal(); setTimeout(() => G.res.win.length && fxConfetti(45), 650); buzz([60, 40, 120]);
  lkRender();
}
function lkNames(cls, click, dis = []) {
  return `<div class="lk-names">${S.players.map((p, i) => `<button class="${cls(p)}" ${dis.includes(p) ? 'disabled' : `onclick="${click}(${i})"`}>${esc(p)}</button>`).join('')}</div>`;
}
function lkRender() {
  const tm = G.cfg.mode === 'teams', ph = G.ph, t = G.turn, o = 1 - t, last = G.n >= G.cfg.len;
  const board = tm ? `<div class="tr-vs sm">${trTeamBox(0, G.ts[0], (ph === 'steal' ? o : t) === 0 && (ph === 'guess' || ph === 'steal'))}<span class="vs">${G.n}/${G.cfg.len}</span>${trTeamBox(1, G.ts[1], (ph === 'steal' ? o : t) === 1 && (ph === 'guess' || ph === 'steal'))}</div>` : '';
  const dots = `<div class="tr-dots">${Array.from({ length: G.cfg.len }, (_, k) => `<i class="${k < G.n - 1 || (k === G.n - 1 && ph === 'rev') ? 'done' : ''} ${k === G.n - 1 ? 'cur' : ''}"></i>`).join('')}</div>`;
  const prog = `<div class="lk-prog">${G.order.map((p, i) => `<i class="${i < G.vi ? 'done' : i === G.vi && ph === 'pass' ? 'cur' : ''}" title="${esc(p)}"></i>`).join('')}</div>`;
  let body = '', btns = '';
  if (ph === 'pass') {
    const who = G.order[G.vi];
    body = lkQ(G.cat, G.q, G.n, G.cfg.len) + `<div class="card g lk-pass"><span class="who">🗳️ קלפי סודית · ${G.vi}/${G.order.length} הצביעו</span>${prog}
    <p class="hint" style="margin:6px 0 0">${G.vi ? 'העבירו את הטלפון ל' : 'מתחילים! הטלפון אצל'}</p><div class="q huge">${esc(who)}</div><p class="hint">בלי להציץ 🙈</p></div>`;
    btns = `<button class="btn gold" onclick="G.ph='vote';lkRender()">אני ${esc(who)}, להצבעה</button>${G.vi ? '' : `<button class="btn ghost" onclick="G.n--;lkNext()">קלף אחר</button>`}`;
  } else if (ph === 'vote') {
    const who = G.order[G.vi];
    body = lkQ(G.cat, G.q, G.n, G.cfg.len, `<p class="lk-voter">🤫 ${esc(who)}, מי הכי סביר?</p>${lkNames(p => p === who ? 'me' : '', 'lkPick')}<p class="hint">אפשר גם לבחור בעצמך. אף אחד לא יראה את הבחירה</p>`);
  } else if (ph === 'guess' || ph === 'steal') {
    const st = ph === 'steal', tt = st ? o : t;
    body = board + `<div class="tr-turn t${tt} ${st ? 'steal' : ''}">${st ? '🔥 גניבה! ' : ''}${TR_TEAMS[tt].ic} <b>${TR_TEAMS[tt].n}</b>${st ? `<small>${esc(G.guess)} לא נכון. ניחוש נכון = נקודה לכם</small>` : `<small>כולם הצביעו! את מי החבר׳ה בחרו? מתייעצים ולוחצים</small>`}</div>` +
      lkQ(G.cat, G.q, G.n, G.cfg.len, lkNames(p => p === G.guess ? 'no' : '', 'lkPick', st ? [G.guess] : []));
  } else if (ph === 'drum') {
    body = board + `<div class="card g lk-drum">${lkHead(G.cat, G.n, G.cfg.len)}<span class="lk-pre">והפרס על</span><div class="q">${esc(G.q)}</div><span class="lk-pre">הולך ל...</span>${LK_ENV}
    ${tm ? `<p class="hint">${G.res.top.includes(G.guess) ? `${TR_TEAMS[t].ic} ניחשו נכון! +1` : G.sGuess && G.res.top.includes(G.sGuess) ? `${TR_TEAMS[o].ic} גניבה מוצלחת! +1` : 'אף קבוצה לא ניחשה'}</p>` : ''}</div>`;
    btns = `<button class="btn gold lk-open" onclick="lkOpen()">✉️ לפתוח את המעטפה</button>`;
  } else {
    const r = G.res;
    body = board + dots + `<div class="card g lk-rev">${lkHead(G.cat, G.n, G.cfg.len)}<span class="lk-pre">מי הכי סביר ש...</span><p class="lk-q">${esc(G.q)}</p>
    <div class="lk-win">${r.win.length ? '🏆 ' + r.win.map(esc).join(' ו') : '🤷 הקולות התפזרו'}</div>
    <p class="hint">${r.win.length > 1 ? 'תיקו! הפרס מתחלק' : r.win.length ? 'עכשיו הזוכה מסביר/ה למה זה לא נכון 😄' : 'אין זוכה בקלף הזה'}</p>
    ${lkBars(r.rows, esc, r.win)}</div>` + lkLeader();
    btns = `<button class="btn gold" onclick="lkNext()">${last ? 'לטקס הסיום 🏆' : 'הפרס הבא'}</button>${last ? '' : `<button class="btn ghost" onclick="lkEnd()">סיום והכתרה</button>`}`;
  }
  render(`${bar('מי הכי סביר ש...')}${ph === 'pass' || ph === 'vote' ? dots : ''}${body}${btns}`);
}
// טבלת פרסים קטנה
function lkLeader() {
  const all = S.players.map(p => [p, G.aw[p] || 0]).filter(x => x[1]).sort((a, b) => b[1] - a[1]);
  return all.length ? `<div class="scores">${all.map(([p, x], i) => `<span class="sc">${i === 0 ? '👑 ' : ''}${esc(p)}<em>${x}🏆</em></span>`).join('')}</div>` : '';
}
function lkEnd() {
  const tm = G.cfg.mode === 'teams';
  let teams = '';
  if (tm) {
    const [a, b] = G.ts, w = a === b ? -1 : a > b ? 0 : 1;
    teams = `<div class="card g tr-end"><span class="who">${w < 0 ? 'תיקו בין הקבוצות!' : 'הקבוצה המנצחת'}</span><div class="q">${w < 0 ? '🤝' : `${TR_TEAMS[w].ic} ${TR_TEAMS[w].n}`}</div>
    <div class="tr-vs">${trTeamBox(0, a, w === 0, G.teams[0].map(esc).join(' · '))}<span class="vs">VS</span>${trTeamBox(1, b, w === 1, G.teams[1].map(esc).join(' · '))}</div></div>`;
  }
  render(`${bar('מי הכי סביר ש...')}${lkCeremony(S.players.map(p => [p, esc(p)]), G.aw, G.hist)}${teams}
  <button class="btn gold" onclick="lkStart()">עוד טקס!</button>
  ${tm ? `<button class="btn ghost" onclick="G.teams=trSplit(S.players);lkStart()">🔀 קבוצות חדשות וטקס</button>` : ''}
  <button class="btn ghost" onclick="lkSetup()">הגדרות</button>`);
  fxWin(true);
}

/* המרגל: האפליקציה משחקת עם שני הצדדים.
   בזמן החקירה מגיעות "הודעות סודיות": למרגל רמז שמצמצם את המקום, ולשאר שאלת מלכודת. */
const SPY_DROPS = { 3: 2, 5: 3, 8: 4 };
// מתי מגיעות ההודעות: בשניות שנשארו בטיימר, מחולק שווה לאורך הסיבוב
// מתי מגיעות ההודעות (בשניות שנשארו בטיימר): הראשונה אחרי 30 שניות, והאחרונה דקה לפני הסוף
const spyDropsAt = min => { const n = SPY_DROPS[min] || 3, t = min * 60, a = t - 30, z = 60; return Array.from({ length: n }, (_, k) => Math.round(n < 2 ? a : a - k * (a - z) / (n - 1))); };
// תור שאלות מנחה: מי שואל, את מי, ומה לשאול. מי שענה שואל הבא בתור
function spyTurn(list, from, prevFrom) {
  const pool = list.filter(x => x !== from && x !== prevFrom), to = rnd(pool.length ? pool : list.filter(x => x !== from));
  return { from, to, q: draw('spyAsk', window.SPY_ASK || ['מה הדבר הראשון שעושים שם?']) };
}
function spyTurnHtml(from, to, q, btns) { return `<div class="card g dossier ask">${spyStamp('חקירה')}<span class="who">🎙️ התור לשאול</span><p class="asker"><b>${from}</b> שואל/ת ${to}</p><div class="q">״${esc(q)}״</div><p class="hint">שואלים בקול. מי שעונה, שואל את השאלה הבאה.</p>${btns}</div>`; }
// מה המרגל מקבל בהודעה k: רמזים מהכללי לממוקד, ובסיבוב ארוך בסוף גם "אחד מ־4 המקומות האלה"
function spyIntel(place, k, opts) {
  const h = (window.SPY_HINTS || {})[place] || ['זה מקום שרוב האנשים מכירים', 'יש שם אנשים שעובדים', 'הולכים לשם לפחות פעם בשנה'];
  if (k < h.length) return { t: 'hint', v: h[k] };
  return { t: 'pick', v: opts };
}
function spyPick4(place) { return shuffle([place, ...shuffle(C.spy.filter(x => x !== place)).slice(0, 3)]); }
const SPY_ICON = `<svg class="spy-ic" viewBox="0 0 64 64" aria-hidden="true"><path d="M14 26c2-9 6-14 10-14 3 0 5 2 8 2s5-2 8-2c4 0 8 5 10 14z" fill="currentColor"/><rect x="6" y="25" width="52" height="5" rx="2.5" fill="currentColor"/><circle cx="22" cy="42" r="8" fill="none" stroke="currentColor" stroke-width="4"/><circle cx="42" cy="42" r="8" fill="none" stroke="currentColor" stroke-width="4"/><path d="M30 41q2-2 4 0" stroke="currentColor" stroke-width="4" fill="none" stroke-linecap="round"/></svg>`;
const spyStamp = t => `<span class="stamp">${t}</span>`;
function spyIntelHtml(it, isSpy) {
  if (!isSpy) return `<span class="who intel-tag">🎯 מלכודת למרגל</span><div class="q">${esc(it)}</div><p class="hint">עשה/י את זה בסיבוב הקרוב, בטבעיות. אל תגלה/י שקיבלת הודעה.</p>`;
  if (it.t === 'hint') return `<span class="who intel-tag">🕵️ רמז מהמפקדה</span><div class="q">${esc(it.v)}</div><p class="hint">עכשיו קל/ה יותר להשתלב. אל תמהר/י לנחש.</p>`;
  return `<span class="who intel-tag">🕵️ מודיעין אחרון</span><p class="hint">המקום הוא אחד מאלה</p><div class="pick4">${it.v.map(x => `<span>${esc(x)}</span>`).join('')}</div>`;
}

function spy() { G = { spies: 1, min: 5, spyx: 1, ai: LS.get('spyAI', true) }; spSettings(); }
function spSettings() {
  const n = S.players.length;
  render(`${bar('המרגל')}<div class="card g dossier">${spyStamp('סודי ביותר')}${SPY_ICON}<span class="who">תיק משימה</span>
  <p>כל אחד מקבל בסתר את אותו מקום. המרגל לא יודע מה המקום.</p><p class="hint">האפליקציה אומרת מי שואל את מי ומה לשאול. המרגל מנסה לא להיחשף ולנחש את המקום, והשאר מנסים לתפוס אותו.</p>
  <h2 class="sec">כמה מרגלים?</h2><div class="opts">${[1, 2].map(k => `<button class="${G.spies === k ? 'on' : ''}" ${k === 2 && n < 6 ? 'disabled style="opacity:.4"' : ''} onclick="G.spies=${k};spSettings()">${k}</button>`).join('')}</div>
  <h2 class="sec">זמן לחקירה</h2><div class="opts">${[3, 5, 8].map(k => `<button class="${G.min === k ? 'on' : ''}" onclick="G.min=${k};spSettings()">${k} דק׳</button>`).join('')}</div>
  <button class="ai-toggle ${G.ai ? 'on' : ''}" role="switch" aria-checked="${!!G.ai}" onclick="G.ai=!G.ai;LS.set('spyAI',G.ai);spSettings()"><span class="sw"></span><span><b>האפליקציה משחקת</b><small>${G.ai ? `${SPY_DROPS[G.min]} הודעות סודיות בסיבוב: רמזים למרגל, מלכודות לשאר` : 'בלי הודעות סודיות, משחק קלאסי'}</small></span></button></div>
  <button class="btn gold" onclick="spStart()">לחלק תפקידים</button>`);
}
function spStart() {
  gate('spy', 'round', () => {
    G.place = draw('spy', C.spy);
    G.spyIdx = shuffle(S.players.map((_, i) => i)).slice(0, G.spies);
    G.left = G.min * 60; G.drops = G.ai ? spyDropsAt(G.min) : []; G.dk = 0; G.hk = 0; G.got = 0;
    G.opts = spyPick4(G.place); G.bag = null; G.cur = null; G.qn = 0; G.turn = spyTurn(S.players, rnd(S.players));
    G.i = 0; spPass();
  });
}
function spPass() {
  if (G.i >= S.players.length) return spTalk();
  pass(S.players[G.i], 'המרגל', spShow);
}
function spShow() {
  const isSpy = G.spyIdx.includes(G.i);
  isSpy ? SFX.sting() : SFX.chime();
  render(`${bar('המרגל')}<div class="card g dossier ${isSpy ? 'is-spy' : ''}">${spyStamp(isSpy ? 'מרגל' : 'סוכן')}<span class="who">${esc(S.players[G.i])}</span>
  ${isSpy ? `${SPY_ICON}<div class="q huge">את/ה המרגל/ת</div><p class="hint">אל תיחשף! הקשב/י לשאלות ונסה/י לנחש את המקום.${G.ai ? ' המפקדה תשלח לך רמזים בדרך.' : ''}</p>` : `<p class="hint">המקום הוא</p><div class="q huge place">${esc(G.place)}</div><p class="hint">אל תגלו אותו. שאלו שאלות כדי לתפוס את המרגל.${G.ai ? ' בדרך תקבלו מלכודות.' : ''}</p>`}</div>
  <button class="btn" onclick="G.i++;spPass()">הסתרתי, להעביר הלאה</button>`);
}
function spTalk() {
  const total = G.min * 60, next = G.drops[G.dk];
  const nx = l => G.drops[G.dk] != null ? `✉️ הודעה סודית בעוד ${mmss(Math.max(0, l - G.drops[G.dk]))}` : G.ai ? 'כל ההודעות נשלחו' : 'חוקרים';
  render(`${bar('המרגל')}<div class="radar"><i class="sweep"></i><div class="timer" id="tm">${mmss(G.left)}</div><small id="nx">${nx(G.left)}</small></div>
  <div class="meter"><i id="mb" style="width:${G.left / total * 100}%"></i></div>
  <div id="ask">${spTurnCard()}</div>
  ${G.ai ? `<div class="drops">${G.drops.map((_, k) => `<i class="${k < G.dk ? 'done' : ''}"></i>`).join('')}</div>` : ''}
  <button class="btn gold" onclick="spReveal()">לחשוף את המרגל</button>`);
  timer(G.left, l => {
    G.left = l;
    const t = $('#tm'); if (t) { t.textContent = mmss(l); t.className = 'timer' + (l <= 10 ? ' low' : ''); }
    const m = $('#mb'); if (m) m.style.width = (l / total * 100) + '%';
    const x = $('#nx'); if (x) x.textContent = nx(l);
    if (G.drops[G.dk] != null && l <= G.drops[G.dk] && l > 0) { stopTimer(); setTimeout(spDrop, 0); }
  }, () => toast('נגמר הזמן! מצביעים'));
}
function spNextQ(same) {
  const t = G.turn;
  G.turn = same ? { from: t.from, to: t.to, q: draw('spyAsk', window.SPY_ASK) } : spyTurn(S.players, t.to, t.from);
  G.qn++; beep(same ? 700 : 900, .08);
  const a = $('#ask'); if (a) a.innerHTML = spTurnCard();
}
const spTurnCard = () => spyTurnHtml(esc(G.turn.from), `את <b>${esc(G.turn.to)}</b>`, G.turn.q, `<div class="two"><button class="btn ghost" onclick="spNextQ(1)">שאלה אחרת</button><button class="btn" onclick="spNextQ(0)">ענו, לשאלה הבאה</button></div>`);
// הודעה סודית: האפליקציה בוחרת שחקן באקראי. אם זה המרגל הוא מקבל רמז, אחרת מלכודת. אף אחד לא יודע מה קיבל השני.
function spDrop() {
  const last = G.dk === G.drops.length - 1;
  const spyTurn = (last && !G.got) || Math.random() < (G.spyIdx.length > 1 ? .5 : .4);
  let who;
  if (spyTurn) { who = rnd(G.spyIdx); G.got++; G.intel = spyIntel(G.place, G.hk++, G.opts); }
  else { const others = S.players.map((_, i) => i).filter(i => !G.spyIdx.includes(i)); const [p, b] = fairNext(others, G.bag, G.cur); G.cur = p; G.bag = b; who = p; G.intel = draw('spyTrap', window.SPY_TRAPS || ['שאל/י מישהו שאלה ממש ספציפית']); }
  G.dk++; G.dw = who;
  beep(1200, .08); setTimeout(() => beep(1500, .12), 120); buzz([80, 60, 80]);
  render(`${bar('המרגל')}<div class="card g dossier drop">${spyStamp('הודעה סודית')}<div class="env">✉️</div><p class="hint">יש הודעה סודית בשביל</p><div class="q huge">${esc(S.players[who])}</div><p class="hint">הטיימר עצר. רק ${esc(S.players[who])} מסתכל/ת.</p></div>
  <button class="btn" onclick="spDropShow()">זה אני, לפתוח</button>`);
}
function spDropShow() {
  const isSpy = G.spyIdx.includes(G.dw);
  render(`${bar('המרגל')}<div class="card g dossier intel">${spyStamp('לעיניך בלבד')}<span class="who">${esc(S.players[G.dw])}</span>${spyIntelHtml(G.intel, isSpy)}</div>
  <button class="btn" onclick="spTalk()">הסתרתי, ממשיכים לחקור</button>`);
}
function spReveal() {
  stopTimer(); SFX.reveal();
  const names = G.spyIdx.map(i => S.players[i]);
  render(`${bar('המרגל')}<div class="card g dossier spy-rev">${spyStamp('נחשף')}${SPY_ICON}<p class="hint">${names.length > 1 ? 'המרגלים היו' : 'המרגל היה'}</p><div class="q huge">${names.map(esc).join(' ו')}</div>
  <p class="hint">והמקום היה</p><div class="q place">${esc(G.place)}</div>${G.ai && G.got ? `<p class="hint">המרגל קיבל ${G.got} ${G.got === 1 ? 'רמז' : 'רמזים'} מהמפקדה</p>` : ''}</div>
  <button class="btn gold" onclick="spSettings()">סיבוב חדש</button>`);
}

/* ===== אמת ושקר: "שולחן הבלוף" (body.ttx) =====
   בתורו כל שחקן מקבל 2 קלפי נושא, בוחר בסוד על איזה יספר אמת ועל איזה בלוף, ומספר את שניהם כאילו הם אמת.
   כל השאר מצביעים בסוד איזה סיפור הוא הבלוף. ניקוד: המספר +1 על כל מי שנפל בפח (+1 בונוס אם עבד על כולם),
   מי שזיהה את הבלוף +1. בסוף מכתירים את אלופ/ת הבלוף. */
const TL_DEF = { cats: [], rounds: 1 };
const TL_L = ['א', 'ב'], TL_SUIT = ['♠', '♥'];
const tlCats = () => window.TL_CATS || [{ id: 'all', n: 'נושאים', ic: '🃏', q: C.ttTopics || [] }];
const tlCat = id => tlCats().find(c => c.id === id) || tlCats()[0];
function tlList(sel) { const all = tlCats(), use = sel && sel.length ? all.filter(c => sel.includes(c.id)) : all; return (use.length ? use : all).flatMap(c => c.q.map(l => c.id + '#' + l)); }
const tlKey = sel => 'tl:' + (sel && sel.length ? sel.slice().sort().join(',') : 'all');
function tlToggle(sel, id) { if (id === 'all') return []; sel = sel.includes(id) ? sel.filter(x => x !== id) : [...sel, id]; return sel.length === tlCats().length ? [] : sel; }
// שני קלפים שונים מהחפיסות שנבחרו
function tlPair(sel) {
  const k = tlKey(sel), l = tlList(sel), a = lkParse(draw(k, l));
  let b = lkParse(draw(k, l)); if (b.q === a.q) b = lkParse(draw(k, l));
  return [a, b];
}
function tlChips(sel, on) {
  return `<div class="tr-cats tl-cats"><button class="${sel.length ? '' : 'on'}" onclick="${on('all')}">🎲 הכול</button>${tlCats().map(c => `<button class="${sel.includes(c.id) ? 'on' : ''}" onclick="${on(c.id)}">${c.ic} ${c.n}</button>`).join('')}</div>`;
}
// קלף משחק. o: on (לחיצה), cls, tag ('t' אמת / 'l' בלוף, רק למספר), stamp ('t'/'l' בחשיפה), foot (שורה תחתונה)
function tlPC(i, c, o = {}) {
  const tg = o.on ? 'button' : 'div', ct = tlCat(c.cat);
  return `<${tg} class="tl-pc s${i} ${o.cls || ''}" ${o.on ? `onclick="${o.on}" type="button"` : ''}>
  <span class="ix">${TL_L[i]}<i>${TL_SUIT[i]}</i></span><span class="ix r">${TL_L[i]}<i>${TL_SUIT[i]}</i></span>
  <small class="tl-cat">${ct.ic} ${ct.n}</small><b>${esc(c.q)}</b>
  ${o.tag ? `<em class="tl-tag ${o.tag}">${o.tag === 't' ? '✓ אמת' : '🎭 בלוף'}</em>` : ''}
  ${o.stamp ? `<span class="tl-stamp ${o.stamp}">${o.stamp === 't' ? 'אמת' : 'שקר'}</span>` : ''}${o.foot || ''}</${tg}>`;
}
const tlBacks = () => `<div class="tl-pair backs">${[0, 1].map(i => `<div class="tl-pc back s${i}"><span class="tl-bk"><i>${TL_SUIT[i]}</i></span></div>`).join('')}</div>`;
const TL_ART = `<svg class="tl-art" viewBox="0 0 200 120" aria-hidden="true"><defs><radialGradient id="tlL" cx=".5" cy="0" r="1"><stop offset="0" stop-color="#ffe7a8" stop-opacity=".55"/><stop offset="1" stop-color="#ffe7a8" stop-opacity="0"/></radialGradient><linearGradient id="tlG" x1="0" x2="1"><stop offset="0" stop-color="#9c6b28"/><stop offset=".5" stop-color="#ffe3a3"/><stop offset="1" stop-color="#9c6b28"/></linearGradient></defs>
  <path d="M60 0h80l40 120H20z" fill="url(#tlL)"/>
  <g transform="rotate(-14 84 84)"><rect x="52" y="26" width="58" height="82" rx="8" fill="#fbf5e6" stroke="url(#tlG)" stroke-width="2.5"/><text x="60" y="44" font-family="Secular One,Heebo,sans-serif" font-size="15" fill="#13261d">א</text><text x="81" y="77" text-anchor="middle" font-size="26" fill="#13261d">♠</text></g>
  <g transform="rotate(12 116 84)"><rect x="90" y="24" width="58" height="82" rx="8" fill="#fbf5e6" stroke="url(#tlG)" stroke-width="2.5"/><text x="98" y="42" font-family="Secular One,Heebo,sans-serif" font-size="15" fill="#b3122e">ב</text><text x="119" y="75" text-anchor="middle" font-size="26" fill="#b3122e">♥</text></g>
  <g class="tl-chipst"><ellipse cx="160" cy="108" rx="18" ry="6" fill="#7a0f22"/><rect x="142" y="100" width="36" height="8" fill="#b3122e"/><ellipse cx="160" cy="100" rx="18" ry="6" fill="#d8263f" stroke="#fff" stroke-width="2" stroke-dasharray="4 5"/>
  <ellipse cx="40" cy="110" rx="16" ry="5.5" fill="#8a6a12"/><rect x="24" y="103" width="32" height="7" fill="#c99a2e"/><ellipse cx="40" cy="103" rx="16" ry="5.5" fill="#f5c84a" stroke="#fff" stroke-width="2" stroke-dasharray="4 5"/></g></svg>`;
// לוח ז׳יטונים: list = [[מפתח, שם מוגן]]
function tlBoard(list, pts, me) {
  const all = list.map(([k, n]) => [k, n, pts[k] || 0]).sort((a, b) => b[2] - a[2]);
  return `<div class="scores tl-board">${all.map(([k, n, p], i) => `<span class="sc ${k === me ? 'me' : ''}">${i === 0 && p ? '👑 ' : ''}${n}<em>${p}</em></span>`).join('')}</div>`;
}
// חישוב תור: votes = {מצביע: אינדקס הקלף שלדעתו בלוף}. truth = אינדקס קלף האמת
function tlScore(pts, st, teller, truth, votes) {
  const ids = Object.keys(votes), fooled = ids.filter(v => votes[v] === truth), right = ids.filter(v => votes[v] !== truth);
  const perfect = ids.length >= 2 && fooled.length === ids.length;
  pts[teller] = (pts[teller] || 0) + fooled.length + (perfect ? 1 : 0);
  right.forEach(v => pts[v] = (pts[v] || 0) + 1);
  st.fool[teller] = (st.fool[teller] || 0) + fooled.length;
  right.forEach(v => st.det[v] = (st.det[v] || 0) + 1);
  return { fooled, right, perfect };
}
// כרטיס החשיפה: שני הקלפים עם חותמת ומי הצביע על כל אחד
function tlRevCards(cards, truth, votes, name) {
  return `<div class="tl-pair rev">${cards.map((c, i) => tlPC(i, c, { cls: 'tl-flip ' + (i === truth ? 'is-t' : 'is-l'), stamp: i === truth ? 't' : 'l',
    foot: `<span class="tl-who">${Object.keys(votes).filter(v => votes[v] === i).map(name).join(' · ')}</span>` })).join('')}</div>`;
}
function tlRevHead(res, tellerName) {
  return res.perfect ? `<div class="tl-res big">🎭 בלוף מושלם! ${tellerName} עבד/ה על כולם<small>+${res.fooled.length + 1} כולל בונוס</small></div>`
    : res.fooled.length ? `<div class="tl-res">${tellerName} עבד/ה על ${res.fooled.length}! <small>+${res.fooled.length} ל${tellerName}${res.right.length ? ` · +1 לכל מי שזיהה` : ''}</small></div>`
    : `<div class="tl-res caught">🔍 כולם עלו על הבלוף!<small>+1 לכל מי שזיהה</small></div>`;
}
// טקס סיום: אלופ/ת הבלוף + שני פרסים צדדיים
function tlEndHtml(list, pts, st) {
  const all = list.map(([k, n]) => [k, n, pts[k] || 0]).sort((a, b) => b[2] - a[2]);
  const best = all.length ? all[0][2] : 0, champs = best ? all.filter(x => x[2] === best) : [];
  const top = m => { const r = list.map(([k, n]) => [n, m[k] || 0]).filter(x => x[1]).sort((a, b) => b[1] - a[1]); return r.length ? r.filter(x => x[1] === r[0][1]) : []; };
  const liar = top(st.fool), eye = top(st.det);
  const pod = all.slice(0, 3), order = [1, 0, 2].filter(i => pod[i]);
  return `<div class="card g tl-end">${TL_ART}<span class="who">${champs.length > 1 ? 'תיקו על הכתר!' : '👑 אלופ/ת הבלוף של הערב'}</span>
  <div class="q huge">${champs.length ? champs.map(x => x[1]).join(' ו') : 'אף אחד'}</div>${best ? `<p class="hint">${best} ז׳יטונים</p>` : ''}
  <div class="tl-pod">${order.map(i => `<div class="p${i}"><span>${pod[i][1]}</span><i>${pod[i][2]}</i><em>${i + 1}</em></div>`).join('')}</div>
  <div class="tl-awards">${liar.length ? `<div><span>🎭</span><b>השקרן/ית הכי משכנע/ת</b><small>${liar.map(x => x[0]).join(', ')} · עבד/ה על ${liar[0][1]}</small></div>` : ''}
  ${eye.length ? `<div><span>🔍</span><b>העין החדה</b><small>${eye.map(x => x[0]).join(', ')} · ${eye[0][1]} זיהויים</small></div>` : ''}</div></div>`;
}
const TL_HOW = `<ol class="tl-how"><li>מי שבתור מקבל/ת <b>2 קלפי נושא</b> ובוחר/ת בסוד: על אחד מספרים <b>אמת</b>, על השני ממציאים <b>בלוף</b>.</li><li>מספרים את שני הסיפורים, כאילו שניהם אמת.</li><li>כל השאר מצביעים בסוד: איזה סיפור הוא הבלוף?</li><li>חושפים! <b>+1</b> למספר/ת על כל מי שנפל בפח, <b>+1</b> לכל מי שזיהה.</li></ol>`;

function twoTruths() { G = { id: 'tt', cfg: Object.assign({}, TL_DEF, LS.get('tlCfg', {})) }; tlSetup(); }
function tlSet(k, v) { if (k === 'cat') G.cfg.cats = tlToggle(G.cfg.cats, v); else G.cfg[k] = v; LS.set('tlCfg', G.cfg); tlSetup(); }
function tlSetup() {
  const c = G.cfg, n = S.players.length;
  render(`${bar('אמת ושקר')}
  <div class="card g tl-hero">${TL_ART}<b class="tl-logo">אמת <i>ושקר</i></b><small>שני קלפים. סיפור אחד אמיתי, אחד בלוף. ${tlList(c.cats).length} קלפים</small></div>
  <button class="btn gold" onclick="tlStart()">🃏 לחלק קלפים</button>
  <details class="cbox cfg" ${CFG_OPEN ? 'open' : ''} ontoggle="CFG_OPEN=this.open"><summary>⚙️ הגדרות · ${c.rounds} ${c.rounds === 1 ? 'תור' : 'תורות'} לשחקן · ${c.cats.length ? c.cats.length + ' נושאים' : 'כל הנושאים'}</summary>
  <h2 class="sec">נושאים</h2>${tlChips(c.cats, id => `tlSet('cat','${id}')`)}
  <h2 class="sec">כמה תורות לכל שחקן?</h2><div class="opts" style="justify-content:flex-start">${[1, 2, 3].map(k => `<button class="${c.rounds === k ? 'on' : ''}" onclick="tlSet('rounds',${k})">${k}</button>`).join('')}<span class="hint" style="align-self:center">${n * c.rounds} תורות בסך הכול</span></div></details>
  <details class="cbox tl-howbox"><summary>איך משחקים?</summary>${TL_HOW}</details>`);
}
function tlStart() { Object.assign(G, { pts: {}, st: { fool: {}, det: {} }, n: 0, order: shuffle(S.players) }); G.total = G.order.length * G.cfg.rounds; tlTurn(); }
function tlTurn() {
  if (G.n >= G.total) return tlEnd();
  gate('tt', 'card', () => {
    const k = G.n % G.order.length, teller = G.order[k];
    Object.assign(G, { teller, cards: tlPair(G.cfg.cats), swap: 0, truth: null, votes: {}, vi: 0, res: null, ph: 'pass',
      voters: G.order.slice(k + 1).concat(G.order.slice(0, k)) });
    G.n++; tlRender();
  });
}
function tlPick(i) { G.truth = i; SFX.flip(); buzz(20); tlRender(); }
function tlSwap() { if (G.swap) return; G.swap = 1; G.truth = null; G.cards = tlPair(G.cfg.cats); SFX.flip(); tlRender(); }
function tlVote(i) {
  G.votes[G.voters[G.vi]] = i; G.vi++; beep(760, .06); buzz(25);
  G.ph = G.vi < G.voters.length ? 'vpass' : 'drum'; tlRender();
}
function tlReveal() {
  G.res = tlScore(G.pts, G.st, G.teller, G.truth, G.votes); G.ph = 'rev';
  SFX.reveal(); buzz([60, 40, 120]);
  setTimeout(() => { if (G.res && G.res.perfect) fxConfetti(50); else if (G.res && G.res.fooled.length) SFX.boing(); else SFX.stamp(); }, 700);
  tlRender();
}
function tlRender() {
  const p = esc(G.teller), ph = G.ph, list = S.players.map(x => [x, esc(x)]);
  const dots = `<div class="tr-dots">${Array.from({ length: G.total }, (_, k) => `<i class="${k < G.n - 1 || (k === G.n - 1 && ph === 'rev') ? 'done' : ''} ${k === G.n - 1 ? 'cur' : ''}"></i>`).join('')}</div>`;
  let body = '', btns = '';
  if (ph === 'pass') {
    body = `<div class="card g tl-turn"><span class="who">🃏 תור ${G.n} מתוך ${G.total}</span><p class="hint">מעבירים את הטלפון ל־</p><div class="q huge">${p}</div><p class="hint">ורק ${p} מסתכל/ת על המסך 🤫</p>${tlBacks()}</div>`;
    btns = `<button class="btn gold" onclick="G.ph='pick';tlRender()">אני ${p}, להציץ בקלפים</button>`;
  } else if (ph === 'pick') {
    const t = G.truth;
    body = `<div class="card g tl-turn"><span class="who">🤫 רק ${p} רואה את זה</span><div class="q">על איזה קלף תספר/י את <u>האמת</u>?</div>
    <div class="tl-pair">${G.cards.map((c, i) => tlPC(i, c, { on: `tlPick(${i})`, cls: t == null ? '' : i === t ? 'pk-t' : 'pk-l', tag: t == null ? '' : i === t ? 't' : 'l' })).join('')}</div>
    <p class="hint">${t == null ? 'לוחצים על קלף האמת. על השני ממציאים סיפור משכנע' : `על קלף ${TL_L[t]} אמת, ועל קלף ${TL_L[1 - t]} בלוף. תכינו סיפור טוב 😏`}</p></div>`;
    btns = `<button class="btn gold" ${t == null ? 'disabled' : ''} onclick="G.ph='tell';tlRender()">🔒 נעלתי, להסתיר ולספר</button>${G.swap ? '' : `<button class="btn ghost" onclick="tlSwap()">🔄 קלפים אחרים (פעם אחת)</button>`}`;
  } else if (ph === 'tell') {
    body = `<div class="card g tl-turn"><span class="who">🎤 ${p} מספר/ת</span><div class="q">שני סיפורים, אחד מהם בלוף</div>
    <div class="tl-pair">${G.cards.map((c, i) => tlPC(i, c)).join('')}</div>
    <p class="hint">${p} מספר/ת על קלף א ואז על קלף ב, בביטחון מלא. אסור לשאול, רק להקשיב טוב 👀</p></div>`;
    btns = `<button class="btn gold" onclick="G.ph='vpass';tlRender()">🗳️ סיימנו לשמוע, להצבעה סודית</button>`;
  } else if (ph === 'vpass' || ph === 'vote') {
    const who = esc(G.voters[G.vi]);
    const prog = `<div class="lk-prog">${G.voters.map((v, i) => `<i class="${i < G.vi ? 'done' : i === G.vi ? 'cur' : ''}"></i>`).join('')}</div>`;
    body = ph === 'vpass' ? `<div class="card g tl-turn"><span class="who">🗳️ הצבעה סודית · ${G.vi}/${G.voters.length}</span>${prog}<p class="hint">${G.vi ? 'מעבירים את הטלפון ל' : 'הטלפון עובר ל'}</p><div class="q huge">${who}</div><p class="hint">בלי להציץ 🙈</p></div>`
      : `<div class="card g tl-turn"><span class="who">🤫 ${who} מצביע/ה</span><div class="q">איזה סיפור של ${p} הוא <u>הבלוף</u>?</div>
      <div class="tl-pair">${G.cards.map((c, i) => tlPC(i, c, { on: `tlVote(${i})`, cls: 'vote' })).join('')}</div><p class="hint">לוחצים על הקלף שלדעתך הומצא</p></div>`;
    if (ph === 'vpass') btns = `<button class="btn gold" onclick="G.ph='vote';tlRender()">אני ${who}, להצבעה</button>`;
  } else if (ph === 'drum') {
    body = `<div class="card g tl-turn tl-drum"><span class="who">כל הקולות בפנים</span><div class="q">מה ${p} המציא/ה?</div>${tlBacks()}<p class="hint">מחזירים את הטלפון למרכז השולחן</p></div>`;
    btns = `<button class="btn gold tl-go" onclick="tlReveal()">🃏 לחשוף את הקלפים</button>`;
  } else {
    const last = G.n >= G.total;
    body = dots + `<div class="card g tl-turn">${tlRevHead(G.res, p)}${tlRevCards(G.cards, G.truth, G.votes, esc)}</div>` + tlBoard(list, G.pts);
    btns = `<button class="btn gold" onclick="tlTurn()">${last ? '👑 להכתרה' : 'התור הבא'}</button>${last ? '' : `<button class="btn ghost" onclick="tlEnd()">סיום והכתרה</button>`}`;
  }
  render(`${bar('אמת ושקר')}${ph === 'rev' ? '' : dots}${ph === 'rev' || ph === 'pass' ? '' : tlBoard(list, G.pts)}${body}${btns}`);
}
function tlEnd() {
  render(`${bar('אמת ושקר')}${tlEndHtml(S.players.map(x => [x, esc(x)]), G.pts, G.st)}${tlBoard(S.players.map(x => [x, esc(x)]), G.pts)}
  <button class="btn gold" onclick="tlStart()">עוד משחק!</button><button class="btn ghost" onclick="tlSetup()">הגדרות</button>`);
  fxWin(true);
}


/* ================= זוגות 18+ ================= */
/* עיצוב "אחרי חצות" (body.spicy): קטיפה בורדו, מסגרות ארט־דקו בזהב, מסכת נשף. גוון לפי רמה (data-heat) */
const HEAT = ['פלרטטני', 'חם', 'נועז'];
const HEAT_D = ['מבטים, לחישות ונשיקות', 'מגע, מסאז׳ים ובגדים שיורדים', 'בלי בלמים, בתוך הגבולות שלכם'];
const SP_FLAME = 'M12 2c1 4 5 6 5 11a5 5 0 0 1-10 0c0-2.2 1-3.6 2-4.8.3 1.6 1 2.6 2 3.1C10.6 8.2 11 5 12 2z';
const spFlames = k => `<span class="sp-fl">${[0, 1, 2].map(i => `<svg viewBox="0 0 24 24" class="${i <= k ? 'on' : ''}"><path d="${SP_FLAME}"/></svg>`).join('')}</span>`;
const SP_MASK = `<svg viewBox="0 0 160 90" aria-hidden="true"><defs><linearGradient id="spG" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stop-color="#ffe3a3"/><stop offset=".5" stop-color="#e6b66a"/><stop offset="1" stop-color="#9c6b28"/></linearGradient></defs>
  <path class="sp-feather" d="M124 30c10-22 26-28 30-26-6 6-10 16-20 28 8-6 14-6 18-4-8 4-14 10-24 12z" fill="#b0174f" stroke="url(#spG)" stroke-width="1.6"/>
  <path d="M80 34c-14-14-40-20-62-10-6 3-8 10-4 18 6 14 22 22 38 20 12-1 20-8 28-16 8 8 16 15 28 16 16 2 32-6 38-20 4-8 2-15-4-18-22-10-48-4-62 10z" fill="#3a0a1d" stroke="url(#spG)" stroke-width="3"/>
  <path d="M30 42c6-8 22-10 30-2-4 8-12 12-20 11-6 0-10-4-10-9zM130 42c-6-8-22-10-30-2 4 8 12 12 20 11 6 0 10-4 10-9z" fill="#120409" stroke="url(#spG)" stroke-width="2"/>
  <g fill="url(#spG)"><circle cx="80" cy="50" r="2.6"/><circle cx="20" cy="30" r="1.8"/><circle cx="140" cy="30" r="1.8"/><circle cx="46" cy="64" r="1.6"/><circle cx="114" cy="64" r="1.6"/></g>
  <path class="sp-tw" d="M14 10l1.6 3.8 3.8 1.6-3.8 1.6L14 20.8l-1.6-3.8-3.8-1.6 3.8-1.6z" fill="#ffe3a3"/><path class="sp-tw t2" d="M98 4l1.2 2.8 2.8 1.2-2.8 1.2L98 12l-1.2-2.8L94 8l2.8-1.2z" fill="#ffe3a3"/></svg>`;
/* חבל קטיפה בכניסה לחדר: שני עמודי זהב וחבל אדום */
const SP_ROPE = `<div class="sp-rope" aria-hidden="true"><svg viewBox="0 0 260 120"><defs><linearGradient id="spP" x1="0" x2="1"><stop offset="0" stop-color="#8a5a1c"/><stop offset=".45" stop-color="#ffe3a3"/><stop offset="1" stop-color="#8a5a1c"/></linearGradient><linearGradient id="spR" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e0315f"/><stop offset="1" stop-color="#6e0c31"/></linearGradient></defs>
  <ellipse cx="130" cy="112" rx="120" ry="6" fill="#000" opacity=".35"/>
  <g><rect x="28" y="28" width="10" height="78" rx="4" fill="url(#spP)"/><circle cx="33" cy="22" r="9" fill="url(#spP)"/><ellipse cx="33" cy="106" rx="20" ry="5" fill="url(#spP)"/></g>
  <g><rect x="222" y="28" width="10" height="78" rx="4" fill="url(#spP)"/><circle cx="227" cy="22" r="9" fill="url(#spP)"/><ellipse cx="227" cy="106" rx="20" ry="5" fill="url(#spP)"/></g>
  <path class="sp-swag" d="M38 38Q130 98 222 38" fill="none" stroke="url(#spR)" stroke-width="9" stroke-linecap="round"/>
  <path d="M38 38Q130 98 222 38" fill="none" stroke="#ff8fb0" stroke-width="1.6" stroke-dasharray="2 9" opacity=".6"/>
  <g transform="translate(130 50)"><circle r="17" fill="#120409" stroke="url(#spP)" stroke-width="2.4"/><text y="6" text-anchor="middle" direction="ltr" unicode-bidi="bidi-override" font-family="Secular One,Heebo,sans-serif" font-size="16" fill="#ffe3a3">18+</text></g></svg></div>`;
/* סמל לכל סוג קלף (בגב הקלף ההפוך) */
const SP_KIND_ART = {
  t: '<path d="M4 13c4-6 10-7 14-4 4-3 10-2 14 4-4 4-9 7-14 7S8 17 4 13z" fill="#b0174f" stroke="#e6b66a" stroke-width="1.4"/><path d="M4 13q14 3 28 0" stroke="#3a0a1d" stroke-width="1.6" fill="none"/>',
  d: `<path d="${SP_FLAME}" transform="translate(6 2) scale(1)" fill="#b0174f" stroke="#e6b66a" stroke-width="1.2"/>`,
  c: '<circle cx="14" cy="14" r="8" fill="none" stroke="#e6b66a" stroke-width="2.6"/><circle cx="22" cy="14" r="8" fill="none" stroke="#e0315f" stroke-width="2.6"/>',
  m: '<path d="M10 4h16M10 26h16M12 4c0 7 10 7 10 11s-10 4-10 11M24 4c0 7-10 7-10 11s10 4 10 11" fill="none" stroke="#e6b66a" stroke-width="2" stroke-linecap="round"/><path d="M14 23q4-3 8 0v2h-8z" fill="#e0315f"/>',
  f: '<circle cx="18" cy="11" r="6" fill="#120409" stroke="#e6b66a" stroke-width="2"/><path d="M15 15l-3 12h12l-3-12" fill="#120409" stroke="#e6b66a" stroke-width="2" stroke-linejoin="round"/>'
};
const spKind = k => `<svg class="sp-kind" viewBox="0 0 36 30" aria-hidden="true">${SP_KIND_ART[k] || ''}</svg>`;
const spBack = () => `<div class="back"><span class="sp-deco"></span>${SP_MASK}<b>18+</b><span>אחרי חצות</span><small>לחצו לשליפת קלף</small></div>`;
/* מי עונה ומי שואל באמת/חובה זוגי. a = מי שבתור, b = בן/בת הזוג (שמות כבר מוגנים), ga/gb = מין */
function roleLine(k, a, b, ga, gb) {
  return k === 't' ? `<b>${a}</b> ${gx('{עונה|עונה}', ga)}, <b>${b}</b> ${gx('{שואל|שואלת}', gb)}`
    : k === 'm' ? `המשימה של <b>${a}</b>, <b>${b}</b> ${gx('{שומר|שומרת}', gb)} שהיא מתקיימת`
    : `<b>${a}</b> ${gx('{מבצע|מבצעת}', ga)}, <b>${b}</b> ${gx('{מקריא|מקריאה}', gb)}`;
}
const KIND = { t: 'אמת', d: 'חובה', c: 'אתגר לשניכם', f: 'התאמת פנטזיות', m: 'משימת טיזינג' };
const SP_MIS_LEN = 3;
/* סוג הקלף הבא: כל 6 קלפים פנטזיה, באמצע משימת טיזינג (אם אין כבר אחת פעילה) */
const spKindPick = (n, L, misOn) => n % 6 === 0 ? 'f' : n % 6 === 3 && L.m && !misOn ? 'm' : rnd(['t', 't', 'd', 'd', 'd', 'c']);
/* באנר המשימה הפעילה */
const spMisBar = m => m && m.left > 0 ? `<div class="sp-mis"><span class="tag km">⏳ משימה של ${m.who}</span><p>${m.q}</p><small>${m.left === 1 ? 'קלף אחרון' : `עוד ${m.left} קלפים`}</small></div>` : '';
let SP = { safe: LS.get('safe', 'אננס'), lvl: 0, turn: 0, n: 0, kept: 0, mis: null };

function spicyGate() {
  S.mode = 'spicy';
  if (LS.get('age18s', false)) return spicySetup();
  render(`${barHome('זוגות 18+')}<div class="card s sp-gate">${SP_ROPE}<div class="q">החדר הזה רק לגיל 18 ומעלה</div>
  <ul class="sp-rules"><li>שניכם מעל גיל 18 ושניכם רוצים לשחק</li><li>על כל קלף אפשר לדלג, בלי הסבר ובלי לחץ</li><li>מילת ביטחון אחת עוצרת הכול, בכל רגע</li></ul></div>
  <button class="btn" onclick="LS.set('age18s',true);LS.set('age18',true);spicySetup()">שנינו מעל 18, נכנסים</button>
  <button class="btn ghost" onclick="go(home)">לא עכשיו</button>
  <p class="lg-agree">בכניסה אתם מאשרים את <button onclick="legalSheet('terms')">תנאי השימוש</button></p>`);
}
function spicySetup() {
  S.mode = 'spicy';
  const [a, b] = S.couple;
  render(`${barHome('אחרי חצות')}<div class="sp-hero">${SP_MASK}<b>אחרי חצות</b><small>2 משחקים לזוגות: החפיסה וסולמות ופיתויים · ${C.spicy.reduce((s, l) => s + Object.values(l).reduce((x, v) => x + v.length, 0), 0)} קלפים</small></div>
  <p class="note">השמות שלכם (ומי גבר ומי אישה, בשביל הלשון בקלפים), ומילת ביטחון אחת: מי שאומר אותה, הכול עוצר, בלי שאלות.</p>
  <h2 class="sec">שם ראשון</h2><input id="n1" class="inp" value="${esc(a)}" placeholder="שם" maxlength="16" autocomplete="off">${gSel(0)}
  <h2 class="sec">שם שני</h2><input id="n2" class="inp" value="${esc(b)}" placeholder="שם" maxlength="16" autocomplete="off">${gSel(1)}
  <h2 class="sec">מילת ביטחון</h2><input id="sw" class="inp" value="${esc(SP.safe)}" maxlength="16" autocomplete="off">
  <button class="btn" onclick="spSave()">המשך</button>`);
}
function spSave() {
  const a = $('#n1').value.trim(), b = $('#n2').value.trim(), w = $('#sw').value.trim();
  if (!a) return shake($('#n1')); if (!b || a === b) return shake($('#n2')); if (!w) return shake($('#sw'));
  if (!gOk()) return;
  S.couple = [a, b]; LS.set('couple', S.couple); SP.safe = w; LS.set('safe', w); SP.mis = null;
  SP.pick = [0, 0]; SP.lvl = 0; go(spChoice);
}
const spHeatBtns = (on, fn) => HEAT.map((h, k) => `<button class="choice heat${k} ${on === k ? 'picked' : ''}" onclick="${fn(k)}">${spFlames(k)}<b>${h}</b><small>${HEAT_D[k]}</small></button>`).join('');
function spPick(i) {
  render(`${barHome('בוחרים רמה בסתר')}<div class="card s"><span class="who">${esc(S.couple[i])}</span><div class="q">עד כמה חם בא לך הערב?</div>
  <p class="hint">הבחירה סודית. משחקים ברמה הנמוכה מבין שניכם, כך שאף אחד לא נדחף מעבר למה שנוח לו.</p>
  <div class="choices sp-heat">${spHeatBtns(null, k => `spChoose(${i},${k})`)}</div></div>`);
}
function spChoose(i, k) {
  SP.pick[i] = k;
  if (i === 0) return pass(S.couple[1], 'בוחרים רמה בסתר', () => spPick(1));
  SP.lvl = Math.min(SP.pick[0], SP.pick[1]);
  render(`${barHome('אחרי חצות')}<div class="card s"><p class="hint">משחקים הערב ברמה</p>${spFlames(SP.lvl)}<div class="q huge">${HEAT[SP.lvl]}</div>
  <p class="hint">מילת הביטחון: <b>${esc(SP.safe)}</b>. אפשר לרדת רמה בכל רגע.</p></div>
  <button class="btn" onclick="go(spDeck)">לחפיסה</button>`);
}
/* אחרי חצות: שני משחקים. החפיסה, ולוח סולמות ופיתויים (ladder.js) */
function spChoice() {
  if (!S.couple[0] || SP.pick == null) return spicySetup();
  const sv = LS.get('ld', null);
  render(`${barHome('אחרי חצות')}<div class="sp-hero">${SP_MASK}<b>מה משחקים הערב?</b><small>שני משחקים, אותה חפיסה נועזת · מילת ביטחון: ${esc(SP.safe)}</small></div>
  <div class="sp-games">
    <button class="sp-g" onclick="SP.back=0;go(spDeck)"><span>🃏</span><b>החפיסה</b><small>מרימים קלף, והאפליקציה מגרילה: אמת, חובה, אתגר לשניכם, פנטזיה או משימה</small></button>
    <button class="sp-g" onclick="SP.back='ld';go(ladder)"><span>🎲</span><b>סולמות ופיתויים</b><small>לוח של 50 משבצות. סולם = מפנקים ומטפסים, נחש = עומדים בפיתוי או מחליקים${sv && sv.pos ? ' · יש משחק שמור' : ''}</small></button>
  </div>
  <button class="btn ghost" onclick="spicySetup()">לשנות שמות או מילת ביטחון</button>`);
}
function spBar() {
  return `<header class="bar"><button class="icon" onclick="go(spChoice)" aria-label="יציאה">→</button><h1>אחרי חצות</h1><button class="pill stop" onclick="spStop()">עצירה</button></header>`;
}
function spDeck() {
  if (!S.couple[0] || SP.pick == null) return spicySetup();
  render(`${spBar()}${spMisBar(SP.mis)}<div class="deck" onclick="spDraw()">${spBack()}</div>
  <p class="hint" style="text-align:center">מרימים קלף: אמת, חובה, אתגר לשניכם, פנטזיה או משימה. מילת ביטחון: ${esc(SP.safe)}</p>`);
}
function spDraw() {
  gate('spicy', 'card', () => {
    SP.n++;
    const L = C.spicy[SP.lvl];
    const kind = spKindPick(SP.n, L, SP.mis && SP.mis.left > 0);
    SP.kind = kind; SP.q = draw('sp' + SP.lvl + kind, L[kind]);
    if (kind === 'f') { SP.fx = []; return spFantasyIntro(); }
    const who = kind === 'c' ? 'שניכם' : S.couple[SP.turn];
    render(`${spBar()}${spMisBar(SP.mis)}<div class="flip" id="fl" onclick="this.classList.add('open')"><div class="inner">
      <div class="face fb">${spKind(kind)}<span class="tag k${kind}">${KIND[kind]}</span><b>${esc(who)}</b>${kind === 'c' ? '' : `<small>${roleLine(kind, esc(S.couple[SP.turn]), esc(S.couple[1 - SP.turn]), S.cg[SP.turn], S.cg[1 - SP.turn])}</small>`}<small>לחצו להפוך</small></div>
      <div class="face ff"><span class="tag k${kind}">${KIND[kind]} · ${esc(who)}</span>${kind === 'm' ? `<p class="hint">לשלושת הקלפים הבאים</p>` : ''}<div class="q">${esc(kind === 'c' ? gx(SP.q) : gc(SP.q, SP.turn))}</div>${kind === 'c' ? '<div id="tm"></div>' : ''}</div>
    </div></div>
    ${kind === 'c' ? '<button class="btn ghost" id="tb" onclick="spTimer()">טיימר דקה</button>' : ''}
    <div class="two"><button class="btn ghost" onclick="spNext(0)">דילוג</button><button class="btn" onclick="spNext(1)">${kind === 'm' ? 'קיבלתי' : 'עשינו'}</button></div>`);
    swipe($('#fl'), () => spNext(0));
  });
}
function spTimer() { $('#tb').disabled = true; timer(60, l => { const t = $('#tm'); if (t) t.innerHTML = `<div class="timer ${l <= 10 ? 'low' : ''}">${mmss(l)}</div>`; }, () => toast('נגמר הזמן')); }
/* ספירה לאחור של משימה פעילה. מחזיר true אם הקלף הנוכחי הוא המשימה עצמה */
function spMisTick() {
  if (SP.kind === 'm' || !SP.mis || SP.mis.left <= 0) return;
  if (--SP.mis.left <= 0) { toast(`המשימה של ${SP.mis.name} הסתיימה`); SP.mis = null; }
}
function spNext(done) {
  stopTimer();
  spMisTick();
  if (SP.kind === 'm' && done) SP.mis = { who: esc(S.couple[SP.turn]), name: S.couple[SP.turn], q: esc(gc(SP.q, SP.turn)), left: SP_MIS_LEN };
  if (done) { SP.kept++; beep(700, .1); }
  if (SP.kind !== 'c') SP.turn = 1 - SP.turn; spDraw();
}
function swipe(el, fn) {
  if (!el) return; let x0 = null;
  el.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; el.style.transition = 'none'; }, { passive: true });
  el.addEventListener('touchmove', e => { if (x0 == null) return; const dx = e.touches[0].clientX - x0; el.style.transform = `translateX(${dx}px) rotate(${dx / 25}deg)`; }, { passive: true });
  el.addEventListener('touchend', e => {
    if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0; x0 = null; el.style.transition = ''; el.style.transform = '';
    if (Math.abs(dx) > 70) { el.classList.add(dx > 0 ? 'outR' : 'outL'); setTimeout(() => fn(dx > 0), 220); }
  });
}
function spFantasyIntro() {
  render(`${spBar()}<div class="card s"><span class="tag kf">התאמת פנטזיות</span><div class="q">כל אחד עונה בסתר</div>
  <p>תופיע פנטזיה אחת. כל אחד מסמן כן או לא בלי שהשני רואה. רק אם שניכם אמרתם כן, היא תיחשף כהתאמה.</p>
  <p class="hint">אם אין התאמה, לא נגלה מי אמר לא.</p></div>
  <button class="btn" onclick="pass(S.couple[0],'התאמת פנטזיות',()=>spFx(0))">מתחילים</button>
  <button class="btn ghost" onclick="spNext(0)">דילוג</button>`);
}
function spFx(i) {
  render(`${spBar()}<div class="card s"><span class="who">${esc(S.couple[i])} עונה בסתר</span><div class="q">${esc(gc(SP.q, i))}</div>
  <p class="hint">בא לך לנסות את זה איתי?</p></div>
  <div class="two"><button class="btn ghost" onclick="spFxA(${i},0)">לא בשבילי</button><button class="btn" onclick="spFxA(${i},1)">כן</button></div>`);
}
function spFxA(i, v) {
  SP.fx[i] = v;
  if (i === 0) return pass(S.couple[1], 'התאמת פנטזיות', () => spFx(1));
  const m = SP.fx[0] && SP.fx[1];
  if (m) { SFX.kiss(); setTimeout(() => SFX.chime(), 160); buzz([60, 40, 120]); }
  render(`${spBar()}<div class="card s match${m ? ' yes' : ''}">${m ? `<span class="tag kf">יש התאמה</span><div class="q">${esc(gx(SP.q))}</div><p class="hint">שניכם אמרתם כן. מתי מתכננים?</p>` : `<div class="q">לא הפעם</div><p class="hint">אין התאמה בפנטזיה הזאת. ממשיכים הלאה, בלי שאלות.</p>`}</div>
  <button class="btn" onclick="spNext(0)">לקלף הבא</button>`);
}
function spStop() {
  stopTimer();
  render(`${barHome('עצרנו')}<div class="card s"><div class="q">עצרנו. הכול בסדר.</div>
  <p>מילת הביטחון שלכם היא <b>${esc(SP.safe)}</b>. היא עובדת תמיד, גם באמצע קלף.</p>
  <p class="hint">רגע לנשום, לשתות מים ולשאול אחד את השני מה שלומו. ממשיכים רק אם שניכם באמת רוצים.</p></div>
  <button class="btn" onclick="${SP.back === 'ld' && G.id === 'ladder' ? 'ldView()' : 'go(spDeck)'}">ממשיכים</button>
  <button class="btn ghost" onclick="go(home)">מספיק להערב</button>`);
}


/* ================= שואו טיים ================= */
const W = C.words;
const TS = {
  cats: LS.get('ts_cats', ['mix']).filter(k => k === 'mix' || k === 'custom' || W[k]),
  sec: LS.get('ts_sec', 60), target: LS.get('ts_target', 30), pen: LS.get('ts_pen', false), blitz: LS.get('ts_blitz', true),
  custom: LS.get('ts_custom', '')
};
const tsSave = () => ['cats', 'sec', 'target', 'pen', 'blitz', 'custom'].forEach(k => LS.set('ts_' + k, TS[k]));
const customWords = () => [...new Set(TS.custom.split(/[\n,]+/).map(x => x.trim()).filter(Boolean))];
function tsUsed() { let u = LS.get('ts_used', null); if (!u || Date.now() - u.t > 12 * 3600e3) u = { t: Date.now(), w: [] }; return u; }

/* עיצוב "במה וזרקורים" (body.tsx): זרקור, מיקרופון, שלט נורות */
function tsArt(sm) {
  return `<div class="ts-art ${sm ? 'sm' : ''}" aria-hidden="true"><svg viewBox="0 0 200 150"><defs>
  <linearGradient id="tsBm" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3c4" stop-opacity=".8"/><stop offset="1" stop-color="#fff3c4" stop-opacity="0"/></linearGradient>
  <linearGradient id="tsMic" x1="0" x2="1"><stop offset="0" stop-color="#6d6d78"/><stop offset=".45" stop-color="#e9e9f2"/><stop offset="1" stop-color="#55555f"/></linearGradient></defs>
  <path class="ts-beam" d="M90 0h20l56 146H34z" fill="url(#tsBm)"/>
  <ellipse cx="100" cy="140" rx="66" ry="9" fill="#fff3c4" opacity=".4"/>
  <path d="M100 82v54" stroke="#2a2a30" stroke-width="5"/><ellipse cx="100" cy="138" rx="22" ry="5" fill="#2a2a30"/>
  <path d="M84 58q0 26 16 26t16-26" fill="none" stroke="#2a2a30" stroke-width="4"/>
  <rect x="88" y="28" width="24" height="40" rx="12" fill="url(#tsMic)"/>
  <path d="M90 40h20M89 47h22M90 54h20" stroke="#3a3a44" stroke-width="1.6" opacity=".6"/>
  <rect x="87" y="58" width="26" height="6" rx="3" fill="#c8102e"/>
  <path class="ts-st s1" d="M40 30l3 7 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z" fill="#ffd36b"/>
  <path class="ts-st s2" d="M164 46l2.4 5.4 5.6.6-4.2 3.8 1.2 5.6-5-2.9-5 2.9 1.2-5.6-4.2-3.8 5.6-.6z" fill="#ffd36b"/></svg></div>`;
}
function taspir() { G = { id: 'taspir', score: 0, round: 0, bag: [] }; tsSetup(); }
let CFG_OPEN = false;
function tsSetup() {
  const keys = Object.keys(W), mix = TS.cats.includes('mix'), cw = customWords();
  const chip = (k, label, extra = '') => `<button class="cat ${TS.cats.includes(k) ? 'on' : ''} ${extra}" onclick="tsCat('${k}')">${label}</button>`;
  render(`${bar('שואו טיים')}
  <div class="card g ts-how" style="text-align:start">${tsArt(1)}<p style="margin:4px 0"><b>מסבירים בלי להגיד את המילה, וכולם מנחשים ביחד.</b></p></div>
  <button class="btn gold" onclick="tsGo()">מתחילים</button>
  <details class="cbox cfg" ${CFG_OPEN ? 'open' : ''} ontoggle="CFG_OPEN=this.open"><summary>⚙️ הגדרות · ${tsCatTxt()} · ${TS.sec} שנ׳ · יעד ${TS.target}</summary>
  <h2 class="sec">קטגוריות</h2>
  <div class="cats">${chip('mix', 'מיקס של הכול', 'mixc')}${keys.filter(k => !W[k].adult).map(k => chip(k, W[k].name)).join('')}${chip('adult', '18+', 'adultc')}${chip('custom', 'הקטגוריה שלנו' + (cw.length ? ` (${cw.length})` : ''), 'customc')}</div>
  <details class="cbox" ${TS.cats.includes('custom') && cw.length < 5 ? 'open' : ''}><summary>הקטגוריה שלנו: כותבים מילים משלכם</summary>
  <p class="note">שמות של חברים, בדיחות פנימיות, מקומות שלכם. מילה בכל שורה או עם פסיקים. לפחות 5.</p>
  <textarea id="cw" class="inp" rows="4" placeholder="דוד של יוסי, הטיול לאילת, הפיצה של שבת..." oninput="TS.custom=this.value;tsSave()">${esc(TS.custom)}</textarea></details>
  <h2 class="sec">אורך סיבוב</h2><div class="opts">${[30, 60, 90].map(k => `<button class="${TS.sec === k ? 'on' : ''}" onclick="TS.sec=${k};tsSave();tsSetup()">${k} שנ׳</button>`).join('')}</div>
  <h2 class="sec">היעד המשותף</h2><div class="opts">${[20, 30, 50].map(k => `<button class="${TS.target === k ? 'on' : ''}" onclick="TS.target=${k};tsSave();tsSetup()">${k} נק׳</button>`).join('')}</div>
  <label class="tg"><input type="checkbox" ${TS.blitz ? 'checked' : ''} onchange="TS.blitz=this.checked;tsSave()"><span><b>סיבובי בזק</b><small>כל סיבוב רביעי: 20 שניות וניקוד כפול</small></span></label>
  <label class="tg"><input type="checkbox" ${TS.pen ? 'checked' : ''} onchange="TS.pen=this.checked;tsSave()"><span><b>מינוס על דילוג</b><small>כל דילוג מוריד נקודה</small></span></label></details>
  <details class="cbox"><summary>איך משחקים?</summary><p class="note">בכל סיבוב מישהו אחר מסביר את המילה שעל המסך במילים או בתנועות, בלי להגיד אותה, וכל השאר מנחשים. החלקה ימינה = נכון, שמאלה = דילוג. כל הניחושים נכנסים לקופה משותפת, והמטרה: להגיע ליעד בכמה שפחות סיבובים ולשבור את השיא שלכם.</p></details>`);
}
function tsCatTxt() {
  if (!TS.cats.length) return 'בלי קטגוריה';
  if (TS.cats.includes('mix')) return 'מיקס' + (TS.cats.includes('adult') ? ' + 18+' : '');
  const nm = k => k === 'custom' ? 'שלנו' : k === 'adult' ? '18+' : (W[k] ? W[k].name : k);
  return TS.cats.length <= 2 ? TS.cats.map(nm).join(', ') : TS.cats.length + ' קטגוריות';
}
function tsCat(k) {
  if (k === 'adult' && !TS.cats.includes('adult') && !LS.get('age18', false)) return tsAge();
  if (k === 'mix') TS.cats = TS.cats.includes('mix') ? [] : ['mix'];
  else { TS.cats = TS.cats.filter(x => x !== 'mix'); TS.cats = TS.cats.includes(k) ? TS.cats.filter(x => x !== k) : [...TS.cats, k]; }
  tsSave(); tsSetup();
}
function tsAge() {
  const m = $('#modal');
  m.innerHTML = `<div class="sheet"><div class="q" style="text-align:center">כולם כאן מעל 18?</div><p class="note" style="text-align:center">בקטגוריה הזאת יש מילים רמזניות למבוגרים.</p>
  <button class="btn" onclick="LS.set('age18',true);closeModal();tsCat('adult')">כן, כולם מעל 18</button><button class="btn ghost" onclick="closeModal()">לא, בלי 18+</button></div>`;
  m.hidden = false;
}
function tsList() {
  let keys = TS.cats.includes('mix') ? Object.keys(W).filter(k => !W[k].adult) : TS.cats.filter(k => W[k]);
  if (TS.cats.includes('mix') && TS.cats.includes('adult')) keys.push('adult');
  const out = [];
  keys.forEach(k => W[k].w.forEach(w => out.push(w)));
  if (TS.cats.includes('custom')) customWords().forEach(w => out.push(w));
  return [...new Set(out)];
}
function tsGo() {
  if (TS.cats.includes('custom') && customWords().length < 5) { toast('צריך לפחות 5 מילים בקטגוריה שלכם'); return shake($('#cw')); }
  const l = tsList(); if (l.length < 5) { toast('בחרו לפחות קטגוריה אחת'); return; }
  G.list = l; G.score = 0; G.round = 0; G.bag = []; coopPick(); tsReady();
}
function tsWord() {
  const u = tsUsed(); let left = G.list.filter(w => !u.w.includes(w));
  if (!left.length) { u.w = u.w.filter(w => !G.list.includes(w)); left = G.list.slice(); toast('עברתם על כל המילים! מתחילים מחדש'); }
  const w = rnd(left); u.w.push(w); LS.set('ts_used', u); return w;
}
const tsBlitz = () => TS.blitz && G.round % 4 === 3;
function tsPlayer() { return G.cur; }
function tsScores() { return `<div class="scores"><span class="sc coop">ביחד<em>${G.score}/${TS.target}</em></span><span class="sc">סיבוב<em>${G.round + 1}</em></span>${tsRec() ? `<span class="sc">השיא שלכם<em>${tsRec()} סיבובים</em></span>` : ''}</div>`; }
const tsRec = () => LS.get('ts_rec', {})[TS.target] || 0;
function tsReady() {
  const b = tsBlitz();
  render(`${bar('שואו טיים')}${tsScores()}
  <div class="card g ts-ready">${tsArt()}${b ? '<span class="tag blitz">סיבוב בזק · ניקוד כפול</span>' : `<span class="who">🎤 על הבמה · סיבוב ${G.round + 1}</span>`}
  <p class="hint">מסביר/ה</p><div class="q huge">${esc(tsPlayer())}</div>
  <p class="hint">${b ? '20 שניות בלבד, כל ניחוש שווה 2 נקודות!' : `${TS.sec} שניות. אסור להגיד את המילה, חלק ממנה או תרגום שלה.`}</p></div>
  <button class="btn gold" onclick="tsStart()">🎤 מוכנים? אורות על הבמה!</button>
  <div class="two"><button class="btn ghost" onclick="coopPick();tsReady()">מישהו אחר</button><button class="btn ghost" onclick="tsSetup()">הגדרות</button></div>`);
}
function tsStart() {
  gate('taspir', 'round', () => {
    const sec = tsBlitz() ? 20 : TS.sec;
    G.got = []; G.word = tsWord();
    render(`${bar(tsBlitz() ? 'סיבוב בזק!' : 'שואו טיים')}<div class="meter"><i id="mt" style="width:100%"></i></div><div class="timer" id="tm">${sec}</div>
    <div class="card g sw ts-play" id="wc"><span class="who">${esc(tsPlayer())} מסביר/ה</span><div class="q huge" id="wd">${esc(G.word)}</div><p class="hint">ימינה ✓ נכון · שמאלה ✗ דילוג</p></div>
    <div class="two"><button class="btn ok" onclick="tsMark(1)">נכון</button><button class="btn ghost" onclick="tsMark(0)">דילוג</button></div>`);
    swipe($('#wc'), r => tsMark(r ? 1 : 0, true));
    timer(sec, (l, s) => { const t = $('#tm'), m = $('#mt'); if (t) { t.textContent = l; t.className = 'timer' + (l <= 5 ? ' low' : ''); } if (m) m.style.width = (l / s * 100) + '%'; }, tsEnd);
  });
}
function tsMark(ok, swiped) {
  if (!T) return;
  G.got.push([G.word, ok]); ok ? (beep(990, .1), fxFlash('ok')) : SFX.slideDown(); buzz(25);
  G.word = tsWord();
  const c = $('#wc'), w = $('#wd');
  if (w) w.textContent = G.word;
  if (c) { c.classList.remove('outL', 'outR'); if (!swiped) { c.style.animation = 'none'; void c.offsetWidth; c.style.animation = ''; } }
}
function tsEnd() {
  G.mult = tsBlitz() ? 2 : 1;
  tsSummary();
}
function tsPts() { const y = G.got.filter(x => x[1]).length, n = G.got.length - y; return Math.max(0, y * G.mult - (TS.pen ? n : 0)) - 0; }
function tsSummary() {
  const y = G.got.filter(x => x[1]).length, n = G.got.length - y;
  const pts = y * G.mult - (TS.pen ? n : 0);
  render(`${bar('שואו טיים')}${tsScores()}
  <div class="card g ts-sum"><span class="who">👏 מחיאות כפיים!</span><div class="q">${esc(tsPlayer())} הביא/ה לקופה: <bdi dir="ltr">${pts > 0 ? '+' : ''}${pts}</bdi></div>
  <p class="hint">${G.mult > 1 ? 'סיבוב בזק: כל ניחוש × 2. ' : ''}טעות בסימון? לוחצים על מילה כדי לתקן.</p>
  <ul class="list">${G.got.map(([w, ok], i) => `<li class="${ok ? 'y' : 'n'}" onclick="G.got[${i}][1]=${ok ? 0 : 1};tsSummary()" style="cursor:pointer"><span>${esc(w)}</span><span>${ok ? '✓' : '✗'}</span></li>`).join('') || '<li><span>לא היו מילים בסיבוב</span><span></span></li>'}</ul></div>
  <button class="btn" onclick="tsApply(${pts})">אישור ניקוד</button>`);
}
function tsApply(pts) {
  G.score = Math.max(0, G.score + pts); G.round++;
  if (G.score >= TS.target) return tsWin();
  coopPick(); tsReady();
}
// ניצחון משותף: הגעתם ליעד ביחד. שוברים את השיא של עצמכם, לא אחד את השני
function tsWin() {
  fxWin(true); buzz([80, 60, 200]);
  const r = LS.get('ts_rec', {}), old = r[TS.target] || 0, rec = !old || G.round < old;
  if (rec) { r[TS.target] = G.round; LS.set('ts_rec', r); }
  render(`${bar('שואו טיים')}<div class="card g ts-win">${tsArt()}<span class="who">קידה! עשיתם את זה ביחד 🎉</span><div class="q huge">${G.round} סיבובים</div>
  <p class="hint">הגעתם ל־${G.score} נקודות, היעד היה ${TS.target}</p>
  <p class="me-res ${rec ? 'ok' : ''}">${rec ? (old ? `שיא חדש! השיא הקודם היה ${old} סיבובים` : 'זה השיא שלכם. בפעם הבאה מנסים לשבור אותו') : `השיא שלכם: ${old} סיבובים. עוד ניסיון?`}</p></div>
  <button class="btn gold" onclick="G.score=0;G.round=0;coopPick();tsReady()">עוד משחק, לשבור את השיא</button>
  <button class="btn ghost" onclick="tsSetup()">לשנות הגדרות</button>`);
}


/* ================= זורמת או לא זורמת ================= */
/* עיצוב "שקיעה בחוף" (body.flx): שמש שוקעת וגלים בראש כל קלף, והקלף עצמו מחולק לדגל ירוק ("הוא מושלם") ולדגל אדום ("אבל...") */
const FL_ART = `<div class="fl-art" aria-hidden="true"><svg viewBox="0 0 160 70"><defs><linearGradient id="flSun" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#ffd36e"/><stop offset="1" stop-color="#ff6f61"/></linearGradient><clipPath id="flHz"><rect width="160" height="44"/></clipPath></defs>
  <circle cx="80" cy="44" r="26" fill="url(#flSun)" clip-path="url(#flHz)"/><g stroke="#ffb35c" stroke-width="2" stroke-linecap="round" opacity=".55"><path d="M40 30h12M108 30h12M48 16l8 6M112 16l-8 6"/></g>
  <g fill="none" stroke-linecap="round"><path class="fl-wv" d="M4 48q9-7 18 0t18 0 18 0 18 0 18 0 18 0 18 0 18 0" stroke="#3fd6c2" stroke-width="3.2"/><path class="fl-wv w2" d="M20 59q8-6 16 0t16 0 16 0 16 0 16 0 16 0 16 0" stroke="#12a594" stroke-width="2.8"/></g>
  <path class="cp-tw" d="M136 10l1.6 4 4 1.4-4 1.4-1.6 4-1.6-4-4-1.4 4-1.4z" fill="#ffd36e"/><circle class="cp-tw t2" cx="24" cy="18" r="1.8" fill="#ffd36e"/></svg></div>`;
const FL_FLAG = c => `<svg class="fl-flag" viewBox="0 0 16 18" aria-hidden="true"><path d="M3 1v16" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M4 2h10l-2.6 3.6L14 9.2H4z" fill="${c}"/></svg>`;
// "הוא מושלם, אבל..." → חצי ירוק וחצי אדום
function flQ(q) {
  const i = q.indexOf(', אבל ');
  if (i < 0) return esc(q);
  return `<span class="fl-pro">${FL_FLAG('#20c29f')}${esc(q.slice(0, i + 1))}</span> <span class="fl-con">${FL_FLAG('#ff5a4e')}${esc(q.slice(i + 2))}</span>`;
}
const FV = {
  w: { title: 'זורמת או לא זורמת', yes: 'זורמת', no: 'לא זורמת', yesP: 'זורמות', noP: 'לא זורמות', crown: 'מלכת הזרימה', list: () => C.flowW, who: 'לבנות' },
  m: { title: 'זורם או לא זורם', yes: 'זורם', no: 'לא זורם', yesP: 'זורמים', noP: 'לא זורמים', crown: 'מלך הזרימה', list: () => C.flowM, who: 'לבנים' }
};
const flPlayers = () => S.flowPl;
S.flowPl = LS.get('flowPl', []);
function flowSetup() {
  S.mode = 'flow';
  const n = S.flowPl.length;
  render(`${barHome('זורמת או לא זורמת?')}
  <div class="fl-hero">${FL_ART}<b>זורמת או לא זורמת?</b><small>הוא מושלם, אבל... את זורמת? 360 קלפים, מזוג ועד 15 איש</small></div>
  <h2 class="sec">מי משחק?</h2><p class="note">2 עד 15 משתתפים. מעבירים את הטלפון מיד ליד.</p>
  <form class="row" onsubmit="flAdd(event)"><input id="pn" class="inp" placeholder="שם משתתף" maxlength="16" autocomplete="off" ${n >= 15 ? 'disabled' : ''}><button class="icon" style="width:56px;height:56px;background:var(--flow);color:#fff;font-size:28px" aria-label="הוספה">+</button></form>
  <div class="chips">${S.flowPl.map((p, i) => `<span class="chip">${esc(p)}<button onclick="S.flowPl.splice(${i},1);LS.set('flowPl',S.flowPl);flowSetup()" aria-label="הסרת ${esc(p)}">×</button></span>`).join('') || '<span class="note">עוד אין משתתפים</span>'}</div>
  <p class="note">${n}/15 משתתפים${n < 2 ? ` · צריך עוד ${2 - n}` : ''}</p>
  <button class="btn" style="background:var(--flow);box-shadow:0 6px 0 var(--flow-d)" ${n < 2 ? 'disabled' : ''} onclick="G={};go(flow)">יאללה, משחקים</button>
  <button class="btn ghost room-entry" onclick="go(roomHostSetup)">📱 כל אחד מהטלפון שלו<small>פותחים חדר, החברים סורקים ברקוד ומצביעים בסוד</small></button>`);
}
function flAdd(e) {
  e.preventDefault(); const v = $('#pn').value.trim();
  if (!v) return shake($('#pn')); if (S.flowPl.includes(v)) { toast('השם הזה כבר ברשימה'); return shake($('#pn')); }
  if (S.flowPl.length >= 15) return;
  S.flowPl.push(v); LS.set('flowPl', S.flowPl); flowSetup(); const i = $('#pn'); if (i) i.focus();
}
function flow() { G = { v: null, i: 0, sc: LS.get('flowSc', false), pts: {}, votes: {} }; flChoose(); }
function flChoose() {
  render(`${bar('זורמת או לא?')}<div class="card f"><span class="who">איך משחקים</span>
  <div class="q fl-q fl-demo">${flQ('הוא מושלם, אבל מתקשר לאמא שלו 4 פעמים ביום')}</div>
  <p>מי שמחזיק את הטלפון מקריא את הקלף. כל אחד בתורו אומר אם הוא זורם או לא, ולמה. ואז מעבירים את הטלפון הלאה.</p>
  <p class="hint">${G.sc ? 'עם הצבעה: כל אחד מסמן זורם או לא, ומי שעונה כמו הרוב מקבל נקודה.' : 'בלי נקודות ובלי מנצחים. רק צחוקים.'}</p></div>
  <label class="tg"><input type="checkbox" ${G.sc ? 'checked' : ''} onchange="G.sc=this.checked;LS.set('flowSc',G.sc);flChoose()"><span><b>עם הצבעה ונקודות</b><small>${flPlayers().length === 2 ? 'אם שניכם עניתם אותו דבר, כל אחד מקבל נקודה' : 'מי שעונה כמו הרוב מקבל נקודה'}</small></span></label>
  <h2 class="sec">איזו גרסה?</h2>
  <div class="fl-vers"><button class="fl-ver w" onclick="G.v='w';flTurn()"><b>${FV.w.title}</b><small>${FV.w.who} · קלפים עליו</small><i>"הוא..."</i></button><button class="fl-ver m" onclick="G.v='m';flTurn()"><b>${FV.m.title}</b><small>${FV.m.who} · קלפים עליה</small><i>"היא..."</i></button></div>`);
}
function flReader() { const p = flPlayers(); return p[G.i % p.length]; }
function flTurn() {
  gate('flow', 'card', () => {
    const v = FV[G.v], p = flPlayers(); G.q = draw('flow' + G.v, v.list()); G.votes = {};
    if (G.sc) return flVote();
    render(`${bar(v.title)}
    <div class="card f"><span class="who">${esc(flReader())} מקריא/ה בקול</span><div class="q fl-q">${flQ(G.q)}</div>
    <p class="hint">כל אחד בתורו: ${v.yes} או ${v.no}? ולמה?</p></div>
    <button class="btn" style="background:var(--flow);box-shadow:0 6px 0 var(--flow-d)" onclick="G.i++;flTurn()">להעביר ל${esc(p[(G.i + 1) % p.length])}</button>
    <button class="btn ghost" onclick="flTurn()">קלף אחר</button>`);
  });
}


function flBoard() {
  const all = flPlayers().map(n => [n, G.pts[n] || 0]).sort((a, b) => b[1] - a[1]);
  return `<div class="scores">${all.map(([n, x], i) => `<span class="sc">${i === 0 && x > 0 ? '👑 ' : ''}${esc(n)}<em>${x}</em></span>`).join('')}</div>`;
}
function flVote() {
  const v = FV[G.v], p = flPlayers();
  render(`${bar(v.title)}${flBoard()}
  <div class="card f"><span class="who">${esc(flReader())} מקריא/ה בקול</span><div class="q fl-q">${flQ(G.q)}</div>
  <p class="hint">עכשיו כל אחד מצביע בסתר: הטלפון עובר מיד ליד, ואף אחד לא רואה מה האחרים בחרו.</p></div>
  <button class="btn" style="background:var(--flow);box-shadow:0 6px 0 var(--flow-d)" onclick="flPass(0)">מתחילים להצביע</button>
  <button class="btn ghost" onclick="flTurn()">קלף אחר</button>`);
}
function flPass(k) {
  const p = flPlayers();
  if (k >= p.length) return flReady();
  pass(p[k], FV[G.v].title, () => flSecret(k));
}
function flSecret(k) {
  const v = FV[G.v], n = flPlayers()[k];
  render(`${bar(v.title)}<div class="card f"><span class="who">${esc(n)} מצביע/ה בסתר</span><div class="q fl-q">${flQ(G.q)}</div></div>
  <div class="two fl-yn"><button class="btn ok" onclick="flCast(${k},1)">🌊 ${v.yes}</button><button class="btn no" onclick="flCast(${k},0)">🚩 ${v.no}</button></div>
  <p class="hint" style="text-align:center">${k + 1} מתוך ${flPlayers().length}</p>`);
}
function flReady() {
  const v = FV[G.v];
  render(`${bar(v.title)}<div class="card f"><span class="who">כולם הצביעו 🤫</span><div class="q fl-q">${flQ(G.q)}</div>
  <p class="hint">שימו את הטלפון באמצע, שכולם יראו, ולחצו על חשיפה.</p></div>
  <button class="btn gold" style="min-height:80px;font-size:26px" onclick="flReveal()">חשיפה!</button>`);
}
function flCast(k, val) { G.votes[flPlayers()[k]] = val; buzz(30); flPass(k + 1); }
function flReveal() {
  const v = FV[G.v], p = flPlayers();
  const yes = p.filter(n => G.votes[n] === 1), no = p.filter(n => G.votes[n] === 0);
  const maj = yes.length > no.length ? 1 : no.length > yes.length ? 0 : null;
  const win = maj == null ? [] : (maj ? yes : no);
  win.forEach(n => G.pts[n] = (G.pts[n] || 0) + 1);
  SFX.reveal(); if (win.length) setTimeout(() => fxConfetti(40), 650);
  const head = p.length === 2 ? (maj == null ? 'לא מתואמים!' : 'יש התאמה! +1 לשניכם') : maj == null ? 'תיקו! אין נקודות' : `הרוב ${maj ? v.yesP : v.noP}`;
  render(`${bar(v.title)}${flBoard()}
  <div class="card f"><div class="q">${head}</div>
  <div class="reveal fl-rv"><div class="y"><small>🌊 ${v.yesP} (${yes.length})</small><b>${yes.map(esc).join(', ') || '-'}</b></div><div class="n"><small>🚩 ${v.noP} (${no.length})</small><b>${no.map(esc).join(', ') || '-'}</b></div></div>
  <p class="hint" style="margin-top:12px">${maj == null ? 'כל צד נותן משפט אחד להגנתו.' : p.length === 2 ? 'אותה תשובה. ספרו למה.' : 'מי שבמיעוט מסביר/ה למה 😄'}</p></div>
  <button class="btn" style="background:var(--flow);box-shadow:0 6px 0 var(--flow-d)" onclick="G.i++;flTurn()">להעביר ל${esc(p[(G.i + 1) % p.length])}</button>`);
}

// ההפעלה נמצאת בסוף room.js (כדי לתמוך בכניסה ישירה לחדר מקישור)
