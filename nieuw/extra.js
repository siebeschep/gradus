// Focus, streak, aftellers, notities en de schakelaars van de beheerder.
// Wordt vóór app.js geladen: hier staan enkel functies, die pas later lopen.

// ---------- schakelaars en onderhoud ----------
const FUNCTIES = { punten: 'Punten', agenda: 'Agenda', berichten: 'Berichten', groepen: 'Groepen en chat', vakken: 'Vakken en bestanden', focus: 'Focustimer', streak: 'Streak', aftellen: 'Aftellers', notities: 'Notities', grafieken: 'Grafieken', doelen: 'Doelen en waarschuwingen', halen: 'Wat moet ik halen', melden: 'Fout melden', meldingen: 'Meldingen', examens: 'Examenmodus', boekentas: 'Boekentas' };

// Eigen bevestigingsvenster in plaats van het venster van de browser.
function bevestig(tekst, label, vasthouden) {
  return new Promise(klaar => {
    const slecht = /verwijder|blokkeer|definitief/i.test(tekst), ja = label || (/verlaten/i.test(tekst) ? 'Verlaten' : /blokkeer/i.test(tekst) ? 'Blokkeren' : /verwijder/i.test(tekst) ? 'Verwijderen' : 'Ja');
    const d = el('dialog', 'bevestig'); d.setAttribute('aria-label', 'Bevestigen');
    const sluit = r => { d.close(); d.remove(); klaar(r); };
    const nee = knop('knop stil', () => sluit(false), 'Annuleer'); nee.autofocus = true;
    let ja_ = knop(slecht ? 'knop stil rood' : 'knop', () => sluit(true), ja);
    if (vasthouden) {
      // Houd ingedrukt om te bevestigen: een balk loopt vol, loslaten zet alles terug.
      ja_ = el('button', 'knop stil rood vasthoud', el('span', 'vul'), el('span', 'tek', 'Houd ingedrukt: ' + ja.toLowerCase())); ja_.type = 'button';
      let t = null;
      const stop = () => { clearTimeout(t); ja_.classList.remove('bezig'); };
      ja_.onpointerdown = e => { e.preventDefault(); ja_.classList.add('bezig'); t = setTimeout(() => { ja_.classList.remove('bezig'); sluit(true); }, 1200); };
      ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => ja_.addEventListener(ev, stop));
      ja_.onkeydown = e => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { ja_.classList.add('bezig'); t = setTimeout(() => sluit(true), 1200); } };
      ja_.onkeyup = stop; ja_.onclick = e => e.preventDefault();
    }
    // Op een aanraakscherm: schuif om te bevestigen, zodat een losse tik nooit genoeg is.
    if (!vasthouden && /afmelden|verlaten|blokkeren/i.test(tekst + ja) && matchMedia('(pointer:coarse)').matches) ja_ = schuifKnop(ja, () => sluit(true));
    d.append(el('p', 'tekst', tekst), el('div', 'knoppen', ja_, nee));
    d.addEventListener('cancel', e => { e.preventDefault(); sluit(false); });
    document.body.append(d); d.showModal(); nee.focus();
  });
}
var schakel = [], onderhoud = { aan: false, tekst: '' }, activiteit = [], notities = [];

// Het meest persoonlijke wint: gebruiker, dan niveau, dan iedereen.
function stand(f) {
  const niveau = inst.niveau || 'secundair', wie = BEKIJK || gebruiker?.id;
  const zoek_ = (bereik, doel) => schakel.find(s => s.functie === f && s.bereik === bereik && (bereik === 'iedereen' || s.doel === doel))?.stand;
  return zoek_('gebruiker', wie) || zoek_('niveau', niveau) || zoek_('iedereen') || 'aan';
}
const aan = f => stand(f) === 'aan';
const binnenkort = f => el('section', 'kaart binnenkort', el('h3', '', FUNCTIES[f]), el('p', 'mut', 'Binnenkort beschikbaar.'));
// Aan: het onderdeel zelf. Grijs: "binnenkort". Weg: niets.
const onderdeel = (f, maak) => aan(f) ? maak() : stand(f) === 'grijs' ? binnenkort(f) : null;

