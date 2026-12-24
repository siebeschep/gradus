// Beheerapp: enkel voor wie in de tabel "beheerders" staat. De database weigert al de rest.
const db = supabase.createClient(GRADUS.url, GRADUS.sleutel);
const $ = id => document.getElementById(id);
function el(tag, klas, ...inhoud) { const e = document.createElement(tag); if (klas) e.className = klas; e.append(...inhoud.filter(x => x !== null && x !== undefined && x !== false).map(x => typeof x === 'number' ? String(x) : x)); return e; }
const knop = (klas, klik, ...inhoud) => { const k = el('button', klas, ...inhoud); k.type = 'button'; k.onclick = klik; return k; };
const kaart = (titel, ...inhoud) => el('section', 'kaart', titel && el('h3', '', titel), ...inhoud);
const leeg = t => el('div', 'leeg mut', t);
const NIVEAUS = { secundair: 'Secundair', hogeschool: 'Hogeschool', universiteit: 'Universiteit' };
const datum = d => d ? new Date(d).toLocaleDateString('nl-BE', { day: 'numeric', month: 'short', year: 'numeric' }) : 'nooit';

let rapporten = [], groepen = [], ledenTel = {}, meldingen = [], wie_ = null, soort = 'punt', items = [], info = { contact: '', ouder: '' }, gebruikers = [], scholen = [], vakanties = [], semesters = [], examens = [], vakRegels = [], scherm = 'overzicht', zoek = '', filter = '';
const schoolVan = id => scholen.find(s => s.id === id);
const opSchool = id => gebruikers.filter(g => g.school === id).length;


// Eigen bevestigingsvenster in plaats van het venster van de browser.
function bevestig(tekst, label) {
  return new Promise(klaar => {
    const slecht = /verwijder|blokkeer|definitief/i.test(tekst), ja = label || (/verlaten/i.test(tekst) ? 'Verlaten' : /blokkeer/i.test(tekst) ? 'Blokkeren' : /verwijder/i.test(tekst) ? 'Verwijderen' : 'Ja');
    const d = el('dialog', 'bevestig'); d.setAttribute('aria-label', 'Bevestigen');
    const sluit = r => { d.close(); d.remove(); klaar(r); };
    const nee = knop('knop stil', () => sluit(false), 'Annuleer'); nee.autofocus = true;
    d.append(el('p', 'tekst', tekst), el('div', 'knoppen', knop(slecht ? 'knop stil rood' : 'knop', () => sluit(true), ja), nee));
    d.addEventListener('cancel', e => { e.preventDefault(); sluit(false); });
    document.body.append(d); d.showModal(); nee.focus();
  });
}
let toastTijd;
function toast(t) { $('toast').textContent = t; $('toast').hidden = false; clearTimeout(toastTijd); toastTijd = setTimeout(() => $('toast').hidden = true, 4000); }
const ok = ({ data, error }) => { if (error) throw new Error(error.message); return data; };
async function laad() {
  const [g, s, i, m] = await Promise.all([db.rpc('beheer_gebruikers'), db.from('scholen').select('*').order('naam'), db.from('app_info').select('contact,ouder,onderhoud,onderhoud_tekst').maybeSingle(), db.from('meldingen').select('*').order('aangemaakt', { ascending: false }).limit(500)]);
  gebruikers = ok(g); scholen = ok(s); info = ok(i) || info; meldingen = ok(m);
  const f = await db.from('schakelaars').select('bereik,doel,functie,stand');
  schakel = Array.isArray(f.data) ? f.data : ok(f) || [];
  const v = await db.from('vakanties').select('*').order('van');
  vakanties = Array.isArray(v.data) ? v.data : ok(v) || [];
  const sm = await db.from('semesters').select('*').order('start1');
  semesters = Array.isArray(sm.data) ? sm.data : [];
  const ex = await db.from('examenperiodes').select('*').order('van');
  examens = Array.isArray(ex.data) ? ex.data : [];
  const vn = await db.from('vaknamen').select('*').order('van');
  vakRegels = Array.isArray(vn.data) ? vn.data.filter(x => x.sleutel) : [];
  try {
    const [r, gr, l] = await Promise.all([db.from('rapporten').select('*').order('aangemaakt', { ascending: false }), db.from('groepen').select('id,naam,soort,eigenaar,aangemaakt').order('aangemaakt', { ascending: false }), db.from('groep_leden').select('groep_id')]);
    rapporten = Array.isArray(r.data) ? r.data : []; groepen = Array.isArray(gr.data) ? gr.data : []; ledenTel = {};
    for (const x of Array.isArray(l.data) ? l.data : []) ledenTel[x.groep_id] = (ledenTel[x.groep_id] || 0) + 1;
  } catch { /* rapporten zijn extra */ }
  if (scherm === 'gegevens') await laadItems();
  await laadNotis();
}
const ververs = async () => { try { await laad(); teken(); } catch (e) { toast('Kon niet laden: ' + e.message); } };
// Voert iets uit, sluit het venster en laadt opnieuw; een fout blijft zichtbaar in het venster.
async function doe(actie, klaar, melding) {
  try { await actie(); $('venster').close(); await laad(); teken(); if (klaar) toast(klaar); if (melding) vraagMelding(melding); }
  catch (e) {
    const d = $('venster'); if (!d.open) return toast('Niet gelukt: ' + e.message);
    d.querySelector('.fout-tekst')?.remove(); d.append(el('p', 'fout-tekst rood', 'Niet gelukt: ' + e.message));
  }
}

// ---------- meldingen naar gebruikers ----------
// Na een aanpassing kies je zelf of de gebruiker het te weten komt. Zulke berichten kan die niet uitzetten.
async function verstuur(doelen, titel, tekst, scherm_) {
  let n = 0;
  for (const [bereik, doel] of doelen) n += ok(await db.rpc('beheer_meld', { p_bereik: bereik, p_doel: doel, p_titel: titel, p_tekst: tekst, p_scherm: scherm_ })) || 0;
  return n;
}
const verstuurd = n => toast(`Melding verstuurd naar ${n} ${n === 1 ? 'gebruiker' : 'gebruikers'}.`);
function meldVelden(titel = '', tekst = '') {
  const t = el('input'), x = el('textarea');
  Object.assign(t, { type: 'text', required: true, maxLength: 120, value: titel });
  Object.assign(x, { rows: 3, maxLength: 500, value: tekst });
  return { t, x, velden: [el('label', '', 'Titel', t), el('label', '', 'Bericht (mag leeg)', x)] };
}
function vraagMelding({ doelen, titel, tekst = '', scherm: scherm_ = 'vandaag' }) {
  if (!doelen.length) return;
  const d = $('venster'), { t, x, velden } = meldVelden(titel, tekst);
  const kop = el('h3', '', 'Melding sturen?'); kop.id = 'vtitel'; kop.tabIndex = -1; kop.autofocus = true;
  const wie = doelen.map(([b, id]) => b === 'iedereen' ? 'iedereen' : b === 'niveau' ? NIVEAUS[id] : b === 'school' ? schoolVan(id)?.naam || 'de school' : gebruikers.find(g => g.id === id)?.naam || gebruikers.find(g => g.id === id)?.email || 'de gebruiker').join(', ');
  const form = el('form', '', kop, el('p', 'mut', 'Aan: ' + wie), ...velden,
    el('div', 'knoppen', el('button', 'knop', 'Verstuur melding'), knop('knop stil', () => d.close(), 'Niet melden')));
  let bezig_ = false;
  form.onsubmit = async e => {
    e.preventDefault();
    if (bezig_) return;
    bezig_ = true;
    try { const n = await verstuur(doelen, t.value, x.value, scherm_); d.close(); verstuurd(n); }
    catch (err) { bezig_ = false; toast('Niet gelukt: ' + err.message); }
  };
  d.replaceChildren(form);
  d.showModal();
}
function berichtKaart() {
  const wie = el('select'); wie.ariaLabel = 'Aan wie';
  const groep = (label, lijst_) => { if (lijst_.length) wie.append(el('optgroup', '', ...lijst_.map(([w, n]) => new Option(n, w)))); if (lijst_.length) wie.lastChild.label = label; };
  wie.append(new Option('Iedereen', 'iedereen|'));
  groep('Niveau', Object.entries(NIVEAUS).map(([k, n]) => ['niveau|' + k, n]));
  groep('School', scholen.map(s => ['school|' + s.id, s.naam]));
  groep('Gebruiker', gebruikers.map(g => ['gebruiker|' + g.id, g.naam ? `${g.naam} (${g.email})` : g.email]));
  const open_ = el('select'); for (const [w, n] of [['vandaag', 'Vandaag'], ['punten', 'Punten'], ['agenda', 'Agenda'], ['focus', 'Focus'], ['berichten', 'Berichten'], ['bestanden', 'Vakken'], ['profiel', 'Profiel']]) open_.append(new Option(n, w));
  const { t, x, velden } = meldVelden();
  const form = el('form', '', el('label', '', 'Aan', wie), ...velden, el('label', '', 'Opent op het scherm', open_), el('div', 'knoppen', el('button', 'knop', 'Verstuur')));
  form.onsubmit = async e => {
    e.preventDefault();
    if (!await bevestig(`Deze melding versturen naar: ${wie.selectedOptions[0].textContent}?`)) return;
    try { const n = await verstuur([wie.value.split('|')], t.value, x.value, open_.value); form.reset(); verstuurd(n); }
    catch (err) { toast('Niet gelukt: ' + err.message); }
  };
  return kaart('Bericht sturen', form);
}

