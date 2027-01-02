const $ = id => document.getElementById(id);
function el(tag, klas, ...inhoud) { const e = document.createElement(tag); if (klas) e.className = klas; e.append(...inhoud.filter(x => x !== null && x !== undefined && x !== false).map(x => typeof x === 'number' ? String(x) : x)); return e; }
const knop = (klas, klik, ...inhoud) => { const k = el('button', klas, ...inhoud); k.type = 'button'; k.onclick = klik; return k; };
const veilig = u => /^https:\/\//i.test(u || '');
function buiten(tekst, url, klas) { const a = el('a', klas, tekst); if (veilig(url)) Object.assign(a, { href: url, target: '_blank', rel: 'noopener noreferrer' }); return a; }
const pct = (x, doel) => x === null || x === undefined ? '–' : String(rondVeilig(x, doel)).replace('.', ',') + '%';
const getal = x => String(Math.round(x * 10) / 10).replace('.', ',');
// Kleuren en tekens per vak staan in vorm.js.
const kleurVan = n => vakStijl(n).kleur;
const kort = d => d ? new Date(d).toLocaleDateString('nl-BE', { day: 'numeric', month: 'numeric' }) : '';
const lang = d => new Date(d).toLocaleDateString('nl-BE', { weekday: 'long', day: 'numeric', month: 'short' });
const uur = s => new Date(s).toLocaleTimeString('nl-BE', { hour: '2-digit', minute: '2-digit' });
const dag0 = d => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
const leeg = (t, ...acties) => el('div', 'leeg mut', el('span', 'leegtekst', t), acties.length ? el('div', 'knoppen', ...acties) : null);
const kaart = (titel, ...inhoud) => el('section', 'kaart', titel && el('h3', '', titel), ...inhoud);
const stip = naam => { const s = el('i', 'stip'); s.style.background = kleurVan(naam); return s; };

const aanraak = () => matchMedia('(pointer:coarse)').matches;
let detail = false, lijstStand = 0; // op gsm: lijst of inhoud
// Standaard de periode waarin je nu zit (volgens de semesterdata van jezelf, je school of de beheerder).
const huidigSemester = () => String(semesterOp(new Date().toLocaleDateString('sv-SE')));
// Een open tabblad volgt de semesterwissel. Koos je zelf een andere periode, dan blijft die staan.
let semWas = '1', dagWas = '';
const zetHuidig = () => { periode = semWas = huidigSemester(); };
function volgDag() {
  const d = new Date().toLocaleDateString('sv-SE'); if (!geladen || d === dagWas) return; const eerst = !dagWas; dagWas = d; if (eerst) return;
  const n = huidigSemester(); if (n !== semWas) { if (periode === semWas) periode = n; semWas = n; } tekenNodig = !magTekenen(); if (!tekenNodig) teken();
}
let scherm = 'vandaag', week = 0, weergave = 'overzicht', periode = '1', gekozenVak = '', gekozenBericht = '', gekozenMap = '', pad = [], zoek = '';