async function laadExtra() {
  const veilig_ = async vraag => { const r = await vraag; return r.error || !Array.isArray(r.data) ? null : r.data; };
  const [s, i] = await Promise.all([veilig_(db.from('schakelaars').select('bereik,doel,functie,stand')), db.from('app_info').select('onderhoud,onderhoud_tekst').maybeSingle()]);
  if (s) schakel = s;
  if (!i.error) onderhoud = { aan: !!i.data?.onderhoud, tekst: i.data?.onderhoud_tekst || '' };
  // Notities en studietijd zijn van de leerling alleen: ook in de beheerweergave niet.
  if (BEKIJK) { activiteit = []; notities = []; return; }
  await bewaarWachtrij();
  const [a, n] = await Promise.all([
    veilig_(db.from('activiteit').select('id,soort,begon,dag,seconden,vak,titel,item_id').order('begon', { ascending: false }).limit(3000)),
    veilig_(db.from('notities').select('id,vak_id,titel,tekst,bijgewerkt').order('bijgewerkt', { ascending: false }).limit(1000))]);
  if (a) activiteit = a;
  if (n) notities = n;
}

function tekenOnderhoud() {
  const vak = $('onderhoud'), actief = onderhoud.aan && !!gebruiker && !BEKIJK;
  vak.hidden = !actief || beheerder;
  $('onderhoudtekst').textContent = onderhoud.tekst || 'We werken aan Gradus. Kom straks even terug.';
  $('onderhoudmelding').hidden = !(actief && beheerder);
}

// ---------- focustimer ----------
const MODI = { vrij: 'Eigen tijd', pomodoro: 'Pomodoro', stopwatch: 'Stopwatch' };
const TIMER = 'gradus-timer', WACHTRIJ = 'gradus-sessies';
const bewaard = sleutel => { try { return JSON.parse(localStorage.getItem(sleutel)); } catch (_) { return null; } };
const zetBewaard = (sleutel, w) => { try { w === null ? localStorage.removeItem(sleutel) : localStorage.setItem(sleutel, JSON.stringify(w)); } catch (_) {} };
let timerGeheugen, timerTik, geluidBron;
const timer = () => timerGeheugen !== undefined ? timerGeheugen : (timerGeheugen = bewaard(TIMER));
const zetTimer = t => { timerGeheugen = t; zetBewaard(TIMER, t); };
const keuzeFocus = () => ({ modus: 'vrij', minuten: 25, voor: '', ...bewaard('gradus-focuskeuze') });
const zetKeuze = w => zetBewaard('gradus-focuskeuze', { ...keuzeFocus(), ...w });
const verstreken = t => t.verzameld + (t.sinds ? (Date.now() - t.sinds) / 1000 : 0);
const stopklok = s => { s = Math.max(0, Math.round(s)); const u = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return (u ? u + ':' + String(m).padStart(2, '0') : String(m).padStart(2, '0')) + ':' + String(s % 60).padStart(2, '0'); };
const duurTekst = s => { const m = Math.round(s / 60); return m >= 60 ? `${Math.floor(m / 60)} u ${m % 60 ? m % 60 + ' min' : ''}`.trim() : `${m} min`; };
const dagSleutel = d => { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };

// Waarvoor leer je: een open taak of toets, of gewoon een vak.
function voorKeuzes() {
  const vandaag = dag0(new Date()), grens = new Date(+vandaag + 45 * 864e5);
  const taken = aan('agenda') ? agenda().filter(e => e.soort === 'taak' && !e.klaar && dag0(e.van) >= vandaag && dag0(e.van) < grens).slice(0, 40) : [];
  const vakken = [...new Set([...mijnVakken().map(v => v.naam), ...lijst('punt').map(p => p.vak), ...taken.map(t => t.vak)].filter(Boolean))].sort((a, b) => a.localeCompare(b, 'nl'));
  return [...taken.map(t => ({ sleutel: 't:' + t.id, groep: 'Taken en toetsen', naam: `${kort(t.van)} · ${[t.vak, t.naam].filter(Boolean).join(' · ') || 'Taak'}`, vak: t.vak || '', titel: t.naam || 'Taak', item_id: t.id })),
    ...vakken.map(v => ({ sleutel: 'v:' + v, groep: 'Vakken', naam: v, vak: v, titel: '', item_id: '' }))];
}

function geluidKlaar() { try { geluidBron ||= new (window.AudioContext || window.webkitAudioContext)(); geluidBron.resume(); } catch (_) {} }
function piep() {
  if (bewaard('gradus-stil') || !geluidBron) return;
  [0, .28, .56].forEach((t, i) => {
    const o = geluidBron.createOscillator(), g = geluidBron.createGain(), nu = geluidBron.currentTime + t;
    o.frequency.value = [660, 784, 988][i];
    g.gain.setValueAtTime(.0001, nu); g.gain.exponentialRampToValueAtTime(.25, nu + .02); g.gain.exponentialRampToValueAtTime(.0001, nu + .25);
    o.connect(g).connect(geluidBron.destination); o.start(nu); o.stop(nu + .26);
  });
}

