// Aanmelden, de eerste keer instellen en de overgang naar Vandaag: één scherm dat verandert, geen losse schermen.
// Wat blijft beweegt mee (gekleurd vlak, balkjes van het logo, voortgang, knop), wat weggaat schuift kort weg, wat komt schuift na elkaar binnen.
const PKLEUR = { geel: '#FFC629', blauw: '#8FD3FF', groen: '#5BE08A', koraal: '#FF9E8A', inkt: '#16181D' };
const PVEER = 'cubic-bezier(.22,1,.36,1)', PGOLF = 320;
// Het startscherm is het icoon in het groot: wit bij licht, zwart bij donker, met de trap van 1, 2 en 3 blokken in blauw, groen en geel.
const podGrond = () => getComputedStyle(document.documentElement).getPropertyValue('--grond').trim();
function podThema() { if (!podAan() || pod.vorm !== 'start') return; pod.kleur = pod.balk = podGrond(); $('pvlak').replaceChildren(); $('pvlak').style.backgroundColor = pod.kleur; balkKleur(); }
matchMedia('(prefers-color-scheme:dark)').addEventListener('change', podThema);
const pod = { vorm: '', kleur: '', balk: '', knop: null, titel: null, laag: null, nr: 0 };
const podAan = () => !$('aanmelden').hidden;