// ---------- melding en fouten ----------
let toastTijd;
function toast(t, actie, knopTekst = 'Ongedaan maken', blijft = false) {
  const z = $('toast'); z.replaceChildren(t); z.classList.toggle('fout', blijft); z.classList.remove('grijs'); z.setAttribute('role', blijft ? 'alert' : 'status');
  if (blijft) { const x = el('button', 'toastweg', ikoon('M6 6l12 12M18 6L6 18')); x.type = 'button'; x.setAttribute('aria-label', 'Sluiten'); x.onclick = () => { z.hidden = true; }; z.append(x); }
  if (actie) { const k = el('button', 'toastknop', knopTekst); k.type = 'button'; k.onclick = () => { z.hidden = true; clearTimeout(toastTijd); actie(); }; z.append(k); }
  z.hidden = false; z.style.animation = 'none'; void z.offsetWidth; z.style.animation = '';
  clearTimeout(toastTijd); if (!blijft) toastTijd = setTimeout(() => z.hidden = true, actie ? 6000 : 4000); // een fout blijft staan tot je ze wegklikt
}
// Kleine confetti rond een vinkje.
function deeltjes(x, y) {
  if (rustig()) return;
  const kleuren = ['#2264DC', '#FFC629', '#FF9E8A', '#8FD3FF', '#5BE08A'];
  for (let i = 0; i < 10; i++) {
    const d = el('i', 'deeltje'); d.style.left = x + 'px'; d.style.top = y + 'px'; d.style.background = kleuren[i % kleuren.length]; document.body.append(d);
    const hoek = i / 10 * Math.PI * 2 + Math.random() * .5, afst = 22 + Math.random() * 20;
    d.animate([{ transform: 'translate(-50%,-50%) scale(1)', opacity: 1 }, { transform: `translate(calc(-50% + ${Math.cos(hoek) * afst}px),calc(-50% + ${Math.sin(hoek) * afst}px)) scale(.2)`, opacity: 0 }],
      { duration: GEWOON, easing: 'cubic-bezier(.2,.8,.3,1)' }).onfinish = () => d.remove();
  }
}
const middenVan = n => { const r = n.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
function meldFout(t) {
  t = gewoneTaal(t);
  const d = $('venster');
  knopTerug(); if (d.open) schud(d.querySelector('form .knop:not(.stil)'));
  if (!d.open) return toast(t, null, '', true); // een melding achter een open venster zie je niet
  d.querySelector('.fout-tekst')?.remove();
  (d.querySelector('.nffout') || d).append(el('p', 'fout-tekst rood', t));
}
const doe = async actie => { try { await actie(); teken(); } catch (e) { meldFout('Mislukt: ' + e.message); teken(); } };

// ---------- soort onderwijs ----------
const isHoger = () => inst.niveau === 'hogeschool' || inst.niveau === 'universiteit';
const mijnVakken = () => perTik('mv', () => lijst('vak').filter(v => !!v.hoger === isHoger())).slice();

// ---------- formulier voor alles ----------
// Wat je kiest als soort, en hoe het bewaard wordt.
const AGENDASOORT = { les: ['les', ''], taak: ['taak', 'Taak'], toets: ['taak', 'Toets'], meebrengen: ['taak', 'Meebrengen'], afspraak: ['andere', 'Afspraak'], algemeen: ['andere', 'Algemeen'], examen: ['andere', 'Examen'], activiteit: ['andere', 'Activiteit'], vrij: ['andere', 'Vrije dag'] };
const keuzeVan = e => e.soort === 'taak' ? (/toets|proef|examen/i.test(e.type || '') || e.afkorting === 'TO' ? 'toets' : /meebreng/i.test(e.type || '') || e.afkorting === 'ME' ? 'meebrengen' : 'taak')
  : e.soort === 'andere' ? (/^vrije dag$/i.test(e.type || '') || e.pe === 'planned-lesson-free-days' ? 'vrij' : /^activiteit$/i.test(e.type || '') ? 'activiteit' : /^examen$/i.test(e.type || '') ? 'examen' : /algemeen/i.test(e.type || '') || e.pe === 'planned-generics' ? 'algemeen' : 'afspraak') : 'les';
const naarSoort = v => { if (v.keuze === undefined) return v; const [soort, type] = AGENDASOORT[v.keuze]; const { keuze, ...rest } = v; return { ...rest, soort, type }; };
const VELDEN = {
  punt: [['titel', 'Titel'], ['vak', 'Vak'], ['score', 'Punt'], ['datum', 'Datum', 'date'], ['onderdeel', 'Onderdeel (bv. DW of PW)'], ['periode', 'Periode'], ['leerkracht', 'Leerkracht'], ['feedback', 'Feedback', 'area'], ['formatief', 'Formatief (telt niet mee)', [['', 'Automatisch'], ['ja', 'Ja'], ['nee', 'Nee']]]],
  agenda: [['keuze', 'Soort', [['les', 'Les'], ['taak', 'Taak'], ['toets', 'Toets'], ['examen', 'Examen'], ['afspraak', 'Afspraak'], ['algemeen', 'Algemeen'], ['meebrengen', 'Meebrengen'], ['activiteit', 'Activiteit'], ['vrij', 'Vrije dag']]], ['vak', 'Vak'], ['naam', 'Onderwerp of omschrijving'], ['heleDag', 'Hele dag', 'checkbox'], ['van', 'Begin', 'datetime-local'], ['tot', 'Einde', 'datetime-local'], ['lokaal', 'Lokaal'], ['leerkracht', 'Leerkracht'], ['klaar', 'Afgewerkt', 'checkbox']],
  bericht: [['onderwerp', 'Onderwerp'], ['van', 'Van'], ['datum', 'Datum', 'date'], ['tekst', 'Tekst', 'area'], ['ongelezen', 'Ongelezen', 'checkbox']],
  vak: [['naam', 'Naam'], ['leerkracht', 'Leerkracht']],
  hvak: [['naam', 'Naam van het vak'], ['sp', 'Studiepunten', 'number'], ['semester', 'Semester', [['1', 'Semester 1'], ['2', 'Semester 2'], ['jaar', 'Jaarvak']]], ['doel', 'Doel (op 20)', 'number'], ['zit1', 'Punt 1e zit (op 20)', 'number'], ['zit2', 'Punt 2e zit (op 20)', 'number'], ['tolereerd', 'Getolereerd', 'checkbox'], ['leerkracht', 'Docent']],
  bestand: [['naam', 'Naam'], ['vak', 'Vak', 'vak'], ['pad', 'Map (bv. Hoofdstuk 1 / Oefeningen)', 'pad'], ['url', 'Link (https://…)', 'url']]
};
const naarInvoer = (v, type) => type === 'pad' ? (v || []).join(' / ') : type === 'date' ? (v || '').slice(0, 10) : type === 'datetime-local' ? (v ? new Date(new Date(v) - new Date(v).getTimezoneOffset() * 6e4).toISOString().slice(0, 16) : '') : v ?? '';
async function hernoemVak(van, naar, bereik) {
  const s = vakSleutel(van), eigenRegel = vakRegels.find(x => x.sleutel === s && x.bereik === 'gebruiker' && x.doel === BEKIJK);
  await bewaarVakRegel(db, van, naar, bereik, bereik === 'gebruiker' ? BEKIJK : bereik === 'school' ? inst.school : '');
  if (bereik !== 'gebruiker' && eigenRegel) fout((await db.from('vaknamen').delete().eq('id', eigenRegel.id)).error); // anders blijft de oude naam bij deze leerling winnen
  // Wat eerder één voor één hernoemd werd, volgt voortaan ook de regel.
  for (const x of rijen.filter(x => x.bron && ['agenda', 'punt', 'vak'].includes(x.soort))) {
    const veld = x.soort === 'vak' ? 'naam' : 'vak';
    if (x.eigen?.[veld] === undefined || vakSleutel(x.bron[veld]) !== s) continue;
    const eigen = { ...x.eigen }; delete eigen[veld]; await zetRij(x, { eigen: Object.keys(eigen).length ? eigen : null });
  }
  await haalVakRegels();
  toast(`Heet nu overal "${naar}".`);
  // De beheerapp vraagt daarna of je dit wil melden.
  if (parent !== window) parent.postMessage({ gradusMeld: { doelen: [[bereik, bereik === 'gebruiker' ? BEKIJK : bereik === 'school' ? inst.school : '']], titel: 'Een vak heeft een andere naam', tekst: `${van} heet nu ${naar}.`, scherm: 'vandaag' } }, location.origin);
}
function bewerk(soort, item, start = {}) {
  if (item?.rij?.bron && !BEKIJK) return meldVenster(soort === 'hvak' ? 'vak' : soort, item);
  if (!BEKIJK && ['agenda', 'punt'].includes(soort)) return toevoegen(soort, item, start);
  if (!BEKIJK) return eigenVenster(soort, item, start);
  const r = item?.rij, d = $('venster'), invoer = {};
  let huidig = item || start;
  if (soort === 'agenda' && huidig.soort) huidig = { ...huidig, keuze: keuzeVan(huidig) };
  const form = el('form', '', el('h3', 'vtitel', r ? 'Aanpassen' : { agenda: 'Toevoegen aan je agenda', punt: 'Nieuw punt', vak: 'Nieuw vak', hvak: 'Nieuw vak', bestand: 'Nieuwe link', bericht: 'Nieuw bericht' }[soort] || 'Nieuw'));
  form.firstChild.id = 'vtitel';
  for (const [sleutel, naam, type = 'text'] of VELDEN[soort]) {
    let i;
    if (Array.isArray(type) || type === 'vak') {
      i = el('select');
      for (const [w, t] of type === 'vak' ? mijnVakken().map(v => [v.id, v.naam]) : type) i.append(new Option(t, w));
      i.value = huidig[sleutel] ?? i.options[0]?.value ?? '';
    } else {
      i = el(type === 'area' ? 'textarea' : 'input');
      const dag = type === 'datetime-local' && !!huidig.heleDag; // hele dag: enkel een datum
      if (type === 'area') i.rows = 6; else i.type = type === 'pad' ? 'text' : dag ? 'date' : type;
      if (type === 'checkbox') i.checked = !!huidig[sleutel]; else i.value = dag ? naarInvoer(huidig[sleutel], type).slice(0, 10) : naarInvoer(huidig[sleutel], type);
      if (type === 'datetime-local') i.dataset.tijd = sleutel;
      if (type === 'number') Object.assign(i, sleutel === 'sp' ? { min: 1, max: 60, step: 'any', required: true, inputMode: 'numeric' } : { min: 0, max: 20, step: 'any', inputMode: 'decimal' });
      if (soort === 'hvak' && sleutel === 'naam') i.required = true;
      if (soort === 'punt' && sleutel === 'score' && !r) Object.assign(i, { pattern: '\\s*\\d+([.,]\\d+)?\\s*/\\s*\\d+([.,]\\d+)?\\s*', title: 'Schrijf het punt als 14/20' });
      if (['vak', 'leerkracht', 'lokaal', 'onderdeel', 'periode'].includes(sleutel) && soort !== 'vak' && soort !== 'hvak') suggereer(i, () => sleutel === 'onderdeel' ? [...new Set(['DW', 'PW', ...uniekeWaarden(sleutel)])] : uniekeWaarden(sleutel));
      if (sleutel === 'titel' || (sleutel === 'onderwerp' && !r) || (soort === 'vak' && sleutel === 'naam') || (soort === 'bestand' && ['naam', 'url'].includes(sleutel)) || sleutel === 'van' && soort === 'agenda') i.required = true;
      if (sleutel === 'url') i.pattern = 'https://.*';
    }
    const beginwaarde = type === 'checkbox' ? i.checked : i.value;
    invoer[sleutel] = () => {
      const v = type === 'checkbox' ? i.checked : i.value.trim();
      if (r && (type === 'checkbox' ? i.checked : i.value) === beginwaarde) return undefined; // niet aangeraakt
      if (type === 'pad') return v ? v.split('/').map(x => x.trim()).filter(Boolean) : [];
      if (type === 'datetime-local') return v ? new Date(i.type === 'date' ? v + (sleutel === 'van' ? 'T00:00' : 'T23:59') : v).toISOString() : '';
      return v;
    };
    if (Array.isArray(type) && type.length <= 5) { form.append(keuzeVeld(naam, i)); continue; }
    if (soort === 'punt' && sleutel === 'score') { form.append(el('div', 'veld', el('span', 'veldnaam', naam), scoreVeld(i))); continue; }
    form.append(el('label', sleutel === 'heleDag' ? 'keuze heledag' : type === 'checkbox' ? 'keuze' : '', ...(type === 'checkbox' ? [i, ' ' + naam] : [naam, i])));
  }
  // Beheerder verandert de naam van een vak: overal of enkel hier?
  const naamVeld = soort === 'vak' ? 'naam' : 'vak', oudeNaam = BEKIJK && ['agenda', 'punt', 'vak'].includes(soort) && r?.bron?.[naamVeld];
  let keuzeVak = null;
  if (oudeNaam) {
    const i = [...form.querySelectorAll('input')].find(x => x.closest('label')?.firstChild?.textContent === (soort === 'vak' ? 'Naam' : 'Vak')), s = vakSleutel(oudeNaam);
    keuzeVak = vakKeuze(i, oudeNaam, rijen.filter(x => !x.verwijderd && x.bron && vakSleutel(x.bron[x.soort === 'vak' ? 'naam' : 'vak']) === s && ['agenda', 'punt', 'vak'].includes(x.soort)).length, !!inst.school, r.eigen?.[naamVeld] !== undefined);
    i.closest('label').after(keuzeVak.vak);
  }
  if (soort === 'agenda') {
    heleDagKeuze(form);
    const van = form.querySelector('[data-tijd=van]'), tot = form.querySelector('[data-tijd=tot]');
    form.addEventListener('input', () => { tot.setCustomValidity(van.value && tot.value && tot.value < van.value ? 'Het einde ligt voor het begin. Kies een later einde.' : ''); if (tot.validity.valid) toonVeldFout(tot, ''); });
  }
  const sluit = () => d.close();
  form.append(el('div', 'knoppen',
    el('button', 'knop', 'Opslaan'),
    knop('knop stil', sluit, 'Annuleren'),
    ...(BEKIJK && r?.bron && r.eigen ? [knop('knop stil', () => doe(async () => { await zetRij(r, { eigen: null, verwijderd: false, gezien: null }); sluit(); }), 'Terug naar Smartschool')] : []),
    r && knop('knop stil rood', async () => { if (await bevestig('Dit item verwijderen?')) doe(async () => { await verwijderItem(r); sluit(); }); }, 'Verwijderen')));
  let opslaan = false;
  form.onsubmit = e => {
    e.preventDefault();
    if (opslaan) return; // twee keer klikken maakt geen twee items
    const van = form.querySelector('[data-tijd=van]'), tot = form.querySelector('[data-tijd=tot]');
    if (van?.value && tot?.value && tot.value < van.value) return meldFout('Het einde ligt voor het begin. Kies een later einde.');
    const velden = {};
    for (const [k, lees] of Object.entries(invoer)) { const v = lees(); if (v !== undefined) velden[k] = v; }
    const nieuw_ = soort === 'agenda' ? naarSoort(velden) : velden;
    opslaan = true;
    if (keuzeVak?.overal()) {
      const naar = nieuw_[naamVeld] ?? item[naamVeld], bereik = keuzeVak.bereik(); delete nieuw_[naamVeld];
      return doe(async () => { await hernoemVak(oudeNaam, naar, bereik); if (Object.keys(nieuw_).length) await bewaarItem(soort, r, nieuw_); sluit(); }).finally(() => opslaan = false);
    }
    doe(async () => { await bewaarItem(soort === 'hvak' ? 'vak' : soort, r, r && !r.bron ? { ...r.eigen, ...nieuw_ } : r ? nieuw_ : { ...start, ...nieuw_ }); sluit(); }).finally(() => opslaan = false);
  };
  const soortKeuze = soort === 'agenda' && [...form.querySelectorAll('select')].find(s => [...s.options].some(o => o.value === 'vrij'));
  if (soortKeuze) soortKeuze.addEventListener('change', () => { const vink = [...form.querySelectorAll('label.keuze')].find(l => l.textContent.trim() === 'Hele dag')?.firstChild; if (soortKeuze.value === 'vrij' && vink && !vink.checked) vink.click(); });
  delete d.dataset.uitleg;
  delete d.dataset.haal;
  d.replaceChildren(form);
  toonDialoog(d);
}
// "Hele dag" aangevinkt: de uren vallen weg. Terug uitgevinkt: de vorige uren komen terug.
function heleDagKeuze(form) {
  const vink = [...form.querySelectorAll('label.keuze')].find(l => l.textContent.trim() === 'Hele dag').firstChild;
  vink.onchange = () => {
    for (const i of form.querySelectorAll('[data-tijd]')) {
      const nu = i.value;
      if (vink.checked) { i.dataset.uur = nu.slice(11); i.type = 'date'; i.value = nu.slice(0, 10); }
      else { i.type = 'datetime-local'; i.value = nu ? `${nu}T${i.dataset.uur || (i.dataset.tijd === 'van' ? '08:25' : '09:15')}` : ''; }
    }
  };
}
// Wat een schermlezer voorleest: eerst de zichtbare tekst, dan de uitleg. Zo klopt het ook met wat je ziet en met stembediening.
function zichtTekst(n) { if (n.nodeType === 3) return n.data.trim() ? [n.data.trim()] : []; return n.hidden || n.nodeType !== 1 || n.getAttribute('aria-hidden') === 'true' || n.tagName === 'svg' ? [] : [...n.childNodes].flatMap(zichtTekst); }
// Tussen twee stukken hoort een spatie, anders plakken ze aan elkaar bij het voorlezen. In een rij of raster zie je die niet.
function metSpaties(n) { if (n.tagName !== 'svg') for (const x of [...n.children]) { if (x.nextSibling?.nodeType === 1) x.after(' '); metSpaties(x); } }
function zegNaam(k, ...uitleg) { metSpaties(k); k.setAttribute('aria-label', [...zichtTekst(k), ...uitleg].filter(Boolean).join(', ').replace(/,(\s*,)+/g, ',')); return k; }
// Wat uit Smartschool komt, krijgt geen knopje: tik het item aan om er een fout over te melden.
const ligtVast = item => !!item?.rij?.bron && !BEKIJK;
const meldKnop = (soort, item) => !aan('melden') ? null : knop('meldklein', () => { if ($('venster').open) $('venster').close(); meldVenster(soort, item); }, 'Fout melden');

// Een venster dat zelf een veld of knop kiest, geeft op een gsm meteen een keuzelijst of toetsenbord,
// en op een Mac een (in Safari halve) blauwe rand. Daarom gaat de aandacht eerst naar de titel.
function toonDialoog(d, lade) {
  sluitPop(); delete d.dataset.vuil;
  d.classList.remove('ruim'); d.classList.toggle('lade', !!lade); d.classList.toggle('nieuwform', !!d.querySelector('form.nf'));
  const titel = d.querySelector('h3');
  if (titel) { titel.tabIndex = -1; titel.autofocus = true; }
  if (d.open) { if (titel) titel.focus({ preventScroll: true }); return; } // de inhoud wisselde, het venster staat al open
  d.showModal();
  if (!d.dataset.haal && !lade && !smal()) groeiUit(d); // op gsm schuift het blad van onder in, een lade van opzij
  if (titel) titel.focus({ preventScroll: true });
}

// ---------- fout melden ----------
const toonWaarde = v => /^\d{4}-\d\d-\d\dT/.test(v) ? new Date(v).toLocaleString('nl-BE', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : v === true ? 'ja' : v === false ? 'nee' : Array.isArray(v) ? v.join(' / ') : String(v ?? '').slice(0, 300);
const itemTitel = w => [w.vak, w.titel || w.onderwerp || w.naam].filter(Boolean).join(' · ').slice(0, 200) || 'Item';
// ---------- punten ----------
const opDatum = l => [...l].sort((a, b) => (b.datum || '').localeCompare(a.datum || ''));
const cijfers = () => perTik('c|' + periode + '|' + inst.aandeel, cijfersVers);
function cijfersVers() {
  const punten = jaarPunten().filter(p => !periode || semesterVan(p) === Number(periode));
  const vakken = [...new Set(punten.map(p => p.vak || 'Zonder vak'))].sort((a, b) => a.localeCompare(b, 'nl')).map(naam => {
    const eigen = punten.filter(p => (p.vak || 'Zonder vak') === naam);
    return { naam, eigen, ...vakTotaal(eigen, inst.aandeel) };
  });
  const met = vakken.filter(v => v.totaal !== null);
  // Zoals in Krijt: elk vak telt even zwaar.
  const totaal = met.length ? met.reduce((a, v) => a + v.totaal, 0) / met.length : null;
  return { punten, vakken, totaal, rang: [...met].sort((a, b) => b.totaal - a.totaal) };
}
// Recent toegevoegd: punten die na de eerste import binnenkwamen (of die je zelf toevoegde), van de laatste 7 dagen.
const NIEUW_DAGEN = 7;
// Een punt dat je hebt opengeklikt telt niet meer als nieuw (onthouden op dit toestel).
const GEZIEN = 'gradus-punten-gezien';
const gezienLokaal = () => { try { return JSON.parse(localStorage.getItem(GEZIEN + ':' + (gebruiker?.id || '')) || '[]'); } catch (_) { return []; } };
// Gezien op dit toestel en op je andere toestellen (bewaard in je instellingen).
const gezienPunten = () => new Set([...gezienLokaal(), ...(inst.gezien || [])]);
function markeerGezien(p) {
  const z = gezienPunten(); if (z.has(p.id)) return;
  z.add(p.id);
  const lijst_ = [...z].slice(-300);
  try { localStorage.setItem(GEZIEN + ':' + (gebruiker?.id || ''), JSON.stringify(lijst_)); } catch (_) {}
  if (!BEKIJK) bewaarInst({ gezien: lijst_ }).catch(() => {});
  $('venster').addEventListener('close', () => teken(), { once: true });
}
let gezienGemigreerd = false;
const nieuwePunten = () => perTik('np', nieuwePuntenVers).slice();
function nieuwePuntenVers() {
  const gezien = gezienPunten();
  // Wat enkel op dit toestel als gezien stond, gaat eenmalig naar je instellingen zodat je andere toestellen het ook weten.
  if (!gezienGemigreerd && gebruiker && !BEKIJK && inst && gezienLokaal().some(id => !(inst.gezien || []).includes(id))) { gezienGemigreerd = true; bewaarInst({ gezien: [...gezien].slice(-300) }).catch(() => {}); }
  const alle = rijen.filter(r => r.soort === 'punt' && !r.verwijderd && (r.toegevoegd || r.bijgewerkt));
  if (alle.length < 2) return [];
  const start = Math.min(...alle.map(r => Date.parse(r.toegevoegd || r.bijgewerkt))), grens = Date.now() - NIEUW_DAGEN * 864e5;
  return lijst('punt').filter(p => p.toegevoegd && leesScore(p.score) && Date.parse(p.toegevoegd) > start + 6 * 36e5 && Date.parse(p.toegevoegd) > grens && !gezien.has(p.id))
    .sort((x, y) => Date.parse(y.toegevoegd) - Date.parse(x.toegevoegd));
}
const isNieuw = p => perTik('npid', () => new Set(nieuwePunten().map(x => x.id))).has(p.id);
const zetFormatief = p => doe(async () => {
  const wil = !isFormatief(p), waarde_ = wil === herkendFormatief(p) ? '' : wil ? 'ja' : 'nee';
  await bewaarItem('punt', p.rij, p.rij.bron ? { formatief: waarde_ } : { ...p.rij.eigen, formatief: waarde_ });
  toast(wil ? 'Formatief: telt niet meer mee.' : 'Telt weer mee.'); teken();
});
function detailPunt(p) {
  const f = isFormatief(p);
  markeerGezien(p);
  detailVenster(hoofd(p.titel || 'Toets'), kleurVan(p.vak), [vakKaal(p.vak), kort(p.datum)].filter(Boolean).join(', '),
    [['Punt', p.score], ['Telt mee', f ? 'Nee, formatief' : 'Ja'], ['Soort', soortPunt(p)], ['Periode', p.periode], ['Leerkracht', p.leerkracht], ['Klas', p.klas?.length && p.klas.join(', ')], ['Beschrijving', p.beschrijving], ['Feedback', p.feedback]], null,
    [knop('knop stil', () => { $('venster').close(); zetFormatief(p); }, f ? 'Laten meetellen' : 'Formatief maken'), ligtVast(p) ? meldKnop('punt', p) : knop('knop stil', () => { sluitDetail(); bewerk('punt', p); }, 'Aanpassen')], 'p' + p.id, p.vak);
}



// ---------- doelen, waarschuwingen en grafieken ----------
const doelen = () => inst.doelen || {};
// Een doel hoort bij de naam van toen; na een hernoeming blijft het gevonden.
const doelSleutel = naam => { const d = doelen().vak || {}; return naam in d ? naam : Object.keys(d).find(o => vakNieuw(vakRegels, o, wieBenIk()) === naam) || naam; };
const doelVak = naam => aan('doelen') ? Number(doelen().vak?.[doelSleutel(naam)]) || null : null;
const doelVan = sleutel => aan('doelen') ? Number(doelen()[sleutel]) || null : null;
const alarmVak = v => aan('doelen') ? alarm(v.totaal, 50, doelVak(v.naam)) : '';
const ALARM = { tekort: 'Tekort', onder: 'Onder doel' };
// Een doel instellen: op het totaal (naam leeg) of op een vak.
const zetDoelVak = naam => w => { const vak = { ...doelen().vak }; const oud = doelSleutel(naam); if (oud !== naam) delete vak[oud]; if (w) vak[naam] = w; else delete vak[naam]; return bewaarInst({ doelen: { ...doelen(), vak } }); };
const zetDoelTotaal = sleutel => w => bewaarInst({ doelen: { ...doelen(), [sleutel]: w } });
// Klein en weggewerkt: in de beheerweergave is er niets in te stellen.
const doelKnop = (huidig, eenheid, open) => BEKIJK || stand('doelen') === 'weg' ? null : !aan('doelen') ? Object.assign(knop('doelknop', null, '◎ Doel: binnenkort'), { disabled: true }) : knop('doelknop', e => { e.stopPropagation(); open(); }, huidig ? `◎ Doel ${getal(huidig)}${eenheid}` : '◎ Doel');

const pct1 = (x, doel) => x === null || x === undefined ? '–' : String(rondVeilig(x, doel, 1)).replace('.', ',') + '%';

const vakAlarmen = c => c.vakken.filter(alarmVak).map(v => ({ naam: v.naam, waarde: pct(v.totaal, doelVak(v.naam)), alarm: alarmVak(v),
  open: () => openVak(v.naam) }));

// ---------- grafieken ----------
const svgEl = (naam, attr) => { const n = document.createElementNS('http://www.w3.org/2000/svg', naam); for (const [k, v] of Object.entries(attr)) n.setAttribute(k, v); return n; };
const totaalVerloop = punten => verloop(punten, l => {
  const per = new Map();
  for (const p of l) { const n = p.vak || 'Zonder vak'; if (!per.has(n)) per.set(n, []); per.get(n).push(p); }
  const t = [...per.values()].map(v => vakTotaal(v, inst.aandeel).totaal).filter(x => x !== null);
  return t.length ? t.reduce((a, b) => a + b, 0) / t.length : null;
});
const vakVerloop = v => verloop(v.eigen, l => vakTotaal(l, inst.aandeel).totaal);

// ---------- hoger onderwijs ----------
const STATUS = { open: 'Nog geen punt', geslaagd: 'Geslaagd', getolereerd: 'Getolereerd', tweedezit: '2e zit', nietgeslaagd: 'Niet geslaagd' };
const hVakken = () => mijnVakken().filter(v => !periode || v.semester === periode || v.semester === 'jaar').sort((a, b) => String(a.semester).localeCompare(String(b.semester)) || a.naam.localeCompare(b.naam, 'nl'));
const punt20 = x => x === null ? '–' : getal(x);
const alarmH = v => { const s = hogerVak(v); return !aan('doelen') || s.status === 'getolereerd' ? '' : alarm(s.punt, 10, Number(v.doel) || null); };
const hAlarmen = vakken => vakken.filter(alarmH).map(v => ({ naam: v.naam, waarde: punt20(hogerVak(v).punt) + '/20', alarm: alarmH(v), open: () => bewerk('hvak', v) }));
// Balk op 20 met een streepje op 10 en op je doel.
function hBalk(punt, doel, naam, al) {
  const b = el('div', 'hbalk' + (al ? ' a-' + al : ''));
  const vul = el('i', 'vul'); vul.style.width = (punt || 0) * 5 + '%'; if (!al) vul.style.background = kleurVan(naam);
  b.append(vul, el('i', 'merk10'));
  if (doel) { const m = el('i', 'merkdoel'); m.style.left = doel * 5 + '%'; b.append(m); }
  return b;
}
// Evolutie: je gemiddelde per semester en over alles.
function hEvolutie(vakken, doel) {
  const delen = [['Semester 1', vakken.filter(v => v.semester === '1')], ['Semester 2', vakken.filter(v => v.semester === '2')], ['Alles samen', vakken]]
    .map(([n, l]) => [n, hogerOverzicht(l).gemiddelde]);
  const nodig = () => {
    const o = hogerOverzicht(vakken), open = vakken.map(hogerVak).filter(v => v.punt === null && v.sp > 0);
    const spOpen = open.reduce((a, v) => a + v.sp, 0), spMet = vakken.map(hogerVak).filter(v => v.punt !== null).reduce((a, v) => a + v.sp, 0);
    if (!doel || !spOpen) return null;
    const x = (doel * (spMet + spOpen) - (o.gemiddelde || 0) * spMet) / spOpen;
    return el('p', 'uitkomst', x > 20 ? `Je doel ${getal(doel)}/20 is niet meer haalbaar met de vakken zonder punt.` : x <= 0 ? `Je doel ${getal(doel)}/20 haal je in elk geval.`
      : `Voor ${getal(doel)}/20 heb je op je vakken zonder punt (${getal(spOpen)} SP) gemiddeld ${getal(Math.ceil(x * 10 - 1e-6) / 10)}/20 nodig.`);
  };
  return el('section', 'kaart evolutie', el('div', 'rij', el('h3', '', 'Evolutie van je gemiddelde'), el('span', 'rechts', doelKnop(doel, '/20', () => doelVenster('Doel voor je gemiddelde', doel, 20, zetDoelTotaal('hoger'))))),
    ...delen.map(([n, g]) => el('div', 'hdeel', el('span', '', n), hBalk(g, doel, 'Gemiddelde', alarm(g, 10, doel)), el('b', '', g === null ? '–' : getal(g)))), nodig());
}
const nieuwVak = () => bewerk('hvak', null, { hoger: true, semester: periode || '1' });

// ---------- schermen ----------
// Begin en dagen van een item één keer uitrekenen: datums lezen is het traagste wat de app doet.
const tijdGeheugen = new WeakMap();
function tijdVan(e) { let t = tijdGeheugen.get(e); if (!t || t.van !== e.van || t.tot !== e.tot) { const b = +dag0(e.van), n = e.tot ? +dag0(new Date(new Date(e.tot) - 1)) : b; t = { van: e.van, tot: e.tot, t: +new Date(e.van), dag: b, eind: Math.max(b, n), sleutel: dagSleutel(b) }; tijdGeheugen.set(e, t); } return t; }
const agenda = () => perTik('agenda', () => lijst('agenda').filter(e => e.van).sort((a, b) => tijdVan(a).t - tijdVan(b).t)).slice();
// Loopt een item over meerdere dagen (bv. een vakantie), dan hoort het bij elke dag.
// Alles van één dag, zonder telkens de hele agenda te doorlopen.
const vanDag = d => perTik('dagen', () => { const m = new Map(); for (const e of zichtbareAgenda()) { const t = tijdVan(e), x = new Date(t.dag); for (let i = 0; +x <= t.eind && i < 400; i++) { const l = m.get(+x); l ? l.push(e) : m.set(+x, [e]); x.setDate(x.getDate() + 1); } } return m; }).get(+d) || [];
const opDag = (e, d) => { const t = tijdVan(e); return +d >= t.dag && +d <= t.eind; };
const takenOpen = () => zichtbareAgenda().filter(e => e.soort === 'taak' && dag0(e.van) >= dag0(new Date()));

// ---------- agenda: zelfde indeling als Krijt (weekrooster op laptop, dag per dag op gsm) ----------
const minuten = s => { const d = new Date(s); return d.getHours() * 60 + d.getMinutes(); };
const klok = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const metDuur = e => !e.heleDag && e.tot && +dag0(e.tot) === +dag0(e.van) && minuten(e.tot) - minuten(e.van) >= 20;
const soortTaak = t => /toets|proef|examen/i.test(t.type || '') || t.afkorting === 'TO' ? 'Toets' : /meebreng/i.test(t.type || '') || t.afkorting === 'ME' ? 'Meebrengen' : t.pe === 'planned-to-dos' ? 'To-do' : 'Taak';

// Lessen die samen beginnen met hetzelfde vak vormen één tegel; taken horen bij de les waarin ze vallen.
// Een afspraak of activiteit hoort op zijn uur in het rooster, ook als ze maar tien minuten duurt.
const isAfspraak = e => e.soort === 'andere' && !e.heleDag && !isVrijItem(e) && (e.tot ? +dag0(e.tot) === +dag0(e.van) && new Date(e.tot) > new Date(e.van) : !!e.rij && !e.rij.bron);
const eindMin = e => e.tot ? minuten(e.tot) : minuten(e.van) + 30;
function dagBlokken(items) {
  const per = new Map(), periodes = aan('examens') ? examenPeriodes() : [];
  const examen = e => metDuur(e) && alsExamen(e, periodes);
  // Eén tegel per examen, ook al is het over meerdere lesuren verdeeld.
  for (const e of items.filter(e => (metDuur(e) && (e.soort !== 'taak' || examen(e))) || isAfspraak(e))) { const k = examen(e) ? `ex|${e.vak || e.id}` : `${minuten(e.van)}|${e.vak || e.id}`; per.set(k, [...(per.get(k) || []), e]); }
  const blokken = [...per.values()].map(g => ({ van: Math.min(...g.map(e => minuten(e.van))), tot: Math.max(...g.map(eindMin)), les: g.find(e => e.naam) || g[0], alle: g, taken: [], examen: examen(g[0]), afspraak: isAfspraak(g[0]) && !examen(g[0]) }));
  for (const t of items.filter(e => e.soort === 'taak' && !e.heleDag && !examen(e))) {
    const m = minuten(t.van), nu = blokken.filter(b => b.les && m >= b.van - 5 && m < b.tot - 5);
    let blok = nu.find(b => b.les.vak === t.vak) || (t.vak ? null : nu[0]);
    if (!blok) blok = blokken.find(b => !b.les && Math.abs(b.van - m) < 10);
    if (!blok) blokken.push(blok = { van: m, tot: m, les: null, alle: [], taken: [] });
    blok.taken.push(t);
  }
  return blokken.sort((a, b) => a.van - b.van || (a.les?.vak || '').localeCompare(b.les?.vak || ''));
}
const dagenVan = start => {
  const periodes = vrijPeriodes();
  // Een hele vrije dag komt als label boven de dag, niet als los blokje.
  return [0, 1, 2, 3, 4, 5, 6].map(i => { const d = new Date(start); d.setDate(d.getDate() + i); return { d, i, vrij: vrijOp(d, periodes), items: vanDag(d).filter(e => !(isVrijItem(e) && (e.heleDag || !metDuur(e)))) }; })
    .filter(x => x.i < 5 || x.items.some(e => tijdVan(e).dag === +x.d)).map(x => ({ ...x, blokken: dagBlokken(x.items) }));
};
// De lesuren van de school: de begin- en eindtijden die het vaakst voorkomen.
const lesuren = () => perTik('uren', lesurenVers);
function lesurenVers() {
  const tel = new Map();
  for (const e of agenda()) if (e.soort !== 'taak' && metDuur(e)) {
    const van = minuten(e.van), tot = minuten(e.tot);
    if (tot - van >= 40 && tot - van <= 65) tel.set(`${van}-${tot}`, (tel.get(`${van}-${tot}`) || 0) + 1);
  }
  const min = Math.max(0, ...tel.values()) >= 10 ? 3 : 1, uit = [];
  for (const [k, n] of [...tel].sort((a, b) => b[1] - a[1])) {
    const [van, tot] = k.split('-').map(Number);
    if (n >= min && !uit.some(u => van < u.tot && tot > u.van)) uit.push({ van, tot });
  }
  return uit.sort((a, b) => a.van - b.van).map((u, i) => ({ ...u, nr: i + 1 }));
}
const pauzeNa = (uren, i) => { const a = uren[i], b = uren[i + 1]; return b && b.van - a.tot >= 10 ? { van: a.tot, tot: b.van, naam: b.van - a.tot >= 40 ? 'Middagpauze' : 'Speeltijd' } : null; };
const nuMin = () => minuten(new Date());
const isVandaag = d => +d === +dag0(new Date());
const titelTaak = t => hoofd(String(t.naam || t.type || soortTaak(t)));
const zetKlaar = (t, naar) => { const klaar = t.groepTaak ? true : naar ?? !t.klaar; return vinkAf([t], klaar, klaar && !t.groepTaak ? isGeleerd({ ...t, klaar }) ? geleerdZin(t) : isToetsTaak(t) ? 'Geleerd.' : 'Afgewerkt.' : ''); };

// ---------- meer info over een les of item (zoals in Krijt) ----------
const volDatum = d => new Date(d).toLocaleDateString('nl-BE', { weekday: 'long', day: 'numeric', month: 'long' });
const tijdvak = e => e.heleDag ? 'hele dag' : uur(e.van) + (metDuur(e) ? '–' + uur(e.tot) : '');

for (const q of [SMAL_, LIG_]) matchMedia(q).addEventListener('change', () => { if (['agenda', 'vandaag'].includes(scherm) && gebruiker) teken(); });
// De rode nu-lijn schuift mee.
setInterval(() => { if (['agenda', 'examens'].includes(scherm) && gebruiker && geladen && !document.hidden && !document.querySelector('dialog[open]') && !$('scherm').contains(document.activeElement)) tekenInhoud(); }, 60000);

// Enkel wat verandert gaat naar de server, die het samenvoegt. Zo overschrijft je gsm nooit wat je op je laptop zette.
async function bewaarInst(w) {
  Object.assign(inst, w); vergeet();
  if (BEKIJK) return viaBeheer('beheer_pas_gebruiker', { p_id: BEKIJK, p_velden: w });
  try { await instRij.bewaar(w); } finally { neemInst(); }
}

const SCHERMEN = {
  vandaag: { titel: 'Vandaag', kop: () => vandaagKop(), teken: () => vandaagTeken(), zij: () => meerZij() },
  examens: { titel: 'Examens', kop: () => examenKop(), teken: () => examenScherm(), zij: () => meerZij() },
  punten: { titel: 'Punten', kop: () => vakkenKop(), zij: () => vakkenZij(), teken() {
    if (isHoger()) return hogerPunten();
    return ({ grafiek: grafiekScherm, tabel: tabelScherm, watals: watAlsScherm, rapport: rapportScherm }[vakBeeldNu()] || vakkenOverzicht)();
  } },
  agenda: { titel: 'Agenda', kop: () => agendaKop(), teken: () => agendaTeken(), zij: () => agendaZij() },
  focus: { titel: 'Focus', kop: () => focusKop(), teken: () => focusScherm(), zij: () => meerZij() },
  groepen: { titel: 'Berichten', kop: () => samenKop(), zij: () => samenZij(), teken: () => samenScherm() },
  berichten: { titel: 'Berichten', kop: () => samenKop(), zij: () => samenZij(), teken: () => samenScherm() },
  bestanden: { titel: 'Bestanden', kop: () => bestandenKop(), zij: () => vakkenZij(), teken: () => bestandenScherm() },
  profiel: { titel: 'Profiel', kop: () => instelKop(), zij: () => instelZij(), teken: () => profiel() }
};
function toonDetail() { if (smal()) lijstStand = schuiver().scrollTop; detail = true; teken(); if (smal()) naarHoogte(0); }
function zoekveld(t) { const i = el('input'); Object.assign(i, { type: 'search', placeholder: t, value: zoek, id: 'zoek', ariaLabel: t }); i.oninput = () => { zoek = i.value; tekenInhoud(); }; return i; }

// ---------- venster met voortgang ----------
let ophaalStart = 0, ophaalWacht;
// De drie balkjes van het logo lopen vol terwijl je gegevens binnenkomen. staat: bezig, klaar of fout.
function vensterOphalen(pct, titel, uitleg, staat = 'bezig', ...knoppen) {
  const d = $('venster'), vul = n => [...n.querySelectorAll('.hbalk i')].forEach((x, i) => { x.style.transform = `scaleY(${Math.max(0, Math.min(1, n.dataset.pct / 100 * 3 - i))})`; }), mee = d.dataset.haal === '1' && d.open && d.querySelector('.haal');
  delete d.dataset.uitleg; d.dataset.haal = '1';
  let n = mee; if (!n) { n = el('div', 'haal', el('div', 'hkop', el('div', 'hbalken', ...[0, 1, 2].map(() => el('span', 'hbalk', el('i', '')))), el('b', 'hpct')), el('div', 'hlijf', el('h3', ''), el('p', ''), el('div', 'hknoppen'))); n.querySelector('.hkop').setAttribute('role', 'progressbar'); d.replaceChildren(n); }
  n.querySelector('h3').textContent = titel; n.querySelector('p').textContent = uitleg; n.querySelector('.hpct').textContent = staat === 'fout' ? '' : pct + '%'; n.querySelector('.hkop').setAttribute('aria-valuenow', pct);
  // Zelfde staat, alleen cijfers veranderd: laat de knoppen staan, anders verdwijnt er een onder je vinger.
  if (n.dataset.staat !== staat || knoppen.length) n.querySelector('.hknoppen').replaceChildren(...knoppen, knop('knop stil', () => d.close(), staat === 'bezig' ? 'Op de achtergrond verder' : 'Sluiten'));
  n.dataset.staat = staat; n.dataset.pct = staat === 'klaar' ? 100 : pct; if (!d.open) toonDialoog(d); if (mee) vul(n); else requestAnimationFrame(() => requestAnimationFrame(() => vul(n)));
}
$('venster').addEventListener('close', () => {
  delete $('venster').dataset.haal; delete $('venster').dataset.vanzelf;
});
function begin() {
  ophaalStart = Date.now();
  clearTimeout(ophaalWacht);
  vensterOphalen(0, 'Verbinden', 'Gradus zoekt de extensie.');
  ophaalWacht = setTimeout(() => {
    if ($('venster').open && $('venster').dataset.haal) vensterOphalen(0, 'De extensie antwoordt niet', 'Herlaad ze in chrome://extensions en herlaad daarna deze pagina.', 'fout', knop('knop', () => location.reload(), 'Pagina herladen'));
  }, 10000);
}
const haalFout = v => v.fouten.some(f => /ongeldige koppeling/i.test(f)) ? ['Deze computer is losgekoppeld', 'De koppeling van deze computer is verwijderd. Koppel opnieuw bij Profiel, Smartschool.', 'Niet gekoppeld'] : v.fouten.some(f => /iemand anders/i.test(f)) ? ['Ander account aangemeld', 'Op Smartschool is niet dezelfde leerling aangemeld als bij het koppelen. Er is niets veranderd. Meld je daar aan met je eigen account, of koppel de extensie opnieuw bij Profiel.', 'Andere leerling'] : v.fouten.some(f => /meld je aan|aangemeld/i.test(f)) ? ['Je bent afgemeld bij Smartschool', 'Open Smartschool in Chrome en meld je aan. Probeer het daarna opnieuw.', 'Niet aangemeld'] : v.fouten.some(f => /onderbroken/i.test(f)) ? ['Het ophalen is gestopt', 'Laat Chrome geopend tot alles is opgehaald.', 'Ophalen gestopt'] : ['Niet alle gegevens zijn opgehaald', v.fouten.join('. '), 'Niet alle gegevens zijn opgehaald'];
const toonHaalfout = v => vensterOphalen(0, ...haalFout(v).slice(0, 2), 'fout', knop('knop', haalNu, 'Opnieuw proberen'));
function haalNu() { begin(); window.postMessage({ gradus: 'haal' }, location.origin); }
function volgOphalen(v) {
  const d = $('venster');
  if (!d.open || !d.dataset.haal || v.tijd < ophaalStart - 1000) return;
  clearTimeout(ophaalWacht);
  if (v.bezig) vensterOphalen(v.pct || 1, 'Je gegevens worden opgehaald', v.stap || 'Even geduld');
  else if (v.fouten?.length) toonHaalfout(v);
  else vensterOphalen(100, 'Alle gegevens zijn opgehaald', 'Je gegevens staan in Gradus.', 'klaar', knop('knop', () => { $('venster').close(); reveal(); }, 'Bekijk je overzicht'));
}

// ---------- profiel en koppelen ----------
let extensie = false, gebruiker = null, beheerder = false;
const KOPPEL = 'gradus-koppel:', mijnKoppel = () => { try { return localStorage.getItem(KOPPEL + gebruiker?.id) || ''; } catch (_) { return ''; } };
const computerNaam = () => { const u = navigator.userAgent; return `${/Edg\//.test(u) ? 'Edge' : /OPR\//.test(u) ? 'Opera' : 'Chrome'} op ${/CrOS/.test(u) ? 'Chromebook' : /Mac/.test(u) ? 'Mac' : /Windows/.test(u) ? 'Windows' : /Linux/.test(u) ? 'Linux' : 'computer'}`; };
async function koppel() {
  const sleutel = [...crypto.getRandomValues(new Uint8Array(32))].map(x => x.toString(16).padStart(2, '0')).join('');
  const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(sleutel)))].map(x => x.toString(16).padStart(2, '0')).join('');
  const { error } = await db.rpc('koppel', { p_hash: hash, p_naam: computerNaam(), p_vorige: mijnKoppel() || null });
  if (error) return meldFout('Koppelen mislukt: ' + error.message);
  try { localStorage.setItem(KOPPEL + gebruiker.id, hash); } catch (_) {}
  begin();
  window.postMessage({ gradus: 'koppel', sleutel }, location.origin);
}
var profielPagina = null; // welke pagina van Profiel open staat (null = het menu)
// Supabase zegt niet of een account een wachtwoord heeft, dus houden we dat zelf bij.
const heeftWachtwoord = () => !!gebruiker?.user_metadata?.wachtwoord;
function naarWachtwoord() {
  scherm = 'profiel'; profielPagina = 'account'; teken();
  const k = $('wachtwoordkaart'); k.zet(true);
  k.scrollIntoView({ behavior: zacht_(), block: 'center' });
  k.querySelector('input[name=nieuw]').focus({ preventScroll: true });
}
// Eén veld, met een knop om te zien wat je typt. Bij het versturen gaat het weer dicht: zo bewaart een wachtwoordmanager het juist.
function wwZet(v, open) { const i = v.querySelector('input'), k = v.querySelector('.wwtoon'); if ((i.type === 'text') === open) return; const [a, b] = [i.selectionStart, i.selectionEnd], bezig_ = document.activeElement === i; i.type = open ? 'text' : 'password'; k.textContent = open ? 'Verbergen' : 'Tonen'; k.setAttribute('aria-label', 'Wachtwoord ' + k.textContent.toLowerCase()); if (bezig_) try { i.setSelectionRange(a, b); } catch (_) {} }
const wwDicht = n => n.querySelectorAll('.wwvak').forEach(v => wwZet(v, false));
document.addEventListener('pointerdown', e => { if (e.target.closest?.('.wwtoon')) e.preventDefault(); }, true); // de aandacht blijft in het veld, dus het toetsenbord blijft staan
document.addEventListener('mousedown', e => { if (e.target.closest?.('.wwtoon')) e.preventDefault(); }, true);
document.addEventListener('click', e => { const k = e.target.closest?.('.wwtoon'); if (!k) return; e.preventDefault(); wwZet(k.parentElement, k.textContent === 'Tonen'); });
document.addEventListener('submit', e => wwDicht(e.target), true);
function wachtwoordFormulier() {
  const een = el('input'), status = el('p', 'mut'); Object.assign(een, { type: 'password', name: 'nieuw', autocomplete: 'new-password', autocapitalize: 'off', spellcheck: false, minLength: 8, required: true, ariaLabel: 'Nieuw wachtwoord, minstens 8 tekens' });
  const mail = el('input'); Object.assign(mail, { type: 'email', autocomplete: 'username', value: gebruiker?.email || '', hidden: true });
  const meter = el('div', 'wwmeter', el('span', '', el('i')), el('small')); meter.hidden = true;
  een.addEventListener('input', () => wwSterkte(een.value, meter));
  const toonKnop = knop('wwtoon', () => {}, 'Tonen'); toonKnop.setAttribute('aria-label', 'Wachtwoord tonen');
  const form = el('form', 'wwform', mail, el('label', '', 'Nieuw wachtwoord (minstens 8 tekens)', el('span', 'wwvak', een, toonKnop)), meter, el('button', 'knop', heeftWachtwoord() ? 'Opslaan' : 'Wachtwoord instellen'), status);
  form.onsubmit = e => { e.preventDefault(); return metSlot(form.querySelector('.knop'), () => bewaarWw(e)); };
  const bewaarWw = async e => {
    status.textContent = 'Opslaan…';
    let { error } = await db.auth.updateUser({ password: een.value, data: { wachtwoord: true } });
    // "Zelfde als het vorige" betekent dat er al een was: dat enkel nog onthouden.
    if (error && /different from the old/i.test(error.message)) ({ error } = await db.auth.updateUser({ data: { wachtwoord: true } }));
    if (error) { status.textContent = vertaal(error.message); return; }
    form.reset(); wwDicht(form); meter.hidden = true;
    toast('Je wachtwoord is opgeslagen.');
  };
  return form;
}
async function exporteer() {
  const fotos = BEKIJK ? [] : (await db.from('notitie_fotos').select('notitie_id,data')).data || [];
  const alles = [...rijen.filter(r => !r.verwijderd).map(r => ({ ...waarde(r), categorie: r.soort, rij: undefined })),
    ...activiteit.map(a => ({ ...a, categorie: 'studietijd' })), ...notities.map(n => ({ ...n, categorie: 'notitie', fotos: fotos.filter(f => f.notitie_id === n.id).map(f => f.data) }))];
  const tekst = JSON.stringify(alles, null, 2);
  const bestand = new File([tekst], 'gradus.json', { type: 'application/json' });
  // Op gsm via het deelmenu: een download zou de app op je beginscherm vastzetten.
  if (aanraak() && navigator.canShare?.({ files: [bestand] })) return navigator.share({ files: [bestand] }).catch(() => {});
  const a = el('a'); a.href = URL.createObjectURL(new Blob([tekst], { type: 'application/json' })); a.download = 'gradus.json'; a.click();
}