function startTimer(fase = 'werk') {
  const k = keuzeFocus(), voor = voorKeuzes().find(x => x.sleutel === k.voor);
  const duur = k.modus === 'stopwatch' ? 0 : fase === 'pauze' ? 5 * 60 : (k.modus === 'pomodoro' ? 25 : k.minuten) * 60;
  geluidKlaar();
  zetTimer({ id: crypto.randomUUID(), wie: gebruiker.id, modus: k.modus, fase, duur, verzameld: 0, sinds: Date.now(), begon: new Date().toISOString(), voor: voor ? { vak: voor.vak, titel: voor.titel, item_id: voor.item_id } : { vak: '', titel: '', item_id: '' } });
  loopTimer(); teken();
}
function pauzeer() {
  const t = timer(); if (!t) return;
  geluidKlaar();
  zetTimer(t.sinds ? { ...t, verzameld: verstreken(t), sinds: null } : { ...t, sinds: Date.now() });
  loopTimer(); teken();
}
async function stopTimer(vanzelf = false) {
  const t = timer(); if (!t) return;
  zetTimer(null); clearInterval(timerTik);
  // Een vergeten stopwatch telt hoogstens 6 uur.
  const sec = Math.round(Math.min(verstreken(t), t.duur || 6 * 3600));
  if (t.fase === 'werk' && sec >= 60 && t.wie === gebruiker?.id) {
    const rij = { id: t.id, soort: 'focus', begon: t.begon, dag: dagSleutel(t.begon), seconden: sec, ...t.voor };
    activiteit.unshift(rij);
    zetBewaard(WACHTRIJ, [...(bewaard(WACHTRIJ) || []), { ...rij, user_id: t.wie }]);
    await bewaarWachtrij();
  } else if (t.fase === 'werk' && !vanzelf) toast('Korter dan 1 minuut: niet bewaard.');
  teken();
  if (vanzelf) { piep(); klaarVenster(t, sec); }
}
function klaarVenster(t, sec) {
  const d = $('venster'), pauze = t.fase === 'pauze';
  const kop = el('h3', '', pauze ? 'Pauze voorbij' : 'Goed gewerkt!'); kop.id = 'vtitel';
  venster(kop, el('p', '', pauze ? 'Klaar voor de volgende ronde?' : `${duurTekst(sec)}${t.voor.vak ? ' voor ' + [t.voor.vak, t.voor.titel].filter(Boolean).join(' · ') : ''}.`),
    el('div', 'knoppen', knop('knop', () => { d.close(); startTimer(pauze ? 'werk' : 'pauze'); }, pauze ? 'Volgende ronde' : 'Start 5 min pauze'), knop('knop stil', () => d.close(), 'Sluiten')));
}
// Wat niet bewaard raakte (geen internet), gaat later alsnog mee.
async function bewaarWachtrij() {
  const rij = bewaard(WACHTRIJ) || [];
  if (!rij.length || !gebruiker) return;
  const over = [];
  for (const r of rij) {
    if (r.user_id !== gebruiker.id) { over.push(r); continue; }
    try { const { error } = await db.from('activiteit').insert(r); if (error && !/duplicate|maximum/i.test(error.message)) over.push(r); } catch (_) { over.push(r); }
  }
  zetBewaard(WACHTRIJ, over.length ? over : null);
}
function loopTimer() {
  clearInterval(timerTik);
  const tik = () => {
    const t = timer(), pil = $('timerpil');
    if (!t || !gebruiker || t.wie !== gebruiker.id || BEKIJK || !aan('focus')) { pil.hidden = true; return; }
    const nu = verstreken(t);
    if (t.duur ? nu >= t.duur : nu >= 6 * 3600) return stopTimer(true);
    const tekst = stopklok(t.duur ? t.duur - nu : nu);
    pil.hidden = scherm === 'focus';
    pil.textContent = `${t.sinds ? '⏱' : '⏸'} ${tekst}`;
    const k = document.querySelector('.timerklok');
    if (k) { k.querySelector('b').textContent = tekst; k.style.setProperty('--p', t.duur ? nu / t.duur * 100 : (nu % 60) / 60 * 100); }
  };
  tik();
  if (timer()?.sinds) timerTik = setInterval(tik, 500);
}

