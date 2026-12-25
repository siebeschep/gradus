// Agenda: week, maand, lijst en studieplanner op de laptop; dag, maand en lijst op de gsm.
// Wordt vóór app.js geladen: hier staan enkel functies, die pas later lopen.

// ---------- stand ----------
let agBeeld = null; // week (op gsm: dag), maand, lijst of planner
let maandNr = 0, dagNr = null, schuif = 0, lesOpen = null, paneelOpen = null;
const beeld = () => { agBeeld ||= bewaard('gradus-agenda')?.beeld || 'week'; return smal() && agBeeld === 'planner' ? 'lijst' : agBeeld; };
function zetBeeld(b) { if (beeld() === b) return; agBeeld = b; schuif = 0; paneelOpen = lesOpen = null; kiesAan = null; zetBewaard('gradus-agenda', { beeld: b }); teken(); naarHoogte(0); }
const toont = () => ({ les: true, toets: true, taak: true, afspraak: true, klaar: false, sorteer: 'datum', vak: '', ...bewaard('gradus-tonen') });
const zetToont = w => { zetBewaard('gradus-tonen', { ...toont(), ...w }); teken(); };
const maandagVan = d => { const x = dag0(d); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; };
const weekStart = () => { const x = maandagVan(new Date()); x.setDate(x.getDate() + week * 7); return x; };
const maandStart = () => { const x = new Date(); return new Date(x.getFullYear(), x.getMonth() + maandNr, 1); };
const plusDagen = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
// Ga naar een dag: week en dag goed zetten.
function naarDag(d) { const van = dagKeuze(); week = Math.round((maandagVan(d) - maandagVan(new Date())) / 6048e5); dagNr = (new Date(d).getDay() + 6) % 7; schuif = Math.sign(dag0(d) - van); lesOpen = null; }
function dagKeuze() {
  if (dagNr === null) {
    dagNr = week === 0 ? (new Date().getDay() + 6) % 7 : 0;
    // In het weekend meteen de maandag die komt.
    if (week === 0 && dagNr > 4 && !dagInhoud(dag0(new Date())).alles.length) { week = 1; dagNr = 0; }
  }
  return plusDagen(weekStart(), dagNr);
}
const isExamenNu = e => alsExamen(e, aan('examens') ? examenPeriodes() : []);
const isToets = t => t.soort === 'taak' ? soortTaak(t) === 'Toets' : isExamenNu(t);
const telTekst = (n, een, meer) => n === 1 ? `1 ${een}` : `${n} ${meer}`;
// "3 toetsen en 1 taak"
function telItems(l) {
  const x = new Set(l.filter(e => e.soort !== 'taak' && isToets(e)).map(e => e.vak || e.id)).size, t = l.filter(e => e.soort === 'taak' && isToets(e)).length, k = l.filter(e => e.soort === 'taak' && !isToets(e)).length;
  return [x && telTekst(x, 'examen', 'examens'), t && telTekst(t, 'toets', 'toetsen'), k && telTekst(k, 'taak', 'taken')].filter(Boolean).join(', ').replace(/, ([^,]*)$/, ' en $1');
}

// ---------- wat staat er op een dag ----------
// blokken = met een uur (lessen, examens, afspraken, leerblokken); los = de rest van die dag.
function dagInhoud(d) {
  const items = zichtbareAgenda().filter(e => opDag(e, d) && !(isVrijItem(e) && (e.heleDag || !metDuur(e)))), ruw = dagBlokken(items), blokken = voegSamen(ruw), in_ = new Set(blokken.flatMap(b => [...b.alle, ...b.taken]));
  const leer = leerBlokken().filter(l => +dag0(l.van) === +dag0(d)).map(l => { const van = minuten(l.van); return { van, tot: van + l.min, leer: l, les: { id: l.id, vak: l.taak.vak, naam: titelTaak(l.taak) }, alle: [], taken: [] }; });
  const los = items.filter(e => !in_.has(e));
  return { d, vrij: vrijOp(d), blokken: [...blokken, ...leer].sort((a, b) => a.van - b.van), los, alles: items, taken: items.filter(e => e.soort === 'taak') };
}
const soortBlok = b => b.leer ? 'leer' : b.examen ? 'examen' : b.afspraak || b.les.soort === 'andere' ? 'afspraak' : 'les';
const blokNaam = b => b.leer ? 'Leren voor ' + (vakKaal(b.les.vak) || b.les.naam) : naamBlok(b);
const openBlok = b => () => b.leer ? leerMenu(b.leer) : soortBlok(b) === 'les' ? detailLes(b) : detailItem(b.les);
// Het merkje op een tegel: het belangrijkste eerst.
function merkVan(b) {
  if (b.examen) return 'Examen';
  const t = toont(), l = b.taken.filter(x => soortTaak(x) === 'Toets' ? t.toets : t.taak); if (!l.length) return '';
  const orde = ['Toets', 'Taak', 'To-do', 'Meebrengen'], een = l.slice().sort((x, y) => x.klaar - y.klaar || orde.indexOf(soortTaak(x)) - orde.indexOf(soortTaak(y)))[0], s = soortTaak(een);
  return (s === 'Meebrengen' && titelTaak(een).length <= 9 ? titelTaak(een) : s === 'Meebrengen' ? 'Mee' : s) + (l.length > 1 ? ` +${l.length - 1}` : '');
}

// ---------- kop ----------
const kopPijl = (kant, naam, actie) => { const k = knop('rondknop', actie, ikoon(kant < 0 ? 'M14.5 5l-7 7 7 7' : TEKEN.pijl)); k.setAttribute('aria-label', naam); k.dataset.tip = naam; k.dataset.blijf = 'pijl' + kant; return k; };
function stapWeek(n) { week += n; schuif = n; paneelOpen = lesOpen = null; teken(); }
function stapMaand(n) { maandNr += n; schuif = n; teken(); }
function stapDag(n) {
  const dagen = dagenVan(weekStart()).map(x => x.i); dagKeuze(); const j = dagen.indexOf(dagNr) + n; lesOpen = null;
  if (j >= 0 && j < dagen.length) dagNr = dagen[j]; else { week += n; const nieuw_ = dagenVan(weekStart()).map(x => x.i); dagNr = n > 0 ? nieuw_[0] : nieuw_.at(-1); }
  schuif = n; teken();
}
function naarNu() { schuif = -Math.sign(beeld() === 'maand' ? maandNr : week); week = 0; dagNr = null; maandNr = 0; teken(); }
function agendaKop() {
  const b = beeld(), gsm = smal(), start = weekStart(), hoofd_ = d => d.toLocaleDateString('nl-BE', { day: 'numeric', month: gsm && innerWidth <= 360 ? 'short' : 'long' });
  const delen = gsm ? el('div', 'seg delen', ...[['week', 'Dag'], ['maand', 'Maand'], ['lijst', 'Lijst']].map(([w, n]) => { const k = knop('', () => zetBeeld(w), n); k.setAttribute('aria-pressed', b === w); return k; })) : null;
  const nu_ = weg => weg ? knop('nupil', naarNu, 'Vandaag') : null;
  if (b === 'maand') {
    const m = maandStart(), eind = new Date(m.getFullYear(), m.getMonth() + 1, 1), l = zichtbareAgenda().filter(e => new Date(e.van) >= m && new Date(e.van) < eind);
    const pijlen = [kopPijl(-1, 'Vorige maand', () => stapMaand(-1)), kopPijl(1, 'Volgende maand', () => stapMaand(1))];
    return { titel: hoofd(m.toLocaleDateString('nl-BE', { month: 'long', year: 'numeric' })), sub: gsm && maandNr ? telTekst(l.filter(isToets).length, 'toets', 'toetsen') : telItems(l) || 'Geen toetsen of taken', knoppen: gsm ? [] : [nu_(maandNr), ...pijlen], subknop: gsm ? nu_(maandNr) : null, delen: gsm ? el('div', 'maandpijlen', pijlen[0], delen, pijlen[1]) : null };
  }
  if (b === 'lijst') { const l = lijstItems().filter(t => !t.klaar); return { titel: gsm ? 'Te doen' : 'Wat er aankomt', sub: telItems(l) || 'Niets te doen', delen, knoppen: [] }; }
  if (b === 'planner') { const n = leerTaken().length; return { titel: 'Studieplanner', sub: n ? telTekst(n, 'toets', 'toetsen') + ' op komst' : 'Geen toetsen op komst', knoppen: [nu_(week), kopPijl(-1, 'Vorige week', () => stapWeek(-1)), kopPijl(1, 'Volgende week', () => stapWeek(1))] }; }
  if (!gsm) {
    const eind = plusDagen(start, 7), l = zichtbareAgenda().filter(e => new Date(e.van) >= start && new Date(e.van) < eind), t = telItems(l);
    return { titel: 'Week van ' + hoofd_(start), sub: t ? t + ' deze week' : 'Geen toetsen of taken deze week', knoppen: [nu_(week), kopPijl(-1, 'Vorige week', () => stapWeek(-1)), kopPijl(1, 'Volgende week', () => stapWeek(1))] };
  }
  const d = dagKeuze(), x = dagInhoud(d), lessen = x.blokken.filter(schoolBlok_), nu = isVandaag(d), rest = lessen.filter(q => q.tot > nuMin()).length;
  const stand_ = x.vrij ? x.vrij.naam : !lessen.length ? 'geen lessen' : nu ? (rest ? `nog ${telTekst(rest, 'les', 'lessen')}` : 'lessen voorbij') : telTekst(lessen.length, 'les', 'lessen');
  return { titel: hoofd(weekdag(d)), sub: nu ? [hoofd_(d), stand_].join(', ') : hoofd_(d), subknop: nu ? null : nu_(true), delen, knoppen: [], onder: dagStrip(d) };
}
const schoolBlok_ = b => !b.leer && schoolBlok(b);
// De week als strook in de kop. Bolletjes in de kleur van het vak: wat er die dag nog moet.
function dagStrip(d) {
  const dagen = dagenVan(weekStart()).map(x => x.d), al = dagen.some(x => +x === +dag0(d)) ? dagen : [...dagen, dag0(d)].sort((a, b) => a - b);
  const strip = el('div', 'dagstrip', ...al.map(x => {
    const l = dagInhoud(x).alles.filter(e => (e.soort === 'taak' && !e.klaar) || isExamenNu(e)), aan_ = +x === +dag0(d);
    const k = knop('dagkies' + (aan_ ? ' aan' : '') + (isVandaag(x) ? ' nu' : ''), () => { if (aan_) return; naarDag(x); teken(); }, el('span', '', x.toLocaleDateString('nl-BE', { weekday: 'short' })), el('b', '', x.getDate()),
      el('i', 'stippen', ...l.slice(0, 3).map(e => vakKleur(el('i', isToets(e) ? 'vol' : ''), e.vak))));
    k.setAttribute('aria-pressed', aan_); k.setAttribute('aria-label', [volDatum(x), telItems(l)].filter(Boolean).join(', ')); return k;
  }));
  return veeg(strip, n => stapWeek_(n));
}
const stapWeek_ = n => { const d = dagKeuze(); naarDag(plusDagen(d, 7 * n)); teken(); };
// Vegen met de vinger: het vlak volgt, en springt terug als je loslaat.
function veeg(n, stap) {
  let s = null;
  n.addEventListener('touchstart', e => { s = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY, dx: 0 } : null; }, { passive: true });
  n.addEventListener('touchmove', e => {
    if (!s) return; const dx = e.touches[0].clientX - s.x, dy = e.touches[0].clientY - s.y;
    if (!s.aan) { if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { s = null; return; } if (Math.abs(dx) < 12) return; s.aan = true; }
    s.dx = dx; n.style.transition = 'none'; n.style.transform = `translateX(${dx * .6}px)`; n.style.opacity = 1 - Math.min(.5, Math.abs(dx) / 500);
  }, { passive: true });
  const los = () => { if (!s) return; const { aan: a, dx } = s; s = null; if (!a) return; if (Math.abs(dx) > 60) return stap(dx < 0 ? 1 : -1); n.style.transition = 'transform .3s var(--vloei),opacity .3s'; n.style.transform = n.style.opacity = ''; };
  n.addEventListener('touchend', los); n.addEventListener('touchcancel', () => { if (s) s.dx = 0; los(); });
  return n;
}