// ---------- account instellen (eerste keer) ----------
// Verander deze datum enkel als de verklaring wezenlijk wijzigt: iedereen geeft dan opnieuw akkoord.
const PRIVACY = '2026-12-26.2';
// Wat er bij de laatste wijziging veranderde, in één zin. Samen met PRIVACY aanpassen.
const PRIVACY_NIEUW = 'Nieuw: verwijdert iemand zijn account, dan blijft zijn groep bestaan bij het lid dat er het langst in zit. Zet een eigenaar iemand uit de groep, dan onthoudt Gradus diens voornaam bij die groep. Van elke computer die je koppelt, bewaren we de naam van de browser en het systeem.';
const privacyLink = () => Object.assign(el('a', '', 'privacyverklaring'), { href: '../privacy.html', target: '_blank' });
const NIVEAUS = { secundair: ['Secundair', 'Punten uit Smartschool, rooster en taken'], hogeschool: ['Hogeschool', 'Studiepunten, punten op 20, 2e zit'], universiteit: ['Universiteit', 'Studiepunten, punten op 20, 2e zit'] };
const hogerUitleg = () => [el('p', '', el('b', '', 'Gemiddelde: '), 'op 20, elk vak weegt volgens zijn studiepunten. Een 2e zit vervangt de 1e.'),
  el('p', '', el('b', '', 'Geslaagd: '), 'vanaf 10/20. Een getolereerd vak vink je zelf aan, want die regels verschillen per opleiding.'),
  el('p', '', el('b', '', 'Studierendement: '), 'behaalde studiepunten ten opzichte van de vakken die al een punt hebben.')];