function timerKaart() {
  const t = timer()?.wie === gebruiker?.id ? timer() : null, k = keuzeFocus(), modus = t?.modus || k.modus;
  const seg = el('div', 'seg modi', ...Object.entries(MODI).map(([m, naam]) => { const b = knop('', () => { zetKeuze({ modus: m }); teken(); }, naam); b.setAttribute('aria-pressed', m === modus); b.disabled = !!t; return b; }));
  const duur = t ? t.duur : modus === 'stopwatch' ? 0 : (modus === 'pomodoro' ? 25 : k.minuten) * 60;
  const nu = t ? verstreken(t) : 0;
  const ring = el('div', 'timerklok', el('div', '', el('b', '', stopklok(duur ? duur - nu : nu)), el('small', 'mut', t ? (t.fase === 'pauze' ? 'Pauze' : [t.voor.vak, t.voor.titel].filter(Boolean).join(' · ') || 'Focus') : modus === 'pomodoro' ? '25 min werken, 5 min pauze' : modus === 'stopwatch' ? 'Telt op tot je stopt' : 'Met 5 min pauze erna')));
  ring.style.setProperty('--p', t && t.duur ? nu / t.duur * 100 : 0);
  let tijden = null, voor = null;
  if (!t && modus === 'vrij') {
    const eigen = el('input'); Object.assign(eigen, { type: 'number', min: 1, max: 240, value: k.minuten, inputMode: 'numeric', ariaLabel: 'Aantal minuten' });
    // Niet hertekenen: dan verdwijnt de knop onder je vinger en gaat de volgende klik verloren.
    const minuten = () => keuzeFocus().minuten;
    const zet = (m, veld = true) => {
      m = Math.min(240, Math.max(1, Math.round(m || 25)));
      zetKeuze({ minuten: m }); if (veld) eigen.value = m;
      ring.querySelector('b').textContent = stopklok(m * 60);
      snel.forEach(([w, b]) => b.setAttribute('aria-pressed', w === m));
    };
    eigen.oninput = () => { if (Number(eigen.value) >= 1) zet(Number(eigen.value), false); };
    eigen.onchange = () => zet(Number(eigen.value));
    const snel = [15, 25, 50].map(m => { const b = knop('minuut', () => zet(m), m + ' min'); b.setAttribute('aria-pressed', m === k.minuten); return [m, b]; });
    const stap = (d, teken_, naam) => { const b = knop('stap', () => zet(minuten() + d), teken_); b.setAttribute('aria-label', naam); return b; };
    tijden = el('div', 'tijden', ...snel.map(x => x[1]), el('div', 'eigentijd', stap(-1, '−', 'Een minuut minder'), eigen, stap(1, '+', 'Een minuut meer'), el('span', '', 'min')));
  }
  if (!t) {
    const s = el('select'); s.append(new Option('Niets gekozen', ''));
    let groep = null;
    for (const x of voorKeuzes()) { if (groep?.label !== x.groep) s.append(groep = Object.assign(el('optgroup'), { label: x.groep })); groep.append(new Option(x.naam, x.sleutel)); }
    s.value = k.voor; if (s.value !== k.voor) s.value = '';
    s.onchange = () => zetKeuze({ voor: s.value });
    voor = el('label', '', 'Waarvoor leer je?', s);
  }
  const stil = el('input'); Object.assign(stil, { type: 'checkbox', checked: !bewaard('gradus-stil') });
  stil.onchange = () => { zetBewaard('gradus-stil', stil.checked ? null : true); geluidKlaar(); };
  return el('section', 'kaart timerkaart', seg, ring, tijden, voor,
    el('div', 'knoppen midden', ...(t ? [knop('knop', pauzeer, t.sinds ? 'Pauze' : 'Verder'), knop('knop stil', () => stopTimer(), t.fase === 'pauze' ? 'Pauze overslaan' : 'Stop en bewaar')]
      : [knop('knop groteknop', () => startTimer(), 'Start')])),
    modus === 'stopwatch' ? null : el('label', 'keuze', stil, ' Geluid als de tijd om is'));
}