// ---------- scherm ----------
function agendaTeken() {
  const b = beeld(), uit = b === 'maand' ? maandBeeld() : b === 'lijst' ? lijstBeeld() : b === 'planner' ? plannerBeeld() : smal() ? dagBeeld() : weekBeeld();
  if (schuif) uit.classList.add(schuif > 0 ? 'van-rechts' : 'van-links');
  schuif = 0;
  return [b === 'week' ? examenNotitie(weekStart()) : null, uit].filter(Boolean);
}
function agendaZij() {
  const b = beeld(), t = toont(), kies = (w, ic, naam) => { const k = knop('zijkeus', () => zetBeeld(w), ikoon(ic), naam); if (b === w) k.setAttribute('aria-current', 'page'); k.dataset.blijf = 'b' + w; return k; };
  const v = (naam, s, kleur) => { const k = zijVink(naam, t[s], w => zetToont({ [s]: w })); k.style.setProperty('--plek', kleur); return k; };
  const uit = [['Bekijken', kies('week', TEKEN.kalender, 'Week'), kies('maand', 'M4 5h16v15H4zM4 10h16M4 15h16M9.300 10v10M14.700 10v10', 'Maand'), kies('lijst', 'M9 6h11M9 12h11M9 18h11M4.500 6h.1M4.500 12h.1M4.500 18h.1', 'Lijst'), kies('planner', TEKEN.klok, 'Studieplanner')]];
  if (b === 'week') uit.push(['Tonen', v('Lessen', 'les', '#fff'), v('Toetsen', 'toets', 'var(--koraal)'), v('Taken', 'taak', 'var(--geel)'), v('Afspraken', 'afspraak', 'var(--blauw)')]);
  else if (b === 'maand') uit.push(['Tonen', v('Toetsen', 'toets', 'var(--koraal)'), v('Taken', 'taak', 'var(--geel)'), v('Afspraken', 'afspraak', 'var(--blauw)')]);
  else if (b === 'lijst') uit.push(['Tonen', v('Toetsen', 'toets', 'var(--koraal)'), v('Taken', 'taak', 'var(--geel)'), v('Wat klaar is', 'klaar', '#fff')]);
  else { const p = leerPlan(), o = (naam, s) => zijVink(naam, p[s], w => { inst.leerplan = { ...p, [s]: w }; teken(); doe(() => bewaarInst({ leerplan: inst.leerplan })); }); uit.push(['Leerblokken', o('Weekend mag ook', 'weekend'), o('Nooit na 21:00', 'laat'), o('Pauze ertussen', 'pauze')]); }
  return uit;
}

