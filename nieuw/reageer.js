// 19: één regel voor alles wat je kan aanklikken. Aanwijzen (enkel met een muis): een rij krijgt een lichtgrijs vlak, een gekleurd vlak wordt 6% donkerder.
// Indrukken: een rij krijgt meteen hetzelfde vlak, een knop krimpt naar 97%. Uitgeschakeld: geen reactie.
const REAGEERT = 'button,a[href],select,summary,[role=button],[role=option],[role=menuitem],label:has(input:is([type=checkbox],[type=radio],[type=file])),.bubbel.bstuk';
const vlakKleur = (n, wat = 'backgroundColor') => { const m = /^(?:rgba?\(|color\(srgb )([^)]+)/.exec(getComputedStyle(n)[wat]), l = m ? m[1].split(/[\s,/]+/).filter(Boolean).map(Number) : [0, 0, 0, 0], d = /^color/.test(getComputedStyle(n)[wat]) ? 1 : 255; return { r: l[0] / d, g: l[1] / d, b: l[2] / d, a: l[3] ?? 1 }; };
const vlakLicht = k => { const f = c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; return .2126 * f(k.r) + .7152 * f(k.g) + .0722 * f(k.b); };
function reageert(n, soort) {
  clearTimeout(n?.los_); n?.classList.remove('los_');
  if (!n || n.matches(':disabled,[aria-disabled=true]') || n.closest('[inert]')) return; const eigen = vlakKleur(n); let q = n, k = eigen; while (k.a < .5 && (q = q.parentElement)) k = vlakKleur(q); let licht = k.a < .5 ? 1 : vlakLicht(k);
  // Een gekozen tab heeft zijn vlak in een los blokje eronder: dan zegt de tekstkleur welk vlak het is.
  if (eigen.a < .02) { const t = vlakLicht(vlakKleur(n, 'color')); if ((Math.max(t, licht) + .05) / (Math.min(t, licht) + .05) < 1.6) licht = t > .5 ? 0 : 1; }
  // Op bijna zwart zie je donkerder niet: daar wordt het vlak lichter.
  n.style.setProperty('--wijs', licht < .045 ? 'rgb(255 255 255/.1)' : 'rgb(0 0 0/.06)'); n.classList.toggle('wijsrij_', eigen.a < .02 && n.offsetWidth >= 180 && !n.closest('#zij,#menu,.popmenu,[role=listbox]')); n.classList.add('wijst_'); if (soort) n.classList.add('druk_');
}
let wijst = null, drukt = null; // Loslaten gaat in 120 ms terug naar gewoon.
const laatLos = n => { if (!n) return; n.classList.remove('wijst_', 'druk_'); n.classList.add('los_'); n.style.setProperty('--wijs', 'transparent'); clearTimeout(n.los_); n.los_ = setTimeout(() => { n.classList.remove('los_', 'wijsrij_'); n.style.removeProperty('--wijs'); if (!n.getAttribute('class')) n.removeAttribute('class'); if (!n.getAttribute('style')) n.removeAttribute('style'); }, TIK + 20); };
document.addEventListener('pointerover', e => { if (e.pointerType !== 'mouse') return; const n = e.target.closest?.(REAGEERT); if (n === wijst) return; laatLos(wijst); wijst = null; if (n && !e.buttons) { reageert(n); wijst = n; } }, true);
document.documentElement.addEventListener('pointerleave', () => { laatLos(wijst); wijst = null; });
document.addEventListener('pointerdown', e => { if (e.button) return; laatLos(drukt); if (drukt = e.target.closest?.(REAGEERT) || null) reageert(drukt, 1); }, true);
for (const wat of ['pointerup', 'pointercancel', 'dragstart', 'scroll']) document.addEventListener(wat, () => { const n = drukt; if (!n) return; drukt = null; if (n === wijst) n.classList.remove('druk_'); else laatLos(n); }, true);