// ---------- streak en studietijd ----------
const actieveDagen = () => {
  const sec = new Map(), dagen = new Set();
  for (const a of activiteit) if (a.soort === 'taak') dagen.add(a.dag); else sec.set(a.dag, (sec.get(a.dag) || 0) + a.seconden);
  for (const [d, s] of sec) if (s >= 15 * 60) dagen.add(d);
  return dagen;
};
function streakKaart() {
  const dagen = actieveDagen(), vandaag = dag0(new Date()), n = streak(dagen, dagSleutel(vandaag));
  const maandag = new Date(vandaag); maandag.setDate(maandag.getDate() - (maandag.getDay() + 6) % 7);
  const week = [...'MDWDVZZ'].map((l, i) => { const d = new Date(maandag); d.setDate(d.getDate() + i); const aanwezig = dagen.has(dagSleutel(d));
    const b = el('span', 'sdag' + (aanwezig ? ' vol' : '') + (+d === +vandaag ? ' nu' : ''), el('i', '', aanwezig ? '✓' : ''), l); b.title = lang(d) + (aanwezig ? ': telt mee' : ''); return b; });
  return el('section', 'kaart streak', el('h3', '', 'Streak'), el('div', 'sgetal', el('b', '', n), el('span', 'mut', n === 1 ? ' dag' : ' dagen')), el('div', 'sweek', ...week),
    el('p', 'mut', dagen.has(dagSleutel(vandaag)) ? 'Vandaag telt al mee.' : 'Vandaag nog 15 min focus of een taak afvinken.', ' 1 vrije dag per week breekt je streak niet.'));
}
function studietijdKaart() {
  const vandaag = dag0(new Date()), maandag = new Date(vandaag); maandag.setDate(maandag.getDate() - (maandag.getDay() + 6) % 7);
  const vanaf = dagSleutel(maandag), week = activiteit.filter(a => a.soort === 'focus' && a.dag >= vanaf);
  const tel = (l, sleutel) => [...l.reduce((m, a) => m.set(sleutel(a), (m.get(sleutel(a)) || 0) + a.seconden), new Map())].sort((a, b) => b[1] - a[1]);
  const perVak = tel(week, a => a.vak || 'Zonder vak'), voor = tel(activiteit.filter(a => a.soort === 'focus' && a.item_id), a => [a.vak, a.titel].filter(Boolean).join(' · ')).slice(0, 8);
  const totaal = week.reduce((a, x) => a + x.seconden, 0), meest = perVak[0]?.[1] || 1;
  return el('section', 'kaart', el('h3', '', 'Studietijd deze week'),
    perVak.length ? el('div', '', el('div', 'sgetal', el('b', '', duurTekst(totaal))), ...perVak.map(([v, s]) => { const vul = el('i', 'vul'); vul.style.width = s / meest * 100 + '%'; vul.style.background = v === 'Zonder vak' ? '#64748b' : kleurVan(v);
      return el('div', 'tijdrij', el('div', 'rij', el('span', 'naam', v), el('b', '', duurTekst(s))), el('div', 'hbalk', vul)); })) : el('p', 'mut', 'Nog niets deze week. Start de timer.'),
    voor.length ? el('h3', 'tussen', 'Geleerd voor') : null, ...voor.map(([n, s]) => el('div', 'rij tijdrij', el('span', 'naam', n), el('b', '', duurTekst(s)))));
}
const geleerdVoor = id => activiteit.filter(a => a.soort === 'focus' && a.item_id === id).reduce((a, x) => a + x.seconden, 0);
function focusScherm() {
  return [el('div', 'kolommen', el('div', '', timerKaart()), el('div', '', onderdeel('streak', streakKaart), studietijdKaart()))];
}
// Een afgevinkte taak telt mee voor je streak.
async function noteerTaak(t, klaar) {
  if (BEKIJK || !gebruiker) return;
  if (!klaar) {
    activiteit = activiteit.filter(a => !(a.soort === 'taak' && a.item_id === t.id));
    await db.from('activiteit').delete().eq('soort', 'taak').eq('item_id', t.id);
  } else if (!activiteit.some(a => a.soort === 'taak' && a.item_id === t.id)) {
    const rij = { id: crypto.randomUUID(), soort: 'taak', begon: new Date().toISOString(), dag: dagSleutel(new Date()), seconden: 0, vak: t.vak || '', titel: (t.naam || '').slice(0, 300), item_id: t.id };
    activiteit.unshift(rij);
    await db.from('activiteit').insert(rij);
  }
}

