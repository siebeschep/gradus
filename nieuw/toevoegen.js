// Toevoegen en aanpassen: één venster met tabbladen voor een toets, taak, punt of afspraak. Ook de formulieren in Samen gebruiken deze vorm.
// Wordt vóór app.js geladen: hier staan enkel functies.
const NFKLEUR = { toets: '#8FD3FF', taak: '#8FD3FF', punt: '#5BE08A', afspraak: '#8FD3FF' };
const NFNAAM = { toets: ['Toets', 'Nieuwe toets', 'M4 20l4-1L19.500 7.500l-3-3L5 16zM14 7l3 3'], taak: ['Taak', 'Nieuwe taak', 'M5 5h14v14H5zM8.500 12l2.500 2.500 4.500-5'], punt: ['Punt', 'Nieuw punt', 'M5 19v-7M12 19V5M19 19v-5'], afspraak: ['Afspraak', 'Nieuwe afspraak', 'M5 6h14v14H5zM5 10.500h14M9 3.500V7M15 3.500V7'] };
const NFSOORT = [['afspraak', 'Afspraak'], ['activiteit', 'Activiteit'], ['examen', 'Examen'], ['les', 'Les'], ['vrij', 'Vrije dag'], ['algemeen', 'Algemeen']];
const nfTijd = m => klok(Math.max(0, Math.min(1439, m))), nfMin = t => { const m = /^(\d{1,2}):(\d{2})/.exec(t || ''); return m ? +m[1] * 60 + +m[2] : null; };
const nfOp = (d, t) => { const x = dag0(d); x.setHours(0, nfMin(t) ?? 0, 0, 0); return x.toISOString(); };
const nfDag = d => new Date(d).toLocaleDateString('nl-BE', { weekday: 'long', day: 'numeric', month: 'long' });

// ---------- bouwstenen ----------
const nfVeld = (naam, ...n) => { const v = el('div', 'nfveld', naam ? el('span', 'nfnaam', naam) : null, ...n); if (naam) { const i = v.querySelector('input,textarea'); if (i && !i.getAttribute('aria-label')) i.setAttribute('aria-label', naam); } return v; };
const nfTekst = (waarde, extra, zet) => { const i = el('input', 'nfin'); Object.assign(i, { type: 'text', autocomplete: 'off', maxLength: 200, value: waarde || '', ...extra }); i.oninput = () => { i.closest('.nfveld')?.nfGoed?.(); zet(i.value); }; return i; };
// Een uur: op gsm het wieltje van je toestel, op laptop gewoon typen (1630, 16u30 of 16:30). Altijd in 24 uur.
const nfLeesUur = t => { const m = /^(\d{1,2})(?:\s*[:u.h]\s*(\d{0,2})|(\d{2}))?\s*$/i.exec(t.trim()); if (!m) return ''; const u = +m[1], n = +(m[2] || m[3] || 0); return u < 24 && n < 60 ? nfTijd(u * 60 + n) : ''; };
function nfUurIn(waarde, zet) {
  const i = el('input', 'nfin nfuur'); if (!muis()) { Object.assign(i, { type: 'time', step: 300, value: waarde || '' }); i.oninput = () => { i.closest('.nfveld')?.nfGoed?.(); zet(i.value); }; return i; }
  Object.assign(i, { type: 'text', autocomplete: 'off', maxLength: 6, placeholder: '16:00', value: waarde || '' }); const stap = n => { const m = nfMin(nfLeesUur(i.value)); if (m === null) return; i.value = nfTijd((Math.round(m / 5) * 5 + n + 1440) % 1440); zet(i.value); };
  i.oninput = () => { i.closest('.nfveld')?.nfGoed?.(); const t = nfLeesUur(i.value); if (t || !i.value.trim()) zet(t); }; i.onfocus = () => i.select(); i.onblur = () => { i.value = nfLeesUur(i.value) || ''; zet(i.value); }; i.onkeydown = e => { if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); stap(e.key === 'ArrowUp' ? 5 : -5); } }; return i;
}
const nfUur = (naam, waarde, zet) => nfVeld(naam, nfUurIn(waarde, zet));
function nfSchakel(naam, sub, aan_, zet) {
  const s = el('small', '', sub || ''), k = knop('gschakel nfschakel', () => { const v = k.getAttribute('aria-checked') !== 'true'; k.setAttribute('aria-checked', v); zet(v); }, el('span', 'groei', el('span', '', naam), s), el('i', 'schuifje'));
  k.setAttribute('role', 'switch'); k.setAttribute('aria-checked', !!aan_); s.hidden = !sub; k.zegt = t => { s.textContent = t || ''; s.hidden = !t; }; return k;
}
// 26: een fout staat bij het veld zelf. kijk = geeft de fout, of '' als het klopt: zodra dat zo is, verdwijnt ze.
let nfFoutNr = 0;
function nfMerk(veld, tekst, kijk, welk) {
  const l = [...veld.querySelectorAll('input:not([type=checkbox]),textarea,select')], doel = welk ? welk(l) : l.length ? l : [veld]; let n = [...veld.children].find(x => x.classList.contains('nfmis'));
  if (!n) { n = el('small', 'nfmis'); n.id = 'nfmis' + ++nfFoutNr; veld.append(n); } n.textContent = tekst; veld.classList.add('mis_'); if (!l.length) veld.setAttribute('role', 'group');
  for (const i of doel) { i.setAttribute('aria-invalid', 'true'); i.setAttribute('aria-describedby', n.id); }
  const weg = () => { n.remove(); veld.classList.remove('mis_'); veld.nfGoed = null; for (const i of doel) { i.removeAttribute('aria-invalid'); i.removeAttribute('aria-describedby'); } };
  veld.nfGoed = kijk ? () => queueMicrotask(() => { if (!n.isConnected) return; const t = kijk(); if (t) n.textContent = t; else weg(); }) : weg;
}
// Toont alle fouten tegelijk en gaat naar de eerste. Klopt alles, dan is het antwoord ja.
function nfKlopt(...regels) {
  const mis = regels.filter(Boolean).map(([veld, kijk, welk]) => [veld, kijk(), kijk, welk]).filter(x => x[0] && x[1]).sort((a, b) => a[0].compareDocumentPosition(b[0]) & 4 ? -1 : 1); for (const [veld] of regels.filter(Boolean)) if (veld && !mis.some(x => x[0] === veld)) veld.nfGoed?.();
  if (!mis.length) return true; mis.forEach(x => nfMerk(...x)); const veld = mis[0][0], n = veld.querySelector('.nfmis'); n.setAttribute('role', 'alert'); veld.scrollIntoView({ block: 'nearest', behavior: rustig() ? 'auto' : 'smooth' }); mis.forEach(x => schud(x[0]));
  const i = veld.querySelector('input,textarea') || veld.querySelector('button'); if (i && muis()) i.focus({ preventScroll: true }); return false;
}
const nfFout = (veld, tekst, kijk) => { nfMerk(veld, tekst, kijk); return nfKlopt([veld, () => tekst]) || false; };
// Een maand om een dag in te kiezen.
function nfKalender({ dag, min, merk = () => '', kies }) {
  let m = new Date(dag || min || new Date()); m = new Date(m.getFullYear(), m.getMonth(), 1); const v = el('div', 'nfkal'), nu = dag0(new Date());
  const toon = kant => {
    const stap = (n, naam, d) => { const k = knop('nfkalpijl', () => { m = new Date(m.getFullYear(), m.getMonth() + n, 1); toon(n); }, ikoon(d)); k.setAttribute('aria-label', naam); return k; }, begin = plusDagen(m, -((m.getDay() + 6) % 7)), rooster = el('div', 'nfkaldagen');
    for (const x of ['ma', 'di', 'wo', 'do', 'vr', 'za', 'zo']) rooster.append(el('small', '', x));
    const rijen_ = Math.ceil(((m.getDay() + 6) % 7 + new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate()) / 7);
    for (let i = 0; i < rijen_ * 7; i++) {
      const d = plusDagen(begin, i); if (d.getMonth() !== m.getMonth()) { rooster.append(el('span', '')); continue; }
      const k = knop([+d === +nu ? 'nu' : '', dag && +dag0(dag) === +d ? 'aan' : '', vrijOp(d) || [0, 6].includes(d.getDay()) ? 'vrij_' : '', merk(d) ? 'merk_' : ''].filter(Boolean).join(' '), () => { dag = d; kies(d); toon(); }, String(d.getDate())); k.disabled = !!min && d < dag0(min); k.setAttribute('aria-pressed', !!dag && +dag0(dag) === +d); zegNaam(k, nfDag(d), merk(d)); rooster.append(k);
    }
    v.replaceChildren(el('div', 'nfkalkop', stap(-1, 'Vorige maand', 'M15 5l-7 7 7 7'), el('b', '', hoofd(m.toLocaleDateString('nl-BE', { month: 'long', year: 'numeric' }))), stap(1, 'Volgende maand', 'M9 5l7 7-7 7')), rooster);
    if (kant && !rustig()) rooster.animate([{ opacity: .2, transform: `translateX(${kant * 24}px)` }, { opacity: 1, transform: 'none' }], { duration: SNEL, easing: FOTOVEER });
  };
  v.zet = d => { dag = d; if (d) m = new Date(new Date(d).getFullYear(), new Date(d).getMonth(), 1); toon(); }; toon(); return v;
}
const nfDagKnop = (d, aan_, f) => { const mnd = d.getMonth() !== new Date().getMonth(), k = knop('dagkies' + (aan_ ? ' aan' : ''), f, el('span', '', d.toLocaleDateString('nl-BE', { weekday: 'short' }).replace('.', '')), el('b', mnd ? 'lang_' : '', mnd ? `${d.getDate()}/${d.getMonth() + 1}` : d.getDate())); k.setAttribute('aria-pressed', aan_); return zegNaam(k, nfDag(d)); };
// Vijf dagen om snel te kiezen, en "Kies" voor de hele kalender. dagen: () => Date[]
function nfDagen({ dag, dagen, min, merk, kies, leeg }) {
  const rij = el('div', 'nfdagen'); let open = false; const kal = nfKalender({ dag, min, merk, kies: d => { dag = d; klap.zet(open = false); toon(); kies(d); } }), klap = nfKlap(false, kal);
  const toon = () => {
    let l = dagen().map(dag0); if (dag && !l.some(d => +d === +dag0(dag))) { l = l.slice(0, 4); l.push(dag0(dag)); l.sort((a, b) => a - b); }
    const meer = knop('nfkies' + (open ? ' aan' : ''), () => { open = !open; if (open) kal.zet(dag); klap.zet(open); toon(); if (open) setTimeout(() => klap.scrollIntoView({ block: 'nearest', behavior: rustig() ? 'auto' : 'smooth' }), 180); }, open ? 'Sluit' : 'Kies'); meer.setAttribute('aria-expanded', open); meer.setAttribute('aria-label', open ? 'Sluit de kalender' : 'Kies een andere dag');
    rij.replaceChildren(...l.map(d => { const aan_ = !!dag && +d === +dag0(dag); return nfDagKnop(d, aan_, () => { dag = aan_ && leeg ? null : d; if (open) klap.zet(open = false); toon(); kies(dag); }); }), meer);
  };
  toon(); const v = el('div', 'nfdagvak', rij, klap); v.zet = d => { dag = d; toon(); }; return v;
}
const nfVolgende = (n, goed = () => true, van = 0) => { const uit = [], nu = dag0(new Date()); for (let i = van; uit.length < n && i < 90; i++) { const d = plusDagen(nu, i); if (goed(d)) uit.push(d); } return uit; };
const nfSchooldag = d => ![0, 6].includes(d.getDay()) && !vrijOp(d);

