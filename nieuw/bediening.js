// Bediening: het stilste onderdeel dat werkt. Tooltip, paneeltje, menu, suggesties, zoeken (⌘K), meldbalk, blad op gsm.
// Wordt vóór app.js geladen: hier staan enkel functies en luisteraars, die pas later lopen.
const heeftPop = 'showPopover' in HTMLElement.prototype;
const muis = () => matchMedia('(hover:hover) and (pointer:fine)').matches;
const zonderAccent = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

// ---------- plaatsen naast een knop of op een punt, altijd binnen het scherm ----------
function plaatsBij(n, r, rechts) {
  const vv = window.visualViewport, h = vv ? vv.height + vv.offsetTop : innerHeight, b = n.offsetWidth, l = rechts ? r.right - b : r.left;
  const onder = r.bottom + 6 + n.offsetHeight <= h - 8 || r.top < n.offsetHeight + 14;
  n.style.left = Math.max(8, Math.min(innerWidth - b - 8, l)) + 'px';
  n.style.top = (onder ? Math.max(8, Math.min(h - n.offsetHeight - 8, r.bottom + 6)) : r.top - n.offsetHeight - 6) + 'px';
  n.style.transformOrigin = `${rechts ? 'right' : 'left'} ${onder ? 'top' : 'bottom'}`;
}
// Boven een open venster hoort een laag ín dat venster, anders is ze niet aanklikbaar.
function toonLaag(n) { ([...document.querySelectorAll('dialog[open]')].pop() || document.body).append(n); if (heeftPop) { n.popover = 'manual'; n.showPopover(); } }

// ---------- paneeltje en menu ----------
let pop = null;
function sluitPop(terug) { if (!pop) return; const { n, van } = pop; pop = null; n.remove(); if (van?.classList?.contains('zijmeer')) van.setAttribute('aria-expanded', 'false'); if (terug && van?.isConnected) van.focus({ preventScroll: true }); }
function openPop(inhoud, rect, { klas = '', rechts = false, van = document.activeElement } = {}) {
  sluitPop(); tipWeg();
  const n = el('div', 'zweefvak ' + klas, inhoud);
  pop = { n, van, t: performance.now() }; toonLaag(n); plaatsBij(n, rect, rechts);
  return n;
}
document.addEventListener('pointerdown', e => { if (pop && !pop.n.contains(e.target) && !pop.van?.contains?.(e.target)) sluitPop(); }, true);
addEventListener('resize', () => sluitPop());
document.addEventListener('scroll', e => { if (pop && !pop.n.contains(e.target) && performance.now() - pop.t > 300) sluitPop(); }, true);
document.addEventListener('keydown', e => { if (e.key === 'Escape' && pop) { e.preventDefault(); e.stopPropagation(); sluitPop(true); } }, true);
// acties: [naam, wat er gebeurt, gevaarlijk?]
function openMenu(rect, acties, van) {
  const l = el('div', 'menupop', ...acties.filter(Boolean).map(([naam, doe_, rood]) => { const k = knop(rood ? 'rood' : '', () => { sluitPop(); doe_(); }, naam); k.setAttribute('role', 'menuitem'); k.tabIndex = -1; return k; }));
  l.setAttribute('role', 'menu');
  openPop(l, rect, { rechts: !!van && rect.left + rect.right > innerWidth, van }); // aan de kant van de knop, zodat het menu niet over de zijbalk valt
  const k = [...l.children]; k[0]?.focus({ preventScroll: true });
  l.onkeydown = e => {
    const i = k.indexOf(document.activeElement), naar = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: k.length - 1 }[e.key];
    if (e.key === 'Tab') return sluitPop(true);
    if (naar === undefined) return;
    e.preventDefault(); k[(naar + k.length) % k.length].focus();
  };
}
// Dezelfde acties achter ⋯ en onder de rechtermuisknop.
function metMenu(node, acties) { node._menu = acties; return node; }
function meerKnop(acties, naam) {
  const k = knop('meerknop', e => { e.stopPropagation(); if (pop?.van === k) return sluitPop(); openMenu(k.getBoundingClientRect(), acties(), k); }, ikoon('M5.500 12h.1M12 12h.1M18.500 12h.1'));
  k.setAttribute('aria-label', 'Meer acties' + (naam ? ' voor ' + naam : '')); k.dataset.tip = 'Meer acties'; k.setAttribute('aria-haspopup', 'menu');
  return k;
}
document.addEventListener('contextmenu', e => {
  if (!muis() || e.target.closest('input,textarea,a[href]') || String(getSelection())) return;
  let n = e.target; while (n && !n._menu) n = n.parentElement;
  if (!n) return;
  e.preventDefault(); openMenu({ left: e.clientX, right: e.clientX, top: e.clientY - 4, bottom: e.clientY - 4 }, n._menu());
});
const itemWeg = r => async () => { if (await bevestig('Dit item verwijderen?')) doe(() => verwijderItem(r)); };
const wijzigActie = (soort, x) => x.rij?.bron && !BEKIJK ? ['Fout melden', () => bewerk(soort, x)] : ['Aanpassen', () => bewerk(soort, x)];
const taakActies = t => [[isToetsTaak(t) ? t.klaar ? 'Markeren als niet geleerd' : 'Geleerd' : t.klaar ? 'Markeren als niet afgewerkt' : 'Afvinken', () => zetKlaar(t)], ['Details', () => detailItem(t)],
  !t.klaar && !BEKIJK && !t.groepTaak && aan('focus') && !timer() && ['Focus hierop', () => leerNu(t)], !t.klaar && kanLeren() && !t.groepTaak && isToets(t) && new Date(t.van) > new Date() && ['Leren inplannen', () => inplanVenster(t)],
  !t.groepTaak && wijzigActie('agenda', t), t.rij && !t.rij.bron && !t.groepTaak && ['Verwijderen', itemWeg(t.rij), true]];