// ---------- aftellers ----------
function aftelLijst() {
  const vandaag = dag0(new Date()), p = examenNu(), bijExamens = new Set(p ? examenLijst(p).flatMap(e => e.leden) : []);
  const komend = agenda().filter(e => dag0(e.van) > vandaag && !bijExamens.has(e.id)); // examens staan al in hun eigen blok
  const vakantie = [], gezien = new Set(), eigenBlok = !(inst.vandaag?.uit || []).includes('vakantie');
  for (const e of eigenBlok ? [] : komend) { const n = (e.naam || e.vak || '').trim(); if (e.soort !== 'les' && /vakantie|verlof|vrijaf/i.test(n) && !gezien.has(n.toLowerCase())) { gezien.add(n.toLowerCase()); vakantie.push({ naam: n, datum: e.van }); } }
  const toetsen = komend.filter(e => e.soort === 'taak' && !e.klaar && (/toets|examen/i.test(e.type || '') || /examen|proefwerk|herhalingstoets|grote toets|\bexam\b/i.test(e.naam || '')))
    .slice(0, 3).map(e => ({ naam: [e.vak, e.naam].filter(Boolean).join(' · ') || 'Toets', datum: e.van }));
  const eigen = (inst.aftellers || []).filter(a => dag0(a.datum + 'T00:00') >= vandaag).map(a => ({ naam: a.naam, datum: a.datum + 'T00:00', id: a.id }));
  return [...vakantie.slice(0, 2), ...toetsen, ...eigen].sort((a, b) => new Date(a.datum) - new Date(b.datum));
}
function aftelVenster() {
  const d = $('venster'), naam = el('input'), datum = el('input');
  Object.assign(naam, { required: true, maxLength: 60, placeholder: 'bv. Uitstap' });
  Object.assign(datum, { type: 'date', required: true, min: dagSleutel(new Date()) });
  const kop = el('h3', '', 'Eigen datum'); kop.id = 'vtitel';
  const form = el('form', '', kop, el('label', '', 'Naam', naam), el('label', '', 'Datum', datum), el('div', 'knoppen', el('button', 'knop', 'Opslaan'), knop('knop stil', () => d.close(), 'Annuleer')));
  form.onsubmit = e => { e.preventDefault(); doe(async () => { await bewaarInst({ aftellers: [...(inst.aftellers || []).filter(a => a.datum >= dagSleutel(new Date())), { id: crypto.randomUUID(), naam: naam.value.trim(), datum: datum.value }].slice(-30) }); d.close(); teken(); }); };
  venster(form);
}
function aftelKaart() {
  const vandaag = dag0(new Date()), l = aftelLijst();
  return el('section', 'kaart', el('h3', '', 'Aftellen'),
    l.length > 1 ? kaartenRij('Aftellen', l.map(a => { const n = Math.round((dag0(a.datum) - vandaag) / 864e5);
      return el('div', 'snapkaart', el('div', 'snapkop', el('b', 'snapgetal', String(n)), el('small', 'mut', n === 1 ? 'dag' : 'dagen'), el('span', 'groei'),
        a.id && !BEKIJK ? Object.assign(knop('pen', () => doe(async () => { await bewaarInst({ aftellers: inst.aftellers.filter(x => x.id !== a.id) }); teken(); }), '✕'), { ariaLabel: 'Verwijder ' + a.naam }) : null), el('b', 'snapnaam', a.naam), el('small', 'mut', lang(a.datum))); }))
      : l.length ? el('div', 'aftellers', ...l.map(a => { const n = Math.round((dag0(a.datum) - vandaag) / 864e5);
      return el('div', 'aftel', el('div', 'agetal', el('b', '', n), el('small', '', n === 1 ? 'dag' : 'dagen')), el('div', 'groei', el('b', 'naam', a.naam), el('small', 'mut', lang(a.datum))),
        a.id && !BEKIJK ? Object.assign(knop('pen', () => doe(async () => { await bewaarInst({ aftellers: inst.aftellers.filter(x => x.id !== a.id) }); teken(); }), '✕'), { ariaLabel: 'Verwijder ' + a.naam }) : null); }))
      : el('p', 'mut', 'Nog niets om naar uit te kijken.'),
    BEKIJK ? null : el('div', 'knoppen', knop('knop stil', aftelVenster, '+ Eigen datum')));
}

