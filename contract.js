'use strict';
/* חוזה הדייט הבא: בסוף משחק זוגי, מי שניצח/ה (או מי שהגלגל בחר) חותמ/ת באצבע שיוזמ/ת את הדייט הבא.
   משותף ל"כמה את/ה מכיר/ה אותי", "סולמות ופיתויים" ו"גלגל הלב". החוזה האחרון נשמר (LS dc) ומופיע בתפריט הזוגות עד שהדייט קורה. */

const dcN = i => esc(S.couple[i]);
const DC_WHY = {
  knowme: w => `אחרי שהוכחתי ש${gi(w, 'אני מכיר', 'אני מכירה')} אותך הכי טוב`,
  ladder: w => `אחרי ש${gi(w, 'הגעתי ראשון', 'הגעתי ראשונה')} למשבצת 50 בסולמות ופיתויים`,
  wheel: () => 'כי גלגל הלב בחר בי, והגלגל תמיד צודק'
};
const DC_IDEAS = [
  'פיקניק שקיעה עם שמיכה, גבינות ופלייליסט שלנו',
  'ערב בישול של מנה שאף פעם לא ניסינו להכין',
  'סיור טעימות בשוק: כל אחד בוחר שתי עצירות',
  'סרט במרפסת או בסלון, עם פופקורן ביתי ושמיכה',
  'טיול זריחה עם קפה מהתרמוס',
  'סדנה קצרה ביחד: קרמיקה, ריקוד או קוקטיילים',
  'ארוחה בשלושה מקומות: מנה ראשונה, עיקרית וקינוח, כל אחת במקום אחר',
  'לחזור למקום של הדייט הראשון שלנו',
  'ערב משחקי קופסה עם יין ונשנושים',
  'נסיעה בלי יעד: בכל צומת מטילים מטבע',
  'מתלבשים יפה בשביל ארוחה חגיגית בבית',
  'ספא ביתי עם נרות, מסכות פנים ומוזיקה רגועה',
  'ערב בחוף עם שמיכה, מוזיקה וכוכבים',
  'תערוכה או מוזיאון, ואחר כך קינוח שווה',
  'קריוקי: בבית או בבר, אבל שניהם שרים',
  'לילה אחד בצימר או במלון קטן'
];
// תאריכי יעד: השבוע (עד שבת), תוך שבועיים, עד סוף החודש, או תאריך שבוחרים
const dcDay = d => { d = new Date(d); d.setHours(12, 0, 0, 0); return d; };
const DC_DUE = [
  ['week', 'עד סוף השבוע', () => { const d = dcDay(Date.now()); d.setDate(d.getDate() + ((6 - d.getDay() + 7) % 7 || 7)); return d; }],
  ['2w', 'תוך שבועיים', () => { const d = dcDay(Date.now()); d.setDate(d.getDate() + 14); return d; }],
  ['month', 'עד סוף החודש', () => { const n = dcDay(Date.now()); let d = new Date(n.getFullYear(), n.getMonth() + 1, 0, 12); if ((d - n) / 864e5 < 4) d = new Date(n.getFullYear(), n.getMonth() + 2, 0, 12); return d; }]
];
const dcFmt = d => { d = new Date(d); return `${d.toLocaleDateString('he-IL', { weekday: 'long' })}, ${d.getDate()}.${d.getMonth() + 1}`; };
const dcIso = d => { d = new Date(d); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

let DC = null;
function dcOpen(w, game, back) {
  DC = { w, game, back, due: null, dk: null, idea: null, signed: 0, sig: null, ts: Date.now() };
  SFX.reveal && setTimeout(() => SFX.reveal(), 50);
  dcView();
}
const DC_SEAL = `<svg viewBox="0 0 80 80" aria-hidden="true"><defs><radialGradient id="dcSl" cx=".38" cy=".32"><stop offset="0" stop-color="color-mix(in srgb,var(--ca) 70%,#fff)"/><stop offset=".65" stop-color="var(--ca)"/><stop offset="1" stop-color="var(--cb)"/></radialGradient></defs>
  <path d="M40 3l6 6 8-2 3 8 8 2-1 8 6 6-5 6 3 8-7 4-1 8-8 1-4 7-7-4-7 4-4-7-8-1-1-8-7-4 3-8-5-6 6-6-1-8 8-2 3-8 8 2z" fill="url(#dcSl)"/>
  <circle cx="40" cy="40" r="24" fill="none" stroke="rgba(0,0,0,.22)" stroke-width="1.5" stroke-dasharray="2 3"/>
  <path d="M40 50c-9-6-15-11-15-17 0-4 3-7 7-7 3 0 6 2 8 5 2-3 5-5 8-5 4 0 7 3 7 7 0 6-6 11-15 17z" fill="rgba(0,0,0,.28)"/></svg>`;

function dcClauses(w) {
  const l = 1 - w;
  return [
    `את כל התכנון אני ${gi(w, 'לוקח', 'לוקחת')} עליי: רעיון, הזמנה ושעה.`,
    `אסור לי לשאול את ${dcN(l)} "מה בא ${gi(l, 'לך', 'לך')} לעשות?" 😉`,
    `הפרת חוזה = ארוחת בוקר במיטה, ועדיין ${gi(w, 'חייב', 'חייבת')} דייט.`
  ];
}
function dcView() {
  const w = DC.w, l = 1 - w, s = DC.signed;
  const title = { knowme: 'כמה את/ה מכיר/ה אותי', ladder: 'סולמות ופיתויים', wheel: 'גלגל הלב' }[DC.game] || 'חוזה הדייט הבא';
  render(`${bar(title)}
  <div class="dc ${s ? 'signed' : ''}">
    <div class="dc-seal">${DC_SEAL}</div>
    <small class="dc-kick">הצהרה רשמית ומחייבת</small>
    <h2 class="dc-h">חוזה הדייט הבא</h2>
    <p class="dc-why">${DC_WHY[DC.game] ? DC_WHY[DC.game](w) : ''}</p>
    <p class="dc-main">אני, <b>${dcN(w)}</b>, ${gi(w, 'מתחייב', 'מתחייבת')} בזאת ליזום, לתכנן ולהפתיע את <b>${dcN(l)}</b> בדייט הבא שלנו</p>
    <div class="dc-due"><span>עד</span><b id="dcDue" class="${DC.due ? '' : 'empty'}">${DC.due ? dcFmt(DC.due) : '_______________'}</b></div>
    ${s ? '' : `<div class="dc-chips" role="radiogroup" aria-label="עד מתי">${DC_DUE.map(([k, n]) => `<button type="button" role="radio" aria-checked="${DC.dk === k}" class="${DC.dk === k ? 'on' : ''}" data-k="${k}" onclick="dcDue('${k}')">${n}</button>`).join('')}
      <label class="dc-date ${DC.dk === 'pick' ? 'on' : ''}" data-k="pick">📅 תאריך אחר<input type="date" min="${dcIso(Date.now())}" onchange="dcDue('pick',this.value)"></label></div>`}
    <ol class="dc-cl">${dcClauses(w).map(c => `<li>${c}</li>`).join('')}</ol>
    <p class="dc-idea" id="dcIdea" ${DC.idea ? '' : 'hidden'}>💡 <span>${DC.idea ? esc(DC.idea) : ''}</span></p>
    ${s ? '' : `<button type="button" class="dc-ideabtn" onclick="dcIdea()">🎲 צריכים השראה? רעיון לדייט</button>`}
    <div class="dc-sign">${s ? `<img src="${DC.sig}" alt="החתימה של ${dcN(w)}">` : `<canvas id="dcPad" aria-label="משטח חתימה"></canvas><span class="dc-ph" id="dcPh">✍️ ${gi(w, 'חתום', 'חתמי')} כאן באצבע</span><button type="button" class="dc-clr" onclick="dcClear()" aria-label="למחוק חתימה">מחיקה</button>`}</div>
    <div class="dc-foot"><span>חתימת ${dcN(w)}</span><span>${new Date(DC.ts).toLocaleDateString('he-IL')}</span></div>
    <div class="dc-wit">${s ? `<b>✔</b> ${dcN(l)} ${gi(l, 'עד', 'עדה')} לחתימה, ומחכה להפתעה` : `עד/ה לחתימה: ${dcN(l)}`}</div>
    ${s ? `<div class="dc-stamp" aria-hidden="true">נחתם ✔</div>` : ''}
  </div>
  ${s ? `<button class="btn dc-cta" onclick="dcShare()">📸 שמירה כתמונה / שליחה</button>
    <button class="btn ghost" onclick="dcShot()">🖼️ מסך נקי לצילום מסך</button>
    <div class="two"><button class="btn ghost" onclick="${DC.back}">חזרה למשחק</button><button class="btn ghost" onclick="go(menu)">לתפריט</button></div>`
    : `<button class="btn dc-cta" id="dcGo" onclick="dcSign()">✍️ ${gi(w, 'חתמתי', 'חתמתי')}! זה רשמי</button>
    <button class="btn ghost" onclick="${DC.back}">לא עכשיו</button>`}`);
  if (!s) dcPad();
}
function dcDue(k, v) {
  if (k === 'pick') { if (!v) return; DC.due = dcDay(v + 'T12:00'); }
  else DC.due = DC_DUE.find(x => x[0] === k)[2]();
  DC.dk = k;
  document.querySelectorAll('.dc-chips [data-k]').forEach(b => { const on = b.dataset.k === k; b.classList.toggle('on', on); b.getAttribute('role') && b.setAttribute('aria-checked', on); });
  const el = $('#dcDue'); el.textContent = dcFmt(DC.due); el.classList.remove('empty'); el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop');
  SFX.tap && SFX.tap();
}
function dcIdea() {
  let i; do { i = rnd(DC_IDEAS); } while (DC_IDEAS.length > 1 && i === DC.idea);
  DC.idea = i; const p = $('#dcIdea'); p.hidden = false; p.querySelector('span').textContent = i; p.classList.remove('pop'); void p.offsetWidth; p.classList.add('pop');
}
/* משטח החתימה: קווים חלקים באצבע, בדיו כהה */
let DC_INK = 0;
function dcPad() {
  const c = $('#dcPad'); if (!c) return;
  const r = c.getBoundingClientRect(), dpr = Math.min(3, window.devicePixelRatio || 1);
  c.width = Math.round(r.width * dpr); c.height = Math.round(r.height * dpr);
  const x = c.getContext('2d'); x.scale(dpr, dpr); x.lineCap = x.lineJoin = 'round'; x.strokeStyle = '#2b1640';
  DC_INK = 0; let last = null, lw = 3;
  const pt = e => { const b = c.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top, e.timeStamp]; };
  c.onpointerdown = e => { e.preventDefault(); c.setPointerCapture(e.pointerId); last = pt(e); x.beginPath(); x.arc(last[0], last[1], 1.4, 0, 7); x.fillStyle = '#2b1640'; x.fill(); };
  c.onpointermove = e => {
    if (!last) return; e.preventDefault();
    const p = pt(e), d = Math.hypot(p[0] - last[0], p[1] - last[1]), v = d / Math.max(1, p[2] - last[2]);
    lw = lw * .7 + Math.max(1.6, Math.min(4.2, 4.4 - v * 1.6)) * .3; // מהר = קו דק יותר, כמו עט אמיתי
    x.lineWidth = lw; x.beginPath(); x.moveTo(last[0], last[1]); x.lineTo(p[0], p[1]); x.stroke();
    DC_INK += d; last = p;
    if (DC_INK > 40) { const ph = $('#dcPh'); if (ph) ph.hidden = true; }
  };
  c.onpointerup = c.onpointercancel = () => { last = null; };
}
function dcClear() { DC_INK = 0; const ph = $('#dcPh'); if (ph) ph.hidden = false; dcPad(); }
function dcSign() {
  if (!DC.due) { toast('קודם בוחרים עד מתי 📅'); return shake($('.dc-chips')); }
  if (DC_INK < 60) { toast('חסרה חתימה ✍️'); return shake($('.dc-sign')); }
  DC.sig = $('#dcPad').toDataURL('image/png'); DC.signed = 1;
  LS.set('dc', { n: S.couple[DC.w], p: S.couple[1 - DC.w], g: S.cg[DC.w], pg: S.cg[1 - DC.w], due: dcIso(DC.due), game: DC.game, idea: DC.idea, ts: DC.ts });
  try { fxWin(true); } catch (e) {}
  dcView();
}

