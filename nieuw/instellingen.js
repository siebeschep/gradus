// Instellingen: het menu en alle pagina's, op gsm onder elkaar en op de laptop met het menu in de zijbalk.
// Wordt vóór app.js geladen: hier staan enkel functies.
const IPAG = {
  gegevens: ['Mijn gegevens', '#2264DC', 'persoon'], kleuren: ['Kleuren en iconen', '#2B8315', 'blad'], semesters: ['Semesters', '#00798F', 'kalender'], berekening: ['Totaal berekenen', '#7440E0', 'M6 3.500h12v17H6zM9 7.500h6M9 12h.1M12 12h.1M15 12h.1M9 16h.1M12 16h.1M15 16h.1'],
  vandaag: ['Vandaag', '#FFC629', 'zon'], boekentas: ['Boekentas', '#8FD3FF', 'tas'], meldingen: ['Meldingen', '#C2440C', 'M6 16V11a6 6 0 0112 0v5l1.500 2h-15zM10 20.500a2 2 0 004 0'], extensie: ['Smartschool', '#D6006F', 'M10 14a4 4 0 005.700 0l3-3A4 4 0 0013 5.300l-1 1M14 10a4 4 0 00-5.700 0l-3 3A4 4 0 0011 18.700l1-1'],
  examens: ['Examenmodus', '#E00000', 'potlood'], uitzicht: ['Uitzicht', '#1E3A8A', 'M19.500 14.500A8 8 0 019.500 4.500a8 8 0 1010 10z'], account: ['Account', '#6E6E22', 'M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 017 0v3'], verwijderd: ['Verwijderd', '#555A66', 'M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13M10 11v5M14 11v5'],
};
const IGROEP = [['Jij', ['gegevens', 'kleuren', 'semesters', 'berekening']], ['Gradus', ['vandaag', 'boekentas', 'meldingen', 'extensie', 'examens', 'uitzicht']], ['Account', ['account', 'verwijderd']]];
let profielVan = 'vandaag', instelVak = null; // waar je vandaan kwam, en welk vak open staat bij Kleuren en iconen
const instelKan = k => k === 'extensie' ? !isHoger() : k === 'boekentas' ? aan('boekentas') && aan('agenda') : k === 'examens' ? aan('examens') : k === 'meldingen' ? aan('meldingen') : k === 'berekening' ? aan('punten') : true;
const instelNu = () => profielPagina && instelKan(profielPagina) ? profielPagina : smal() ? null : 'gegevens';
const stilBewaar = w => bewaarInst(w).catch(e => meldFout('Niet bewaard: ' + e.message));
const weggegooid = () => rijen.filter(r => r.verwijderd && !r.bron);
const itegel = (k, klas = '') => { const [, kl, ic] = IPAG[k], n = el('span', 'vt om ' + klas, teken_(ic)); n.setAttribute('aria-hidden', 'true'); n.style.setProperty('--vk', kl); n.style.setProperty('--op', tekstOp(kl)); return n; };
const instelOpen = k => { profielPagina = k; instelVak = null; teken(); naarHoogte(0); };
const instelVakken = () => { const m = new Map(); for (const v of isHoger() ? mijnVakken().map(v => v.naam) : uniekeWaarden('vak')) if (!m.has(vakSleutel(v))) m.set(vakSleutel(v), v); return [...m.values()].sort((a, b) => kortVak(a).localeCompare(kortVak(b), 'nl')); };
const extActief = () => !!gekoppeld && !!laatstOpgehaald && Date.now() - Date.parse(laatstOpgehaald) < 25 * 60e3;
const pushToestel = () => !opBeginscherm() ? 'beginscherm' : !kanPush() ? 'kan niet' : Notification.permission === 'denied' ? 'geweigerd' : pushAan ? 'aan' : 'uit';
function instelWaarde(k) {
  if (k === 'gegevens') return inst.klas || ''; if (k === 'kleuren') { const n = instelVakken().length; return n ? telTekst(n, 'vak', 'vakken') : ''; }
  if (k === 'semesters') return periode && periode !== 'jaar' && !isHoger() ? 'Semester ' + periode : ''; if (k === 'berekening') return isHoger() ? '' : `${inst.aandeel} en ${100 - inst.aandeel}`;
  if (k === 'meldingen') return pushToestel() === 'aan' ? 'Aan' : 'Uit'; if (k === 'extensie') return !gekoppeld ? 'Niet gekoppeld' : extActief() ? 'Actief' : laatstOpgehaald ? wanneer(laatstOpgehaald) : '';
  if (k === 'examens') { const p = examenPeriodes(agenda(), true).find(p => p.tot >= dagNa(0) && !p.uit); return p ? hoofd(new Date(p.van + 'T12:00').toLocaleDateString('nl-BE', { month: 'long' })) : ''; }
  if (k === 'uitzicht') return { licht: 'Licht', donker: 'Donker' }[inst.thema] || 'Automatisch'; if (k === 'verwijderd') return weggegooid().length ? String(weggegooid().length) : ''; return '';
}