// ---------- lessen en vakken ----------
// De les van een vak op een dag: twee uur na elkaar tellen als één.
const nfLesOp = (vak, d) => { if (!vak) return null; const s = vakSleutel(vak); return dagInhoud(d).blokken.find(b => !b.leer && b.les?.soort === 'les' && vakSleutel(b.les.vak) === s) || null; };
function nfLessen(vak, n) { const uit = [], nu = dag0(new Date()); if (vak) for (let i = 0; i < 60 && uit.length < n; i++) { const d = plusDagen(nu, i), b = nfLesOp(vak, d); if (b && (i || b.van > nuMin())) uit.push({ d, van: klok(b.van), tot: klok(b.tot), les: b.les }); } return uit; }
// Eerst het vak dat je nu of net had: daar krijg je meestal iets voor op.
function nfVakken() {
  const uit = new Map(), zet = v => { if (typeof v === 'string' && v.trim() && !uit.has(vakSleutel(v))) uit.set(vakSleutel(v), v); }, nu = nuMin(), lessen_ = d => dagInhoud(d).blokken.filter(b => !b.leer && b.les?.soort === 'les');
  const l = lessen_(new Date()); for (const b of l.filter(b => b.van <= nu).reverse()) zet(b.les.vak); for (const b of l) zet(b.les.vak);
  for (const d of nfVolgende(3, nfSchooldag, 1)) for (const b of lessen_(d)) zet(b.les.vak); for (const v of vakGroepen().mijn) zet(v); for (const v of uniekeWaarden('vak')) zet(v); return [...uit.values()];
}
function nfVakKeuze(vak, kies) {
  const alle = nfVakken(), rij = el('div', 'nfvakken'), lijst_ = el('div', 'nfvaklijst'), gekozen = el('b', 'nfgekozen knip'), aantal = smal() ? 5 : 7, mijn = new Set(vakGroepen().mijn.map(vakSleutel)), hoofdvakken = alle.filter(v => mijn.has(vakSleutel(v))); let open = false, alles = false;
  const neem = v => { vak = vak && v && vakSleutel(vak) === vakSleutel(v) ? '' : v; if (open) klap.zet(open = false); toon(); kies(vak); };
  const eigen = nfTekst('', { placeholder: 'Ander vak typen', maxLength: 80 }, () => {}); eigen.setAttribute('aria-label', 'Ander vak'); eigen.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); if (eigen.value.trim()) neem(eigen.value.trim()); } }; eigen.onblur = () => { const w = eigen.value.trim(); if (open && w && (!vak || vakSleutel(vak) !== vakSleutel(w))) neem(w); };
  const klap = nfKlap(false, lijst_, eigen), is = v => !!vak && vakSleutel(v) === vakSleutel(vak);
  const toon = () => {
    gekozen.textContent = vak ? kortVak(vak) : ''; let l = alle.slice(0, aantal); if (vak && !l.some(is)) l = [vak, ...l.slice(0, aantal - 1)];
    const meer = knop('nfvak nfmeervak', () => { open = !open; klap.zet(open); meer.setAttribute('aria-expanded', open); }, el('span', 'nfpunten', ikoon('M5 12h.1M12 12h.1M19 12h.1'))); meer.setAttribute('aria-label', 'Alle vakken'); meer.setAttribute('aria-expanded', open); if (muis()) meer.dataset.tip = 'Alle vakken';
    rij.replaceChildren(...l.map(v => { const k = knop('nfvak' + (is(v) ? ' aan' : ''), () => neem(v), vakTegel(v)); k.setAttribute('aria-pressed', is(v)); k.setAttribute('aria-label', vakKaal(v)); if (muis()) k.dataset.tip = vakKaal(v); return k; }), meer);
    const kort_ = !alles && hoofdvakken.length > 0 && hoofdvakken.length < alle.length; lijst_.replaceChildren(...(kort_ ? hoofdvakken : alle).map(v => { const k = knop('nfvakrij' + (is(v) ? ' aan' : ''), () => neem(v), vakTegel(v), el('span', 'knip', kortVak(v))); k.setAttribute('aria-pressed', is(v)); return k; }), ...(kort_ ? [knop('nfvakrij nfvakmeer', () => { alles = true; toon(); }, `Nog ${alle.length - hoofdvakken.length} uit Smartschool`)] : []));
  };
  toon(); const n = nfVeld('', el('div', 'nfnaamrij', el('span', 'nfnaam', 'Vak'), gekozen), rij, klap); n.classList.add('nfvakveld'); n.zet = v => { vak = v; toon(); }; return n;
}

