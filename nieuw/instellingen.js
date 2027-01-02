// Instellingen: het menu en alle pagina's, op gsm onder elkaar en op de laptop met het menu in de zijbalk.
// Wordt vóór app.js geladen: hier staan enkel functies.
const IPAG = {
  gegevens: ['Profiel', '#FFC629', 'persoon'], vakken: ['Vakken', '#2B8315', 'boek'], agenda: ['Agenda', '#8FD3FF', 'kalender'], meldingen: ['Meldingen', '#C2440C', 'M6 16V11a6 6 0 0112 0v5l1.500 2h-15zM10 20.500a2 2 0 004 0'],
  uitzicht: ['Uitzicht', '#1E3A8A', 'M19.500 14.500A8 8 0 019.500 4.500a8 8 0 1010 10z'], extensie: ['Smartschool', '#D6006F', 'M10 14a4 4 0 005.700 0l3-3A4 4 0 0013 5.300l-1 1M14 10a4 4 0 00-5.700 0l-3 3A4 4 0 0011 18.700l1-1'], account: ['Account', '#6E6E22', 'M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 017 0v3'],
  kleuren: ['Kleuren en iconen', '#2B8315', 'blad'], boekentas: ['Boekentas', '#8FD3FF', 'tas'], vandaag: ['Vandaag', '#FFC629', 'zon'], verwijderd: ['Verwijderd', '#555A66', 'M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13M10 11v5M14 11v5'],
};
// Zeven onderdelen. Wat eronder hoort, staat op de pagina zelf (IDEEL) of één stap dieper (IOUDER). Op de laptop is er plaats om dat laatste meestal meteen te tonen.
const IHOOFD = [['vakken', 'agenda', 'meldingen', 'uitzicht'], ['extensie', 'account']], IDEEL = { semesters: 'vakken', berekening: 'vakken', examens: 'agenda', agendalink: 'agenda' }, IOUDER = { kleuren: 'vakken', boekentas: 'agenda', vandaag: 'uitzicht', verwijderd: 'account' };
let agLink, agVan = ''; // je agenda-link: undefined = nog niet geladen, null = geen. agVan = van wie ze is
let profielVan = 'vandaag', instelVak = null; // waar je vandaan kwam, en welk vak open staat bij Kleuren en iconen
const instelKan = k => k === 'agendalink' ? !BEKIJK && aan('agenda') : k === 'extensie' ? !isHoger() : k === 'boekentas' ? aan('boekentas') && aan('agenda') : k === 'examens' ? aan('examens') : k === 'meldingen' ? aan('meldingen') : k === 'berekening' ? aan('punten') : k === 'agenda' ? ['agendalink', 'boekentas', 'examens'].some(instelKan) : true;
const instelNu = () => { let k = IDEEL[profielPagina] || profielPagina; if (!smal() && (k === 'boekentas' || k === 'vandaag' || k === 'kleuren' && !instelVak)) k = IOUDER[k]; return k && instelKan(k) ? k : smal() ? null : 'gegevens'; };
const stilBewaar = w => bewaarInst(w).catch(e => meldFout('Niet opgeslagen: ' + e.message));
const weggegooid = () => rijen.filter(r => r.verwijderd && !r.bron);
const itegel = (k, klas = '') => { const [, kl, ic] = IPAG[k], n = el('span', 'vt om ' + klas, teken_(ic)); n.setAttribute('aria-hidden', 'true'); n.style.setProperty('--vk', kl); n.style.setProperty('--op', tekstOp(kl)); return n; };
// Een deel van een pagina (zoals 'semesters') opent de pagina en schuift tot bij dat deel.
const instelOpen = (k, vak = null) => { profielPagina = IDEEL[k] || k; instelVak = vak; teken(); naarHoogte(0); const n = instelNu() !== k && $('i-' + k); if (n) n.scrollIntoView({ block: 'nearest' }); };
const instelVakken = () => { const m = new Map(); for (const v of isHoger() ? mijnVakken().map(v => v.naam) : uniekeWaarden('vak')) if (!m.has(vakSleutel(v))) m.set(vakSleutel(v), v); return [...m.values()].sort((a, b) => kortVak(a).localeCompare(kortVak(b), 'nl')); };
// Jouw vakken: waar je les of een punt van hebt. De rest zijn cursussen en mappen uit Smartschool.
const vakGroepen = () => perTik('vakgr', () => { const l = instelVakken(); if (isHoger()) return { mijn: l, andere: [] }; const s = new Set([...agenda().filter(lesVak), ...lijst('punt')].map(x => vakSleutel(x.vak))), mijn = l.filter(v => s.has(vakSleutel(v))); return mijn.length ? { mijn, andere: l.filter(v => !s.has(vakSleutel(v))) } : { mijn: l, andere: [] }; });
const extActief = () => !!gekoppeld && !!laatstOpgehaald && Date.now() - Date.parse(laatstOpgehaald) < 25 * 60e3;
const pushToestel = () => !opBeginscherm() ? 'beginscherm' : !kanPush() ? 'kan niet' : Notification.permission === 'denied' ? 'geweigerd' : pushAan ? 'aan' : 'uit';
function instelWaarde(k) {
  if (k === 'vakken') return isHoger() ? 'Kleuren en semesters' : 'Kleuren, totaal, semesters'; if (k === 'agenda') return [instelKan('boekentas') && 'boekentas', instelKan('examens') && 'examens'].filter(Boolean).join(' en ').replace(/^./, c => c.toUpperCase()) || 'In een andere agenda';
  if (k === 'meldingen') return pushToestel() === 'aan' ? 'Aan' : 'Uit'; if (k === 'extensie') return !gekoppeld ? 'Niet gekoppeld' : extActief() ? 'Actief' : laatstOpgehaald ? 'Laatst opgehaald ' + wanneer(laatstOpgehaald) : 'Gekoppeld';
  if (k === 'uitzicht') return { licht: 'Licht', donker: 'Donker' }[inst.thema] || 'Automatisch'; if (k === 'account') return gebruiker?.email || ''; return '';
}