// ---------- week op de laptop: de hoogte van een les is haar duur ----------
// Zet een uur om naar een hoogte. Lesuren krijgen alle plaats, pauzes en gaten blijven klein.
function uurSchaal(blokken, uren, ruimte) {
  const rand = [...new Set([...uren.flatMap(u => [u.van, u.tot]), ...blokken.flatMap(b => [b.van, b.tot])])].sort((a, b) => a - b); if (rand.length < 2) return null;
  const pauzes = uren.map((_, i) => pauzeNa(uren, i)).filter(Boolean), stuk = [];
  for (let i = 0; i < rand.length - 1; i++) {
    const a = rand[i], b = rand[i + 1], w = b - a, m = (a + b) / 2, p = pauzes.find(q => m > q.van && m < q.tot);
    if (uren.some(u => m > u.van && m < u.tot)) stuk.push({ a, b, w, les: true });
    else if (p) stuk.push({ a, b, w, h: w * (p.tot - p.van >= 40 ? 42 : 28) / (p.tot - p.van) });
    else if (blokken.some(q => m > q.van && m < q.tot)) stuk.push({ a, b, w, h: w * 1.05 });
    else stuk.push({ a, b, w, h: Math.min(30, w * .6) });
  }
  const vast = stuk.reduce((a, s) => a + (s.h || 0), 0), les = stuk.reduce((a, s) => a + (s.les ? s.w : 0), 0), S = Math.max(1.78, Math.min(2.3, (ruimte - vast) / Math.max(1, les)));
  stuk.forEach(s => { if (s.les) s.h = s.w * S; });
  // Een korte afspraak moet leesbaar blijven.
  for (const b of blokken) { const deel_ = stuk.filter(s => s.a >= b.van && s.b <= b.tot), h = deel_.reduce((a, s) => a + s.h, 0); if (h && h < 58) deel_.forEach(s => { s.h *= 58 / h; }); }
  let y = 0; stuk.forEach(s => { s.y = y; y += s.h; });
  const op = m => { if (m <= rand[0]) return 0; const s = stuk.find(q => m <= q.b) || stuk.at(-1); return s.y + Math.min(1, (m - s.a) / s.w) * s.h; };
  const terug = h => { const s = stuk.find(q => h <= q.y + q.h) || stuk.at(-1); return s.a + (h - s.y) / s.h * s.w; };
  return { op, terug, hoog: y, pauzes, rand, van: rand[0], tot: rand.at(-1) };
}
// Wat tegelijk valt, staat naast elkaar.
function banen(l) {
  const uit = new Map(); let groep = [], eind = -1;
  const sluit = () => { const n = Math.max(0, ...groep.map(g => g.baan)) + 1; groep.forEach(g => uit.set(g.b, { baan: g.baan, n })); groep = []; };
  for (const b of l.slice().sort((x, y) => x.van - y.van || y.tot - x.tot)) {
    if (b.van >= eind) { sluit(); eind = -1; }
    const bezet = new Set(groep.filter(g => g.b.tot > b.van).map(g => g.baan)); let baan = 0; while (bezet.has(baan)) baan++;
    groep.push({ b, baan }); eind = Math.max(eind, b.tot);
  }
  sluit(); return uit;
}
function weekTegel(b, d, hoog, smal_) {
  const merk = merkVan(b), t = toont(), soort = soortBlok(b), toets = (b.examen || b.taken.some(x => soortTaak(x) === 'Toets')) && t.toets, nu = isVandaag(d) && nuMin() >= b.van && nuMin() < b.tot, voorbij = dag0(d) < dag0(new Date()) || (isVandaag(d) && nuMin() >= b.tot);
  const k = knop(['wtegel', toets && 'toets_', voorbij && 'voorbij', nu && 'bezig', soort === 'leer' && 'leer', soort === 'afspraak' && 'afspraak', hoog < 66 && 'laag', smal_ && 'nauw'].filter(Boolean).join(' '), openBlok(b),
    el('span', 'wkop', b.les.vak ? vakTegel(b.les.vak, voorbij || soort === 'leer') : icoonTegel(soort === 'leer' ? 'klok' : 'kalender'), el('span', 'wuur', klok(b.van), el('span', 'wtot', ' tot ' + klok(b.tot))), merk ? el('span', 'merkje', merk) : null),
    el('b', '', blokNaam(b)), soort === 'leer' ? el('span', '', b.leer.min + ' minuten') : plaats(b.les.lokaal) ? el('span', '', plaats(b.les.lokaal)) : null,
    hoog > 112 && b.les.vak && b.les.naam && soort !== 'leer' ? el('span', 'wover', b.les.naam) : null, nu && hoog > 120 ? el('b', 'wnog', hoofd(nogTijd(b.tot - nuMin()))) : null);
  vakKleur(k, b.les.vak || ''); const uitleg = [blokNaam(b), `${klok(b.van)} tot ${klok(b.tot)}`, plaats(b.les.lokaal)].filter(Boolean).join(', '); if (smal_ || hoog < 66) k.dataset.tip = uitleg;
  k.setAttribute('aria-label', [uitleg, merk].filter(Boolean).join(', '));
  metMenu(k, () => blokActies(b));
  return metOpen(k, (soort === 'les' ? 'l' : 'a') + b.les.id, openBlok(b));
}
// De nu-lijn is donker, behalve op een zwarte of neutrale tegel.
const lijnKlas = b => soortBlok(b) === 'les' || b.examen ? (vakStijl(b.les.vak || b.les.naam).kleur.startsWith('var') ? ' opfrans' : '') : ' neutraal';
const blokActies = b => b.leer ? leerActies(b.leer) : [['Openen', openBlok(b)], ...b.taken.slice(0, 3).map(t => [(t.klaar ? 'Toch niet af: ' : 'Klaar: ') + titelTaak(t).slice(0, 28), () => zetKlaar(t)]), b.les.vak && !BEKIJK && ['Taak toevoegen', () => bewerk('agenda', null, { soort: 'taak', vak: b.les.vak, van: b.les.van })], b.les.vak && !BEKIJK && ['Toets toevoegen', () => bewerk('agenda', null, { soort: 'taak', type: 'Toets', vak: b.les.vak, van: b.les.van })], wijzigActie('agenda', b.les)];
const losPil = e => { const k = knop('lospil' + (e.klaar ? ' af' : '') + (isToets(e) ? ' vol' : ''), () => detailItem(e), e.vak ? vakTegel(e.vak, !isToets(e)) : icoonTegel(e.soort === 'taak' ? 'vink' : 'kalender'), el('span', 'knip', isExamenNu(e) ? examenTitel(e) : e.naam || e.vak || e.type || 'Activiteit')); if (e.soort === 'taak') metMenu(k, () => taakActies(e)); return metOpen(vakKleur(k, e.vak || ''), 'a' + e.id, () => detailItem(e)); };
const toonItem = (e, t = toont()) => e.soort === 'taak' ? (soortTaak(e) === 'Toets' ? t.toets : t.taak) : isExamenNu(e) ? t.toets : t.afspraak;
function weekBeeld() {
  const start = weekStart(), t = toont(), uren = lesuren(), m = nuMin(), dagen = dagenVan(start).map(x => ({ ...dagInhoud(x.d), i: x.i }));
  for (const x of dagen) {
    x.uit = Math.max(0, ...x.blokken.filter(schoolBlok_).map(b => b.tot));
    x.blokken = x.blokken.filter(b => { const s = soortBlok(b); return s === 'les' ? t.les || merkVan(b) : s === 'examen' ? t.toets : t.afspraak; }); x.los = x.los.filter(e => toonItem(e, t));
  }
  const paneel = paneelOpen ? paneelNode() : null, losN = Math.max(0, ...dagen.map(x => Math.min(3, x.los.length))), ruimte = innerHeight - 32 - ($('kop').offsetHeight || 112) - 22 - 62 - losN * 36 - 24;
  const S = uurSchaal(dagen.flatMap(x => x.blokken), uren, ruimte), n = dagen.length;
  const raster = el('div', 'week'); raster.style.setProperty('--n', n);
  raster.append(el('span', 'weekhoek'), ...dagen.map(x => {
    const nu = isVandaag(x.d), voorbij = x.d < dag0(new Date()), tel = telItems(x.alles.filter(e => !e.klaar || voorbij)) , mee = x.taken.find(e => soortTaak(e) === 'Meebrengen' && !e.klaar);
    const sub = voorbij ? 'Voorbij' : x.vrij ? 'Vrij' : tel === '1 taak' && mee ? titelTaak(mee) + ' mee' : tel || (x.uit ? 'Uit om ' + klok(x.uit) : 'Geen lessen');
    return el('div', 'wdag' + (nu ? ' nu' : ''), el('div', 'wdagkop', el('b', '', hoofd(weekdag(x.d)).slice(0, 2), el('span', 'dagrest', weekdag(x.d).slice(2)), ' ' + x.d.getDate()), paneel ? null : el('span', 'knip', sub)), ...x.los.slice(0, 3).map(losPil), x.los.length > 3 ? el('span', 'losmeer', `en nog ${x.los.length - 3}`) : null);
  }));
  if (!S) return el('div', 'weekvlak', el('div', 'weekdeel', raster, el('div', 'leegvak', el('b', '', 'Nog geen lessen in deze week'), el('p', '', 'Voeg zelf iets toe, of ga met de pijlen naar een andere week.'))), paneel);
  const as = el('div', 'weekas'), h = S.hoog; as.style.height = h + 'px'; let vorig = -99;
  const uurRand = [...new Set([...uren.flatMap(u => [u.van, u.tot]), ...(uren.length ? S.rand.filter(r => r < uren[0].van || r > uren.at(-1).tot) : S.rand)])].sort((a, b) => a - b), ditWeek = dagen.some(x => isVandaag(x.d)) && m >= S.van && m <= S.tot;
  const veld = el('div', 'weekveld'); veld.style.height = h + 'px';
  for (const r of uurRand) { const y = S.op(r); if (y - vorig < 19) continue; vorig = y; if (!ditWeek || Math.abs(S.op(m) - y) > 19) { const u = el('span', '', klok(r)); u.style.top = y + 'px'; as.append(u); } const l = el('i', 'weeklijn'); l.style.top = y + 'px'; veld.append(l); }
  for (const p of S.pauzes) { const a = S.op(p.van), b = S.op(p.tot), x = el('div', 'weekpauze', el('b', '', p.naam), el('b', '', `${klok(p.van)} tot ${klok(p.tot)}`)); x.style.top = a + 3 + 'px'; x.style.height = b - a - 6 + 'px'; veld.append(x); }
  const kolommen = el('div', 'weekkolommen', ...dagen.map(x => {
    const kol = el('div', 'weekkol' + (isVandaag(x.d) ? ' nu' : '')), plek = banen(x.blokken);
    if (x.vrij && !x.blokken.length) kol.append(el('div', 'weekvrij', icoonTegel('zon'), el('b', '', x.vrij.naam), el('span', '', 'Geen lessen')));
    for (const b of x.blokken) { const { baan, n: k } = plek.get(b), y = S.op(b.van), hoog = Math.max(40, S.op(b.tot) - y), g = weekTegel(b, x.d, hoog, k > 1), r = g.classList.contains('toets_') ? 5 : 0; Object.assign(g.style, { top: y + 2 + r + 'px', height: hoog - 4 - 2 * r + 'px', left: `calc(${baan / k * 100}% + ${(baan ? 2 : 0) + r}px)`, width: `calc(${100 / k}% - ${(k > 1 ? 2 : 0) + 2 * r}px)` });
      if (isVandaag(x.d) && m >= b.van && m < b.tot) { const l = el('i', 'tegellijn' + lijnKlas(b)); l.style.top = S.op(m) - y - 2 - r + 'px'; g.prepend(l); } kol.append(g); }
    // Klik op een lege plek: daar een afspraak zetten.
    if (!BEKIJK) kol.addEventListener('click', e => { if (e.target !== kol) return; const van = Math.round(S.terug(e.offsetY) / 5) * 5, u = uren.find(q => van >= q.van && van < q.tot), a = u ? u.van : van, op = q => { const z = new Date(x.d); z.setHours(0, q, 0, 0); return z.toISOString(); }; bewerk('agenda', null, { soort: 'andere', type: 'Afspraak', van: op(a), tot: op(u ? u.tot : a + 60) }); });
    return kol;
  }));
  veld.append(kolommen);
  if (ditWeek) { const y = S.op(m), l = el('i', 'weeknu'), u = el('b', 'weeknuuur', klok(m)); l.style.top = u.style.top = y + 'px'; veld.prepend(l); as.append(u); }
  raster.append(as, veld);
  return el('div', 'weekvlak' + (paneel ? ' metpaneel' : ''), el('div', 'weekdeel', raster), paneel);
}

// ---------- paneel naast de week ----------
const paneelKan = () => scherm === 'agenda' && beeld() === 'week' && innerWidth >= 1180;
// Openen en sluiten vloeien: de week schuift op en het paneel komt erbij.
function vloeiend(f) { if (document.startViewTransition && !rustig() && !smal()) { document.documentElement.classList.add('paneelvloei'); document.startViewTransition(f).finished.finally(() => document.documentElement.classList.remove('paneelvloei')); } else f(); }
function openPaneel(sleutel) { const was = paneelOpen; paneelOpen = sleutel; if (was) { teken(); } else vloeiend(teken); $('scherm').querySelector('.paneel h3')?.focus({ preventScroll: true }); }
function sluitPaneel() { const s = paneelOpen; paneelOpen = null; vloeiend(() => { teken(); [...document.querySelectorAll('#scherm [data-open]')].find(n => n.dataset.open === s)?.focus({ preventScroll: true }); }); }
function paneelNode() {
  const id = paneelOpen.slice(1); let info = null;
  if (paneelOpen[0] === 'l') { for (const x of dagenVan(weekStart())) { const b = voegSamen(x.blokken).find(b => b.alle.some(e => String(e.id) === id)); if (b) { info = lesInfo(b); break; } } }
  else { const e = zichtbareAgenda().find(e => String(e.id) === id); if (e) info = itemInfo(e); }
  if (!info) { paneelOpen = null; return null; }
  return el('section', 'paneel', ...detailDelen(info, sluitPaneel));
}
document.addEventListener('keydown', e => { if (e.key === 'Escape' && paneelOpen && typeof scherm !== 'undefined' && scherm === 'agenda' && !document.querySelector('dialog[open]') && !e.defaultPrevented) sluitPaneel(); });