const puntActies = p => [['Details', () => detailPunt(p)], [isFormatief(p) ? 'Laten meetellen' : 'Formatief maken', () => zetFormatief(p)], wijzigActie('punt', p), p.rij && !p.rij.bron && ['Verwijderen', itemWeg(p.rij), true]];

// ---------- tooltip: naam van een knop met enkel een icoon, of de volledige naam van afgekapte tekst ----------
let tip = null, tipTijd;
function tipWeg() { clearTimeout(tipTijd); tip?.remove(); tip = null; }
function tipTekst(n) {
  const zij_ = n.closest?.('aside') && balkSmal() && n.closest('button'); // smalle zijbalk: de naam naast het icoon
  if (zij_) { const s = zij_.querySelector('.groei') || zij_.querySelector('span:not(.teller,.vt,.wie)'); return [zij_, (s || { textContent: [...zij_.childNodes].filter(x => x.nodeType === 3).map(x => x.data).join('') }).textContent.trim() || zij_.getAttribute('aria-label')]; }
  for (let x = n, i = 0; x && x.nodeType === 1 && i < 4; x = x.parentElement, i++) {
    if (x.title) { if (!x.textContent.trim() && !x.getAttribute('aria-label')) x.setAttribute('aria-label', x.title); x.dataset.tip = x.title; x.removeAttribute('title'); }
    if (x.dataset.tip && x.dataset.tip !== x.textContent.trim()) return [x, x.dataset.tip];
    if (x.scrollWidth > x.clientWidth + 1 && getComputedStyle(x).textOverflow === 'ellipsis') return [x, x.textContent.trim()];
    if (x.matches('button,a,[role=button]')) return x.getAttribute('aria-label') && x.textContent.trim().length <= 2 ? [x, x.getAttribute('aria-label')] : null;
  }
  return null;
}
function tipBij(n, wacht) {
  clearTimeout(tipTijd);
  const t = n && tipTekst(n);
  if (!t || !t[1] || pop?.van === t[0]) return tipWeg();
  if (tip?._van === t[0]) return;
  tipWeg();
  tipTijd = setTimeout(() => {
    if (!t[0].isConnected) return;
    tip = el('div', 'tip', t[1]); tip._van = t[0]; tip.setAttribute('role', 'tooltip'); toonLaag(tip);
    const r = t[0].getBoundingClientRect(); plaatsBij(tip, { left: r.left + r.width / 2 - tip.offsetWidth / 2, right: r.right, top: r.top, bottom: r.bottom });
    if (t[0].closest('aside') && balkSmal()) { tip.classList.add('zijtip'); tip.style.left = r.right + 20 + 'px'; tip.style.top = r.top + r.height / 2 - tip.offsetHeight / 2 + 'px'; }
  }, wacht);
}
document.addEventListener('pointerover', e => { if (e.pointerType === 'mouse') tipBij(e.target, 350); });
let metTab = false; // enkel bij Tab: niet als de aandacht vanzelf terugkeert na het sluiten van een venster
document.addEventListener('keydown', e => { metTab = e.key === 'Tab'; }, true);
document.addEventListener('focusin', e => { if (metTab && e.target.matches?.(':focus-visible') && e.target.matches('button,a,[role=button]')) tipBij(e.target, 100); });
document.addEventListener('focusout', tipWeg);
['pointerdown', 'scroll', 'keydown'].forEach(s => document.addEventListener(s, tipWeg, true));

// ---------- tot 5 keuzes: allemaal tonen. Het keuzeveld zelf blijft bestaan (verborgen) en houdt de waarde bij ----------
function segKeuze(s, naam) {
  const n = el('div', 'seg keuzeseg'); n.setAttribute('role', 'radiogroup'); n.setAttribute('aria-label', naam || s.ariaLabel || '');
  s.hidden = true;
  const zet = () => [...n.querySelectorAll('button')].forEach(k => { const zo = k.dataset.w === s.value; k.setAttribute('aria-pressed', zo); k.setAttribute('aria-checked', zo); });
  n.append(...[...s.options].map(o => { const k = knop('', () => { if (s.value === o.value) return; s.value = o.value; zet(); s.dispatchEvent(new Event('change', { bubbles: true })); }, o.text); k.dataset.w = o.value; k.setAttribute('role', 'radio'); return k; }), s);
  s.addEventListener('change', zet); zet();
  return n;
}
const keuzeVeld = (naam, s) => s.options.length <= 5 ? el('div', 'veld', el('span', 'veldnaam', naam), segKeuze(s, naam)) : el('label', '', naam, s);