// ---------- het venster ----------
// { kleur, titel, sub, tabs: [[id, naam, icoon]], tab, kiesTab, voet, inhoud: [nodes], opslaan, verwijder, bewaar }
function vormVenster(o) {
  const d = $('venster'), titel = el('h3', '', o.titel), sub = el('span', 'nfsub', o.sub || ''), vloei = el('i', 'nfvloei'), sluit = knop('nfsluit', () => sluitRustig(d), ikoon('M6 6l12 12M18 6L6 18')); titel.id = 'vtitel'; const tk = t => (t.length > 16 ? 'lang_' : '') + (/\S{12,}/.test(t) ? ' woord_' : ''); titel.className = tk(o.titel); sluit.setAttribute('aria-label', 'Sluiten'); sub.setAttribute('role', 'status'); vloei.setAttribute('aria-hidden', 'true');
  const schuif = el('i', 'nfschuif'), tabs = o.tabs?.length > 1 ? el('div', 'nftabs', schuif, ...o.tabs.map(([id, naam, ic]) => { const k = knop('', () => { if (id !== nu) o.kiesTab(id); }, ikoon(ic), el('span', '', naam)); k.dataset.id = id; return k; })) : null; let nu = o.tab, kleur = o.kleur;
  const kop = el('header', 'nfkop', vloei, el('div', 'nftitel', el('div', 'groei', titel, sub), sluit), tabs, o.voet ? el('small', 'nfvoet', o.voet) : null), lijf = el('div', 'nflijf', ...o.inhoud);
  const bewaar = el('button', 'knop', o.bewaar || 'Opslaan'), fout_ = el('div', 'nffout'), weg = knop('knop stil nfannuleer', () => sluitRustig(d), o.sluitTekst || 'Annuleer'), rood = o.verwijder ? knop('knop stil rood', o.verwijder, o.verwijderTekst || 'Verwijder') : null;
  const f = el('form', 'nf' + (tabs ? '' : ' zondertabs') + (o.klein ? ' klein_' : ''), kop, lijf, el('div', 'nfonder', o.balk || null, fout_, el('div', 'nfknoppen' + (o.opslaan ? '' : ' enkel_'), rood, weg, o.opslaan ? bewaar : null))); f.noValidate = true; kop.style.background = kopVar(kleur); kop.style.color = tekstOp(kleur);
  const zetTab = () => { if (!tabs) return; for (const k of tabs.querySelectorAll('button')) k.setAttribute('aria-pressed', k.dataset.id === nu); const a = tabs.querySelector('[aria-pressed=true]'); if (a) Object.assign(schuif.style, { width: a.offsetWidth + 'px', height: a.offsetHeight + 'px', transform: `translate(${a.offsetLeft}px,${a.offsetTop}px)` }); };
  for (const wat of ['input', 'click']) f.addEventListener(wat, () => f.querySelectorAll('.nfveld.mis_').forEach(v => v.nfGoed?.())); let bezig = false; f.onsubmit = e => { e.preventDefault(); if (bezig || !o.opslaan) return; fout_.replaceChildren(); const doe_ = o.opslaan(); if (!doe_) return knopTerug(); bezig = true; Promise.resolve(doe_).finally(() => { bezig = false; }); };
  // Een ander tabblad: de nieuwe kleur vloeit open vanaf je vinger, de velden wisselen zacht.
  f.wissel = (n, inhoud) => {
    const was = kleur, ord = o.tabs.map(t => t[0]), kant = Math.sign(ord.indexOf(n.tab) - ord.indexOf(nu)); nu = n.tab; kleur = n.kleur; titel.textContent = n.titel; titel.className = tk(n.titel); zetTab(); lijf.replaceChildren(...inhoud); lijf.scrollTop = 0; fout_.replaceChildren(); nfRand = smal() ? kopVar(kleur) : null; balkKleur();
    if (rustig() || was === kleur) { kop.style.background = kopVar(kleur); return; }
    const r = kop.getBoundingClientRect(), t = laatsteTik && performance.now() - laatsteTik.t < 900 ? laatsteTik : { x: r.left, y: r.top }, x = t.x - r.left, y = t.y - r.top; vloei.style.background = kopVar(kleur); vloei.getAnimations().forEach(a => a.cancel()); const doel = kopVar(kleur);
    vloei.animate([{ clipPath: `circle(0px at ${x}px ${y}px)` }, { clipPath: `circle(${Math.hypot(r.width, r.height)}px at ${x}px ${y}px)` }], { duration: GEWOON, easing: 'cubic-bezier(.4,0,.2,1)' }).onfinish = () => { kop.style.background = doel; vloei.style.background = ''; };
    lijf.animate([{ opacity: 0, transform: smal() ? `translateX(${kant * 26}px)` : `translateY(${kant * 16}px)` }, { opacity: 1, transform: 'none' }], { duration: GEWOON, easing: FOTOVEER });
  };
  f.zegt = t => { if (sub.textContent !== t) sub.textContent = t; };
  lijf.addEventListener('scroll', () => d.dispatchEvent(new Event('scroll')), { passive: true }); // sluit open suggesties
  delete d.dataset.uitleg; delete d.dataset.haal; d._sleutel = ''; d.replaceChildren(f); toonDialoog(d); schuif.style.transition = 'none'; zetTab(); void schuif.offsetWidth; schuif.style.transition = '';
  nfRand = smal() && !o.klein ? kopVar(kleur) : null; balkKleur(); d.addEventListener('close', () => { nfRand = null; balkKleur(); }, { once: true });
  const maat = () => { if (!f.isConnected) return removeEventListener('resize', maat); zetTab(); }; addEventListener('resize', maat); return f;
}