// ---------- uitleg bij het openen ----------
const WEG = 'gradus-uitleg-weg';
const uitlegWeg = () => { try { return localStorage.getItem(WEG) === '1'; } catch (_) { return false; } };
let laatstOpgehaald = null, gekoppeld = null, koppelingen = []; // null = nog niet gekend
function wanneer(s) {
  const d = new Date(s), dagen = Math.round((dag0(new Date()) - dag0(d)) / 864e5);
  return (dagen === 0 ? 'vandaag' : dagen === 1 ? 'gisteren' : d.toLocaleDateString('nl-BE', { day: 'numeric', month: 'long' })) + ' om ' + klok(minuten(d));
}
async function leesKoppeling() {
  const { data, error } = await db.from('koppelingen').select('hash,naam,gemaakt,laatst').order('gemaakt');
  if (error) return;
  zetKoppelingen(data);
}
function zetKoppelingen(l) { koppelingen = l; gekoppeld = l.length > 0; laatstOpgehaald = l.map(k => k.laatst).filter(Boolean).sort().at(-1) || null; }
async function toonUitleg() {
  if (!$('venster').open && !$('installeer').open && !podAan() && !isHoger()) { $('venster').dataset.vanzelf = '1'; tekenUitleg(); }
}

// ---------- tekenen ----------
const ICONEN = { vandaag: 'M12 3v2M12 19v2M3 12h2M19 12h2M12 8a4 4 0 100 8 4 4 0 000-8', punten: 'M4 20V10M10 20V4M16 20v-7M22 20H2', agenda: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4', examens: 'M9 4h6v3H9zM8 5H6v16h12V5h-2M9 14l2 2 4-4', focus: 'M12 5a8 8 0 100 16 8 8 0 000-16M12 9v4l3 2M9 2h6', berichten: 'M3 6h18v13H3zM3 7l9 7 9-7', groepen: 'M9 11a3 3 0 100-6 3 3 0 000 6M3 20c0-4 12-4 12 0M16 6a3 3 0 010 5M17 14c3 0 4 2 4 4', bestanden: 'M3 6h6l2 2h10v11H3z', profiel: 'M12 4a4 4 0 100 8 4 4 0 000-8M4 21c1-5 15-5 16 0' };
const PAPERCLIP = 'M21 11.5l-8.6 8.6a5.5 5.5 0 01-7.8-7.8l8.6-8.6a3.7 3.7 0 015.2 5.2l-8.6 8.6a1.8 1.8 0 01-2.6-2.6l7.9-7.9';
function ikoon(d) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('class', 'ikoon'); svg.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', d); svg.append(p); return svg;
}
const SCHERMFUNCTIE = { punten: 'punten', agenda: 'agenda', focus: 'focus', berichten: 'berichten', groepen: 'groepen', bestanden: 'vakken', examens: 'examens' };
const zichtbaar = n => (n !== 'examens' || !!examenNu()) && (n !== 'berichten' || !isHoger()) && (!['profiel', 'focus'].includes(n) || !BEKIJK) && !(SCHERMFUNCTIE[n] && stand(SCHERMFUNCTIE[n]) === 'weg');
// Schuivende indicator onder de actieve knop (menu en Rooster/To-do-wissels): hij glijdt naar de nieuwe plek.
const balkStand = new Map();
function zetBalk(doos, sleutel, actief) {
  let b = doos.querySelector(':scope > .schuifbalk');
  if (!actief || !actief.offsetWidth) { b?.remove(); balkStand.delete(sleutel); doos.classList.remove('met-balk'); return; }
  const vers = !b;
  if (!b) { b = el('i', 'schuifbalk'); b.setAttribute('aria-hidden', 'true'); }
  if (doos.firstChild !== b) doos.prepend(b);
  doos.classList.add('met-balk');
  const nu = { x: actief.offsetLeft, y: actief.offsetTop, w: actief.offsetWidth, h: actief.offsetHeight }, voor = balkStand.get(sleutel);
  const zet = s => { b.style.width = s.w + 'px'; b.style.height = s.h + 'px'; b.style.transform = `translate(${s.x}px,${s.y}px)`; };
  if (vers) {
    // Een nieuw element begint op de vorige plek en glijdt naar de nieuwe.
    // Wordt het menu twee keer vlak na elkaar gebouwd, dan telt de allereerste startplek.
    const nuT = Date.now(), start = !voor || nuT - voor.t > 4000 ? nu : nuT - voor.t < 120 ? voor.van : voor.s;
    b.style.transition = 'none'; zet(start); void b.offsetWidth; b.style.transition = '';
    balkStand.set(sleutel, { s: nu, van: start, t: nuT });
  } else balkStand.set(sleutel, { ...balkStand.get(sleutel), s: nu });
  zet(nu);
}
function balken() {
  const nav = $('menu');
  if (nav) zetBalk(nav, 'nav', nav.querySelector('button[aria-current]'));
  document.querySelectorAll('main .seg').forEach((s, i) => zetBalk(s, `${s.classList.contains('delen') ? 'delen' + plekVan(scherm) : s.classList.contains('vakseg') ? 'vakseg' : scherm + '#' + i}`, s.querySelector('button[aria-pressed=true]')));
}
// Tabs die niet het hele scherm hertekenen (Focus): het vlak schuift mee met wat je koos.
document.addEventListener('click', e => { if (e.target.closest?.('main .seg button')) requestAnimationFrame(balken); });
addEventListener('resize', () => { balkStand.delete('nav'); requestAnimationFrame(balken); });
// Komt de plusknop erbij of gaat hij weg, dan worden de knoppen smaller of breder: de markering volgt.
if (window.ResizeObserver && $('menu')) new ResizeObserver(() => { const n = $('menu'); if (n.offsetWidth) zetBalk(n, 'nav', n.querySelector('button[aria-current]')); }).observe($('menu'));
// Opnieuw tekenen op hetzelfde scherm mag de lijsten niet terug naar boven laten springen.
let getekend = '';
function tekenInhoud() {
  const plaats = scherm === 'berichten' ? 'groepen' : scherm; // Samen is één scherm
  const stand = getekend === plaats ? [...$('scherm').querySelectorAll('.lijst,.blijfstaan')].map(l => l.scrollTop) : [];
  const taakStand = getekend === plaats ? $('scherm').querySelector('.takenlijst')?.scrollTop : 0;
  const oud = getekend === plaats && $('scherm').querySelector('.rooster-kader');
  const links = oud && oud.dataset.week === String(week) ? oud.scrollLeft : null;
  const getypt = getekend === plaats && $('wachtwoordkaart');
  const flipOud = getekend === plaats ? new Map([...$('scherm').querySelectorAll('[data-flip]')].map(n => [n.dataset.flip, n.getBoundingClientRect()])) : null;
  const functie = plaats === 'groepen' ? null : SCHERMFUNCTIE[scherm];
  zetKinderen($('scherm'), (functie && !aan(functie) ? [binnenkort(functie)] : SCHERMEN[scherm].teken()).filter(Boolean));
  if (getypt && getypt.querySelector('input[name=nieuw]')?.value) $('wachtwoordkaart').replaceWith(getypt);
  $('scherm').querySelectorAll('.lijst,.blijfstaan').forEach((l, i) => { l.scrollTop = stand[i] || 0; });
  if (taakStand && $('scherm').querySelector('.takenlijst')) $('scherm').querySelector('.takenlijst').scrollTop = taakStand;
  if (links !== null) requestAnimationFrame(() => { const k = $('scherm').querySelector('.rooster-kader'); if (k) k.scrollLeft = links; });
  const sl = plaats + (scherm === 'agenda' ? '|' + beeld() : '') + (scherm === 'punten' ? '|' + weergave + (vakIsOpen() ? gekozenVak : '') : '') + (scherm === 'bestanden' ? '|' + (smal() && detail) + pad.join() : '') + (scherm === 'profiel' ? '|' + instelNu() + (smal() ? instelVak || '' : '') : '') + (plaats === 'groepen' && smal() ? '|' + (gr.open || (detail ? gekozenBericht : '')) + '|' + (gr.tab || '') : '');
  if (getekend !== plaats || getekendSl !== sl) speelBinnen(getekend !== plaats); else speelVerder();
  const kwamVanSkelet = !flipOud && !getekend;
  getekend = plaats; getekendSl = sl;
  balken();
  if (kwamVanSkelet && !$('scherm').classList.contains('eerste')) $('scherm').animate([{ opacity: .3 }, { opacity: 1 }], { duration: GEWOON, easing: 'ease-out' });
  if (flipOud?.size) glijdNaar(flipOud);
  rolCijfers(scherm);
}
// Rijen die van plaats veranderen glijden naar hun nieuwe plek; nieuwe rijen verschijnen zacht.
function glijdNaar(oud) {
  $('scherm').querySelectorAll('[data-flip]').forEach(n => {
    const o = oud.get(n.dataset.flip), r = n.getBoundingClientRect();
    if (!o) { n.animate([{ opacity: 0, transform: rustig() ? 'none' : 'scale(.97)' }, { opacity: 1, transform: 'none' }], { duration: SNEL, easing: 'cubic-bezier(.2,.8,.3,1)' }); return; }
    const dx = o.left - r.left, dy = o.top - r.top;
    if (rustig() || Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
    n.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: 'none' }], { duration: SNEL, easing: 'cubic-bezier(.2,.8,.3,1)' });
  });
}
let binnenTijd, getekendSl, binnenVan = 0;
const volgorde = s => s.querySelectorAll('.deel,.kaart,.agenda-vlak,.vakrij_,.alsrij,.nodigkaart,.mapvak').forEach((e, i) => e.style.setProperty('--i', Math.min(i, 9)));
// Komt er info binnen terwijl een scherm nog opent? Dan gaat de beweging gewoon verder waar ze was, in plaats van opnieuw te beginnen.
function speelVerder() {
  const s = $('scherm'); if (!s.classList.contains('binnen')) return;
  volgorde(s); const al = performance.now() - binnenVan;
  for (const a of s.getAnimations?.({ subtree: true }) || []) if (a.effect?.target !== s && ['binnen', 'balkvul'].includes(a.animationName)) a.currentTime = Math.max(a.currentTime || 0, al);
}
function speelBinnen(nieuwScherm = true) {
  const s = $('scherm');
  clearTimeout(binnenTijd);
  if (s.classList.contains('binnen')) { s.classList.remove('binnen'); void s.offsetWidth; } // opnieuw starten
  volgorde(s);
  s.classList.toggle('eerste', geladen && nieuwScherm && eersteKeer(scherm));
  s.classList.add('binnen'); binnenVan = performance.now();
  binnenTijd = setTimeout(() => s.classList.remove('binnen', 'eerste'), s.classList.contains('eerste') ? 2000 : 900);
  
}
const alsApp = !!navigator.standalone || matchMedia('(display-mode: standalone)').matches;
// Sinds iOS 26.1 legt Apple een grijze waas over elke webapp die onder de klok doorloopt. Een nieuw toegevoegde app begint
// daarom onder de klok: de pagina schuift gewoon, en #bovenrand geeft iOS een effen kleur voor de statusbalk (klasse app-strook).
// Een icoon van vroeger blijft onder de klok doorlopen (app-modus), want iOS onthoudt dat van bij het toevoegen.
const zetModus = () => {
  const p = document.createElement('i'); p.style.cssText = 'position:fixed;visibility:hidden;height:env(safe-area-inset-top)'; document.documentElement.append(p);
  const onderKlok = p.offsetHeight > 0; p.remove(); if (smal() || matchMedia('(pointer:coarse)').matches ? !matchMedia('(orientation:portrait)').matches : false) return;
  document.documentElement.classList.toggle('app-modus', alsApp && onderKlok); document.documentElement.classList.toggle('app-strook', alsApp && !onderKlok);
};
let modusTijd; zetModus(); addEventListener('load', zetModus); addEventListener('resize', () => { clearTimeout(modusTijd); modusTijd = setTimeout(() => document.hidden || zetModus(), 250); }); // terug uit een document meet iOS even fout
// Mac-app van Safari: staat de pagina helemaal bovenaan, dan legt macOS een grijze laag over de vensterbalk.
// Daarom rust de pagina daar altijd op 1 pixel: dan krijgt de balk exact de kleur van #bovenrand.
if (alsApp) {
  let tijd = 0; const rust_ = zacht => { if (opRust() && scrollY < 1) scrollTo({ top: 1, behavior: zacht === true ? zacht_() : 'auto' }); };
  addEventListener('scroll', () => { if (scrollY < 1) { clearTimeout(tijd); tijd = setTimeout(rust_, 160, true); } }, { passive: true });
  addEventListener('load', rust_); addEventListener('resize', rust_); setTimeout(rust_, 400); setTimeout(rust_, 1500);
}
// iOS-app: ligt de pagina korter dan het scherm (thuisbalk), dan meten we dat stuk en vullen het op.
const meetGat = () => {
  if (!alsApp) return;
  const g = screen.height - innerHeight;
  document.documentElement.style.setProperty('--gat', (matchMedia('(orientation:portrait)').matches && g > 0 && g < 60 ? Math.round(g) : 0) + 'px');
};
meetGat(); addEventListener('resize', meetGat); addEventListener('orientationchange', () => setTimeout(meetGat, 300));
// Als app op de gsm schuift niet de pagina maar <main>.
const schuiver = () => getComputedStyle(document.querySelector('main')).position === 'fixed' ? document.querySelector('main') : document.scrollingElement;
const opRust = () => alsApp && !smal() && document.documentElement.classList.contains('app-strook') ? 1 : 0; // laptop-app: bovenaan is 1 pixel, zie hieronder
const naarHoogte = y => { const s = schuiver(), naar = Math.max(y, opRust()); if (Math.abs(s.scrollTop - naar) >= 1) s.scrollTo(0, naar); };
const skelet = () => skeletVan(scherm);
let laatAf = false, laatNodig = false;
// Antwoordt de server niet, dan zeggen we dat. Na 5 seconden één zin boven de grijze balken, na 15 seconden een knop om opnieuw te proberen.
// Komt het antwoord toch nog, dan tekent teken() gewoon het scherm.
let laadVan = performance.now(), laadTijden = [];
function laadBlok() {
  $('koponder').hidden = true; $('scherm').replaceChildren(el('section', 'laadfout', teken_('wolk'), el('h3', '', 'Geen antwoord.'), el('p', '', 'Controleer je internet.'), knop('knop', () => {
    if (!gebruiker) return location.reload(); // het aanmelden zelf hangt nog
    laadBegint(); teken(); kijkt = null; ververs(); // de vorige vraag hangt: niet op wachten
  }, 'Opnieuw proberen'))); $('scherm').firstChild.setAttribute('role', 'alert');
}
function laadStand_() {
  if (geladen || $('app').hidden || podAan()) return; const s = performance.now() - laadVan;
  if (s >= 14900) return laadBlok(); if (s >= 4900 && !$('scherm').querySelector('.laadzin')) { const p = el('p', 'laadzin', 'Dit duurt langer dan normaal.'); p.setAttribute('role', 'status'); $('scherm').prepend(p); }
}
function laadBegint() { laadTijden.forEach(clearTimeout); laadVan = performance.now(); laadTijden = [5000, 15000].map(ms => setTimeout(() => { if (podAan() && !geladen && $('lvolg').classList.contains('wacht_')) podStatus(ms < 9000 ? 'Dit duurt langer dan normaal.' : 'Geen antwoord. Controleer je internet.'); laadStand_(); }, ms)); }
laadBegint();
const tekenKopKaal = () => { $('titel').textContent = SCHERMEN[scherm].titel; $('kopsub').hidden = $('koponder').hidden = true; $('acties').replaceChildren(); };
function teken() {
  vergeet(); if (geladen) voorTeken();
  if (!geladen) { // nog niets binnen: geen lege cijfers tonen
    menu(); tekenKop(); $('acties').replaceChildren(); $('wwmelding').hidden = true; $('koponder').hidden = false; $('koponder').replaceChildren(el('div', 'laadpaneel'));
    $('scherm').replaceChildren(skelet()); getekend = null; $('bel').hidden = true; laadStand_(); return;
  }
  if (!zichtbaar(scherm)) scherm = 'vandaag';
  if (!isSamen()) samenWeg();
  if (!laatAf && !['vandaag', 'examens'].includes(scherm)) { document.body.dataset.scherm = scherm; menu(); tekenKopKaal(); $('scherm').replaceChildren(skelet()); getekend = null; laatNodig = true; return; } // dat deel van de app komt er zo aan
  if (scherm !== 'profiel') { profielPagina = null; instelVak = null; }
  zetThema(inst.thema || '');
  zetBeweging(inst.beweging || '');
  document.body.dataset.scherm = scherm;
  const blijf = document.activeElement?.dataset?.blijf;
  menu();
  const wasKop = getekend === scherm; tekenKop(); $('koponder').classList.toggle('vers', !wasKop);
  if (scherm === 'vandaag') vandaagStand = standNu();
  $('acties').replaceChildren(...((!SCHERMFUNCTIE[scherm] || aan(SCHERMFUNCTIE[scherm])) && (SCHERMEN[scherm].acties?.() || []).filter(Boolean) || []));
  $('wwmelding').hidden = true;
  tekenInhoud();
  tekenBel(); kleineTitel(); tekenPlus();
  tekenOnderhoud();
  loopTimer(); naTeken(); queueMicrotask(toetsVraag);
  // Knoppen die zichzelf hertekenen (pijlen, + en −) houden de aandacht.
  if (blijf && !document.querySelector('dialog[open]')) document.querySelector(`[data-blijf="${CSS.escape(blijf)}"]`)?.focus({ preventScroll: true });
}
$('timerpil').onclick = () => focusOpen();
$('onderhoudafmelden').onclick = () => meldAf(() => db.auth.signOut({ scope: 'local' }));
$('onderhoudopnieuw').onclick = () => ververs();
$('wwmelding').onclick = naarWachtwoord;
maakBlad($('venster'));
$('zoekknop').onclick = openPalet;
$('avatar').onclick = () => gaNaar('profiel');
$('voegtoe').onclick = e => openToevoegen(e.currentTarget);
$('bel').onclick = () => doe(async () => { await laadNotis(); notiVenster(); });

