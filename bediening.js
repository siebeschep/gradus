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
function toonLaag(n) { document.body.append(n); if (heeftPop) { n.popover = 'manual'; n.showPopover(); } }

// ---------- paneeltje en menu ----------
let pop = null;
function sluitPop(terug) { if (!pop) return; const { n, van } = pop; pop = null; n.remove(); if (terug && van?.isConnected) van.focus({ preventScroll: true }); }
function openPop(inhoud, rect, { klas = '', rechts = false, van = document.activeElement } = {}) {
  sluitPop(); tipWeg();
  const n = el('div', 'pop ' + klas, inhoud);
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
  openPop(l, rect, { rechts: !!van, van });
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
  const k = knop('meerknop', e => { e.stopPropagation(); if (pop?.van === k) return sluitPop(); openMenu(k.getBoundingClientRect(), acties(), k); }, '⋯');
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
const taakActies = t => [[t.klaar ? 'Toch niet af' : 'Afvinken', () => zetKlaar(t)], ['Details', () => detailItem(t)],
  !t.klaar && !BEKIJK && !t.groepTaak && aan('focus') && !timer() && ['Focus hierop', () => { zetKeuze({ voor: 't:' + t.id }); scherm = 'focus'; teken(); naarHoogte(0); }],
  !t.groepTaak && wijzigActie('agenda', t), t.rij && !t.rij.bron && !t.groepTaak && ['Verwijderen', itemWeg(t.rij), true]];
const puntActies = p => [['Details', () => detailPunt(p)], [isFormatief(p) ? 'Toch laten meetellen' : 'Formatief maken', () => zetFormatief(p)], wijzigActie('punt', p), p.rij && !p.rij.bron && ['Verwijderen', itemWeg(p.rij), true]];

// ---------- tooltip: naam van een knop met enkel een icoon, of de volledige naam van afgekapte tekst ----------
let tip = null, tipTijd;
function tipWeg() { clearTimeout(tipTijd); tip?.remove(); tip = null; }
function tipTekst(n) {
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
    if (!l) { l = el('div', 'pop suggesties'); l.setAttribute('role', 'listbox'); toonLaag(l); }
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
  if (v.typeMismatch || v.patternMismatch) return i.dataset.fout || i.title || (i.type === 'email' ? 'Dit is geen geldig e-mailadres.' : i.type === 'url' ? 'Een link begint met https://' : 'Dit klopt nog niet.');
  if (v.tooShort) return `Minstens ${i.minLength} tekens.`;
  if (v.rangeUnderflow || v.rangeOverflow) return i.min !== '' && i.max !== '' ? `Kies een getal van ${i.min} tot ${i.max}.` : v.rangeUnderflow ? `Minstens ${i.min}.` : `Hoogstens ${i.max}.`;
  return 'Dit klopt nog niet.';
}
let foutNr = 0;
function toonVeldFout(i, tekst) {
  const vak = i.closest('label, .veld') || i, bij = vak === i ? i.nextElementSibling : [...vak.children].find(x => x.classList.contains('veldfout')), al = bij?.classList.contains('veldfout') ? bij : null;
  if (!tekst) { al?.remove(); i.removeAttribute('aria-invalid'); i.removeAttribute('aria-describedby'); return; }
  const f = al || el('small', 'veldfout'); f.textContent = tekst; f.id ||= 'veldfout' + ++foutNr;
  if (!al) vak === i ? i.after(f) : vak.append(f);
  i.setAttribute('aria-invalid', 'true'); i.setAttribute('aria-describedby', f.id);
}
document.addEventListener('input', e => { const i = e.target; if (!i.validity) return; i.dataset.aan = '1'; if (i.getAttribute('aria-invalid') && i.validity.valid) toonVeldFout(i, ''); }, true);
document.addEventListener('focusout', e => { const i = e.target; if (i.matches?.('form input, form textarea') && i.dataset.aan && !i.closest('.chatvorm')) toonVeldFout(i, foutTekst(i)); });
let eersteFout = null;
document.addEventListener('invalid', e => {
  const i = e.target; if (i.closest('.chatvorm')) return;
  e.preventDefault(); toonVeldFout(i, foutTekst(i));
  if (!eersteFout) { eersteFout = i; queueMicrotask(() => { eersteFout.focus(); eersteFout.scrollIntoView({ block: 'center', behavior: 'smooth' }); eersteFout = null; }); }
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
  const uit = navigator.onLine === false, tekst = uit ? 'Geen internet. Wat je nu aanpast, wordt niet bewaard.' : laadFout ? 'Vernieuwen lukt niet. Je ziet de laatst geladen gegevens.' : '';
  b.hidden = !tekst; if (tekst) b.replaceChildren(el('span', 'groei', tekst), ...(uit ? [] : [knop('knop', () => ververs(), 'Opnieuw')]));
}
const zetLaadFout = t => { laadFout = t; netBalk(); };
addEventListener('offline', netBalk);
addEventListener('online', () => { netBalk(); if (typeof gebruiker !== 'undefined' && gebruiker) ververs(); });

// ---------- blad (gsm) en lade (laptop) ----------
const vuil = d => d.dataset.vuil === '1';
async function sluitRustig(d) { if (!vuil(d) || await bevestig('Wat je invulde weggooien?', 'Weggooien')) { delete d.dataset.vuil; d.close(); return true; } return false; }
function maakBlad(d) {
  d.addEventListener('input', () => { if (d.querySelector('form')) d.dataset.vuil = '1'; });
  d.addEventListener('close', () => { delete d.dataset.vuil; d.style.transform = ''; d.classList.remove('sleept'); });
  d.addEventListener('cancel', e => { if (vuil(d)) { e.preventDefault(); sluitRustig(d); } });
  let neer = null;
  d.addEventListener('pointerdown', e => { const r = d.getBoundingClientRect(); neer = e.target === d && !d.dataset.ophalen && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom); });
  d.addEventListener('click', e => { if (neer && e.target === d) sluitRustig(d); neer = null; });
  let s = null;
  d.addEventListener('touchstart', e => { s = smal() && !d.dataset.ophalen && e.touches.length === 1 && d.scrollTop <= 0 && !e.target.closest('input,textarea,select,.uitlegstap') ? { x: e.touches[0].clientX, y: e.touches[0].clientY, dy: 0 } : null; }, { passive: true });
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
  const vv = window.visualViewport; if (!vv) return;
  const zet = () => { const kb = innerHeight - vv.height - vv.offsetTop; document.documentElement.classList.toggle('klavier', kb > 80); document.documentElement.style.setProperty('--kb', (kb > 80 ? Math.round(kb) : 0) + 'px'); };
  vv.addEventListener('resize', zet); vv.addEventListener('scroll', zet);
})();