// ---------- details van een les, taak of afspraak ----------
// Overal dezelfde opbouw: gekleurde kop, dan de inhoud. In een venster of in het paneel.
function detailDelen(o, sluit, pijlen = []) {
  const op = o.kleur.startsWith('var') || /^#[0-9a-f]{6}$/i.test(o.kleur) ? tekstOp(o.kleur) : '#fff', kop = el('h3', '', o.titel); kop.id = 'vtitel'; kop.tabIndex = -1;
  const weg = knop('detailknop', sluit, ikoon('M6 6l12 12M18 6L6 18')); weg.setAttribute('aria-label', 'Sluiten');
  const band = el('div', 'detailband', o.vak ? vakTegel(o.vak, false) : icoonTegel(o.teken || 'kalender'), el('div', 'groei', kop, o.onder ? el('p', '', o.onder) : null), ...pijlen, weg);
  band.style.setProperty('--vk', o.kleur); band.style.setProperty('--op', op);
  const rijen = (o.gegevens || []).filter(([, v]) => v);
  return [band, el('div', 'detaillijf', rijen.length ? el('dl', '', ...rijen.map(([n, v]) => el('div', '', el('dt', '', n), el('dd', '', v)))) : null, ...[o.extra].flat().filter(Boolean), (o.knoppen || []).some(Boolean) ? el('div', 'knoppen', ...o.knoppen) : null)];
}
function toonInfo(o) {
  if (o.sleutel && paneelKan() && !$('venster').open) return openPaneel(o.sleutel);
  const d = $('venster'); delete d.dataset.uitleg; delete d.dataset.ophalen;
  const buren = ladeBuren(o.sleutel), pijl = (t, naar, naam) => { const k = knop('detailknop ladeknop', () => naar && naar._open(), ikoon(t)); k.setAttribute('aria-label', naam); k.dataset.stap = naam; k.disabled = !naar; return k; };
  d.replaceChildren(el('div', 'detail', ...detailDelen(o, () => d.close(), buren ? [pijl('M6 15l6-6 6 6', buren.vorige, 'Vorige'), pijl('M6 9l6 6 6-6', buren.volgende, 'Volgende')] : [])));
  toonDialoog(d, true); d.scrollTop = 0; merkOpen(o.sleutel);
}
const detailVenster = (titel, kleur, onder, gegevens, extra, knoppen, sleutel, vak) => toonInfo({ titel, kleur, onder, gegevens, extra, knoppen, sleutel, vak });
const sluitDetail = () => { if ($('venster').open) $('venster').close(); };
const wijzigKnop = e => { const fout_ = e.rij?.bron && !BEKIJK; return knop(fout_ ? 'meldklein' : 'knop stil', () => { sluitDetail(); bewerk('agenda', e); }, fout_ ? 'Klopt er iets niet?' : 'Aanpassen'); };
const kanLeren = () => aan('focus') && !BEKIJK;
function leerNu(t, min) { sluitDetail(); if (timer()) { scherm = 'focus'; teken(); naarHoogte(0); return toast('Er loopt al een timer.'); } zetKeuze({ voor: 't:' + t.id, ...(min ? { modus: 'vrij', minuten: min } : {}) }); gaNaar('focus'); }
const detailDeel = (naam, rechts, ...x) => el('section', '', el('div', 'detailkop_', el('h4', '', naam), rechts ? el('span', '', rechts) : null), ...x);
const dagUur = b => `${hoofd(dagNaam(b.les.van))} ${klok(b.van)}`;
function lesInfo(b) {
  const e = b.les, uniek = s => [...new Set(b.alle.map(x => x[s]).filter(Boolean))].join(', '), af = b.taken.filter(t => t.klaar).length;
  const v = e.vak && lijst('vak').find(x => vakSleutel(x.naam) === vakSleutel(e.vak)), bst = v && aan('vakken') ? lijst('bestand').filter(f => f.vak === v.id && veilig(f.url)).sort((x, y) => String(y.datum || '').localeCompare(String(x.datum || ''))) : [];
  const stand_ = e.vak && aan('punten') && !isHoger() ? cijfers().vakken.find(x => vakSleutel(x.naam) === vakSleutel(e.vak)) : null, toets = leerTaken().find(t => vakSleutel(t.vak) === vakSleutel(e.vak));
  return { titel: naamBlok(b), kleur: vakStijl(e.vak || e.naam).kleur, vak: e.vak, onder: [`${dagUur(b)} tot ${klok(b.tot)}`, uniek('lokaal') && plaats(uniek('lokaal')).toLowerCase()].filter(Boolean).join(', '), sleutel: 'l' + e.id,
    gegevens: [['Onderwerp', e.vak && uniek('naam')], ['Leerkracht', uniek('leerkracht')]],
    extra: [b.taken.length ? detailDeel('Taken en toetsen', b.taken.length > 1 ? `${af} van ${b.taken.length} klaar` : '', ...b.taken.map(taakRij)) : null,
      bst.length ? detailDeel('Bestanden', '', ...bst.slice(0, 2).map(f => { const a = buiten(f.naam, f.url, 'bestandlink'); return a; }), knop('deelknop', () => { sluitDetail(); gekozenMap = v.id; pad = []; detail = true; scherm = 'bestanden'; teken(); naarHoogte(0); }, 'Alles van dit vak')) : null,
      BEKIJK ? null : notitieVeld(e),
      stand_ && stand_.totaal !== null || toets ? el('div', 'detailstand', el('div', 'groei', stand_ && stand_.totaal !== null ? el('b', '', 'Je staat op ' + pct(stand_.totaal)) : el('b', '', titelTaak(toets)), toets ? el('span', '', `${isExamenNu(toets) ? 'Examen' : 'Toets'} ${dagTekst(toets.van)}`) : null), toets && kanLeren() ? knop('knop', () => leerNu(toets), ikoon(TEKEN.klok), 'Leren') : null) : null],
    knoppen: [wijzigKnop(e)] };
}
// Je eigen notitie bij een les. Bewaart vanzelf als je stopt met typen.
function notitieVeld(e) {
  const i = el('textarea'); i.rows = 2; i.maxLength = 1000; i.value = inst.lesnotitie?.[e.id] || ''; i.placeholder = 'Schrijf iets op bij deze les'; i.setAttribute('aria-label', 'Jouw notitie');
  const zegt = el('span', '', ''); let t = null, was = i.value;
  const bewaar = () => { clearTimeout(t); const w = i.value.trim(); if (w === was) return; was = w; const l = { ...inst.lesnotitie }; if (w) l[e.id] = w; else delete l[e.id]; bewaarInst({ lesnotitie: l }).then(() => { zegt.textContent = 'Bewaard'; }, x => { was = null; meldFout('Je notitie is niet bewaard: ' + x.message); }); };
  i.oninput = () => { zegt.textContent = ''; clearTimeout(t); t = setTimeout(bewaar, 900); }; i.onblur = bewaar;
  const s = detailDeel('Jouw notitie', ' ', i); s.querySelector('.detailkop_ span').replaceWith(zegt); zegt.setAttribute('role', 'status'); return s;
}
function itemInfo(e) {
  const examen = isExamenNu(e), taak = e.soort === 'taak' && !examen, toets = isToets(e), soort = examen ? 'Examen' : taak ? soortTaak(e) : ['Afspraak', 'Algemeen', 'Activiteit', 'Vrije dag'].includes(e.type) ? e.type : 'Activiteit';
  // Loopt het over meerdere dagen (vakantie, proefwerken), toon dan van wanneer tot wanneer.
  const laatste = e.tot && dag0(new Date(new Date(e.tot) - 1)), wanneer_ = laatste > dag0(e.van) ? `${hoofd(volDatum(e.van))} tot en met ${volDatum(laatste)}` : `${hoofd(volDatum(e.van))}, ${e.heleDag ? 'hele dag' : uur(e.van) + (metDuur(e) ? ' tot ' + uur(e.tot) : '')}`;
  const komt = new Date(e.tot || e.van) > new Date(), geleerd = Math.round(geleerdVoor(e.id) / 60), doel = leerDoel(e), klaarKnop = taak ? knop(e.klaar ? 'knop stil' : 'knop', () => { sluitDetail(); zetKlaar(e); }, e.klaar ? 'Toch niet af' : 'Klaar') : null;
  const leer = toets && komt && !e.klaar && !e.groepTaak && kanLeren() ? detailDeel('Leren', `${duurKort(geleerd)} van ${duurKort(doel)}`, el('span', 'leerbalk', Object.assign(el('i'), { style: `width:${Math.min(100, geleerd / doel * 100)}%` })),
    ...leerBlokken().filter(l => l.t === e.id && new Date(l.van) > new Date()).slice(0, 4).map(l => rij_(icoonTegel('klok'), `${hoofd(dagTekst(l.van))} ${uur(l.van)}`, `${l.min} minuten`, meerKnop(() => leerActies(l), 'dit leerblok'))),
    el('div', 'knoppen', knop('knop stil', () => inplanVenster(e), 'Inplannen'), knop('knop stil', () => leerNu(e), 'Nu leren'))) : null;
  return { titel: examen ? examenTitel(e) : taak ? titelTaak(e) : e.naam || e.vak || soort, kleur: e.vak ? vakStijl(e.vak).kleur : '#555A66', vak: e.vak, teken: taak ? 'vink' : 'kalender', onder: [soort, taak && vakKaal(e.vak)].filter(Boolean).join(', '), sleutel: 'a' + e.id,
    gegevens: [['Wanneer', wanneer_], ['Leerkracht', e.leerkracht], ['Lokaal', e.lokaal], ['Omschrijving', e.beschrijving && String(e.beschrijving).slice(0, 1500)], ['Over', examen && e.vak && e.naam]], extra: [leer],
    knoppen: [klaarKnop, taak && !toets && !e.klaar && !e.groepTaak && kanLeren() ? knop('knop stil', () => leerNu(e), 'Focus') : null, wijzigKnop(e)] };
}
const detailLes = b => toonInfo(lesInfo(b));
const detailItem = e => toonInfo(itemInfo(e));

