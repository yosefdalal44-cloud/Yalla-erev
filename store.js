/* ---------- רכישות בתוך האפליקציה (App Store / Google Play) ----------
   פעיל רק באפליקציה מהחנות (Capacitor). באתר לא משתנה כלום.
   מזהי המוצרים (חייבים להיות זהים ב־App Store Connect וב־Google Play Console):
     ye_trial7  שבוע ניסיון חינם (אייפון בלבד, מוצר חינמי 0 ₪, לפי כלל 3.1.1 של אפל)
     ye_month   חודש, 30 יום, לא מתחדש (אפל: Non-Renewing Subscription, גוגל: Consumable)
     ye_life    כל המשחקים לכל החיים, חוץ מ־18+ (Non-Consumable)
     ye_spicy   18+ לכל החיים (Non-Consumable)
     ye_all     הכל כולל 18+ לכל החיים (Non-Consumable)
   הרכישה נשמרת כמו קודם ב־LS own {month, life, spicy, all}, כך ששאר הקוד לא משתנה. */
const NATIVE = !!(window.Capacitor && Capacitor.isNativePlatform && Capacitor.isNativePlatform());
const IAP = {
  on: NATIVE,
  ios: NATIVE && Capacitor.getPlatform() === 'ios',
  ready: false,
  busy: false,
  id: { trial: 'ye_trial7', month: 'ye_month', life: 'ye_life', spicy: 'ye_spicy', all: 'ye_all' }
};
const IAP_KEY = Object.fromEntries(Object.entries(IAP.id).map(([k, v]) => [v, k]));
/* באפליקציה הקישורים לחדר ולברקוד צריכים להצביע לאתר, לא לכתובת הפנימית של האפליקציה */
if (NATIVE) window.YE_WEB_ORIGIN = 'https://yalla-erev.vercel.app';