// ---------- formulieren ----------
function formulier(titel, velden, opslaan, ...extra) {
  const d = $('venster'), invoer = {};
  const kop = el('h3', '', titel); kop.id = 'vtitel'; kop.tabIndex = -1; kop.autofocus = true;
  const form = el('form', '', kop, ...velden.map(([sleutel, naam, waarde, soort = 'text']) => {
    let i;
    if (Array.isArray(soort)) { i = el('select'); for (const [w, t] of soort) i.append(new Option(t, w)); i.value = waarde ?? ''; }
    else { i = el('input'); i.type = soort; if (soort === 'number') Object.assign(i, { min: 0, max: 100 }); else i.maxLength = 100; i.value = waarde ?? ''; }
    invoer[sleutel] = i;
    return el('label', '', naam, i);
  }), el('div', 'knoppen', el('button', 'knop', 'Opslaan'), knop('knop stil', () => d.close(), 'Annuleer'), ...extra.filter(Boolean)));
  form.onsubmit = e => { e.preventDefault(); const v = Object.fromEntries(Object.entries(invoer).map(([k, i]) => [k, i.value.trim()])); doe(() => opslaan(v), 'Opgeslagen.', opslaan.melding?.(v)); };
  d.replaceChildren(form);
  d.showModal();
}
const getalOfNiets = v => v === '' ? null : Number(v);
function bewerkSchool(s) {
  const anderen = s ? scholen.filter(x => x.id !== s.id && x.niveau === s.niveau) : [];
  const samen = anderen.length ? el('select') : null;
  if (samen) {
    samen.ariaLabel = 'Samenvoegen met';
    samen.append(new Option('Samenvoegen met…', ''), ...anderen.map(x => new Option(x.naam, x.id)));
    samen.onchange = async () => { const naar = schoolVan(samen.value); if (naar && await bevestig(`"${s.naam}" samenvoegen met "${naar.naam}"? Leerlingen gaan mee en "${s.naam}" verdwijnt.`)) doe(async () => ok(await db.rpc('beheer_voeg_samen', { p_van: s.id, p_naar: naar.id })), 'Samengevoegd.', { doelen: [['school', naar.id]], titel: 'Je school is aangepast', tekst: naar.naam, scherm: 'profiel' }); else samen.value = ''; };
  }
  formulier(s ? 'School aanpassen' : 'Nieuwe school', [
    ['naam', 'Naam', s?.naam], ['afkorting', 'Afkorting', s?.afkorting], ['gemeente', 'Gemeente', s?.gemeente],
    ['niveau', 'Niveau', s?.niveau || 'secundair', Object.entries(NIVEAUS)], ['dw', 'Dagelijks werk in % (leeg = onbekend)', s?.dw, 'number'],
    ['status', 'Status', s?.status || 'goed', [['goed', 'Goedgekeurd: iedereen ziet ze'], ['wacht', 'Wacht: enkel de toevoeger ziet ze']]]
  ], Object.assign(async v => {
    const rij = { ...v, dw: getalOfNiets(v.dw) };
    ok(s ? await db.from('scholen').update(rij).eq('id', s.id) : await db.from('scholen').insert(rij));
  }, { melding: v => s && opSchool(s.id) ? { doelen: [['school', s.id]], titel: 'Je school is aangepast', tekst: v.naam, scherm: 'profiel' } : null }), s && knop('knop stil rood', () => wisSchool(s), 'Verwijder'), samen);
}
async function wisSchool(s) {
  const n = opSchool(s.id);
  const leden = gebruikers.filter(g => g.school === s.id).map(async g => ['gebruiker', g.id]);
  if (await bevestig(`"${s.naam}" verwijderen?` + (n ? ` ${n} gebruiker(s) moeten dan opnieuw een school kiezen.` : ''))) doe(async () => {
    for (const g of gebruikers.filter(g => g.school === s.id)) ok(await db.rpc('beheer_pas_gebruiker', { p_id: g.id, p_velden: { school: '' } }));
    ok(await db.from('scholen').delete().eq('id', s.id));
  }, 'Verwijderd.', leden.length ? { doelen: leden, titel: 'Kies opnieuw je school', tekst: s.naam + ' staat niet meer in de lijst.', scherm: 'profiel' } : null);
}
function bewerkGebruiker(g) {
  formulier(g.naam || g.email, [
    ['naam', 'Voornaam', g.naam], ['niveau', 'Niveau', g.niveau || '', [['', 'Nog niet gekozen'], ...Object.entries(NIVEAUS)]],
    ['school', 'School', g.school || '', [['', 'Geen'], ...scholen.map(s => [s.id, `${s.naam} (${NIVEAUS[s.niveau].toLowerCase()})`])]],
    ['klas', 'Klas of opleiding', g.klas], ['jaar', 'Jaar (hoger onderwijs)', g.jaar], ['aandeel', 'Dagelijks werk in %', g.aandeel ?? 40, 'number']
  ], Object.assign(async v => ok(await db.rpc('beheer_pas_gebruiker', { p_id: g.id, p_velden: { ...v, aandeel: getalOfNiets(v.aandeel) ?? 40 } })), { melding: () => ({ doelen: [['gebruiker', g.id]], titel: 'Je gegevens zijn aangepast', scherm: 'profiel' }) }),
  !g.beheerder && knop('knop stil', async () => { if (g.geblokkeerd || await bevestig(`${g.email} blokkeren? Die kan dan niet meer aanmelden en de extensie wordt ontkoppeld.`)) doe(async () => ok(await db.rpc('beheer_blokkeer', { p_id: g.id, p_aan: !g.geblokkeerd })), g.geblokkeerd ? 'Gedeblokkeerd.' : 'Geblokkeerd.', g.geblokkeerd ? { doelen: [['gebruiker', g.id]], titel: 'Je account werkt weer' } : null); }, g.geblokkeerd ? 'Deblokkeer' : 'Blokkeer'),
  !g.beheerder && knop('knop stil rood', async () => { if (await bevestig(`${g.email} en al zijn gegevens definitief verwijderen? Dit kan niet ongedaan gemaakt worden.`)) doe(async () => ok(await db.rpc('beheer_verwijder', { p_id: g.id })), 'Account verwijderd.'); }, 'Verwijder account'));
}

// ---------- gegevens van een gebruiker (berichten enkel na een melding; de database bewaakt dat) ----------
const SOORTEN = { punt: 'Punten', agenda: 'Agenda', vak: 'Vakken', bestand: 'Bestanden', bericht: 'Berichten' };
// Wat je kiest als soort, en hoe het bewaard wordt.
const AGENDASOORT = { les: ['les', ''], taak: ['taak', 'Taak'], toets: ['taak', 'Toets'], meebrengen: ['taak', 'Meebrengen'], afspraak: ['andere', 'Afspraak'], algemeen: ['andere', 'Algemeen'], examen: ['andere', 'Examen'], activiteit: ['andere', 'Activiteit'], vrij: ['andere', 'Vrije dag'] };
const keuzeVan = e => e.soort === 'taak' ? (/toets|proef|examen/i.test(e.type || '') || e.afkorting === 'TO' ? 'toets' : /meebreng/i.test(e.type || '') || e.afkorting === 'ME' ? 'meebrengen' : 'taak')
  : e.soort === 'andere' ? (/^vrije dag$/i.test(e.type || '') || e.pe === 'planned-lesson-free-days' ? 'vrij' : /^activiteit$/i.test(e.type || '') ? 'activiteit' : /^examen$/i.test(e.type || '') ? 'examen' : /algemeen/i.test(e.type || '') || e.pe === 'planned-generics' ? 'algemeen' : 'afspraak') : 'les';