// ---------- toets, taak, punt, afspraak ----------
function toevoegen(soort, item, start = {}) {
  const r = item?.rij, huidig = item || start, keuze = soort === 'punt' ? 'punt' : keuzeVan({ soort: 'taak', ...huidig }), begin = huidig.van ? new Date(huidig.van) : null, einde = huidig.tot ? new Date(huidig.tot) : null;
  const tab0 = keuze === 'punt' ? 'punt' : keuze === 'toets' ? 'toets' : ['taak', 'meebrengen'].includes(keuze) ? 'taak' : 'afspraak', score = leesScore(huidig.score || ''), onderdeel0 = huidig.onderdeel || '';
  const st = { tab: tab0, vak: huidig.vak || '', tekst: (soort === 'punt' ? huidig.titel : huidig.naam) || '', dag: begin && dag0(begin), van: begin && !huidig.heleDag ? klok(minuten(begin)) : '', tot: einde && !huidig.heleDag ? klok(minuten(einde)) : '', dagTot: einde && begin && +dag0(einde) > +dag0(begin) ? dag0(einde) : null, heleDag: !!huidig.heleDag, les: null, tijdZelf: !!begin && !huidig.heleDag, dagZelf: !!begin,
    tas: keuze === 'meebrengen', afs: tab0 === 'afspraak' ? keuze : 'afspraak', lokaal: huidig.lokaal || '', leerkracht: huidig.leerkracht || '', s: score?.s ?? null, max: score?.max ?? null, pw: onderdeel0 ? isProefwerk(onderdeel0) : false, onderdeel: onderdeel0, telt: soort !== 'punt' || !r ? true : !isFormatief(huidig), datum: huidig.datum ? dag0(new Date(huidig.datum.slice(0, 10) + 'T12:00')) : dag0(new Date()), periode: huidig.periode || '', feedback: huidig.feedback || '', leer: (() => { try { return localStorage.getItem('gradus-leerbij') !== '0'; } catch (_) { return true; } })(), leerMin: 180, meer: false };
  let form = null, V = {}; const d = $('venster'), nieuw_ = !r;
  const tabs = (nieuw_ ? ['toets', 'taak', !isHoger() && aan('punten') && 'punt', 'afspraak'] : tab0 === 'punt' ? [] : ['toets', 'taak', 'afspraak']).filter(t => t && (t === 'punt' || aan('agenda')));
  const titel = () => nieuw_ ? NFNAAM[st.tab][1] : NFNAAM[st.tab][0] + ' aanpassen', metVak = () => st.tab !== 'afspraak' || ['les', 'examen'].includes(st.afs);

  // Eén zin bovenaan die altijd zegt wat je gaat opslaan.
  function samenvatting() {
    const vak = metVak() && st.vak ? vakKaal(st.vak) : ''; let w = '';
    if (st.tab === 'punt') w = st.s !== null && st.max ? `${cijf(st.s)} op ${cijf(st.max)}` : '';
    else if (st.dag) { w = nfDag(st.dag); if (st.tab === 'afspraak' && st.heleDag) { if (st.dagTot && st.dagTot > st.dag) w += ' tot ' + nfDag(st.dagTot); } else if (st.van && (st.tab !== 'taak' || st.tijdZelf)) w += ' om ' + st.van; }
    form?.zegt(hoofd([vak, w].filter(Boolean).join(', ') || (st.tab === 'afspraak' ? 'In je agenda' : 'Kies een vak')));
  }
  const lesTijd = b => { if (b) { st.van = b.van; st.tot = b.tot; st.les = b.les; } };
  function kiesVak(v) {
    st.vak = v; V.vak?.nfGoed?.(); st.les = null;
    if (st.tab === 'toets') { const l = nfLessen(v, 3); if (!st.dagZelf) { st.dag = null; if (l[0]) { st.dag = l[0].d; lesTijd(l[0]); } } else herkenLes(); V.lessen?.(); }
    if (st.tab === 'taak' && !st.dagZelf) { st.dag = nfLessen(v, 3).find(x => inDagen(x.d) > 0)?.d || st.dag; V.dagen?.zet(st.dag); }
    if (st.tab === 'punt') V.tips?.(); stel();
  }
  const herkenLes = () => { const b = st.dag && nfLesOp(st.vak, st.dag); if (b && !st.tijdZelf) lesTijd({ van: klok(b.van), tot: klok(b.tot), les: b.les }); else if (b) st.les = b.les; };

  // Leren in je week: hetzelfde plan als in de planner, vooraf berekend zodat je ziet wat je krijgt.
  let leerStraks = 0; const kanPlannen = () => nieuw_ && st.tab === 'toets' && kanLeren() && st.dag && inDagen(st.dag) > 0;
  function plan() { const t = { id: 'nieuw_', soort: 'taak', type: 'Toets', vak: st.vak, van: nfOp(st.dag, st.van || '08:25') }, was = inst.leerdoel; inst.leerdoel = { ...was, nieuw_: st.leerMin }; try { return maakPlan([t]).nieuw; } finally { inst.leerdoel = was; } }
  function toonLeer() {
    clearTimeout(leerStraks); if (!V.leer) return; V.leer.hidden = !kanPlannen(); V.leertijd.zet(kanPlannen() && st.leer); if (!kanPlannen()) return;
    leerStraks = setTimeout(() => { if (!form?.isConnected || !kanPlannen()) return; const l = plan(), n = new Set(l.map(x => dagSleutel(x.van))).size; V.leer.zegt(l.length ? `${duurKort(l.reduce((a, x) => a + x.min, 0))}, verdeeld over ${n} ${n === 1 ? 'dag' : 'dagen'}` : 'Er is geen vrije plaats meer voor die dag'); }, 60);
  }
  function stel() { samenvatting(); toonLeer(); }

  const meerVak = (wat, ...n) => { const klap = nfKlap(st.meer, el('div', 'nfstapel', ...n.filter(Boolean))), k = knop('nfmeer', () => { st.meer = !st.meer; k.setAttribute('aria-expanded', st.meer); klap.zet(st.meer); if (st.meer) setTimeout(() => klap.scrollIntoView({ block: 'nearest', behavior: rustig() ? 'auto' : 'smooth' }), 200); }, el('span', 'groei', el('span', '', 'Meer'), el('small', '', wat)), ikoon('M6 9l6 6 6-6')); k.setAttribute('aria-expanded', st.meer); return el('div', 'nfmeervel', k, klap); };
  const sug = (i, bron) => { suggereer(i, bron); return i; }, leraar = () => nfVeld('Leerkracht', sug(nfTekst(st.leerkracht, { placeholder: 'Niet verplicht' }, w => { st.leerkracht = w; }), () => uniekeWaarden('leerkracht'))), lokaal = naam => nfVeld(naam, sug(nfTekst(st.lokaal, { placeholder: 'Niet verplicht' }, w => { st.lokaal = w; }), () => uniekeWaarden('lokaal')));
  const tijden = (na = () => {}) => { const u = el('div', 'nftwee', nfUur('Van', st.van, w => { const oud = nfMin(st.van), e = nfMin(st.tot), n_ = nfMin(w); st.van = w; st.tijdZelf = true; if (oud !== null && e !== null && n_ !== null) { st.tot = nfTijd(n_ + Math.max(5, e - oud)); u.lastChild.querySelector('input').value = st.tot; } V.tijden?.nfGoed?.(); na(); stel(); }), nfUur('Tot', st.tot, w => { st.tot = w; st.tijdZelf = true; V.tijden?.nfGoed?.(); stel(); })); u.vers = () => { const [a, b] = u.querySelectorAll('input'); a.value = st.van; b.value = st.tot; }; return u; };

  const VEL = {
    toets() {
      const vak = V.vak = nfVakKeuze(st.vak, kiesVak), lessen = el('div', 'nflessen'), tijd = tijden(), eigen = nfKlap(false, V.tijden = el('div', 'nfveld', tijd)); let open = false;
      const kal = nfKalender({ dag: st.dag, min: nieuw_ ? new Date() : null, merk: x => nfLesOp(st.vak, x) ? 'les ' + vakKaal(st.vak) : '', kies: x => { st.dag = x; st.dagZelf = true; st.tijdZelf = false; const b = nfLesOp(st.vak, x); if (b) lesTijd({ van: klok(b.van), tot: klok(b.tot), les: b.les }); else { st.les = null; st.van ||= '08:25'; st.tot ||= '09:15'; } klap.zet(open = false); V.lessen(); stel(); } }), klap = nfKlap(false, kal);
      V.lessen = () => {
        const l = nfLessen(st.vak, 3), is = x => !!st.dag && +dag0(x.d) === +st.dag && x.van === st.van; if (st.dag && !l.some(is)) { l.splice(2); l.push({ d: st.dag, van: st.van, tot: st.tot, eigen: true }); l.sort((a, b) => a.d - b.d); }
        const meer = knop('nfkies' + (open ? ' aan' : ''), () => { open = !open; if (open) kal.zet(st.dag); klap.zet(open); V.lessen(); if (open) setTimeout(() => klap.scrollIntoView({ block: 'nearest', behavior: rustig() ? 'auto' : 'smooth' }), 180); }, open ? 'Sluit' : l.length ? 'Kies' : 'Kies een dag'); meer.setAttribute('aria-expanded', open);
        lessen.replaceChildren(...l.map(x => { const k = knop('nfles' + (is(x) ? ' aan' : ''), () => { st.dag = dag0(x.d); st.dagZelf = true; st.tijdZelf = false; if (!x.eigen) lesTijd(x); if (open) klap.zet(open = false); V.wanneer.nfGoed?.(); V.lessen(); stel(); }, el('span', '', `${x.d.toLocaleDateString('nl-BE', { weekday: 'short' }).replace('.', '')} ${x.d.getDate()}${x.d.getMonth() === new Date().getMonth() ? '' : '/' + (x.d.getMonth() + 1)}`), el('b', '', x.van || 'Uur?')); k.setAttribute('aria-pressed', is(x)); zegNaam(k, nfDag(x.d)); return k; }), meer); lessen.classList.toggle('leeg_', !l.length);
        tijd.vers(); eigen.zet(!!st.dag && !nfLesOp(st.vak, st.dag)); if (st.dag) V.wanneer?.nfGoed?.();
      };
      V.wanneer = nfVeld('In welke les', lessen, klap); if (st.dag) herkenLes(); V.lessen();
      V.leer = nfSchakel('Zet leren in mijn week', 'Even rekenen...', st.leer, v => { st.leer = v; try { localStorage.setItem('gradus-leerbij', v ? '1' : '0'); } catch (_) {} toonLeer(); });
      V.leertijd = nfKlap(false, el('div', 'nfstap', el('span', 'groei', 'Hoelang leren'), stapper(st.leerMin, 15, { min: 15, max: 1200, naam: 'Leertijd' }, m => { st.leerMin = m; toonLeer(); })));
      return [vak, V.tekst = nfVeld('Waarover', nfTekst(st.tekst, { placeholder: 'Bv. hoofdstuk 4' }, w => { st.tekst = w; })), V.wanneer, eigen, el('div', 'nfleer', V.leer, V.leertijd), meerVak('Lokaal en leerkracht', lokaal('Lokaal'), leraar())];
    },
    taak() {
      if (!st.dag) st.dag = nfLessen(st.vak, 3).find(x => inDagen(x.d) > 0)?.d || nfVolgende(1, nfSchooldag, 1)[0] || null;
      V.dagen = nfDagen({ dag: st.dag, min: nieuw_ ? new Date() : null, merk: x => nfLesOp(st.vak, x) ? 'les ' + vakKaal(st.vak) : '', kies: x => { st.dag = x; st.dagZelf = true; V.wanneer.nfGoed?.(); stel(); },
        dagen: () => { const l = nfVolgende(5, nfSchooldag, 1), les = nfLessen(st.vak, 3).find(x => inDagen(x.d) > 0)?.d; if (les && !l.some(x => +x === +dag0(les))) { l.pop(); l.push(dag0(les)); } return l; } });
      return [V.vak = nfVakKeuze(st.vak, kiesVak), V.tekst = nfVeld('Wat moet je doen', nfTekst(st.tekst, { placeholder: 'Bv. oefening 12 tot 18' }, w => { st.tekst = w; })), V.wanneer = nfVeld('Tegen', V.dagen), nfSchakel('Ook in mijn boekentas', 'Voor wat je moet meebrengen', st.tas, v => { st.tas = v; }), meerVak('Uur en leerkracht', nfUur('Om hoe laat', st.tijdZelf ? st.van : '', w => { st.van = w; st.tot = w ? nfTijd(nfMin(w) + 50) : ''; st.tijdZelf = !!w; stel(); }), leraar())];
    },
    punt() {
      const inp = (naam, w, zet) => { const i = el('input', 'nfcijfer'); Object.assign(i, { type: 'text', inputMode: 'decimal', autocomplete: 'off', maxLength: 6, value: w === null ? '' : cijf(w) }); i.setAttribute('aria-label', naam); i.oninput = () => { V.score.nfGoed?.(); const g = leesCijf(i.value); zet(g, i.value.trim()); stel(); }; i.onfocus = () => i.select(); return i; };
      const a = inp('Jouw punt', st.s, (g, t) => { st.s = g; st.sFout = !!t && g === null; }), b = inp('Op hoeveel', st.max, (g, t) => { st.max = g; st.maxFout = !!t && g === null; }); a.placeholder = '–'; b.placeholder = '20'; a.onkeydown = e => { if (e.key === '/') { e.preventDefault(); b.focus(); } };
      const seg = el('div', 'seg', ...[[false, 'Dagelijks werk'], [true, 'Proefwerk']].map(([w, t]) => { const k = knop('', () => { st.pw = w; st.onderdeel = w ? 'PW' : 'DW'; seg.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === k)); }, t); k.setAttribute('aria-pressed', st.pw === w); return k; }));
      const tips = el('div', 'tipjes nftips'), veld = nfTekst(st.tekst, { placeholder: 'Bv. machten en wortels' }, w => { st.tekst = w; V.tips(); });
      // Toetsen die je al had en waar nog geen punt van is.
      V.tips = () => { const s = st.vak && vakSleutel(st.vak), gehad = new Set(lijst('punt').map(p => vakSleutel(p.vak) + '|' + String(p.titel).toLowerCase())), nu = Date.now(), l = !nieuw_ || !s || st.tekst ? [] : zichtbareAgenda().filter(e => e.soort === 'taak' && soortTaak(e) === 'Toets' && vakSleutel(e.vak) === s && new Date(e.van) < nu && nu - new Date(e.van) < 35 * 864e5 && !gehad.has(s + '|' + titelTaak(e).toLowerCase())).sort((x, y) => new Date(y.van) - new Date(x.van)).slice(0, 3);
        tips.hidden = !l.length; tips.replaceChildren(...l.map(e => knop('', () => { st.tekst = veld.value = titelTaak(e); st.datum = dag0(e.van); V.datum.zet(st.datum); V.tips(); stel(); }, el('span', 'knip', titelTaak(e))))); };
      V.datum = nfDagen({ dag: st.datum, dagen: () => [...nfVolgende(9, x => x < dag0(new Date()) && ![0, 6].includes(x.getDay()), -9).slice(-4), dag0(new Date())], kies: x => { st.datum = x; } });
      const uit = [V.vak = nfVakKeuze(st.vak, kiesVak), V.tekst = nfVeld('Welke toets', veld, tips), V.score = nfVeld('Jouw punt', el('div', 'nfscore', a, el('i', '', '/'), b)), seg, nfSchakel('Telt mee', 'Zet uit voor een oefentoets', st.telt, v => { st.telt = v; }), meerVak('Datum, periode, leerkracht en feedback', nfVeld('Gekregen op', V.datum), nfVeld('Periode', sug(nfTekst(st.periode, { placeholder: 'Niet verplicht' }, w => { st.periode = w; }), () => uniekeWaarden('periode'))), leraar(), (() => { const t = el('textarea', 'nfin'); Object.assign(t, { rows: 3, value: st.feedback, placeholder: 'Niet verplicht' }); t.oninput = () => { st.feedback = t.value; }; return nfVeld('Feedback', t); })())]; V.tips(); return uit;
    },
    afspraak() {
      if (!st.dag) st.dag = dag0(new Date()); if (!st.van) { const u = Math.ceil((nuMin() + 5) / 30) * 30; st.van = +st.dag === +dag0(new Date()) && u < 22 * 60 ? nfTijd(u) : '16:00'; st.tot = nfTijd(nfMin(st.van) + 60); }
      const soorten = el('div', 'nfsoorten'), vakKlap = nfKlap(metVak(), V.vak = nfVakKeuze(st.vak, kiesVak)), tijd = tijden(), tijdKlap = nfKlap(!st.heleDag, V.tijden = el('div', 'nfveld', tijd)), veld = nfTekst(st.tekst, {}, w => { st.tekst = w; }), hint = () => { veld.placeholder = { afspraak: 'Bv. tandarts', activiteit: 'Bv. training', examen: 'Bv. wiskunde deel 1', les: 'Niet verplicht', vrij: 'Bv. pedagogische studiedag', algemeen: 'Bv. oudercontact' }[st.afs]; };
      const heleK = nfSchakel('Hele dag', '', st.heleDag, v => { st.heleDag = v; tijdKlap.zet(!v); totKlap.zet(v); stel(); }), totVak = nfVeld('Tot en met', V.dagTot = nfDagen({ dag: st.dagTot || st.dag, leeg: false, dagen: () => Array.from({ length: 5 }, (_, i) => plusDagen(st.dag, i)), kies: x => { st.dagTot = x; totVak.nfGoed?.(); stel(); } })), totKlap = nfKlap(st.heleDag, totVak), lkKlap = nfKlap(metVak(), leraar()), meer = () => meerVak(metVak() ? 'Plaats en leerkracht' : 'Plaats', lokaal('Plaats'), lkKlap);
      const toon = () => soorten.replaceChildren(...NFSOORT.map(([id, t]) => { const k = knop(id === st.afs ? 'aan' : '', () => { const was = st.afs; st.afs = id; toon(); hint(); vakKlap.zet(metVak()); lkKlap.zet(metVak()); if (id === 'vrij' && !st.heleDag || was === 'vrij' && id !== 'vrij' && st.heleDag) heleK.click(); stel(); }, t); k.setAttribute('aria-pressed', id === st.afs); return k; })); toon(); hint();
      return [nfVeld('Soort', soorten), vakKlap, V.tekst = nfVeld('Wat', veld), V.wanneer = nfVeld('Wanneer', V.dagen = nfDagen({ dag: st.dag, dagen: () => nfVolgende(5), kies: x => { st.dag = x; st.dagZelf = true; if (st.dagTot && st.dagTot < x) st.dagTot = null; V.dagTot.zet(st.dagTot || x); stel(); } })), heleK, tijdKlap, totKlap, meer()];
    },
  };
  const vel = () => { V = {}; return VEL[st.tab](); };

  // ---------- nakijken en bewaren ----------
  function velden() {
    const tekst = st.tekst.trim();
    if (st.tab === 'punt') {
      if (!nfKlopt([V.vak, () => st.vak ? '' : 'Kies eerst een vak.'], [V.score, () => st.sFout || st.maxFout ? 'Typ een getal, bv. 14,5.' : st.s === null ? 'Vul je punt in.' : (st.max ?? 20) ? '' : 'Vul in op hoeveel de toets staat.', l => [l[st.s === null || st.sFout ? 0 : 1]]])) return false; const max = st.max ?? 20;
      if (st.s > max && !magHoger(max)) return false;
      return { titel: tekst || (st.pw ? 'Proefwerk' : 'Toets'), vak: st.vak, score: `${cijf(st.s)}/${cijf(max)}`, datum: dagSleutel(st.datum), onderdeel: st.onderdeel || (st.pw ? 'PW' : 'DW'), periode: st.periode.trim(), leerkracht: st.leerkracht.trim(), feedback: st.feedback.trim(), formatief: st.telt ? (r && huidig.formatief === 'nee' || herkendFormatief({ titel: tekst, feedback: st.feedback, beschrijving: huidig.beschrijving }) ? 'nee' : '') : 'ja' };
    }
    // Alles wat ontbreekt in één keer.
    const uurNodig = () => !!st.dag && !(st.tab === 'taak' && !st.tijdZelf) && !(st.tab === 'afspraak' && st.heleDag), T = () => st.tekst.trim();
    const vakMis = () => st.tab === 'toets' && !st.vak && !T() || st.tab === 'afspraak' && st.afs === 'les' && !st.vak ? 'Kies eerst een vak.' : '', tekstMis = () => st.tab === 'taak' && !T() && !st.vak ? 'Schrijf wat je moet doen of kies een vak.' : st.tab === 'afspraak' && !T() && !['vrij', 'les'].includes(st.afs) && !(st.afs === 'examen' && st.vak) ? 'Schrijf wat er is.' : '';
    const uurMis = () => { if (!uurNodig()) return ''; if (nfMin(st.van) === null) return 'Vul het beginuur in.'; const e = nfMin(st.tot) ?? nfMin(st.van) + 50; return +(st.dagTot || st.dag) === +st.dag && e < nfMin(st.van) ? 'Het einde ligt voor het begin. Kies een later einde.' : ''; }, dagMis = () => st.dag ? '' : st.tab === 'toets' ? 'Kies een les of een dag.' : 'Kies een dag.';
    if (!nfKlopt([V.vak, vakMis], [V.tekst, tekstMis], V.tijden ? [V.wanneer, dagMis] : [V.wanneer, () => dagMis() || uurMis()], V.tijden && [V.tijden, uurMis])) return false;
    const keuze_ = st.tab === 'toets' ? 'toets' : st.tab === 'taak' ? (st.tas ? 'meebrengen' : 'taak') : st.afs, [s, type] = AGENDASOORT[keuze_]; let van, tot, heel = false, lk = st.leerkracht.trim(), lok = st.lokaal.trim();
    if (st.tab === 'taak' && !st.tijdZelf) { const b = nfLesOp(st.vak, st.dag); if (b) { van = nfOp(st.dag, klok(b.van)); tot = nfOp(st.dag, klok(b.tot)); lk ||= b.les.leerkracht || ''; } else heel = true; }
    else if (st.tab === 'afspraak' && st.heleDag) heel = true;
    else { const e = nfMin(st.tot) ?? nfMin(st.van) + 50, dt = st.dagTot || st.dag; van = nfOp(st.dag, st.van); tot = nfOp(dt, klok(e)); if (nieuw_ && st.tab === 'toets' && st.les) { lk ||= st.les.leerkracht || ''; lok ||= st.les.lokaal || ''; } }
    if (heel) { const dt = st.tab === 'afspraak' && st.dagTot && st.dagTot >= st.dag ? st.dagTot : st.dag; van = nfOp(st.dag, '00:00'); tot = nfOp(dt, '23:59'); }
    return { soort: s, type, vak: metVak() ? st.vak : '', naam: tekst, heleDag: heel, van, tot, lokaal: lok, leerkracht: lk };
  }
  let hogerOk = false; const magHoger = max => { if (hogerOk) return true; hogerOk = true; nfFout(V.score, `Meer dan ${cijf(max)} op ${cijf(max)}? Klopt dat, tik dan nog eens op Opslaan.`); return false; };
  function opslaan() {
    const v = velden(); if (!v) return null; const wilLeren = kanPlannen() && st.leer, wat = NFNAAM[st.tab][0];
    return doe(async () => {
      await bewaarItem(st.tab === 'punt' ? 'punt' : 'agenda', r, r ? { ...r.eigen, ...v } : { ...(({ soort: _, type: __, van: ___, tot: ____, heleDag: _____, ...rest }) => rest)(start), ...v }); delete d.dataset.vuil; d.close(); if (r) return;
      const rij = rijen.at(-1); if (wilLeren) { const t = waarde(rij); inst.leerdoel = { ...inst.leerdoel, [t.id]: st.leerMin }; bewaarStraks('leerdoel'); vergeet(); setTimeout(() => planLeren([t])); }
      else toast(st.tab === 'punt' ? 'Punt toegevoegd.' : `${wat} toegevoegd${st.dag ? ' voor ' + dagTekst(st.dag) : ''}.`, () => doe(() => verwijderItem(rij)));
    });
  }
  const kies = id => {
    st.tab = id; st.les = null;
    if (!st.dagZelf) { st.dag = null; if (!st.tijdZelf) st.van = st.tot = ''; if (id === 'toets') { const l = nfLessen(st.vak, 1)[0]; if (l) { st.dag = l.d; lesTijd(l); } } } // een dag die wij voorstelden, telt niet voor het volgende tabblad
    else if (id === 'toets' && !st.van) { st.van = '08:25'; st.tot = '09:15'; }
    const n = vel(); form.wissel({ tab: id, kleur: NFKLEUR[id], titel: titel() }, n); stel();
  };
  if (r && (st.leerkracht && tab0 !== 'taak' || st.lokaal || st.feedback)) st.meer = true;
  if (tab0 === 'toets' && nieuw_ && st.vak && !st.dag) { const l = nfLessen(st.vak, 1)[0]; if (l) { st.dag = l.d; lesTijd(l); } }
  form = vormVenster({ kleur: NFKLEUR[st.tab], titel: titel(), tabs: tabs.map(t => [t, NFNAAM[t][0], NFNAAM[t][2]]), tab: st.tab, kiesTab: kies, inhoud: vel(), opslaan, voet: nieuw_ ? 'Sneltoets N opent dit overal.' : '', verwijder: r ? async () => { if (await bevestig('Dit item verwijderen?')) doe(async () => { await verwijderItem(r); delete d.dataset.vuil; d.close(); }); } : null });
  stel();
}