// ---------- rapporten (uit Skore, via de extensie) ----------
let gekozenRapport = '';

// ---------- extensie ----------
let bezig = false, stilte;
function voortgang(v) {
  // Komt er niets meer binnen (tabblad gesloten, extensie herladen), blijf dan niet eeuwig draaien.
  clearTimeout(stilte);
  if (v.bezig) {
    const rest = 45000 - (Date.now() - v.tijd);
    if (rest <= 0) v = { ...v, bezig: false, fouten: Date.now() - v.tijd < 6e5 ? ['Ophalen is onderbroken. Probeer opnieuw.'] : [] };
    else stilte = setTimeout(() => voortgang(v), rest + 100);
  }
  const s = $('sync'), actief = v.bezig, mis = !actief && v.fouten?.length;
  s.hidden = !(actief || mis);
  if (!s.hidden) {
    s.classList.toggle('fout', !!mis); s.style.setProperty('--p', (actief ? v.pct : 0) / 100);
    s.querySelector('b').textContent = actief ? `Ophalen, ${v.pct}%` : haalFout(v)[2]; s.querySelector('small').textContent = actief ? v.stap || '' : haalFout(v)[2] === 'Niet aangemeld' ? 'Bij Smartschool' : 'Reden bekijken';
    s.onclick = () => { ophaalStart = v.tijd || 0; if (mis) toonHaalfout(v); else { vensterOphalen(v.pct || 1, 'Je gegevens worden opgehaald', v.stap || 'Even geduld'); } };
  }
  volgOphalen(v);
  if (bezig && !actief) ververs();
  bezig = actief;
}
addEventListener('message', e => {
  if (BEKIJK || VOORBEELD || e.source !== window || e.origin !== location.origin) return;
  if (e.data?.gradus === 'extensie') { const nieuw = !extensie; extensie = true; if (e.data.voortgang) voortgang(e.data.voortgang); if (nieuw && gebruiker && scherm === 'profiel') teken(); if (nieuw && $('venster').open && $('venster').dataset.uitleg) tekenUitleg(); if (nieuw && wizard) tekenInstel(0); if (nieuw && !wizard && gebruiker && scherm === 'vandaag' && magTekenen()) teken(); }
  if (e.data?.gradus === 'gekoppeld') { gekoppeld = true; leesKoppeling().then(() => magTekenen() && teken(), () => {}); teken(); if (wizard) tekenInstel(0); }
  if (e.data?.gradus === 'gekoppeld') { toast('Gekoppeld.'); if ($('venster').dataset.uitleg) $('venster').close(); }
  if (e.data?.gradus === 'voortgang') voortgang(e.data.voortgang);
});
// Gegevens verschijnen vanzelf: om de paar tellen één kleine vraag naar wat er sinds de vorige keer veranderde.
let tekenNodig = false, kijkt = null;
// Niet hertekenen onder je vingers: wacht tot het venster dicht is en je niet typt.
const magTekenen = () => !pop && !document.querySelector('body[data-scherm=profiel] #scherm .nfklap.open,#scherm .nfvakveld .nfklap.open,.sleept_') && (!keuzelijstOpen() && !document.querySelector('.rijacties,.veegt,#snelplus.open') && (!$('venster').open || $('venster').dataset.haal) && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName));
// Eén vraag tegelijk. Wie intussen ook iets wil weten, krijgt hetzelfde antwoord.
function ververs() { if (kijkt) return kijkt; const k = kijkt = vraagStand().finally(() => { if (kijkt === k) kijkt = null; }); return k; }
async function vraagStand() {
  if (!gebruiker) return;
  try {
    if (BEKIJK) { await laad(); tekenNodig = !magTekenen(); if (!tekenNodig) teken(); return; }
    const eerst = !standVers; if ((bewaard(WACHTRIJ) || []).length) await bewaarWachtrij(); await afvinkBij();
    const nieuw = await haalStand(); zetLaadFout(''); if (!nieuw) return;
    if (eerst || nieuw.has('chat')) laadSamen(); // een nieuw chatbericht, of je opent de app
    if (eerst && !uitKopie) zetHuidig(); // pas nu zijn de semesterdata van je school bekend
    naStartNodig();
    if (eerst || nieuw.size || tekenNodig) { tekenNodig = !magTekenen(); if (!tekenNodig) teken(); }
  } catch (e) {
    zetLaadFout(e.message);
    if (!geladen && gebruiker) { laadTijden.forEach(clearTimeout); laadVan = -1e6; if (!podAan()) laadBlok(); }
  }
}
// Niet op de achtergrond, en niet terwijl er net iets van jou bewaard wordt.
async function kijk() { if (gebruiker && !BEKIJK && !document.hidden && !kijkt && !bezig) await ververs(); }
setInterval(() => { volgDag(); kijk(); }, 15000);
// Terug in de app: meteen vragen of er iets nieuws is.
const weerHier = () => { volgDag(); return kijk(); };
addEventListener('focus', weerHier);
addEventListener('online', ververs);
document.addEventListener('visibilitychange', () => { if (!document.hidden) { weerHier(); kijkVersie(); } });