// ---------- kop, zijbalk en menu ----------
function instelKop() {
  const k = instelNu(); if (!k) return { titel: 'Instellingen', eenregel: true, kleur: KOPKLEUR.profiel, op: '#FFFFFF', terug: () => gaNaar(profielVan) };
  if (smal() && k === 'kleuren' && instelVak) { const s = vakStijl(instelVak), kl = s.kleur.startsWith('var') ? '#1B1D24' : s.kleur; return { titel: kortVak(instelVak), sub: 'Weergave in Gradus', kleur: kl, op: tekstOp(kl), terug: () => { instelVak = null; teken(); naarHoogte(0); }, rechts: vakTegel(instelVak, false, 'ikoptegel') }; }
  return { titel: IPAG[k][0], eenregel: true, kleur: KOPKLEUR.profiel, op: '#FFFFFF', ...(smal() || IOUDER[k] ? { direct: !smal(), terug: () => { profielPagina = IOUDER[k] || null; instelVak = null; teken(); naarHoogte(0); } } : {}) };
}
function instelZij() {
  const nu = instelNu(), terug = knop('zijkeus izijterug', uitProfiel, ikoon('M15 5l-7 7 7 7'), 'Terug');
  return [['', terug], ['', ...['gegevens', ...IHOOFD.flat()].filter(instelKan).map(k => { const b = knop('zijkeus izij', () => instelOpen(k), itegel(k), IPAG[k][0]); if (k === (IOUDER[nu] || nu)) b.setAttribute('aria-current', 'page'); return b; })]];
}
function instelMenu() {
  const naam = (inst.naam || gebruiker?.email?.split('@')[0] || 'Profiel').trim(), foto = el('span', 'iletter', naam[0].toUpperCase()), sub = [inst.klas, isHoger() ? inst.jaar : '', schoolVan(inst.school)?.naam].filter(Boolean).join(', '); foto.setAttribute('aria-hidden', 'true');
  return [!isHoger() && gekoppeld === false ? el('div', 'ikaart let_', el('div', 'groei', el('b', '', 'Smartschool koppelen'), el('span', '', extensie ? 'Je punten, rooster en taken worden dan automatisch opgehaald.' : opGsm() ? 'Dit is eenmalig, op je laptop in Chrome.' : 'Dit is eenmalig, in Chrome.')), extensie ? knop('knop klein', koppel, 'Koppelen') : null) : null,
    el('div', 'ipagina imenus', knop('iprofiel', () => instelOpen('gegevens'), foto, el('span', 'groei', el('b', '', naam), el('span', '', sub || 'Je naam, klas en school')), pijl_()),
      ...IHOOFD.map(l => el('div', 'ilijst iblok', ...l.filter(instelKan).map(k => { const w = instelWaarde(k); return knop('imenu', () => instelOpen(k), itegel(k), el('span', 'groei', el('b', '', IPAG[k][0]), w ? el('span', '', w) : null), pijl_()); }))))].filter(Boolean);
}
function profiel() {
  const k = instelNu(); if (!k) return instelMenu();
  return [el('div', 'ipagina ip-' + k, ...IPAGINA[k](true).filter(Boolean))];
}
// Eén regel: naam en uitleg links, waarde of knop rechts.
const irij = (naam, sub, ...rechts) => el('div', 'irij', el('div', 'groei', el('b', '', naam), sub ? el('span', '', sub) : null), ...rechts.filter(Boolean));
const pijl_ = () => ikoon('M9 5l7 7-7 7');
// Een regel waar je op tikt: naam links, waarde en pijltje rechts. f is een actie of een adres.
const itik = (naam, sub, waarde, f, klas = '') => { const n = [el('span', 'groei', el('b', '', naam), sub ? el('span', '', sub) : null), waarde instanceof Node ? waarde : waarde ? el('span', 'iwaarde', waarde) : null, pijl_()].filter(Boolean); if (typeof f === 'function') return knop('irij itik ' + klas, f, ...n); const a = el('a', 'irij itik ' + klas, ...n); a.href = f; return a; };
// Wat samenhoort staat in één vlak met een titel erboven. Uitleg staat eronder.
const iblok = (id, titel, l, uitleg = '') => { const n = el('section', 'deel', ...[titel && el('div', 'deelkop', el('h3', '', titel)), el('div', 'ilijst iblok', ...l.filter(Boolean)), typeof uitleg === 'string' ? uitleg && el('p', 'iuitleg', uitleg) : uitleg].filter(Boolean)); if (id) n.id = 'i-' + id; return n; };
const iknop = (t, f, klas = '') => knop('knop stil klein ' + klas, f, t);
// Een datum als regel: tik erop en de kalender klapt open.
function datumRij(naam, sub, dag, zet, extra = {}) {
  const w = el('span', 'idatum'), toon = () => { w.textContent = dag ? new Date(dag).toLocaleDateString('nl-BE', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' }).replace('.', '') : 'Kies een dag'; };
  const kal = nfKalender({ dag, ...extra, kies: d => { dag = d; toon(); open(false); zet(d); } }), klap = nfKlap(false, kal), open = o => { klap.zet(o); k.setAttribute('aria-expanded', o); if (o) { kal.zet(dag); setTimeout(() => klap.scrollIntoView({ block: 'nearest', behavior: rustig() ? 'auto' : 'smooth' }), 200); } };
  const k = knop('irij idatumrij', () => open(k.getAttribute('aria-expanded') !== 'true'), el('span', 'groei', el('b', '', naam), sub ? el('span', '', sub) : null), w, ikoon('M6 9l6 6 6-6')); k.setAttribute('aria-expanded', false); toon();
  const n = el('div', 'idatumvak', k, klap); n.zet = d => { dag = d; toon(); kal.zet(d); }; return n;
}
const ikol = (...n) => el('div', 'ikol', ...n.filter(Boolean));
// Verwijder je een computer, dan kan die extensie niets meer doorsturen. Wat al in Gradus staat, blijft.
function koppelRij(k) {
  const hier = k.hash === mijnKoppel(), naam = (k.naam || 'Chrome') + (hier ? ', deze computer' : ''), weg = iknop('Verwijderen', async () => {
    if (await bevestig(`${k.naam || 'Deze computer'} loskoppelen? Via die computer worden dan geen gegevens meer opgehaald. Bestaande gegevens blijven behouden.`, 'Loskoppelen')) doe(async () => { const { error } = await db.from('koppelingen').delete().eq('hash', k.hash); fout(error); await leesKoppeling(); teken(); toast('Losgekoppeld.'); });
  }); weg.setAttribute('aria-label', naam + ' verwijderen'); return irij(naam, k.laatst ? 'Laatst opgehaald ' + wanneer(k.laatst) : 'Gekoppeld ' + wanneer(k.gemaakt), weg);
}
// Je schooljaar als balk: twee semesters, met je vakanties en examens erin en een streep op vandaag.
function jaarBalk() {
  const nu = dagSleutel(new Date()), r = semesterRegel(nu), j = +nu.slice(0, 4) - (nu.slice(5, 7) < '09' ? 1 : 0), s1 = r?.start1 || j + '-09-01', s2 = r?.start2 || j + 1 + '-02-01', dag_ = s => Date.parse(s + 'T12:00Z') / 864e5, b0 = dag_(s1), n = dag_(jaarLater(s1)) - b0, plek = s => Math.max(0, Math.min(100, (dag_(s) - b0) / n * 100));
  const strook = (van, tot, klas, naam) => { const a = plek(van), b = plek(dagSleutel(plusDagen(uitDag(tot), 1))); if (b <= a) return null; const i = el('i', klas); i.style.left = a + '%'; i.style.width = `max(5px,${b - a}%)`; if (muis()) i.dataset.tip = naam; return i; };
  const sem = (k, a, b) => { const x = el('div', 'jsem s' + k, el('b', '', 'Semester ' + k)); x.style.flexGrow = b - a; return x; }, deel_ = plek(s2), vrij = vrijPeriodes().filter(p => !p.uren && p.tot > p.van && dag_(p.tot) - dag_(p.van) > 3).map(p => strook(p.van, p.tot, 'jvrij', p.naam)).filter(Boolean), ex = examenPeriodes(agenda()).map(p => strook(p.van, p.tot, 'jex', p.naam)).filter(Boolean);
  const streep = el('i', 'jnu'); streep.style.left = plek(nu) + '%'; const m0 = uitDag(s1), maanden = el('div', 'jmaanden', ...Array.from({ length: 12 }, (_, i) => { const d = new Date(m0.getFullYear(), m0.getMonth() + i, 1), t = d.toLocaleDateString('nl-BE', { month: 'short' }).replace('.', ''); return el('span', d.getMonth() === new Date().getMonth() ? 'nu' : '', smal() ? t[0].toUpperCase() : t); }));
  const v = el('div', 'jaarbalk', el('div', 'jrij', sem(1, 0, deel_), sem(2, deel_, 100), el('div', 'jspoor', ...vrij, ...ex), streep), maanden, vrij.length || ex.length ? el('div', 'jleg', vrij.length ? el('span', 'jvrij', 'Vakantie') : null, ex.length ? el('span', 'jex', 'Examens') : null, el('span', 'jnu', 'Vandaag')) : null); v.setAttribute('role', 'img'); v.setAttribute('aria-label', `Semester 1 begint op ${nfDag(uitDag(s1))}, semester 2 op ${nfDag(uitDag(s2))}`); return v;
}
const uitDag = s => s ? dag0(new Date(s + 'T12:00')) : null;

// ---------- kleur en icoon van een vak ----------
const VAKKLEUREN = [['Blauw', '#2264DC'], ['Hemelsblauw', '#0073B8'], ['Nachtblauw', '#1E3A8A'], ['Turkoois', '#00798F'], ['Zeegroen', '#007A64'], ['Groen', '#2B8315'], ['Donkergroen', '#1F5A2E'], ['Olijf', '#6E6E22'], ['Oker', '#8A6A00'], ['Bruin', '#8A4B1F'], ['Oranje', '#C2440C'], ['Rood', '#E00000'], ['Bordeaux', '#8C1230'], ['Roze', '#D6006F'], ['Magenta', '#C81E98'], ['Aubergine', '#6B1F5C'], ['Lila', '#9A55C8'], ['Paars', '#7440E0'], ['Indigo', '#4B3BC4'], ['Grijs', '#5F6675'], ['Zwart', '#1B1D24']];
const naarHsv = hex => { const [r, g, b] = [1, 3, 5].map(n => parseInt(hex.slice(n, n + 2), 16) / 255), v = Math.max(r, g, b), d = v - Math.min(r, g, b); let h = 0; if (d) h = v === r ? ((g - b) / d + 6) % 6 : v === g ? (b - r) / d + 2 : (r - g) / d + 4; return { h: h * 60, s: v ? d / v : 0, v }; };
const naarHex = ({ h, s, v }) => '#' + [5, 3, 1].map(n => { const k = (n + h / 60) % 6; return Math.round(255 * (v - v * s * Math.max(0, Math.min(k, 4 - k, 1)))).toString(16).padStart(2, '0'); }).join('').toUpperCase();
const bewaarStijl = () => bewaarStraks('vakstijl');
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
    if (groep === 'Letters') { const w = kortVak(naam).replace(/[^\p{L}\p{N} ]/gu, '').trim(), l = [...new Set([w.slice(0, 1).toUpperCase() + w.slice(1, 2).toLowerCase(), w.slice(0, 1).toUpperCase(), w.split(/\s+/).slice(0, 2).map(x => x[0]).join('').toUpperCase(), w.slice(0, 2).toUpperCase()])].filter(x => x && !TEKEN[x]); return vak.replaceChildren(...l.map(t => icoonK(t, 'Letters ' + t)), nfVeld('Of typ één of twee letters', letters)); }
    vak.replaceChildren(...VAKICONEN.filter(x => groep === 'Alles' || x[2] === groep).map(([s, n]) => icoonK(s, n)));
  };
  const icoonK = (s, n) => { const b = knop('kicoon', () => { i = s; zet(); vak.querySelectorAll('.kicoon').forEach(x => x.setAttribute('aria-pressed', x === b)); }, TEKEN[s] ? teken_(s) : el('span', '', s)); b.setAttribute('aria-pressed', s === i); b.setAttribute('aria-label', n); if (muis()) b.dataset.tip = n; return b; }; toonIconen();
  // Voorbeeld, en terug naar hoe het was
  const voor = el('div', 'kvoorbeeld'), terug = knop('deelknop kterug', () => { const w = { ...inst.vakstijl }; delete w[vakSleutel(naam)]; inst.vakstijl = w; vergeet(); bewaarStijl(); const b = vakBasis(naam); k = b.kleur.startsWith('var') ? '#1B1D24' : b.kleur.toUpperCase(); i = b.teken; hsv = naarHsv(k); toonKleur(); toonIconen(); toonVoorbeeld(); vers(); }, 'Standaard terugzetten');
  const toonVoorbeeld = () => { voor.replaceChildren(vakKleur(el('div', 'kles', vakTegel(naam, false), el('span', 'groei', el('b', '', kortVak(naam)), el('span', '', 'Weergave in je agenda')), el('b', '', '10:20')), naam)); terug.hidden = !inst.vakstijl?.[vakSleutel(naam)]; }; toonKleur(); toonVoorbeeld();
  return el('div', 'keditor', el('section', 'deel', el('div', 'deelkop', el('h3', '', 'Kleur'), zelf), stalen, klap), el('section', 'deel', el('div', 'deelkop', el('h3', '', 'Icoon'), el('span', '', `${VAKICONEN.length} iconen`)), rij, vak), el('section', 'deel', el('div', 'deelkop', el('h3', '', 'Voorbeeld'), terug), voor));
}
// Op gsm verandert de kop meteen mee met de kleur die je kiest.
function kopLive() { if (!smal() || !instelVak) return; const s = vakStijl(instelVak), kl = s.kleur.startsWith('var') ? '#1B1D24' : s.kleur, op = tekstOp(kl); for (const n of [$('kop'), $('minititel')]) { n.style.setProperty('--plek', kl); n.style.color = op; } kopPlek = kopWas = kopEcht = kl; balkKleur(); const t = document.querySelector('.koprij .ikoptegel'); if (t) t.replaceWith(vakTegel(instelVak, false, 'ikoptegel')); }