// ---------- suggesties terwijl je typt ----------
function suggereer(i, bron) {
  let l = null, nr = -1, opties = [];
  const weg = () => { l?.remove(); l = null; nr = -1; i.setAttribute('aria-expanded', 'false'); };
  const kies = t => { i.value = t; weg(); i.dispatchEvent(new Event('input', { bubbles: true })); weg(); };
  const merk = () => [...l.children].forEach((k, j) => { k.setAttribute('aria-selected', j === nr); if (j === nr) k.scrollIntoView({ block: 'nearest' }); });
  const toon = () => {
    const q = zonderAccent(i.value.trim());
    opties = bron().filter(t => zonderAccent(t).includes(q) && t !== i.value.trim()).sort((a, b) => zonderAccent(b).startsWith(q) - zonderAccent(a).startsWith(q)).slice(0, 6);
    if (!opties.length || document.activeElement !== i) return weg();
    if (!l) { l = el('div', 'zweefvak suggesties'); l.setAttribute('role', 'listbox'); toonLaag(l); }
    nr = -1;
    l.replaceChildren(...opties.map(t => { const o = el('div', '', t); o.setAttribute('role', 'option'); o.onpointerdown = e => { e.preventDefault(); kies(t); }; return o; }));
    const r = i.getBoundingClientRect(); l.style.width = r.width + 'px'; plaatsBij(l, r); i.setAttribute('aria-expanded', 'true');
  };
  Object.assign(i, { autocomplete: 'off' }); i.setAttribute('role', 'combobox'); i.setAttribute('aria-autocomplete', 'list'); i.setAttribute('aria-expanded', 'false');
  i.addEventListener('input', toon); i.addEventListener('focus', () => { if (!i.value) toon(); }); i.addEventListener('blur', weg);
  i.addEventListener('keydown', e => {
    if (!l) { if (e.key === 'ArrowDown') { e.preventDefault(); toon(); } return; }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); nr = (nr + (e.key === 'ArrowDown' ? 1 : -1) + opties.length) % opties.length; merk(); }
    else if (e.key === 'Enter' && nr >= 0) { e.preventDefault(); kies(opties[nr]); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); weg(); }
  });
  i.closest('dialog')?.addEventListener('scroll', weg, { passive: true });
  return i;
}
const uniekeWaarden = sleutel => [...new Set([...(sleutel === 'vak' ? mijnVakken().map(v => v.naam) : []), ...['agenda', 'punt'].flatMap(s => lijst(s).map(x => x[sleutel]))].filter(x => typeof x === 'string' && x.trim()))].sort((a, b) => a.localeCompare(b, 'nl'));

// ---------- een punt invullen: twee getalvelden, zodat je gsm een cijferklavier toont ----------
function scoreVeld(i) {
  const m = String(i.value).match(/^\s*(\d+(?:[.,]\d+)?)?\s*(?:\/\s*(\d+(?:[.,]\d+)?))?\s*$/);
  if (!m) return i; // geen gewoon punt (bv. "afwezig"): laat het tekstveld staan
  const maak = (w, naam) => { const x = el('input'); Object.assign(x, { type: 'text', inputMode: 'decimal', value: w || '', ariaLabel: naam, maxLength: 7, autocomplete: 'off' }); return x; };
  const a = maak(m[1], 'Behaald punt'), b = maak(m[2] || '20', 'Op hoeveel');
  const zet = () => {
    const goed = x => /^\d+([.,]\d+)?$/.test(x.value.trim());
    i.value = a.value.trim() ? `${a.value.trim()}/${b.value.trim()}` : '';
    a.setCustomValidity(!a.value.trim() || goed(a) ? '' : 'Vul een getal in, bv. 14 of 14,5.');
    b.setCustomValidity(!a.value.trim() || goed(b) && parseFloat(b.value.replace(',', '.')) > 0 ? '' : 'Vul in op hoeveel het punt staat.');
  };
  a.oninput = b.oninput = zet; i.hidden = true; i.removeAttribute('pattern');
  return el('span', 'scoreveld', a, el('span', 'mut', 'op'), b, i);
}

// ---------- velden nakijken als je ze verlaat, niet bij elke toets ----------
function foutTekst(i) {
  const v = i.validity;
  if (v.valid) return '';
  if (v.customError) return i.validationMessage;
  if (v.valueMissing) return i.type === 'checkbox' ? 'Vink dit aan om verder te gaan.' : 'Dit moet je invullen.';
  if (v.badInput) return i.type === 'number' ? 'Vul een getal in.' : 'Dit is niet volledig ingevuld.';
  if (v.typeMismatch || v.patternMismatch) return i.dataset.fout || i.title || (i.type === 'email' ? 'Dit is geen geldig e-mailadres.' : i.type === 'url' ? 'Een link begint met https://' : 'Deze invoer is ongeldig.');
  if (v.tooShort) return `Minstens ${i.minLength} tekens.`;
  if (v.rangeUnderflow || v.rangeOverflow) return i.min !== '' && i.max !== '' ? `Kies een getal van ${i.min} tot ${i.max}.` : v.rangeUnderflow ? `Minstens ${i.min}.` : `Maximaal ${i.max}.`;
  return 'Deze invoer is ongeldig.';
}
let foutNr = 0;
function toonVeldFout(i, tekst) {
  const vak = i.closest('label, .veld') || i, bij = vak === i ? i.nextElementSibling : [...vak.children].find(x => x.classList.contains('veldfout')), al = bij?.classList.contains('veldfout') ? bij : null;
  if (!tekst) { al?.remove(); i.removeAttribute('aria-invalid'); i.removeAttribute('aria-describedby'); return; }
  const f = al || el('small', 'veldfout'); f.textContent = tekst; f.id ||= 'veldfout' + ++foutNr;
  if (!al) vak === i ? i.after(f) : vak.append(f);
  i.setAttribute('aria-invalid', 'true'); i.setAttribute('aria-describedby', f.id);
}
document.addEventListener('input', e => { const i = e.target; if (!i.validity) return; i.dataset.aan = '1'; if (i.getAttribute('aria-invalid') && !i.closest('.nfveld')) toonVeldFout(i, i.dataset.eigenfout ? '' : foutTekst(i)); }, true); // zodra het klopt, verdwijnt de fout
document.addEventListener('focusout', e => { const i = e.target; if (i.matches?.('form input, form textarea') && i.dataset.aan && !i.closest('.chatvorm')) toonVeldFout(i, foutTekst(i)); });
let eersteFout = null;
document.addEventListener('invalid', e => {
  const i = e.target; if (i.closest('.chatvorm')) return;
  e.preventDefault(); toonVeldFout(i, foutTekst(i));
  schud(i.type === 'checkbox' ? i.closest('label') : i.hidden ? i.parentElement : i);
  if (!eersteFout) { eersteFout = i; queueMicrotask(() => { eersteFout.focus(); eersteFout.scrollIntoView({ block: 'center', behavior: zacht_() }); eersteFout = null; }); }
}, true);