// ---------- nieuwe versie van de app ----------
const VERSIE = document.querySelector('meta[name=versie]')?.content;
let genegeerd = null, gevonden = null;
// De melding over een nieuwe versie is er alleen voor wie aangemeld is.
function toonUpdate() { $('update').hidden = !gebruiker || !!BEKIJK || !gevonden || gevonden === VERSIE || gevonden === genegeerd; }
async function kijkVersie() {
  try {
    const r = await fetch('versie.json?t=' + Date.now(), { cache: 'no-store' });
    if (!r.ok) return;
    gevonden = (await r.json()).versie;
    toonUpdate();
  } catch (_) {}
}
$('later').onclick = () => { genegeerd = gevonden; $('update').hidden = true; };
$('vernieuw').onclick = async () => {
  $('vernieuw').disabled = true; $('vernieuw').textContent = 'Bezig…';
  // Eerst alles vers ophalen, anders geeft de browser nog even de oude bestanden.
  await Promise.all(['./', 'index.html'].map(f => fetch(f, { cache: 'reload' }).catch(() => {}))); // de rest heeft zijn versie in de naam
  location.reload();
};
setInterval(() => { if (!document.hidden) kijkVersie(); }, 60000);
kijkVersie();

// ---------- aanmelden ----------
// Sterkte van het gekozen wachtwoord: balk + wat nog ontbreekt.
function wwSterkte(w, m) {
  if (!m) return;
  const eis = [[w.length >= 8, '8 tekens'], [/[a-z]/.test(w) && /[A-Z]/.test(w), 'hoofd- en kleine letters'], [/\d/.test(w), 'een cijfer'], [w.length >= 12 || /[^A-Za-z0-9]/.test(w), '12 tekens of een symbool']];
  const n = eis.filter(e => e[0]).length;
  m.hidden = !w; m.dataset.n = n;
  m.querySelector('i').style.width = n * 25 + '%';
  m.querySelector('small').textContent = n === 4 ? 'Sterk wachtwoord' : n >= 2 && w.length >= 8 ? 'Voldoende. Nodig voor een sterk wachtwoord: ' + eis.filter(e => !e[0]).map(e => e[1]).join(', ') : 'Nog nodig: ' + eis.filter(e => !e[0]).map(e => e[1]).join(', ');
}
$('login').noValidate = true;
$('login').addEventListener('input', () => { loginKnop(); if (!wizard && loginStap === 4) wwSterkte($('nieuwww').value, $('wwmeter')); });
$('login').onsubmit = e => { e.preventDefault(); if (wizard ? wizard.geldig && !wizard.geldig() : !loginGeldig()) return; return metSlot($('lvolg'), () => wizard ? wizard.verder() : meldAan(e)).then(() => { const s = $('loginstatus'); if (/klopt niet|niet gelijk|niet gelukt|ongeldig|verlopen|fout|verbinding/i.test(s.textContent)) { s.classList.add('rood'); schud($('lvolg')); } }); };
// ---------- demo-accounts: een vast adres en een vaste code, nooit een mail ----------
const demoMail = () => /@gradus\.test$/i.test($('email').value.trim());
async function demoAanmelden() {
  try {
    const r = await fetch(GRADUS.url + '/functions/v1/demo', { method: 'POST', headers: { apikey: GRADUS.sleutel, 'content-type': 'application/json' }, body: JSON.stringify({ doe: 'aanmelden', email: $('email').value.trim(), code: $('code').value.trim() }) }), j = await r.json();
    return j.token_hash ? await db.auth.verifyOtp({ token_hash: j.token_hash, type: 'email' }) : { error: { message: j.fout || 'Mislukt.' } };
  } catch (_) { return { error: { message: 'Failed to fetch' } }; }
}
let demoStart = DEMO ? new URLSearchParams(location.hash.slice(1)) : null;
// Vanuit de beheerapp staan het adres en de code al klaar. Een gevuld account gaat meteen open.
async function demoKlaar() {
  const d = demoStart; if (!d) return; demoStart = null; history.replaceState(null, '', location.pathname + location.search); $('email').value = d.get('e') || ''; $('code').value = d.get('c') || '';
  if (d.get('open')) { const { error } = await demoAanmelden(); if (error) podStatus(vertaal(error.message), true); }
}
const meldAan = async e => {
  if (loginStap === 0) { toonLoginStap(1, true); return; }
  // Voor elk adres hetzelfde: zo kan niemand opzoeken wie een account heeft. Demo-accounts melden aan met hun vaste code.
  if (loginStap === 1 || loginStap === 2 && demoMail()) { if (demoMail() && !DEMO) $('code').value = ''; return stuurCode(); }
  if (loginStap === 4) {
    if ($('nieuwww').value.length < 8) { $('loginstatus').textContent = 'Kies minstens 8 tekens.'; return; }
    $('loginstatus').textContent = 'Opslaan…'; const nieuw_ = nieuwWw; nieuwWw = false;
    let { error } = await db.auth.updateUser({ password: $('nieuwww').value, data: { wachtwoord: true } });
    if (error && /different from the old/i.test(error.message)) ({ error } = await db.auth.updateUser({ data: { wachtwoord: true } }));
    $('loginstatus').textContent = error ? vertaal(error.message) : ''; if (error) nieuwWw = nieuw_;
    if (!error) setTimeout(() => { $('nieuwww').value = ''; $('wwmeter').hidden = true; }, 400); // pas als het scherm weg is
    return;
  }
  if (loginStap === 3) {
    $('loginstatus').textContent = 'Controleren…';
    nieuwWw = codeVan === 2 && !demoMail(); const { error } = demoMail() ? await demoAanmelden() : await db.auth.verifyOtp({ email: $('email').value.trim(), token: $('code').value.trim(), type: 'email' });
    $('loginstatus').textContent = error ? (/expired|invalid/i.test(error.message) ? 'De code is onjuist of verlopen. Vraag een nieuwe aan.' : vertaal(error.message)) : '';
    if (error) nieuwWw = false; else $('code').value = '';
    return;
  }
  if (!$('wachtwoord').value) { $('loginstatus').textContent = 'Vul je wachtwoord in.'; return; }
  $('loginstatus').textContent = 'Aanmelden…';
  viaWachtwoord = true;
  const { error } = await db.auth.signInWithPassword({ email: $('email').value.trim(), password: $('wachtwoord').value });
  $('loginstatus').textContent = error ? vertaal(error.message) : '';
  if (error) viaWachtwoord = false;
  if (!error) {
    $('wachtwoord').value = '';
    if (!heeftWachtwoord()) db.auth.updateUser({ data: { wachtwoord: true } });
  }
};
// Een account maak je met een code uit je e-mail. Vergat je je wachtwoord, dan kies je na de code een nieuw.
async function stuurCode() {
  if (!mailGoed()) { podStatus('Vul eerst je e-mailadres in.', true); schud($('email')); $('email').setAttribute('aria-invalid', 'true'); $('email').setAttribute('aria-describedby', 'loginstatus'); $('email').addEventListener('input', function klopt() { if (!mailGoed()) return; for (const a of ['aria-invalid', 'aria-describedby']) this.removeAttribute(a); podStatus(''); this.removeEventListener('input', klopt); }); if (muis()) $('email').focus(); return; }
  // De mail versturen duurt enkele seconden: het volgende scherm staat er intussen al.
  const van = loginStap; if (van !== 3) { codeVan = van; $('code').value = demoMail() ? $('code').value : ''; toonLoginStap(3, true); } if (demoMail()) return; podStatus('Code versturen…');
  const { error } = await db.auth.signInWithOtp({ email: $('email').value.trim(), options: { emailRedirectTo: location.origin + location.pathname, shouldCreateUser: true } });
  if (loginStap !== 3 || wizard) return;
  if (error) { if (van !== 3) toonLoginStap(van, true); return podStatus(vertaal(error.message), true); }
  podStatus(van === 3 ? 'Nieuwe code verstuurd.' : '');
}
$('wwaf').onclick = () => meldAf(() => db.auth.signOut());
$('codeopnieuw').onclick = $('wwvergeten').onclick = stuurCode;
// Een verlopen of al gebruikte link uit de mail: de uitleg komt pas als het startscherm er staat, anders wist dat ze meteen weer.
// Vanuit het voorbeeld meteen naar een account maken.
let beginZelf = location.hash === '#begin'; if (beginZelf) history.replaceState(null, '', location.pathname);
let linkFout = /[#&?]error(_code|_description)?=/.test(location.hash + location.search);
if (linkFout) history.replaceState(null, '', location.pathname + (/[?&]error(_code|_description)?=/.test(location.search) ? '' : location.search));
const toonLinkFout = () => { if (!linkFout) return; linkFout = false; gebruiker ? toast('Die aanmeldlink werkt niet meer. Je was al aangemeld.') : podStatus('Die link werkt niet meer. Vul je e-mailadres in voor een nieuwe code.', true); };
let hadWachtwoord = false;
// Een ander account op hetzelfde toestel mag niets zien of gebruiken van het vorige: groepen, chats, foto's, bestanden, keuzes en wat nog bewaard moest worden.
let accountVan = null;
function wisAccount() {
  wisStapel();
  vergeetStand(); kijkt = null; uitKopie = false; wisKopie(); toetsVraagOpen?.remove(); toetsVraagOpen = null; pushNagekeken = appGevraagd = false;
  db.removeAllChannels(); for (const t of [standTijd, leerTijd]) clearTimeout(t); leerTijd = null; leerWacht.clear(); instRij.zet({}, true); instBasis = {};
  gr = { geladen: false, lijst: [], leden: {}, namen: {}, open: null, berichten: [], kanaal: null, ik: null }; grPlan = { g: null, taken: [], voorstellen: [], links: [], klaar: false }; grAgendaItems = []; grUrls = {}; for (const k in grPlannen) delete grPlannen[k]; grBeelden.clear(); samenBezig = null; standWacht = {}; samenWas = ''; samenPaneel = 'plan'; samenToon = 'alles'; orgKeuze = {};
  schoolBewaard.clear(); schoolVragen.clear(); koppels = new Map(); alsStand = new Map(); alsExtra = null; nodigKeuze = {}; tabWeg = new Set(); typeWeg = new Set(); tabVak = ''; lijnVak = null; leerCache = null; vakRegels = []; gezienGemigreerd = false; gekozenRapport = ''; kiesAan = null; agBeeld = null; maandNr = 0; dagNr = null; lesOpen = paneelOpen = null; balkStand.clear();
  notis = []; activiteit = []; notities = []; schakel = []; onderhoud = { aan: false, tekst: '' }; timerGeheugen = undefined; meldingen = []; beheerder = false; scholen = null; geladen = false; rijen = []; inst = { methode: 'punten', aandeel: 40, pw: {}, thema: '' }; gekoppeld = null; koppelingen = []; laatstOpgehaald = null; vergeet();
  scherm = 'vandaag'; detail = false; week = 0; weergave = 'overzicht'; gekozenVak = gekozenBericht = gekozenMap = zoek = ''; pad = []; profielPagina = null; getekend = '';
}
const kopieKlaar = startKopie(); let kopieGezien = false;
// Schermen en vensters die je niet meteen nodig hebt, komen na het eerste beeld. Tik je intussen al ergens op, dan gaat die tik door zodra ze er zijn.
const laatKlaar = (() => {
  const u = document.querySelector('meta[name=laat]')?.content; if (!u) { laatAf = true; return Promise.resolve(); } let tik = null;
  const hou = e => { if (e.type === 'keydown' && (['Tab', 'Shift'].includes(e.key) || e.target.closest?.('input,textarea'))) return; if (podAan() || e.target.closest?.('a[href]')) return; e.preventDefault(); e.stopImmediatePropagation(); if (e.type === 'click') tik = e.target; }, S = ['click', 'contextmenu', 'keydown'];
  S.forEach(s => addEventListener(s, hou, true));
  const haal = () => new Promise((k, mis) => { const s = document.createElement('script'); s.src = u; s.onload = k; s.onerror = () => { s.remove(); mis(); }; document.head.append(s); }), keer = () => haal().catch(() => new Promise(r => setTimeout(r, 3000)).then(keer));
  return new Promise(r => requestAnimationFrame(() => setTimeout(r))).then(keer).then(() => { laatAf = true; if (laatNodig) teken(); S.forEach(s => removeEventListener(s, hou, true)); if (tik?.isConnected) (tik.closest('button,[role=button],label') || tik).click(); });
})();
db.auth.onAuthStateChange((_, sessie) => setTimeout(async () => {
  await kopieKlaar; if (accountVan && accountVan !== sessie?.user?.id) await laatKlaar; // eerst alles van het vorige account kunnen wissen
  const vorige = gebruiker?.id;
  gebruiker = sessie?.user || null; if (accountVan && accountVan !== gebruiker?.id) wisAccount(); accountVan = gebruiker?.id || null;
  toonUpdate();
  // Een account heeft altijd een wachtwoord: eerst dat kiezen, dan pas de app.
  if (gebruiker && !BEKIJK && !viaWachtwoord && (nieuwWw || !heeftWachtwoord())) { wachtOpWw = true; $('app').hidden = true; toonLoginStap(4, true); return; }
  const vanAanmelden = podAan(); $('app').hidden = !gebruiker; if (!gebruiker) { wizard = null; toonLoginStap(beginZelf ? 1 : 0); beginZelf = false; demoKlaar(); } toonLinkFout();
  if (!gebruiker) { wisStapel(); zetBewaard(LAATST, null); vergeetStand(); uitKopie = false; wisKopie(); viaWachtwoord = wachtOpWw = nieuwWw = false; notis = []; volgPush(); $('bel').hidden = true; activiteit = []; notities = []; schakel = []; onderhoud = { aan: false, tekst: '' }; timerGeheugen = undefined; $('timerpil').hidden = $('onderhoud').hidden = true; meldingen = []; beheerder = false; scholen = null; geladen = false; rijen = []; inst = { methode: 'punten', aandeel: 40, pw: {}, thema: '' }; gekoppeld = null; koppelingen = []; laatstOpgehaald = null; $('venster').close(); return; }
  const kopie_ = uitKopie && !standVers; if (gebruiker.id === vorige && !wachtOpWw && !(kopie_ && !kopieGezien)) { if (hadWachtwoord !== heeftWachtwoord()) { hadWachtwoord = heeftWachtwoord(); teken(); } return; }
  if (kopie_) kopieGezien = true; hadWachtwoord = heeftWachtwoord(); wachtOpWw = false;
  // Het aanmeldscherm blijft staan tot je gegevens er zijn en vloeit dan over in Vandaag, of in de eerste instelling.
  if (!kopie_) laadBegint(); if (vanAanmelden) { podStatus('Je gegevens worden opgehaald'); $('lvolg').classList.add('wacht_'); }
  if (!kopie_) teken(); const wacht_ = ververs(); if (vanAanmelden) await Promise.race([wacht_, new Promise(r => setTimeout(r, 9000))]); else await wacht_;
  await laatKlaar;
  $('lvolg').classList.remove('wacht_'); if (vanAanmelden && !wizard) moetInstellen() && geladen && !BEKIJK ? instellen() : (podDicht(), laadStand_());
  if (BEKIJK) return;
  await volgPush(); volgStartMelding(); setTimeout(() => { if (gebruiker) { pushNagekeken = kanPush(); toetsVraag(); } }, 700); // pas als het opstarten klaar is, dan neemt iOS de kleur bij de klok mee
  window.postMessage({ gradus: 'ping' }, location.origin); await naStart();
}, 0));

// ---------- op het beginscherm zetten (enkel in de browser van een gsm of tablet) ----------
// null als dit geen gsm-browser is (of Gradus al als app openstaat).
function installStappen() {
  if (DEMO || VOORBEELD) return null; const ua = navigator.userAgent, ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1), android = /Android/.test(ua);
  if ((!ios && !android) || navigator.standalone || matchMedia('(display-mode: standalone)').matches) return null;
  return android
    ? ['Tik rechtsboven op ⋮ (het menu van je browser).', 'Kies "App installeren" of "Toevoegen aan startscherm".', 'Open Gradus via het nieuwe icoon.']
    : [...(/CriOS|FxiOS|EdgiOS/.test(ua) ? ['Open deze pagina eerst in Safari.'] : []), 'Tik op de deelknop (vierkant met een pijl omhoog). Zie je die niet, tik dan eerst op ⋯.', 'Scrol naar beneden en kies "Zet op beginscherm".', 'Tik op "Toevoegen" en open Gradus via het nieuwe icoon.'];
}
function vraagInstallatie() {
  const stappen = installStappen();
  if (!stappen || BEKIJK) return;
  const d = $('installeer');
  d.replaceChildren(el('div', 'merk', Object.assign(el('img'), { src: 'logo.svg', alt: '', width: 48, height: 48 }), el('h3', '', 'Gradus toevoegen aan je beginscherm')),
    el('p', '', 'Dan opent het als een echte app, op volledig scherm.'), el('ol', '', ...stappen.map(t => el('li', '', t))),
    el('p', 'mut', 'Meld je in de app aan met je e-mailadres en een code die we mailen, of met je wachtwoord.'),
    knop('knop stil', () => d.close(), 'Verdergaan in de browser'));
  d.onclose = () => { if (gebruiker) naStart(); };
  toonDialoog(d);
}
if (!beginZelf) vraagInstallatie();