const naarSoort = v => { if (v.keuze === undefined) return v; const [soort, type] = AGENDASOORT[v.keuze]; const { keuze, ...rest } = v; return { ...rest, soort, type }; };
const VELDEN = {
  punt: [['titel', 'Titel'], ['vak', 'Vak'], ['score', 'Punt (bv. 14/20)'], ['datum', 'Datum', 'date'], ['onderdeel', 'Onderdeel (DW of PW)'], ['periode', 'Periode'], ['leerkracht', 'Leerkracht'], ['feedback', 'Feedback', 'area'], ['formatief', 'Formatief (telt niet mee)', [['', 'Automatisch herkennen'], ['ja', 'Ja'], ['nee', 'Nee']]]],
  agenda: [['keuze', 'Soort', [['les', 'Les'], ['taak', 'Taak'], ['toets', 'Toets'], ['examen', 'Examen'], ['afspraak', 'Afspraak'], ['algemeen', 'Algemeen'], ['meebrengen', 'Meebrengen'], ['activiteit', 'Activiteit'], ['vrij', 'Vrije dag']]], ['vak', 'Vak'], ['naam', 'Onderwerp of omschrijving'], ['heleDag', 'Hele dag', 'checkbox'], ['van', 'Begin', 'datetime-local'], ['tot', 'Einde', 'datetime-local'], ['lokaal', 'Lokaal'], ['leerkracht', 'Leerkracht'], ['klaar', 'Afgewerkt', 'checkbox']],
  vak: [['naam', 'Naam'], ['leerkracht', 'Leerkracht']],
  hvak: [['naam', 'Naam'], ['sp', 'Studiepunten'], ['semester', 'Semester', [['1', 'Semester 1'], ['2', 'Semester 2'], ['jaar', 'Jaarvak']]], ['zit1', 'Punt 1e zit (op 20)'], ['zit2', 'Punt 2e zit (op 20)'], ['tolereerd', 'Getolereerd', 'checkbox'], ['leerkracht', 'Docent']],
  bestand: [['naam', 'Naam'], ['pad', 'Map (Hoofdstuk 1 / Oefeningen)', 'pad'], ['url', 'Link (https://…)', 'url']],
  bericht: [['onderwerp', 'Onderwerp'], ['van', 'Van'], ['datum', 'Datum', 'date'], ['tekst', 'Tekst', 'area']]
};
async function haalItems(user, s) {
  const alles = [];
  for (let van = 0; ; van += 1000) {
    const deel = ok(await db.rpc('beheer_items', { p_user: user, p_soort: s }).range(van, van + 999)) || [];
    alles.push(...deel);
    if (deel.length < 1000) return alles;
  }
}
async function laadItems() { items = await haalItems(wie_, soort); }
async function toonGegevens(user, s = 'punt') {
  wie_ = user; soort = s; zoek = ''; items = [];
  scherm = 'gegevens'; teken(); scrollTo(0, 0);
  try { await laadItems(); teken(); } catch (e) { toast('Kon niet laden: ' + e.message); }
}
const waarde = (r, s = soort, user = wie_) => { const g = gebruikers.find(x => x.id === user) || {}; return vakInItem(vakRegels, s, r, { ...r.bron, ...r.eigen }, { id: user, school: g.school, niveau: g.niveau }); };
const titelVan = w => [w.vak, w.titel || w.onderwerp || w.naam].filter(Boolean).join(' · ') || 'Item';
const gelijk = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
const naarInvoer = (v, t) => t === 'pad' ? (v || []).join(' / ') : t === 'date' ? String(v || '').slice(0, 10) : t === 'datetime-local' ? (v ? new Date(new Date(v) - new Date(v).getTimezoneOffset() * 6e4).toISOString().slice(0, 16) : '') : v ?? '';
function itemFormulier(user, s, r) {
  const d = $('venster'), w = r ? waarde(r, s, user) : {}, invoer = {};
  if (s === 'agenda' && w.soort) w.keuze = keuzeVan(w);
  const velden = VELDEN[s === 'vak' && (w.hoger || (!r && ['hogeschool', 'universiteit'].includes(gebruikers.find(g => g.id === user)?.niveau))) ? 'hvak' : s];
  const kop = el('h3', '', r ? 'Aanpassen' : 'Nieuw'); kop.id = 'vtitel'; kop.tabIndex = -1; kop.autofocus = true;
  const form = el('form', '', kop, r?.bron && el('p', 'mut', 'Uit Smartschool. Jouw verbetering blijft staan, ook na het opnieuw ophalen.'), ...velden.map(([k, naam, type = 'text']) => {
    let i;
    if (Array.isArray(type)) { i = el('select'); for (const [v, t] of type) i.append(new Option(t, v)); i.value = w[k] ?? type[0][0]; }
    else { const dag = type === 'datetime-local' && !!w.heleDag; i = el(type === 'area' ? 'textarea' : 'input'); if (type === 'area') i.rows = 5; else i.type = type === 'pad' ? 'text' : dag ? 'date' : type; if (type === 'checkbox') i.checked = !!w[k]; else i.value = dag ? naarInvoer(w[k], type).slice(0, 10) : naarInvoer(w[k], type); if (type === 'datetime-local') i.dataset.tijd = k;
      if (k === 'heleDag') i.onchange = () => { for (const t of i.form.querySelectorAll('[data-tijd]')) { const nu = t.value; if (i.checked) { t.dataset.uur = nu.slice(11); t.type = 'date'; t.value = nu.slice(0, 10); } else { t.type = 'datetime-local'; t.value = nu ? `${nu}T${t.dataset.uur || (t.dataset.tijd === 'van' ? '08:25' : '09:15')}` : ''; } } }; }
    const begin = type === 'checkbox' ? i.checked : i.value;
    invoer[k] = () => {
      const nu = type === 'checkbox' ? i.checked : i.value.trim();
      if (r && (type === 'checkbox' ? i.checked : i.value) === begin) return undefined; // niet aangeraakt
      if (type === 'pad') return nu ? nu.split('/').map(x => x.trim()).filter(Boolean) : [];
      if (type === 'datetime-local') return nu ? new Date(i.type === 'date' ? nu + (k === 'van' ? 'T00:00' : 'T23:59') : nu).toISOString() : '';
      return nu;
    };
    return el('label', k === 'heleDag' ? 'keuze heledag' : type === 'checkbox' ? 'keuze' : '', ...(type === 'checkbox' ? [i, ' ' + naam] : [naam, i]));
  }));
  const bewaar = (eigen, verwijderd, melding) => doe(async () => ok(await db.rpc('beheer_pas_item', { p_user: user, p_soort: s, p_id: r?.id || 'eigen-' + crypto.randomUUID(), p_eigen: eigen, p_verwijderd: verwijderd })), melding, { doelen: [['gebruiker', user]], titel: { punt: 'Je punten zijn aangepast', agenda: 'Je agenda is aangepast', vak: 'Je vakken zijn aangepast', bestand: 'Je bestanden zijn aangepast', bericht: 'Een bericht is aangepast' }[s], scherm: { punt: 'punten', agenda: 'agenda', vak: 'bestanden', bestand: 'bestanden', bericht: 'berichten' }[s] });
  const naamVeld = s === 'vak' ? 'naam' : 'vak', oudeNaam = ['agenda', 'punt', 'vak'].includes(s) && r?.bron?.[naamVeld], lid = gebruikers.find(g => g.id === user);
  let keuzeVak = null;
  if (oudeNaam) {
    const i = [...form.querySelectorAll('label')].find(l => l.firstChild?.textContent === (s === 'vak' ? 'Naam' : 'Vak')).querySelector('input');
    keuzeVak = vakKeuze(i, oudeNaam, items.filter(x => vakSleutel(x.bron?.[naamVeld]) === vakSleutel(oudeNaam)).length || 1, !!lid?.school, r.eigen?.[naamVeld] !== undefined);
    i.closest('label').after(keuzeVak.vak);
  }
  form.append(el('div', 'knoppen', el('button', 'knop', 'Opslaan'), knop('knop stil', () => d.close(), 'Annuleer'),
    r && !r.verwijderd && knop('knop stil rood', async () => { if (await bevestig('Dit item verwijderen bij deze gebruiker?')) bewaar(r.eigen, true, 'Verwijderd.'); }, 'Verwijder'),
    r?.verwijderd && knop('knop stil', () => bewaar(r.eigen, false, 'Teruggezet.'), 'Zet terug'),
    r?.bron && r.eigen && knop('knop stil', () => bewaar(null, false, 'Terug zoals in Smartschool.'), 'Terug naar Smartschool')));
  form.onsubmit = e => {
    e.preventDefault();
    const eigen = { ...r?.eigen };
    for (const [k, lees] of Object.entries(invoer)) {
      const v = lees();
      if (v === undefined) continue;
      for (const [veld, x] of Object.entries(k === 'keuze' ? naarSoort({ keuze: v }) : { [k]: v })) if (r?.bron && gelijk(x, r.bron[veld])) delete eigen[veld]; else eigen[veld] = x;
    }
    if (!r && s === 'vak' && velden === VELDEN.hvak) eigen.hoger = true;
    if (keuzeVak?.overal()) {
      const naar = eigen[naamVeld] ?? w[naamVeld], bereik = keuzeVak.bereik(), doel = bereik === 'gebruiker' ? user : bereik === 'school' ? lid.school : ''; delete eigen[naamVeld];
      return doe(async () => {
        await bewaarVakRegel(db, oudeNaam, naar, bereik, doel);
        if (bereik !== 'gebruiker') ok(await db.from('vaknamen').delete().eq('sleutel', vakSleutel(oudeNaam)).eq('bereik', 'gebruiker').eq('doel', user));
        ok(await db.rpc('beheer_pas_item', { p_user: user, p_soort: s, p_id: r.id, p_eigen: Object.keys(eigen).length ? eigen : null, p_verwijderd: !!r.verwijderd }));
      }, `Heet nu overal "${naar}".`, { doelen: [[bereik, doel]], titel: 'Een vak heeft een andere naam', tekst: `${oudeNaam} heet nu ${naar}.`, scherm: 'vandaag' });
    }
    bewaar(eigen, !!r?.verwijderd, 'Opgeslagen.');
  };
  d.replaceChildren(form);
  d.showModal();
}