// o: { vorm: start | stap, kleur, titel, sub, laag, kant (1 verder, -1 terug), deel (0 tot 1), terug, stil: [naam, actie] }
function podium(o) {
  zetPagina(wizard ? 'Instellen' : 'Aanmelden');
  const P = $('aanmelden'), eerst = P.hidden || !pod.vorm, stilstaan = eerst || rustig(), kant = o.kant ?? 1, vorm = o.vorm || 'stap', oudT = pod.titel, oudL = pod.laag, van = pod.vorm;
  if (P.hidden) { P.hidden = false; $('app').inert = true; if (!rustig() && !$('app').hidden) P.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220 }); }
  P.getAnimations().forEach(a => a.effect.getKeyframes().at(-1).opacity === '0' && a.cancel()); clearTimeout(pod.dicht); P.classList.remove('door', 'reist', 'voor_'); P.inert = false; pod.nr++; $('pstaven').getAnimations().forEach(a => a.cancel());
  const h = el('h1', '', ...o.titel.split(/(\S+-\S+)/).map((x, i) => i % 2 ? el('span', 'heel_', x) : x)), t = el('div', 'ptitel v-' + vorm, h, o.sub ? el('p', '', o.sub) : null); h.tabIndex = -1; h.id = 'ptitel'; if (oudT) oudT.firstChild.removeAttribute('id');
  const klaarGezet = eerst && !oudT && vorm === 'start' && !!$('ptitels').firstChild; if (!oudT) $('ptitels').replaceChildren(); // het startscherm stond al in de pagina: dan komt de titel niet nog eens binnen
  if (stilstaan) P.classList.add('meteen'); $('pvlak').style.transitionDelay = '';
  podFlip(() => {
    P.dataset.vorm = vorm; $('ptitels').append(t); pod.titel = t; pod.vorm = vorm; pod.laag = o.laag || null;
    if (o.laag) { if (!o.laag.isConnected) $('pinhoud').append(o.laag); o.laag.getAnimations().forEach(a => a.cancel()); o.laag.hidden = false; o.laag.inert = false; o.laag.scrollTop = 0; }
    $('lterug').onclick = o.terug || null; $('lterug').classList.toggle('weg_', !o.terug); $('lterug').tabIndex = o.terug ? 0 : -1; const b = $('pbalk'); b.classList.toggle('weg_', o.deel == null); b.firstChild.style.transform = `scaleX(${o.deel || 0})`; b.setAttribute('aria-valuenow', Math.round((o.deel || 0) * 100));
    const s = $('pstil'); s.hidden = !o.stil; if (o.stil) { s.textContent = o.stil[0]; s.onclick = o.stil[1]; }
    podStatus(''); podMeet();
  });
  if (o.kleur !== pod.kleur) podGolf(o.kleur, stilstaan);
  if (stilstaan) { void P.offsetWidth; P.classList.remove('meteen'); }
  if (oudT) podWeg(oudT, kant, stilstaan, true); if (oudL && oudL !== o.laag) podWeg(oudL, kant, stilstaan, !oudL.dataset.s);
  const na = van === 'start' ? smal() ? 330 : 240 : 160; // de nieuwe tekst komt pas als de oude weg is (120 ms) en het vlak en de balkjes voorbij zijn
  if (!rustig()) { const op = vorm !== 'stap'; if (!klaarGezet) podKom([...t.children], kant, op, eerst ? 0 : na); if (o.laag && o.laag !== oudL) podKom([...o.laag.children], kant, op, eerst ? 60 : na + 40); if (eerst && vorm === 'start') podGroei(); }
}
function podWeg(n, kant, meteen, verwijder) {
  const klaar = () => { if (n === pod.laag || n === pod.titel) return; verwijder ? n.remove() : n.hidden = true; }; n.inert = true; if (meteen) return klaar();
  const a = n.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: `translateX(${-kant * 52}px)` }], { duration: 120, easing: 'ease-in', fill: 'forwards' }); a.onfinish = () => { klaar(); a.cancel(); };
}
const podKom = (l, kant, op, na) => l.slice(0, 14).forEach((n, i) => n.animate([{ opacity: 0, transform: op ? 'translateY(40px)' : `translateX(${kant * 52}px)` }, { opacity: 1, transform: 'none' }], { duration: 620, delay: na + i * 55, easing: PVEER, fill: 'backwards' }));
const podGroei = () => $('pstaven').querySelectorAll('i').forEach((n, i) => n.animate([{ transform: 'scaleY(0)' }, { transform: 'none' }], { duration: 900, delay: 120 + i * 110, easing: PVEER, fill: 'backwards' }));
// De nieuwe kleur groeit in 320 ms als een cirkel over de oude, vanuit de knop waarop je tikte. Kleuren mengen nooit.
// Liggend staat het gekleurde vlak links, zoals op een laptop.
const podSmal = () => smal() && !liggend();
document.getElementById('aanmelden').addEventListener('click', e => { const k = e.target.closest('button'); if (k) { const r = k.getBoundingClientRect(); pod.knop = { p: [r.left + r.width / 2, r.top + r.height / 2], t: performance.now() }; } }, true);
const podVan = () => { if (pod.knop && performance.now() - pod.knop.t < 8000) return pod.knop.p; const r = $('lvolg').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }; // met Enter of na het wachten op het net: de grote knop
function podGolf(kleur, meteen) {
  const V = $('pvlak'), nr = pod.nr, van = podVan(); pod.knop = null; pod.kleur = kleur; const zet = () => { pod.balk = kleur; balkKleur(); };
  if (meteen) { V.style.backgroundColor = kleur; V.replaceChildren(); return zet(); }
  const o = V.getBoundingClientRect(), W = V.clientWidth, H = V.clientHeight, x = van[0] - o.left, y = van[1] - o.top, R = Math.hypot(Math.max(x, W - x), Math.max(y, H - y)) + 20, g = el('span'); g.style.backgroundColor = kleur; V.append(g);
  g.animate([{ clipPath: `circle(0px at ${x}px ${y}px)` }, { clipPath: `circle(${R}px at ${x}px ${y}px)` }], { duration: PGOLF, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'both' }).onfinish = () => { V.style.backgroundColor = kleur; for (const n of [...V.children]) { n.remove(); if (n === g) break; } };
  setTimeout(() => { if (nr === pod.nr) zet(); }, PGOLF * (.1 + .5 * Math.hypot(x - W / 2, y) / R)); // de balk bij de klok verandert als de cirkel daar aankomt
}
// Wat van plaats verandert (knop), glijdt mee in plaats van te springen. Ook als het toetsenbord open- of dichtgaat; de curve is die van iPhone.
let podLoopt = null;
function podFlip(doe) {
  const v = $('pvoet'), P = $('aanmelden'); if (P.hidden || rustig() || P.classList.contains('meteen')) return doe();
  const a = v.getBoundingClientRect(); doe(); podLoopt?.cancel(); podLoopt = null; const b = v.getBoundingClientRect(), dx = a.left - b.left, dy = a.top - b.top; if (!b.height || Math.abs(dx) + Math.abs(dy) + Math.abs(a.width - b.width) < 2) return;
  podLoopt = v.animate([{ transform: `translate(${dx}px,${dy}px)`, width: a.width + 'px' }, { transform: 'none', width: b.width + 'px' }], smal() ? { duration: 420, easing: 'cubic-bezier(.38,.7,.125,1)' } : { duration: 700, easing: PVEER });
}
const vloeiMee = doe => podAan() ? podFlip(() => { doe(); podMeet(); }) : doe();
// Maten van het gekleurde vlak en de balkjes. Alles hangt af van de hoogte van de titel en de knoppen.
function podMeet() {
  const P = $('aanmelden'); if (P.hidden || !pod.titel) return; const W = P.clientWidth, H = P.clientHeight, vorm = pod.vorm, voet = $('pvoet'), vh = pod.vh = voet.offsetHeight, px = v => Math.round(v * 10) / 10 + 'px'; pod.th = pod.titel.offsetHeight;
  P.classList.toggle('krap', podSmal() && document.documentElement.classList.contains('klavier') && H - (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--kb')) || 0) < 390); // klein scherm met het toetsenbord open: enkel de titel blijft
  P.style.setProperty('--voet', vh + 'px'); let clip, B; const kop = $('pkop').offsetTop + 34;
  const trap = (w, midden, y, tussen = w * .163) => ({ x: [0, 1, 2].map(i => midden - w * 1.5 - tussen + i * (w + tussen)), w, y, h: [w, w * 2, w * 3], r: w * .306 + 'px', k: [PKLEUR.blauw, PKLEUR.groen, PKLEUR.geel] });
  const klein = rechts => ({ ...trap(10.500, rechts - 18.500, kop, 2.500), k: Array(3).fill(PKLEUR.inkt) }); // op een kleurvlak blijft de trap zwart
  if (podSmal()) {
    const ph = vorm === 'stap' ? pod.titel.offsetTop + pod.titel.offsetHeight + 22 : H - vh; pod.ph = ph; if (pod.laag) pod.laag.style.setProperty('--t', ph + 'px');
    clip = [0, 0, H - ph, 0, 0, 32]; const vrij = ph - pod.titel.offsetTop - pod.titel.offsetHeight - 52;
    B = vorm === 'start' ? trap(Math.max(20, Math.min((Math.min(W, 460) - 48) / 3.327, vrij / 3)), W / 2, ph - 24) : klein(W - 20);
  } else {
    pod.ph = H; clip = vorm === 'stap' ? liggend() ? [0, W * .58, 0, 0, 0, 0] : [16, W * .58, 16, 16, 36, 36] : [0, 0, 0, 0, 0, 0];
    B = vorm === 'stap' ? klein(W * .42 - 31) : (w => trap(w, W * .74, H / 2 + w * 1.5))(Math.min(W * .125, H * .24));
  }
  const [bo, re, on, li, r1, r2] = clip; // Op gsm hangt de onderrand vast aan de bovenkant: gaat het toetsenbord dicht, dan verandert de hoogte van het scherm en mag de kop niet mee uitrekken.
  $('pvlak').style.clipPath = `inset(${px(bo)} ${px(re)} ${podSmal() ? `calc(100% - ${px(pod.ph)})` : px(on)} ${px(li)} round ${r1}px ${r1}px ${r2}px ${r2}px)`;
  $('pstaven').querySelectorAll('i').forEach((n, i) => { Object.assign(n.style, { left: px(B.x[i]), top: px(B.y - B.h[i]), width: px(B.w), height: px(B.h[i]), borderRadius: B.r, backgroundColor: B.k[i] }); });
}
// Klaar: het gekleurde vlak krimpt tot de kop van de app, die er al achter staat.
function podDicht() {
  const P = $('aanmelden'); if (P.hidden) return; $('app').inert = false; const weg = () => { P.hidden = true; P.inert = false; P.classList.remove('door', 'voor_'); pod.vorm = ''; if (pod.titel) pod.titel.remove(); if (pod.laag) pod.laag.dataset.s ? pod.laag.hidden = true : pod.laag.remove(); pod.titel = pod.laag = null; $('pvlak').replaceChildren(); $('pvlak').style.transitionDelay = ''; $('pstaven').getAnimations().forEach(a => a.cancel()); balkKleur(); };
  document.activeElement?.closest?.('#aanmelden') && document.activeElement.blur(); if (rustig() || $('app').hidden) return weg();
  const k = $('kop').getBoundingClientRect(), W = P.clientWidth, H = P.clientHeight, r = smal() ? [0, 32] : [32, 32]; pod.nr++; P.inert = true; const uitStap = pod.vorm === 'stap', wacht = smal() ? 140 : 110; P.classList.add('door'); P.dataset.vorm = 'app'; $('pvlak').style.transitionDelay = wacht + 'ms';
  if (pod.titel) pod.titel.animate([{ opacity: 1 }, { opacity: 0, transform: 'translateY(-26px)' }], { duration: 120, easing: 'ease-in', fill: 'forwards' }); if (pod.laag) pod.laag.animate([{ opacity: 1 }, { opacity: 0, transform: 'translateX(-40px)' }], { duration: 120, easing: 'ease-in', fill: 'forwards' });
  if (pod.kleur !== kopEcht()) podGolf(kopEcht()); pod.kleur = '';
  $('pvlak').style.clipPath = `inset(${Math.max(0, k.top)}px ${Math.max(0, W - k.right)}px calc(100% - ${k.bottom}px) ${Math.max(0, k.left)}px round ${r[0]}px ${r[0]}px ${r[1]}px ${r[1]}px)`;
  $('pstaven').animate([{ opacity: 1 }, { opacity: 0 }], { duration: 120, easing: 'linear', fill: 'forwards' });
  // Op laptop reist het vlak over een leeg scherm naar zijn plaats. Pas dan staat Vandaag er, en de inhoud verschijnt in 200 ms.
  if (!smal()) {
    P.classList.add('reist'); const nr = pod.nr, daar = () => {
      if (nr !== pod.nr || !P.classList.contains('reist')) return; P.classList.remove('reist'); weg();
      for (const n of [...$('kop').children].filter(n => n.id !== 'kopwas').concat($('scherm'), $('zij'))) n.animate([{ opacity: 0 }, { opacity: 1 }], { duration: SNEL, easing: 'ease-out' });
    };
    pod.dicht = setTimeout(daar, wacht + 440); return;
  }
  // De inhoud van de kop komt binnen zodra het vlak er bijna is: nooit een lege gele kop. Kom je van een stap, dan komt ook de rest zacht op.
  const in_ = (n, na, y) => n && n.animate([{ opacity: 0, transform: `translateY(${y}px)` }, { opacity: 1, transform: 'none' }], { duration: 460, delay: na, easing: PVEER, fill: 'backwards' });
  { [...$('kop').children].filter(n => n.id !== 'kopwas').forEach((n, i) => in_(n, wacht + 200 + i * 60, 14)); if (uitStap) { const g = getComputedStyle(document.documentElement).getPropertyValue('--grond').trim(); P.animate([{ background: g }, { background: g }], { duration: wacht }); $('kop').animate([{ opacity: 0 }, { opacity: 0 }], { duration: wacht + 190 }); in_($('scherm'), wacht, 20); in_($('menu'), wacht, 0); in_($('voegtoe'), wacht, 0); } }
  pod.dicht = setTimeout(() => { P.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220, fill: 'forwards' }).onfinish = e => { if (!P.classList.contains('door')) return; weg(); e.target.cancel(); }; }, wacht + 200);
}
// iOS geeft de ruimte voor de streep onderaan pas na het eerste beeld door, en ook het lettertype kan later komen: meet dan opnieuw, zonder beweging.
const podNa = () => { if (!pod.titel || !podAan() || podDoor()) return; const v = $('pvoet').offsetHeight, th = pod.titel.offsetHeight; if (v === pod.vh && th === pod.th) return; const P = $('aanmelden'); P.classList.add('meteen'); podMeet(); void P.offsetWidth; P.classList.remove('meteen'); podThuis(); };
const podDoor = () => $('aanmelden').classList.contains('door');
// De hoogte van die streep is per toestel gelijk: onthouden, dan staat de knop de volgende keer meteen goed.
function podThuis() { if (!alsApp || !smal() || document.documentElement.classList.contains('klavier')) return; const n = el('i'); n.style.cssText = 'position:fixed;visibility:hidden;height:env(safe-area-inset-bottom)'; document.body.append(n); const h = n.offsetHeight; n.remove(); if (h > 0 && h < 60) try { localStorage.setItem('gradus-thuis', h); } catch (_) {} }
try { const h = +localStorage.getItem('gradus-thuis'); if (h && navigator.standalone) document.documentElement.style.setProperty('--thuis', h + 'px'); } catch (_) {}
const podKijk = new ResizeObserver(() => podNa()); podKijk.observe(document.getElementById('pvoet'), { box: 'border-box' }); addEventListener('load', () => document.fonts?.ready.then(podNa));
// ---------- velden invullen op gsm ----------
// Het veld waarin je typt staat altijd volledig tussen de titel en de knop.
function podToon() {
  const v = document.activeElement, l = pod.laag; if (!smal() || !l || !l.contains(v) || !v.matches('input')) return;
  const n = (v.closest('.pveld,.pzoek') || v).getBoundingClientRect(), r = l.getBoundingClientRect(), dy = n.bottom + 12 > r.bottom ? Math.min(n.bottom + 12 - r.bottom, n.top - r.top - 8) : n.top - 8 < r.top ? n.top - 8 - r.top : 0;
  if (Math.abs(dy) > 1) l.scrollBy({ top: dy, behavior: rustig() ? 'auto' : 'smooth' });
}
const podVelden = () => pod.laag ? [...pod.laag.querySelectorAll('input:not([type=checkbox],[type=range],[type=date])')].filter(i => i.offsetParent) : [];
// Enter gaat naar het volgende veld. Is er geen, dan gaat het toetsenbord dicht en zie je wat er nog ontbreekt.
function podVerder(i) { const l = podVelden(), n = l[l.indexOf(i) + 1]; n ? n.focus({ preventScroll: true }) : i.blur(); }
{
  const P = document.getElementById('aanmelden'); let start = null; window.podKlaar = true;
  P.addEventListener('focusin', e => { if (!e.target.matches('.plaag input')) return; const l = podVelden(); e.target.enterKeyHint = l.indexOf(e.target) < l.length - 1 ? 'next' : 'go'; });
  P.addEventListener('keydown', e => { if (e.key !== 'Enter' || e.isComposing || !e.target.matches('.plaag input:not([type=checkbox])')) return; const l = podVelden(); if (l.indexOf(e.target) < l.length - 1 || document.getElementById('lvolg').disabled) { e.preventDefault(); podVerder(e.target); } });
  // iOS verschuift de pagina als het denkt dat het veld onder het toetsenbord komt. Op het moment van de focus staat het daarom even bovenaan, onzichtbaar.
  P.addEventListener('touchstart', e => { const i = e.target.closest?.('.plaag label, .plaag input'), v = i && (i.matches('input') ? i : i.querySelector('input:not([type=checkbox],[type=range],[type=date])')); start = v && v.type !== 'checkbox' && v.type !== 'range' && v.type !== 'date' && v !== document.activeElement ? { v, x: e.touches[0].clientX, y: e.touches[0].clientY } : null; }, { passive: true });
  P.addEventListener('touchend', e => {
    const s = start; start = null; if (!s || !smal() || !e.cancelable) return; const t = e.changedTouches[0]; if (Math.hypot(t.clientX - s.x, t.clientY - s.y) > 10) return; e.preventDefault();
    const v = s.v; v.style.transform = `translateY(${Math.round(90 - v.getBoundingClientRect().top)}px)`; v.style.opacity = 0; v.focus({ preventScroll: true }); requestAnimationFrame(() => { v.style.transform = v.style.opacity = ''; });
  });
}
function podStatus(tekst, fout) { const s = $('loginstatus'); s.textContent = fout && tekst ? gewoneTaal(tekst) : tekst || ''; s.classList.toggle('rood', !!fout); }
let podTijd; addEventListener('resize', () => { if (podAan()) { $('aanmelden').classList.add('meteen'); podMeet(); clearTimeout(podTijd); podTijd = setTimeout(() => $('aanmelden').classList.remove('meteen'), 120); } });