// Focusrand alleen bij toetsenbordgebruik: na een klik (en het sluiten van een venster) geen kader.
document.addEventListener('pointerdown', () => document.documentElement.classList.add('muis'), true);
document.addEventListener('keydown', e => { if (e.key === 'Tab' || e.key.startsWith('Arrow')) document.documentElement.classList.remove('muis'); }, true);

function zetThema(t) {
  const r = document.documentElement;
  if ((r.dataset.thema || '') === t) return;
  r.classList.add('themawissel'); r.dataset.thema = t;
  clearTimeout(zetThema.tijd); zetThema.tijd = setTimeout(() => r.classList.remove('themawissel'), 500);
}
// ---------- reveal: intro, schermvullende slides en veegbare kaarten (naar de reveal van Quest) ----------
const trendTekst = v => v.trend > 0 ? 'Stijgend' : v.trend < 0 ? 'Dalend' : 'Stabiel';
function revIntro(c, open, volg) {
  const klas = [inst.klas, schoolVan(inst.school)?.naam].filter(Boolean).join(', ');
  const regels = [klas || 'Je schooljaar', `${c.vakken.length} vakken`, `${c.punten.length} punten`, open ? `${open} taken open` : 'Alles afgewerkt', 'Een overzicht van je gegevens in Gradus.'].filter(Boolean);
  const chips = [...c.vakken.slice(0, 7).map(v => v.naam), ...(klas ? [inst.klas].filter(Boolean) : []), open ? open + ' taken' : 'Rustig', 'Agenda', 'Punten'];
  const s = el('section', 'revslide intro actief');
  const bg = el('div', 'wachtvlek'), vlot = el('div', 'revvlot'), tekst = el('div', 'revtype'), knopje = el('button', 'revglas', 'Reveal'); knopje.type = 'button'; knopje.onclick = volg;
  chips.forEach((t, i) => { const z = el('span', 'revchip', t); const r = n => { const x = Math.sin((i + 1) * 12.9898 + n * 78.233) * 43758.5453; return x - Math.floor(x); };
    z.style.cssText = `left:${4 + r(1) * 70}%;top:${i % 2 ? 6 + r(2) * 26 : 60 + r(2) * 24}%;--dx:${(r(3) - .5) * 60}px;--dy:${(r(4) - .5) * 80}px;--t:${9 + r(5) * 9}s;--d:-${r(6) * 9}s;--s:${.8 + r(7) * .5}`; vlot.append(z); });
  s.append(bg, vlot, tekst, knopje);
  let ri = 0, ci = 0, rich = 1, stop = false;
  const tik = () => { if (stop || !s.isConnected) return; const r = regels[ri];
    if (rich > 0) { ci++; tekst.textContent = r.slice(0, ci); if (ci >= r.length) { rich = -1; return setTimeout(tik, 1500); } return setTimeout(tik, 55); }
    ci -= 2; tekst.textContent = r.slice(0, Math.max(ci, 0)); if (ci <= 0) { rich = 1; ri = (ri + 1) % regels.length; } setTimeout(tik, 18); };
  setTimeout(tik, 600);
  return s;
}
function revKaarten(titel, lijst_, kleur) {
  const s = el('section', 'revslide kaarten ' + kleur, el('div', 'wachtvlek'));
  const rij = el('div', 'revrij');
  lijst_.forEach(v => rij.append(el('article', 'revkaart', el('h3', '', v.naam), el('b', '', pct(v.totaal, doelVak(v.naam))), el('p', '', trendTekst(v)))));
  const dots = el('div', 'revkdots', ...lijst_.map(() => el('i')));
  rij.addEventListener('scroll', () => { const k = Math.round(rij.scrollLeft / (rij.scrollWidth / lijst_.length)); [...dots.children].forEach((d, i) => d.classList.toggle('aan', i === k)); }, { passive: true });
  dots.firstChild?.classList.add('aan');
  s.append(el('h2', 'revkop', titel), rij, dots, el('span', 'revhint2', 'Veeg opzij'));
  return s;
}
function reveal() {
  const c = cijfers(), open = takenOpen().filter(t => !t.klaar).length;
  const sterk = c.rang[0], zwak = c.rang.length > 1 ? c.rang.at(-1) : null, n = c.punten.length;
  const tekstSlide = ([tekst, label, kleur, sub]) => el('section', 'revslide ' + kleur, el('div', 'wachtvlek'), el('div', 'revtekst', el('h2', '', tekst), el('span', 'revlabel', label), el('p', '', sub)));
  const o = el('div', 'reveal'); o.setAttribute('role', 'dialog'); o.setAttribute('aria-label', 'Je overzicht');
  const pager = el('div', 'revpager');
  const volg = () => pager.scrollTo({ top: pager.clientHeight, behavior: zacht_() });
  const secties = [
    revIntro(c, open, volg),
    tekstSlide(['Dit is je schooljaar tot nu toe.', 'Je overzicht', 'oranje', n ? `${n} punten in ${c.vakken.length} vakken` : 'Nog geen punten beschikbaar']),
    sterk && tekstSlide([`${sterk.naam} is je sterkste vak.`, 'Sterkste vak', 'groen', pct(sterk.totaal, doelVak(sterk.naam))]),
    c.rang.length > 1 && revKaarten('Je sterktes', c.rang.slice(0, 3), 'groen'),
    zwak && tekstSlide([`Voor ${zwak.naam} is de meeste vooruitgang mogelijk.`, 'Aandachtspunt', 'paars', pct(zwak.totaal, doelVak(zwak.naam))]),
    c.rang.length > 1 && revKaarten('Aandachtspunten', [...c.rang].slice(-3).reverse(), 'paars'),
    c.totaal !== null && tekstSlide([`Samen sta je op ${pct(c.totaal, doelVan('totaal'))}.`, 'Totaal', 'blauw', 'gemiddelde van al je vakken']),
    tekstSlide([open ? `Nog ${open} ${open === 1 ? 'openstaande taak' : 'openstaande taken'}.` : 'Je hebt geen openstaande taken.', 'Taken', 'oranje', open ? 'Vink ze af in je agenda' : 'Alles is afgewerkt']),
  ].filter(Boolean);
  secties.forEach((s, i) => { s.dataset.i = i; pager.append(s); });
  const sluit = knop('revsluit', () => { o.classList.add('weg'); setTimeout(() => o.remove(), 350); document.removeEventListener('keydown', esc); }, '✕'); sluit.setAttribute('aria-label', 'Sluiten');
  const esc = e => { if (e.key === 'Escape') sluit.click(); }; document.addEventListener('keydown', esc);
  const dots = el('div', 'revdots', ...secties.map(() => el('i')));
  o.append(pager, sluit, dots);
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { secties.forEach(s => s.classList.toggle('actief', s === e.target)); [...dots.children].forEach((d, i) => d.classList.toggle('aan', i === +e.target.dataset.i)); } }), { root: pager, threshold: .6 });
  document.body.append(o); secties.forEach(s => io.observe(s));
}