// ---------- notities ----------
let katexKlaar;
function laadKatex() {
  return katexKlaar ||= new Promise((ok, mis) => {
    const css = Object.assign(el('link'), { rel: 'stylesheet', href: '../katex/katex.min.css' });
    const js = Object.assign(el('script'), { src: '../katex/katex.min.js', onload: ok, onerror: () => { katexKlaar = null; mis(); } });
    document.head.append(css, js);
  });
}
// Tekst met $formules$. Alles gaat als tekst de pagina in; enkel KaTeX maakt er opmaak van.
function metFormules(tekst) {
  const span = el('span');
  tekst.split(/(\$[^$\n]+\$)/).forEach(deel => {
    if (!/^\$[^$\n]+\$$/.test(deel)) return deel && span.append(deel);
    const f = el('span', 'formule', deel);
    span.append(f);
    laadKatex().then(() => katex.render(deel.slice(1, -1), f, { throwOnError: false, trust: false, maxExpand: 100 })).catch(() => {});
  });
  return span;
}
// "- " is een opsomming, "[ ] " en "[x] " zijn vakjes om af te vinken.
function toonTekst(tekst, vink) {
  const uit = el('div', 'notitietekst');
  let lijst_ = null;
  tekst.split('\n').forEach((regel, nr) => {
    const vak = /^\s*\[( |x|X)?\]\s?(.*)$/.exec(regel), punt = /^\s*[-•]\s+(.*)$/.exec(regel);
    if (punt) { if (!lijst_) uit.append(lijst_ = el('ul')); lijst_.append(el('li', '', metFormules(punt[1]))); return; }
    lijst_ = null;
    if (vak) {
      const c = el('input'); Object.assign(c, { type: 'checkbox', checked: /x/i.test(vak[1] || ''), disabled: !vink });
      c.onchange = () => vink(nr, c.checked);
      uit.append(el('label', 'keuze' + (c.checked ? ' af' : ''), c, metFormules(vak[2])));
    } else uit.append(regel.trim() ? el('p', '', metFormules(regel)) : el('br'));
  });
  return uit;
}
async function kleineFoto(bestand) {
  const beeld = await createImageBitmap(bestand);
  for (const [zijde, kwaliteit] of [[1600, .82], [1400, .75], [1100, .7], [800, .65]]) {
    const f = Math.min(1, zijde / Math.max(beeld.width, beeld.height)), c = el('canvas');
    c.width = Math.round(beeld.width * f); c.height = Math.round(beeld.height * f);
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(beeld, 0, 0, c.width, c.height);
    const uit = c.toDataURL('image/jpeg', kwaliteit);
    if (uit.length <= 700000) return uit;
  }
  throw new Error('Deze foto is te groot.');
}
const notitiesVan = vakId => notities.filter(n => n.vak_id === vakId);
function notitieBlok(vak) {
  if (BEKIJK) return null;
  return onderdeel('notities', () => {
    const l = notitiesVan(vak.id);
    return el('div', 'notities', el('div', 'rij', el('h3', '', 'Notities'), knop('doelknop', () => bewerkNotitie(vak, null), '+ Notitie')),
      ...l.map(n => knop('item notitie', () => bekijkNotitie(vak, n), el('span', 'type t-not', '✎'), el('span', 'groei', el('b', 'naam', n.titel || 'Zonder titel'), el('small', 'mut knip', n.tekst.replace(/\$|\[[ x]?\]/gi, '').slice(0, 80) || '—')))),
      l.length ? null : el('p', 'mut', 'Nog geen notities bij dit vak.'));
  });
}
async function fotosVan(id) {
  const { data, error } = await db.from('notitie_fotos').select('id,data').eq('notitie_id', id).order('gemaakt');
  if (error) throw new Error(error.message);
  return Array.isArray(data) ? data : [];
}
const fotoRij = (fotos, weg) => el('div', 'fotos', ...fotos.map(f => { const img = Object.assign(el('img'), { src: f.data, alt: 'Foto bij notitie' });
  return el('figure', '', weg ? img : knop('fotoknop', () => img.classList.toggle('groot'), img), weg ? Object.assign(knop('pen', () => weg(f), '✕'), { ariaLabel: 'Foto verwijderen' }) : null); }));