// ---------- knop op slot tijdens het bewaren: zelfde breedte, niet twee keer te klikken ----------
async function metSlot(k, werk) {
  if (!k || k.classList.contains('opslaand')) return;
  k.classList.add('opslaand'); k.setAttribute('aria-busy', 'true');
  try { return await werk(); } finally { k.classList.remove('opslaand'); k.removeAttribute('aria-busy'); }
}

// ---------- meldbalk: blijft staan tot het opgelost is ----------
let laadFout = '';
function netBalk() {
  const b = $('netbalk'); if (!b) return;
  const uit = navigator.onLine === false, tekst = uit ? 'Geen internet. Je kan enkel afvinken. Andere wijzigingen worden niet opgeslagen.' : laadFout ? 'Vernieuwen is mislukt. Je ziet de laatst geladen gegevens.' : '';
  b.hidden = !tekst; if (tekst) b.replaceChildren(el('span', 'groei', tekst), ...(uit ? [] : [knop('knop', () => ververs(), 'Opnieuw')]));
}
const zetLaadFout = t => { laadFout = t; netBalk(); };
addEventListener('offline', netBalk);
addEventListener('online', () => { netBalk(); if (typeof gebruiker !== 'undefined' && gebruiker) ververs(); });

// ---------- blad (gsm) en lade (laptop) ----------
const vuil = d => d.dataset.vuil === '1';
async function sluitRustig(d) { if (!vuil(d) || await bevestig('Ingevulde gegevens verwijderen?', 'Verwijderen')) { delete d.dataset.vuil; d.close(); return true; } return false; }
function maakBlad(d) {
  d.addEventListener('input', () => { if (d.querySelector('form')) d.dataset.vuil = '1'; });
  d.addEventListener('close', () => { delete d.dataset.vuil; d.style.transform = ''; d.classList.remove('sleept'); });
  d.addEventListener('cancel', e => { if (vuil(d)) { e.preventDefault(); sluitRustig(d); } });
  let neer = null;
  d.addEventListener('pointerdown', e => { const r = d.getBoundingClientRect(); neer = e.target === d && !d.dataset.haal && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom); });
  d.addEventListener('click', e => { if (neer && e.target === d) sluitRustig(d); neer = null; });
  let s = null;
  d.addEventListener('touchstart', e => { s = smal() && !d.dataset.haal && e.touches.length === 1 && d.scrollTop <= 0 && !(e.target.closest('.nflijf')?.scrollTop > 0) && !e.target.closest('input,textarea,select,.uitlegstap,.zweefvak') ? { x: e.touches[0].clientX, y: e.touches[0].clientY, dy: 0 } : null; }, { passive: true });
  d.addEventListener('touchmove', e => {
    if (!s) return;
    const dy = e.touches[0].clientY - s.y, dx = Math.abs(e.touches[0].clientX - s.x);
    if (!s.vast) { if (dy < -4 || dx > 12 && dx > dy) { s = null; return; } if (dy < 8) return; s.vast = true; d.classList.add('sleept'); }
    if (e.cancelable) e.preventDefault();
    s.dy = Math.max(0, dy); d.style.transform = `translateY(${s.dy}px)`;
  }, { passive: false });
  const los = async () => {
    if (!s) return; const { dy, vast } = s; s = null; if (!vast) return;
    d.classList.remove('sleept');
    if (dy > 110) { if (vuil(d)) d.style.transform = ''; await sluitRustig(d); }
    d.style.transform = '';
  };
  d.addEventListener('touchend', los); d.addEventListener('touchcancel', los);
}
(() => {
  const vv = window.visualViewport; if (!vv) return; let vorige = '', nogEens = 0;
  // Op het aanmeldscherm mag iOS de pagina niet verschuiven: ze gaat meteen terug naar boven. Lukt dat niet, dan schuift het scherm mee.
  const recht = () => typeof podAan === 'function' && window.podKlaar && podAan() && smal();
  const zet = vast => {
    const pod_ = recht(); if (pod_ && vv.scale < 1.02 && (scrollY > 0 || vv.offsetTop > 0)) { scrollTo(0, 0); clearTimeout(nogEens); if (vast !== true) nogEens = setTimeout(zet, 240, true); }
    const kb = innerHeight - vv.height - (pod_ ? 0 : vv.offsetTop), top = pod_ && vast !== true ? 0 : vv.offsetTop, maat = [Math.round(kb), Math.round(vv.height), Math.round(top), vv.scale < 1.02].join(); if (maat === vorige) return; vorige = maat;
    (typeof vloeiMee === 'function' ? vloeiMee : f => f())(() => { document.documentElement.classList.toggle('klavier', kb > 80); const s = document.documentElement.style; s.setProperty('--kb', (kb > 80 ? Math.round(kb) : 0) + 'px'); if (vv.scale < 1.02) { s.setProperty('--lh', Math.round(vv.height) + 'px'); s.setProperty('--lt', Math.max(0, Math.round(top)) + 'px'); } }); if (pod_) podToon();
  };
  vv.addEventListener('resize', zet); vv.addEventListener('scroll', zet);
  document.addEventListener('focusin', e => { if (recht() && e.target.matches?.('.plaag input')) for (const t of [0, 120, 400, 800]) setTimeout(() => { zet(); podToon(); }, t); });
})();