// ---------- kop, zijbalk en menu ----------
function instelKop() {
  const k = instelNu(), naam = (inst.naam || gebruiker?.email?.split('@')[0] || 'Profiel').trim();
  if (!k) return { titel: naam.split(/\s+/)[0], sub: gebruiker?.email || '', kleur: '#16181D', op: '#FFFFFF', terug: () => gaNaar(profielVan) };
  if (smal() && k === 'kleuren' && instelVak) { const s = vakStijl(instelVak), kl = s.kleur.startsWith('var') ? '#1B1D24' : s.kleur; return { titel: kortVak(instelVak), sub: 'Zo ziet het er overal uit', kleur: kl, op: tekstOp(kl), terug: () => { instelVak = null; teken(); naarHoogte(0); }, rechts: vakTegel(instelVak, false, 'ikoptegel') }; }
  const [titel, kl] = IPAG[k]; return { titel: k === 'berekening' && isHoger() ? 'Gemiddelde berekenen' : titel, eenregel: true, kleur: kl, op: tekstOp(kl), ...(smal() ? { terug: () => { profielPagina = null; teken(); naarHoogte(0); } } : {}) };
}
function instelZij() {
  const nu = instelNu(), terug = knop('zijkeus izijterug', () => gaNaar(profielVan), ikoon('M15 5l-7 7 7 7'), 'Terug');
  return [['', terug], ...IGROEP.map(([naam, l]) => [naam, ...l.filter(instelKan).map(k => { const b = knop('zijkeus izij', () => instelOpen(k), itegel(k), IPAG[k][0]); if (k === nu) b.setAttribute('aria-current', 'page'); return b; })])];
}
function instelMenu() {
  return [!isHoger() && gekoppeld === false ? el('div', 'ikaart let_', el('div', 'groei', el('b', '', 'Koppel Smartschool'), el('span', '', extensie ? 'Dan komen je punten, rooster en taken vanzelf.' : 'Doe dit op je laptop in Chrome, met de Gradus-extensie aan.')), extensie ? knop('knop klein', koppel, 'Koppel') : null) : null,
    ...IGROEP.map(([naam, l]) => deel(naam, '', ...l.filter(instelKan).map(k => { const w = instelWaarde(k), b = knop('imenu', () => instelOpen(k), itegel(k), el('span', 'groei', el('b', '', k === 'berekening' && isHoger() ? 'Gemiddelde berekenen' : IPAG[k][0])), w ? el('span', 'iwaarde knip', w) : null, ikoon('M9 5l7 7-7 7')); return b; })))].filter(Boolean);
}
function profiel() {
  const k = instelNu(); if (!k) return instelMenu();
  return [el('div', 'ipagina ip-' + k, ...IPAGINA[k]().filter(Boolean))];
}
// Eén regel: naam en uitleg links, waarde of knop rechts.
const irij = (naam, sub, ...rechts) => el('div', 'irij', el('div', 'groei', el('b', '', naam), sub ? el('span', '', sub) : null), ...rechts.filter(Boolean));
const iknop = (t, f, klas = '') => knop('knop stil klein ' + klas, f, t);
// Een datum als regel: tik erop en de kalender klapt open.
function datumRij(naam, sub, dag, zet, extra = {}) {
  const w = el('span', 'idatum'), toon = () => { w.textContent = dag ? new Date(dag).toLocaleDateString('nl-BE', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' }).replace('.', '') : 'Kies een dag'; };
  const kal = nfKalender({ dag, ...extra, kies: d => { dag = d; toon(); open(false); zet(d); } }), klap = nfKlap(false, kal), open = o => { klap.zet(o); k.setAttribute('aria-expanded', o); if (o) { kal.zet(dag); setTimeout(() => klap.scrollIntoView({ block: 'nearest', behavior: rustig() ? 'auto' : 'smooth' }), 200); } };
  const k = knop('irij idatumrij', () => open(k.getAttribute('aria-expanded') !== 'true'), el('span', 'groei', el('b', '', naam), sub ? el('span', '', sub) : null), w, ikoon('M6 9l6 6 6-6')); k.setAttribute('aria-expanded', false); toon();
  const n = el('div', 'idatumvak', k, klap); n.zet = d => { dag = d; toon(); kal.zet(d); }; return n;
}
const uitDag = s => s ? dag0(new Date(s + 'T12:00')) : null;

// ---------- kleur en icoon van een vak ----------
const VAKKLEUREN = [['Blauw', '#2264DC'], ['Hemelsblauw', '#0073B8'], ['Nachtblauw', '#1E3A8A'], ['Turkoois', '#00798F'], ['Zeegroen', '#007A64'], ['Groen', '#2B8315'], ['Donkergroen', '#1F5A2E'], ['Olijf', '#6E6E22'], ['Oker', '#8A6A00'], ['Bruin', '#8A4B1F'], ['Oranje', '#C2440C'], ['Rood', '#E00000'], ['Bordeaux', '#8C1230'], ['Roze', '#D6006F'], ['Magenta', '#C81E98'], ['Aubergine', '#6B1F5C'], ['Lila', '#9A55C8'], ['Paars', '#7440E0'], ['Indigo', '#4B3BC4'], ['Grijs', '#5F6675'], ['Zwart', '#1B1D24']];
const naarHsv = hex => { const [r, g, b] = [1, 3, 5].map(n => parseInt(hex.slice(n, n + 2), 16) / 255), v = Math.max(r, g, b), d = v - Math.min(r, g, b); let h = 0; if (d) h = v === r ? ((g - b) / d + 6) % 6 : v === g ? (b - r) / d + 2 : (r - g) / d + 4; return { h: h * 60, s: v ? d / v : 0, v }; };
const naarHex = ({ h, s, v }) => '#' + [5, 3, 1].map(n => { const k = (n + h / 60) % 6; return Math.round(255 * (v - v * s * Math.max(0, Math.min(k, 4 - k, 1)))).toString(16).padStart(2, '0'); }).join('').toUpperCase();
let stijlTijd = 0; const bewaarStijl = () => { clearTimeout(stijlTijd); stijlTijd = setTimeout(() => stilBewaar({ vakstijl: inst.vakstijl }), 500); };
function zetVakstijl(naam, k, i) {
  const s = vakSleutel(naam), basis = vakBasis(naam), w = { ...inst.vakstijl }, eigen = {}, bk = basis.kleur.startsWith('var') ? '#1B1D24' : basis.kleur.toUpperCase();
  if (k && k.toUpperCase() !== bk) eigen.k = k.toUpperCase(); if (i && i !== basis.teken) eigen.i = i; if (Object.keys(eigen).length) w[s] = eigen; else delete w[s]; inst.vakstijl = w; vergeet(); bewaarStijl();
}
function vakEditor(naam, vers = () => {}) {
  const nu = vakStijl(naam); let k = nu.kleur.startsWith('var') ? '#1B1D24' : nu.kleur.toUpperCase(), i = nu.teken, hsv = naarHsv(k), groep = 'Alles', eigen = !VAKKLEUREN.some(x => x[1] === k);
  // Kleur
  const stalen = el('div', 'kstalen'), vlak = el('button', 'kvlak'), prik = el('i', ''), tint = el('input', 'ktint'), code = el('input', 'nfin kcode'), staal = el('span', 'kstaal'); vlak.type = 'button'; vlak.append(prik); vlak.setAttribute('aria-label', 'Kleurvlak: sleep, of gebruik de pijltjes'); Object.assign(tint, { type: 'range', min: 0, max: 359 }); tint.setAttribute('aria-label', 'Tint'); Object.assign(code, { type: 'text', maxLength: 7, spellcheck: false, autocomplete: 'off', autocapitalize: 'characters' }); code.setAttribute('aria-label', 'Kleurcode');
  const toonKleur = ookCode => { stalen.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.k === k)); vlak.style.setProperty('--puur', naarHex({ h: hsv.h, s: 1, v: 1 })); prik.style.left = hsv.s * 100 + '%'; prik.style.top = (1 - hsv.v) * 100 + '%'; prik.style.background = k; tint.value = Math.round(hsv.h); tint.style.setProperty('--puur', naarHex({ h: hsv.h, s: 1, v: 1 })); staal.style.background = k; if (ookCode !== false) code.value = k; };
  const zet = ookCode => { zetVakstijl(naam, k, i); toonKleur(ookCode); toonVoorbeeld(); vers(); };
  stalen.append(...VAKKLEUREN.map(([n, h]) => { const b = knop('', () => { k = h; hsv = naarHsv(h); zet(); }, el('span', '')); b.dataset.k = h; b.firstChild.style.background = h; b.setAttribute('aria-label', n); if (muis()) b.dataset.tip = n; return b; }));
  const uitVlak = e => { const r = vlak.getBoundingClientRect(), f = x => Math.max(0, Math.min(1, x)); hsv.s = f((e.clientX - r.left) / r.width); hsv.v = 1 - f((e.clientY - r.top) / r.height); k = naarHex(hsv); zet(); };
  vlak.onpointerdown = e => { vlak.setPointerCapture(e.pointerId); uitVlak(e); vlak.onpointermove = uitVlak; }; vlak.onpointerup = vlak.onpointercancel = () => { vlak.onpointermove = null; };
  vlak.onkeydown = e => { const m = { ArrowLeft: ['s', -.02], ArrowRight: ['s', .02], ArrowUp: ['v', .02], ArrowDown: ['v', -.02] }[e.key]; if (!m) return; e.preventDefault(); hsv[m[0]] = Math.max(0, Math.min(1, hsv[m[0]] + m[1])); k = naarHex(hsv); zet(); };
  tint.oninput = () => { hsv.h = +tint.value; if (hsv.s < .05) hsv.s = .7; if (hsv.v < .15) hsv.v = .7; k = naarHex(hsv); zet(); };
  code.oninput = () => { const m = /^#?([0-9a-f]{6})$/i.exec(code.value.trim()); if (m) { k = '#' + m[1].toUpperCase(); hsv = naarHsv(k); zet(false); } }; code.onblur = () => { code.value = k; };
  const klap = nfKlap(eigen, el('div', 'keigen', vlak, tint, el('div', 'kcoderij', staal, el('b', 'groei', 'Kleurcode'), code))), zelf = knop('knop stil klein kzelf', () => { eigen = !eigen; klap.zet(eigen); zelf.setAttribute('aria-expanded', eigen); }, ikoon('M14 6l4 4M12.500 7.500l4 4M15.500 4.500a2.100 2.100 0 014 4l-2 2-4-4zM13 8l-8 8v3h3l8-8'), 'Zelf kiezen'); zelf.setAttribute('aria-expanded', eigen);
  // Icoon
  const groepen = ['Alles', 'Exact', 'Talen', 'Kunst', 'Andere', 'Letters'], rij = el('div', 'tipjes kgroep'), vak = el('div', 'kiconen'), letters = nfTekst(TEKEN[i] ? '' : i, { maxLength: 2, placeholder: 'Bv. Wi', autocapitalize: 'words' }, w => { const t = w.trim(); if (t) { i = t; zet(); } }); letters.setAttribute('aria-label', 'Eigen letters');
  const toonIconen = () => {
    rij.replaceChildren(...groepen.map(g => { const b = knop('', () => { groep = g; toonIconen(); }, g); b.setAttribute('aria-pressed', g === groep); return b; })); vak.classList.toggle('letters_', groep === 'Letters');
    if (groep === 'Letters') { const w = kortVak(naam).replace(/[^\p{L}\p{N} ]/gu, '').trim(), l = [...new Set([w.slice(0, 1).toUpperCase() + w.slice(1, 2).toLowerCase(), w.slice(0, 1).toUpperCase(), w.split(/\s+/).slice(0, 2).map(x => x[0]).join('').toUpperCase(), w.slice(0, 2).toUpperCase()])].filter(x => x && !TEKEN[x]); return vak.replaceChildren(...l.map(t => icoonK(t, 'Letters ' + t)), nfVeld('Of typ er zelf een of twee', letters)); }
    vak.replaceChildren(...VAKICONEN.filter(x => groep === 'Alles' || x[2] === groep).map(([s, n]) => icoonK(s, n)));
  };
  const icoonK = (s, n) => { const b = knop('kicoon', () => { i = s; zet(); vak.querySelectorAll('.kicoon').forEach(x => x.setAttribute('aria-pressed', x === b)); }, TEKEN[s] ? teken_(s) : el('span', '', s)); b.setAttribute('aria-pressed', s === i); b.setAttribute('aria-label', n); if (muis()) b.dataset.tip = n; return b; }; toonIconen();
  // Voorbeeld, en terug naar hoe het was
  const voor = el('div', 'kvoorbeeld'), terug = knop('deelknop kterug', () => { const w = { ...inst.vakstijl }; delete w[vakSleutel(naam)]; inst.vakstijl = w; vergeet(); bewaarStijl(); const b = vakBasis(naam); k = b.kleur.startsWith('var') ? '#1B1D24' : b.kleur.toUpperCase(); i = b.teken; hsv = naarHsv(k); toonKleur(); toonIconen(); toonVoorbeeld(); vers(); }, 'Standaard terugzetten');
  const toonVoorbeeld = () => { voor.replaceChildren(vakKleur(el('div', 'kles', vakTegel(naam, false), el('span', 'groei', el('b', '', kortVak(naam)), el('span', '', 'Zo staat het in je agenda')), el('b', '', '10:20')), naam)); terug.hidden = !inst.vakstijl?.[vakSleutel(naam)]; }; toonKleur(); toonVoorbeeld();
  return el('div', 'keditor', el('section', 'deel', el('div', 'deelkop', el('h3', '', 'Kleur'), zelf), stalen, klap), el('section', 'deel', el('div', 'deelkop', el('h3', '', 'Icoon'), el('span', '', `${VAKICONEN.length} iconen`)), rij, vak), el('section', 'deel', el('div', 'deelkop', el('h3', '', 'Voorbeeld'), terug), voor));
}
// Op gsm verandert de kop meteen mee met de kleur die je kiest.
function kopLive() { if (!smal() || !instelVak) return; const s = vakStijl(instelVak), kl = s.kleur.startsWith('var') ? '#1B1D24' : s.kleur, op = tekstOp(kl); for (const n of [$('kop'), $('minititel')]) { n.style.setProperty('--plek', kl); n.style.color = op; } kopPlek = kopWas = kopEcht = kl; balkKleur(); const t = document.querySelector('.koprij .ikoptegel'); if (t) t.replaceWith(vakTegel(instelVak, false, 'ikoptegel')); }

// ---------- slepen om te ordenen ----------
function sorteerbaar(lijst_, klaar) {
  const rijen_ = () => [...lijst_.children], schuif = (rij, voor) => { const oud = new Map(rijen_().map(n => [n, n.getBoundingClientRect().top])); lijst_.insertBefore(rij, voor); if (!rustig()) for (const n of rijen_()) { const d = oud.get(n) - n.getBoundingClientRect().top; if (d && n !== rij) n.animate([{ transform: `translateY(${d}px)` }, { transform: 'none' }], { duration: 200, easing: FOTOVEER }); } };
  lijst_.addEventListener('pointerdown', e => {
    const h = e.target.closest('.ihandvat'), rij = h?.closest('.irij'); if (!rij || e.button) return; e.preventDefault(); h.setPointerCapture(e.pointerId); rij.classList.add('sleept_'); let y0 = e.clientY;
    const beweeg = ev => { let d = ev.clientY - y0; const l = rijen_(), i = l.indexOf(rij), onder = l[i + 1], boven = l[i - 1], hoog = rij.offsetHeight; if (d > hoog * .6 && onder) { schuif(rij, onder.nextSibling); y0 += onder.offsetHeight; } else if (d < -hoog * .6 && boven) { schuif(rij, boven); y0 -= boven.offsetHeight; } d = ev.clientY - y0; rij.style.transform = `translateY(${d}px)`; };
    const los = () => { h.removeEventListener('pointermove', beweeg); rij.classList.remove('sleept_'); const v = rij.style.transform; rij.style.transform = ''; if (!rustig() && v) rij.animate([{ transform: v }, { transform: 'none' }], { duration: 180, easing: FOTOVEER }); klaar(); };
    h.addEventListener('pointermove', beweeg); h.addEventListener('pointerup', los, { once: true }); h.addEventListener('pointercancel', los, { once: true });
  });
  lijst_.addEventListener('keydown', e => { const rij = e.target.closest('.ihandvat')?.closest('.irij'); if (!rij || !['ArrowUp', 'ArrowDown'].includes(e.key)) return; e.preventDefault(); const op = e.key === 'ArrowUp', b = op ? rij.previousElementSibling : rij.nextElementSibling; if (!b) return; schuif(rij, op ? b : b.nextSibling); e.target.focus(); klaar(); });
}

// ---------- de pagina's ----------
const IPAGINA = {
  gegevens() {
    const bewaar = (k, w) => { if ((inst[k] || '') === w.trim()) return; stilBewaar({ [k]: w.trim() }).then(() => { menu(); toast('Bewaard.'); }); }, veld = (naam, k, plek) => { const i = nfTekst(inst[k], { maxLength: 60, placeholder: plek, enterKeyHint: 'done' }, () => {}); i.onchange = () => bewaar(k, i.value); i.onkeydown = e => { if (e.key === 'Enter') i.blur(); }; return nfVeld(naam, i); };
    return [veld('Naam', 'naam', 'Je naam'), veld(isHoger() ? 'Opleiding' : 'Klas', 'klas', isHoger() ? 'Bv. Handelsingenieur' : 'Bv. 5BTCSW1'), isHoger() ? veld('Jaar', 'jaar', 'Bv. 1e bachelor') : null, el('div', 'ilijst', irij('Onderwijs', NIVEAUS[inst.niveau || 'secundair'][0]), irij('School', schoolVan(inst.school)?.naam || 'Nog niet gekozen'), irij('E-mailadres', gebruiker?.email || '')), el('div', '', iknop('Onderwijs of school wijzigen', () => instellen()))];
  },
  kleuren() {
    const l = instelVakken(); if (!l.length) return [leeg('Zodra je vakken er zijn, kies je hier hun kleur en icoon.')];
    if (instelVak && !l.some(v => vakSleutel(v) === vakSleutel(instelVak))) instelVak = null; if (smal() && instelVak) return [vakEditor(instelVak, kopLive)];
    const rooster = el('div', 'krooster'), toon = () => rooster.replaceChildren(...l.map(v => { const b = vakKleur(knop('kvaktegel', () => { instelVak = v; if (smal()) { teken(); naarHoogte(0); } else { toon(); zij.replaceChildren(el('h3', 'kzijtitel', kortVak(v)), vakEditor(v, toon)); zij.scrollTop = 0; if (!rustig()) zij.animate([{ opacity: 0, transform: 'translateX(18px)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: FOTOVEER }); } }, vakTegel(v, false), el('b', '', kortVak(v))), v); if (!smal()) b.setAttribute('aria-pressed', !!instelVak && vakSleutel(v) === vakSleutel(instelVak)); return b; }));
    toon(); if (smal()) return [rooster]; const zij = el('div', 'kzij'); if (instelVak) zij.append(el('h3', 'kzijtitel', kortVak(instelVak)), vakEditor(instelVak, toon)); else zij.append(el('p', 'kzijleeg', 'Klik op een vak om de kleur of het icoon te veranderen.')); return [el('div', 'kkolommen', rooster, zij)];
  },
  semesters() {
    const vandaag = dagSleutel(new Date()), basis = semesterRegel(vandaag, false, inst); let s1 = inst.sem1 || basis?.start1 || '', s2 = inst.sem2 || basis?.start2 || '';
    const bewaar = () => { if (!s1 || !s2) return; if (s2 <= s1) return toast('Semester 2 moet na semester 1 beginnen.'); const zelfde = basis && s1 === basis.start1 && s2 === basis.start2; doe(async () => { await bewaarInst({ sem1: zelfde ? '' : s1, sem2: zelfde ? '' : s2 }); periode = huidigSemester(); toast('Bewaard.'); }); };
    return [el('p', 'iuitleg', basis ? `Ingesteld door ${basis.bron === 'school' ? 'je school' : 'Gradus'}. Pas aan als het bij jou anders is.` : 'Zonder datums loopt semester 2 van februari tot en met augustus.'), el('div', 'ilijst', datumRij('Semester 1 begint', '', uitDag(s1), d => { s1 = dagSleutel(d); bewaar(); }), datumRij('Semester 2 begint', '', uitDag(s2), d => { s2 = dagSleutel(d); bewaar(); })), inst.sem1 || inst.sem2 ? el('div', '', iknop('Terug naar standaard', () => doe(async () => { await bewaarInst({ sem1: '', sem2: '' }); periode = huidigSemester(); }))) : null];
  },
  berekening() {
    if (isHoger()) return [el('div', 'iuitleg ilang', ...hogerUitleg())];
    const dw = el('div', 'bdw', el('b', ''), el('span', '', 'Dagelijks werk')), pw = el('div', 'bpw', el('b', ''), el('span', '', 'Proefwerken')), r = el('input', ''), nuT = el('b', 'iscore'), jaarT = el('b', 'iscore'), school = schoolVan(inst.school); Object.assign(r, { type: 'range', min: 0, max: 100, step: 5, value: inst.aandeel }); r.setAttribute('aria-label', 'Aandeel dagelijks werk');
    const balk = el('div', 'bbalk', dw, pw, el('i', 'bgreep'), r), reken = () => { const p = periode; try { nuT.textContent = cijfers().totaal === null ? '–' : pct(cijfers().totaal); periode = ''; jaarT.textContent = cijfers().totaal === null ? '–' : pct(cijfers().totaal); } finally { periode = p; } };
    const toon = () => { const a = +r.value; balk.style.setProperty('--a', a); dw.firstChild.textContent = a + '%'; pw.firstChild.textContent = 100 - a + '%'; dw.classList.toggle('smal_', a < 30); pw.classList.toggle('smal_', a > 70); dw.classList.toggle('weg_', a < 12); pw.classList.toggle('weg_', a > 88); if (norm) norm.hidden = a === school.dw; };
    const norm = school?.dw >= 0 && school?.dw !== null && school?.dw !== undefined ? el('div', 'inorm', el('span', 'groei', normaal(school)), iknop('Neem over', () => { r.value = school.dw; toon(); r.onchange(); })) : null;
    r.oninput = () => { toon(); inst.aandeel = +r.value; vergeet(); reken(); }; r.onchange = () => { inst.aandeel = +r.value; vergeet(); reken(); stilBewaar({ aandeel: +r.value }); }; toon(); reken();
    return [balk, el('p', 'iuitleg', 'Sleep de grens. Heb je nog geen proefwerk, dan telt enkel dagelijks werk.'), norm, el('div', 'ilijst', irij('Per vak', 'Dagelijks werk en proefwerken samen'), irij('Totaal', 'Elk vak telt even zwaar', nuT), irij('Heel het jaar', 'Semester 1 en 2 samen', jaarT))];
  },
  vandaag() {
    const lijst_ = el('div', 'ilijst isorteer'), bewaar = () => { const w = { ...inst.vandaag, volgorde: [...lijst_.children].map(n => n.dataset.k), uit: [...vandaagWeg()], aan: true }; inst.vandaag = w; stilBewaar({ vandaag: w }); }, weg = vandaagWeg();
    lijst_.append(...vandaagVolgorde().map(k => { const h = knop('ihandvat', null, ikoon('M9 6h.1M15 6h.1M9 12h.1M15 12h.1M9 18h.1M15 18h.1')); h.setAttribute('aria-label', `${VNAAM()[k]} verplaatsen, gebruik pijl omhoog en omlaag`); const s = nfSchakel(VNAAM()[k], '', !weg.has(k), v => { const u = vandaagWeg(); v ? u.delete(k) : u.add(k); inst.vandaag = { ...inst.vandaag, uit: [...u], aan: true }; bewaar(); }), n = el('div', 'irij', h, s); n.dataset.k = k; return n; }));
    sorteerbaar(lijst_, bewaar); return [el('p', 'iuitleg', 'Kies wat je op Vandaag ziet. Sleep aan de puntjes om de volgorde te veranderen.'), lijst_, el('div', '', iknop('Standaard terugzetten', () => { inst.vandaag = {}; stilBewaar({ vandaag: {} }); teken(); }))];
  },
  boekentas() {
    const per = new Map(); for (const e of agenda()) if (lesVak(e) && !per.has(vakSleutel(e.vak))) per.set(vakSleutel(e.vak), { naam: vakKaal(e.vak), oud: e.rij?.bron?.vak });
    const l = [...per.values()].sort((a, b) => a.naam.localeCompare(b.naam, 'nl'));
    return [el('p', 'iuitleg', 'Wat je per vak altijd nodig hebt. Gradus zet het de avond ervoor klaar.'), l.length ? el('div', 'ilijst glad_', ...l.map(v => { const r = tasRegel(v.naam, v.oud); return rij_(vakTegel(v.naam), kortVak(v.naam), r.geen ? 'Niet in je boekentas' : r.l?.join(', ') || 'Niets extra', ikoon('M9 5l7 7-7 7'), () => tasVenster(v.naam, v.oud)); })) : leeg('Zodra je rooster er is, staan je vakken hier.')];
  },
  meldingen() {
    const k = meldKeuze(), bewaar = w => stilBewaar({ meld: { ...meldKeuze(), ...w } }), t = pushToestel();
    const keuze = (sl, naam, opties, getal) => { const s = el('select'); s.setAttribute('aria-label', naam); for (const [w, x] of opties) s.append(new Option(x, w)); s.value = k[sl]; s.onchange = () => bewaar({ [sl]: getal ? Number(s.value) : s.value }); return s; }, uur_ = (sl, naam) => keuze(sl, naam, [...new Set([...UREN, k[sl]])].sort().map(u => [u, u]));
    const soort = (sl, naam, ...w) => { const klap = w.length ? nfKlap(k[sl], el('div', 'imeldrij', ...w)) : null; return el('div', 'imeld', nfSchakel(naam, '', k[sl], v => { klap?.zet(v); bewaar({ [sl]: v }); }), klap); }, tk = x => el('span', '', x);
    const zeg = { aan: ['Dit toestel krijgt meldingen', '', el('div', 'iknoppen', iknop('Test', async () => { const { error } = await db.rpc('push_proef'); toast(error ? 'Niet gelukt: ' + error.message : 'Verstuurd. Je krijgt ze binnen een minuut.'); }), iknop('Zet uit', zetPushUit))], uit: ['Dit toestel krijgt nog geen meldingen', '', knop('knop klein', zetPushAan, 'Zet aan')], geweigerd: ['Meldingen zijn geblokkeerd', 'Zet ze aan bij de instellingen van je toestel of browser.'], beginscherm: ['Zet Gradus eerst op je beginscherm', 'Op iPhone en iPad werken meldingen enkel vanuit die app.'], 'kan niet': ['Deze browser kent geen meldingen', 'Je ziet ze wel bij het belletje.'] }[t];
    return [el('div', 'ikaart ' + (t === 'aan' ? 'goed_' : 'let_'), el('div', 'groei', el('b', '', zeg[0]), zeg[1] ? el('span', '', zeg[1]) : null), zeg[2] || null),
      el('div', 'ilijst', soort('taken', 'Taken en toetsen', keuze('dagen', 'Hoeveel dagen vooraf', [[0, 'Dezelfde dag'], [1, '1 dag vooraf'], [2, '2 dagen vooraf'], [3, '3 dagen vooraf'], [7, '1 week vooraf']], true), tk('om'), uur_('uur', 'Uur voor taken en toetsen')),
        aan('agenda') && aan('boekentas') ? soort('tas', 'Boekentas', tk('De avond ervoor om'), uur_('tasUur', 'Uur voor je boekentas')) : null, aan('examens') ? soort('examen', 'Examens', tk('De avond ervoor om'), uur_('examenUur', 'Uur voor examens')) : null, soort('nieuw', 'Nieuwe punten en berichten'),
        soort('studie', 'Studiemoment', tk('Nog niets gedaan om'), uur_('studieUur', 'Uur voor je studiemoment')), soort('week', 'Weekoverzicht', keuze('weekDag', 'Dag van het weekoverzicht', [[1, 'Maandag'], [5, 'Vrijdag'], [6, 'Zaterdag'], [7, 'Zondag']], true), tk('om'), uur_('weekUur', 'Uur voor het weekoverzicht'))), el('p', 'iuitleg', 'Berichten van de beheerder komen altijd.')];
  },
  extensie() {
    const a = extActief(), n = s => lijst(s).filter(x => x.rij?.bron).length, laatst = laatstOpgehaald ? `Laatst opgehaald ${/^\d/.test(wanneer(laatstOpgehaald)) ? 'om ' : ''}${wanneer(laatstOpgehaald)}.` : 'Er is nog niets opgehaald.';
    const [titel, sub] = !gekoppeld ? ['Nog niet gekoppeld', extensie ? 'De extensie staat klaar. Koppel ze, dan komen je punten, rooster en taken vanzelf.' : 'Open Gradus op je laptop in Chrome, met de Gradus-extensie aan.'] : a ? ['Gekoppeld en actief', `${laatst} Dat gebeurt om de 10 minuten zolang Chrome openstaat.`] : ['Gekoppeld, nu niet actief', `${laatst} Chrome staat dicht, of de extensie is uit.`];
    return [el('div', 'ikaart groot_ ' + (a ? 'goed_' : 'let_'), el('div', 'groei', el('b', '', titel), el('span', '', sub))), gekoppeld ? el('div', 'ilijst', irij('Punten en rapport', '', el('b', 'iscore', String(n('punt') + n('rapport')))), irij('Lessen en taken', '', el('b', 'iscore', String(n('agenda')))), irij('Berichten', '', el('b', 'iscore', String(n('bericht')))), irij('Bestanden', '', el('b', 'iscore', String(n('bestand'))))) : null,
      extensie ? el('div', 'iacties', gekoppeld ? knop('knop', haalNu, 'Nu ophalen') : knop('knop', koppel, 'Koppel extensie'), gekoppeld ? knop('knop stil', koppel, 'Opnieuw koppelen') : null) : null, knop('ilink', () => toonUitleg(), 'Uitleg over de extensie'),
      aan('melden') ? deel('Klopt er iets niet?', knop('deelknop', () => meldVenster('', null), '+ Fout melden'), ...(meldingen.length ? meldingen.slice(0, 10).map(m => el('div', 'irij', el('div', 'groei', el('b', '', m.titel), el('span', '', m.antwoord ? 'Antwoord: ' + m.antwoord : m.tekst)), el('span', 'ilabel' + (m.status === 'klaar' ? ' goed_' : ''), m.status === 'klaar' ? 'Klaar' : 'Open'))) : [el('p', 'glegetekst', 'Tik een punt, les of taak aan die niet klopt, of meld het hier. De beheerder kijkt ernaar.')])) : null];
  },
  examens() {
    const kort_ = s => new Date(s + 'T12:00').toLocaleDateString('nl-BE', { day: 'numeric', month: 'long' }), l = examenPeriodes(agenda(), true).filter(p => p.tot >= dagNa(0));
    return [el('p', 'iuitleg', 'Twee weken vooraf komt je examenrooster naar voren. Vanaf het eerste examen verdwijnen de gewone lessen en taken.'), l.length ? el('div', 'ilijst glad_', ...l.map(p => rij_(icoonTegel('potlood'), p.naam || 'Examens', `${kort_(p.van)} tot en met ${kort_(p.tot)}${p.uit ? ', staat uit' : p.beheer ? ', van je school' : p.auto ? ', uit Smartschool' : ''}`, ikoon('M9 5l7 7-7 7'), () => periodeVenster(p)))) : leeg('Er is nog geen examenperiode gepland.'), el('div', '', iknop('+ Examenperiode', () => periodeVenster()))];
  },
  uitzicht() {
    const kaartje = (w, naam) => { const b = knop('uthema t-' + (w || 'auto'), () => { if ((inst.thema || '') === w) return; doe(() => bewaarInst({ thema: w })); }, el('span', 'uscherm', el('i', ''), el('i', ''), el('i', ''), el('i', '')), el('b', '', naam)); b.setAttribute('aria-pressed', (inst.thema || '') === w); return b; };
    const seg = el('div', 'seg', ...[['', 'Volledig'], ['rustig', 'Rustig']].map(([w, t]) => { const b = knop('', () => doe(() => bewaarInst({ beweging: w })), t); b.setAttribute('aria-pressed', (inst.beweging || '') === w); return b; }));
    return [el('div', 'uthemas', kaartje('', 'Automatisch'), kaartje('licht', 'Licht'), kaartje('donker', 'Donker')), el('p', 'iuitleg', 'Automatisch volgt je toestel.'), deel('Beweging', '', seg, el('p', 'iuitleg', 'Rustig zet de animaties grotendeels uit.'))];
  },
  account() {
    const klaar = heeftWachtwoord(), form = wachtwoordFormulier(), klap = nfKlap(false, form), w = iknop(klaar ? 'Wijzig' : 'Stel in', () => { const o = !klap.classList.contains('open'); klap.zet(o); if (o) setTimeout(() => form.querySelector('input[name=nieuw]').focus({ preventScroll: true }), 60); }); klap.id = 'wachtwoordkaart'; form.classList.add('iform');
    return [el('div', 'ilijst', irij('E-mailadres', gebruiker?.email || ''), el('div', '', irij('Wachtwoord', klaar ? 'Ingesteld' : 'Nog niet ingesteld. Handig op je gsm.', w), klap), irij('Mijn gegevens bewaren', 'Alles in één bestand', iknop('Download', exporteer)), irij('App vernieuwen', 'Versie ' + VERSIE, iknop('Vernieuw', () => $('vernieuw').onclick())),
      beheerder ? irij('Beheerapp', 'Scholen, gebruikers en meldingen', Object.assign(el('a', 'knop stil klein', 'Open'), { href: '../beheer/' })) : null, irij('Oude versie', 'Blijft nog even bestaan', Object.assign(el('a', 'knop stil klein', 'Open'), { href: '../' }))),
      el('div', 'iacties onder_', knop('knop', async () => { if (await bevestig('Afmelden op dit toestel?', 'Afmelden')) db.auth.signOut({ scope: 'local' }); }, 'Afmelden'), knop('knop stil rood', async () => {
        if (!await bevestig('Je account en alle gegevens in Gradus definitief verwijderen? Dit kan niet ongedaan gemaakt worden.', 'Verwijderen', true)) return;
        const { error } = await db.rpc('gradus_verwijder_account'); if (error) return meldFout(error.message); await db.auth.signOut({ scope: 'local' });
      }, 'Account verwijderen')), Object.assign(el('a', 'ilink', 'Privacyverklaring'), { href: '../privacy.html', target: '_blank' })];
  },
  verwijderd() {
    const l = weggegooid(), soort = { agenda: 'Agenda', punt: 'Punt', bericht: 'Bericht', bestand: 'Bestand', vak: 'Vak' };
    return [el('p', 'iuitleg', 'Wat je zelf toevoegde en daarna weggooide.'), l.length ? el('div', 'ilijst', ...l.slice(0, 60).map(r => { const w = waarde(r); return irij(w.titel || w.onderwerp || w.naam || w.vak || 'Item', [soort[r.soort], w.vak && w.naam !== w.vak ? kortVak(w.vak) : '', kort(w.van || w.datum || r.bijgewerkt)].filter(Boolean).join(', '), iknop('Zet terug', () => doe(async () => { await herstel(r); toast('Teruggezet.'); }))); })) : leeg('Niets verwijderd. Wat je weggooit, kan je hier terugzetten.')];
  },
};
// Een examenperiode toevoegen of aanpassen.
function periodeVenster(p) {
  let naam = p?.naam || 'Examens', van = uitDag(p?.van) || uitDag(dagNa(0)), tot = uitDag(p?.tot) || uitDag(dagNa(10)), mee = !p?.uit; const d = $('venster');
  const zet = nieuw => doe(async () => { const rest = (inst.examen?.periodes || []).filter(x => x.sleutel !== (p?.sleutel ?? nieuw?.sleutel)); await bewaarExamen({ periodes: nieuw ? [...rest, nieuw] : rest }); delete d.dataset.vuil; d.close(); });
  const N = nfVeld('Naam', nfTekst(naam, { maxLength: 60 }, w => { naam = w; })), T = datumRij('Laatste dag', '', tot, x => { tot = x; T.nfGoed?.(); }), V = datumRij('Eerste dag', '', van, x => { van = x; if (tot < van) { tot = van; T.zet(tot); } });
  vormVenster({ kleur: '#FF9E8A', titel: p ? 'Examenperiode' : 'Nieuwe periode', sub: p?.beheer ? 'Ingesteld door je school' : p?.auto ? 'Uit Smartschool' : 'Van jezelf', inhoud: [N, el('div', 'ilijst', V, T), nfSchakel('Gebruik deze periode', 'Zet uit als je geen examens hebt', mee, v => { mee = v; })],
    verwijder: p && !p.auto ? () => zet(null) : null, opslaan: () => !naam.trim() ? nfFout(N, 'Geef een naam.') : tot < van ? nfFout(T, 'De laatste dag ligt voor de eerste.') : zet({ sleutel: p?.sleutel || 'eigen-' + crypto.randomUUID(), naam: naam.trim(), van: dagSleutel(van), tot: dagSleutel(tot), uit: !mee, auto: !!p?.auto, beheer: !!p?.beheer }) });
}