// ---------- kijken zoals de leerling ----------
// Dezelfde app als de leerling ziet, in een venster over de beheerapp heen. Aanpassen gaat via de beheerfuncties.
function bekijk(user) {
  const g = gebruikers.find(x => x.id === user), o = $('bekijk');
  const venster = Object.assign(el('iframe'), { ariaLabel: 'Gradus van ' + (g?.naam || g?.email || ''), src: '../index.html?bekijk=' + encodeURIComponent(user) });
  o.replaceChildren(el('div', 'bekijkkop', knop('knop stil', () => history.back(), '‹ Terug'), el('b', 'wiens', g?.naam || g?.email || ''),
    knop('knop stil', () => { sluitKijken(); history.replaceState(null, ''); toonGegevens(user); }, 'Lijst')), venster);
  o.hidden = false;
  document.body.classList.add('kijkt');
  history.pushState({ bekijk: user }, '');
}
function sluitKijken() { const o = $('bekijk'); if (o.hidden) return false; o.hidden = true; o.replaceChildren(); document.body.classList.remove('kijkt'); return true; }
addEventListener('popstate', () => { if (sluitKijken()) ververs(); });

// ---------- meldingen ----------
const openRapporten = () => rapporten.filter(r => r.status === 'open');
const RAPSOORT = { bericht: 'Chatbericht', groep: 'Groep', notitie: 'Gedeelde samenvatting', bestand: 'Bestand', gebruiker: 'Gebruiker' };
const naamVan = id => { const g = gebruikers.find(x => x.id === id); return g?.naam || g?.email || 'Onbekend'; };
// Wat is er gemeld? Haalt de inhoud erbij, zodat je weet waarover het gaat.
async function rapportInhoud(r) {
  if (r.soort === 'bericht') { const x = (await db.from('berichten').select('tekst,user_id,groep_id,verwijderd').eq('id', r.doel).maybeSingle()).data; return x ? { tekst: x.tekst, van: x.user_id, weg: x.verwijderd } : null; }
  if (r.soort === 'notitie') { const x = (await db.from('gedeelde_notities').select('titel,tekst,door').eq('id', r.doel).maybeSingle()).data; return x ? { tekst: `${x.titel}\n${x.tekst}`.slice(0, 1500), van: x.door } : null; }
  if (r.soort === 'bestand') { const x = (await db.from('groep_bestanden').select('naam,grootte,mime,pad,door').eq('id', r.doel).maybeSingle()).data; if (!x) return null; let link = null; try { link = (await db.storage.from('groepbestanden').createSignedUrl(x.pad, 600)).data?.signedUrl; } catch { /* geen link */ } return { tekst: `${x.naam} (${Math.round(x.grootte / 1024)} kB)`, van: x.door, link, foto: /^image\//.test(x.mime || '') }; }
  if (r.soort === 'groep') { const x = groepen.find(g => g.id === r.doel); return x ? { tekst: x.naam, van: x.eigenaar } : null; }
  return null;
}
async function bekijkRapport(r) {
  let x = null; try { x = await rapportInhoud(r); } catch { /* bestaat misschien niet meer */ }
  const kop = el('h3', '', 'Rapport: ' + (RAPSOORT[r.soort] || r.soort)); kop.id = 'vtitel';
  const sluit = () => $('venster').close();
  const weg = async () => {
    if (!await bevestig('Dit onderdeel verwijderen? Dat kan niet ongedaan gemaakt worden.')) return;
    await doe(async () => {
      if (r.soort === 'bericht') ok(await db.from('berichten').update({ verwijderd: true }).eq('id', r.doel));
      else if (r.soort === 'notitie') ok(await db.from('gedeelde_notities').delete().eq('id', r.doel));
      else if (r.soort === 'bestand') ok(await db.from('groep_bestanden').delete().eq('id', r.doel));
      else if (r.soort === 'groep') ok(await db.from('groepen').delete().eq('id', r.doel));
      ok(await db.from('rapporten').update({ status: 'afgehandeld' }).eq('id', r.id));
    }, 'Verwijderd en afgehandeld');
  };
  $('venster').replaceChildren(kop, el('p', 'mut', `Gemeld door ${naamVan(r.melder)} · ${datum(r.aangemaakt)}`), el('p', '', el('b', '', 'Reden: '), r.reden),
    x ? el('div', 'kaart', el('small', 'mut', `Inhoud${x.van ? ' van ' + naamVan(x.van) : ''}${x.weg ? ' (al verwijderd)' : ''}`), el('p', '', x.tekst), x.link ? (x.foto ? (() => { const i = el('img', 'bfoto'); i.src = x.link; return i; })() : null) : null, x.link ? Object.assign(el('a', 'knop stil', 'Bestand openen'), { href: x.link, target: '_blank', rel: 'noopener noreferrer' }) : null) : el('p', 'mut', 'De inhoud bestaat niet meer.'),
    el('div', 'knoppen', x && !x.weg && r.soort !== 'gebruiker' && knop('knop stil rood', weg, 'Inhoud verwijderen'),
      r.status === 'open' && knop('knop', () => doe(async () => ok(await db.from('rapporten').update({ status: 'afgehandeld' }).eq('id', r.id)), 'Afgehandeld'), 'Afhandelen zonder verwijderen'),
      knop('knop stil', sluit, 'Sluiten')));
  if (!$('venster').open) $('venster').showModal();
}
const openMeldingen = () => meldingen.filter(m => m.status === 'open');
async function openMelding(m) {
  try {
    const r = (await haalItems(m.user_id, m.soort)).find(x => x.id === m.item_id);
    if (!r) return toast('Dit item bestaat niet meer.');
    itemFormulier(m.user_id, m.soort, r);
  } catch (e) { toast('Niet gelukt: ' + e.message); }
}
function handelAf(m) {
  formulier('Melding afhandelen', [['antwoord', 'Antwoord aan de leerling (mag leeg)', m.antwoord]],
    Object.assign(async v => ok(await db.from('meldingen').update({ status: 'klaar', antwoord: v.antwoord }).eq('id', m.id)), { melding: v => ({ doelen: [['gebruiker', m.user_id]], titel: 'Je melding is afgehandeld', tekst: v.antwoord, scherm: 'profiel' }) }));
}

// ---------- schermen ----------
const balk = (naam, n, totaal) => { const i = el('i'); i.style.width = (totaal ? n / totaal * 100 : 0) + '%'; return el('div', 'telbalk', el('div', 'rij', el('span', '', naam), el('b', '', n)), el('div', 'spoor', i)); };
function zoekveld(tekst) { const i = el('input'); Object.assign(i, { type: 'search', placeholder: tekst, value: zoek, ariaLabel: tekst }); i.oninput = () => { zoek = i.value; const plek = $('resultaat'); plek.replaceChildren(...SCHERMEN[scherm].lijst()); }; return i; }
function keuzeFilter(opties) { const s = el('select'); s.ariaLabel = 'Filter'; for (const [w, t] of opties) s.append(new Option(t, w)); s.value = filter; s.onchange = () => { filter = s.value; teken(); }; return s; }
// ---------- functies aan/uit en onderhoud ----------
const FUNCTIES = { punten: 'Punten', agenda: 'Agenda', berichten: 'Berichten', vakken: 'Vakken en bestanden', focus: 'Focustimer', streak: 'Streak', aftellen: 'Aftellers', notities: 'Notities', grafieken: 'Grafieken', doelen: 'Doelen en waarschuwingen', halen: 'Wat moet ik halen', melden: 'Fout melden', meldingen: 'Meldingen', examens: 'Examenmodus', boekentas: 'Boekentas' };
const STANDEN = { aan: 'Aan', grijs: 'Grijs (binnenkort)', weg: 'Verborgen' };
let schakel = [], voorWie = 'iedereen'; // 'iedereen', een niveau, of het id van een gebruiker
const bereikVan = w => w === 'iedereen' ? ['iedereen', ''] : NIVEAUS[w] ? ['niveau', w] : ['gebruiker', w];
const regelVan = (w, functie) => { const [b, d] = bereikVan(w); return schakel.find(s => s.bereik === b && s.doel === d && s.functie === functie)?.stand; };
async function zetStand(w, functie, stand) {
  const [bereik, doel] = bereikVan(w);
  // Bij iedereen is "aan" de standaard; bij niveau en gebruiker betekent leeg: volg wat erboven staat.
  if (!stand || (w === 'iedereen' && stand === 'aan')) ok(await db.from('schakelaars').delete().eq('bereik', bereik).eq('doel', doel).eq('functie', functie));
  else ok(await db.from('schakelaars').upsert({ bereik, doel, functie, stand }));
}
function functieRij(f, naam) {
  const s = el('select'); s.ariaLabel = naam;
  if (voorWie !== 'iedereen') {
    const erboven = !NIVEAUS[voorWie] && regelVan(gebruikers.find(g => g.id === voorWie)?.niveau || 'secundair', f) || regelVan('iedereen', f) || 'aan';
    s.append(new Option(`Volgt algemeen (${STANDEN[erboven].toLowerCase()})`, ''));
  }
  for (const [w, t] of Object.entries(STANDEN)) s.append(new Option(t, w));
  s.value = regelVan(voorWie, f) || (voorWie === 'iedereen' ? 'aan' : '');
  s.onchange = () => doe(() => zetStand(voorWie, f, s.value), 'Opgeslagen.', { doelen: [bereikVan(voorWie)], titel: 'Er is iets veranderd in Gradus', tekst: `${naam}: ${s.value ? STANDEN[s.value].toLowerCase() : 'volgt weer de algemene instelling'}.` });
  return el('div', 'regel', el('b', 'groei', naam), s);
}
function onderhoudKaart() {
  const tekst = el('textarea'); Object.assign(tekst, { rows: 2, maxLength: 500, value: info.onderhoud_tekst || '', placeholder: 'Bericht voor de leerlingen (optioneel)', ariaLabel: 'Onderhoudsbericht' });
  const zet = aan_ => doe(async () => ok(await db.from('app_info').update({ onderhoud: aan_, onderhoud_tekst: tekst.value.trim() }).eq('id', true)), aan_ ? 'Onderhoud staat aan.' : 'Onderhoud staat uit.', { doelen: [['iedereen', '']], titel: aan_ ? 'Gradus is even in onderhoud' : 'Gradus werkt weer', tekst: aan_ ? tekst.value.trim() : '' });
  return kaart('Onderhoudsmodus', el('p', info.onderhoud ? 'rood' : 'mut', info.onderhoud ? 'Aan: niemand behalve jij kan Gradus gebruiken.' : 'Uit: Gradus werkt gewoon.'), tekst,
    el('div', 'knoppen', info.onderhoud ? knop('knop', () => zet(false), 'Onderhoud uitzetten') : knop('knop stil rood', async () => { if (await bevestig('Onderhoud aanzetten? Niemand behalve jij kan Gradus dan gebruiken.')) zet(true); }, 'Onderhoud aanzetten'),
      info.onderhoud ? knop('knop stil', () => zet(true), 'Bericht opslaan') : null));
}

const SCHERMEN = {
  vakanties: { titel: 'Vakanties', acties: () => [knop('knop stil', () => bewerkSemester(), '+ Semester'), knop('knop stil', () => bewerkExamen(), '+ Examenperiode'), knop('knop', () => bewerkVakantie(), '+ Vakantie')], teken() {
    const mist = KALENDER.filter(([, van, tot]) => !vakanties.some(v => v.van <= van && v.tot >= tot && v.bereik !== 'school'));
    const vandaag = new Date().toLocaleDateString('sv-SE');
    return [kaart('Examenperiodes', el('p', 'mut', 'Tijdens een examenperiode verdwijnen lessen en taken uit Smartschool en komt het examenrooster naar voren. Een leerling kan dit voor zichzelf uitzetten of aanpassen.'), ...(examens.length ? examens.map(x => el('div', 'regel' + (x.tot < vandaag ? ' voorbij' : ''),
        el('div', 'groei', el('b', '', x.naam), el('small', 'mut', `${periodeTekst(x)} · ${voorWieVrij(x)}`)),
        el('div', 'knoppen', knop('knop stil', () => bewerkExamen(x), 'Aanpassen'), knop('knop stil rood', async () => { if (await bevestig(`${x.naam} verwijderen?`)) doe(async () => ok(await db.from('examenperiodes').delete().eq('id', x.id)), 'Verwijderd.'); }, 'Wis')))) : [leeg('Nog geen examenperiodes.')])),
      kaart('Semesters', el('p', 'mut', 'Wanneer begint semester 1 en 2? Een leerling kan het zelf aanpassen; anders wint je school, dan het niveau, dan iedereen.'), ...(semesters.length ? semesters.map(s => el('div', 'regel' + (jaarLater(s.start1) <= vandaag ? ' voorbij' : ''),
        el('div', 'groei', el('b', '', `Semester 1: ${kortDag(s.start1)} · Semester 2: ${kortDag(s.start2)}`), el('small', 'mut', voorWieVrij(s))),
        el('div', 'knoppen', knop('knop stil', () => bewerkSemester(s), 'Aanpassen'), knop('knop stil rood', async () => { if (await bevestig('Deze semesterdata verwijderen?')) doe(async () => ok(await db.from('semesters').delete().eq('id', s.id)), 'Verwijderd.'); }, 'Wis')))) : [leeg('Nog geen semesterdata: Gradus rekent februari t.e.m. augustus als semester 2.')])),
      mist.length ? kaart('Vlaamse schoolkalender 2026-2027', el('p', 'mut', `${mist.length} periode${mist.length > 1 ? 's staan' : ' staat'} er nog niet in.`), el('div', 'knoppen', knop('knop', () => doe(async () => ok(await db.from('vakanties').insert(mist.map(([naam, van, tot]) => ({ naam, van, tot, bereik: 'niveau', doel: 'secundair' })))), 'Ingevuld.'), 'Invullen'))) : null,
      kaart('', el('p', 'mut', 'Op deze dagen zijn er geen lessen.'), ...(vakanties.length ? vakanties.map(v => el('div', 'regel' + (v.tot < vandaag ? ' voorbij' : ''),
        el('div', 'groei', el('b', '', v.naam), el('small', 'mut', `${periodeTekst(v)} · ${voorWieVrij(v)}`)),
        el('div', 'knoppen', knop('knop stil', () => bewerkVakantie(v), 'Aanpassen'), knop('knop stil rood', async () => { if (await bevestig(`${v.naam} verwijderen?`)) doe(async () => ok(await db.from('vakanties').delete().eq('id', v.id)), 'Verwijderd.'); }, 'Wis')))) : [leeg('Nog geen vakanties.')]))];
  } },
  functies: { titel: 'Functies', teken() {
    const g = gebruikers.find(x => x.id === voorWie);
    const wie = el('select'); wie.ariaLabel = 'Voor wie';
    wie.append(new Option('Iedereen', 'iedereen'), ...Object.entries(NIVEAUS).map(([k, t]) => new Option('Niveau: ' + t, k)), ...gebruikers.map(x => new Option('Gebruiker: ' + (x.naam ? `${x.naam} (${x.email})` : x.email), x.id)));
    wie.value = voorWie; wie.onchange = () => { voorWie = wie.value; teken(); };
    const uitzonderingen = gebruikers.filter(x => schakel.some(s => s.bereik === 'gebruiker' && s.doel === x.id));
    return [onderhoudKaart(), el('div', 'filters', wie),
      kaart(voorWie === 'iedereen' ? 'Voor iedereen' : NIVEAUS[voorWie] ? 'Enkel ' + NIVEAUS[voorWie].toLowerCase() : 'Enkel ' + (g?.naam || g?.email || ''), el('p', 'mut', 'Een gebruiker gaat voor op zijn niveau, een niveau op iedereen.'), ...Object.entries(FUNCTIES).map(([f, n]) => functieRij(f, n))),
      uitzonderingen.length ? kaart('Gebruikers met een uitzondering', el('div', 'knoppen', ...uitzonderingen.map(x => knop('knop stil', () => { voorWie = x.id; teken(); }, x.naam || x.email)))) : null];
  } },
  overzicht: { titel: 'Overzicht', teken() {
    const sinds = dagen => Date.now() - dagen * 864e5, n = gebruikers.length, wacht = scholen.filter(s => s.status === 'wacht');
    const tel = [['Gebruikers', n, 'accounts'], ['Nieuw', gebruikers.filter(g => new Date(g.aangemaakt) > sinds(7)).length, 'laatste 7 dagen'],
      ['Actief', gebruikers.filter(g => g.actief && new Date(g.actief) > sinds(7)).length, 'laatste 7 dagen'], ['Gekoppeld', gebruikers.filter(g => g.gekoppeld).length, 'met Smartschool']];
    const perSchool = scholen.map(s => [s.naam, opSchool(s.id)]).filter(x => x[1]).sort((a, b) => b[1] - a[1]);
    const zonder = gebruikers.filter(g => !schoolVan(g.school)).length;
    return [info.onderhoud ? kaart('Onderhoud staat aan', knop('knop', () => { scherm = 'functies'; teken(); }, 'Bekijk')) : null,
      el('div', 'kpis', ...tel.map(([a, b, c]) => el('div', 'kaart kpi', el('div', 'mut', a), el('b', '', b), el('div', 'mut', c)))),
      openMeldingen().length ? kaart(`${openMeldingen().length} open melding${openMeldingen().length > 1 ? 'en' : ''}`, knop('knop', () => { scherm = 'meldingen'; filter = ''; teken(); }, 'Bekijk')) : null,
      wacht.length ? kaart(`${wacht.length} school${wacht.length > 1 ? 'en wachten' : ' wacht'} op goedkeuring`, knop('knop', () => { scherm = 'scholen'; filter = 'wacht'; teken(); }, 'Bekijk')) : null,
      kaart('Privacyverklaring', el('p', info.contact && info.ouder ? '' : 'rood', info.contact && info.ouder ? `Verantwoordelijke: Siebe Schepens en ${info.ouder}. Contact: ${info.contact}.` : 'Vul de naam van je ouder en een contactadres in voor je anderen uitnodigt.'),
        el('div', 'knoppen', knop('knop stil', () => formulier('Privacyverklaring', [['ouder', 'Naam van je ouder', info.ouder], ['contact', 'E-mailadres voor vragen (openbaar)', info.contact, 'email']], async v => ok(await db.from('app_info').update(v).eq('id', true))), 'Invullen'),
          Object.assign(el('a', 'knop stil', 'Bekijk'), { href: '../privacy.html', target: '_blank' }))),
      berichtKaart(),
      el('div', 'kolommen', kaart('Per school', ...perSchool.map(([a, b]) => balk(a, b, n)), zonder ? balk('Nog geen school', zonder, n) : null),
        kaart('Per niveau', ...Object.entries(NIVEAUS).map(([k, t]) => balk(t, gebruikers.filter(g => g.niveau === k).length, n))))];
  } },
  meldingen: { titel: 'Meldingen', teken() {
    const l = [...meldingen].sort((a, b) => (a.status === 'open' ? 0 : 1) - (b.status === 'open' ? 0 : 1));
    return [kaart('', ...(l.length ? l.map(m => {
      const g = gebruikers.find(x => x.id === m.user_id), open = m.status === 'open';
      return el('div', 'regel', el('div', 'groei', el('b', '', m.titel, el('span', 'label ' + (open ? 'wacht' : 'goed'), open ? 'Open' : 'Afgehandeld')),
        el('div', '', m.tekst), el('small', 'mut', [g?.naam || g?.email, SOORTEN[m.soort], datum(m.aangemaakt), m.antwoord && 'antwoord: ' + m.antwoord].filter(Boolean).join(' · '))),
        el('div', 'knoppen', open && m.item_id ? knop('knop', () => openMelding(m), 'Aanpassen') : null,
          open && !m.item_id ? knop('knop', () => bekijk(m.user_id), 'Gegevens') : null,
          open ? knop('knop stil', () => handelAf(m), 'Afhandelen') : knop('knop stil rood', async () => { if (await bevestig('Melding verwijderen?')) doe(async () => ok(await db.from('meldingen').delete().eq('id', m.id))); }, 'Wis')));
    }) : [leeg('Geen meldingen.')]))];
  } },
  rapporten: { titel: 'Rapporten', teken() {
    const l = [...rapporten].sort((a, b) => (a.status === 'open' ? 0 : 1) - (b.status === 'open' ? 0 : 1));
    return [kaart('Gemelde berichten, groepen en samenvattingen', ...(l.length ? l.map(r => el('div', 'regel', el('div', 'groei', el('b', '', RAPSOORT[r.soort] || r.soort, el('span', 'label ' + (r.status === 'open' ? 'wacht' : 'goed'), r.status === 'open' ? 'Open' : 'Afgehandeld')),
        el('div', '', r.reden), el('small', 'mut', `${naamVan(r.melder)} · ${datum(r.aangemaakt)}`)), el('div', 'knoppen', knop('knop', () => bekijkRapport(r), 'Bekijk')))) : [leeg('Geen rapporten.')])),
      kaart('Alle groepen', ...(groepen.length ? groepen.map(g => el('div', 'regel', el('div', 'groei', el('b', '', g.naam), el('small', 'mut', `${{ klas: 'Klas', groep: 'Groepje', prive: 'Privé' }[g.soort] || g.soort} · ${ledenTel[g.id] || 0} leden · ${naamVan(g.eigenaar)} · ${datum(g.aangemaakt)}`)),
        el('div', 'knoppen', knop('knop stil rood', async () => { if (await bevestig(`Groep "${g.naam}" met alle berichten en planning verwijderen?`)) doe(async () => ok(await db.from('groepen').delete().eq('id', g.id)), 'Groep verwijderd'); }, 'Verwijderen')))) : [leeg('Nog geen groepen.')]))];
  } },
  gegevens: { titel: 'Gegevens', acties: () => soort === 'bericht' ? [] : [knop('knop', () => itemFormulier(wie_, soort, null), '+ Nieuw')], lijst() {
    const q = zoek.toLowerCase();
    const l = items.filter(r => JSON.stringify(waarde(r)).toLowerCase().includes(q))
      .sort((a, b) => String(waarde(b).datum || waarde(b).van || '').localeCompare(String(waarde(a).datum || waarde(a).van || '')) || titelVan(waarde(a)).localeCompare(titelVan(waarde(b)), 'nl'));
    if (!l.length) return [leeg(soort === 'bericht' ? 'Berichten zie je enkel als de leerling er een meldt.' : 'Niets gevonden.')];
    return [...l.slice(0, 200).map(r => { const w = waarde(r);
      return el('div', 'regel', el('div', 'groei', el('b', '', titelVan(w), r.verwijderd ? el('span', 'label wacht', 'Verwijderd') : null, r.bron && r.eigen && Object.keys(r.eigen).some(k => k !== 'klaar') ? el('span', 'label goed', 'Verbeterd') : null),
        el('small', 'mut', [w.score, w.sp && w.sp + ' SP', w.datum?.slice?.(0, 10), w.van && soort === 'agenda' && new Date(w.van).toLocaleString('nl-BE', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }), w.onderdeel, w.leerkracht, soort === 'bericht' && w.van].filter(Boolean).join(' · '))),
        knop('knop stil', () => itemFormulier(wie_, soort, r), 'Aanpassen')); }),
      l.length > 200 ? leeg(`Nog ${l.length - 200} items. Zoek om te verfijnen.`) : null].filter(Boolean);
  }, teken() {
    const g = gebruikers.find(x => x.id === wie_);
    const tabs = el('div', 'seg soorten', ...Object.entries(SOORTEN).map(([k, t]) => { const b = knop('', () => toonGegevens(wie_, k), t); b.setAttribute('aria-pressed', soort === k); return b; }));
    const lijstje = kaart('', el('div', '', ...this.lijst())); lijstje.lastChild.id = 'resultaat';
    return [el('div', 'filters', knop('knop stil', () => { scherm = 'gebruikers'; zoek = ''; filter = ''; teken(); }, '‹ Gebruikers'), el('b', 'wiens', g?.naam || g?.email || ''), knop('knop', () => bekijk(wie_), 'Zoals in Gradus')), tabs, el('div', 'filters', zoekveld('Zoek')), lijstje];
  } },
  scholen: { titel: 'Scholen', acties: () => [knop('knop stil', () => bewerkVaknaam(), '+ Vaknaam'), knop('knop', () => bewerkSchool(), '+ School')], lijst() {
    const q = zoek.toLowerCase();
    const l = scholen.filter(s => (!filter || s.status === filter || s.niveau === filter) && `${s.naam} ${s.afkorting} ${s.gemeente}`.toLowerCase().includes(q))
      .sort((a, b) => (a.status === 'wacht' ? 0 : 1) - (b.status === 'wacht' ? 0 : 1) || a.naam.localeCompare(b.naam, 'nl'));
    return l.length ? l.map(s => {
      const wacht = s.status === 'wacht', wie = gebruikers.find(g => g.id === s.door);
      return el('div', 'regel', el('div', 'groei', el('b', '', s.naam, wacht ? el('span', 'label wacht', 'Wacht') : null),
        el('small', 'mut', [NIVEAUS[s.niveau], s.gemeente, s.dw !== null && `DW ${s.dw}% · PW ${100 - s.dw}%`, `${opSchool(s.id)} gebruiker(s)`, wacht && wie && 'door ' + wie.email].filter(Boolean).join(' · '))),
        el('div', 'knoppen', wacht ? knop('knop', () => doe(async () => ok(await db.from('scholen').update({ status: 'goed' }).eq('id', s.id)), 'Goedgekeurd.', s.door ? { doelen: [['gebruiker', s.door]], titel: 'Je school is goedgekeurd', tekst: s.naam, scherm: 'profiel' } : null), 'Keur goed') : null,
          wacht ? knop('knop stil rood', () => wisSchool(s), 'Weiger') : null, knop('knop stil', () => bewerkSchool(s), 'Aanpassen')));
    }) : [leeg('Geen scholen gevonden.')];
  }, teken() { return [el('div', 'filters', zoekveld('Zoek een school'), keuzeFilter([['', 'Alles'], ['wacht', 'Wacht op goedkeuring'], ...Object.entries(NIVEAUS)])), kaart('', el('div', '', ...this.lijst())), vaknaamKaart()].map((e, i) => { if (i === 1) e.lastChild.id = 'resultaat'; return e; }); } },
  gebruikers: { titel: 'Gebruikers', lijst() {
    const q = zoek.toLowerCase();
    const l = gebruikers.filter(g => (!filter || g.niveau === filter || (filter === 'geblokkeerd' && g.geblokkeerd)) && `${g.naam} ${g.email} ${g.klas} ${schoolVan(g.school)?.naam}`.toLowerCase().includes(q));
    return l.length ? l.map(g => el('div', 'regel', el('div', 'groei', el('b', '', g.naam || 'Zonder naam', g.beheerder ? el('span', 'label goed', 'Beheerder') : null, g.geblokkeerd ? el('span', 'label wacht', 'Geblokkeerd') : null),
      el('div', '', g.email), el('small', 'mut', [NIVEAUS[g.niveau], schoolVan(g.school)?.naam, g.klas, g.jaar].filter(Boolean).join(' · ') || 'Nog niet ingesteld'),
      el('div', 'mut', `Sinds ${datum(g.aangemaakt)} · actief ${datum(g.actief)} · ${g.gekoppeld ? 'gekoppeld' : 'niet gekoppeld'}`)),
      el('div', 'knoppen', knop('knop', () => bekijk(g.id), 'Gegevens'), knop('knop stil', () => bewerkGebruiker(g), 'Profiel'), knop('knop stil', () => { voorWie = g.id; scherm = 'functies'; teken(); scrollTo(0, 0); }, 'Functies')))) : [leeg('Geen gebruikers gevonden.')];
  }, teken() { return [el('div', 'filters', zoekveld('Zoek op naam, e-mail, school of klas'), keuzeFilter([['', 'Iedereen'], ...Object.entries(NIVEAUS), ['geblokkeerd', 'Geblokkeerd']])), kaart('', el('div', '', ...this.lijst()))].map((e, i) => { if (i) e.lastChild.id = 'resultaat'; return e; }); } }
};
const ICONEN = { overzicht: 'M4 20V10M10 20V4M16 20v-7M22 20H2', rapporten: 'M12 3l9 16H3zM12 10v4M12 17v.5', vakanties: 'M12 8a4 4 0 100 8 4 4 0 000-8M12 2v2M12 20v2M4 12H2M22 12h-2M5 5l1.5 1.5M17.5 17.5L19 19M19 5l-1.5 1.5M6.5 17.5L5 19', meldingen: 'M5 21V4h13l-2 4 2 4H5', scholen: 'M3 10l9-5 9 5-9 5zM7 12v5c3 2 7 2 10 0v-5', functies: 'M4 7h10M18 7h2M4 17h4M12 17h8M16 4v6M10 14v6', gebruikers: 'M9 4a4 4 0 100 8 4 4 0 000-8M2 21c1-5 13-5 14 0M16 5a3.5 3.5 0 010 7M18 16c2 1 3.5 2.5 4 5' };
function teken() {
  document.querySelector('nav').replaceChildren(...Object.keys(ICONEN).map(n => {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('viewBox', '0 0 24 24');
    const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', ICONEN[n]); svg.append(p);
    const k = knop('', () => { scherm = n; zoek = ''; filter = ''; teken(); scrollTo(0, 0); }, svg, el('span', '', SCHERMEN[n].titel));
    if (n === scherm || (n === 'gebruikers' && scherm === 'gegevens')) k.setAttribute('aria-current', 'page');
    if (n === 'meldingen' && openMeldingen().length) k.append(el('i', 'bolletje', openMeldingen().length));
    if (n === 'rapporten' && openRapporten().length) k.append(el('i', 'bolletje', openRapporten().length));
    return k;
  }));
  $('titel').textContent = SCHERMEN[scherm].titel;
  $('acties').replaceChildren(Object.assign(el('a', 'knop stil', 'Open Gradus'), { href: '../' }), ...(SCHERMEN[scherm].acties?.() || []), knop('knop stil', ververs, 'Vernieuw'), knop('knop stil', () => db.auth.signOut({ scope: 'local' }), 'Afmelden'));
  $('scherm').replaceChildren(...SCHERMEN[scherm].teken().filter(Boolean));
}

// ---------- vakanties en vrije dagen ----------
// Vlaamse schoolkalender 2026-2027 (secundair).
const KALENDER = [['Herfstvakantie', '2026-11-02', '2026-11-08'], ['Wapenstilstand', '2026-11-11', '2026-11-11'], ['Kerstvakantie', '2026-12-21', '2027-01-03'], ['Krokusvakantie', '2027-02-08', '2027-02-14'],
  ['Paasvakantie', '2027-03-29', '2027-04-11'], ['Dag van de arbeid', '2027-05-01', '2027-05-01'], ['Hemelvaart', '2027-05-06', '2027-05-06'], ['Pinkstermaandag', '2027-05-17', '2027-05-17'], ['Zomervakantie', '2027-07-01', '2027-08-31']];
const voorWieVrij = v => v.bereik === 'iedereen' ? 'Iedereen' : v.bereik === 'niveau' ? NIVEAUS[v.doel] || v.doel : schoolVan(v.doel)?.naam || 'Onbekende school';
const kortDag = d => new Date(d + 'T12:00').toLocaleDateString('nl-BE', { day: 'numeric', month: 'short', year: 'numeric' });
const periodeTekst = v => v.van === v.tot ? kortDag(v.van) : `${kortDag(v.van)} – ${kortDag(v.tot)}`;
const jaarLater = s => (Number(s.slice(0, 4)) + 1) + s.slice(4);
const voorWieVak = x => x.bereik === 'gebruiker' ? naamVan(x.doel) : voorWieVrij(x);
const vaknaamKaart = () => kaart('Vaknamen', el('p', 'mut', 'Een andere naam voor een vak, in de agenda, bij punten en bij vakken. Geldt ook voor alles wat er later uit Smartschool bijkomt. Eén leerling wint van school, dan niveau, dan iedereen.'),
  ...(vakRegels.length ? vakRegels.map(x => el('div', 'regel', el('div', 'groei', el('b', '', `${x.van} → ${x.naar}`), el('small', 'mut', voorWieVak(x))),
    el('div', 'knoppen', knop('knop stil', () => bewerkVaknaam(x), 'Aanpassen'), knop('knop stil rood', async () => { if (await bevestig(`"${x.naar}" opnieuw "${x.van}" noemen?`)) doe(async () => ok(await db.from('vaknamen').delete().eq('id', x.id)), 'Terug naar de naam uit Smartschool.'); }, 'Wis')))) : [leeg('Nog geen andere namen.')]));
function bewerkVaknaam(x) {
  const keuzes = [['iedereen:', 'Iedereen'], ...Object.entries(NIVEAUS).map(([k, t]) => ['niveau:' + k, t]), ...scholen.filter(s => s.status === 'goed').map(s => ['school:' + s.id, s.naam]), ...gebruikers.map(g => ['gebruiker:' + g.id, g.naam ? `${g.naam} (${g.email})` : g.email])];
  const delen = v => { const i = v.voor.indexOf(':'); return [v.voor.slice(0, i), v.voor.slice(i + 1)]; };
  const opslaan = async v => { if (!v.van || !v.naar) throw new Error('Vul beide namen in.'); const [bereik, doel] = delen(v); await bewaarVakRegel(db, v.van, v.naar, bereik, doel, x?.id); };
  opslaan.melding = v => ({ doelen: [delen(v)], titel: 'Een vak heeft een andere naam', tekst: `${v.van} heet nu ${v.naar}.`, scherm: 'vandaag' });
  formulier(x ? 'Vaknaam aanpassen' : 'Vak een andere naam geven', [['van', 'Naam in Smartschool', x?.van], ['naar', 'Nieuwe naam', x?.naar], ['voor', 'Voor wie', x ? `${x.bereik}:${x.doel}` : 'niveau:secundair', keuzes]], opslaan);
}
// Hernoemd in het venster "zoals de leerling": daarna kan je kiezen of je het meldt.
addEventListener('message', e => { if (e.origin === location.origin && e.data?.gradusMeld && e.source === document.querySelector('#bekijk iframe')?.contentWindow) vraagMelding(e.data.gradusMeld); });
function bewerkSemester(x) {
  const keuzes = [['iedereen:', 'Iedereen'], ...Object.entries(NIVEAUS).map(([k, t]) => ['niveau:' + k, t]), ...scholen.filter(s => s.status === 'goed').map(s => ['school:' + s.id, s.naam])];
  const rij = v => { const [bereik, doel] = v.voor.split(':'); return { start1: v.start1, start2: v.start2, bereik, doel }; };
  const opslaan = async v => {
    const r = rij(v);
    if (!r.start1 || !r.start2) throw new Error('Vul beide datums in.');
    if (r.start2 <= r.start1) throw new Error('Semester 2 moet na semester 1 beginnen.');
    ok(x ? await db.from('semesters').update(r).eq('id', x.id) : await db.from('semesters').insert(r));
  };
  opslaan.melding = v => { const r = rij(v); return { doelen: [[r.bereik, r.doel]], titel: 'Semesterdata aangepast', tekst: `Semester 1 begint op ${kortDag(r.start1)}, semester 2 op ${kortDag(r.start2)}.`, scherm: 'punten' }; };
  formulier(x ? 'Semesters aanpassen' : 'Semesters instellen', [['start1', 'Begin semester 1', x?.start1, 'date'], ['start2', 'Begin semester 2', x?.start2, 'date'],
    ['voor', 'Voor wie', x ? `${x.bereik}:${x.bereik === 'iedereen' ? '' : x.doel}` : 'niveau:secundair', keuzes]], opslaan);
}
function bewerkExamen(x) {
  const keuzes = [['iedereen:', 'Iedereen'], ...Object.entries(NIVEAUS).map(([k, t]) => ['niveau:' + k, t]), ...scholen.filter(s => s.status === 'goed').map(s => ['school:' + s.id, s.naam])];
  const rij = v => { const [bereik, doel] = v.voor.split(':'); return { naam: v.naam, van: v.van, tot: v.tot || v.van, bereik, doel }; };
  const opslaan = async v => {
    const r = rij(v);
    if (!r.naam || !r.van) throw new Error('Vul een naam en een datum in.');
    if (r.tot < r.van) throw new Error('Het einde ligt voor het begin.');
    ok(x ? await db.from('examenperiodes').update(r).eq('id', x.id) : await db.from('examenperiodes').insert(r));
  };
  opslaan.melding = v => { const r = rij(v); return { doelen: [[r.bereik, r.doel]], titel: x ? 'Examenperiode aangepast' : 'Nieuwe examenperiode', tekst: `${r.naam}: ${periodeTekst(r)}`, scherm: 'examens' }; };
  formulier(x ? 'Examenperiode aanpassen' : 'Examenperiode', [['naam', 'Naam', x?.naam || 'Examens', 'text'], ['van', 'Van', x?.van, 'date'], ['tot', 'Tot en met', x?.tot, 'date'],
    ['voor', 'Voor wie', x ? `${x.bereik}:${x.bereik === 'iedereen' ? '' : x.doel}` : 'niveau:secundair', keuzes]], opslaan);
}
function bewerkVakantie(x) {
  const keuzes = [['iedereen:', 'Iedereen'], ...Object.entries(NIVEAUS).map(([k, t]) => ['niveau:' + k, t]), ...scholen.filter(s => s.status === 'goed').map(s => ['school:' + s.id, s.naam])];
  const rij = v => { const [bereik, doel] = v.voor.split(':'); return { naam: v.naam, van: v.van, tot: v.tot || v.van, bereik, doel }; };
  const opslaan = async v => {
    const r = rij(v);
    if (!r.naam || !r.van) throw new Error('Vul een naam en een datum in.');
    if (r.tot < r.van) throw new Error('Het einde ligt voor het begin.');
    ok(x ? await db.from('vakanties').update(r).eq('id', x.id) : await db.from('vakanties').insert(r));
  };
  // Na het opslaan kies je zelf of je dit meldt.
  opslaan.melding = v => { const r = rij(v); return { doelen: [[r.bereik, r.doel]], titel: x ? 'Vakantie aangepast' : 'Nieuwe vrije periode', tekst: `${r.naam}: ${periodeTekst(r)}`, scherm: 'agenda' }; };
  formulier(x ? 'Vakantie aanpassen' : 'Vakantie of vrije dag', [['naam', 'Naam', x?.naam, 'text'], ['van', 'Van', x?.van, 'date'], ['tot', 'Tot en met', x?.tot, 'date'],
    ['voor', 'Voor wie', x ? `${x.bereik}:${x.bereik === 'iedereen' ? '' : x.doel}` : 'niveau:secundair', keuzes]], opslaan);
}

// ---------- meldingen voor de beheerder: bel en pushberichten ----------
const PUSH_BEHEER = 'gradus-push-beheer';
const SCHERM_VAN = { 'admin:meldingen': ['meldingen', ''], 'admin:rapporten': ['rapporten', ''], 'admin:scholen': ['scholen', 'wacht'], 'admin:gebruikers': ['gebruikers', ''] };
let notis = [], pushAan = false, startScherm = new URLSearchParams(location.search).get('scherm');
const kanPush = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const sleutelBytes = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - s.length % 4) % 4)), c => c.charCodeAt(0));
const abonnement = async () => (await navigator.serviceWorker.getRegistration('../'))?.pushManager.getSubscription();
async function laadNotis() {
  const r = await db.from('notificaties').select('id,titel,tekst,scherm,aangemaakt,gelezen').eq('soort', 'admin').order('aangemaakt', { ascending: false }).limit(50);
  if (!r.error && Array.isArray(r.data)) notis = r.data;
  tekenBel();
}
function tekenBel() {
  const b = $('bel'), n = notis.filter(x => !x.gelezen).length;
  b.querySelector('i').textContent = n > 9 ? '9+' : n || '';
  b.querySelector('i').hidden = !n;
  b.setAttribute('aria-label', n ? `Meldingen: ${n} ongelezen` : 'Meldingen');
}
async function markeer(lijst) {
  const ids = lijst.filter(n => !n.gelezen).map(n => n.id);
  if (!ids.length) return;
  notis.forEach(n => { if (ids.includes(n.id)) n.gelezen = true; });
  tekenBel();
  await db.from('notificaties').update({ gelezen: true }).in('id', ids);
}
function openMeldScherm(naam) {
  const [s, f] = SCHERM_VAN[naam] || ['overzicht', ''];
  sluitKijken(); $('venster').close(); scherm = s; filter = f; zoek = ''; teken(); scrollTo(0, 0);
}
async function aanmeldenPush(sub) {
  const j = sub.toJSON();
  ok(await db.rpc('push_aanmelden_beheer', { p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth, p_toestel: (/iPhone|iPad|Android|Mac/.exec(navigator.userAgent)?.[0] || 'Computer') + ' (beheer)' }));
  localStorage.setItem(PUSH_BEHEER, wie); pushAan = true;
}
async function volgPush() {
  if (!kanPush()) return;
  try {
    const sub = await abonnement();
    pushAan = !!sub && Notification.permission === 'granted' && (localStorage.getItem(PUSH_BEHEER) === wie || localStorage.getItem('gradus-push') === wie);
    if (pushAan) await aanmeldenPush(sub);
  } catch (_) {}
}
async function zetPushAan() {
  // Eerst de toestemming vragen: dat mag alleen meteen na een tik.
  if (await Notification.requestPermission() !== 'granted') return toast('Meldingen zijn niet toegestaan.');
  try {
    await navigator.serviceWorker.register('../sw.js');
    const reg = await navigator.serviceWorker.ready.catch(() => null) || await navigator.serviceWorker.getRegistration('../');
    const sleutel = ok(await db.rpc('push_sleutel'));
    await aanmeldenPush(await reg.pushManager.getSubscription() || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: sleutelBytes(sleutel) }));
    toast('Meldingen staan aan op dit toestel.');
    belVenster();
  } catch (e) { toast('Aanzetten lukt niet: ' + e.message); }
}
function belVenster() {
  const d = $('venster'), ios = /iPhone|iPad/.test(navigator.userAgent);
  const regels = notis.map(n => knop('noti' + (n.gelezen ? '' : ' nieuw'), () => { markeer([n]); openMeldScherm(n.scherm); },
    el('b', '', n.titel), n.tekst ? el('span', '', n.tekst) : null, el('small', 'mut', new Date(n.aangemaakt).toLocaleString('nl-BE', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }))));
  const stand = pushAan ? el('p', 'mut pushstand', '✓ Pushmeldingen staan aan op dit toestel.')
    : kanPush() ? el('div', 'knoppen', knop('knop', zetPushAan, 'Pushmeldingen aanzetten'))
    : el('p', 'mut pushstand', ios ? 'Voor pushmeldingen op iPhone: open deze app vanaf je beginscherm.' : 'Deze browser kan geen pushmeldingen tonen.');
  d.replaceChildren(el('div', '', el('h3', '', 'Meldingen voor jou'), stand,
    regels.length ? el('div', 'notilijst', ...regels) : el('p', 'mut', 'Nog niets. Je krijgt hier gemelde fouten, scholen om goed te keuren en nieuwe gebruikers.'),
    el('div', 'knoppen', knop('knop stil', () => d.close(), 'Sluiten'),
      notis.length ? knop('knop stil', async () => { const ids = notis.map(n => n.id); notis = []; tekenBel(); d.close(); await db.from('notificaties').delete().in('id', ids); }, 'Wis alles') : null)));
  if (!d.open) d.showModal();
  markeer(notis);
}
$('bel').onclick = belVenster;
navigator.serviceWorker?.addEventListener('message', async e => { if (e.data?.gradus !== 'open' || !wie) return; await ververs(); openMeldScherm(e.data.scherm); });
setInterval(() => { if (!document.hidden && !$('app').hidden) laadNotis(); }, 60000);