// ---------- slepen om te ordenen ----------
function sorteerbaar(lijst_, klaar) {
  const rijen_ = () => [...lijst_.children], schuif = (rij, voor) => { const oud = new Map(rijen_().map(n => [n, n.getBoundingClientRect().top])); lijst_.insertBefore(rij, voor); if (!rustig()) for (const n of rijen_()) { const d = oud.get(n) - n.getBoundingClientRect().top; if (d && n !== rij) n.animate([{ transform: `translateY(${d}px)` }, { transform: 'none' }], { duration: SNEL, easing: FOTOVEER }); } };
  lijst_.addEventListener('pointerdown', e => {
    const h = e.target.closest('.ihandvat'), rij = h?.closest('.irij'); if (!rij || e.button) return; e.preventDefault(); h.setPointerCapture(e.pointerId); rij.classList.add('sleept_'); let y0 = e.clientY;
    const beweeg = ev => { let d = ev.clientY - y0; const l = rijen_(), i = l.indexOf(rij), onder = l[i + 1], boven = l[i - 1], hoog = rij.offsetHeight; if (d > hoog * .6 && onder) { schuif(rij, onder.nextSibling); y0 += onder.offsetHeight; } else if (d < -hoog * .6 && boven) { schuif(rij, boven); y0 -= boven.offsetHeight; } d = ev.clientY - y0; rij.style.transform = `translateY(${d}px)`; };
    const los = () => { h.removeEventListener('pointermove', beweeg); rij.classList.remove('sleept_'); const v = rij.style.transform; rij.style.transform = ''; if (!rustig() && v) rij.animate([{ transform: v }, { transform: 'none' }], { duration: SNEL, easing: FOTOVEER }); klaar(); };
    h.addEventListener('pointermove', beweeg); h.addEventListener('pointerup', los, { once: true }); h.addEventListener('pointercancel', los, { once: true });
  });
  lijst_.addEventListener('keydown', e => { const rij = e.target.closest('.ihandvat')?.closest('.irij'); if (!rij || !['ArrowUp', 'ArrowDown'].includes(e.key)) return; e.preventDefault(); const op = e.key === 'ArrowUp', b = op ? rij.previousElementSibling : rij.nextElementSibling; if (!b) return; schuif(rij, op ? b : b.nextSibling); e.target.focus(); klaar(); });
}