/* מסך נקי: רק החוזה על המסך, כדי לצלם מסך רגיל. נגיעה מחזירה */
function dcShot() {
  document.body.classList.add('dc-shot'); window.scrollTo(0, 0);
  const off = () => { document.body.classList.remove('dc-shot'); document.removeEventListener('click', off, true); };
  setTimeout(() => document.addEventListener('click', off, true), 300);
  toast('צלמו מסך עכשיו 📸 נגיעה כדי לחזור');
}
/* תמונה של החוזה לשמירה או לשליחה (1080×1350, כמו פוסט) */
async function dcShare() {
  const W = 1080, H = 1350, c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d'), w = DC.w, l = 1 - w, cs = getComputedStyle(document.body), ca = cs.getPropertyValue('--ca').trim() || '#ff6f91', cb = cs.getPropertyValue('--cb').trim() || '#b8395d';
  try { await Promise.all(['900 80px "Frank Ruhl Libre"', '700 40px "Frank Ruhl Libre"', '500 34px Heebo', '800 34px Heebo'].map(f => document.fonts.load(f))); } catch (e) {}
  const bg = x.createRadialGradient(W / 2, 0, 50, W / 2, H / 2, H); bg.addColorStop(0, '#3a1d2a'); bg.addColorStop(1, '#120a0e'); x.fillStyle = bg; x.fillRect(0, 0, W, H);
  // נייר
  const px = 70, py = 90, pw = W - 140, ph = H - 180;
  x.save(); x.shadowColor = 'rgba(0,0,0,.6)'; x.shadowBlur = 60; x.shadowOffsetY = 20;
  const pg = x.createLinearGradient(0, py, 0, py + ph); pg.addColorStop(0, '#fff8ea'); pg.addColorStop(1, '#f3e2c2'); x.fillStyle = pg;
  x.beginPath(); x.roundRect(px, py, pw, ph, 28); x.fill(); x.restore();
  x.strokeStyle = cb; x.lineWidth = 3; x.beginPath(); x.roundRect(px + 22, py + 22, pw - 44, ph - 44, 16); x.stroke();
  x.globalAlpha = .4; x.lineWidth = 1.5; x.beginPath(); x.roundRect(px + 32, py + 32, pw - 64, ph - 64, 12); x.stroke(); x.globalAlpha = 1;
  // חותם
  x.save(); x.translate(W / 2, py + 4); x.fillStyle = ca; x.beginPath(); for (let i = 0; i < 24; i++) { const a = i * Math.PI / 12, r = i % 2 ? 62 : 72; x.lineTo(Math.sin(a) * r, -Math.cos(a) * r); } x.closePath(); x.fill();
  x.fillStyle = 'rgba(0,0,0,.25)'; x.font = '60px serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('♥', 0, 4); x.restore();
  x.direction = 'rtl'; x.textAlign = 'center'; x.textBaseline = 'alphabetic';
  const plain = h => { const d = document.createElement('div'); d.innerHTML = h; return d.textContent; };
  const wrap = (t, y, font, col, lh, maxW = pw - 160) => {
    x.font = font; x.fillStyle = col; const words = plain(t).split(' '); let line = '';
    for (const wd of words) { const tt = line ? line + ' ' + wd : wd; if (x.measureText(tt).width > maxW && line) { x.fillText(line, W / 2, y); y += lh; line = wd; } else line = tt; }
    if (line) { x.fillText(line, W / 2, y); y += lh; } return y;
  };
  let y = py + 130;
  y = wrap('הצהרה רשמית ומחייבת', y, '800 28px Heebo', cb, 40);
  y = wrap('חוזה הדייט הבא', y + 30, '900 86px "Frank Ruhl Libre"', '#2b1220', 90);
  y = wrap(DC_WHY[DC.game] ? DC_WHY[DC.game](w) : '', y + 6, '500 30px Heebo', '#7a5a4a', 42);
  y = wrap(`אני, ${S.couple[w]}, ${gi(w, 'מתחייב', 'מתחייבת')} בזאת ליזום, לתכנן ולהפתיע את ${S.couple[l]} בדייט הבא שלנו`, y + 34, '700 44px "Frank Ruhl Libre"', '#2b1220', 60);
  x.font = '900 54px "Frank Ruhl Libre"'; const dt = 'עד ' + dcFmt(DC.due), dw = x.measureText(dt).width;
  x.fillStyle = cb; x.fillText(dt, W / 2, y + 40); x.fillRect(W / 2 - dw / 2 - 20, y + 58, dw + 40, 4); y += 120;
  dcClauses(w).forEach((t, i) => { y = wrap(`${i + 1}. ${t}`, y, '500 31px Heebo', '#4a3328', 44); });
  if (DC.idea) y = wrap('💡 ' + DC.idea, y + 12, '700 31px Heebo', cb, 44);
  // חתימה
  const sy = py + ph - 300;
  try { const im = new Image(); im.src = DC.sig; await im.decode(); const sw = 560, sh = sw * im.height / im.width; x.drawImage(im, W / 2 - sw / 2, sy + 150 - Math.min(sh, 190), sw, Math.min(sh, 190)); } catch (e) {}
  x.strokeStyle = '#2b1220'; x.lineWidth = 2; x.beginPath(); x.moveTo(W / 2 - 300, sy + 160); x.lineTo(W / 2 + 300, sy + 160); x.stroke();
  x.font = '500 28px Heebo'; x.fillStyle = '#7a5a4a'; x.fillText(`חתימת ${S.couple[w]} · ${new Date(DC.ts).toLocaleDateString('he-IL')} · ${gi(l, 'עד', 'עדה')}: ${S.couple[l]}`, W / 2, sy + 205);
  // חותמת "נחתם"
  x.save(); x.translate(px + 210, sy + 70); x.rotate(-.22); x.strokeStyle = x.fillStyle = 'rgba(200,30,70,.78)'; x.lineWidth = 6; x.beginPath(); x.roundRect(-140, -52, 280, 104, 14); x.stroke();
  x.font = '900 60px "Frank Ruhl Libre"'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('נחתם ✔', 0, 4); x.restore();
  x.font = '800 30px Heebo'; x.fillStyle = 'rgba(255,255,255,.75)'; x.textAlign = 'center'; x.fillText('יאללה ערב 🎲', W / 2, H - 34);
  const blob = await new Promise(r => c.toBlob(r, 'image/png'));
  const f = new File([blob], 'חוזה-הדייט-הבא.png', { type: 'image/png' });
  try { if (navigator.canShare && navigator.canShare({ files: [f] })) return await navigator.share({ files: [f], title: 'חוזה הדייט הבא' }); } catch (e) { if (e && e.name === 'AbortError') return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = f.name; document.body.appendChild(a); a.click(); a.remove(); toast('החוזה נשמר 📸');
}

/* תזכורת בתפריט הזוגות: מי חייב דייט ועד מתי */
function dcBanner() {
  const d = LS.get('dc', null); if (!d || d.done) return '';
  const left = Math.round((dcDay(d.due + 'T12:00') - dcDay(Date.now())) / 864e5);
  const g = (m, f) => gx(`{${m}|${f}}`, d.g);
  const when = left < 0 ? `⏰ עבר הזמן! ${esc(d.n)} ${g('חייב', 'חייבת')} גם ארוחת בוקר במיטה` : left === 0 ? '⏰ היום זה היום!' : left === 1 ? 'נשאר יום אחד' : `נשארו ${left} ימים`;
  return `<div class="dc-bn ${left < 0 ? 'late' : ''}"><span class="dc-bn-i">💌</span><span><b>${esc(d.n)} ${g('חתם', 'חתמה')} על הדייט הבא</b><small>עד ${dcFmt(d.due + 'T12:00')} · ${when}</small></span>
  <button onclick="dcDone()" aria-label="הדייט קרה">✔ היה!</button></div>`;
}
function dcDone() { const d = LS.get('dc', null); if (d) { d.done = 1; LS.set('dc', d); } try { fxWin(); } catch (e) {} toast('איזה כיף! מחכים לדייט הבא 💞'); menu(); }

/* ===== גלגל הלב: סיבוב אחרון של הערב, בוחר מי יוזם את הדייט הבא ===== */
function dcWheelSvg() {
  const n = 8, st = 45, P = (a, r) => `${(r * Math.sin(a * Math.PI / 180)).toFixed(2)} ${(-r * Math.cos(a * Math.PI / 180)).toFixed(2)}`;
  const col = ['#e0607e', '#f5c06a'], ink = ['#fff', '#3a1a08'];
  const nm = i => { const t = S.couple[i % 2] || ''; return esc(t.length > 8 ? t.slice(0, 7) + '…' : t); };
  const sl = Array.from({ length: n }, (_, i) => { const a0 = i * st - st / 2, a1 = a0 + st;
    return `<path d="M0 0L${P(a0, 100)}A100 100 0 0 1 ${P(a1, 100)}Z" fill="${col[i % 2]}"/>`; }).join('');
  const lb = Array.from({ length: n }, (_, i) => `<g transform="rotate(${i * st})" fill="${ink[i % 2]}"><text y="-84" class="wh-ic" style="font-size:13px">${i % 2 ? '💛' : '💗'}</text><text transform="translate(0 -50) rotate(-90)" class="dcw-l">${nm(i)}</text></g>`).join('');
  const sep = Array.from({ length: n }, (_, i) => `<path d="M0 0L${P(i * st - st / 2, 100)}"/>`).join('');
  const bulbs = Array.from({ length: 20 }, (_, i) => `<circle class="wh-b ${i % 2 ? 't2' : ''}" cx="${(104 * Math.sin(i * 18 * Math.PI / 180)).toFixed(2)}" cy="${(-104 * Math.cos(i * 18 * Math.PI / 180)).toFixed(2)}" r="2.4"/>`).join('');
  return `<svg viewBox="-112 -112 224 224" aria-hidden="true"><defs><radialGradient id="dcwSh" r=".5"><stop offset=".25" stop-color="#fff" stop-opacity=".2"/><stop offset=".7" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".3"/></radialGradient></defs>
  <circle r="109" fill="#2a1219"/>${sl}<circle r="100" fill="url(#dcwSh)"/><g stroke="#7a2a40" stroke-width="1.2" opacity=".6">${sep}</g>${lb}
  <circle r="104" fill="none" stroke="#f5c06a" stroke-width="5.5"/><g fill="#fff4d6">${bulbs}</g></svg>`;
}
function whFinal() { stopTimer(); G.ph = 'final'; G.fw = null; G.frot = G.frot || 0; G.ffrom = G.frot; G.ft0 = 0; whFinalView(); }
function whFinalSpin() {
  if (G.fw != null) return;
  G.fw = Math.random() < .5 ? 0 : 1;
  const k = G.fw + 2 * Math.floor(Math.random() * 4);
  G.ffrom = G.frot; G.frot = whRot(G.frot, k, 8); G.ft0 = Date.now();
  whTicks(G.ffrom, G.frot, 0, 8); buzz(20);
  setTimeout(() => { if (G.ph === 'final') try { fxConfetti(60); } catch (e) {} }, WH_MS);
  whFinalView();
}
function whFinalView() {
  const spun = G.fw != null, el = spun ? Date.now() - G.ft0 : 0, left = Math.max(0, WH_MS - el), w = G.fw;
  const top = `${bar('גלגל הלב')}<p class="wh-call">🌙 הסיבוב האחרון של הערב</p>
  ${spun ? '' : `<p class="hint dc-fin-sub">${G.hearts ? `${G.hearts} ${G.hearts === 1 ? 'משימה' : 'משימות'} ביחד הערב 💞 ` : ''}עכשיו הגלגל מחליט מי יוזם, מתכנן ומפתיע בדייט הבא</p>`}
  ${whWheel({ from: G.ffrom, to: G.frot, el, spun, on: spun ? '' : 'whFinalSpin()', svg: dcWheelSvg(), n: 8 })}`;
  if (!spun) return render(`${top}<button class="btn pink wh-go" onclick="whFinalSpin()">💌 סובבו בפעם האחרונה</button>
  <button class="btn ghost" onclick="G.ph='spin';whView()">עוד לא, ממשיכים לשחק</button>`);
  render(`${top}<div ${afterAttr(left)}><div class="card c dc-fin"><span class="who">הגלגל החליט!</span><div class="q huge">${dcN(w)}</div>
  <p class="dc-fin-t">${gi(w, 'יוזם', 'יוזמת')} את הדייט הבא שלכם 💌</p><p class="hint">${dcN(1 - w)}, ${gi(1 - w, 'אתה', 'את')} רק ${gi(1 - w, 'צריך', 'צריכה')} לפנות את היומן</p></div>
  <button class="btn dc-cta" onclick="dcOpen(${w}, 'wheel', 'whFinalView()')">✍️ ${dcN(w)}, ${gi(w, 'חתום', 'חתמי')} על החוזה</button>
  <div class="two"><button class="btn ghost" onclick="G.ph='spin';whView()">עוד סיבובים רגילים</button><button class="btn ghost" onclick="go(menu)">לתפריט</button></div></div>`);
}

/* ===== כמה את/ה מכיר/ה אותי: מסך הכתרה בסוף ===== */
function kmEnd() {
  const [a, b] = G.score;
  if (G.w == null) { G.tie = a === b; G.w = a > b ? 0 : a < b ? 1 : (Math.random() < .5 ? 0 : 1); setTimeout(() => { try { fxWin(true); } catch (e) {} }, 200); }
  const w = G.w, l = 1 - w;
  render(`${bar('כמה את/ה מכיר/ה אותי')}${coupleScores()}
  <div class="card c km-win"><div class="ld-crown">${G.tie ? '💞' : '👑'}</div>
  ${G.tie ? `<div class="q huge">תיקו ${a}:${b}!</div><p class="dc-fin-t">אתם מכירים אחד את השני בדיוק באותה מידה. ההגרלה בחרה: <b>${dcN(w)}</b> ${gi(w, 'יוזם', 'יוזמת')} את הדייט הבא</p>`
    : `<div class="q huge">${dcN(w)} ${gi(w, 'מכיר', 'מכירה')} את ${dcN(l)} הכי טוב!</div><p class="dc-fin-t">${a + b} ניחושים בול מתוך ${G.rounds} שאלות. והפרס? ${gi(w, 'הזוכה', 'הזוכה')} ${gi(w, 'יוזם', 'יוזמת')} את הדייט הבא 😉</p>`}</div>
  <button class="btn dc-cta" onclick="dcOpen(${w}, 'knowme', 'kmEnd()')">✍️ ${dcN(w)}, ${gi(w, 'חתום', 'חתמי')} על חוזה הדייט הבא</button>
  <div class="two"><button class="btn ghost" onclick="G.w=null;kmNext()">עוד שאלות</button><button class="btn ghost" onclick="go(menu)">לתפריט</button></div>`);
}