// ---------- aanmelden ----------
$('login').onsubmit = async e => {
  e.preventDefault();
  $('loginstatus').textContent = 'Aanmelden…';
  const { error } = await db.auth.signInWithPassword({ email: $('email').value.trim(), password: $('wachtwoord').value });
  $('loginstatus').textContent = error ? 'E-mailadres of wachtwoord klopt niet.' : '';
};
// ---------- nieuwe versie van de beheerapp (melding enkel voor wie aangemeld is) ----------
const VERSIE = document.querySelector('meta[name=versie]')?.content;
let genegeerd = null, gevonden = null;
function toonUpdate() { $('update').hidden = $('app').hidden || !gevonden || gevonden === VERSIE || gevonden === genegeerd; }
async function kijkVersie() {
  try {
    const r = await fetch('versie.json?t=' + Date.now(), { cache: 'no-store' });
    if (!r.ok) return;
    gevonden = (await r.json()).versie;
    toonUpdate();
  } catch (_) {}
}
$('later').onclick = () => { genegeerd = gevonden; toonUpdate(); };
$('vernieuw').onclick = async () => {
  $('vernieuw').disabled = true; $('vernieuw').textContent = 'Bezig…';
  await Promise.all(['./', 'index.html', 'beheer.js', 'beheer.css', '../stijl.css', '../config.js', '../supabase.js'].map(f => fetch(f, { cache: 'reload' }).catch(() => {})));
  location.reload();
};
setInterval(() => { if (!document.hidden) kijkVersie(); }, 60000);
let wie = null;
db.auth.onAuthStateChange((_, sessie) => setTimeout(async () => {
  const id = sessie?.user?.id || null;
  if (id && id === wie) return;
  wie = id;
  $('app').hidden = true; $('aanmelden').hidden = !!id;
  toonUpdate();
  if (!id) { vakanties = []; pushAan = false; notis = []; gebruikers = []; scholen = []; meldingen = []; items = []; scherm = 'overzicht'; $('venster').close(); return; }
  if ((await db.rpc('is_beheerder')).data !== true) {
    $('aanmelden').hidden = false; $('loginstatus').textContent = 'Dit account heeft geen toegang tot de beheerapp.';
    return db.auth.signOut({ scope: 'local' });
  }
  $('app').hidden = false; teken(); kijkVersie(); await ververs(); await volgPush();
  if (startScherm) { openMeldScherm(startScherm); startScherm = null; history.replaceState(null, '', location.pathname); }
}, 0));
addEventListener('focus', () => { if (!$('app').hidden && !$('venster').open && !['INPUT', 'SELECT'].includes(document.activeElement?.tagName)) ververs(); });
