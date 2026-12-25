globalThis.SNEL = true; // gegevens maar één keer opbouwen per tekening, zie data.js
// Beweging: shared element, rollende cijfers en de opslaan-knop die van vorm verandert.
// Wordt vóór app.js geladen: hier staan enkel functies en luisteraars.
const rustig = () => document.documentElement.dataset.beweging === 'rustig';
const GLAD = 'cubic-bezier(.2,.8,.3,1)';

// ---------- shared element: wat je aantikt, groeit uit tot het volgende scherm ----------
let tikBron = null;
document.addEventListener('click', e => {
  const n = e.target.closest?.('button, a, .item, .les, .taak, .ptaak, .toets, .pk, .kaart.tegel, [role=button]');
  const r = n?.getBoundingClientRect();
  tikBron = r && r.width ? { r, t: performance.now() } : null;
}, true);
function groeiUit(doel) {
  const b = tikBron; tikBron = null;
  if (!b || !doel || performance.now() - b.t > 700 || !doel.animate) return;
  if (rustig()) return void doel.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160, easing: 'ease-out' });
  const r = doel.getBoundingClientRect();
  if (!r.width) return;
  // Eén schaal voor beide richtingen, zodat tekst niet uitgerekt wordt.
  const s = Math.max(.35, Math.min(1, b.r.width / r.width));
  const dx = b.r.left + b.r.width / 2 - (r.left + r.width / 2), dy = b.r.top + b.r.height / 2 - (r.top + Math.min(r.height, innerHeight) / 2);
  doel.animate([{ opacity: 0, transform: `translate(${dx}px,${dy}px) scale(${s})` }, { opacity: 1, offset: .45 }, { opacity: 1, transform: 'none' }], { duration: 280, easing: GLAD });
}

// Zet de kinderen van een vak goed zonder aan te raken wat al klopt: wat blijft staan, flikkert niet en verliest zijn plaats niet.
function zetKinderen(vak, nieuw) {
  const blijft = new Set(nieuw); for (const c of [...vak.childNodes]) if (!blijft.has(c)) c.remove();
  let bij = vak.firstChild; for (const n of nieuw) if (n === bij) bij = bij.nextSibling; else vak.insertBefore(n, bij);
}

// ---------- rollende cijfers: enkel de cijfers die veranderen, rollen naar hun nieuwe waarde ----------
function rol(n, oud, nieuw) {
  if (rustig() || !n?.animate || oud === nieuw || !/\d/.test(nieuw)) return;
  const a = [...String(oud)].reverse(), wrap = document.createElement('span');
  wrap.className = 'rol'; wrap.setAttribute('aria-hidden', 'true');
  const lopend = [];
  [...String(nieuw)].reverse().forEach((c, i) => {
    const vak = document.createElement('span'); vak.textContent = c; vak.className = 'rolvak';
    if (/\d/.test(c) && a[i] !== c) {
      const van = /\d/.test(a[i] || '') ? Number(a[i]) : 0, naar = Number(c), stap = naar >= van ? 1 : -1, kolom = document.createElement('span');
      kolom.className = 'rolkolom';
      for (let d = van; ; d += stap) { const z = document.createElement('span'); z.textContent = d; kolom.append(z); if (d === naar) break; }
      vak.textContent = ''; const maat = document.createElement('span'); maat.className = 'rolmaat'; maat.textContent = c; vak.append(maat, kolom);
      lopend.push([kolom, kolom.children.length - 1, i]);
    }
    wrap.prepend(vak);
  });
  n.setAttribute('aria-label', nieuw); n.replaceChildren(wrap);
  const klaar = () => { if (n.firstChild === wrap) { n.textContent = nieuw; n.removeAttribute('aria-label'); } };
  Promise.all(lopend.map(([k, stappen, i]) => k.animate([{ transform: 'none' }, { transform: `translateY(${-stappen * 100 / (stappen + 1)}%)` }], { duration: 480, delay: i * 40, easing: GLAD, fill: 'both' }).finished)).then(klaar, klaar);
}
// Na elke hertekening: cijfers die sinds de vorige keer veranderd zijn, laten rollen.
const rolGezien = new Map();
function rolCijfers(scherm) {
  document.querySelectorAll('#scherm .kpi, #scherm .stat, #scherm .kaart.tegel').forEach(k => {
    const n = k.matches('.tegel') ? k.querySelector('.groot') : k.querySelector(':scope > b'), naam = k.querySelector(k.matches('.tegel') ? '.naam' : '.mut')?.textContent;
    if (!n || !naam || n.children.length) return;
    const sleutel = scherm + '|' + naam, nu = n.textContent, oud = rolGezien.get(sleutel);
    rolGezien.set(sleutel, nu);
    if (oud !== undefined && oud !== nu) rol(n, oud, nu);
  });
}

// ---------- morph: de knop Opslaan wordt een rondje, en een vinkje als het gelukt is ----------
function knopTerug() { document.querySelectorAll('.knop.opslaand').forEach(k => { k.classList.remove('opslaand', 'gelukt'); k.style.width = ''; k.removeAttribute('aria-busy'); }); }
document.addEventListener('submit', e => {
  const k = e.submitter;
  if (!k?.matches('#venster form .knop') || k.classList.contains('opslaand')) return;
  k.style.width = k.offsetWidth + 'px'; void k.offsetWidth;
  k.classList.add('opslaand'); k.setAttribute('aria-busy', 'true');
  setTimeout(() => { if (k.classList.contains('opslaand')) knopTerug(); }, 8000);
}, true);
