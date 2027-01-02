// 19: één regel voor alles wat je kan aanklikken. Aanwijzen (enkel met een muis): een rij krijgt een lichtgrijs vlak, een gekleurd vlak wordt 6% donkerder.
// Heeft iets zelf geen vlak (een rij, een tekstknop), dan tekenen we er een rond de inhoud: altijd met lucht rond de tekst, ronde hoeken, en nooit over iets anders heen.
// Indrukken: een rij krijgt meteen hetzelfde vlak, een knop krimpt naar 97%. Uitgeschakeld: geen reactie.
const REAGEERT = 'button,a[href],select,summary,[role=button],[role=option],[role=menuitem],label:has(input:is([type=checkbox],[type=radio],[type=file])),.bubbel.bstuk';
const vlakKleur = (n, wat = 'backgroundColor') => { const m = /^(?:rgba?\(|color\(srgb )([^)]+)/.exec(getComputedStyle(n)[wat]), l = m ? m[1].split(/[\s,/]+/).filter(Boolean).map(Number) : [0, 0, 0, 0], d = /^color/.test(getComputedStyle(n)[wat]) ? 1 : 255; return { r: l[0] / d, g: l[1] / d, b: l[2] / d, a: l[3] ?? 1 }; };
const vlakLicht = k => { const f = c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; return .2126 * f(k.r) + .7152 * f(k.g) + .0722 * f(k.b); };
// Waar staat er echt iets? Tekst, tekens en beelden.
function inhoudVan(n) {
  let l = Infinity, t = Infinity, re = -Infinity, o = -Infinity; const bij = (q, h) => { q = { left: q.left, top: q.top, right: q.right, bottom: q.bottom }; for (; h && h !== n.parentElement; h = h.parentElement) if (getComputedStyle(h).overflowX !== 'visible') { const k = h.getBoundingClientRect(); q.left = Math.max(q.left, k.left); q.right = Math.min(q.right, k.right); q.top = Math.max(q.top, k.top); q.bottom = Math.min(q.bottom, k.bottom); } if (q.right > q.left && q.bottom > q.top) { l = Math.min(l, q.left); t = Math.min(t, q.top); re = Math.max(re, q.right); o = Math.max(o, q.bottom); } };
  const w = document.createTreeWalker(n, 5), g = document.createRange(); let x = n; do { if (x.nodeType === 3 ? x.data.trim() : x !== n && (x.matches('svg,img') || vlakKleur(x).a > .05)) { if (x.nodeType === 3) { if (getComputedStyle(x.parentElement).opacity === '0') continue; g.selectNodeContents(x); for (const q of g.getClientRects()) bij(q, x.parentElement); } else bij(x.getBoundingClientRect(), x.parentElement); } } while (x = w.nextNode());
  return re > l ? { left: l, top: t, right: re, bottom: o } : null;
}
// Hoeveel het vlak buiten het onderdeel mag komen, per kant.
function vlakRuimte(n) {
  const b = n.getBoundingClientRect(), i = inhoudVan(n); if (!i) return [0, 0, 0, 0];
  let [bo, re, on, li] = [6 - (i.top - b.top), 12 - (b.right - i.right), 6 - (b.bottom - i.bottom), 12 - (i.left - b.left)].map(x => Math.max(0, x)); if (!(bo || re || on || li)) return [0, 0, 0, 0];
  const rij = b.width >= 180; if (rij) li = re = Math.max(li, re); // een rij steekt links en rechts evenveel uit
  const naast = (q, m = 2) => { // niet over een buur, ook niet over zijn vlak
    if (q.bottom > b.top + 1 && q.top < b.bottom - 1) { if (q.left >= b.right - 1) re = Math.min(re, Math.max(0, q.left - b.right - m)); if (q.right <= b.left + 1) li = Math.min(li, Math.max(0, b.left - q.right - m)); }
    if (q.right > b.left - li + 1 && q.left < b.right + re - 1) { if (q.top >= b.bottom - 1) on = Math.min(on, Math.max(0, q.top - b.bottom - m)); if (q.bottom <= b.top + 1) bo = Math.min(bo, Math.max(0, b.top - q.bottom - m)); }
  };
  for (let q = n.parentElement, diep = 0; q && diep < 5; q = q.parentElement, diep++) {
    for (const m of q.children) if (!m.contains(n) && m.offsetWidth && getComputedStyle(m).position !== 'fixed') { const r = vlakKleur(m).a > .05 || m.matches(REAGEERT) ? m.getBoundingClientRect() : inhoudVan(m); if (r) naast(r); }
    const s = getComputedStyle(q), r = q.getBoundingClientRect(); if (s.overflow !== 'visible' || vlakKleur(q).a > .05 || q.matches('dialog,#scherm')) { bo = Math.min(bo, Math.max(0, b.top - r.top)); re = Math.min(re, Math.max(0, r.right - b.right)); on = Math.min(on, Math.max(0, r.bottom - b.bottom)); li = Math.min(li, Math.max(0, b.left - r.left)); break; }
  }
  if (rij) li = re = Math.min(li, re);
  return [bo, re, on, li];
}
// Zit de knop in een rij met een vakje, een score of een menu erbij, dan is de hele rij het vlak. Zo valt er niets half buiten.
const VLAKVAN = { rijtekst: '.taakrij', dagtegelkop: '.dagtegel', glink: '.glinkrij', puntopen: '.puntrij', tabtitel: 'td', nfschakel: '.irij', bestandopen: '.bestandrij' };
const vlakVan = n => { for (const k in VLAKVAN) if (n?.classList.contains(k)) return n.closest(VLAKVAN[k]) || n; return n; };
function reageert(n, soort) {
  if (!n || n.matches(':disabled,[aria-disabled=true]') || n.closest('[inert]')) return; n = vlakVan(n);
  clearTimeout(n.los_); n.classList.remove('los_');
  let eigen = vlakKleur(n), q = n, k = eigen; if (eigen.a > .98) { let o = n.parentElement, ok = { a: 0 }; while (o && (ok = vlakKleur(o)).a < .5) o = o.parentElement; if (ok.a > .5 && Math.abs(ok.r - eigen.r) + Math.abs(ok.g - eigen.g) + Math.abs(ok.b - eigen.b) < .01) eigen = { ...eigen, a: 0 }; } // dezelfde kleur als eronder: je ziet geen vlak
  while (k.a < .5 && (q = q.parentElement)) k = vlakKleur(q); let licht = k.a < .5 ? 1 : vlakLicht(k);
  // Een gekozen tab heeft zijn vlak in een los blokje eronder: dan zegt de tekstkleur welk vlak het is.
  if (eigen.a < .02) { const t = vlakLicht(vlakKleur(n, 'color')); if ((Math.max(t, licht) + .05) / (Math.min(t, licht) + .05) < 1.6) licht = t > .5 ? 0 : 1; }
  // Op bijna zwart zie je donkerder niet: daar wordt het vlak lichter.
  const wit = licht < .045; let hoe = wit ? .1 : .06;
  // Een witte knop op een grijze kaart zou bij 6% even grijs worden als de kaart en verdwijnen: dan wat sterker.
  if (eigen.a > .9) { let o = n.parentElement, u; while (o && (u = vlakKleur(o)).a < .5) o = o.parentElement; if (o) { const na = c => c * (1 - hoe) + wit * hoe; if (Math.abs(na(eigen.r) - u.r) + Math.abs(na(eigen.g) - u.g) + Math.abs(na(eigen.b) - u.b) < .07) hoe *= 2; } }
  n.style.setProperty('--wijs', `rgb(${wit ? '255 255 255' : '0 0 0'}/${hoe})`); const st = getComputedStyle(n), vrij = eigen.a < .02 && st.backgroundImage === 'none' && st.boxShadow === 'none' && !parseFloat(st.borderLeftWidth) && (st.overflow === 'visible' || st.overflow === 'clip');
  n.classList.toggle('wijsrij_', eigen.a < .02 && n.offsetWidth >= 180 && !n.closest('#zij,#menu,.popmenu,[role=listbox]')); if (vrij && !n.classList.contains('wijsvrij_')) { if (st.position === 'static') n.classList.add('wijsplek_'); n.style.setProperty('--wijsruim', vlakRuimte(n).map(x => -Math.round(x) + 'px').join(' ')); n.style.setProperty('--wijshoek', Math.max(12, parseFloat(st.borderTopLeftRadius) || 0) + 'px'); } n.classList.toggle('wijsvrij_', vrij); n.classList.add('wijst_'); if (soort) n.classList.add('druk_');
}
let wijst = null, drukt = null;
const vlakWeg = n => { n.classList.remove('wijst_', 'druk_', 'los_', 'wijsrij_', 'wijsvrij_', 'wijsplek_'); for (const v of ['--wijs', '--wijsruim', '--wijshoek']) n.style.removeProperty(v); if (!n.getAttribute('class')) n.removeAttribute('class'); if (!n.getAttribute('style')) n.removeAttribute('style'); };
// Met de muis staat het vlak er meteen en is het meteen weg: er is er nooit meer dan één. Een vinger die loslaat, laat het in 120 ms uitdoven.
const laatLos = (n, zacht) => { if (!n) return; n = vlakVan(n); clearTimeout(n.los_); if (!zacht || rustig()) return vlakWeg(n); n.classList.remove('wijst_', 'druk_'); n.classList.add('los_'); n.los_ = setTimeout(() => vlakWeg(n), TIK); };
document.addEventListener('pointerover', e => { if (e.pointerType !== 'mouse') return; const n = e.target.closest?.(REAGEERT); if (n === wijst) return; laatLos(wijst); wijst = null; if (n && !e.buttons) { reageert(n); wijst = n; } }, true);
document.documentElement.addEventListener('pointerleave', () => { laatLos(wijst); wijst = null; });
document.addEventListener('pointerdown', e => { if (e.button) return; laatLos(drukt); if (drukt = e.target.closest?.(REAGEERT) || null) reageert(drukt, 1); }, true);
for (const wat of ['pointerup', 'pointercancel', 'dragstart', 'scroll']) document.addEventListener(wat, () => { const n = drukt; if (!n) return; drukt = null; if (n === wijst) vlakVan(n).classList.remove('druk_'); else laatLos(n, wat === 'pointerup'); }, true);