function bekijkNotitie(vak, n) {
  const d = $('venster'), kop = el('h3', '', n.titel || 'Zonder titel'); kop.id = 'vtitel';
  const vink = (nr, ja) => doe(async () => {
    const regels = n.tekst.split('\n'); regels[nr] = regels[nr].replace(/\[( |x|X)?\]/, ja ? '[x]' : '[ ]');
    await schrijfNotitie({ ...n, tekst: regels.join('\n') }, false);
    n.tekst = regels.join('\n'); bekijkNotitie(vak, n); teken();
  });
  const plek = el('div', '', el('p', 'mut', 'Foto’s laden…'));
  venster(kop, el('p', 'mut', `${vak.naam} · ${kort(n.bijgewerkt)}`), toonTekst(n.tekst, vink), plek,
    el('div', 'knoppen', knop('knop', () => bewerkNotitie(vak, n), 'Aanpassen'), knop('knop stil', () => d.close(), 'Sluiten')));
  d.classList.add('ruim');
  fotosVan(n.id).then(f => plek.replaceChildren(f.length ? fotoRij(f) : '')).catch(() => plek.replaceChildren(el('p', 'mut', 'Foto’s konden niet laden.')));
}
async function schrijfNotitie(n, nieuw) {
  const rij = { vak_id: n.vak_id, titel: n.titel, tekst: n.tekst, bijgewerkt: new Date().toISOString() };
  const { error } = nieuw ? await db.from('notities').insert({ id: n.id, ...rij }) : await db.from('notities').update(rij).eq('id', n.id);
  if (error) throw new Error(error.message);
  notities = [{ id: n.id, ...rij }, ...notities.filter(x => x.id !== n.id)];
}
function bewerkNotitie(vak, n) {
  const d = $('venster'), titel = el('input'), tekst = el('textarea');
  Object.assign(titel, { value: n?.titel || '', maxLength: 200, placeholder: 'Titel' });
  Object.assign(tekst, { value: n?.tekst || '', rows: 8, maxLength: 20000, placeholder: 'Typ hier. "- " maakt een opsomming.' });
  const voorbeeld = el('div', 'voorbeeld'), plek = el('div');
  let oud = [], nieuw = [], weg = [], wacht;
  const ververs_ = () => { voorbeeld.replaceChildren(el('small', 'mut', 'Voorbeeld'), toonTekst(tekst.value)); voorbeeld.hidden = !/\$|^\s*(\[|[-•] )/m.test(tekst.value); };
  tekst.oninput = () => { clearTimeout(wacht); wacht = setTimeout(ververs_, 200); };
  // Zet tekst op de plaats van de cursor; wat geselecteerd was, komt waar ▢ staat.
  const invoeg = (sjabloon, formule) => {
    const a = tekst.selectionStart, b = tekst.selectionEnd, keuze = tekst.value.slice(a, b), voor = tekst.value.slice(0, a);
    const regel = voor.slice(voor.lastIndexOf('\n') + 1);
    const binnen = (regel.match(/\$/g) || []).length % 2 === 1;
    let stuk = sjabloon.replace('▢', keuze || (formule ? 'a' : ''));
    if (formule && !binnen) stuk = `$${stuk}$`;
    if (!formule && regel) stuk = '\n' + stuk;
    tekst.setRangeText(stuk, a, b, 'end'); tekst.focus(); ververs_();
  };
  const tekenFotos = () => plek.replaceChildren(fotoRij([...oud.filter(f => !weg.includes(f.id)), ...nieuw], f => { if (f.id) weg.push(f.id); else nieuw = nieuw.filter(x => x !== f); tekenFotos(); }));
  const kies = el('input'); Object.assign(kies, { type: 'file', accept: 'image/*', multiple: true, hidden: true });
  kies.onchange = () => doe(async () => {
    for (const b of kies.files) { if (oud.length - weg.length + nieuw.length >= 10) { toast('Hoogstens 10 foto’s per notitie.'); break; } nieuw.push({ data: await kleineFoto(b) }); tekenFotos(); }
    kies.value = '';
  });
  const balk = el('div', 'opmaak', ...[['• Lijst', '- ▢'], ['☐ Vakje', '[ ] ▢']].map(([t, s]) => knop('opmaakknop', () => invoeg(s), t)),
    ...[['Breuk', '\\frac{▢}{b}'], ['√', '\\sqrt{▢}'], ['xⁿ', '▢^{2}'], ['xₙ', '▢_{1}'], ['×', '\\cdot '], ['Δ', '\\Delta ']].map(([t, s]) => knop('opmaakknop', () => invoeg(s, true), t)),
    knop('opmaakknop', () => kies.click(), '📷 Foto'));
  const kop = el('h3', '', n ? 'Notitie aanpassen' : 'Nieuwe notitie'); kop.id = 'vtitel';
  let bezig_ = false;
  const form = el('form', '', kop, el('label', '', `${vak.naam}`, titel), balk, kies, tekst, voorbeeld, plek,
    el('div', 'knoppen', el('button', 'knop', 'Opslaan'), knop('knop stil', () => d.close(), 'Annuleer'),
      n && knop('knop stil rood', async () => { if (await bevestig('Deze notitie verwijderen?')) doe(async () => { const { error } = await db.from('notities').delete().eq('id', n.id); if (error) throw new Error(error.message); notities = notities.filter(x => x.id !== n.id); d.close(); teken(); }); }, 'Verwijder')));
  form.onsubmit = e => {
    e.preventDefault();
    if (bezig_) return;
    if (!titel.value.trim() && !tekst.value.trim() && !nieuw.length && !oud.length) return meldFout('Deze notitie is nog leeg.');
    bezig_ = true;
    const rij = { id: n?.id || crypto.randomUUID(), vak_id: vak.id, titel: titel.value.trim(), tekst: tekst.value };
    let bestaat = !!n;
    doe(async () => {
      await schrijfNotitie(rij, !bestaat); bestaat = true; n = rij;
      if (weg.length) { const { error } = await db.from('notitie_fotos').delete().in('id', weg); if (error) throw new Error(error.message); weg = []; }
      while (nieuw.length) { const { error } = await db.from('notitie_fotos').insert({ notitie_id: rij.id, data: nieuw[0].data }); if (error) throw new Error(error.message); nieuw.shift(); }
      d.close(); teken();
    }).finally(() => bezig_ = false);
  };
  venster(form);
  d.classList.add('ruim');
  ververs_();
  if (n) fotosVan(n.id).then(f => { oud = f; tekenFotos(); }).catch(() => toast('Foto’s konden niet laden.'));
}