// ---------- zoeken in alles (⌘K of Ctrl+K) ----------
function paletBron() {
  const naar = (s, voor) => () => { scherm = s; zoek = ''; detail = false; profielPagina = null; voor?.(); teken(); naarHoogte(0); }, uit = [];
  const zet = (groep, naam, doe_, bij = '') => uit.push({ groep, naam, bij, doe: doe_, q: zonderAccent(`${naam} ${bij}`) });
  for (const s of Object.keys(ICONEN).filter(s => zichtbaar(s) && (!SCHERMFUNCTIE[s] || aan(SCHERMFUNCTIE[s])))) zet('Ga naar', s === 'bestanden' ? 'Vakken' : SCHERMEN[s].titel, naar(s));
  if (aan('agenda')) zet('Doen', 'Taak toevoegen', () => bewerk('agenda', null, { soort: 'taak' }));
  if (aan('punten')) zet('Doen', isHoger() ? 'Vak toevoegen' : 'Punt toevoegen', () => isHoger() ? nieuwVak() : bewerk('punt', null, { vak: gekozenVak, datum: new Date().toISOString().slice(0, 10) }));
  zet('Doen', 'Meldingen bekijken', () => $('bel').onclick());
  zet('Doen', 'App vernieuwen', () => $('vernieuw').onclick());
  for (const [t, p] of [['Mijn gegevens', 'gegevens'], ['Semesters', 'semesters'], ['Examenmodus', 'examens'], ['Meldingen instellen', 'meldingen'], ['Thema en beweging', 'account'], ['Wachtwoord', 'wachtwoord'], ['Verwijderde items', 'verwijderd']]) zet('Instellingen', t, naar('profiel', () => { profielPagina = p; }));
  if (aan('punten') && !isHoger()) for (const v of cijfers().vakken) zet('Vakken', v.naam, naar('punten', () => { gekozenVak = v.naam; weergave = 'tabel'; }), pct(v.totaal));
  if (aan('agenda')) for (const t of agenda().filter(e => e.soort === 'taak').sort((a, b) => Math.abs(new Date(a.van) - Date.now()) - Math.abs(new Date(b.van) - Date.now()))) zet('Taken en toetsen', titelTaak(t), () => detailItem(t), [soortTaak(t), t.vak, kort(t.van)].filter(Boolean).join(' · '));
  if (aan('punten')) for (const p of lijst('punt')) zet('Punten', p.titel || 'Toets', () => detailPunt(p), [p.vak, p.score].filter(Boolean).join(' · '));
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
    for (const x of alles) if (w.length ? w.every(y => x.q.includes(y)) : ['Ga naar', 'Doen'].includes(x.groep)) { const g = per.get(x.groep) || []; if (g.length < (w.length ? 5 : 10)) g.push(x); per.set(x.groep, g); }
    nu = [...per.values()].flat(); nr = 0; let j = 0;
    l.replaceChildren(...(nu.length ? [...per].flatMap(([g, xs]) => [el('small', 'paletgroep', g), ...xs.map(x => { const k = el('div', 'paletrij', el('span', 'knip', x.naam), x.bij ? el('small', 'mut knip', x.bij) : null); k.id = 'palet' + j++; k.setAttribute('role', 'option'); k.onclick = () => kies(x); return k; })]) : [leeg(`Niets gevonden voor "${i.value}".`)]));
    merk();
  };
  i.oninput = toon;
  d.onkeydown = e => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (nu.length) { nr = (nr + (e.key === 'ArrowDown' ? 1 : -1) + nu.length) % nu.length; merk(); } } else if (e.key === 'Enter' && nu[nr]) { e.preventDefault(); kies(nu[nr]); } };
  d.addEventListener('cancel', e => { e.preventDefault(); sluit(); }); d.addEventListener('click', e => { if (e.target === d) sluit(); });
  d.append(el('div', 'palethoofd', i, knop('knop stil', sluit, 'Sluit')), l); document.body.append(d); toon(); d.showModal(); i.focus();
}
document.addEventListener('keydown', e => { if ((e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'k') { e.preventDefault(); const p = document.querySelector('dialog.palet[open]'); p ? p.dispatchEvent(new Event('cancel', { cancelable: true })) : openPalet(); } });
