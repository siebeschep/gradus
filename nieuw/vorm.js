// Vorm: kleur en icoon per vak, de vier plekken van het menu en de gekleurde kop.
// Wordt vóór app.js geladen: hier staan enkel functies, die pas later lopen.

// ---------- vakken: één kleur en één teken, overal hetzelfde ----------
const TEKEN = {
  wolk: 'M8 6.500A5.800 5.800 0 0118 9.500a4.300 4.300 0 012.300 6.800M16 18.500H7a4.300 4.300 0 01-1-8.500M4 4l16 16',
  blad: 'M5 19C3 9 10 4 20 4c0 11-6 17-15 15M5 20l8-9', wereld: 'M12 3.5a8.5 8.5 0 100 17 8.5 8.5 0 000-17M3.5 12h17M12 3.500c4.500 5 4.500 12 0 17M12 3.500c-4.500 5-4.500 12 0 17', geo: 'M4 20V4l16 16zM8 16v-3.500l3.500 3.500z',
  kompas: 'M12 3.500a8.500 8.500 0 100 17 8.500 8.500 0 000-17M15.500 8.500l-2 5-5 2 2-5z', tempel: 'M4 9l8-5 8 5zM6.500 9.500V17M12 9.500V17M17.500 9.500V17M4 20h16', magneet: 'M5 4h4.500v8a2.500 2.500 0 005 0V4H19v8a7 7 0 01-14 0zM5 8h4.500M14.500 8H19',
  kolf: 'M9 3.500h6M10 3.500V10l-5.500 9a1 1 0 001 1.500h13a1 1 0 001-1.500L14 10V3.500M7.500 15h9', halter: 'M3.500 10v4M6.500 7v10M17.500 7v10M20.500 10v4M6.500 12h11', boek: 'M12 6c-2-1.500-5-2-8-1.500V18c3-.5 6 0 8 1.500 2-1.500 5-2 8-1.500V4.500c-3-.5-6 0-8 1.500zM12 6v13.500', potlood: 'M4 20l4-1L19.500 7.500l-3-3L5 16zM14 7l3 3',
  dna: 'M7 3c0 9 10 9 10 18M17 3c0 9-10 9-10 18M8 6.500h8M8 17.500h8', code: 'M8.500 7L4 12l4.500 5M15.500 7L20 12l-4.500 5', noot: 'M9 18V6l10-2v11M9 18a2.500 2.500 0 11-5 0 2.500 2.500 0 015 0M19 15a2.500 2.500 0 11-5 0 2.500 2.500 0 015 0', palet: 'M12 3.500a8.500 8.500 0 000 17c1.500 0 2-1 1.500-2.200-.6-1.500.3-2.800 2-2.800h2a3 3 0 003-3c0-5-3.800-9-8.500-9M8 11h.1M11 7.500h.1M15.500 8.500h.1', munt: 'M12 3.500a8.500 8.500 0 100 17 8.500 8.500 0 000-17M14.500 9c-2-2-5.500-1-5.500 3s3.500 5 5.500 3M7.500 11H12M7.500 13.200H12',
  tas: 'M6 9.500a6 6 0 0112 0V20H6zM9.500 9.500h5M9 15h6v5', klok: 'M12 5a8 8 0 100 16 8 8 0 000-16M12 9v4.500l3 2M10 2.500h4', zon: 'M12 3v2M12 19v2M3 12h2M19 12h2M5.600 5.600L7 7M17 17l1.400 1.400M5.600 18.400L7 17M17 7l1.400-1.400M12 8a4 4 0 100 8 4 4 0 000-8',
  kalender: 'M4 6h16v14H4zM4 10.500h16M8 3.500V7M16 3.500V7', praat: 'M4 5h16v11H11l-5 4v-4H4z', punt: 'M5 19v-7M12 19V5M19 19v-5', vuur: 'M12 3c1 4 5 5.500 5 10a5 5 0 01-10 0c0-2 1-3 2-4 .3 1.500 1 2 1.500 2 .5-3-.5-5 1.500-8', alarm: 'M12 4l9 16H3zM12 10v4.500M12 17.200h.1', vlag: 'M6 21V4h11l-2.500 4L17 12H6',
  beker: 'M8 4h8v6a4 4 0 01-8 0zM8 5.500H4.500V7A3.500 3.500 0 008 10.500M16 5.500h3.500V7a3.500 3.500 0 01-3.500 3.500M12 14v5M8 20h8', vink: 'M5 12.500l4.500 4.500L19 7.500', pijl: 'M9.500 5l7 7-7 7', plus: 'M12 5v14M5 12h14', persoon: 'M12 4a4 4 0 100 8 4 4 0 000-8M4 21c1-6 15-6 16 0', bestand: 'M4 6h6l2 2.500h8V19H4z', bericht: 'M4 6h16v12H4zM4 7l8 6 8-6', groep: 'M9 5a3 3 0 100 6 3 3 0 000-6M3.500 19c.5-5 10.500-5 11 0M16 6a3 3 0 010 5.500M17 14c2.500.5 3.500 2 3.800 4.500'
};
// De volgorde telt: deelvakken (biologie, chemie, fysica) gaan voor op "BTCSW".
const VAKSTIJL = [[/accent/i, '#ADE4F7', 'potlood'], [/stemwet|biotechno/i, '#5FE0A4', 'dna'], [/geschied/i, '#FF9500', 'tempel'], [/godsd|zedenleer|levensbesch/i, '#D03009', 'boek'], [/biolog/i, '#2B8315', 'blad'], [/fysica/i, '#C81E98', 'magneet'], [/chemie/i, '#00AEDB', 'kolf'], [/wiskunde/i, '#2264DC', 'geo'], [/nederlands/i, '#7440E0', 'Ne'], [/engels/i, '#E00000', 'En'], [/aardr/i, '#6E6E22', 'wereld'], [/kompas/i, '#D6006F', 'kompas'], [/lichamelijk|^lo\b|sport/i, '#A65C08', 'halter'], [/frans/i, 'var(--frans)', 'Fr'], [/duits/i, '#8A5A0B', 'De'], [/spaans/i, '#B4530A', 'Sp'], [/latijn/i, '#7A3E9D', 'La'], [/grieks/i, '#1F6FB2', 'Gr'],
  [/informat|program|\bict\b/i, '#00798F', 'code'], [/muz(iek|ische)/i, '#B0327A', 'noot'], [/plastisch|beeld|esthet|kunst/i, '#C2440C', 'palet'], [/econom|boekhoud/i, '#1E7F5C', 'munt'],
  [/btcsw/i, '#0B7A56', 'dna']]; // als laatste: "Nederlands 5BTCSW1" is Nederlands