// ---------- dag op de gsm ----------
function dagBeeld() {
  const d = dagKeuze(), x = dagInhoud(d), nu = isVandaag(d), m = nuMin(), voorbij = nu ? x.blokken.filter(b => b.tot <= m) : [], rest = x.blokken.filter(b => !voorbij.includes(b)), uit = [];
  if (x.vrij && !x.blokken.length) uit.push(el('div', 'vrijkaart', icoonTegel('zon', 'groot'), el('div', '', el('b', '', x.vrij.naam), el('span', '', 'Geen lessen'))));
  if (voorbij.length) uit.push(el('div', 'voorbijkaart', ...voorbij.map(b => { const k = knop('', openBlok(b), b.les.vak ? vakTegel(b.les.vak) : icoonTegel('kalender'), el('b', 'groei knip', blokNaam(b)), el('span', '', 'voorbij')); return metOpen(k, 'l' + b.les.id, openBlok(b)); })));
  uit.push(...rest.map(b => dagTegel(b, nu && m >= b.van)));
  if (!x.blokken.length && !x.vrij) uit.push(el('div', 'leegvak', el('b', '', 'Geen lessen'), el('p', '', x.alles.length ? 'Wel iets te doen, zie hieronder.' : 'Een vrije dag. Geniet ervan.')));
  const taken = x.taken, ander = x.los.filter(e => e.soort !== 'taak');
  const onder = [ander.length ? deel('Ook deze dag', '', ...ander.map(e => rij_(e.vak ? vakTegel(e.vak) : icoonTegel('kalender'), e.naam || e.vak || e.type || 'Activiteit', e.heleDag ? 'Hele dag' : tijdvak(e), null, () => detailItem(e)))) : null,
    taken.length || !x.vrij ? deel(nu ? 'Voor vandaag' : 'Voor deze dag', BEKIJK ? '' : deelKnop('+ Taak', () => bewerk('agenda', null, { soort: 'taak', van: dagVan(d) })), ...(taken.length ? taken.map(taakRij) : [el('p', 'stil_', 'Niets te doen voor deze dag.')])) : null];
  return veeg(el('div', 'dagvlak', el('div', 'daglessen', ...uit), ...onder.filter(Boolean)), stapDag);
}
const dagVan = d => { const x = new Date(d); x.setHours(8, 25, 0, 0); return x.toISOString(); };
// Een les op de gsm. Tikken klapt ze open, met wat je ervoor nodig hebt.
function dagTegel(b, bezig) {
  const soort = soortBlok(b), toets = isToetsBlok(b), open = lesOpen === b.les.id, merk = merkVan(b), id = 'les' + b.les.id;
  const kop = knop('dagtegelkop', () => { if (soort !== 'les' && soort !== 'examen') return openBlok(b)(); lesOpen = open ? null : b.les.id; klapLes(tegel_, b, bezig); },
    b.les.vak ? vakTegel(b.les.vak, soort === 'leer') : icoonTegel('kalender'), el('span', 'groei', el('b', '', blokNaam(b)), el('span', 'knip', [soort === 'leer' ? `${b.leer.min} minuten` : plaats(b.les.lokaal), bezig ? nogTijd(b.tot - nuMin()) : b.les.vak && b.les.naam].filter(Boolean).join(', '))), merk ? el('span', 'merkje', merk) : null, el('span', 'tijden', el('b', '', klok(b.van)), klok(b.tot)));
  if (soort === 'les' || soort === 'examen') kop.setAttribute('aria-expanded', open);
  const tegel_ = el('div', ['dagtegel', toets && 'toets_', bezig && 'bezig', soort === 'leer' && 'leer', soort === 'afspraak' && 'afspraak', open && 'open'].filter(Boolean).join(' '), kop);
  vakKleur(tegel_, b.les.vak || ''); tegel_.dataset.les = id; metMenu(tegel_, () => blokActies(b));
  if (open) tegel_.append(dagTegelMeer(b));
  if (bezig) { const l = el('span', 'nustreep' + lijnKlas(b), el('b', '', klok(nuMin()))), deel_ = (nuMin() - b.van) / (b.tot - b.van); l.style.setProperty('--p', deel_); l.setAttribute('aria-hidden', 'true'); tegel_.append(el('span', 'nubaan', l)); }
  return tegel_;
}
function dagTegelMeer(b) {
  const e = b.les, uniek = s => [...new Set(b.alle.map(x => x[s]).filter(Boolean))].join(', '), toets = b.examen ? e : b.taken.find(t => soortTaak(t) === 'Toets' && !t.klaar), g = toets ? Math.round(geleerdVoor(toets.id) / 60) : 0;
  const rijen = [['Onderwerp', uniek('naam')], ['Leerkracht', uniek('leerkracht')], ...b.taken.map(t => [soortTaak(t) + (t.klaar ? ', klaar' : ''), titelTaak(t)]), ['Geleerd', toets && kanLeren() ? (g ? duurKort(g) : 'Nog niets') : ''], ['Jouw notitie', inst.lesnotitie?.[e.id]]].filter(([, v]) => v);
  return el('div', 'dagmeer', el('div', '', el('dl', '', ...rijen.map(([n, v]) => el('div', '', el('dt', '', n), el('dd', '', v)))), el('div', 'dagmeerknoppen', knop('', openBlok(b), 'Alles bekijken'), toets && kanLeren() ? knop('', () => leerNu(toets), 'Leren') : null)));
}
// Openklappen zonder dat de rest springt: enkel deze tegel wordt vervangen, de rij eronder glijdt mee.
function klapLes(tegel_, b, bezig) {
  const vlak = tegel_.closest('.dagvlak'), oud = vlak.querySelector('.dagtegel.open'), kl = [...vlak.querySelectorAll('.dagtegel,.voorbijkaart,.deel')], voor = new Map(kl.map(n => [n, n.getBoundingClientRect().top]));
  if (oud && oud !== tegel_) { oud.classList.remove('open'); oud.querySelector('.dagmeer')?.remove(); oud.querySelector('.dagtegelkop').setAttribute('aria-expanded', 'false'); }
  const nieuw_ = dagTegel(b, bezig); voor.set(nieuw_, voor.get(tegel_)); const h0 = tegel_.offsetHeight; tegel_.replaceWith(nieuw_); nieuw_.querySelector('.dagtegelkop').focus({ preventScroll: true });
  if (rustig()) return;
  const h1 = nieuw_.offsetHeight, opt = { duration: 340, easing: 'cubic-bezier(.22,1,.36,1)' };
  nieuw_.animate([{ clipPath: `inset(-6px -6px ${Math.max(-6, h1 - h0)}px -6px round 24px)` }, { clipPath: 'inset(-6px -6px -6px -6px round 24px)' }], opt); nieuw_.querySelector('.dagmeer>div')?.animate([{ opacity: 0, transform: 'translateY(-8px)' }, { opacity: 1, transform: 'none' }], opt);
  for (const [n, y] of voor) if (n !== nieuw_ && n.isConnected) { const dy = y - n.getBoundingClientRect().top; if (Math.abs(dy) > 1) n.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], opt); }
}

// ---------- maand ----------
function maandBeeld() {
  const eerste = maandStart(), t = toont(), gsm = smal(), start = maandagVan(eerste), eind = new Date(eerste.getFullYear(), eerste.getMonth() + 1, 0), weken = Math.ceil((Math.round((eind - start) / 864e5) + 1) / 7), periodes = vrijPeriodes(), alles = zichtbareAgenda().filter(e => (e.soort === 'taak' || e.soort === 'andere') && !isVrijItem(e) && toonItem(e, t));
  const raster = el('div', 'maand'); raster.style.setProperty('--w', weken); raster.append(...['Maandag', 'Dinsdag', 'Woensdag', 'Donderdag', 'Vrijdag', 'Za', 'Zo'].map(n => el('span', 'maandkop', gsm ? n.slice(0, 2) : n)));
  let vorigVrij = null;
  for (let i = 0; i < weken * 7; i++) {
    const d = plusDagen(start, i), vrij = vrijOp(d, periodes), in_ = d.getMonth() === eerste.getMonth(), gezien = new Set(), l = alles.filter(e => opDag(e, d)).filter(e => { const s = isExamenNu(e) ? 'x' + e.vak : e.id; if (gezien.has(s)) return false; gezien.add(s); return true; }).sort((a, b) => isToets(b) - isToets(a) || new Date(a.van) - new Date(b.van));
    const open = () => { if (gsm) { naarDag(d); schuif = 0; agBeeld = 'week'; zetBewaard('gradus-agenda', { beeld: 'week' }); teken(); naarHoogte(0); } else { naarDag(d); zetBeeld('week'); } };
    const klas = 'maanddag' + (in_ ? '' : ' buiten') + (vrij ? ' vrij' : '') + (isVandaag(d) ? ' nu' : '') + (i % 7 > 4 ? ' we' : ''), naam = [volDatum(d), vrij?.naam, telItems(l)].filter(Boolean).join(', ');
    if (gsm) { const k = knop(klas, open, el('b', '', d.getDate()), el('i', 'stippen', ...l.filter(e => !e.klaar).slice(0, 3).map(e => vakKleur(el('i', isToets(e) ? 'vol' : ''), e.vak)))); k.setAttribute('aria-label', naam); raster.append(k); }
    else {
      const nr = knop('maandnr', open, d.getDate()); nr.setAttribute('aria-label', 'Open de week van ' + naam);
      const c = el('div', klas, nr, vrij && (vrij.naam !== vorigVrij || i % 7 === 0) ? el('span', 'maandvrij', vrij.naam) : null, ...l.slice(0, l.length > 3 ? 2 : 3).map(losPil), l.length > 3 ? knop('losmeer', open, `en nog ${l.length - 2}`) : null);
      c.onclick = e => { if (e.target === c) open(); }; raster.append(c);
    }
    vorigVrij = vrij?.naam;
  }
  if (!gsm) return raster;
  const nu = dag0(new Date()), vanaf = maandNr === 0 ? nu : eerste, l = alles.filter(e => e.soort === 'taak' && !e.klaar && new Date(e.van) >= vanaf && new Date(e.van) <= plusDagen(eind, 1));
  return veeg(el('div', 'dagvlak maandvlak', raster, deel(maandNr === 0 ? 'Nog deze maand' : 'In deze maand', '', ...(l.length ? l.slice(0, 12).map(taakRij) : [el('p', 'stil_', 'Geen toetsen of taken.')]))), stapMaand);
}