// ---------- de pagina's ----------
const IPAGINA = {
  gegevens() {
    const bewaar = (k, w) => { if ((inst[k] || '') === w.trim()) return; stilBewaar({ [k]: w.trim() }).then(() => { menu(); if (k === 'klas') { toonKlas(); if (klasStand()?.s === 'kaart') return toast('Opgeslagen.', () => { gaNaar('groepen'); }, 'Naar je klasgroep'); } toast('Opgeslagen.'); }); };
    const veld = (naam, k, plek) => { const i = nfTekst(inst[k], { maxLength: 60, placeholder: plek, enterKeyHint: 'done' }, () => {}); i.onchange = () => bewaar(k, i.value); i.onkeydown = e => { if (e.key === 'Enter') i.blur(); }; return el('label', 'irij iveldrij', el('b', '', naam), i, teken_('potlood')); };
    const kl = el('div', 'iklas'), toonKlas = () => { const r = klasProfiel(); kl.replaceChildren(...(r ? [r] : [])); kl.hidden = !r; }; toonKlas(); if (!gr.geladen) laadSamen()?.then(() => kl.isConnected && toonKlas());
    return [ikol(iblok('', 'Jij', [veld('Naam', 'naam', 'Je naam'), veld(isHoger() ? 'Opleiding' : 'Klas', 'klas', isHoger() ? 'Bv. Handelsingenieur' : 'Bv. 5BTCSW1'), isHoger() ? veld('Jaar', 'jaar', 'Bv. 1e bachelor') : null, kl], 'Deze naam zien je klasgenoten in Berichten.'),
      iblok('', 'Onderwijs', [irij('Niveau', '', el('span', 'iwaarde', NIVEAUS[inst.niveau || 'secundair'][0])), irij('School', '', el('span', 'iwaarde', schoolVan(inst.school)?.naam || 'Nog niet gekozen')), itik('Niveau of school wijzigen', '', '', () => instellen())]))];
  },
  // Kleuren, totaal en semesters. Op de laptop staan al je vakken er meteen.
  vakken() {
    const { mijn } = vakGroepen(), mini = el('span', 'iminis', ...mijn.slice(0, 4).map(v => vakTegel(v))), open = v => instelOpen('kleuren', v); mini.setAttribute('aria-hidden', 'true');
    const tegel = v => { const b = vakKleur(knop('kvaktegel', () => open(v), vakTegel(v, false), el('b', '', kortVak(v))), v); if (muis() && kortVak(v).length > 26) b.dataset.tip = kortVak(v); return b; };
    const kleuren = smal() || !mijn.length ? iblok('kleuren', 'Kleuren en iconen', [itik('Je vakken', mijn.length ? telTekst(mijn.length, 'vak', 'vakken') : 'Zodra ze er zijn, kies je hier hun kleur', mini, () => open(null))]) : (() => { const n = deel('Kleuren en iconen', '', el('div', 'krooster', ...mijn.map(tegel)), ...(vakGroepen().andere.length ? [el('div', 'ilijst iblok', itik('Andere uit Smartschool', `${vakGroepen().andere.length} zonder les of punt`, '', () => open(vakGroepen().andere[0])))] : [])); n.id = 'i-kleuren'; return n; })();
    return [ikol(kleuren, el('div', 'ivelden', ...[instelKan('berekening') ? IPAGINA.berekening() : null, IPAGINA.semesters()].filter(Boolean)))];
  },
  agenda() {
    const tas = instelKan('boekentas') ? IPAGINA.boekentas() : null, k = meldKeuze();
    const klok = tas && aan('meldingen') ? nfSchakel('Herinnering', `De avond ervoor om ${k.tasUur}`, k.tas, v => stilBewaar({ meld: { ...meldKeuze(), tas: v } })) : null;
    const boekentas = !tas ? null : smal() ? iblok('boekentas', 'Boekentas', [itik('Benodigdheden', 'Per vak', tas.n ? telTekst(tas.n, 'vak', 'vakken') : '', () => instelOpen('boekentas')), klok]) : iblok('boekentas', 'Boekentas', [klok, ...tas.rijen], tas.uitleg);
    return [ikol(boekentas, el('div', 'ivelden', ...[instelKan('examens') ? IPAGINA.examens() : null, instelKan('agendalink') ? IPAGINA.agendalink() : null].filter(Boolean)))];
  },
  kleuren() {
    const l = instelVakken(), { mijn, andere } = vakGroepen(); if (!l.length) return [leeg('Zodra je vakken er zijn, kies je hier hun kleur en icoon.')];
    if (instelVak && !l.some(v => vakSleutel(v) === vakSleutel(instelVak))) instelVak = null; if (smal() && instelVak) return [vakEditor(instelVak, kopLive)]; if (!smal()) instelVak ||= mijn[0];
    const is = v => !!instelVak && vakSleutel(v) === vakSleutel(instelVak), zij = smal() ? null : el('div', 'kzij'), toonZij = () => zij.replaceChildren(el('div', 'kzijkop', vakTegel(instelVak), el('h3', 'kzijtitel', kortVak(instelVak))), vakEditor(instelVak, () => { zij.querySelector('.kzijkop .vt').replaceWith(vakTegel(instelVak)); toon(); }));
    const tegel = v => { const b = vakKleur(knop('kvaktegel', () => { if (is(v) && !smal()) return; instelVak = v; if (smal()) { teken(); return naarHoogte(0); } toon(); toonZij(); zij.scrollTop = 0; if (!rustig()) zij.animate([{ opacity: 0, transform: 'translateX(18px)' }, { opacity: 1, transform: 'none' }], { duration: GEWOON, easing: FOTOVEER }); }, vakTegel(v, false), el('b', '', kortVak(v))), v); if (!smal()) b.setAttribute('aria-pressed', is(v)); if (muis() && kortVak(v).length > 26) b.dataset.tip = kortVak(v); return b; };
    const rooster = el('div', 'krooster'), rest = el('div', 'krooster klein_'), klap = nfKlap(andere.some(is), rest), toon = () => { rooster.replaceChildren(...mijn.map(tegel)); rest.replaceChildren(...andere.map(tegel)); }; toon();
    const meer = !andere.length ? null : knop('nfmeer', () => { const o = meer.getAttribute('aria-expanded') !== 'true'; meer.setAttribute('aria-expanded', o); klap.zet(o); }, el('span', 'groei', el('span', '', 'Andere uit Smartschool'), el('small', '', `${andere.length} zonder les of punt`)), ikoon('M6 9l6 6 6-6')); meer?.setAttribute('aria-expanded', andere.some(is));
    const links = el('div', 'klinks', rooster, meer ? el('div', 'nfmeervel', meer, klap) : null); if (!zij) return [links]; toonZij(); return [el('div', 'kkolommen', links, zij)];
  },
  semesters() {
    const vandaag = dagSleutel(new Date()), basis = semesterRegel(vandaag, false, inst); let s1 = inst.sem1 || basis?.start1 || '', s2 = inst.sem2 || basis?.start2 || '';
    const bewaar = () => { if (!s1 || !s2) return; if (s2 <= s1) return toast('Semester 2 moet na semester 1 beginnen.'); const zelfde = basis && s1 === basis.start1 && s2 === basis.start2; doe(async () => { await bewaarInst({ sem1: zelfde ? '' : s1, sem2: zelfde ? '' : s2 }); zetHuidig(); toast('Opgeslagen.'); }); };
    const uitleg = inst.sem1 || inst.sem2 ? 'Je gebruikt je eigen datums.' : basis?.geschat ? 'Voor dit schooljaar zijn er nog geen datums. Gradus gebruikt die van vorig jaar.' : basis ? `Ingesteld door ${basis.bron === 'school' ? 'je school' : 'Gradus'}. Pas aan als het bij jou anders is.` : 'Zonder datums loopt semester 2 van februari tot en met augustus.';
    return iblok('semesters', 'Semesters', [el('div', 'ibalkvak', jaarBalk()), datumRij('Semester 1', '', uitDag(s1), d => { s1 = dagSleutel(d); bewaar(); }), datumRij('Semester 2', '', uitDag(s2), d => { s2 = dagSleutel(d); bewaar(); }), inst.sem1 || inst.sem2 ? itik('Terug naar standaard', '', '', () => doe(async () => { await bewaarInst({ sem1: '', sem2: '' }); zetHuidig(); })) : null], uitleg);
  },
  // Je toetsen en taken in Apple Agenda of Google Agenda, via een geheime link. Meer dan lezen kan er niet mee.
  agendalink() {
    const ik = gebruiker?.id || ''; if (agVan !== ik) { agVan = ik; agLink = undefined; }
    const vak = el('div', 'ialink'), info = el('div', 'ivelden'), zin = (t, tekst, kl = '') => el('li', kl, ikoon(t), el('span', '', tekst)), url = s => `${GRADUS.url}/functions/v1/agenda/${s}.ics`, web = s => url(s).replace(/^https/, 'webcal');
    const doe_ = async (naam, tekst) => { const { data, error } = await db.rpc(naam); if (error) { meldFout('Mislukt: ' + error.message); return toon(); } agLink = naam === 'agenda_link_maak' ? data : null; toon(); toast(tekst); };
    const zetAan = () => doe_('agenda_link_maak', 'Je link is klaar.'), weg = async () => { if (await bevestig('De link intrekken? Ze vervalt onmiddellijk.', 'Intrekken')) return doe_('agenda_link_weg', 'Ingetrokken. De link werkt niet meer.'); toon(); };
    const nieuw_ = async () => { if (await bevestig('Een nieuwe link maken? De oude link vervalt onmiddellijk. Voeg de nieuwe link toe in je andere agenda.', 'Vernieuwen')) doe_('agenda_link_maak', 'Je nieuwe link is klaar.'); };
    const wat = el('ul', 'aluitleg', zin(TEKEN.vink, 'Je toetsen, examens en taken, ook wat je zelf toevoegt.'), zin('M6 6l12 12M18 6L6 18', 'Geen punten, geen berichten, geen lessen.'), zin(TEKEN.klok, 'Een wijziging kan een paar uur duren. Dat bepaalt Apple of Google.'));
    const let_ = el('div', 'ikaart let_ allet', el('div', 'groei', el('b', '', 'Wie de link heeft, ziet je agenda.'), el('span', '', 'Deel de link niet. Maak een nieuwe link als dat toch gebeurde.')));
    const ua = navigator.userAgent, apple = /iPhone|iPad|iPod|Macintosh/.test(ua), gsm = /iPhone|iPod|Android/.test(ua) || smal();
    const naar = (tekst, adres, klas = '') => { const a = el('a', 'knop stil ' + klas, tekst); a.href = adres; if (/^https/.test(adres)) { a.target = '_blank'; a.rel = 'noopener noreferrer'; } if (VOORBEELD) a.onclick = e => { e.preventDefault(); toast('Dit is een voorbeeld. Dat kan met je eigen account.'); }; return a; };
    function toon() {
      const s = agLink, aan_ = !!s, schakel = nfSchakel('Apple of Google Agenda', 'Synchroniseer je toetsen en taken', aan_, v => { schakel.disabled = true; v ? zetAan() : weg(); }); schakel.classList.add('alschakel'); schakel.disabled = s === undefined;
      if (!aan_) return vak.replaceChildren(schakel);
      const tekst = el('p', 'allink', url(s)), k = knop('knop', () => kopieer(url(s), 'Gekopieerd', k), 'Link kopiëren');
      vak.replaceChildren(...[schakel, el('div', 'alvak', el('b', '', 'Je geheime link'), tekst), el('div', 'alknoppen', k, apple ? naar('Open in Apple Agenda', web(s)) : null, gsm ? null : naar('Google Agenda', 'https://calendar.google.com/calendar/r?cid=' + encodeURIComponent(web(s)))),
        gsm ? el('p', 'iuitleg', 'Google Agenda? Open Gradus op een laptop. Op een gsm laat Google dit niet toe.') : null, itik('Nieuwe link', 'De oude link vervalt onmiddellijk', '', nieuw_), itik('Link intrekken', 'Je toetsen verdwijnen uit de andere agenda', '', weg, 'rood')].filter(Boolean));
    }
    info.append(wat, let_); toon(); db.from('agenda_links').select('sleutel').maybeSingle().then(({ data, error }) => { if (agVan !== ik) return; if (error) return meldFout('Niet geladen: ' + error.message); const was = agLink; agLink = data?.sleutel || null; if (was !== agLink) toon(); });
    return iblok('agendalink', 'Andere agenda', [vak], info);
  },
  berekening() {
    if (isHoger()) { const n = deel('Gemiddelde berekenen', '', el('div', 'iuitleg ilang', ...hogerUitleg())); n.id = 'i-berekening'; return n; }
    const nuT = el('b', 'iscore'), jaarT = el('b', 'iscore'), school = schoolVan(inst.school), reken = () => { const p = periode; try { nuT.textContent = cijfers().totaal === null ? '–' : pct(cijfers().totaal); periode = ''; jaarT.textContent = cijfers().totaal === null ? '–' : pct(cijfers().totaal); } finally { periode = p; } };
    const v = verdeelBalk(inst.aandeel, x => { inst.aandeel = x; vergeet(); reken(); if (norm) norm.hidden = x === school.dw; }, x => stilBewaar({ aandeel: x })), norm = school?.dw !== null && school?.dw !== undefined ? el('div', 'inorm', el('span', 'groei', normaal(school)), iknop('Overnemen', () => v.zet(school.dw))) : null; if (norm) norm.hidden = inst.aandeel === school.dw; reken();
    return iblok('berekening', 'Totaal berekenen', [el('div', 'ibalkvak', v.balk), norm, irij(periode && periode !== 'jaar' ? 'Semester ' + periode : 'Nu', 'Elk vak telt even zwaar', nuT), irij('Heel het jaar', 'Semester 1 en 2 samen', jaarT)], 'Sleep de grens. Zo telt elk vak. Nog geen proefwerk? Dan telt enkel dagelijks werk.');
  },
  vandaag(los = true) {
    const lijst_ = el('div', 'ilijst iblok isorteer'), bewaar = (orde = true) => { const w = { ...inst.vandaag, ...(orde === false ? {} : { volgorde: [...lijst_.children].map(n => n.dataset.k) }), uit: [...vandaagWeg()], aan: true }; inst.vandaag = w; stilBewaar({ vandaag: w }); toonVoor(); }, weg = vandaagWeg(), voor = el('div', 'vvoor'), toonVoor = () => { if (!smal()) voor.replaceChildren(el('i', 'vvkop'), el('div', 'vvkol', ...vandaagVerdeel(vandaagDelen(), 3).map(k => el('div', '', ...k.map(d => { const n = el('span', '', VNAAM()[d.dataset.deel]); n.style.setProperty('--h', Math.min(6, vandaagHoog(d))); return n; }))))); };
    lijst_.append(...vandaagVolgorde().filter(k => k !== 'later').map(k => { const h = knop('ihandvat', null, ikoon('M9 6h.1M15 6h.1M9 12h.1M15 12h.1M9 18h.1M15 18h.1')); h.setAttribute('aria-label', `${VNAAM()[k]} verplaatsen, gebruik pijl omhoog en omlaag`); const s = nfSchakel(VNAAM()[k], '', !weg.has(k), v => { const u = vandaagWeg(); v ? u.delete(k) : u.add(k); inst.vandaag = { ...inst.vandaag, uit: [...u], aan: true }; bewaar(false); }), n = el('div', 'irij', h, s); n.dataset.k = k; return n; }));
    sorteerbaar(lijst_, bewaar); toonVoor(); const terug = Object.keys(inst.vandaag || {}).length ? el('div', 'ilijst iblok', itik('Standaard terugzetten', '', '', () => { inst.vandaag = {}; stilBewaar({ vandaag: {} }); teken(); })) : null, uitleg = el('p', 'iuitleg', 'Sleep aan de puntjes om de volgorde te veranderen.');
    return los ? [uitleg, lijst_, terug].filter(Boolean) : { lijst: lijst_, uitleg, voor, terug };
  },
  boekentas(los = false) {
    const per = new Map(); for (const e of agenda()) if (lesVak(e) && !per.has(vakSleutel(e.vak))) per.set(vakSleutel(e.vak), { naam: vakKaal(e.vak), oud: e.rij?.bron?.vak });
    const l = [...per.values()].sort((a, b) => a.naam.localeCompare(b.naam, 'nl'));
    const uitleg = l.length ? 'Wat je per vak altijd nodig hebt. Gradus zet het de avond ervoor klaar.' : 'Zodra je rooster er is, staan je vakken hier.', rijen = l.map(v => { const r = tasRegel(v.naam, v.oud); return knop('irij itik', () => tasVenster(v.naam, v.oud), vakTegel(v.naam), el('span', 'groei', el('b', '', kortVak(v.naam)), ...(r.geen || r.l?.length ? [el('span', 'knip', r.geen ? 'Niet in je boekentas' : r.l.join(', '))] : [])), pijl_()); });
    return los ? [el('p', 'iuitleg', uitleg), l.length ? el('div', 'ilijst iblok', ...rijen) : null] : { n: l.length, rijen, uitleg };
  },
  meldingen() {
    const k = meldKeuze(), bewaar = w => stilBewaar({ meld: { ...meldKeuze(), ...w } }), t = pushToestel();
    const keuze = (sl, naam, opties, getal) => { const s = el('select'); s.setAttribute('aria-label', naam); for (const [w, x] of opties) s.append(new Option(x, w)); s.value = k[sl]; s.onchange = () => bewaar({ [sl]: getal ? Number(s.value) : s.value }); return s; }, uur_ = (sl, naam) => keuze(sl, naam, [...new Set([...UREN, k[sl]])].sort().map(u => [u, u]));
    const soort = (sl, naam, ...w) => { const klap = w.length ? nfKlap(k[sl], el('div', 'imeldrij', ...w)) : null; return el('div', 'imeld', nfSchakel(naam, '', k[sl], v => { klap?.zet(v); bewaar({ [sl]: v }); }), klap); }, tk = x => el('span', '', x);
    // Wat mag er over je punt op je scherm staan? Elke keuze toont meteen hoe de melding eruitziet.
    const puntSoort = () => {
      const zo = w => puntMeldTekst(w, [{ score: '15/20', titel: 'Zuren en basen' }], 'Chemie gaat van 64% naar 66%'), groep = el('div', 'gkeuzes mkeuzes', ...Object.entries(PUNTMELD).map(([w, naam]) => { const b = knop('gkeus', () => { groep.querySelectorAll('.gkeus').forEach(x => x.setAttribute('aria-checked', x === b)); bewaar({ puntTekst: w }); }, el('span', 'groei', el('b', '', naam), el('span', '', zo(w))), teken_('vink')); b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', w === k.puntTekst); return b; }));
      groep.setAttribute('role', 'radiogroup'); groep.setAttribute('aria-label', 'Wat mag er in de melding staan'); const klap = nfKlap(k.nieuw, el('div', 'mpunt', el('p', 'iuitleg', 'Wat mag er in de melding staan? Anderen kunnen op je scherm meekijken.'), groep));
      return el('div', 'imeld mpuntdeel', nfSchakel('Punten', '', k.nieuw, v => { klap.zet(v); bewaar({ nieuw: v }); }), klap);
    };
    const zeg = { aan: ['Dit toestel krijgt meldingen', '', el('div', 'iknoppen', iknop('Test', async () => { const { error } = await db.rpc('push_proef'); toast(error ? gewoneTaal('Mislukt: ' + error.message) : 'Verstuurd. Je krijgt ze binnen een minuut.'); }), iknop('Uitschakelen', zetPushUit))], uit: ['Dit toestel krijgt nog geen meldingen', '', knop('knop klein', zetPushAan, 'Inschakelen')], geweigerd: ['Meldingen zijn geblokkeerd', 'Schakel ze in bij de instellingen van je toestel of browser.'], beginscherm: ['Voeg Gradus eerst toe aan je beginscherm', 'Op iPhone en iPad werken meldingen enkel vanuit die app.'], 'kan niet': ['Deze browser ondersteunt geen meldingen', 'Je vindt je meldingen wel in de app.'] }[t];
    return [el('div', 'ikaart ' + (t === 'aan' ? 'goed_' : 'let_'), el('div', 'groei', el('b', '', zeg[0]), zeg[1] ? el('span', '', zeg[1]) : null), zeg[2] || null),
      ikol(deel('Nieuw op Smartschool', '', el('div', 'ilijst iblok imelden', ...(aan('agenda') ? [soort('toets', 'Toetsen'), soort('taak', 'Taken')] : []), aan('vakken') ? soort('bestand', 'Bestanden') : null, soort('berichten', 'Berichten'),
        aan('agenda') ? el('div', 'imeld', nfSchakel('Veranderingen', 'Gewijzigde datum of geschrapt', k.anders, v => bewaar({ anders: v }))) : null, aan('punten') && !isHoger() ? puntSoort() : null)),
      deel('Herinneringen', '', el('div', 'ilijst iblok imelden', soort('taken', 'Taken en toetsen', keuze('dagen', 'Hoeveel dagen vooraf', [[0, 'Dezelfde dag'], [1, '1 dag vooraf'], [2, '2 dagen vooraf'], [3, '3 dagen vooraf'], [7, '1 week vooraf']], true), tk('om'), uur_('uur', 'Uur voor taken en toetsen')),
        aan('agenda') && aan('boekentas') ? soort('tas', 'Boekentas', tk('De avond ervoor om'), uur_('tasUur', 'Uur voor je boekentas')) : null, aan('examens') ? soort('examen', 'Examens', tk('De avond ervoor om'), uur_('examenUur', 'Uur voor examens')) : null,
        soort('studie', 'Studiemoment', tk('Bij geen activiteit om'), uur_('studieUur', 'Uur voor je studiemoment')), soort('week', 'Weekoverzicht', keuze('weekDag', 'Dag van het weekoverzicht', [[1, 'Maandag'], [5, 'Vrijdag'], [6, 'Zaterdag'], [7, 'Zondag']], true), tk('om'), uur_('weekUur', 'Uur voor het weekoverzicht'))), el('p', 'iuitleg', 'De herinnering voor je studiemoment wordt niet verstuurd in het weekend of de vakantie, tenzij je binnen twee dagen een toets hebt.'), el('p', 'iuitleg', 'Worden er twee schooldagen geen gegevens van Smartschool opgehaald, dan krijg je één melding. Berichten van de beheerder ontvang je altijd.')))];
  },
  extensie() {
    const a = extActief(), n = s => lijst(s).filter(x => x.rij?.bron).length, laatst = laatstOpgehaald ? `Laatst opgehaald ${/^\d/.test(wanneer(laatstOpgehaald)) ? 'om ' : ''}${wanneer(laatstOpgehaald)}.` : 'Er is nog niets opgehaald.';
    const [titel, sub] = !gekoppeld ? ['Nog niet gekoppeld', extensie ? 'De extensie is geïnstalleerd. Na het koppelen worden je punten, rooster en taken automatisch opgehaald.' : opGsm() ? 'Koppelen is eenmalig en gebeurt op je laptop, in Chrome.' : 'Koppelen is eenmalig en gebeurt in Chrome.'] : a ? ['Gekoppeld en actief', `${laatst} Dat gebeurt om de 10 minuten zolang Chrome geopend is.`] : ['Gekoppeld, nu niet actief', `${laatst} Chrome is gesloten of de extensie is uitgeschakeld.`];
    return [el('div', 'ikaart groot_ ' + (a ? 'goed_ kaal_' : 'let_'), a ? el('span', 'ivink', teken_('vink')) : null, el('div', 'groei', el('b', '', titel), el('span', '', sub)), extensie ? el('div', 'iknoppen', gekoppeld ? knop('knop klein', haalNu, 'Nu ophalen') : knop('knop klein', koppel, 'Extensie koppelen'), gekoppeld ? knop('knop stil klein', koppel, 'Opnieuw koppelen') : null) : null),
      ikol(el('div', 'ivelden', ...[gekoppeld ? iblok('', 'Uit Smartschool', [el('p', 'itelzin', [[n('punt') + n('rapport'), 'punt', 'punten'], [n('agenda'), 'les of taak', 'lessen en taken'], [n('bericht'), 'bericht', 'berichten'], [n('bestand'), 'bestand', 'bestanden']].map(([x, een, meer]) => `${x.toLocaleString('nl-BE')} ${x === 1 ? een : meer}`).join(', ')), itik('Uitleg', '', '', () => toonUitleg())]) : el('div', 'koppeldeel', ...koppelInhoud(), !extensie && koppelActie() ? knop('knop', koppelActie()[1], koppelActie()[0]) : null),
      koppelingen.length ? iblok('', 'Gekoppelde computers', koppelingen.map(koppelRij), `${koppelingen.length} van 5 in gebruik.`) : null].filter(Boolean)),
      aan('melden') ? iblok('', 'Onjuiste gegevens', [...meldingen.slice(0, 10).map(m => irij(m.titel, m.antwoord ? 'Antwoord: ' + m.antwoord : m.tekst, el('span', 'ilabel' + (m.status === 'klaar' ? ' goed_' : ''), m.status === 'klaar' ? 'Klaar' : 'Open'))), itik('Fout melden', 'De beheerder bekijkt je melding', '', () => meldVenster('', null))], 'Je kan ook rechtstreeks een onjuist punt, les of taak aantikken.') : null)];
  },
  examens() {
    const kort_ = s => new Date(s + 'T12:00').toLocaleDateString('nl-BE', { day: 'numeric', month: 'long' }), l = examenPeriodes(agenda(), true).filter(p => p.tot >= dagNa(0));
    return iblok('examens', 'Examens', [...l.map(p => itik(p.naam || 'Examens', `${kort_(p.van)} tot en met ${kort_(p.tot)}${p.uit ? ', staat uit' : p.beheer ? ', van je school' : p.auto ? ', uit Smartschool' : ''}`, '', () => periodeVenster(p))), itik('Examenperiode toevoegen', l.length ? '' : 'Ingevuld door je school of Smartschool, of door jezelf', '', () => periodeVenster())], 'Twee weken vooraf komt je examenrooster naar voren. Vanaf het eerste examen verdwijnen de gewone lessen en taken.');
  },
  uitzicht() {
    const v = IPAGINA.vandaag(false), n = vandaagVolgorde().filter(k => k !== 'later' && !vandaagWeg().has(k)).length;
    const thema = iblok('', 'Thema', [el('div', 'ibalkvak', themaKaartjes(() => inst.thema || '', w => doe(() => bewaarInst({ thema: w })))), nfSchakel('Animaties', 'Beweging in de app', !rustig(), w => doe(() => bewaarInst({ beweging: w ? 'vol' : 'rustig' })))], 'Automatisch volgt je toestel. Dat geldt ook voor animaties, tot je zelf kiest.');
    if (smal()) return [thema, iblok('vandaag', 'Vandaag', [itik('Indeling', '', telTekst(n, 'blok', 'blokken'), () => instelOpen('vandaag'))])];
    const vak = deel('Indeling van Vandaag', '', v.lijst, v.uitleg, ...(v.terug ? [v.terug] : [])); vak.id = 'i-vandaag';
    return [ikol(el('div', 'ivelden', thema, deel('Voorbeeld van Vandaag', '', v.voor, el('p', 'iuitleg', 'Lege onderdelen worden niet getoond.'))), vak)];
  },
  account() {
    const klaar = heeftWachtwoord(), form = wachtwoordFormulier(), klap = nfKlap(false, form), w = itik('Wachtwoord', klaar ? '' : 'Om aan te melden op je gsm', klaar ? 'Wijzigen' : 'Instellen', () => { const o = !klap.classList.contains('open'); klap.zet(o); w.setAttribute('aria-expanded', o); if (o && muis()) setTimeout(() => form.querySelector('input[name=nieuw]').focus({ preventScroll: true }), 60); }); klap.id = 'wachtwoordkaart'; w.setAttribute('aria-expanded', false); w.classList.add('iklapt'); form.classList.add('iform');
    const weg = async () => {
      if (!await bevestig('Je account en alle gegevens in Gradus definitief verwijderen? Dit kan niet ongedaan gemaakt worden.', 'Verwijderen', true)) return;
      const { error } = await db.rpc('gradus_verwijder_account'); if (error) return meldFout(error.message); wisAfvink(); await db.auth.signOut({ scope: 'local' });
    }, n = weggegooid().length;
    return [ikol(el('div', 'ivelden', iblok('', 'Aanmelden', [irij('E-mailadres', '', el('span', 'iwaarde imail', gebruiker?.email || '')), el('div', 'iwacht', w, klap), itik('Afmelden', '', '', async () => { if (await bevestig('Afmelden op dit toestel?', 'Afmelden')) meldAf(() => db.auth.signOut({ scope: 'local' })); })]),
      iblok('', 'App', [itik('App vernieuwen', '', 'Versie ' + VERSIE.slice(0, 7), () => $('vernieuw').onclick()), beheerder ? itik('Beheerapp', 'Scholen, gebruikers en meldingen', '', '../beheer/') : null])),
      el('div', 'ivelden', iblok('', 'Je gegevens', [itik('Kopie bewaren', 'Alles in één bestand', '', exporteer), itik('Verwijderde items', 'Eigen items herstellen', n ? String(n) : 'Geen', () => instelOpen('verwijderd')), Object.assign(itik('Privacyverklaring', 'Wat Gradus bewaart en waarom', '', '../privacy.html'), { target: '_blank' })]), iblok('', '', [itik('Account verwijderen', 'Alle gegevens worden definitief gewist', '', weg, 'rood')])))];
  },
  verwijderd() {
    const l = weggegooid(), soort = { agenda: 'Agenda', punt: 'Punt', bericht: 'Bericht', bestand: 'Bestand', vak: 'Vak' };
    return [l.length ? el('div', 'ilijst iblok', ...l.slice(0, 60).map(r => { const w = waarde(r); return irij(w.titel || w.onderwerp || w.naam || w.vak || 'Item', [soort[r.soort], w.vak && w.naam !== w.vak ? kortVak(w.vak) : '', kort(w.van || w.datum || r.bijgewerkt)].filter(Boolean).join(', '), iknop('Herstellen', () => doe(async () => { await herstel(r); toast('Hersteld.'); }))); })) : ileeg('Niets verwijderd', 'Items die je zelf toevoegde en verwijderde, kan je hier herstellen.')];
  },
};
// Een examenperiode toevoegen of aanpassen.
function periodeVenster(p) {
  let naam = p?.naam || 'Examens', van = uitDag(p?.van) || uitDag(dagNa(0)), tot = uitDag(p?.tot) || uitDag(dagNa(10)), mee = !p?.uit; const d = $('venster');
  const zet = nieuw => doe(async () => { const rest = (inst.examen?.periodes || []).filter(x => x.sleutel !== (p?.sleutel ?? nieuw?.sleutel)); await bewaarExamen({ periodes: nieuw ? [...rest, nieuw] : rest }); delete d.dataset.vuil; d.close(); });
  const N = nfVeld('Naam', nfTekst(naam, { maxLength: 60 }, w => { naam = w; })), T = datumRij('Laatste dag', '', tot, x => { tot = x; T.nfGoed?.(); }), V = datumRij('Eerste dag', '', van, x => { van = x; if (tot < van) { tot = van; T.zet(tot); } });
  vormVenster({ kleur: '#8FD3FF', titel: p ? 'Examenperiode' : 'Nieuwe periode', sub: p?.beheer ? 'Ingesteld door je school' : p?.auto ? 'Uit Smartschool' : 'Zelf toegevoegd', inhoud: [N, el('div', 'ilijst', V, T), nfSchakel('Gebruik deze periode', 'Schakel uit als je geen examens hebt', mee, v => { mee = v; })],
    verwijder: p && !p.auto ? () => zet(null) : null, opslaan: () => !nfKlopt([N, () => naam.trim() ? '' : 'Geef een naam.'], [T, () => tot < van ? 'De laatste dag ligt voor de eerste.' : '']) ? false : zet({ sleutel: p?.sleutel || 'eigen-' + crypto.randomUUID(), naam: naam.trim(), van: dagSleutel(van), tot: dagSleutel(tot), uit: !mee, auto: !!p?.auto, beheer: !!p?.beheer }) });
}

// De verdeling tussen dagelijks werk en proefwerken: slepen volgt je vinger vloeiend, het getal gaat per 5 en bij loslaten schuift de grens op zijn plaats.
function verdeelBalk(begin_, bij, klaar) {
  const dw = el('div', 'bdw', el('b', ''), el('span', '', 'Dagelijks werk')), pw = el('div', 'bpw', el('b', ''), el('span', '', 'Proefwerken')), r = el('input', ''); Object.assign(r, { type: 'range', min: 0, max: 100, step: 5, value: begin_ }); r.setAttribute('aria-label', 'Aandeel dagelijks werk');
  const vlak = el('div', 'bvlak', el('i', 'bl'), el('i', 'br'), el('i', 'bgreep')), balk = el('div', 'bbalk', el('div', 'bnamen', dw, pw), el('div', 'bspoor', vlak, r)), plek = x => { vlak.style.setProperty('--a', x); vlak.classList.toggle('nul_', x < 1); vlak.classList.toggle('vol_', x > 99); }, tekst_ = () => { dw.firstChild.textContent = +r.value + '%'; pw.firstChild.textContent = 100 - r.value + '%'; }, toon = () => { tekst_(); plek(+r.value); };
  const spoor = balk.lastChild; spoor.onpointerdown = e => {
    if (e.button) return; e.preventDefault(); spoor.setPointerCapture(e.pointerId); const k = spoor.getBoundingClientRect(), op = k.left + k.width * r.value / 100, mis = Math.abs(e.clientX - op) < 26 ? e.clientX - op : 0, was = r.value;
    const beweeg = ev => { const x = Math.max(0, Math.min(100, (ev.clientX - mis - k.left) / k.width * 100)); plek(x); const v = String(Math.round(x / 5) * 5); if (v !== r.value) { r.value = v; tekst_(); bij(+v); } };
    if (mis || Math.abs(e.clientX - op) < 26) vlak.classList.add('sleept'); else { beweeg(e); setTimeout(() => spoor.hasPointerCapture(e.pointerId) && vlak.classList.add('sleept'), 220); }
    const los = () => { spoor.onpointermove = spoor.onpointerup = spoor.onpointercancel = null; vlak.classList.remove('sleept'); toon(); if (r.value !== was) klaar?.(+r.value); }; spoor.onpointermove = beweeg; spoor.onpointerup = spoor.onpointercancel = los;
  };
  r.oninput = () => { toon(); bij(+r.value); }; r.onchange = () => klaar?.(+r.value); toon(); return { balk, zet: v => { r.value = v; toon(); bij(+v); klaar?.(+v); } };
}
function themaKaartjes(nu, kies) {
  const vak = el('div', 'uthemas'); vak.append(...[['', 'Automatisch'], ['licht', 'Licht'], ['donker', 'Donker']].map(([w, naam]) => { const b = knop('uthema t-' + (w || 'auto'), () => { if (nu() === w) return; kies(w); for (const x of vak.children) x.setAttribute('aria-pressed', x === b); }, el('span', 'uscherm', el('i', ''), el('i', ''), el('i', ''), el('i', '')), el('b', '', naam)); b.setAttribute('aria-pressed', nu() === w); return b; })); return vak;
}