// ---------- Samen: taak, afspraak voorstellen, link ----------
const nfSamen = (g, o) => { const d = $('venster'); return vormVenster({ kleur: '#FF9E8A', sub: grNaam(g), ...o, opslaan: () => { const f = o.opslaan(); return f && doe(async () => { const { error } = await f(); if (error) throw error; delete d.dataset.vuil; d.close(); await laadPlan(gr.open); await laadGroepAgenda(); }); } }); };
function nieuweTaak(g) {
  let tekst = '', wie = '', dag = null, uur_ = ''; const wieRij = el('div', 'nfwie'), T = nfVeld('Wat moet er gebeuren', nfTekst('', { maxLength: 120, placeholder: 'Bv. bronnen zoeken' }, w => { tekst = w; })), uurKlap = nfKlap(false, nfUur('Tegen hoe laat', '', w => { uur_ = w; }));
  const toon = () => wieRij.replaceChildren(...[['', 'Iedereen'], ...(gr.leden[g.id] || []).map(x => [x.user_id, x.user_id === gr.ik ? 'Ik' : gr.namen[x.user_id] || 'Lid'])].map(([u, n]) => { const k = knop('nfpersoon' + (u === wie ? ' aan' : ''), () => { wie = u; toon(); }, u ? persoon(u) : el('span', 'vt grijs rond_', teken_('praat')), el('span', '', String(n).split(' ')[0])); k.setAttribute('aria-pressed', u === wie); k.setAttribute('aria-label', n); return k; })); toon();
  nfSamen(g, { titel: 'Nieuwe taak', inhoud: [T, nfVeld('Voor wie', wieRij), nfVeld('Tegen (niet verplicht)', nfDagen({ dag: null, leeg: true, min: new Date(), dagen: () => nfVolgende(5, x => ![0, 6].includes(x.getDay()), 1), kies: x => { dag = x; uurKlap.zet(!!x); } })), uurKlap],
    opslaan: () => !nfKlopt([T, () => tekst.trim() ? '' : 'Schrijf wat er moet gebeuren.']) ? false : () => db.from('groep_taken').insert({ groep_id: g.id, titel: tekst.trim(), wie: wie || null, deadline: dag ? dagSleutel(dag) : null, uur: dag && uur_ ? uur_ : null, door: gr.ik }) });
}
function nieuwVoorstel(g) {
  let tekst = '', l = []; const T = nfVeld('Waarvoor', nfTekst('', { maxLength: 120, placeholder: 'Bv. samen werken aan de presentatie' }, w => { tekst = w; })), rij = el('div', 'nfdagen'), gekozen = el('div', 'nfmomenten'); let open = false;
  const standaard = d => { const u = schoolUit(dagInhoud(d).blokken); return u ? nfTijd(Math.ceil((u + 15) / 15) * 15) : '14:00'; }, is = d => l.some(x => +x.d === +d), zet = d => { if (is(d)) l = l.filter(x => +x.d !== +d); else if (l.length >= 8) return toast('Maximaal 8 momenten.'); else l.push({ d, u: standaard(d) }); l.sort((a, b) => a.d - b.d); M.nfGoed?.(); toon(); };
  const kal = nfKalender({ min: new Date(), kies: d => { klap.zet(open = false); zet(dag0(d)); } }), klap = nfKlap(false, kal);
  const toon = () => {
    let dagen = nfVolgende(5, () => true, 1); const anders = l.map(x => x.d).filter(d => !dagen.some(x => +x === +d)); if (anders.length) dagen = [...dagen.slice(0, 5 - Math.min(2, anders.length)), ...anders.slice(0, 2)].sort((a, b) => a - b);
    const meer = knop('nfkies' + (open ? ' aan' : ''), () => { open = !open; if (open) kal.zet(null); klap.zet(open); toon(); }, open ? 'Sluit' : 'Kies'); meer.setAttribute('aria-expanded', open); rij.replaceChildren(...dagen.map(d => nfDagKnop(d, is(d), () => zet(d))), meer);
    gekozen.hidden = !l.length; gekozen.replaceChildren(...l.map(x => { const i = nfUurIn(x.u, w => { x.u = w; }); i.setAttribute('aria-label', 'Uur op ' + nfDag(x.d)); const w = knop('nfwegje', () => zet(x.d), ikoon('M6 6l12 12M18 6L6 18')); w.setAttribute('aria-label', nfDag(x.d) + ' weglaten'); return el('div', 'nfmoment', el('b', 'groei', hoofd(nfDag(x.d))), i, w); }));
  }; const M = nfVeld('Duid een paar dagen aan', rij, klap, gekozen); toon();
  nfSamen(g, { titel: 'Afspraak voorstellen', bewaar: 'Stel voor', inhoud: [T, M], opslaan: () => !nfKlopt([T, () => tekst.trim() ? '' : 'Schrijf waarvoor jullie afspreken.'], [M, () => !l.length ? 'Kies minstens één dag.' : l.some(x => !x.u) ? 'Vul bij elke dag een uur in.' : '']) ? false : () => db.from('groep_voorstellen').insert({ groep_id: g.id, titel: tekst.trim(), opties: [...new Set(l.map(x => `${dagSleutel(x.d)}T${x.u}`))], door: gr.ik }) });
}
function nieuweLink(g) {
  let titel_ = '', url_ = ''; const net = () => { const u = url_.trim(); return u && !/^[a-z]+:/i.test(u) ? 'https://' + u : u; }, U = nfVeld('Link', nfTekst('', { type: 'url', inputMode: 'url', maxLength: 500, placeholder: 'Plak hier de link', autocapitalize: 'off' }, w => { url_ = w; })), T = nfVeld('Titel', nfTekst('', { maxLength: 120, placeholder: 'Bv. onze presentatie' }, w => { titel_ = w; }));
  nfSamen(g, { titel: 'Link delen', bewaar: 'Deel', inhoud: [U, T], opslaan: () => { const u = net(), host = () => { try { return new URL(net()).hostname; } catch (_) { return ''; } }; if (!nfKlopt([U, () => host().includes('.') && veilig(net()) ? '' : 'Dit is geen geldige link.'])) return false; const h = host(); return () => db.from('groep_links').insert({ groep_id: g.id, titel: titel_.trim() || h.replace(/^www\./, ''), url: u, door: gr.ik }); } });
}