// ---------- aanmelden ----------
// Stap 1 maakt een account, stap 2 is voor wie er al een heeft: hetzelfde veld voor je e-mailadres, met je wachtwoord erbij.
// Geen enkel scherm zegt of een adres al een account heeft.
let loginStap = 0, codeVan = 1, nieuwWw = false, wachtOpWw = false, viaWachtwoord = false;
const loginLaag = n => $('login').querySelector(`.plaag[data-s="${n === 2 ? 1 : n}"]`) || null, mailGoed = () => $('email').validity.valid && !!$('email').value.trim();
const LSTAP = [
  () => ({ vorm: 'start', kleur: podGrond(), titel: 'Gradus', sub: 'Je punten, je rooster en je taken op één plek.', stil: ['Ik heb al een account', () => toonLoginStap(2, true)] }),
  () => ({ kleur: PKLEUR.blauw, titel: 'Wat is je e-mailadres?', sub: 'We sturen je een code. Zo weten we dat het van jou is.', deel: .12, stil: ['Ik heb al een account', () => toonLoginStap(2, true)] }),
  () => ({ kleur: PKLEUR.blauw, titel: 'Welkom terug', sub: 'Meld je aan met je e-mailadres.', stil: ['Maak een account', () => toonLoginStap(1, true)] }),
  () => ({ kleur: PKLEUR.blauw, titel: 'Vul de code in', sub: demoMail() ? 'Je demo-code staat in de beheerapp.' : `Ze staat in de mail naar ${$('email').value.trim()}.`, deel: codeVan === 2 ? null : .24 }),
  () => ({ kleur: PKLEUR.blauw, titel: nieuwWw ? 'Kies een nieuw wachtwoord' : 'Kies een wachtwoord', sub: 'Daarmee meld je je de volgende keer aan.', deel: nieuwWw ? null : .36 }),
];
function loginGeldig() { return loginStap === 0 || (loginStap === 1 ? mailGoed() : loginStap === 3 ? /^\d{6,10}$/.test($('code').value.trim()) : loginStap === 4 ? $('nieuwww').value.length >= 8 : mailGoed() && (demoMail() || !!$('wachtwoord').value)); }
function toonLoginStap(n, focus) {
  const kant = n < loginStap ? -1 : 1, laag = loginLaag(n), open_ = !!document.activeElement?.closest?.('#aanmelden .plaag input'); if (podAan() && pod.vorm && loginStap === n && !wizard && pod.laag === laag) return loginKnop();
  if (n === 1 || n === 2) { const w = $('wwblok'), toon = n === 2; if (toon && w.hidden && pod.laag === laag && !rustig()) w.animate([{ opacity: 0, transform: 'translateY(-10px)' }, { opacity: 1, transform: 'none' }], { duration: 320, easing: PVEER }); w.hidden = !toon; }
  loginStap = n; wizard = null; wwDicht($('aanmelden')); podium({ ...LSTAP[n](), kant, laag, terug: n && n !== 4 ? () => toonLoginStap(n === 3 ? codeVan : 0, true) : null }); loginKnop();
  // Op gsm komt het toetsenbord pas als je zelf op het veld tikt. Staat het al open, dan blijft het open voor het volgende veld.
  if (focus && n && (muis() || open_)) $(['', 'email', mailGoed() ? 'wachtwoord' : 'email', 'code', 'nieuwww'][n]).focus({ preventScroll: true });
}
// Een grijze knop zegt zelf wat er nog ontbreekt.
function loginKnop() {
  if (wizard) return; const n = loginStap, k = $('lvolg'); k.disabled = !loginGeldig();
  k.textContent = !k.disabled ? ['Maak een account', 'Code aanvragen', demoMail() ? 'Volgende' : 'Aanmelden', 'Volgende', nieuwWw ? 'Opslaan' : 'Volgende'][n] : n < 3 && !mailGoed() ? 'Vul je e-mailadres in' : n === 2 ? 'Vul je wachtwoord in' : n === 3 ? 'Vul de code uit je mail in' : 'Kies minstens 8 tekens';
}