// ---------- lijst ----------
let kiesAan = null, lijstAlles = false; // kiesAan: null, of een Set met wat je aanduidde
function lijstItems() {
  const nu = dag0(new Date()), t = toont(), exp = aan('examens') ? examenPeriodes() : [], gezien = new Set();
  return zichtbareAgenda().filter(e => { const x = alsExamen(e, exp); if (e.soort !== 'taak' && !x) return false; if (x) { const s = 'x' + e.vak + dagSleutel(e.van); if (gezien.has(s)) return false; gezien.add(s); } const d = dag0(e.van); return d >= nu ? toonItem(e, t) && (t.klaar || !e.klaar) : e.soort === 'taak' && !x && !alGeweest(e) && toonItem(e, t) && !e.klaar && nu - d <= 14 * 864e5; });
}
const lijstFilter = l => { const t = toont(); if (t.vak) l = l.filter(e => e.vak === t.vak); return l; };
function lijstBeeld() {
  const alle = lijstItems(), t = toont(), l = lijstFilter(alle), nu = dag0(new Date()), wk = maandagVan(new Date()), gsm = smal(), vakken = [...new Set(alle.map(e => e.vak).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'nl'));
  if (t.vak && !vakken.includes(t.vak)) vakken.push(t.vak);
  const SORTEER = { datum: 'Op datum', vak: 'Per vak', soort: 'Per soort' }, groepen = new Map(), zet = (g, e) => groepen.set(g, [...(groepen.get(g) || []), e]);
  if (t.sorteer === 'vak') l.slice().sort((a, b) => (a.vak || 'zz').localeCompare(b.vak || 'zz', 'nl')).forEach(e => zet(vakKaal(e.vak) || 'Zonder vak', e));
  else if (t.sorteer === 'soort') { for (const [s, n] of [['Toets', 'Toetsen'], ['Taak', 'Taken'], ['To-do', 'To-do'], ['Meebrengen', 'Meebrengen']]) l.filter(e => (e.soort === 'taak' ? soortTaak(e) : 'Toets') === s).forEach(e => zet(n, e)); }
  else l.forEach(e => { const d = dag0(e.van), w = Math.round((maandagVan(d) - wk) / 6048e5); zet(d < nu ? 'Nog open van vroeger' : w === 0 ? 'Deze week' : w === 1 ? 'Volgende week' : 'Later', e); });
  const menuKnop = (tekst, acties) => { const k = knop('kiesknop', () => { if (pop?.van === k) return sluitPop(); openMenu(k.getBoundingClientRect(), acties(), k); }, tekst, ikoon('M6 9l6 6 6-6')); k.setAttribute('aria-haspopup', 'menu'); return k; };
  const balk = el('div', 'lijstbalk', menuKnop(SORTEER[t.sorteer], () => Object.entries(SORTEER).map(([s, n]) => [n, () => zetToont({ sorteer: s })])), vakken.length > 1 ? menuKnop(t.vak ? vakKaal(t.vak) : 'Alle vakken', () => [['Alle vakken', () => zetToont({ vak: '' })], ...vakken.map(v => [vakKaal(v), () => zetToont({ vak: v })])]) : null,
    gsm ? menuKnop(!t.toets ? 'Enkel taken' : !t.taak ? 'Enkel toetsen' : 'Alles', () => [['Toetsen en taken', () => zetToont({ toets: true, taak: true })], ['Enkel toetsen', () => zetToont({ toets: true, taak: false })], ['Enkel taken', () => zetToont({ toets: false, taak: true })], [t.klaar ? 'Verberg wat klaar is' : 'Toon wat klaar is', () => zetToont({ klaar: !t.klaar })]]) : null,
    BEKIJK || !l.length ? null : knop('kiesknop kies' + (kiesAan ? ' aan' : ''), () => { kiesAan = kiesAan ? null : new Set(); teken(); }, kiesAan ? 'Stop' : 'Aanduiden'));
  let over = lijstAlles ? Infinity : 40;
  const delen = [...groepen].map(([g, xs]) => { const toon = xs.slice(0, Math.max(0, over)); over -= toon.length; return toon.length ? deel(g, telTekst(xs.length, 'ding', 'dingen'), ...toon.map(gsm && !kiesAan ? taakRij : lijstRij)) : null; }).filter(Boolean);
  const leeg_ = !l.length ? el('div', 'leegvak', el('b', '', 'Niets te doen'), el('p', '', t.vak || !t.toets || !t.taak ? 'Niets met deze keuze. Kies hierboven iets anders.' : 'Alles is klaar. Geniet ervan.')) : null;
  return el('div', 'lijstvlak', balk, leeg_, ...delen, l.length > 40 && !lijstAlles ? knop('knop stil', () => { lijstAlles = true; teken(); }, `Toon alle ${l.length}`) : null, kiesAan ? kiesBalk(l) : null);
}
function lijstRij(e) {
  const toets = isToets(e), x = e.soort !== 'taak', soort = x ? 'Examen' : soortTaak(e), g = Math.round(geleerdVoor(e.id) / 60), plan = leerBlokken().filter(l => l.t === e.id && new Date(l.van) > new Date());
  const status = e.klaar ? 'Klaar' : g ? `${duurKort(g)} geleerd` : plan.length ? 'Leren ingepland' : toets ? 'Nog niet begonnen' : '';
  let v; const gekozen = kiesAan?.has(e.id);
  if (kiesAan) { v = knop('vinkje kies' + (gekozen ? ' aan' : ''), () => { gekozen ? kiesAan.delete(e.id) : kiesAan.add(e.id); teken(); }, teken_('vink')); v.setAttribute('role', 'checkbox'); v.setAttribute('aria-checked', !!gekozen); v.setAttribute('aria-label', titelTaak(e) + ' aanduiden'); v.dataset.blijf = 'k' + e.id; }
  else if (x) v = el('span', 'vinkplek'); else v = taakRij(e).querySelector('.vinkje');
  const rij = el('div', 'taakrij lijstrij' + (e.klaar ? ' af' : ''), v, vakTegel(e.vak || e.naam), knop('groei rijtekst', kiesAan ? () => v.click() : () => detailItem(e), el('b', '', x ? examenTitel(e) : titelTaak(e)), el('span', 'knip', vakKaal(e.vak) || ' ')), el('span', 'merkvak', el('span', 'merkje s-' + soort.toLowerCase(), soort)), el('b', 'lijstdag', hoofd(dagTekst(e.van))), el('span', 'lijststatus', status), x ? el('span', 'vinkplek') : meerKnop(() => taakActies(e), titelTaak(e)));
  if (e.rij?.id !== undefined) rij.dataset.flip = 'k' + e.rij.id;
  return metOpen(metMenu(vakKleur(rij, e.vak), () => x ? [['Openen', () => detailItem(e)]] : taakActies(e)), 'a' + e.id, () => detailItem(e));
}
function kiesBalk(l) {
  const w = l.filter(e => kiesAan.has(e.id)), taken = w.filter(e => e.soort === 'taak'), leer = w.filter(e => isToets(e) && !e.groepTaak), eigen = w.length && w.every(e => e.rij && !e.rij.bron && !e.groepTaak);
  const k = (klas, ic, naam, kan, f) => { const b = knop(klas, f, ikoon(ic), naam); b.disabled = !kan; return b; }, stop = () => { kiesAan = null; };
  return el('div', 'kiesbalk', el('b', '', w.length ? telTekst(w.length, 'ding', 'dingen') + ' aangeduid' : 'Duid iets aan'),
    k('groen', TEKEN.vink, 'Klaar', taken.length, () => doe(async () => { stop(); for (const t of taken) { if (t.groepTaak) { await grKlaar(t); continue; } await bewaarItem('agenda', t.rij, t.rij.bron ? { klaar: true } : { ...t.rij.eigen, klaar: true }); await noteerTaak(t, true); } teken(); toast(telTekst(taken.length, 'ding', 'dingen') + ' klaar.', () => doe(async () => { for (const t of taken) if (!t.groepTaak) { await bewaarItem('agenda', t.rij, t.rij.bron ? { klaar: false } : { ...t.rij.eigen, klaar: false }); await noteerTaak(t, false); } teken(); })); })),
    kanLeren() ? k('blauw', TEKEN.klok, 'Inplannen', leer.length, () => { stop(); planLeren(leer); }) : null,
    k('wit', TEKEN.kalender, 'Verplaats', eigen, () => verplaatsVenster(w)));
}
function verplaatsVenster(l) {
  const d = $('venster'), i = el('input'); i.type = 'date'; i.required = true; i.value = dagSleutel(plusDagen(new Date(l[0].van), 1));
  const f = el('form', '', el('h3', '', `${telTekst(l.length, 'ding', 'dingen')} verplaatsen`), el('label', '', 'Naar welke dag?', i), el('div', 'knoppen', Object.assign(knop('knop', null, 'Verplaats'), { type: 'submit' }), knop('knop stil', () => d.close(), 'Annuleer'))); f.querySelector('h3').id = 'vtitel';
  f.onsubmit = e => { e.preventDefault(); d.close(); kiesAan = null; doe(async () => { for (const t of l) { const o = new Date(t.van), n = new Date(i.value + 'T12:00'); n.setHours(o.getHours(), o.getMinutes(), 0, 0); const v = n - o; await bewaarItem('agenda', t.rij, { ...t.rij.eigen, van: n.toISOString(), ...(t.tot ? { tot: new Date(+new Date(t.tot) + v).toISOString() } : {}) }); } teken(); toast('Verplaatst.'); }); };
  d.replaceChildren(f); toonDialoog(d);
}