if (IAP.on) {
  document.documentElement.classList.add('native');

  /* באייפון שבוע הניסיון מתחיל רק כשלוקחים את מוצר הניסיון החינמי */
  if (IAP.ios) {
    trialLeft = function () {
      const t = LS.get('trial0', 0);
      return t ? Math.max(0, t + TRIAL_DAYS * 864e5 - Date.now()) : 0;
    };
    const gate0 = gate;
    gate = function (id, kind, cont) {
      if (!isOpen() && S.mode !== 'spicy' && id !== 'spicy' && !LS.get('trial0', 0)) return paywall(cont);
      return gate0(id, kind, cont);
    };
  }

  const priceOf = k => {
    const p = IAP.ready && CdvPurchase.store.get(IAP.id[k]);
    if (p && p.pricing && p.pricing.price) return p.pricing.price;
    return k === 'trial' ? 'חינם' : PLANS[k].p + ' ₪';
  };
  const TRIAL = { t: 'שבוע ניסיון חינם', d: 'כל המשחקים חוץ מ־18+, ל־7 ימים. בלי חיוב בכלל' };

  paywall = function (cont) {
    const fl = S.mode === 'flow', sp = S.mode === 'spicy', c = S.mode === 'couples' || sp;
    G._after = cont;
    const canTrial = IAP.ios && !sp && !LS.get('trial0', 0) && !ownMain();
    const ids = sp ? ['spicy', 'all'] : (canTrial ? ['trial', 'month', 'life', 'all'] : ['month', 'life', 'all']);
    const best = sp ? 'all' : canTrial ? 'trial' : 'life';
    G._plan = best;
    const info = k => k === 'trial' ? TRIAL : PLANS[k];
    const opt = k => `<button class="plan ${k === best ? 'on' : ''}" data-k="${k}" onclick="pickPlan('${k}')">
        ${k === best ? `<span class="tag">${k === 'trial' ? 'מתחילים כאן' : sp ? 'הכי משתלם' : 'הכי פופולרי'}</span>` : k === 'all' ? '<span class="tag">חבילה</span>' : ''}
        <b>${info(k).t}</b><span class="pp"><bdi>${priceOf(k)}</bdi></span><span class="pd">${info(k).d}${k === 'month' ? '. לא מתחדש' : ''}</span></button>`;
    const store = IAP.ios ? 'App Store' : 'Google Play';
    const m = $('#modal');
    m.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="pwt">
      <div id="pwt" class="disp" style="font-size:22px;text-align:center">${sp ? 'פותחים את 18+' : canTrial ? 'יאללה, מתחילים!' : 'פותחים את כל המשחקים'}</div>
      <p class="note" style="text-align:center;margin:6px 0 12px">${sp ? '18+ נפתח רק בקנייה, בלי ניסיון חינם.' : canTrial ? 'שבוע שלם חינם על כל המשחקים, ואחר כך מחליטים.' : 'שבוע הניסיון נגמר.'} כל קנייה היא תשלום אחד, בלי מנוי ובלי חיוב חוזר.</p>
      <div class="plans">${ids.map(opt).join('')}</div>
      <ul class="perks">
        <li>בלי הגבלת שחקנים, כמה חברים שבא לכם</li>
        <li>בחדר מכמה טלפונים רק מי שפותח את החדר צריך לקנות. כל השאר נכנסים בחינם</li>
        <li>התשלום מאובטח דרך ${store}</li>
      </ul>
      <button id="pwb" class="btn ${c ? 'pink' : ''}" ${fl ? 'style="background:var(--flow);box-shadow:0 6px 0 var(--flow-d)"' : ''} onclick="pay()">${buyTxt(best)}</button>
      <button class="btn ghost" onclick="${typeof R !== 'undefined' && R ? 'closeModal();roomRender()' : sp ? 'closeModal()' : fl ? 'go(home)' : 'go(menu)'}">אולי אחר כך</button>
      <button class="iap-restore" onclick="iapRestore()">שחזור רכישות</button>
      <p class="lg-agree">בתשלום אתם מסכימים ל<button onclick="legalSheet('terms')">תנאי השימוש</button> ול<button onclick="legalSheet('privacy')">מדיניות הפרטיות</button></p>
    </div>`;
    m.hidden = false;
  };
  window.buyTxt = k => k === 'trial' ? 'להתחיל שבוע חינם' : `לקנות ב־${priceOf(k)}`;
  pickPlan = function (k) {
    G._plan = k;
    document.querySelectorAll('.plan').forEach(b => b.classList.toggle('on', b.dataset.k === k));
    $('#pwb').textContent = buyTxt(k);
  };

  pay = function () {
    if (IAP.busy) return;
    const k = G._plan || 'life';
    if (!IAP.ready) { toast(`אין חיבור ל־${IAP.ios ? 'App Store' : 'Google Play'}. נסו שוב בעוד רגע`); return iapInit(); }
    const p = CdvPurchase.store.get(IAP.id[k]);
    const offer = p && p.getOffer();
    if (!offer) return toast('המוצר עוד לא זמין בחנות. נסו שוב מאוחר יותר');
    iapBusy(true);
    offer.order().then(err => {
      if (!err) return; /* ההמשך מגיע ב־approved */
      iapBusy(false);
      if (err.code !== CdvPurchase.ErrorCode.PAYMENT_CANCELLED) toast('הקנייה לא הושלמה. לא חויבתם');
    });
  };
}

function iapBusy(b) {
  IAP.busy = b;
  const el = $('#pwb');
  if (el) { el.disabled = b; if (b) el.textContent = 'רגע...'; else el.textContent = buyTxt(G._plan || 'life'); }
}

/* מעבד עסקה פעם אחת בלבד (לפי מזהה העסקה) ומחזיר אם נפתח משהו חדש */
function iapGrant(t) {
  const done = LS.get('iapTx', []);
  const tid = String(t.transactionId || '');
  if (tid && done.includes(tid)) return false;
  const o = own(); let got = false;
  const at = t.purchaseDate ? +new Date(t.purchaseDate) : Date.now();
  (t.products || []).forEach(p => {
    const k = IAP_KEY[p.id];
    if (!k) return;
    if (k === 'trial') { if (!LS.get('trial0', 0)) { LS.set('trial0', at || Date.now()); got = true; } }
    else if (k === 'month') { o.month = Math.max(o.month || 0, Date.now()) + 30 * 864e5; got = true; }
    else if (!o[k]) { o[k] = 1; got = true; }
  });
  LS.set('own', o);
  if (tid) { done.push(tid); LS.set('iapTx', done.slice(-200)); }
  return got;
}

/* רכישות לכל החיים לפי החנות (גם אחרי התקנה מחדש או בטלפון חדש) */
function iapSync() {
  const st = CdvPurchase.store, o = own(); let got = false;
  ['life', 'spicy', 'all'].forEach(k => { if (!o[k] && st.owned(IAP.id[k])) { o[k] = 1; got = true; } });
  LS.set('own', o);
  if (IAP.ios && !LS.get('trial0', 0)) {
    (st.localReceipts || []).forEach(r => (r.transactions || []).forEach(t => {
      if ((t.products || []).some(p => p.id === IAP.id.trial) && !LS.get('trial0', 0)) {
        LS.set('trial0', t.purchaseDate ? +new Date(t.purchaseDate) : Date.now()); got = true;
      }
    }));
  }
  return got;
}

function iapDone(k) {
  iapBusy(false);
  if (!$('#pwb')) return;
  closeModal(); typeof fxWin === 'function' && fxWin();
  toast(k === 'trial' ? 'שבוע חינם התחיל! תהנו' : k === 'month' ? 'נפתח לחודש! תהנו' : 'נפתח לתמיד! תהנו');
  const c = G._after; G._after = null; if (c) c();
}

function iapRestore() {
  if (!IAP.ready) { toast('אין חיבור לחנות. נסו שוב בעוד רגע'); return iapInit(); }
  toast('בודקים רכישות קודמות...');
  CdvPurchase.store.restorePurchases().then(() => {
    const got = iapSync();
    if (got || ownMain() || ownSpicy()) {
      toast('הרכישות שוחזרו ✓');
      if ($('#pwb') && (S.mode === 'spicy' ? ownSpicy() : ownMain())) iapDone('life');
    } else toast('לא נמצאו רכישות קודמות בחשבון הזה');
  });
}

function iapInit() {
  if (!IAP.on || IAP.ready || IAP.starting || !window.CdvPurchase) return;
  IAP.starting = true;
  const { store, ProductType, Platform } = CdvPurchase;
  const plat = IAP.ios ? Platform.APPLE_APPSTORE : Platform.GOOGLE_PLAY;
  const NC = ProductType.NON_CONSUMABLE;
  const list = [
    { id: IAP.id.month, type: IAP.ios ? ProductType.NON_RENEWING_SUBSCRIPTION : ProductType.CONSUMABLE, platform: plat },
    { id: IAP.id.life, type: NC, platform: plat },
    { id: IAP.id.spicy, type: NC, platform: plat },
    { id: IAP.id.all, type: NC, platform: plat }
  ];
  if (IAP.ios) list.push({ id: IAP.id.trial, type: NC, platform: plat });
  store.register(list);
  store.when()
    .approved(t => {
      const k = IAP_KEY[((t.products || [])[0] || {}).id];
      iapGrant(t);
      t.finish();
      if (IAP.busy) iapDone(k);
    })
    .receiptUpdated(() => iapSync());
  store.error(e => { if (IAP.busy) { iapBusy(false); toast('הקנייה לא הושלמה. לא חויבתם'); } console.warn('IAP', e && e.message); });
  store.initialize([plat]).then(() => { IAP.ready = true; IAP.starting = false; iapSync(); })
    .catch(() => { IAP.starting = false; });
}

if (IAP.on) {
  document.addEventListener('deviceready', iapInit, false);
  setTimeout(iapInit, 1500);
}