// ---------- zoeken in alles (⌘K of Ctrl+K) ----------
function paletBron() {
  const plaats = scherm, naar = (s, voor) => () => { scherm = s; zoek = ''; detail = false; profielPagina = null; voor?.(); teken(); naarHoogte(0); }, uit = [];
  const zet = (groep, naam, doe_, bij = '', ook = '') => uit.push({ groep, naam, bij, doe: doe_, q: zonderAccent(`${naam} ${bij} ${ook}`) });
  for (const n of laatsteVakken()) zet('Laatst geopend', vakKaal(n), () => openVak(n), pct(cijfers().vakken.find(v => v.naam === n).totaal, doelVak(n)));
  // Elke plaats één keer, met de naam die er ook boven staat, en precies daarheen. Enkel wat er voor jou is.
  const kan = s => zichtbaar(s) && (!SCHERMFUNCTIE[s] || aan(SCHERMFUNCTIE[s])), ag = b => () => { agBeeld = b; zetBewaard('gradus-agenda', { beeld: b }); paneelOpen = null; }, sm = t => () => { gr.open = null; gr.wacht = false; gr.tab = 'chat'; samenToon = metGroepen() && metSchool() ? t : 'alles'; };
  for (const [ok, naam, s, voor, ook] of [[true, 'Vandaag', 'vandaag'], [kan('examens'), 'Examens', 'examens'], [kan('agenda'), 'Agenda', 'agenda', ag('week'), 'week dag rooster'], [kan('agenda'), 'To-do', 'agenda', ag('lijst'), 'te doen todo lijst taken toetsen'], [kan('agenda') && kanLeren(), 'Planner', 'agenda', ag('planner'), 'studieplanner leren'],
    [kan('punten'), 'Punten', 'punten', () => { weergave = 'overzicht'; }, 'vakken overzicht'], [kan('punten') && vakBeelden().includes('rapport'), 'Rapport', 'punten', () => { weergave = 'rapport'; }], [kan('bestanden'), 'Bestanden', 'bestanden', () => { pad = []; }], [metGroepen(), 'Groepen', 'groepen', sm('groepen'), 'samen chat klas'], [metSchool() || metGroepen(), 'Berichten', metSchool() ? 'berichten' : 'groepen', sm('alles'), 'samen smartschool chat'], [kan('focus'), 'Focus', 'focus', null, 'timer'], [kan('profiel'), 'Profiel', 'profiel', () => { profielVan = plaats === 'profiel' ? profielVan : plaats; }, 'instellingen']]) if (ok) zet('Ga naar', naam, naar(s, voor), '', ook);
  if (aan('agenda')) zet('Doen', 'Taak toevoegen', () => bewerk('agenda', null, { soort: 'taak' }));
  if (aan('punten')) zet('Doen', isHoger() ? 'Vak toevoegen' : 'Punt toevoegen', () => isHoger() ? nieuwVak() : bewerk('punt', null, { vak: gekozenVak, datum: dagSleutel(new Date()) }));
  zet('Doen', 'Meldingen bekijken', () => $('bel').onclick());
  zet('Doen', 'App vernieuwen', () => $('vernieuw').onclick());
  for (const [t, p] of [['Profiel, naam en klas', 'gegevens'], ['Kleuren en iconen', 'kleuren'], ['Totaal berekenen', 'berekening'], ['Semesters', 'semesters'], ['Vandaag indelen', 'vandaag'], ['Andere agenda', 'agendalink'], ['Examenmodus', 'examens'], ['Meldingen instellen', 'meldingen'], ['Thema en beweging', 'uitzicht'], ['Boekentas instellen', 'boekentas'], ['Smartschool', 'extensie'], ['Account en wachtwoord', 'account'], ['Verwijderde items', 'verwijderd']]) if (instelKan(p)) zet('Instellingen', t, () => { gaNaar('profiel'); instelOpen(p); });
  if (aan('punten') && !isHoger()) for (const v of cijfers().vakken) zet('Vakken', vakKaal(v.naam), () => openVak(v.naam), pct(v.totaal, doelVak(v.naam)));
  if (aan('agenda')) for (const t of agenda().filter(e => e.soort === 'taak').sort((a, b) => Math.abs(new Date(a.van) - Date.now()) - Math.abs(new Date(b.van) - Date.now()))) zet('Taken en toetsen', titelTaak(t), () => detailItem(t), [soortTaak(t), vakKaal(t.vak), kort(t.van)].filter(Boolean).join(', '));
  if (aan('punten')) for (const p of lijst('punt')) zet('Punten', p.titel || 'Toets', () => detailPunt(p), [vakKaal(p.vak), p.score].filter(Boolean).join(', '));
  if (aan('berichten')) for (const b of lijst('bericht')) zet('Berichten', b.onderwerp || '(geen onderwerp)', naar('berichten', () => { gekozenBericht = b.id; detail = true; }), b.van);
  if (aan('vakken')) for (const b of lijst('bestand')) zet('Bestanden', b.naam || 'Bestand', naar('bestanden', () => { gekozenMap = b.vak; pad = b.pad || []; detail = true; }), lijst('vak').find(v => v.id === b.vak)?.naam || '');
  return uit;
}
function openPalet() {
  if (!geladen || !gebruiker || document.querySelector('dialog[open]')) return;
  sluitPop(); tipWeg();
  const d = el('dialog', 'palet'), i = el('input'), l = el('div', 'paletlijst'), alles = paletBron(); let nu = [], nr = 0;
  d.setAttribute('aria-label', 'Zoeken in Gradus');
  Object.assign(i, { type: 'search', placeholder: 'Zoek een vak, taak, punt of scherm…', ariaLabel: 'Zoeken in Gradus', autocomplete: 'off', enterKeyHint: 'go' }); i.setAttribute('role', 'combobox'); i.setAttribute('aria-expanded', 'true'); l.id = 'paletlijst'; l.setAttribute('role', 'listbox'); i.setAttribute('aria-controls', l.id);
  const sluit = () => { d.close(); setTimeout(() => d.remove(), 250); };
  const kies = x => { sluit(); x.doe(); };
  const merk = () => l.querySelectorAll('[role=option]').forEach((k, j) => { k.setAttribute('aria-selected', j === nr); if (j === nr) { k.scrollIntoView({ block: 'nearest' }); i.setAttribute('aria-activedescendant', k.id); } });
  const toon = () => {
    const w = zonderAccent(i.value).split(/\s+/).filter(Boolean), per = new Map();
    for (const x of alles) if (w.length ? x.groep !== 'Laatst geopend' && w.every(y => x.q.includes(y)) : ['Laatst geopend', 'Ga naar', 'Doen'].includes(x.groep)) { const g = per.get(x.groep) || []; if (g.length < (w.length ? 5 : 12)) g.push(x); per.set(x.groep, g); }
    nu = [...per.values()].flat(); nr = 0; let j = 0;
    l.replaceChildren(...(nu.length ? [...per].flatMap(([g, xs]) => [el('small', 'paletgroep', g), ...xs.map(x => { const k = el('div', 'paletrij', el('span', 'knip', x.naam), x.bij ? el('small', 'mut knip', x.bij) : null); k.id = 'palet' + j++; k.setAttribute('role', 'option'); k.onclick = () => kies(x); return k; })]) : [leeg(`Niets gevonden voor "${i.value}".`)]));
    merk();
  };
  i.oninput = toon;
  d.onkeydown = e => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (nu.length) { nr = (nr + (e.key === 'ArrowDown' ? 1 : -1) + nu.length) % nu.length; merk(); } } else if (e.key === 'Enter' && nu[nr]) { e.preventDefault(); kies(nu[nr]); } };
  d.addEventListener('cancel', e => { e.preventDefault(); sluit(); }); d.addEventListener('click', e => { if (e.target === d) sluit(); });
  d.append(el('div', 'palethoofd', i, knop('knop stil', sluit, 'Sluiten')), l); document.body.append(d); toon(); d.showModal(); i.focus();
}
document.addEventListener('keydown', e => { if ((e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'k') { e.preventDefault(); const p = document.querySelector('dialog.palet[open]'); p ? p.dispatchEvent(new Event('cancel', { cancelable: true })) : openPalet(); } });

// ---------- zijpaneel: vorige en volgende zonder het te sluiten, en het open item blijft gemarkeerd ----------
let uitTaken = false;
document.addEventListener('click', e => { const n = e.target.closest?.('#scherm [data-open]'); if (n) uitTaken = !!n.closest('.takenlijst'); }, true);
function metOpen(n, sleutel, open) { n.dataset.open = sleutel; n._open = open; return n; }
function ladeBuren(sleutel) {
  if (!sleutel) return null;
  const per = new Map();
  for (const n of document.querySelectorAll('#scherm [data-open]')) if ((n.dataset.open[0] === 'p') === (sleutel[0] === 'p') && !!n.closest('.takenlijst') === uitTaken && !per.has(n.dataset.open)) per.set(n.dataset.open, n);
  const l = [...per.values()], i = l.findIndex(n => n.dataset.open === sleutel);
  return i < 0 || l.length < 2 ? null : { vorige: l[i - 1], volgende: l[i + 1] };
}
function merkOpen(sleutel) {
  document.querySelectorAll('.isopen').forEach(n => n.classList.remove('isopen'));
  if (!sleutel || smal()) return;
  $('venster').addEventListener('close', () => document.querySelectorAll('.isopen').forEach(n => n.classList.remove('isopen')), { once: true });
  const l = [...document.querySelectorAll('#scherm [data-open]')].filter(n => n.dataset.open === sleutel); l.forEach(n => n.classList.add('isopen'));
  if (!smal()) l[0]?.scrollIntoView({ block: 'nearest', behavior: rustig() ? 'auto' : 'smooth' });
}
document.addEventListener('keydown', e => {
  const d = document.querySelector('#venster.lade[open]'); if (!d || !['ArrowUp', 'ArrowDown'].includes(e.key) || e.target.closest('input,textarea,select,.menupop')) return;
  const k = d.querySelector(`.ladeknop[data-stap=${e.key === 'ArrowUp' ? 'Vorige' : 'Volgende'}]`); if (k && !k.disabled) { e.preventDefault(); k.click(); }
});

// ---------- navigatie op gsm: vier hoofdtabs, de rest groeit uit de balk ----------
const NAAM = n => ['groepen', 'berichten'].includes(n) ? 'Berichten' : n === 'bestanden' ? 'Punten' : SCHERMEN[n].titel;
// Vegen gaat van plek naar plek: Vandaag, Agenda, Vakken, Samen.
const alleTabs = () => plekken().map(p => plekVan(scherm) === p ? scherm : deelVan(p));
// De inhoud schuift, niet #scherm zelf. Anders wordt de pagina breder dan de gsm en trekt iOS bij het vegen ook de kop mee.
function schuifIn(van, dek) { const o = { duration: SNEL, easing: GLAD }; $('scherm').animate([{ opacity: dek }, { opacity: 1 }], o); for (const n of $('scherm').children) n.animate([{ translate: van + 'px 0' }, { translate: '0 0' }], o); }
function gaNaar(n, kant = 0) {
  sluitPop(); if (n === 'profiel' && scherm !== 'profiel') profielVan = scherm; scherm = n; lesOpen = null; zoek = ''; detail = false; profielPagina = null; gr.open = null; gr.tab = 'chat'; teken(); naarHoogte(0);
  if (kant && !rustig()) schuifIn(kant * 60, .3);
}
const snelTaak = ['Taak toevoegen', () => bewerk('agenda', null, { soort: 'taak' })];
const snelPunt = () => isHoger() ? ['Vak toevoegen', () => nieuwVak()] : ['Punt toevoegen', () => bewerk('punt', null, { vak: gekozenVak, datum: dagSleutel(new Date()) })];
// Houd een tab ingedrukt (gsm) of klik rechts (laptop) voor de snelkoppelingen.
function navSnel(n) {
  const open = [NAAM(n) + ' openen', () => gaNaar(n)];
  return { vandaag: [open, snelTaak, ['Zoeken', openPalet]], punten: [open, snelPunt(), lijst('rapport').length && ['Rapport bekijken', () => { weergave = 'rapport'; gaNaar('punten'); }]],
    agenda: [open, snelTaak, ['Naar deze week', () => { week = 0; dagNr = null; agBeeld = 'week'; gaNaar('agenda'); }], ['Maand', () => { agBeeld = 'maand'; gaNaar('agenda'); }], ['To-do', () => { agBeeld = 'lijst'; gaNaar('agenda'); }], kanLeren() && ['Planner', () => { agBeeld = 'planner'; gaNaar('agenda'); }]],
    groepen: [open, metGroepen() && ['Nieuwe groep', nieuweGroep], metGroepen() && ['Deelnemen met code', toetreden]],
    profiel: [open, ['Meldingen instellen', () => { gaNaar('profiel'); profielPagina = 'meldingen'; teken(); }], ['Kleuren en iconen', () => { gaNaar('profiel'); instelOpen('kleuren'); }], ['Thema en beweging', () => { gaNaar('profiel'); profielPagina = 'uitzicht'; teken(); }]] }[n] || [open];
}
let ingedrukt = 0; const naIngedrukt = () => Date.now() - ingedrukt < 700;
(() => {
  let t = null, x = 0, y = 0; const stop = () => { clearTimeout(t); t = null; };
  document.addEventListener('pointerdown', e => {
    const k = e.pointerType === 'touch' && e.target.closest?.('nav button[data-scherm]'); if (!k) return;
    x = e.clientX; y = e.clientY; stop();
    t = setTimeout(() => { ingedrukt = Date.now(); navigator.vibrate?.(8); openMenu(k.getBoundingClientRect(), k._menu(), null); const los = () => { ingedrukt = Date.now(); }; addEventListener('pointerup', los, { once: true }); }, 450);
  });
  document.addEventListener('pointermove', e => { if (t && Math.hypot(e.clientX - x, e.clientY - y) > 10) stop(); }, { passive: true });
  ['pointerup', 'pointercancel'].forEach(s => document.addEventListener(s, stop));
})();
// Naar beneden scrollen: de balk wordt kleiner en de titel klapt samen. Naar boven: alles terug.
let vorigeY = 0;
function kleineTitel() { const m = $('minititel'); if (m && gebruiker) m.textContent = $('titel').firstChild?.textContent || ''; }
function opScroll() {
  if (!smal()) return;
  const s = schuiver(), y = Math.max(0, Math.min(s.scrollTop, s.scrollHeight - s.clientHeight)), r = document.documentElement.classList;
  r.toggle('titelklein', y > ($('kop')?.offsetHeight || 90) - 58);
  if (y < 40) r.remove('navklein'); else if (y > vorigeY + 6) r.add('navklein'); else if (y < vorigeY - 6) r.remove('navklein');
  if (Math.abs(y - vorigeY) > 6 || y < 40) vorigeY = y;
}
document.addEventListener('scroll', e => { if (e.target === document || e.target.matches?.('main')) opScroll(); }, { capture: true, passive: true });
document.addEventListener('click', e => { if (e.target.id === 'minititel') schuiver().scrollTo({ top: 0, behavior: rustig() ? 'auto' : 'smooth' }); });
const n_open = () => !!document.querySelector('.rijacties'); // een punt staat opengeveegd
// Vegen: op een detailpagina terug (van overal), anders naar de tab ernaast.
(() => {
  let s = null;
  const terug = () => [...document.querySelectorAll('#scherm .terug, #scherm .chatterug')] .find(k => k.offsetWidth) || (n => n?.offsetWidth ? n : null)(document.querySelector('.koprij .kopterug'));
  const schuift = n => { for (; n && n.id !== 'scherm'; n = n.parentElement) if (n.scrollWidth > n.clientWidth + 4 && /auto|scroll/.test(getComputedStyle(n).overflowX)) return true; return false; };
  document.addEventListener('touchstart', e => {
    s = null; const n = e.target;
    if (!smal() || e.touches.length !== 1 || !n.closest?.('#scherm') || document.querySelector('dialog[open]') || pop || n.closest('input,textarea,select,.ptaak,.kaart.taak') || schuift(n)) return;
    if (e.touches[0].clientX < 24 || e.touches[0].clientX > innerWidth - 24) return; // de rand is van de gsm zelf: terug en vooruit
    const t = terug(); if (!t && n.closest('.dagvlak,.agenda-vlak,.dagkeuze,.chat,.gvlak')) return;
    s = { x: e.touches[0].clientX, y: e.touches[0].clientY, dx: 0, t, rij: !!n.closest('.toets') };
  }, { passive: true });
  document.addEventListener('touchmove', e => {
    if (!s) return; const dx = e.touches[0].clientX - s.x, dy = e.touches[0].clientY - s.y;
    if (!s.aan) { if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { s = null; return; } if (Math.abs(dx) < 14 || Math.abs(dx) < Math.abs(dy) * 1.8) return; if (s.rij && (dx < 0 || n_open())) { s = null; return; } s.aan = true; }
    const tabs = alleTabs(), i = tabs.indexOf(scherm);
    s.naar = s.t ? (dx > 0 ? 'terug' : null) : tabs[i + (dx < 0 ? 1 : -1)] && i >= 0 ? tabs[i + (dx < 0 ? 1 : -1)] : null; s.dx = dx;
    const w = $('scherm').style; $('scherm').classList.remove('schuifterug'); $('scherm').classList.add('schuift'); w.setProperty('--schuif', dx * (s.naar ? .55 : .15) + 'px'); w.opacity = String(1 - Math.min(.5, Math.abs(dx) / (s.naar ? 420 : 2000)));
  }, { passive: true });
  const los = () => {
    if (!s) return; const { aan: a, dx, naar, t } = s; s = null; if (!a) return;
    const w = $('scherm').style; const ver = Math.abs(dx) > 80 && naar;
    const c = $('scherm').classList, klaar = () => { c.remove('schuift', 'schuifterug'); w.removeProperty('--schuif'); };
    w.opacity = '';
    if (!ver) { c.add('schuifterug'); w.setProperty('--schuif', '0px'); setTimeout(() => { if (c.contains('schuifterug')) klaar(); }, 260); return; }
    klaar();
    if (naar === 'terug') { t.click(); if (!rustig()) schuifIn(-40, 0); } else gaNaar(naar, dx < 0 ? 1 : -1);
  };
  document.addEventListener('touchend', los); document.addEventListener('touchcancel', () => { if (s) s.naar = null; los(); });
})();

// ---------- knoppen die iets terugzeggen ----------
// Schudden bij een fout: je ziet waar het misgaat zonder de tekst te lezen.
function schud(n) {
  if (!n?.animate) return;
  navigator.vibrate?.([12, 40, 12]);
  if (rustig()) return;
  n.animate([0, -7, 6, -4, 3, 0].map(x => ({ transform: `translateX(${x}px)` })), { duration: GEWOON, easing: 'ease-out' });
}
// De knop zelf zegt dat het gelukt is, en wordt daarna weer gewoon.
function knopZegt(k, tekst) {
  if (k._zegt) return;
  const oud = [...k.childNodes]; k._zegt = true; k.style.minWidth = k.offsetWidth + 'px';
  k.replaceChildren(ikoon('M5 12.5l4.5 4.5L19 7'), ' ' + tekst); k.classList.add('zegtok');
  setTimeout(() => { k.replaceChildren(...oud); k.classList.remove('zegtok'); k.style.minWidth = ''; k._zegt = false; }, 1800);
}
// + Toevoegen in de zijbalk op de laptop: zelfde keuzes als de plusknop op gsm.
function openToevoegen(k) {
  if (pop?.van === k) return sluitPop(); const l = plusKeuzes(), orde = ['taak', 'toets', 'punt', 'afspraak', 'focus'].filter(s => l.includes(s));
  openMenu(k.getBoundingClientRect(), orde.map(s => [s === 'punt' && isHoger() ? 'Vak' : PLUSJES[s][0], () => kiesPlus(s)]), k); pop.n.classList.add('plusmenu');
  [...pop.n.querySelectorAll('[role=menuitem]')].forEach((b, i) => { const t = el('span', 'plusicoon', ikoon(PLUSJES[orde[i]][1])), [vlak, op] = PLUSKLEUR[orde[i]] || []; if (vlak) { t.style.setProperty('--pk', vlak); t.style.setProperty('--pt', op); } b.prepend(t); });
  plaatsBij(pop.n, k.getBoundingClientRect(), false);
}
document.addEventListener('keydown', e => {
  if (e.key.toLowerCase() !== 'n' || e.metaKey || e.ctrlKey || e.altKey || !geladen || smal() || pop || document.querySelector('dialog[open]') || e.target.closest?.('input,textarea,select,[contenteditable]')) return;
  e.preventDefault(); $('voegtoe').focus(); openToevoegen($('voegtoe'));
});