const RESTKLEUR = ['#2264DC', '#D6006F', '#2B8315', '#C2440C', '#7440E0', '#00798F', '#8A6A00', '#B0327A'];
const INKT = '#16181D';
// Eigen keuze van de leerling (Kleuren en iconen) gaat voor.
function vakBasis(naam) {
  const n = String(naam || ''), s = VAKSTIJL.find(([r]) => r.test(n));
  const letters = n.replace(/[^\p{L}\p{N} ]/gu, '').trim();
  return { kleur: s?.[1] || RESTKLEUR[[...(n || '?')].reduce((a, c) => a + c.charCodeAt(0), 0) % RESTKLEUR.length], teken: s?.[2] || (letters.slice(0, 1).toUpperCase() + letters.slice(1, 2).toLowerCase()) || '?' };
}
const vakStijl = naam => { const e = inst?.vakstijl?.[vakSleutel(String(naam || ''))], b = vakBasis(naam); return e ? { kleur: e.k ? (e.k === '#1B1D24' ? 'var(--frans)' : e.k) : b.kleur, teken: e.i || b.teken } : b; }; // zwart draait om in het donker
const helder = k => { const [r, g, b] = [1, 3, 5].map(i => { const x = parseInt(k.slice(i, i + 2), 16) / 255; return x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
// Wit zolang dat goed leesbaar is, anders inkt.
const tekstOp = k => k.startsWith('var') ? 'var(--frans-op)' : 1.05 / (helder(k) + .05) >= 4.5 ? '#FFFFFF' : INKT;
// Zet de kleur van een vak op een element: --vk is het vlak, --op de tekst erop, --vd de kleur als ze zelf op wit staat.
function vakKleur(node, naam) {
  const k = naam ? vakStijl(naam).kleur : '#555A66', op = tekstOp(k);
  node.style.setProperty('--vk', k); node.style.setProperty('--op', op); node.style.setProperty('--vd', k.startsWith('var') ? INKT : op === INKT ? `color-mix(in srgb,${k} 45%,${INKT})` : k);
  return node;
}
const teken_ = d => ikoon(TEKEN[d] || d);
// Vierkantje met het teken van het vak. om = gekleurd vlak, anders wit met een gekleurd teken.
function vakTegel(naam, om = true, klas = '') {
  const t = vakStijl(naam).teken, n = el('span', 'vt' + (om ? ' om' : '') + (klas ? ' ' + klas : ''), TEKEN[t] ? teken_(t) : null); if (!TEKEN[t]) n.dataset.l = t; // letters zijn een tekening, net als een icoon
  n.setAttribute('aria-hidden', 'true'); return vakKleur(n, naam);
}
const icoonTegel = (d, klas = '') => { const n = el('span', 'vt grijs ' + klas, teken_(d)); n.setAttribute('aria-hidden', 'true'); return n; };

// ---------- vier plekken ----------
const PLEKKEN = { vandaag: { naam: 'Vandaag', ic: 'huis', in: ['vandaag', 'examens', 'focus'] }, agenda: { naam: 'Agenda', ic: 'dag', in: ['agenda'] }, vakken: { naam: 'Punten', ic: 'hoed', in: ['punten', 'bestanden'] }, samen: { naam: 'Berichten', ic: 'ballon', in: ['groepen', 'berichten'] } };
const plekVan = s => Object.keys(PLEKKEN).find(p => PLEKKEN[p].in.includes(s)) || 'profiel';
const laatstIn = {}; // per plek het deel waar je het laatst was
const deelVan = p => { const l = PLEKKEN[p].in.filter(zichtbaar).filter(s => p !== 'vandaag' || s === 'vandaag'); return l.includes(laatstIn[p]) ? laatstIn[p] : l[0]; };
const plekken = () => Object.keys(PLEKKEN).filter(p => deelVan(p));
const DEELNAAM = {}, DEELICOON = {};
const ongelezenBerichten = () => geladen && !BEKIJK && zichtbaar('berichten') ? lijst('bericht').filter(b => b.ongelezen) : [];

// De vier tekens van het menu: lijnen met een lichte vulling (klasse d), die wit wordt waar je bent. Dezelfde staan in bron.html.
const MENUTEKEN = {
  huis: [['M4 11.300l6.600-6a2.100 2.100 0 012.800 0l6.600 6v6.400a2.800 2.800 0 01-2.800 2.800H6.800A2.800 2.800 0 014 17.700z', 'd'], ['M9.500 20.300v-3.600a2.500 2.500 0 015 0v3.600']],
  dag: [['M8 5h8a4.500 4.500 0 014.500 4.500V16a4.500 4.500 0 01-4.500 4.500H8A4.500 4.500 0 013.500 16V9.500A4.500 4.500 0 018 5z', 'd'], ['M8 3v4M16 3v4M3.500 10.300h17'], ['M15.700 15.400h.01', 'stip']],
  hoed: [['M6.400 11v5.200c0 1.500 2.500 2.800 5.600 2.800s5.600-1.300 5.600-2.800V11z', 'd'], ['M12 4.800L2.600 9.500 12 14.200l9.400-4.700z', 'd'], ['M21.400 9.500v5.200']],
  ballon: [['M12 4c-4.700 0-8.500 3.200-8.500 7.200 0 2.300 1.200 4.300 3.200 5.600L6.200 20.300l3.900-2.100c.600.100 1.200.200 1.900.200 4.700 0 8.500-3.200 8.500-7.200S16.700 4 12 4z', 'd'], ['M8.600 11.200h.01M12 11.200h.01M15.400 11.200h.01']] };
function menuTeken(n) { const svg = ikoon(''); svg.replaceChildren(...MENUTEKEN[n].map(([d, klas]) => { const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', d); if (klas) p.setAttribute('class', klas); return p; })); return svg; }
// De knoppen blijven staan en de balk blijft even breed: je plek is altijd zo breed als de langste naam. Alles staat meteen juist en schuift daarna
// enkel met transform van de oude naar de nieuwe plaats. Dat doet de gsm zelf, dus het hapert niet terwijl het scherm nog tekent.
const MENUGLIJ = { duration: GEWOON, easing: 'cubic-bezier(.22,1,.36,1)', id: 'menu' };
let menuMaat = '';
function menuBreed(nav) {
  const sleutel = [innerWidth, document.fonts?.status, nav.dataset.rij].join(); if (!smal() || !nav.offsetWidth || menuMaat === sleutel) return; menuMaat = sleutel; nav.style.removeProperty('--naam');
  const l = [...nav.querySelectorAll(':scope > button>span:not(.teller)')], w = Math.ceil(Math.max(0, ...l.map(n => n.scrollWidth))); if (w) nav.style.setProperty('--naam', w + 'px');
}
addEventListener('resize', () => menuBreed($('menu'))); document.fonts?.ready.then(() => { const n = $('menu'); if (n.dataset.rij) { menuBreed(n); balken(); } });
function menuNaar(nav, hier) {
  const l = [...nav.querySelectorAll(':scope > button')], was = l.find(k => k.hasAttribute('aria-current')), nu = l.find(k => k.dataset.plek === hier); if (was === nu) return;
  const glij = smal() && !rustig() && was && nu, maat = () => l.map(k => k.querySelector('svg').getBoundingClientRect().left), voor = glij && maat();
  l.forEach(k => k.getAnimations().forEach(a => a.id === 'menu' && a.cancel()));
  was?.removeAttribute('aria-current'); nu?.setAttribute('aria-current', 'page'); if (!glij) return;
  const na = maat(); l.forEach((k, i) => { const d = voor[i] - na[i]; if (Math.abs(d) >= .5) k.animate([{ transform: `translateX(${d}px)` }, { transform: 'none' }], MENUGLIJ); });
}
function menu() {
  const nav = $('menu'), hier = plekVan(scherm), nieuw = nieuwSamen();
  if (PLEKKEN[hier]) laatstIn[hier] = scherm === 'examens' || scherm === 'focus' ? 'vandaag' : scherm;
  const rij = plekken(), sleutel = rij.join();
  if (nav.dataset.rij !== sleutel) { nav.dataset.rij = sleutel; nav.querySelectorAll(':scope > button').forEach(x => x.remove());
  nav.append(...rij.map(p => {
    const k = knop('', () => { if (naIngedrukt()) return; if (p === 'vakken') weergave = 'overzicht'; gaNaar(p === 'vakken' && plekVan(scherm) === p && zichtbaar('punten') ? 'punten' : deelVan(p)); }, menuTeken(PLEKKEN[p].ic), el('span', '', PLEKKEN[p].naam));
    k.dataset.plek = p; metMenu(k, () => navSnel(deelVan(p))); if (p === hier) k.setAttribute('aria-current', 'page');
    return k;
  })); }
  for (const k of nav.querySelectorAll(':scope > button')) { const p = k.dataset.plek, n = p === 'samen' && nieuw ? nieuw > 9 ? '9+' : String(nieuw) : ''; k.dataset.scherm = deelVan(p);
    if ((k.querySelector('.teller')?.textContent || '') !== n) { k.querySelector('.teller')?.remove(); if (n) k.append(el('i', 'teller', n)); }
    k.setAttribute('aria-label', PLEKKEN[p].naam + (n ? `, ${n} nieuw` : '')); }
  menuBreed(nav); menuNaar(nav, hier);
  const wie = $('wieknop'), naam = (inst.naam || gebruiker?.email || '?').trim(), koppel_ = gekoppeld === false && !isHoger();
  $('avatar').dataset.l = naam[0].toUpperCase(); $('avatar').replaceChildren(koppel_ ? el('i', '', '!') : ''); $('avatar').setAttribute('aria-label', koppel_ ? 'Profiel, koppel de extensie' : 'Profiel'); $('avatar').hidden = !!BEKIJK;
  wie.hidden = !!BEKIJK; const letter = el('span', 'wie'); letter.dataset.l = naam[0].toUpperCase(); wie.replaceChildren(letter, el('span', 'groei', inst.naam?.split(' ')[0] || 'Profiel'), koppel_ ? el('i', 'teller', '!') : '');
  wie.toggleAttribute('aria-current', scherm === 'profiel'); wie.onclick = () => gaNaar('profiel'); zegNaam(wie, inst.naam ? 'profiel' : '', koppel_ && 'koppel de extensie');
  $('voegtoe').hidden = !!BEKIJK || !geladen || !plusKeuzes().length;
  zijbalk(hier); balken(); if (!$('zijklap').onclick) { zijKlap(); $('zijklap').onclick = () => { sluitPop(); vloeiend(() => { zijKlap(true); teken(); }); }; }
}
// De vrije ruimte in de zijbalk op de laptop: opties van de plek waar je bent.
function zijbalk(hier) {
  const z = $('zij'), delen = PLEKKEN[hier]?.in.filter(s => DEELNAAM[s] && zichtbaar(s)) || [], uit = [];
  const groep = (naam, ...l) => el('section', '', naam ? el('h2', '', naam) : null, ...l);
  if (delen.length > 1) uit.push(groep('Bekijken', ...delen.map(s => { const k = knop('zijkeus', () => gaNaar(s), teken_(DEELICOON[s]), DEELNAAM[s]); if (s === scherm) k.setAttribute('aria-current', 'page'); return k; })));
  if (geladen) uit.push(...(SCHERMEN[scherm]?.zij?.() || []).map(([naam, ...l]) => groep(naam, ...l)));
  // Wat je aan- en uitzet of sorteert zegt niets zonder naam: in de smalle balk zit dat achter één knop.
  const keuzes = uit.filter(s => s.querySelector('.zijvink') || s.querySelector('h2')?.textContent === 'Volgorde'); keuzes.forEach(s => s.classList.add('zijkeuzes'));
  if (keuzes.length) { const namen = keuzes.map(s => s.querySelector('h2')?.textContent).filter(Boolean), k = knop('zijmeer', () => pop?.van === k ? sluitPop() : zijPaneel(k), ikoon('M4 7h10M18 7h2M4 17h2M10 17h10M16 4.500v5M8 14.500v5')); k.setAttribute('aria-label', namen.map((n, i) => i ? n.toLowerCase() : n).join(' en ') || 'Keuzes'); k.setAttribute('aria-haspopup', 'dialog'); k.setAttribute('aria-expanded', 'false'); uit.push(k); }
  const open_ = pop?.n.classList.contains('zijpop'), nr = open_ ? [...pop.n.querySelectorAll('button')].indexOf(document.activeElement) : -1;
  z.replaceChildren(...uit); z.hidden = !uit.length;
  if (open_) { const k = z.querySelector('.zijmeer'); if (k && balkSmal()) { zijPaneel(k); pop.n.querySelectorAll('button')[nr]?.focus({ preventScroll: true }); } else sluitPop(); }
}
// 16: van 1000 tot 1239 px is de zijbalk smal, met enkel iconen. Uitklappen brengt de volledige balk terug, en dat blijft zo op dit toestel.
const balkSmal = () => matchMedia('(min-width:62.5em) and (max-width:77.4375em)').matches && !smal() && !document.documentElement.classList.contains('zijopen');
function zijPaneel(k) {
  const l = [...document.querySelectorAll('#zij .zijkeuzes')].map(s => { const c = s.cloneNode(true), echt = s.querySelectorAll('button'); c.querySelectorAll('button').forEach((b, i) => { b.onclick = () => echt[i].click(); }); return c; });
  const n = openPop(el('div', 'zijpaneel', ...l), k.getBoundingClientRect(), { klas: 'zijpop', van: k }), r = k.getBoundingClientRect(); n.setAttribute('role', 'dialog'); n.setAttribute('aria-label', k.getAttribute('aria-label')); k.setAttribute('aria-expanded', 'true');
  n.style.left = document.querySelector('aside').getBoundingClientRect().right + 8 + 'px'; n.style.top = Math.max(16, Math.min(innerHeight - n.offsetHeight - 16, r.top - 16)) + 'px'; n.querySelector('button')?.focus({ preventScroll: true });
}
const ZIJBALK = 'gradus-zijbalk'; try { document.documentElement.classList.toggle('zijopen', localStorage.getItem(ZIJBALK) === 'open'); } catch (_) {}
function zijKlap(wissel) {
  const w = document.documentElement, k = $('zijklap'); if (wissel) { w.classList.toggle('zijopen'); try { localStorage.setItem(ZIJBALK, w.classList.contains('zijopen') ? 'open' : 'smal'); } catch (_) {} }
  const open_ = w.classList.contains('zijopen'); k.replaceChildren(ikoon('M4 5h16v14H4zM9.500 5v14' + (open_ ? 'M16.500 10l-2 2 2 2' : 'M14 10l2 2-2 2'))); k.setAttribute('aria-expanded', open_); k.setAttribute('aria-label', open_ ? 'Zijbalk inklappen' : 'Zijbalk uitklappen');
}
const zijVink = (naam, aan_, zet, klas = '') => { const k = knop('zijkeus zijvink ' + klas, () => zet(k.getAttribute('aria-checked') !== 'true'), el('i', '', teken_('vink')), naam); k.setAttribute('role', 'switch'); k.setAttribute('aria-checked', aan_); return k; };

// ---------- de kop: kleur van de plek, titel, en eronder wat er nu telt ----------
let kopPlek = null;
// De naam in het tabblad, en het eerste wat een schermlezer zegt. Een lopende timer gaat voor.
let paginaNu = 'Gradus';
function zetPagina(naam) { paginaNu = naam ? naam + ', Gradus' : 'Gradus'; if (!focusTitelAan) document.title = paginaNu; }
function paginaNaam(k) {
  if (scherm === 'punten' && !isHoger()) return vakIsOpen() ? k.titel : vakBeeldNu() === 'overzicht' ? 'Punten' : VAKBEELD[vakBeeldNu()][0];
  if (scherm === 'agenda' && ['lijst', 'planner'].includes(beeld())) return k.titel;
  if (scherm === 'profiel') return instelNu() ? k.titel || IPAG[instelNu()]?.[0] : 'Profiel';
  return plekVan(scherm) === 'samen' && k.terug ? k.titel : SCHERMEN[scherm].titel;
}
function tekenKop() {
  const s = SCHERMEN[scherm], k = geladen && s.kop ? s.kop() : {}, plek = plekVan(scherm);
  $('titel').textContent = k.titel || s.titel; $('kopsub').textContent = k.sub || ''; $('kopsub').hidden = !k.sub;
  $('kopsub').querySelector('.nupil')?.remove(); if (k.subknop) $('kopsub').append(k.subknop);
  document.querySelectorAll('.kopknoppen .kopextra').forEach(n => n.remove()); $('zoekknop').before(...(k.knoppen || []).filter(Boolean).map(n => { n.classList.add('kopextra'); return n; }));
  const delen = PLEKKEN[plek]?.in.filter(x => DEELNAAM[x] && zichtbaar(x)) || [], onder = [];
  if (delen.length > 1) { const seg = el('div', 'seg delen', ...delen.map(x => { const b = knop('', () => gaNaar(x), DEELNAAM[x]); b.setAttribute('aria-pressed', x === scherm); return b; })); onder.push(seg); }
  if (k.delen) onder.push(k.delen);
  if (k.onder) onder.push(k.onder);
  $('koponder').replaceChildren(...onder); $('koponder').hidden = !onder.length;
  const kop = $('kop'), sleutel = k.kleur || plek, kleur_ = kopVar(k.kleur || KOPKLEUR[plek]); kop.dataset.scherm = scherm;
  // Een vak open op gsm: de kop krijgt de kleur van het vak, met een knop terug.
  kop.classList.toggle('vakkop', !!k.terug); kop.classList.toggle('eenregel', !!k.eenregel); kop.classList.toggle('leeskop_', !!k.leeskop); document.querySelector('.koprij .kopterug')?.remove(); document.querySelectorAll('.koprij>:is(.kopgetal,.kopmeer,.ikoptegel)').forEach(n => n.remove());
  if (k.terug) { const t = ronderug(k.direct ? k.terug : () => terugStap(k.terug)); t.classList.add('kopterug'); document.querySelector('.koprij').prepend(t); if (k.rechts) document.querySelector('.koprij').append(k.rechts); }
  document.body.dataset.plek = plek; zetPagina(paginaNaam(k));
  if (kopPlek !== sleutel) {
    const eerst = kopPlek === null, was = $('kopwas'), oud = kopWas;
    for (const n of [kop, $('minititel')]) { if (k.kleur) { n.style.setProperty('--plek', kleur_); n.style.color = k.op; } else { n.style.removeProperty('--plek'); n.style.color = ''; } }
    if (!eerst && !rustig()) {
      // De nieuwe kleur vloeit open vanaf de plek die je aantikte. Kleuren mengen nooit.
      const r = kop.getBoundingClientRect(), t = laatsteTik && performance.now() - laatsteTik.t < 900 ? laatsteTik : { x: r.left + r.width / 2, y: r.bottom }, x = Math.max(0, Math.min(r.width, t.x - r.left)), y = Math.max(0, Math.min(r.height, t.y - r.top));
      kop.style.setProperty('--plekoud', oud); was.getAnimations().forEach(a => a.cancel());
      // Kleurt iOS de balk bij de klok, dan mengt het die in 6 beeldjes lineair naar de nieuwe kleur (gemeten in een opname op 60 beelden per seconde).
      // De kop doet exact hetzelfde, zodat er nergens een rand te zien is.
      const metKlok = smal() && document.documentElement.classList.contains('app-strook');
      (metKlok ? was.animate([{ opacity: .06 }, { opacity: 1 }], { duration: TIK, easing: 'linear' })
        : was.animate([{ clipPath: `circle(0px at ${x}px ${y}px)` }, { clipPath: `circle(${Math.hypot(r.width, r.height)}px at ${x}px ${y}px)` }], { duration: GEWOON, easing: 'cubic-bezier(.4,0,.2,1)' })).onfinish = () => kop.style.removeProperty('--plekoud');
    }
    kopPlek = sleutel; kopWas = kleur_;
  }
  balkKleur();
}
// De balk van het venster: op gsm de kleur van de kop, op laptop gewoon wit of zwart zoals het thema.
// 37: de vier kleuren van de onderdelen zijn in het donker 15% donkerder. Kleuren van vakken blijven altijd zoals je ze koos.
const KOPVAR = { '#FFC629': 'var(--kgeel)', '#8FD3FF': 'var(--kblauw)', '#5BE08A': 'var(--kgroen)', '#FF9E8A': 'var(--kkoraal)' }, kopVar = k => KOPVAR[k] || k;
const echteKleur = k => k.startsWith('var(--') ? getComputedStyle(document.documentElement).getPropertyValue(k.slice(4, -1)).trim() : k;
const kopEcht = () => echteKleur(kopWas); // een kop met een variabele wisselt mee met het thema
// Is de app zelf niet te zien (aanmelden, eerste instelling), dan is er geen gekleurde kop en neemt de balk de achtergrond over.
const zonderKop = () => document.getElementById('app').hidden || !document.getElementById('aanmelden').hidden;
// Ligt er een waas over de app (een blad van onderaan), dan ligt ze ook over de balk bij de klok.
function metWaas(k, vast) {
  const d = vast || [...document.querySelectorAll('dialog[open]:not(.rondleiding,.fotokijk,.focusvol),.ksblad:not(.weg_)')].filter(n => n.matches('.ksblad') || n.matches(':modal')).length; if (!d) return k;
  let c = kleurDelen(k); const [r, g, b, a = 1] = kleurDelen(getComputedStyle(document.documentElement).getPropertyValue('--waas')); if (c.length < 3) return k;
  for (let i = 0; i < d; i++) c = c.slice(0, 3).map((v, j) => v * (1 - a) + [r, g, b][j] * a); return `rgb(${c.map(Math.round).join(', ')})`;
}
new MutationObserver(() => { if (smal()) balkKleur(); }).observe(document.documentElement, { attributes: true, subtree: true, attributeFilter: ['open'] });
let nfRand = null; // op gsm neemt de balk bij de klok de kleur van het formulier over
// Welke kleur ligt er nu bovenaan? Van boven naar onder: een foto of document, het onderhoudsscherm, een venster met zijn waas, het plusmenu en dan de kop.
const kleurDelen = t => { t = String(t).trim(); if (t[0] === '#') { const h = t.length < 6 ? [...t.slice(1)].map(c => c + c).join('') : t.slice(1); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)); } return (t.match(/[\d.]+/g) || []).map(Number); };
function bovenKleur() {
  const grond = getComputedStyle(document.documentElement).getPropertyValue('--grond').trim(), z = zonderKop(); const kijk = document.querySelector('dialog.fotokijk[open]:not(.dicht_,.sluit_)'); if (kijk) return smal() ? kijk.matches('.dockijk') ? '#16191F' : '#0B0C10' : grond;
  if (z && typeof pod !== 'undefined' && (smal() || pod.vorm !== 'stap')) return metWaas(pod.balk || podGrond()); if (!smal() || z) return grond;
  if (nfRand && echteKleur(nfRand)) return [...document.querySelectorAll('dialog.bevestig[open],.ksblad:not(.weg_)')].length ? metWaas(echteKleur(nfRand), 1) : echteKleur(nfRand);
  if (!$('onderhoud').hidden) return metWaas(grond); let k = VOORBEELD ? '#16181D' : kopEcht(); if ($('snelplus')?.classList.contains('open')) { const a = kleurDelen(grond); k = `rgb(${kleurDelen(k).slice(0, 3).map((v, i) => Math.round(v * .05 + a[i] * .95)).join(', ')})`; }
  return metWaas(k);
}
function balkKleur() { const k = bovenKleur(); document.querySelectorAll('meta[name=theme-color]').forEach(m => { if (m.content !== k) m.content = k; }); randKleur(k); }
new MutationObserver(balkKleur).observe(document.documentElement, { attributes: true, attributeFilter: ['data-thema'] });
for (const [id, wat] of [['app', 'hidden'], ['aanmelden', 'hidden']]) new MutationObserver(balkKleur).observe(document.getElementById(id), { attributes: true, attributeFilter: [wat] });
for (const q of ['(prefers-color-scheme:dark)', SMAL_]) matchMedia(q).addEventListener('change', balkKleur);
// De strook waar iOS de kleur van de statusbalk van overneemt. iOS onthoudt de kleur van een element, dus bij een andere kleur komt er een nieuw.
// Ze staat los van #app en boven het aanmeldscherm: anders is ze daar verborgen en neemt iOS de donkere achtergrond.
// Meteen, niet na de animatie van de kop: iOS mengt zelf nog een tiende seconde.
// iOS kijkt enkel naar wat vooraan ligt. Ligt er een venster of lijst open, dan komt het strookje daar nog voor (popover), anders mist iOS de kleur.
// Een wissel tijdens een animatie of net na het openen gaat soms verloren: daarom komt er even later nog één keer een vers strookje.
let randWas = '', randLaag = null, randTijd = 0;
function randKleur(kleur, nog) {
  // Achter een schermvullend venster ziet iOS het strookje niet. Dan hangt het in dat venster zelf.
  const lagen = smal() ? [...document.querySelectorAll('dialog[open],.ksblad:not(.weg_)')].filter(n => !n.matches('.focusvol') && (n.matches('.ksblad') || n.matches(':modal'))) : [], laag = lagen.at(-1) || null;
  const thuis = !laag && typeof focusLaag !== 'undefined' && focusLaag || document.body, oud = $('bovenrand'); if (!nog && kleur === randWas && oud.parentNode === thuis && laag === randLaag) return;
  const voor = laag || !nog && randLaag && thuis === document.body; randWas = kleur; randLaag = laag; const n = oud.cloneNode(false); n.removeAttribute('popover'); n.style.backgroundColor = kleur; oud.remove(); thuis === document.body ? thuis.prepend(n) : thuis.querySelector('.finhoud').before(n);
  if (voor && n.showPopover) { n.popover = 'manual'; n.showPopover(); }
  clearTimeout(randTijd); if (!nog && smal()) randTijd = setTimeout(() => { if (!document.hidden) randKleur(bovenKleur(), true); }, 450);
}
for (const w of ['visibilitychange', 'pageshow']) addEventListener(w, () => { if (!document.hidden && smal()) { randWas = ''; balkKleur(); } }, true);
let kopWas = 'var(--kgeel)';
// 38: een leeg scherm toont de blokken die er straks staan. Enkel versiering: een schermlezer slaat ze over.
const LEEGTEL = { vakken: 3, agenda: 5, samen: 2 }, leegTekening = soort => { const n = el('div', 'tekening t_' + soort, ...Array.from({ length: LEEGTEL[soort] }, () => el('i'))); n.setAttribute('aria-hidden', 'true'); return n; };
const KOPKLEUR = { vandaag: 'var(--kgeel)', agenda: 'var(--kblauw)', vakken: 'var(--kgroen)', samen: 'var(--kkoraal)', profiel: 'var(--pkop)' };
let laatsteTik = null;
document.addEventListener('pointerdown', e => { laatsteTik = { x: e.clientX, y: e.clientY, t: performance.now() }; }, true);
// De allereerste keer op een scherm krijgt een rustigere, langere opbouw.
function eersteKeer(wat) {
  const s = 'gradus-gezien-' + wat; try { if (localStorage.getItem(s)) return false; localStorage.setItem(s, '1'); return true; } catch (_) { return false; }
}
const CHEVRON = 'M15 5l-7 7 7 7';
// Een stuk dat open- en dichtklapt, en een kaart met uitleg. Ze staan hier omdat Vandaag ze meteen nodig heeft.
function nfKlap(open, ...n) { const v = el('div', 'nfklap' + (open ? ' open' : ''), el('div', '', ...n)); v.firstChild.inert = !open; v.zet = o => { v.classList.toggle('open', o); v.firstChild.inert = !o; }; return v; }
const ileeg = (titel, sub, ...n) => el('div', 'ikaart', el('div', 'groei', el('b', '', titel), sub ? el('span', '', sub) : null), ...n);
function ronderug(actie) { const b = knop('terugrond', actie, ikoon(CHEVRON)); b.setAttribute('aria-label', 'Terug'); return b; }