// ---------- de eerste keer instellen ----------
let wizard = null; // { stap, w: de keuzes }
function naStartNodig() { if (wizard && inst.ingesteld && !wizard.zelf) sluitInstel(); } // op een ander toestel al gedaan
const moetInstellen = () => !inst.ingesteld || (!inst.school && scholen?.length) || inst.akkoord !== PRIVACY;
async function naStart() {
  if (!geladen || $('installeer').open || BEKIJK) return;
  if (moetInstellen()) return wizard ? null : instellen();
  podDicht(); if (!uitlegWeg() && (agenda().length || lijst('punt').length)) await toonUitleg(); // is er nog niets, dan staat de uitleg al op Vandaag
}
function sluitInstel() { wizard = null; podDicht(); }
function instellen() {
  wizard = { stap: 0, zelf: !!inst.ingesteld, gekoppeld: !!inst.ingesteld && gekoppeld, w: { niveau: inst.niveau || '', school: inst.school || '', naam: inst.naam || '', klas: inst.klas || '', jaar: inst.jaar || '', aandeel: inst.aandeel, thema: inst.thema || '', akkoord: inst.akkoord === PRIVACY } };
  const terug_ = koppelTerug(); if (terug_ && !wizard.zelf) { Object.assign(wizard.w, terug_.w); wizard.stap = terug_.stap; } // terug van het herladen voor de extensie
  if (wizard.zelf && inst.niveau && !inst.school) wizard.stap = 1; // enkel de school ontbreekt nog
  else if (wizard.zelf && inst.akkoord !== PRIVACY) wizard.enkelAkkoord = true; // enkel het akkoord ontbreekt nog
  wizard.enkelAkkoord ? tekenAkkoord() : tekenInstel(1);
}
const normaal = s => `${s.afkorting || s.naam} rekent normaal ${s.dw}% dagelijks werk en ${100 - s.dw}% proefwerken.`;
function kiesSchool(s) { wizard.w.school = s.id; wizard.w.aandeel = s.dw ?? (s.id === inst.school ? inst.aandeel : 40); }
const pkeus = (titel, uitleg, aan_, kies) => { const k = knop('pkeus', () => { const g = k.parentNode; kies(); g?.querySelectorAll('.pkeus').forEach(x => x.setAttribute('aria-pressed', x === k)); podKnop(); }, el('span', 'groei', el('b', '', titel), uitleg ? el('span', '', uitleg) : null), ikoon('M5 12.500l4.500 4.500L19 7.500')); k.setAttribute('aria-pressed', aan_); return k; };
const pveld = (naam, i) => el('label', 'pveld', el('span', '', naam), i);
const pstapje = (n, t) => el('div', 'pstapje', el('i', '', String(n)), el('span', '', t));
const pnoot = t => el('p', 'pnootje', t);
function schoolKeuze() {
  const w = wizard.w; if (!scholen) return [pnoot('De lijst met scholen kon niet geladen worden. Je kan verder en je school later kiezen bij Profiel.')];
  const l_ = el('div', 'pkeuzes'), toon = () => {
    const q = (wizard.zoek || '').trim().toLowerCase(), l = scholen.filter(s => s.niveau === w.niveau && `${s.naam} ${s.afkorting} ${s.gemeente}`.toLowerCase().includes(q)).sort((a, b) => (b.id === w.school) - (a.id === w.school));
    l_.replaceChildren(...l.slice(0, 40).map(s => pkeus(s.naam, [s.gemeente, s.status === 'wacht' && 'wacht op goedkeuring'].filter(Boolean).join(', '), w.school === s.id, () => { kiesSchool(s); if (!muis()) document.activeElement?.blur(); }))); if (!l.length) l_.append(pnoot(q ? 'Geen school gevonden. Voeg ze hieronder toe.' : 'Er staan nog geen scholen in de lijst.')); else if (l.length > 40) l_.append(pnoot('Typ een stuk van de naam om de rest te zien.'));
  };
  const z = el('input'); Object.assign(z, { type: 'search', placeholder: 'Naam of gemeente', value: wizard.zoek || '', autocomplete: 'off' }); z.setAttribute('aria-label', 'Zoek je school'); z.oninput = () => { wizard.zoek = z.value; toon(); }; toon();
  return [el('div', 'pzoek', ikoon('M11 4a7 7 0 100 14 7 7 0 000-14M16 16l4.500 4.500'), z), l_, knop('plink', () => { wizard.nieuw = { naam: wizard.zoek || '', gemeente: '', dw: '' }; tekenInstel(1); }, '+ Mijn school staat er niet bij')];
}
function schoolFormulier(hoger) {
  const n = wizard.nieuw, v = (sleutel, naam, extra) => { const i = el('input'); Object.assign(i, { type: 'text', autocomplete: 'off', value: n[sleutel], ...extra }); i.oninput = () => n[sleutel] = i.value; return pveld(naam, i); };
  return [v('naam', 'Naam van de school', { maxLength: 100 }), v('gemeente', 'Gemeente', { maxLength: 60 }), hoger ? null : v('dw', 'Aandeel dagelijks werk in % (mag leeg)', { inputMode: 'numeric', maxLength: 3 }), pnoot('Je kan ze meteen gebruiken. Anderen zien je school zodra ze is goedgekeurd.')];
}
async function voegSchoolToe() {
  const n = wizard.nieuw, niveau = wizard.w.niveau, naam = n.naam.trim(), dw = String(n.dw).trim() === '' ? null : Math.round(Number(String(n.dw).replace(',', '.'))), mis = t => podStatus(t, true);
  const [iN, , iD] = [...pod.laag.querySelectorAll('.pveld input')], fout = [[iN, naam.length < 2 && 'Vul de naam van je school in.'], [iD, dw !== null && !(dw >= 0 && dw <= 100) && 'Het aandeel moet tussen 0 en 100 liggen.']].filter(x => x[0] && x[1]); for (const [i, t] of fout) { i.dataset.eigenfout = 1; toonVeldFout(i, t); schud(i); } if (fout.length) return void fout[0][0].focus();
  let s = scholen.find(x => x.niveau === niveau && x.naam.toLowerCase() === naam.toLowerCase());
  if (!s) {
    const { data, error } = await db.from('scholen').insert({ naam, gemeente: n.gemeente.trim(), niveau, dw: niveau === 'secundair' ? dw : null }).select('id,naam,afkorting,gemeente,niveau,dw,status').single();
    if (error) return mis(/row-level security/i.test(error.message) ? 'Je hebt al vijf scholen die op goedkeuring wachten.' : 'Mislukt: ' + error.message); scholen.push(s = data);
  }
  kiesSchool(s); wizard.nieuw = null; wizard.zoek = ''; tekenInstel(-1);
}
const pakkoord = (naar, ...tekst) => { const i = el('input'); i.type = 'checkbox'; i.checked = naar(); i.onchange = () => { naar(i.checked); podKnop(); }; return el('label', 'pakkoord', i, el('span', '', ...tekst)); };
// Een gewijzigde privacyverklaring: enkel opnieuw aanvaarden, niet alles opnieuw instellen.
function tekenAkkoord() {
  let ja = false; const l = el('div', 'plaag', el('p', 'puitl_', PRIVACY_NIEUW), pakkoord(v => v === undefined ? ja : ja = v, 'Ik heb de ', privacyLink(), ' gelezen en ga akkoord.'));
  Object.assign(wizard, { geldig: () => ja, reden: () => 'Vink het akkoord aan', tekst: 'Akkoord', verder: async () => { try { await bewaarInst({ akkoord: PRIVACY }); teken(); sluitInstel(); } catch (e) { podStatus('Mislukt: ' + e.message, true); } } });
  podium({ kleur: PKLEUR.blauw, titel: 'Onze privacyverklaring is aangepast', laag: l, stil: ['Afmelden', () => meldAf(() => { wizard = null; return db.auth.signOut({ scope: 'local' }); })] }); podKnop();
}
// Per stap: kleur, titel, uitleg en inhoud.
const ISTAP = {
  niveau: (w) => ({ kleur: PKLEUR.geel, titel: 'Waar studeer je?', sub: 'Zo toont Gradus enkel wat je nodig hebt.', inhoud: [el('div', 'pkeuzes', ...Object.entries(NIVEAUS).map(([k, [t, u]]) => pkeus(t, u, w.niveau === k, () => { w.niveau = k; if (schoolVan(w.school)?.niveau !== k) w.school = ''; })))], geldig: () => !!w.niveau, reden: () => 'Kies waar je studeert' }),
  school: (w, hoger) => wizard.nieuw ? { kleur: PKLEUR.geel, titel: 'Voeg je school toe', inhoud: schoolFormulier(hoger), tekst: 'Toevoegen', geldig: () => wizard.nieuw?.naam.trim().length > 1, reden: () => 'Vul de naam in' }
    : { kleur: PKLEUR.geel, titel: 'Op welke school zit je?', sub: hoger ? null : 'We nemen meteen over hoe je school punten telt.', inhoud: schoolKeuze(), geldig: () => !(scholen && !w.school), reden: () => 'Kies je school' },
  jij: (w, hoger) => {
    const v = (sleutel, naam, extra) => { const i = el('input'); Object.assign(i, { type: 'text', value: w[sleutel], maxLength: 60, autocomplete: 'off', ...extra }); i.oninput = () => { w[sleutel] = i.value; podKnop(); if (sleutel === 'klas') kg?.toon(); }; return pveld(naam, i); };
    const kg = !hoger && w.school && stand('groepen') !== 'weg' && aan('groepen') && !(w.school === inst.school && klasZelfde(klasGroep())) ? klasInstel(w) : null;
    return { kleur: PKLEUR.groen, titel: 'Wie ben je?', inhoud: [v('naam', 'Voornaam', { autocomplete: 'given-name' }), ...(hoger ? [v('klas', 'Opleiding', { placeholder: 'Bv. Bio-ingenieur' }), v('jaar', 'Jaar', { placeholder: 'Bv. 1e bachelor' })] : [v('klas', 'Klas', { placeholder: 'Bv. 5BTCSW1' }), kg?.vlak]), pakkoord(x => x === undefined ? w.akkoord : w.akkoord = x, 'Ik ben 13 jaar of ouder, heb de ', privacyLink(), ' gelezen en ga akkoord.')],
      geldig: () => !!(w.naam.trim() && w.akkoord), reden: () => w.naam.trim() ? 'Vink het akkoord aan' : 'Vul je voornaam in' };
  },
  // Enkel als Gradus nog niet weet hoe deze school telt.
  punten: w => ({ kleur: PKLEUR.groen, titel: 'Hoe tellen je punten?', sub: 'Je school is nieuw in Gradus. Versleep de grens naar de juiste verdeling.', inhoud: [verdeelBalk(w.aandeel, v => { w.aandeel = v; }).balk, pnoot('Weet je dit niet? Behoud deze verdeling. Je kan ze later aanpassen bij Instellingen, Vakken.')] }),
  smartschool: () => koppelStap(),
};
// Enkel wat nodig is om te beginnen. De rest staat bij Profiel, en over herinneringen gaat het pas bij je eerste toets (zie toetsVraag).
const schoolTelt = w => { const s = schoolVan(w.school); return !s || s.dw !== null && s.dw !== undefined; };
const instelStappen = w => { const hoger = w.niveau === 'hogeschool' || w.niveau === 'universiteit'; return { hoger, l: ['niveau', 'school', ...(hoger || schoolTelt(w) ? [] : ['punten']), 'jij', ...(hoger || wizard?.gekoppeld ? [] : ['smartschool'])] }; };
function podKnop() { if (!wizard) return; const k = $('lvolg'), mis = wizard.geldig && !wizard.geldig(); k.disabled = !!mis; k.textContent = mis ? wizard.reden() : wizard.tekst; }
const podSlot = werk => metSlot($('lvolg'), werk);
// richting: 1 verder, -1 terug, 0 enkel de inhoud van deze stap vernieuwen
function tekenInstel(richting = 1) {
  if (!wizard || wizard.enkelAkkoord) return; const W = wizard, w = W.w, { hoger, l } = instelStappen(w), stap = l[W.stap], laatste = W.stap === l.length - 1, d = ISTAP[stap](w, hoger), inhoud = d.inhoud.filter(Boolean);
  const ga = n => { W.stap += n; tekenInstel(n); };
  Object.assign(W, { geldig: d.geldig || null, reden: d.reden || null, tekst: d.tekst || (laatste ? 'Naar Gradus' : 'Volgende'), verder: async () => { if (W.geldig && !W.geldig()) return podKnop(); if (stap === 'school' && W.nieuw) return voegSchoolToe(); d.doe ? await d.doe() : laatste ? await instelKlaar() : ga(1); } });
  if (!richting && pod.laag?.dataset.stap === stap) { pod.laag.replaceChildren(...inhoud); if (stap === 'smartschool') { $('pstil').hidden = !d.stil; if (d.stil) { $('pstil').textContent = d.stil[0]; $('pstil').onclick = d.stil[1]; } podMeet(); } return podKnop(); }
  const laag = el('div', 'plaag', ...inhoud); laag.dataset.stap = stap; if (!muis()) document.activeElement?.blur?.();
  podium({ kleur: d.kleur, titel: d.titel, sub: d.sub, laag, kant: richting || 1, deel: W.zelf ? (W.stap + 1) / l.length : .5 + .5 * W.stap / (l.length - 1),
    terug: W.nieuw ? () => { W.nieuw = null; tekenInstel(-1); } : W.stap > 0 ? () => ga(-1) : null, stil: d.stil || (W.zelf && !W.stap && !W.nieuw ? ['Annuleren', () => { zetThema(inst.thema || ''); sluitInstel(); }] : null) }); podKnop();
  const i = laag.querySelector('input:not([type=checkbox],[type=range],[type=date])'); (muis() && i && stap !== 'school' ? i : $('ptitel')).focus({ preventScroll: true });
}
async function instelKlaar() {
  const w = wizard.w, { hoger } = instelStappen(w), naam = w.naam.trim();
  try { await bewaarInst({ niveau: w.niveau, school: w.school, naam, klas: w.klas.trim(), jaar: hoger ? w.jaar.trim() : '', aandeel: w.aandeel, thema: w.thema, meld: meldKeuze(), ...(wizard.zelf ? {} : { toetsvraag: 'straks' }), ...(!hoger && w.klasgroep === false && klasSleutel(w.klas) ? { klasgroep: `${w.school}:${klasSleutel(w.klas)}` } : {}), ingesteld: true, akkoord: PRIVACY }); }
  catch (e) { return podStatus('Mislukt: ' + e.message, true); }
  // Je klasgroep: op de achtergrond, het mag het instellen nooit tegenhouden. Lukt het niet, dan staat de kaart bij Samen.
  if (!hoger && w.klasgroep && klasKan() && !klasZelfde(klasGroep())) klasVraag(!!klasGroep(), true).then(() => { if (!podAan()) isSamen() ? verversSamen() : menu(); }).catch(() => {});
  const einde = () => { wizard = null; zetHuidig(); scherm = hoger && !mijnVakken().length ? 'punten' : 'vandaag'; teken(); podDicht(); };
  einde();
}
addEventListener('keydown', e => { if (e.key === 'Escape' && wizard?.zelf && !wizard.enkelAkkoord && !document.querySelector('dialog[open]')) { zetThema(inst.thema || ''); sluitInstel(); } });