// ---------- leren inplannen ----------
// Leerblokken staan in je instellingen: { id, t: taak, van, min }.
const leerPlan = () => ({ weekend: true, laat: true, pauze: true, ...inst.leerplan });
const duurKort = m => m < 60 ? `${m} min` : `${Math.floor(m / 60)} u${m % 60 ? ' ' + String(m % 60).padStart(2, '0') : ''}`;
const leerDoel = t => inst.leerdoel?.[t.id] || (t.soort === 'taak' ? 60 : 180);
let leerCache = null;
function leerBlokken() {
  if (!Array.isArray(inst.leerblokken) || !inst.leerblokken.length || !kanLeren()) return [];
  if (leerCache?.bron === inst.leerblokken && leerCache.rijen === rijen && Date.now() - leerCache.t < 200) return leerCache.uit;
  const per = new Map(zichtbareAgenda().map(e => [e.id, e])), uit = inst.leerblokken.map(l => ({ ...l, taak: per.get(l.t) })).filter(l => l.taak && !l.taak.klaar).sort((a, b) => a.van.localeCompare(b.van));
  leerCache = { bron: inst.leerblokken, rijen, t: Date.now(), uit }; return uit;
}
// Toetsen en examens die nog komen, eerst wat het dichtst is.
function leerTaken() {
  const nu = new Date(), exp = aan('examens') ? examenPeriodes() : [], gezien = new Set();
  return zichtbareAgenda().filter(e => { const x = alsExamen(e, exp); if (!(x || e.soort === 'taak' && soortTaak(e) === 'Toets') || e.klaar || e.groepTaak || new Date(e.van) <= nu || new Date(e.van) - nu > 45 * 864e5) return false; const s = x ? 'x' + e.vak : e.id; if (gezien.has(s)) return false; gezien.add(s); return true; });
}
const geplandVoor = id => leerBlokken().filter(l => l.t === id && new Date(l.van) > new Date()).reduce((a, l) => a + l.min, 0);
function bewaarLeer(l, tekst, terug) {
  const grens = plusDagen(new Date(), -30).toISOString(), was = inst.leerblokken || [];
  inst.leerblokken = l.filter(b => b.van > grens).map(({ id, t, van, min }) => ({ id, t, van, min })); teken();
  bewaarInst({ leerblokken: inst.leerblokken }).then(() => { if (tekst) toast(tekst, terug === false ? null : () => bewaarLeer(was)); }, e => { inst.leerblokken = was; teken(); meldFout('Niet bewaard: ' + e.message); });
}
const bezetOp = (d, zonder) => { const x = dagInhoud(d); return [...x.blokken.filter(b => !(b.leer && b.leer.id === zonder)).map(b => ({ van: b.van, tot: b.tot, b }))]; };
// Wanneer is de school uit op die dag? 0 = geen lessen.
const schoolUit = blokken => Math.max(0, ...blokken.filter(schoolBlok_).map(b => b.tot));
// Eerste vrije moment op een dag: drie kwartier na je laatste les, en 's middags pas na het eten.
function vrijMoment(d, min, extra = [], zonder = null) {
  const p = leerPlan(), dag = new Date(d).getDay(), we = dag === 0 || dag === 6; if (we && !p.weekend) return null;
  const vrij = we || !!vrijOp(d), marge = p.pauze ? 10 : 0, bezet = [...bezetOp(d, zonder), ...extra], uitles = schoolUit(bezet.filter(x => x.b).map(x => x.b)), eind = p.laat ? 21 * 60 : 22 * 60;
  let m = uitles ? Math.max(13 * 60, Math.ceil((uitles + 45) / 15) * 15) : vrij ? 14 * 60 : 16 * 60; if (isVandaag(d)) m = Math.max(m, Math.ceil((nuMin() + 10) / 15) * 15);
  for (; m + min <= eind; m += 15) if (!bezet.some(x => m < x.tot + marge && m + min > x.van - marge)) return m;
  return null;
}
const opDagTekst = d => (inDagen(d) < 2 ? '' : 'op ') + dagTekst(d);
const opUur = (d, m) => { const x = dag0(d); x.setHours(0, m, 0, 0); return x.toISOString(); };
// Verdeelt het leren over de dagen ervoor: korte blokken, gespreid, nooit over iets anders heen.
function maakPlan(taken) {
  const nieuw_ = [], last = new Map(), nu = dag0(new Date()); let tekort = 0;
  for (const l of leerBlokken()) { const k = dagSleutel(l.van); last.set(k, (last.get(k) || 0) + l.min); }
  for (const t of taken) {
    let rest = leerDoel(t) - Math.round(geleerdVoor(t.id) / 60) - geplandVoor(t.id); if (rest < 10) continue;
    const dagen = [], eigen = new Set(leerBlokken().filter(l => l.t === t.id).map(l => dagSleutel(l.van))); for (let d = new Date(nu); d < dag0(t.van) && dagen.length < 14; d = plusDagen(d, 1)) dagen.push(new Date(d));
    if (dagen.length > 7) dagen.splice(0, dagen.length - 7); // niet te vroeg beginnen
    while (rest >= 10) {
      const min = rest <= 55 ? Math.max(15, Math.ceil(rest / 5) * 5) : 40;
      const kies = dagen.map(d => { const k = dagSleutel(d), m = vrijMoment(d, min, nieuw_.filter(l => dagSleutel(l.van) === k).map(l => ({ van: minuten(l.van), tot: minuten(l.van) + l.min }))); return m === null ? null : { d, k, m, w: (eigen.has(k) ? 1000 : 0) + (last.get(k) || 0) }; }).filter(Boolean).sort((a, b) => a.w - b.w || a.d - b.d)[0];
      if (!kies || (last.get(kies.k) || 0) >= 180) { tekort += rest; break; }
      nieuw_.push({ id: crypto.randomUUID(), t: t.id, van: opUur(kies.d, kies.m), min }); eigen.add(kies.k); last.set(kies.k, (last.get(kies.k) || 0) + min); rest -= min;
    }
  }
  return { nieuw: nieuw_, tekort };
}
function planLeren(taken) {
  const { nieuw: n, tekort } = maakPlan(taken); if (!n.length) { teken(); return toast(tekort ? 'Geen vrije plaats gevonden. Verplaats iets of laat het weekend toe.' : 'Hiervoor staat al genoeg gepland.'); }
  bewaarLeer([...(inst.leerblokken || []), ...n], telTekst(n.length, 'leerblok', 'leerblokken') + ' gezet' + (tekort ? ', niet alles paste.' : '.'));
}
const leerActies = l => [kanLeren() && !timer() && ['Nu leren', () => leerNu(l.taak, l.min)], ['Verplaatsen', () => inplanVenster(l.taak, l)], ['De toets bekijken', () => detailItem(l.taak)], ['Weghalen', () => bewaarLeer(inst.leerblokken.filter(x => x.id !== l.id), 'Leerblok weggehaald.'), true]];
function leerMenu(l) { const n = [...document.querySelectorAll('#scherm [data-open]')].find(x => x.dataset.open === 'a' + l.id); openMenu((n || $('kop')).getBoundingClientRect(), leerActies(l).filter(Boolean), n); }
// Eén blok zetten of verplaatsen, op gsm en laptop.
function inplanVenster(t, blok) {
  const d = $('venster'), nu = dag0(new Date()), dagen = []; for (let x = new Date(nu); x <= dag0(t.van) && dagen.length < 10; x = plusDagen(x, 1)) dagen.push(new Date(x));
  let min = blok?.min || Math.min(40, Math.max(15, leerDoel(t) - geplandVoor(t.id))), dag = blok ? dag0(blok.van) : dagen.find(x => vrijMoment(x, min) !== null) || dagen[0], zelf = !!blok;
  const tijd = el('input'); tijd.type = 'time'; tijd.required = true; tijd.step = 300; tijd.oninput = () => { zelf = true; stel(); };
  const stelTijd = () => { if (!zelf) tijd.value = klok(vrijMoment(dag, min) ?? 17 * 60); }; tijd.value = blok ? klok(minuten(blok.van)) : ''; stelTijd();
  const dagRij = el('div', 'kiesrij'), minRij = el('div', 'seg'), zegt = el('p', 'mut'); zegt.setAttribute('role', 'status');
  const m0 = () => { const [u, m] = tijd.value.split(':').map(Number); return u * 60 + m; };
  function stel() {
    dagRij.replaceChildren(...dagen.map(x => { const k = knop('dagkies' + (+x === +dag ? ' aan' : ''), () => { dag = x; stelTijd(); stel(); }, el('span', '', x.toLocaleDateString('nl-BE', { weekday: 'short' })), el('b', '', x.getDate())); k.setAttribute('aria-pressed', +x === +dag); k.setAttribute('aria-label', volDatum(x)); return k; }));
    minRij.replaceChildren(...[...new Set([25, 40, 60, 90, min])].sort((a, b) => a - b).map(n => { const k = knop('', () => { min = n; stelTijd(); stel(); }, n + ' min'); k.setAttribute('aria-pressed', n === min); return k; }));
    const b = tijd.value ? bezetOp(dag, blok?.id).find(x => m0() < x.tot && m0() + min > x.van) : null; zegt.textContent = b ? `Dan heb je al iets: ${blokNaam(b.b)}.` : '';
  }
  stel();
  const f = el('form', 'inplan', el('h3', '', blok ? 'Leerblok verplaatsen' : 'Leren inplannen'), el('p', 'mut', [vakKaal(t.vak), titelTaak(t), dagTekst(t.van)].filter(Boolean).join(', ')), el('div', 'veldgroep', el('b', '', 'Dag'), dagRij), el('div', 'veldgroep', el('b', '', 'Hoelang'), minRij), el('label', '', 'Om hoe laat', tijd), zegt, el('div', 'knoppen', Object.assign(knop('knop', null, blok ? 'Verplaats' : 'Zet in mijn week'), { type: 'submit' }), knop('knop stil', () => d.close(), 'Annuleer')));
  f.querySelector('h3').id = 'vtitel';
  f.onsubmit = e => { e.preventDefault(); const van = opUur(dag, m0()); if (new Date(van) < new Date() && !blok) { zegt.textContent = 'Dat uur is al voorbij. Kies een later moment.'; return schud(tijd); } d.close(); bewaarLeer([...(inst.leerblokken || []).filter(x => x.id !== blok?.id), { id: blok?.id || crypto.randomUUID(), t: t.id, van, min }], `Leren ${opDagTekst(van)} om ${uur(van)}.`); };
  d.replaceChildren(f); toonDialoog(d);
}
function plannerBeeld() {
  const taken = leerTaken(), start = weekStart(), dagen = Array.from({ length: 7 }, (_, i) => plusDagen(start, i)), p = leerPlan(), mijn = leerBlokken(), eindWeek = plusDagen(start, 7), hier = mijn.filter(l => new Date(l.van) >= start && new Date(l.van) < eindWeek);
  const inhoud = dagen.map(d => ({ d, ...dagInhoud(d) })), avond = inhoud.flatMap(x => x.blokken.filter(b => b.leer)), begin = inhoud.map(x => { const uit = schoolUit(x.blokken), we = x.d.getDay() % 6 === 0; return uit ? Math.floor(uit / 60) * 60 : we && !p.weekend ? 16 * 60 : we || x.vrij ? 10 * 60 : 16 * 60; });
  const van = Math.min(16 * 60, ...begin, ...hier.map(l => Math.floor(minuten(l.van) / 60) * 60)), tot = Math.max(p.laat ? 21 * 60 : 22 * 60, ...avond.filter(b => b.leer).map(b => Math.ceil(b.tot / 60) * 60)), ruimte = innerHeight - 32 - ($('kop').offsetHeight || 112) - 22 - 56 - 100, H = Math.max(48, Math.min(104, ruimte / ((tot - van) / 60))), y = m => (Math.max(van, Math.min(tot, m)) - van) / 60 * H;
  const kaarten = taken.map(t => {
    const g = Math.round(geleerdVoor(t.id) / 60), doel = leerDoel(t), gepland = geplandVoor(t.id), stap = n => { const w = Math.max(15, Math.min(1200, doel + n)); inst.leerdoel = { ...inst.leerdoel, [t.id]: w }; teken(); clearTimeout(stap.t); leerDoelBewaar(); };
    const st = (n, naam, teken_n) => { const k = knop('stapje', () => stap(n), teken_n); k.setAttribute('aria-label', naam); k.dataset.blijf = 'd' + n + t.id; return k; };
    const k = el('div', 'leerkaart', el('button', 'leergreep', vakTegel(t.vak || t.naam, false), el('span', 'groei', el('b', '', vakKaal(t.vak) || titelTaak(t)), el('span', '', [t.vak && (t.soort === 'taak' ? titelTaak(t) : 'Examen'), dagTekst(t.van)].filter(Boolean).join(', '))), ikoon('M9 6h.1M15 6h.1M9 12h.1M15 12h.1M9 18h.1M15 18h.1')), el('span', 'leerbalk', Object.assign(el('i', 'plan'), { style: `width:${Math.min(100, (g + gepland) / doel * 100)}%` }), Object.assign(el('i'), { style: `width:${Math.min(100, g / doel * 100)}%` })), el('div', 'leerdoel', el('span', 'groei', g ? `${duurKort(g)} van ${duurKort(doel)}` : `Nog niets van ${duurKort(doel)}`), st(-15, 'Kwartier minder', '−'), st(15, 'Kwartier meer', '+')));
    const greep = k.querySelector('.leergreep'); greep.type = 'button'; greep.setAttribute('aria-label', `Leren voor ${vakKaal(t.vak) || titelTaak(t)} inplannen`); sleepLeer(greep, () => ({ t: t.id, taak: t, min: Math.min(60, Math.max(20, Math.min(40, doel - g - gepland > 0 ? doel - g - gepland : 40))) }), () => inplanVenster(t)); return vakKleur(k, t.vak || t.naam);
  });
  const veld = el('div', 'planveld'); veld.style.height = y(tot) + 'px'; Object.assign(veld.dataset, { van, uur: H });
  const as = el('div', 'planas'); for (let m = van; m <= tot; m += 60) { const s = el('span', '', klok(m)); s.style.top = y(m) + 'px'; as.append(s); }
  inhoud.forEach((x, i) => {
    const kol = el('div', 'plankol' + (isVandaag(x.d) ? ' nu' : '') + (x.d < dag0(new Date()) ? ' weg' : '')); kol.dataset.dag = +x.d;
    const uit = schoolUit(x.blokken), vak = x.blokken.filter(b => !schoolBlok_(b) && b.tot > van && b.van < tot), plek = banen(vak);
    if (uit > van) { const q = el('span', 'planbezet planschool', el('b', '', 'School'), el('span', '', 'tot ' + klok(uit))); Object.assign(q.style, { top: 0, left: 0, width: '100%', height: y(uit) + 'px' }); q.classList.toggle('kort', y(uit) < 44); kol.append(q); }
    kol.dataset.uit = uit;
    for (const b of vak) {
      const { baan, n } = plek.get(b), top = y(b.van), hoog = Math.max(26, y(b.tot) - top - 3); let q;
      if (b.leer) { q = el('button', 'planblok' + (new Date(b.leer.van) < new Date() ? ' weg' : '') + (hoog < 40 ? ' laag' : ''), vakTegel(b.les.vak || b.les.naam, false), el('b', '', b.leer.min, el('span', '', ' min'))); q.type = 'button'; vakKleur(q, b.les.vak || b.les.naam); q.setAttribute('aria-label', `${blokNaam(b)}, ${hoofd(dagTekst(b.leer.van))} ${klok(b.van)}, ${b.leer.min} minuten`); q.dataset.tip = `${blokNaam(b)}, ${klok(b.van)}`; q.dataset.flip = 'L' + b.leer.id; metMenu(q, () => leerActies(b.leer)); metOpen(q, 'a' + b.leer.id, () => leerMenu(b.leer)); sleepLeer(q, () => b.leer, () => openMenu(q.getBoundingClientRect(), leerActies(b.leer).filter(Boolean), q)); }
      else { q = el('span', 'planbezet', el('b', '', naamBlok(b))); q.dataset.tip = `${naamBlok(b)}, ${klok(b.van)} tot ${klok(b.tot)}`; }
      Object.assign(q.style, { top: top + 'px', height: hoog + 'px', left: baan / n * 100 + '%', width: 100 / n + '%' }); kol.append(q);
    }
    if (isVandaag(x.d) && nuMin() > van && nuMin() < tot) { const l = el('i', 'plannu'); l.style.top = y(nuMin()) + 'px'; kol.append(l); }
    veld.append(kol);
  });
  const koppen = el('div', 'plankoppen', ...dagen.map(d => el('b', isVandaag(d) ? 'nu' : '', `${d.toLocaleDateString('nl-BE', { weekday: 'short' })} ${d.getDate()}`))), nogTeZetten = taken.filter(t => dag0(t.van) > dag0(new Date())).reduce((a, t) => a + Math.max(0, leerDoel(t) - Math.round(geleerdVoor(t.id) / 60) - geplandVoor(t.id)), 0), komend = mijn.filter(l => new Date(l.van) > new Date()).length;
  const balk = el('div', 'planbalk', el('div', 'groei', el('b', '', komend ? telTekst(komend, 'leerblok staat', 'leerblokken staan') + ' klaar' : taken.length ? 'Nog niets gepland' : 'Geen toetsen op komst'), el('span', '', nogTeZetten >= 10 ? `Nog ${duurKort(nogTeZetten)} te plannen. Grijs is bezet, daar plant Gradus niets.` : 'Sleep een blok om het te verplaatsen.')),
    komend ? knop('stil', () => { const nu = new Date().toISOString(); bewaarLeer(inst.leerblokken.filter(l => l.van <= nu), 'Alles gewist.'); }, 'Alles wissen') : null, nogTeZetten >= 10 ? knop('', () => planLeren(taken.filter(t => dag0(t.van) > dag0(new Date()))), 'Plan voor mij') : null);
  return el('div', 'planner', el('div', 'planlinks', el('div', 'deelkop', el('h3', '', 'Te leren'), taken.length ? el('span', '', 'sleep naar je week') : null), ...(kaarten.length ? kaarten : [el('p', 'stil_', 'Zodra er een toets in je agenda staat, kan je hier het leren plannen.'), knop('knop stil', () => bewerk('agenda', null, { soort: 'taak', type: 'Toets' }), '+ Toets')])), el('div', 'planrechts', el('span'), koppen, as, veld, el('span'), balk));
}
let leerDoelTijd; const leerDoelBewaar = () => { clearTimeout(leerDoelTijd); leerDoelTijd = setTimeout(() => bewaarInst({ leerdoel: inst.leerdoel }).catch(e => meldFout('Niet bewaard: ' + e.message)), 700); };
// Slepen naar een dag en uur, op het kwartier. Zonder slepen is het een gewone klik.
function sleepLeer(n, wat, klik) {
  n.addEventListener('pointerdown', e => {
    if (e.button) return; const x0 = e.clientX, y0 = e.clientY, r = n.getBoundingClientRect(); let s = null;
    const beweeg = ev => {
      if (!s) { if (Math.hypot(ev.clientX - x0, ev.clientY - y0) < 6) return; const w = wat(), veld = $('scherm').querySelector('.planveld'), H = +veld.dataset.uur, spook = el('div', 'planspook', vakTegel(w.taak.vak || w.taak.naam, false), el('b', '', w.min + ' min')); vakKleur(spook, w.taak.vak || w.taak.naam); spook.style.width = veld.querySelector('.plankol').offsetWidth + 'px'; spook.style.height = Math.max(26, w.min / 60 * H - 3) + 'px'; document.body.append(spook); s = { w, veld, H, spook, dy: w.id ? e.clientY - r.top : 18, dx: w.id ? e.clientX - r.left : spook.offsetWidth / 2, plek: null }; document.documentElement.classList.add('sleept'); n.classList.add('gepakt'); tipWeg(); }
      ev.preventDefault(); const kol = [...s.veld.children].find(k => { const q = k.getBoundingClientRect(); return ev.clientX >= q.left && ev.clientX <= q.right && ev.clientY >= q.top - 40 && ev.clientY <= q.bottom + 30; }); s.plek = null;
      if (kol && !kol.classList.contains('weg')) { const q = kol.getBoundingClientRect(), m = Math.max(+s.veld.dataset.van, +kol.dataset.uit, Math.round((+s.veld.dataset.van + (ev.clientY - s.dy - q.top) / s.H * 60) / 15) * 15), van = opUur(new Date(+kol.dataset.dag), m); if (new Date(van) > new Date()) { s.plek = van; s.spook.style.transform = `translate(${q.left}px,${q.top + (m - s.veld.dataset.van) / 60 * s.H}px)`; s.spook.querySelector('b').textContent = klok(m); } }
      s.spook.classList.toggle('kan', !!s.plek); if (!s.plek) { s.spook.style.transform = `translate(${ev.clientX - s.dx}px,${ev.clientY - s.dy}px)`; s.spook.querySelector('b').textContent = s.w.min + ' min'; }
    };
    const los = ev => { removeEventListener('pointermove', beweeg); removeEventListener('pointerup', los); removeEventListener('pointercancel', los); removeEventListener('keydown', esc, true); if (!s) return; document.documentElement.classList.remove('sleept'); n.classList.remove('gepakt'); s.spook.remove(); n._sleep = performance.now(); if (ev.type === 'pointerup' && s.plek) { const { w, plek } = s; bewaarLeer([...(inst.leerblokken || []).filter(x => x.id !== w.id), { id: w.id || crypto.randomUUID(), t: w.t, van: plek, min: w.min }], w.id ? 'Verplaatst.' : `Leren ${opDagTekst(plek)} om ${uur(plek)}.`); } };
    const esc = ev => { if (ev.key === 'Escape' && s) { ev.stopPropagation(); los({ type: 'weg' }); } };
    addEventListener('pointermove', beweeg, { passive: false }); addEventListener('pointerup', los); addEventListener('pointercancel', los); addEventListener('keydown', esc, true);
  });
  n.onclick = () => { if (performance.now() - (n._sleep || -999) > 250) klik(); };
}
// Vandaag: wat je vandaag nog wou leren.
const leerVandaag = () => { const l = leerBlokken().filter(b => +dag0(b.van) === +dag0(new Date()) && +new Date(b.van) + b.min * 6e4 > Date.now()); return l.length ? deel('Leren', duurKort(l.reduce((a, b) => a + b.min, 0)), ...l.map(b => rij_(vakTegel(b.taak.vak || b.taak.naam), vakKaal(b.taak.vak) || titelTaak(b.taak), `${uur(b.van)}, ${b.min} minuten`, knop('knop stil klein', () => leerNu(b.taak, b.min), 'Start')))) : null; };
addEventListener('resize', (() => { let t; return () => { clearTimeout(t); t = setTimeout(() => { if (typeof geladen !== 'undefined' && geladen && scherm === 'agenda' && !smal() && !document.querySelector('dialog[open]') && !$('scherm').contains(document.activeElement?.matches?.('textarea,input') ? document.activeElement : null)) tekenInhoud(); }, 150); }; })());
